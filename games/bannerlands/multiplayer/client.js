import {PROTOCOL_VERSION,GAME_VERSION,ASSET_VERSION} from './protocol.js';
import {createRemoteGame,applySnapshot} from './snapshot.js';
import {applySnapshotDelta} from './transport-delta.js';
import {projectileDrawPose} from '../projectile-flight.js';

const COMMANDS=new Set(['bannerCommand','fortify','siegeCommand','command','setFacingLock','idle','advance','placeFormation','attackNearest','attackTarget','hold','retreat','patrol','expand','setTrebuchetDeployment','setRally','clearRally','recruit','setRecruitment','setReserve','upgradeFarm','build','upgrade','upgradeTownHall','upgradeTower','useHousePower','callTeamOrder','plantStandard','retrieveStandard','refitStandard','reforgeStandard','cancelStandard']);
const finiteFields=['x','y','motionVX','motionVY','vx','vy','facingX','facingY','faceX','faceY','angle','attackAnim','hit','life','t','flightHeight','flightAngle'];
const presentationKeys=['units','buildings','projectiles','effects','standards','placedFormations','formationAdvances'];
const items=value=>value instanceof Map?value.values():value||[];
const cloneData=value=>JSON.parse(JSON.stringify(value,(_key,v)=>v instanceof Set?[...v]:v));
function cloneArgs(args){
 // Freeze the selection for retries without stringifying thousands of IDs
 // through a JSON replacer before the request is even queued.
 const ids=args[0];
 return Array.isArray(ids)&&ids.every(Number.isSafeInteger)
   ?[ids.slice(),...cloneData(args.slice(1))]:cloneData(args);
}
const clock=()=>globalThis.performance?.now()??Date.now();
export class ConnectionError extends Error{constructor(message,status=0,data=null){super(message);this.status=status;this.data=data;}}

// A component-wise blend stops at (0,0) midway through a reversal. Cache the
// arc once per snapshot pair, including for stationary units turning in place.
function prepareTurn(turns,entity,a,b,x,y){
 const ax=a[x],ay=a[y],bx=b[x],by=b[y];
 if(ax===bx&&ay===by&&ax===entity[x]&&ay===entity[y])return;
 if(!Number.isFinite(entity[x])||!Number.isFinite(entity[y]))return;
 const from=Math.hypot(ax,ay),to=Math.hypot(bx,by);
 if(!from||!to||!Number.isFinite(from)||!Number.isFinite(to))return;
 const start=Math.atan2(ay,ax);
 let sweep=Math.atan2(by,bx)-start;
 if(sweep>Math.PI)sweep-=2*Math.PI;
 if(sweep<-Math.PI)sweep+=2*Math.PI;
 // Signed zero and rounding at the angle seam must agree on half turns.
 if(Math.abs(Math.abs(sweep)-Math.PI)<=2*Number.EPSILON*Math.PI)sweep=Math.PI;
 turns.push({entity,x,y,ax,ay,bx,by,start,sweep,from,to,oldX:0,oldY:0});
}

