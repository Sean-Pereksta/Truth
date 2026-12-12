import assert from 'node:assert/strict';
import {PresentationBuffer,MultiplayerClient} from '../../multiplayer/client.js';
import {createMatchServer} from '../multiplayer-server.mjs';
import {COMPATIBILITY} from '../../multiplayer/protocol.js';
import {unitPresentationPhase} from '../../local-presentation.js';
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(predicate){for(let i=0;i<100;i++){if(predicate())return;await sleep(30);}throw new Error('Timed out waiting for client recovery.');}
const memory=new Map(),storage={getItem:key=>memory.get(key)||null,setItem:(key,value)=>memory.set(key,value),removeItem:key=>memory.delete(key)};
const match=await createMatchServer({config:{enemies:1,scale:'standard',seed:44277},lobby:{public:true,maxHumans:2},simulation:false});
let loseReply=true,rateLimit=true;const results=[];
const transport=async(url,options)=>{
 if(url.endsWith('/api/join'))assert.equal(JSON.parse(options.body).lobbyId,match.getLobby().id);
 if(url.endsWith('/api/command')&&rateLimit){rateLimit=false;return new Response(JSON.stringify({ok:false,code:'rate',message:'Try again.'}),{status:429});}
 const response=await fetch(url,options);
 if(url.endsWith('/api/command')&&loseReply){loseReply=false;await response.text();throw new TypeError('Simulated lost acknowledgement');}
 return response;
};
const client=new MultiplayerClient({origin:match.url,storage,fetchImpl:transport,onCommand:result=>results.push(result)});
try{
 const host=await fetch(match.url+'/api/host/session',{method:'POST',headers:{Authorization:'Bearer '+match.hostToken,'Content-Type':'application/json'},body:JSON.stringify(COMPATIBILITY)}).then(r=>r.json());
 await client.join({name:'Guest',lobbyId:match.getLobby().id});
 const req=(route,body,token=host.token)=>fetch(match.url+route,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)}).then(async r=>{const value=await r.json();assert.equal(r.ok,true,JSON.stringify(value));return value;});
 const revision=(await match.getLobby()).revision;
 await req('/api/ready',{ready:true,assetsReady:true,revision});await client.ready(true,revision,true);await req('/api/start',{revision});await client.poll(true);
 const hostWorld=await fetch(match.url+'/api/state?initial=1',{headers:{Authorization:'Bearer '+host.token}}).then(r=>r.json());
 await req('/api/synchronized',{matchId:hostWorld.lobby.matchId,sequence:hostWorld.snapshot.sequence});await client.synchronize();await client.poll(true);
 assert.equal(client.game.playerTeam,1);
 const before=client.game.teams[1].gold;const sent=client.game.recruit('infantry');assert.equal(sent.pending,true);
 await until(()=>results.length===1);await client.poll(true);
 assert.equal(results[0].ok,true);assert.equal(results[0].duplicate,true,'A lost reply retries the identical command');
 assert.ok(client.game.teams[1].gold<before);const after=client.game.teams[1].gold;
 const ids=client.game.units.filter(u=>u.team===1).map(u=>u.id);client.game.hold(ids);await until(()=>results.length===2);
 assert.equal(results[1].ok,true,'Rate-limited command does not break later order sequences');await client.poll(true);assert.equal(client.game.teams[1].gold,after,'Retry does not spend twice');
 // A rejected command consumes its acknowledged sequence. The next valid
 // command still executes in order and cannot move another player's army.
 const enemy=client.game.units.find(u=>u.team===0);client.game.hold([enemy.id]);await until(()=>results.length===3);assert.equal(results[2].ok,false);client.game.hold(ids);await until(()=>results.length===4);assert.equal(results[3].ok,true);
 const token=client.session.token;client.close();
 let releaseLeave;const leaveGate=new Promise(resolve=>{releaseLeave=resolve;});
 const restored=new MultiplayerClient({origin:match.url,storage,fetchImpl:async(url,options)=>{
  if(url.endsWith('/api/leave')){assert.equal(options.headers.Authorization,'Bearer '+token);assert.equal(options.keepalive,true);await leaveGate;}
  return fetch(url,options);
 }});
 assert.equal(await restored.restore(),true);assert.equal(restored.session.token,token);assert.equal(restored.game.playerTeam,1);assert.equal((await match.getLobby()).players.length,2);
 const leaving=restored.leave();
 try{
  assert.equal(restored.session,null);assert.equal(restored.game,null);assert.equal(restored.lobby,null);
  assert.equal(restored.running,false);assert.equal(storage.getItem('bannerlands-session:'+match.url),null);
  assert.equal(await new MultiplayerClient({origin:match.url,storage}).restore(),false);
  assert.equal(match.getLobby().players.length,2,'The client already left while server acknowledgement is pending');
 }finally{releaseLeave();await leaving;}
 assert.equal(match.getLobby().players.length,1,'Explicit leave releases the running campaign seat');
 console.log('PASS client retries lost acknowledgements and rate limits, preserves ordered rejection recovery, reconnects one session without duplicate purchases.');
}finally{client.close();await match.close();}

