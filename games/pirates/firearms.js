import {Vector3 as V,Matrix4} from '../stonefall/three.module.js'
import {active,enemy,flagship,dist,clamp} from './voyage.js'
import {aimWatch,dropWatch,watchTargets,muzzle} from './crew.js'
import {deckObstacles,hullHalf} from './ship.js'
import {ground} from './islands.js'
import {musketHit} from './brawl.js'

const ballSpeed=164, recoil=.4, reload=3.9
const worldPoint=(host,v,h=0)=>{
 const out=new V(v.x,v.y+h,v.z)
 if(host.view)return out.applyMatrix4(host.view.matrixWorld)
 return out.applyAxisAngle(new V(0,1,0),host.a||0).add(new V(host.x,0,host.z))
}
const between=(v,a,b)=>v>=a&&v<=b
// Swept projectile against a standing body, in world metres. Sampling only at
// the end of a frame would let a musket ball travel right through a target.
export function rayBody(a,b,feet,r=.39){
 const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z
 const k=(feet.x-a.x)*x+(feet.z-a.z)*z
 const t=clamp(k/(x*x+z*z||1))
 const d=(a.x+x*t-feet.x)**2+(a.z+z*t-feet.z)**2
 if(d>r*r)return Infinity
 let lo=0,hi=1
 if(Math.abs(y)>.0001){
  const t0=(feet.y+.04-a.y)/y,t1=(feet.y+1.89-a.y)/y
  lo=Math.max(0,Math.min(t0,t1));hi=Math.min(1,Math.max(t0,t1))
 }else if(!between(a.y,feet.y+.04,feet.y+1.89))return Infinity
 if(lo>hi)return Infinity
 const u=clamp(t,lo,hi)
 return (a.x+x*u-feet.x)**2+(a.z+z*u-feet.z)**2<=r*r?u:Infinity
}
function obstructs(host,p,level){
 if(host.r){
  if(Math.hypot(p.x,p.z)>host.r*.83)return false
  const y=ground(host,p.x,p.z)
  return y==null||p.y<y
 }
 const y=p.y-host.deck
 if(Math.abs(p.z)>host.length*.5||Math.abs(p.x)>hullHalf(host,p.z)+.1)return false
 if(y<0)return true
 if(y<.9&&Math.abs(p.x)>hullHalf(host,p.z)-.24)return true
 return deckObstacles(host,level).some(b=>y<=b.h&&Math.abs(p.x-b.x)<b.w/2&&Math.abs(p.z-b.z)<b.d/2)
}
export function firstBlock(cover,a,b){
 for(const {host,inverse} of cover){
  const start=a.clone().applyMatrix4(inverse),end=b.clone().applyMatrix4(inverse)
  const r=host.r||host.length*.55
  if(Math.min(start.x,end.x)>r||Math.max(start.x,end.x)<-r||Math.min(start.z,end.z)>r||Math.max(start.z,end.z)<-r)continue
  const n=Math.ceil(start.distanceTo(end)/.13),p=new V()
  for(let j=1;j<=n;j++)if(obstructs(host,p.lerpVectors(start,end,j/n),0))return true
 }
 return false
}
function closestHit(targets,a,b,shot,wide=false){
 let best=null,t=Infinity
 for(const target of targets){
  if(target.dead||!shot.against(target))continue
  const at=rayBody(a,b,target.feet,wide?.53:.405)
  if(at<t){t=at;best=target}
 }
 return best?{target:best,t}:null
}