// Interpolation only touches the presentation during a synchronous draw. UI
// queries and commands always read the latest authoritative coordinates.
export class PresentationBuffer{
 constructor({delay=.15}={}){this.baseDelay=delay;this.delay=delay;this.interval=.1;this.renderTime=-Infinity;this.lastDrawAt=-Infinity;this.rebuffering=false;this.samples=[];this.frame=null;}
 push(snapshot,receivedAt=clock()){
  const last=this.samples.at(-1);if(last&&snapshot.sequence<=last.sequence)return;
  if(last){const interval=Math.max(snapshot.time-last.time,(receivedAt-last.receivedAt)/1000);this.interval=this.interval*.8+Math.min(1,interval)*.2;this.delay=Math.max(this.baseDelay,Math.min(.75,this.interval*1.25));}
  const entities={},unitPhases=new Map();
  for(const key of presentationKeys){
   const group=entities[key]=new Map();
   const units=key==='units';
   for(const item of items(snapshot[key])){
    const pose={};for(const field of finiteFields)if(Number.isFinite(item[field]))pose[field]=item[field];
    if(units&&Number.isFinite(item.phase))unitPhases.set(item.id,item.phase);
    if(key==='projectiles'){
     const {height,angle}=projectileDrawPose(item);
     pose.flightHeight=height;pose.flightAngle=angle;
    }
    group.set(item.id,pose);
   }
  }
  this.frame=null;
  this.samples.push({time:snapshot.time,sequence:snapshot.sequence,receivedAt,entities,unitPhases});
  while(this.samples.length>20||this.samples.length>2&&this.samples[1].time<snapshot.time-1)this.samples.shift();
 }
 prepareFrame(game,before,after){
  // Several display frames share the same pair of network ticks. Match the
  // entities once, and only touch fields which differ from the live snapshot.
  // Keep hot interpolation data packed. A large battle can change tens of
  // thousands of fields, so reuse arrays across display frames for the tick pair.
  const changedEntities=[],fields=[],ranges=[],turns=[];
  function addField(entity,field,start,end){
   if(!Number.isFinite(start)||!Number.isFinite(end)||(start===end&&start===entity[field]))return;
   const difference=end-start;
   const delta=field==='angle'||field==='flightAngle'?Math.atan2(Math.sin(difference),Math.cos(difference)):difference;
   changedEntities.push(entity);
   fields.push(field);
   ranges.push(start,delta);
  }
  for(const key of presentationKeys){
   const first=before.entities[key],second=after.entities[key];
   for(const entity of items(game[key])){
    const a=first.get(entity.id),b=second.get(entity.id);
    if(!a||!b||Object.isFrozen(entity))continue;
    // Cavalry acquires its motion velocity after spawn. Mirror the renderer's
    // ordinary velocity fallback until both samples carry the new fields.
    if(Number.isFinite(entity.motionVX))addField(entity,'motionVX',a.motionVX??a.vx,b.motionVX??b.vx);
    if(Number.isFinite(entity.motionVY))addField(entity,'motionVY',a.motionVY??a.vy,b.motionVY??b.vy);
    for(const field in a){
     if(field==='facingX'){prepareTurn(turns,entity,a,b,'facingX','facingY');continue;}
     if(field==='faceX'){prepareTurn(turns,entity,a,b,'faceX','faceY');continue;}
     if(field==='facingY'||field==='faceY'||field==='motionVX'||field==='motionVY')continue;
     addField(entity,field,a[field],b[field]);
    }
   }
  }
  // Sample gait only for drawn units, outside the per-field interpolation loop.
  const stride={previous:before.unitPhases,next:after.unitPhases,mix:1};
  return {game,before,after,changedEntities,fields,ranges,turns,originals:new Array(fields.length),stride,active:false};
 }
 draw(game,now,callback){
  const last=this.samples.at(-1);if(!last)return callback();
  // Arrival jitter changes the ideal delay even when the host is stepping at
  // a steady rate. Correct small offsets by pacing the clock within 15% of
  // real time. Re-anchor after a long pause or a large resynchronization.
  const dt=Math.max(0,now-this.lastDrawAt)/1000;
  this.lastDrawAt=Math.max(now,this.lastDrawAt);
  let target=Math.min(last.time,last.time+Math.max(0,now-last.receivedAt)/1000-this.delay);
  if(target>this.renderTime)this.rebuffering=false;
  if(!this.rebuffering&&dt<.25&&Math.abs(target-this.renderTime-dt)<.25){
   target=Math.max(this.renderTime+dt*.85,Math.min(this.renderTime+dt*1.15,target));
  }
  target=this.renderTime=Math.max(this.renderTime,Math.min(last.time,target));
  if(target===last.time)this.rebuffering=true;
  let before=this.samples[0],after=last;
  for(const sample of this.samples){if(sample.time<=target)before=sample;else{after=sample;break;}}
  const mix=after.time>before.time?Math.max(0,Math.min(1,(target-before.time)/(after.time-before.time))):1;
  let frame=this.frame;
  if(frame?.active)frame=this.prepareFrame(game,before,after);
  else if(frame?.game!==game||frame.before!==before||frame.after!==after)frame=this.frame=this.prepareFrame(game,before,after);
  const oldTime=game.time,oldStride=game.unitStrideBlend;
  frame.stride.mix=mix;
  game.unitStrideBlend=frame.stride;
  frame.active=true;
  const {changedEntities,fields,ranges,originals,turns}=frame;
  for(let i=0;i<fields.length;i++){
   const entity=changedEntities[i],field=fields[i];
   originals[i]=entity[field];
   entity[field]=ranges[i*2]+ranges[i*2+1]*mix;
  }
  for(const turn of turns){
   const {entity,x,y,ax,ay,bx,by}=turn;
   turn.oldX=entity[x];turn.oldY=entity[y];
   if(mix===0||ax===bx&&ay===by){entity[x]=ax;entity[y]=ay;}
   else if(mix===1){entity[x]=bx;entity[y]=by;}
   else{
    const angle=turn.start+turn.sweep*mix,length=turn.from+(turn.to-turn.from)*mix;
    entity[x]=Math.cos(angle)*length;entity[y]=Math.sin(angle)*length;
   }
  }
  game.time=Math.max(before.time,Math.min(last.time,target));
  try{return callback();}finally{
   game.time=oldTime;
   game.unitStrideBlend=oldStride;
   for(const turn of turns){turn.entity[turn.x]=turn.oldX;turn.entity[turn.y]=turn.oldY;}
   for(let i=0;i<fields.length;i++)changedEntities[i][fields[i]]=originals[i];
   frame.active=false;
  }
 }
}