const buffer=new PresentationBuffer({delay:.1}),unit={id:7,x:10,y:0,phase:9},game={time:2,units:[unit]};
buffer.push({sequence:1,time:1,units:[{id:7,x:0,y:0,phase:4}]},1000);
buffer.push({sequence:2,time:2,units:[{id:7,x:10,y:0,phase:9}]},2000);
buffer.draw(game,2000,()=>{
  assert.ok(unit.x>0&&unit.x<10);
  assert.ok(game.time>1&&game.time<2);
  assert.equal(unitPresentationPhase(game,unit,1),4+unit.x*.5,'Gait advances with position on the same presentation clock');
  assert.equal(unit.phase,9,'The presentation leaves authoritative stride intact even during the draw');
});
assert.equal(unit.x,10);assert.equal(unit.phase,9);assert.equal(game.time,2);
buffer.draw(game,10000,()=>assert.equal(unit.x,10,'A stale connection never extrapolates beyond the authoritative world'));
buffer.push({sequence:3,time:2.1,units:[{id:7,x:20,y:0}]},10010);unit.x=20;game.time=2.1;
buffer.draw(game,10010,()=>assert.ok(unit.x>=10,'A new update after a stall never reverses presentation time.'));
assert.throws(()=>buffer.draw(game,2000,()=>{throw new Error('draw');}));assert.equal(unit.x,20);
assert.equal(game.unitStrideBlend,undefined,'The stride clock is restored even on draw errors');
const sharedId=unit.id;
const building={id:sharedId,x:30,y:3},fx={id:sharedId,x:5,y:0};
game.buildings=[building];game.effects=[fx];
const motion=new PresentationBuffer({delay:.1});
for(const [sequence,x] of [[1,0],[2,10],[3,20]]){
  motion.push({sequence,time:sequence/10,units:[{id:sharedId,x,y:0}],buildings:[{id:sharedId,x:30,y:3}],effects:[{id:sharedId,x:x/2,y:0}]},sequence*100);
}
const seen=[];
for(const now of [300,309,320])motion.draw(game,now,()=>{
  seen.push(unit.x);assert.equal(building.x,30);assert.equal(fx.x,unit.x/2);
});
assert.ok(seen[0]<seen[1]&&seen[1]<seen[2]);assert.equal(unit.x,20);assert.equal(fx.x,5);
assert.throws(()=>motion.draw(game,325,()=>{throw Error('aborted draw');}),/aborted draw/);
assert.equal(unit.x,20);assert.equal(fx.x,5);
console.log('PASS interpolation restores authoritative state even on draw errors and never extrapolates hidden or stale movement.');