export function firearms(g,w,c,fx,melee,note){
 // Only live scene state belongs here. Keep renderer/actor pointers out of saves.
 const rounds=[],powder=[]
 Object.defineProperties(g,{rounds:{value:rounds},powder:{value:powder}})
 let targets=[],cover=[],hero=null,fight=null,lastScan=-1,readyAt=0
 const aiming=new WeakMap()
 function prepare(h,f){
  hero=h;fight=f;targets=[];cover=[]
  const own=flagship(g)
  const add=(unit,host,foe,watch=false)=>{
   targets.push({unit,host,foe,watch,feet:worldPoint(host,unit)})
  }
  if(h&&h.hp>0&&!h.swing)add(h,h.host,false)
  if(f)for(const u of f.units)if(u.hp>0)add(u,f.host,u.foe)
  for(const s of g.ships){
   if(!active(s)||!s.view?.parent||dist(own,s)>215)continue
   cover.push({host:s,inverse:new Matrix4().copy(s.view.matrixWorld).invert()})
   if(f?.host===s)continue
   for(const u of watchTargets(s))add(u,s,enemy(g,own,s),true)
  }
  if(h?.host.r&&h.host.view)cover.push({host:h.host,inverse:new Matrix4().copy(h.host.view.matrixWorld).invert()})
 }
 function wound(t,shooter,cannon=false){
  const u=t.unit
  if(t.dead)return false
  if(t.watch){
   if(!dropWatch(t.host,u))return false
   t.host.crew=Math.max(0,t.host.crew-1)
   t.dead=true
  }else if(fight&&(u===hero||fight.units.includes(u))){
   musketHit(fight,shooter,u,cannon?190:u.hero?58:108,melee)
   t.dead=!u.hp
  }else if(u===hero){
   u.hp=Math.max(0,u.hp-(cannon?100:56));melee('hit',u)
   t.dead=!u.hp
  }else return false
  if(shooter.hero){
   shooter.hitMark=.32
   if(t.dead)note('Enemy down')
  }
  return true
 }
 // Cannonballs use the same bodies and casualty accounting as small arms.
 g.hitCrew=(ball,from)=>{
  const hit=closestHit(targets,from,ball,{against:t=>t.watch?enemy(g,ball,t.host):t.foe!==enemy(g,flagship(g),ball)},true)
  if(!hit)return false
  const u={...hit.target.unit,x:hit.target.unit.x-ball.vx,z:hit.target.unit.z-ball.vz,foe:!hit.target.foe,hero:false}
  if(!wound(hit.target,u,true))return false
  fx('wood',ball,{x:0,y:1,z:0},.65)
  return true
 }
 g.exposed=s=>targets.some(t=>!t.dead&&t.host===s&&t.feet.y>s.deck-.85)
 function launch(u,host,from,dest,foe,watch=false){
  const eye=worldPoint(host,u,1.46)
  const direction=dest.clone().sub(from).normalize()
  const source=from.distanceTo(eye)<2.15?from:eye
  const speed=direction.multiplyScalar(ballSpeed)
  const b={x:source.x,y:source.y,z:source.z,vx:speed.x,vy:speed.y,vz:speed.z}
  powder.push({...b})
  fx('shot',source,direction.clone().normalize(),.75)
  // Never spawn a projectile on the far side of a mast or deck fitting.
  if(firstBlock(cover,eye,source)){fx('wood',eye,{x:0,y:1,z:0},.18);return}
  rounds.push({...b,shooter:u,life:1.13,against:t=>t.unit!==u&&
   (t.watch?(watch?enemy(g,host,t.host):foe?!t.host.faction:enemy(g,flagship(g),t.host)):t.foe!==foe)})
 }
 function crewFire(u,point){
  const to=worldPoint(u.host,point)
  const from=w.muzzleOf(u)||worldPoint(u.host,u,1.46)
  launch(u,u.host,from,to,u.foe)
 }
 function trigger(h){
  if(!h?.musket||h.attack||h.stun>0||h.pull||readyAt>g.t)return
  h.pull=h.aiming&&h.aimTime>.15?.04:.21
 }
 function shoot(h){
  const aim=w.aim(),eye=new V(aim.x,aim.y,aim.z)
  const end=eye.clone().addScaledVector(aim.dir,170)
  const hit=closestHit(targets,eye,end,{against:t=>t.foe})
  const target=eye.clone().lerp(end,hit?hit.t:.4)
  const from=w.muzzleOf(h)||worldPoint(h.host,h,1.46)
  const d=target.distanceTo(from)
  target.y+=4.905*(d/ballSpeed)**2
  if(!h.aiming){
   target.x+=d*(Math.random()-.5)*.031;target.z+=d*(Math.random()-.5)*.031
   target.y+=d*(Math.random()-.5)*.026
  }
  launch(h,h.host,from,target,false)
  readyAt=g.t+reload+recoil;h.pull=0;c.shake=.071
 }
 function pose(h,dt){
  if(!h)return
  h.hitMark=Math.max(0,(h.hitMark||0)-dt)
  h.reload=Math.max(0,readyAt-g.t)
  if(!h.musket||h.attack||h.stun>0){h.pull=0;return}
  h.a=c.yaw-(h.host.a||0)
  h.pitch=c.pitch
  h.aimTime=h.aiming?(h.aimTime||0)+dt:0
  if(h.pull>0){
   h.pull-=dt
   if(h.pull<=0){shoot(h);h.reload=reload+recoil}
  }
  if(h.reload>reload){h.action='fire';h.phase=clamp((reload+recoil-h.reload)/recoil)}
  else if(h.reload>0){h.action='reload';h.phase=1-h.reload/reload}
  else{h.action=h.aiming||h.pull?'aim':'musket';h.phase=h.action==='aim'?1:0}
 }
 function volley(){
  if(!g.engaged||g.t<6||g.link||g.dock!=null||g.t<lastScan+.16)return
  lastScan=g.t
  for(const t of targets){
   const u=t.unit,s=t.host
   if(!t.watch||!u.musket||u.reloading||t.dead||u.index>2)continue
   let victim=null,d=83
   for(const v of targets){
    if(v.dead||v.unit.level||!enemy(g,s,v.watch?v.host:flagship(g))||v.feet.y<(v.host.deck||0)-1.4)continue
    const range=t.feet.distanceTo(v.feet)
    if(range<d){victim=v;d=range}
   }
   if(!victim)continue
   const p=victim.feet.clone();p.y+=1.18
   const direction=p.clone().sub(t.feet);direction.y-=1.45
   const yaw=Math.atan2(-direction.x,-direction.z)-s.a,pitch=-Math.atan2(direction.y,d)
   const since=aiming.get(u.actor)??g.t
   if(g.t-since<1.2+.34*u.index){
    aiming.set(u.actor,since);aimWatch(s,u,'aim',pitch,yaw);continue
   }
   if(!aimWatch(s,u,'fire',pitch,yaw))continue
   aiming.delete(u.actor)
   p.x+=(Math.random()-.5)*.028*d;p.z+=(Math.random()-.5)*.028*d;p.y+=(Math.random()-.5)*.021*d
   launch(u,s,muzzle(u.actor,new V()),p,t.foe,true)
  }
 }
 function update(dt){
  volley()
  for(let i=rounds.length-1;i>=0;i--){
   const b=rounds[i],start=new V(b.x,b.y,b.z)
   b.life-=dt;b.vy-=9.81*dt
   b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt
   const end=new V(b.x,b.y,b.z),hit=closestHit(targets,start,end,b)
   if(hit)end.lerpVectors(start,end,hit.t)
   if(b.y<=0||firstBlock(cover,start,end)){
    fx(b.y<=0?'water':'wood',end,{x:0,y:1,z:0},.22);b.life=0
   }else if(hit&&wound(hit.target,b.shooter))b.life=0
   if(b.life<=0)rounds.splice(i,1)
  }
 }
 return {prepare,pose,trigger,crewFire,update}
}