export class MultiplayerClient{
 constructor({origin=globalThis.location?.origin,fetchImpl=globalThis.fetch?.bind(globalThis),storage=globalThis.sessionStorage,onState=()=>{},onStatus=()=>{},onCommand=()=>{},onPending=()=>{},now=clock}={}){
  this.origin=new URL(origin).origin;this.fetchImpl=fetchImpl;this.storage=storage;this.onState=onState;this.onStatus=onStatus;this.onCommand=onCommand;this.onPending=onPending;this.now=now;
  this.session=null;this.game=null;this.lobby=null;this.sequence=0;this.queue=[];this.sending=false;this.running=false;this.timer=null;this.lastGood=0;this.etag=null;this.presentation=new PresentationBuffer();
  this.metrics={requests:0,receivedBytes:0,commands:0,commandRoundTrips:[],resyncs:0,pollFailures:0};
  this.generation=0;this.commandEpoch=0;this.pollPromise=null;this.controllers=new Set();this.commandControllers=new Set();
 }
 async request(route,{method='GET',body,hostToken,token=hostToken||this.session?.token,timeout=8000,etag,keepalive=false}={}){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout),headers={};
  this.controllers.add(controller);if(route==='/api/command')this.commandControllers.add(controller);
  if(token)headers.Authorization='Bearer '+token;
  if(body!==undefined)headers['Content-Type']='application/json';if(etag)headers['If-None-Match']=etag;
  try{
   this.metrics.requests++;const response=await this.fetchImpl(this.origin+route,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:controller.signal,cache:'no-store',credentials:'same-origin',referrerPolicy:'no-referrer',keepalive});
   if(response.status===304)return {unchanged:true};
   const content=await response.text();this.metrics.receivedBytes+=new TextEncoder().encode(content).byteLength;
   if(content.length>16*1024*1024)throw new ConnectionError('The host sent an oversized update.');
   let data;try{data=JSON.parse(content);}catch{throw new ConnectionError('The host returned an unreadable response.',response.status);}
   if(!response.ok)throw new ConnectionError(data.message||data.error||'The host refused the request.',response.status,data);
   return {...data,_etag:response.headers.get('ETag')};
  }catch(error){if(error.name==='AbortError')throw new ConnectionError('The host did not respond in time.');throw error;}finally{clearTimeout(timer);this.controllers.delete(controller);this.commandControllers.delete(controller);}
 }
 remember(){try{this.storage?.setItem('bannerlands-session:'+this.origin,JSON.stringify(this.session));}catch{}}
 forget(){
  try{this.storage?.removeItem('bannerlands-session:'+this.origin);}catch{}
  this.session=null;this.game=null;this.lobby=null;this.snapshot=null;this.etag=null;this.sequence=0;this.presentation=new PresentationBuffer();
 }
 async join({name='Guest',invite,hostToken,lobbyId}={}){
  this.close();this.forget();const generation=this.generation;
  this.onStatus('connecting','Reserving your house…');
  const data=await this.request(hostToken?'/api/host/session':'/api/join',{method:'POST',hostToken,body:{v:PROTOCOL_VERSION,gameVersion:GAME_VERSION,assetVersion:ASSET_VERSION,name,invite,lobbyId}});
  if(generation!==this.generation)throw new ConnectionError('This join request was cancelled.');
  this.session={token:data.token,team:data.team,sessionId:data.sessionId,host:!!hostToken||data.host===true};this.sequence=data.lastSeq||0;this.lobby=data.lobby;this.remember();this.running=true;
  await this.poll(true).catch(error=>{if(!this.session)throw error;});
  if(generation!==this.generation||!this.session)throw new ConnectionError('This join request was cancelled.');
  return data;
 }
 async restore(){
  this.close();const generation=this.generation;
  let saved;try{saved=JSON.parse(this.storage?.getItem('bannerlands-session:'+this.origin)||'null');}catch{return false;}
  if(!saved?.token)return false;this.session=saved;this.running=true;
  try{await this.poll(true);return generation===this.generation&&!!this.session;}catch(error){if(generation!==this.generation)return false;this.running=false;this.forget();if(error.status!==401&&error.status!==410)throw error;return false;}
 }
 attachCommands(game){
  game.remote=true;
  for(const type of COMMANDS)Object.defineProperty(game,type,{configurable:true,value:(...args)=>{
   // Bind upgrades to the observed tier and a rebuild to the current raid.
   // A second tap before sync must not buy a later, more expensive upgrade.
   if(type==='upgradeFarm'&&(args[1]==='level'||args[1]==='levies'||args[1]==='rebuild')){
    args[2]??=game.playerTeam;
    const farm=game.farms[args[0]];
    args[3]=args[1]==='rebuild'?farm?.recoveryUntil:farm?.level;
   }
   const result=this.send(type,args);
   return type==='placeFormation'&&result.ok?{...result,formation:args[1]}:result;
  }});
  // No command or browser menu can run a second simulation.
  game.update=()=>{};game.updateAftermath=()=>{};
 }
 send(type,args){
  if(!this.running||!this.session||this.lobby?.status!=='in-progress')return {ok:false,message:'Commands are available after the match starts.'};
  if(this.now()-this.lastGood>5000)return {ok:false,message:'Connection lost. Reconnecting to your house…'};
  if(this.queue.length>=32)return {ok:false,message:'Too many pending commands. Wait for the host.'};
  const envelope={v:PROTOCOL_VERSION,matchId:this.lobby.matchId,seq:++this.sequence,type,args:cloneArgs(args)};
  this.game.lastPendingCommand=envelope.seq;
  this.queue.push(envelope);this.onPending(envelope);this.flushCommands();return {ok:true,pending:true,seq:envelope.seq,message:'Order sent · awaiting host confirmation.'};
 }
 async flushCommands(){
  if(this.sending)return;this.sending=true;const epoch=this.commandEpoch,generation=this.generation;
  try{
   while(this.running&&this.queue.length&&epoch===this.commandEpoch&&generation===this.generation){
    const envelope=this.queue[0],start=this.now();let result;
    // A retry always carries the identical sequence and body. An uncertain
    // purchase/order cannot be executed twice after a lost response.
    try{result=await this.request('/api/command',{method:'POST',body:envelope});}
    catch(error){
     if(epoch!==this.commandEpoch||generation!==this.generation)return;
     if(error.status===401||error.status===410){this.running=false;this.forget();this.onStatus('closed',error.message);break;}
     if(error.data?.code==='match'){this.queue.length=0;this.onCommand({ok:false,message:'The match changed. Issue this order again after synchronization.'},envelope);break;}
     if(error.data?.seq===envelope.seq){this.queue.shift();this.onCommand(error.data,envelope);continue;}
     if(error.data?.expectedSeq){this.queue.length=0;this.sequence=error.data.expectedSeq-1;this.onCommand({ok:false,message:'Command order was interrupted. Issue your next order again.'},envelope);break;}
     if(error.status&&![429,502,503,504].includes(error.status)){this.queue.length=0;this.sequence=envelope.seq-1;this.onCommand({ok:false,message:error.message},envelope);break;}
     this.onStatus('reconnecting','Connection interrupted. Recovering your session…');
     await new Promise(resolve=>setTimeout(resolve,700));continue;
    }
    if(epoch!==this.commandEpoch||generation!==this.generation)return;
    this.queue.shift();this.metrics.commands++;this.metrics.commandRoundTrips.push(this.now()-start);if(this.metrics.commandRoundTrips.length>256)this.metrics.commandRoundTrips.shift();
    this.onCommand(result.result||result,envelope);
   }
  }finally{if(epoch===this.commandEpoch&&generation===this.generation)this.sending=false;}
 }
 poll(throwOnError=false){
  if(!this.running)return Promise.resolve();
  if(!this.pollPromise){const task=this.pollOnce(this.generation);this.pollPromise=task;const clear=()=>{if(this.pollPromise===task)this.pollPromise=null;};task.then(clear,clear);}
  return throwOnError?this.pollPromise:this.pollPromise.catch(()=>{});
 }
 async pollOnce(generation){
  if(!this.running)return;
  const started=this.now();let received=false;
  try{
   const data=await this.request('/api/state'+(!this.snapshot?'?initial=1':'?since='+this.snapshot.sequence),{etag:this.etag});if(!this.running||generation!==this.generation)return;this.lastGood=this.now();received=true;
   if(!data.unchanged){
    const nextLobby=data.lobby||this.lobby;
    if(this.lobby?.matchId!==nextLobby?.matchId){this.game=null;this.snapshot=null;this.etag=null;this.presentation=new PresentationBuffer();this.queue.length=0;this.sequence=0;this.commandEpoch++;this.sending=false;for(const controller of this.commandControllers)controller.abort();}
    this.lobby=nextLobby;
    if(data.session){
     this.sequence=Math.max(this.sequence,data.session.lastSeq||0);
     if(Object.keys(data.session).some(key=>data.session[key]!==this.session[key])){
      Object.assign(this.session,data.session);this.remember();
     }
    }
    if(data.delta){
     try{data.snapshot=applySnapshotDelta(this.snapshot,data.delta);}catch{this.snapshot=null;this.etag=null;this.metrics.resyncs++;return;}
    }
    if(data.snapshot){
     if(data.snapshot.v!==PROTOCOL_VERSION||data.snapshot.gameVersion!==GAME_VERSION||data.snapshot.assetVersion!==ASSET_VERSION)throw new ConnectionError('This host uses a different game version. Download the matching update.',409);
     if(!this.game){this.game=createRemoteGame(data.snapshot);this.attachCommands(this.game);}
     else applySnapshot(this.game,data.snapshot);
     this.snapshot=data.snapshot;
     this.presentation.push(data.snapshot,this.now());
    }
    this.etag=data._etag;this.onState({game:this.game,lobby:this.lobby,session:this.session});
   }
   this.onStatus('connected',this.lobby?.status==='in-progress'?'Connected · host runs the battle':'Connected · waiting in the lobby');
  }catch(error){
   if(generation!==this.generation||!this.running)return;
   received=false;
   this.lastError=error.message;this.metrics.pollFailures++;
   if(error.status===401||error.status===410||error.status===409){this.running=false;this.forget();this.onStatus('closed',error.message);}
   else this.onStatus('reconnecting','Reconnecting to the host. Your house remains reserved; the battle continues.');
   throw error;
  }finally{
   if(this.running&&generation===this.generation){
    // The host publishes every 100ms. Count transit and decoding toward that
    // interval, leaving time for input and drawing after a slow response.
    const now=this.now(),busy=received&&this.lobby?.status==='in-progress';
    const wait=now-this.lastGood>5000?1000:busy?Math.max(25,100-(now-started)):100;
    clearTimeout(this.timer);this.timer=setTimeout(()=>this.poll(),wait);
   }
  }
 }
 ready(ready,revision,assetsReady){return this.request('/api/ready',{method:'POST',body:{ready,revision,assetsReady}});}
 chooseHouse(team){return this.request('/api/house',{method:'POST',body:{team}});}
 start(revision){return this.request('/api/start',{method:'POST',body:{revision}});}
 synchronize(){
  if(!this.running||!this.game||!this.snapshot||this.lobby?.status!=='starting')return Promise.resolve();
  const matchId=this.lobby.matchId,generation=this.generation;
  if(this.synchronizedMatch===matchId)return Promise.resolve();
  if(this.synchronizingMatch===matchId&&this.syncPromise)return this.syncPromise;
  this.synchronizingMatch=matchId;
  const task=this.request('/api/synchronized',{method:'POST',body:{matchId,sequence:this.snapshot.sequence}}).then(data=>{
   if(this.running&&this.generation===generation&&this.lobby?.matchId===matchId)this.synchronizedMatch=matchId;
   return data;
  });
  this.syncPromise=task;const clear=()=>{if(this.syncPromise===task)this.syncPromise=null;};task.then(clear,clear);return task;
 }
 async leave(){
  const token=this.session?.token;this.close();this.forget();
  if(token)await this.request('/api/leave',{method:'POST',body:{},token,keepalive:true});
 }
 close(){this.running=false;this.generation++;this.commandEpoch++;clearTimeout(this.timer);this.queue.length=0;this.sending=false;this.pollPromise=null;for(const controller of this.controllers)controller.abort();}
}