// Keep position fixed so a turn must use the display clock, independent of gait.
const turns=new PresentationBuffer({delay:.2});
const soldier=(id,facingX,facingY)=>({id,x:4,y:2,facingX,facingY});
const heading=(id,angle)=>soldier(id,Math.cos(angle),Math.sin(angle));
const start=[
 soldier(1,1,0),soldier(2,-1,-0),heading(3,0),heading(4,0),heading(5,Math.PI-.2),
 soldier(6,1,-1),soldier(7,0,0),soldier(8,1,NaN),soldier(9,Infinity,1),{id:10},
 soldier(11,1,0),soldier(12,1,0)
];
const finish=[
 soldier(1,-1,-0),soldier(2,1,0),heading(3,Math.PI-.001),heading(4,-Math.PI+.001),heading(5,-Math.PI+.2),
 soldier(6,1,1),soldier(7,0,1),soldier(8,0,1),soldier(9,0,-1),{id:10},
 soldier(11,0,1),soldier(12,0,1)
];
const formation={id:1,faceX:0,faceY:-1};
const view={time:1.1,units:structuredClone(finish),placedFormations:new Map([[1,{...formation}]])};
Object.freeze(view.units[10]);
view.units[11]={id:12,x:4,y:2}; // Heading absent from the current authoritative entity.
const original=structuredClone(view);
turns.push({sequence:1,time:1,units:start,placedFormations:[{id:1,faceX:0,faceY:1}]},1000);
turns.push({sequence:2,time:1.1,units:finish,placedFormations:[formation]},1100);
const closeTo=(value,want)=>assert.ok(Math.abs(value-want)<1e-10,`Expected ${want}, saw ${value}`);
function checkTurn(t){
 closeTo(view.time,1+t*.1);
 const angles=[Math.PI*t,Math.PI*(1+t),(Math.PI-.001)*t,(-Math.PI+.001)*t,Math.PI-.2+.4*t,-Math.PI/4+Math.PI/2*t];
 for(const [i,angle] of angles.entries()){
  const length=i===5?Math.SQRT2:1;
  closeTo(view.units[i].facingX,Math.cos(angle)*length);
  closeTo(view.units[i].facingY,Math.sin(angle)*length);
 }
 assert.deepEqual(view.units.slice(6),original.units.slice(6),'No partial blends, fabricated headings or writes to frozen units');
 closeTo(view.placedFormations.get(1).faceX,-Math.sin(Math.PI*t));
 closeTo(view.placedFormations.get(1).faceY,Math.cos(Math.PI*t));
}
for(const t of [0,.25,.5,.75,1]){
 const now=1200+t*100;
 if(t===.5)assert.throws(()=>turns.draw(view,now,()=>{checkTurn(t);throw Error('turn interrupted');}),/turn interrupted/);
 turns.draw(view,now,()=>checkTurn(t));
 assert.deepEqual(view.units,original.units);
 assert.deepEqual(view.placedFormations,original.placedFormations);
 assert.equal(view.time,original.time);
}
console.log('PASS guest turns follow the shortest arc through reversals and angle seams, preserving complete headings on interrupted draws.');

// A steady ten-tick host on a jittery link. Once the buffer fills, a packet
// arriving 50 ms late must not freeze five frames then skip five to catch up.
const jitter=new PresentationBuffer();
const arrivals=[0,100,200,300,440,500,650,710,850,900,1000,1100,1200];
const runner={id:1,y:0,vx:2,vy:0},road={units:[runner]};
let next=0,previous;
for(let now=0;now<=1200;now+=10){
 if(arrivals[next]===now){
  road.time=next/10;runner.x=road.time*2;runner.phase=6+runner.x*9;
  jitter.push({...road,sequence:++next},now);
 }
 jitter.draw(road,now,()=>{
  if(now>=300)assert.ok(road.time-previous>.0084&&road.time-previous<.0116,'Pace corrections across delayed packets');
  previous=road.time;
  closeTo(runner.x,road.time*2);
  closeTo(unitPresentationPhase(road,runner),6+runner.x*9);
 });
}
closeTo(previous,1.05);
jitter.draw(road,1600,()=>closeTo(road.time,1.2));

// The first cavalry sample has no motionVX yet. Its first stride passes 2π,
// then a stationary collision correction shifts the rider without another step.
const rider=new PresentationBuffer({delay:.3});
const march=[
 {id:2,x:0,y:0,vx:0,vy:0,phase:6},
 {id:2,x:.1,y:0,vx:2,vy:0,motionVX:2,motionVY:0,phase:6.9},
 {id:2,x:.2,y:0,vx:0,vy:0,motionVX:0,motionVY:0,phase:7.8},
 {id:2,x:.2,y:.04,vx:0,vy:0,motionVX:0,motionVY:0,phase:7.8}
];
for(const [i,u] of march.entries())rider.push({time:i/10,sequence:i+1,units:[u]},i*100);
const horse={...march.at(-1)},field={time:.3,units:[horse]};
for(const [now,x,y,speed] of [[300,0,0,0],[350,.05,0,1],[400,.1,0,2],[450,.15,0,1],[500,.2,0,0],[550,.2,.02,0],[600,.2,.04,0]]){
 rider.draw(field,now,()=>{
  closeTo(horse.x,x);closeTo(horse.y,y);closeTo(horse.motionVX,speed);
  closeTo(unitPresentationPhase(field,horse),6+9*x);
 });
 assert.deepEqual(horse,march.at(-1));
}
console.log('PASS remote stride and position stay together across arrival jitter, starts, stops and collision corrections.');
