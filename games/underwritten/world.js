import * as T from "./vendor/three.mjs";
import {makeOffice} from "./office.js?v=desk2";
import {makePerson} from "./people.js?v=desk2";
import {deskControls} from "./desk-controls.js";

const clamp=(x,a,b)=>Math.min(b,Math.max(x,a)), dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const turn=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k;
const yawTo=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const stage=document.querySelector('#stage');
export function makeWorld({state,visit,near,hint,tick,canWalk,sound,onDesk}){
 const renderer=new T.WebGLRenderer({canvas:stage,antialias:true,alpha:false,powerPreference:'high-performance'});
 const scene=new T.Scene(), cam=new T.PerspectiveCamera(45,1,.085,180);
 scene.background=new T.Color(0xb6e5f3);
 scene.fog=new T.FogExp2(0xc9e7ef,.019);
 const sun=new T.DirectionalLight(0xffebcc,1.85);
 sun.position.set(-8,12,-5);
 scene.add(new T.HemisphereLight(0xfff9ef,0xf4d8cd,1.88),sun);
 const office=makeOffice(T,scene),{stations,blocks,bounds}=office;
 const actors={}, labels={}, hero=makePerson(T,'McGoofy');
 scene.add(hero);
 const pos=new T.Vector3(), v=new T.Vector3(), ray=new T.Raycaster(), ground=new T.Plane(new T.Vector3(0,1,0),0);
 for(const [name,s] of Object.entries(stations)){
   if(name!=='Desk'&&name!=='Shop'){
     let a=actors[name]=makePerson(T,name);
     scene.add(a);a.position.set(s.x,0,s.z);a.rotation.y=s.yaw||0;
   }
   let label=labels[name]=document.createElement('button');
   label.className='pin';label.textContent=name==='Desk'?'My desk':name==='Shop'?'Supplies':name;
   label.onclick=()=>walk(name);
   document.querySelector('#pins').append(label);
 }
 let keys=new Set(),stick={x:0,z:0}, target='', destination='', path=[], mode='title', talk='', busy=false;
 let loadout='',seated=false,deskSide=1,typing=true;
 const desk=office.desk;
 const handles=deskControls({T,stage,desk,cam,scene,mode:()=>mode,signal:onDesk,hint,sound});
 let az=0, pitch=.416, zoom=7.5, t=0, lastNear, lastFoot=0, velocity=0, cheer=0, dirty=true, desiredFps=60;
 let pxLimit=1.75;
 const solid=blocks.map(b=>({...b}));for(let [name,s] of Object.entries(stations)) if(actors[name])solid.push({x:s.x,z:s.z,w:.42,d:.42});
 function free(x,z,r=.3){
   if(x<bounds.minX+r||x>bounds.maxX-r||z<bounds.minZ+r||z>bounds.maxZ-r)return false;
   for(let b of solid)if(Math.abs(b.x-x)<b.w*.5+r&&Math.abs(b.z-z)<b.d*.5+r)return false;
   return true;
 }
 const size=.26,cols=1+Math.floor((bounds.maxX-bounds.minX)/size),rows=1+Math.floor((bounds.maxZ-bounds.minZ)/size);
 const pts=Array.from({length:cols*rows},(_,i)=>({x:bounds.minX+(i%cols)*size,z:bounds.minZ+Math.floor(i/cols)*size}));
 const valid=pts.map(p=>free(p.x,p.z,.33));
 const queue=new Int32Array(pts.length), prev=new Int32Array(pts.length);
 function clear(a,b){let n=Math.ceil(dist(a,b)/.09);for(let i=1;i<=n;i++)if(!free(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n,.298))return false;return true}
 function route(a,b){
   if(clear(a,b))return [b];
   let id=0,best=Infinity;
   for(let i=0;i<pts.length;i++)if(valid[i]){
     let d=dist(a,pts[i]);if(d<best&&d<1.6&&clear(a,pts[i])){id=i;best=d}
   }
   if(best===Infinity)return [];
   let j=0,end=1;queue[0]=id;prev.fill(-1);prev[id]=id;best=dist(pts[id],b);
   while(j<end){
     const u=queue[j++],d=dist(pts[u],b);if(d<best){id=u;best=d;if(d<.2)break}
     for(const h of [1,-1,cols,-cols]){let i=u+h;if(valid[i]&&prev[i]===-1){queue[end++]=i;prev[i]=u}}
   }
   const raw=[];if(clear(pts[id],b))raw.push(b);
   for(;;id=prev[id]){raw.push(pts[id]);if(prev[id]===id)break}
   const sm=[];let cur=a;
   for(let i=0;i<raw.length;){if(clear(cur,raw[i])){sm.push(raw[i]);cur=raw[i];raw.length=i;i=0}else i++}
   return sm;
 }
 const spot=name=>({x:stations[name].tx,z:stations[name].tz});
 function reset(){
   let p=state.pos;
   if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z)||!free(p.x,p.z))p={x:0,z:3};
   pos.set(p.x,0,p.z);hero.rotation.y=p.yaw??Math.PI;az=p.az||0;
   updateOffice();desk.load(state.deskLayout||{});
 }
 function updateOffice(){
   actors.Beam.visible=!!state.assistant;
   office.decorate([...state.equipped,...(state.i>=100?['gold']:[])]);
 }
 function resize(){
   const w=innerWidth,h=innerHeight;
   renderer.setPixelRatio(Math.min(devicePixelRatio,pxLimit,Math.max(1,Math.sqrt(2160000/w/h))));
   renderer.setSize(w,h,false);cam.aspect=w/h;cam.fov=cam.aspect<.83?57:45;cam.updateProjectionMatrix();
 }
 addEventListener('resize',resize);reset();resize();
 // Colleagues on errands share the same walkable floor as the player.
 const commuters=['Mint','Nok','Chai'].map((name,i)=>{
   const obj=makePerson(T,name),start=['Arun','Lek','Kwan'][i];
   scene.add(obj);obj.position.set(spot(start).x,0,spot(start).z);
   return {obj,stops:[['Nida','Arun','Jin','Kwan'],['Dao','Lek','Shop','Somchai'],['Kwan','Somchai','Desk','Jin']][i],i,wait:i*3,path:[]}
 });
 function errands(dt){
   for(const a of commuters){
     let p=a.obj.position;
     a.obj.visible=dist(p,pos)>1.05&&(!talk||dist(p,stations[talk])>2.8)&&(!seated||dist(p,stations.Desk)>4);
     let speed=0;
     if((a.wait-=dt)<=0){
       if(!a.path.length){
         const next=spot(a.stops[a.i++%a.stops.length]);a.path=route(p,next);
       }
       if(a.path.length){
         let q=a.path[0],k=dist(p,q),r=Math.min(1,dt*1.6/(k||1));
         a.obj.rotation.y=turn(a.obj.rotation.y,yawTo(p,q),1-Math.exp(-dt*10));
         p.x+=(q.x-p.x)*r;p.z+=(q.z-p.z)*r;speed=.55;
         if(r===1)a.path.shift();
       }
       if(!a.path.length)a.wait=3+(a.i%4);
     }
     if(a.obj.visible)a.obj.userData.animate(t,speed,speed?'idle':'talk');
   }
 }
 const ring=new T.Mesh(new T.RingGeometry(.53,.59,40),new T.MeshBasicMaterial({color:0xffd44b,side:T.DoubleSide}));
 scene.add(ring);ring.rotation.x=-Math.PI/2;
 function closest(){
   let n='',best=2.48;
   for(let [k,s] of Object.entries(stations)){
     if(k==='Beam'&&!state.assistant)continue;
     let d=Math.min(dist(s,pos),dist(spot(k),pos)+.85); if(d<best){n=k;best=d}
   }return n
 }
 function stop(){path=[];destination='';keys.clear();stick.x=stick.z=0}
 function arrived(name){
   if(!canWalk())return;
   if(dist(pos,spot(name))>1.2&&dist(pos,stations[name])>2.8){hint('Try the other side of the desk.');return}
   stop();hero.rotation.y=yawTo(pos,stations[name]);savePos();visit(name)
 }
 function walk(name){
   if(!stations[name]||!canWalk())return;
   if(name==='Beam'&&!state.assistant)return hint('Hire Beam at Supplies after your second promotion.');
   stop();let end=spot(name);
   if(dist(pos,end)<.42)return arrived(name);
   destination=name;path=route(pos,end);sound('tap');
   if(!path.length)arrived(name)
 }
 function savePos(){state.pos={x:pos.x,z:pos.z,yaw:hero.rotation.y,az}}
 const movement=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','KeyQ','KeyE'];
 addEventListener('keydown',e=>{
   if(!canWalk()||e.ctrlKey||e.metaKey||e.altKey||e.target.matches('input,textarea,select'))return;
   if(movement.includes(e.code)){keys.add(e.code);e.preventDefault()}
   if((e.code==='Space'||e.code==='Enter')&&!e.repeat&&e.target.tagName!=='BUTTON'){
     e.preventDefault();walk(closest()||target)
   }
 });
 addEventListener('keyup',e=>keys.delete(e.code));
 addEventListener('blur',stop);
 let drag;
 stage.addEventListener('pointerdown',e=>{
   if(!canWalk())return;
   stage.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
 });
 stage.addEventListener('pointermove',e=>{
   if(e.pointerId!==drag?.id||!canWalk())return;
   let dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(Math.hypot(dx,dy)>6||drag.moved){az-=dx*.006;pitch=clamp(pitch+dy*.004,.23,1.12);drag={x:e.clientX,y:e.clientY,id:e.pointerId,moved:true}}
 });
 stage.addEventListener('pointercancel',()=>drag=null);
 stage.addEventListener('pointerup',e=>{
   if(!canWalk()||drag?.id!==e.pointerId||drag.moved)return;
   drag=null;const u=e.clientX,w=e.clientY;
   let pick='',best=1;
   for(let [name,s] of Object.entries(stations)){
     if(name==='Beam'&&!state.assistant)continue;
     v.set(s.x,1,s.z).project(cam);if(v.z>1)continue;
     let r=clamp(innerHeight*.64/cam.position.distanceTo({x:s.x,y:1,z:s.z}),23,87);
     let d=Math.hypot((u-(v.x+1)*innerWidth/2)/(r*.63),(w-(1-v.y)*innerHeight/2)/r);
     if(d<best){pick=name;best=d}
   }
   if(pick)return walk(pick);
   ray.setFromCamera({x:u/innerWidth*2-1,y:1-w/innerHeight*2},cam);
   if(ray.ray.intersectPlane(ground,v)){
     destination='';path=route(pos,{x:clamp(v.x,bounds.minX,bounds.maxX),z:clamp(v.z,bounds.minZ,bounds.maxZ)});
   }
 });
 stage.addEventListener('wheel',e=>{if(canWalk()){zoom=clamp(zoom+.004*e.deltaY,4.1,11);e.preventDefault()}},{passive:false});
 const joy=document.querySelector('#stick');
 function moveJoy(e){
   if(!joy.hasPointerCapture(e.pointerId))return;
   let r=joy.getBoundingClientRect(),dx=e.clientX-r.x-r.width/2,dy=e.clientY-r.y-r.height/2,d=Math.max(r.width*.32,Math.hypot(dx,dy));
   stick.x=dx/d;stick.z=dy/d;joy.firstElementChild.style.transform='translate('+stick.x*28+'px,'+stick.z*28+'px)';
 }
 joy.onpointerdown=e=>{joy.setPointerCapture(e.pointerId);moveJoy(e)};joy.onpointermove=moveJoy;
 joy.onlostpointercapture=()=>{stick.x=stick.z=0;joy.firstElementChild.style.transform=''};
 function move(dt){
   const down=(a,b)=>Number(keys.has(a)||keys.has(b));
   az+=dt*(down('KeyQ')-down('KeyE'))*2;
   let x=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')+stick.x,z=down('KeyS','ArrowDown')-down('KeyW','ArrowUp')+stick.z;
   let d=Math.hypot(x,z),len=dt*(keys.has('ShiftLeft')?6:4.5),dx=0,dz=0;
   if(d>.09){
     path=[];destination='';
     dx=(x*Math.cos(az)+z*Math.sin(az))*len/Math.max(1,d);dz=(z*Math.cos(az)-x*Math.sin(az))*len/Math.max(1,d);
   }else if(path.length){
     let p=path[0],k=dist(p,pos);dx=(p.x-pos.x)*Math.min(1,len/(k||1));dz=(p.z-pos.z)*Math.min(1,len/(k||1));
     if(k<=len)path.shift()
   }
   if(dx||dz){
     hero.rotation.y=turn(hero.rotation.y,Math.atan2(dx,dz),1-Math.exp(-19*dt));
     if(free(pos.x+dx,pos.z+dz,.295)){pos.x+=dx;pos.z+=dz}
     else{if(free(pos.x+dx,pos.z,.295))pos.x+=dx;if(free(pos.x,pos.z+dz,.295))pos.z+=dz;path=[]}
     if(t-lastFoot>.31){sound('step');lastFoot=t}
     savePos()
   }
   if(!path.length&&destination){let n=destination;destination='';arrived(n)}
   let n=closest();if(n!==lastNear){lastNear=n;near(n)}
   return Math.min(1,Math.hypot(dx,dz)/Math.max(.001,len))
 }
 const focus=new T.Vector3(),aim=new T.Vector3(),eye=new T.Vector3();
 function camera(dt){
   let title=mode==='title',s=stations[talk],wide=cam.aspect>1.1;
   hero.visible=!s&&mode!=='edit';
   if(title){
     hero.position.set(0,0,3);hero.rotation.y=.10+Math.sin(t*.48)*.12;
     const x=wide?-1.04:0;
     aim.set(x,wide?.98:.72,3);eye.set(x+.44+Math.sin(t*.17)*.25,wide?1.63:1.62,wide?6.04:5.96);
   }else if(seated){
     const {seat,surface}=desk;
     hero.position.set(seat.x,seat.y,seat.z);hero.rotation.y=seat.yaw;
     const work=mode==='work';
     if(mode==='edit'){
       const r=Math.max(innerHeight<530?4.7:4.15,2.52/(Math.tan(cam.fov*Math.PI/360)*cam.aspect));
       aim.set(surface.x,surface.y,surface.z-.49);
       eye.set(aim.x,aim.y+r*.944,aim.z+r*.33);
     }else{
       const r=cam.aspect<.9?Math.max(3.85,1.28/(Math.tan(cam.fov*Math.PI/360)*cam.aspect)):3.36;
       const padding=work&&wide?Math.min(1.2,cam.aspect*.62):0;
       aim.set(seat.x+.61*padding,1.29,seat.z-.53-deskSide*.79*padding);
       eye.set(aim.x+deskSide*r*.72,aim.y+r*.56,aim.z+r*.51);
     }
   }else{
     hero.position.copy(pos);
     let a=az,h=pitch,r=zoom,ox=0;
     aim.copy(pos);aim.y=.9;
     if(s&&talk!=='Shop'){
       aim.set(s.x,1.18,s.z);a=s.yaw||0;h=.21;r=wide?3.55:3.9;ox=wide?1.04:0;
       if(cam.aspect<.9){aim.y=-.3;h=.36;r=4.55}
     }
     if(ox) {aim.x+=ox*Math.cos(a);aim.z-=ox*Math.sin(a)}
     eye.set(aim.x+Math.sin(a)*Math.cos(h)*r,aim.y+Math.sin(h)*r,aim.z+Math.cos(a)*Math.cos(h)*r);
   }
   let k=(dirty||state.reduced)?1:1-Math.exp(-dt*10);
   focus.lerp(aim,k);cam.position.lerp(eye,k);cam.lookAt(focus);cam.updateMatrixWorld();dirty=false;
 }
 function markers(){
   let visible=mode==='play'&&!talk;
   ring.visible=visible&&!!(destination||target||path.length);
   if(ring.visible){let p=path.length?path[path.length-1]:spot(destination||target);ring.position.set(p.x,.036,p.z);ring.scale.setScalar(1+.08*Math.sin(5*t))}
   for(let [name,s] of Object.entries(stations)){
     let el=labels[name],goal=destination?name===destination:target===name;
     let show=visible&&(goal||dist(pos,s)<(innerWidth<640?4.9:8))&&(name!=='Beam'||state.assistant);
     if(show){
       v.set(s.x,actors[name]?2.22:1.45,s.z).project(cam);
       let x=(v.x+1)*innerWidth*.5,y=(1-v.y)*innerHeight*.5;
       show=v.z<1&&Math.abs(v.x)<.95&&y>90&&y<innerHeight-104;
       if(show){
         if(el.classList.contains('goal')!==goal)el.classList.toggle('goal',goal);
         el.style.transform='translate(-50%,-100%) translate('+Math.round(x)+'px,'+Math.round(y)+'px)';
       }
     }
     if(el.hidden===!!show)el.hidden=!show;
   }
 }
 let lastDraw=0,slow=0;
 function frame(now){
   requestAnimationFrame(frame);
   if(document.hidden)return;
   let paused=mode==='pause';
   if(now-lastDraw<(paused?92:1000/desiredFps-1))return;
   const delta=(now-lastDraw)*.001||.016;lastDraw=now;
   if(delta>.04&&!paused&&delta<.3&&++slow===42){desiredFps=30;pxLimit=1.12;resize()}
   let dt=Math.min(.07,delta);
   if(!paused)t+=dt;
   tick(Math.min(.5,delta));
   let speed=mode==='play'&&canWalk()?move(dt):0;
   velocity+=(speed-velocity)*(1-Math.exp(-14*dt));
   if(mode!=='title')savePos();
   camera(dt);
   hero.userData.animate(t,velocity,seated?'sit':mode==='title'?'idle':loadout||(t<cheer?'cheer':busy?'panic':'idle'),typing);
   for(let [name,obj] of Object.entries(actors)){
     if(!obj.visible)continue;
     let s=stations[name],isTalk=name===talk;
     let yaw=isTalk?s.yaw:dist(s,pos)<2.5&&mode!=='title'?yawTo(s,pos):s.yaw;
     obj.rotation.y=turn(obj.rotation.y,yaw||0,1-Math.exp(-dt*6));
     obj.userData.animate(t,0,isTalk?'talk':(name==='Beam'&&state.jobs?.length)?'write':'idle');
   }
   errands(paused?0:dt);office.update(t,dt,cam,pos);markers();renderer.render(scene,cam);
 }
 requestAnimationFrame(frame);
 return {walk,stop,updateOffice,stations,spot,route,closest,desk,handles,
  switchSide(){deskSide*=-1},
  carry(kind){
    // Step away from the counter facing the aisle so the handoff is visible.
    if(kind==='parcel'&&kind!==loadout&&mode==='play')hero.rotation.y=az-.54;
    loadout=kind;
  },
  setTarget(n){target=n},recenter(){az=0;pitch=.416;zoom=7.5},
  view(m,n=''){
    if(mode==='title'&&m!=='title'){reset();dirty=true}
    if(m==='edit'||mode==='edit')dirty=true;
    mode=m;talk=n;stop();handles.clear();
    seated=['desk','edit','work'].includes(m);
    if(seated){
      const kb=desk.layout().keyboard;
      typing=Math.hypot(kb.x-desk.seat.x,kb.z+.435)<.18&&Math.abs(Math.sin(kb.rotation))<.1;
    }
    desk.setSeated(seated);desk.setEditing(m==='edit');
  },
  cheer(){cheer=t+1.5},panic(b){busy=b},reset,
  place(){return {x:pos.x,z:pos.z}}
 }
}
