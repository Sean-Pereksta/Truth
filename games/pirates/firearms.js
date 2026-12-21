import {Vector3 as V,Matrix4} from '../stonefall/three.module.js'
import {active,enemy,flagship,dist,clamp} from './voyage.js'
import {marksmanSkill} from './volunteers.js'
import {crewProfile} from './opposition.js'
import {aimWatch,dropWatch,watchTargets,muzzle} from './crew.js'
import {deckObstacles,hullHalf} from './ship.js'
import {ground} from './islands.js'
import {musketHit} from './brawl.js'
import {gunsOnSide,gunManned,killGunner} from './stations.js'

const ballSpeed=164, recoil=.4, reload=3.9

// A passing volley has a short tactical effect. Keep its history off the
// hull and out of save data, and expire each casualty independently.
const casualties=new WeakMap()
function recentHits(g,s){
 const report=casualties.get(s)
 return report&&report.game===g&&report.faction===s.faction?report.hits:null
}
function recordLoss(g,s,u){
 const hits=(recentHits(g,s)||[]).filter(hit=>g.t-hit.time<5)
 hits.push({time:g.t,marksman:!!u.specialist,gunner:!!u.gun})
 casualties.set(s,{game:g,faction:s.faction,hits})
}
export function volleyReport(g,s){
 const hits=recentHits(g,s)
 if(!hits)return null
 let losses=0,marksmen=0,gunners=0
 for(const hit of hits){
  if(hit.time>g.t||g.t-hit.time>=5)continue
  losses++;marksmen+=+hit.marksman;gunners+=+hit.gunner
 }
 return losses?{losses,marksmen,gunners}:null
}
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
// The camera and live projectiles must agree about which plank is in front.
// Keep the contact in ship coordinates so pitch, roll and list move the ports.
function barrier(cover,a,b,any=false){
 let nearest=null
 for(const {host,inverse} of cover){
  const start=a.clone().applyMatrix4(inverse),end=b.clone().applyMatrix4(inverse)
  const half=host.r||host.beam*.5+.1,r=host.r||host.length*.5
  if(Math.min(start.x,end.x)>half||Math.max(start.x,end.x)<-half||Math.min(start.z,end.z)>r||Math.max(start.z,end.z)<-r)continue
  const n=Math.ceil(start.distanceTo(end)/.13),p=new V()
  // Skip open water between the rails, retaining the exact sample positions
  // for physical impacts. A full firing line checks many lanes at once.
  const dx=end.x-start.x,edge=Math.sign(dx)*half
  const first=dx?Math.max(1,Math.floor(n*(-edge-start.x)/dx)):1
  const last=dx?Math.min(n,Math.ceil(n*(edge-start.x)/dx)):n
  for(let j=first;j<=last&&j/n<(nearest?.t??2);j++){
   if(!obstructs(host,p.lerpVectors(start,end,j/n),0))continue
   if(any)return true
   nearest={host,t:j/n,p,start,end}
   break
  }
 }
 return nearest
}
export function firstBlock(cover,a,b){
 return !!barrier(cover,a,b,true)
}
// Check the aperture in ship.js, the iron barrel, then the gunner behind it.
// This is evaluated on impact, regardless of what the shooter originally aimed at.
function portHit({host:s,start,end,p}){
 if(s.r||p.y>=s.deck||Math.abs(Math.abs(p.x)-hullHalf(s,p.z))>.23)return
 const side=Math.sign(p.x),dx=end.x-start.x
 if(dx*side>=-.0001)return
 const dy=(end.y-start.y)/dx,dz=(end.z-start.z)/dx
 for(const gun of gunsOnSide(s,side)){
  const y=p.y+(gun.portX-p.x)*dy-gun.portY,z=p.z+(gun.portX-p.x)*dz-gun.z
  if(y<-.48||y>.46||Math.abs(z)>gun.halfWidth||!gunManned(s,gun))continue
  const back=gun.x-gun.portX
  if(Math.abs(z+back*dz)>.405||!between(.92+y+back*dy,.1,1.89))continue
  const along=clamp(-side*(y*dy+z*dz)/(dy*dy+dz*dz||1),s.beam<8?-1.14:-1.81,.8)
  if(Math.hypot(y+side*along*dy,z+side*along*dz)>.23)return gun
 }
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
 let targets=[],cover=[],hero=null,fight=null,lastScan=-1,readyAt=0,aimedPoint=null
 const aiming=new WeakMap()
 function prepare(h,f){
  if(f?.members&&!f.defending&&!f.landed)f=null
  hero=h;fight=f;targets=[];cover=[]
  const own=flagship(g)
  const add=(unit,host,foe,watch=false)=>{
   const owner=watch?host:foe?fight?.opponent:own
   targets.push({unit,host,foe,owner,watch,feet:worldPoint(host,unit)})
  }
  if(h&&h.hp>0&&!h.swing)add(h,h.host,false)
  if(f)for(const u of f.members||f.units)if(u.hp>0)add(u,u.host,u.foe)
  for(const s of g.ships){
   if(!active(s)||!s.view?.parent||dist(own,s)>215)continue
   cover.push({host:s,inverse:new Matrix4().copy(s.view.matrixWorld).invert()})
   for(const u of watchTargets(s))add(u,s,enemy(g,own,s),true)
  }
  if(h?.host.r&&h.host.view)cover.push({host:h.host,inverse:new Matrix4().copy(h.host.view.matrixWorld).invert()})
 }
 function wound(t,shooter,cannon=false){
  const u=t.unit
  if(t.dead)return false
  if(t.watch){
   if(u.gun){
    if(!killGunner(t.host,u.gun,g.t))return false
    dropWatch(t.host,u)
   }else{
    if(!dropWatch(t.host,u))return false
    if(!u.specialist)t.host.crew=Math.max(0,t.host.crew-1)
   }
   t.dead=true
   if(!cannon&&(shooter.hero||shooter.actor))recordLoss(g,t.host,u)
   // At lower detail the victim can be the gunner behind an open port
   // without a rendered watch slot. Use the physical gun station then.
   const p=u.actor?u:u.gun
   melee('blood',{...p,host:t.host,watch:true,a:u.actor?.rotation.y??-p.side*Math.PI/2,
    variant:u.variant??p.index})
  }else if(fight&&(u===hero||(fight.members||fight.units).includes(u))){
   musketHit(fight,shooter,u,cannon?190:u.hero?58:108,melee)
   t.dead=!u.hp
  }else if(u===hero){
   u.hp=Math.max(0,u.hp-(cannon?100:56));melee('hit',u)
   t.dead=!u.hp
   if(t.dead)melee('blood',u)
  }else return false
  if(shooter.hero){
   shooter.hitMark=.32
   if(t.dead)note(u.gun?'Gunner down · Cannon silent':'Enemy down')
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
  const source=from.distanceTo(eye)<2.15?from:eye
  const direction=dest.clone().sub(source).normalize()
  const speed=direction.multiplyScalar(ballSpeed)
  const b={x:source.x,y:source.y,z:source.z,vx:speed.x,vy:speed.y,vz:speed.z}
  powder.push({...b})
  fx('shot',source,direction.clone().normalize(),.75)
  // Never spawn a projectile on the far side of a mast or deck fitting.
  if(firstBlock(cover,eye,source)){fx('wood',eye,{x:0,y:1,z:0},.18);return}
  const owner=watch?host:foe?fight?.opponent:flagship(g)
  const against=t=>{
   if(t.unit===u)return false
   if(watch)return t.owner&&enemy(g,host,t.owner)
   if(!t.watch)return t.foe!==foe
   return foe?!t.host.faction:enemy(g,flagship(g),t.host)
  }
  rounds.push({...b,shooter:watch?{...u,foe}:u,owner,life:1.13,against})
 }
 function crewFire(u,point){
  const to=worldPoint(u.host,point)
  const from=w.muzzleOf(u)||worldPoint(u.host,u,1.46)
  launch(u,u.host,from,to,u.foe)
 }
 function trigger(h){
  if(!h?.musket||h.attack||h.stun>0||h.pull||readyAt>g.t)return
  // On button release the camera immediately starts moving back to the
  // shoulder. Fire down the last aimed sight line through the trigger delay.
  aimedPoint=h.aiming?sight(h):null
  h.pull=h.aiming&&h.aimTime>.15?.04:.21
 }
 function sight(h,from){
  const aim=w.aim(),eye=new V(aim.x,aim.y,aim.z)
  const end=eye.clone().addScaledVector(aim.dir,170)
  const hit=closestHit(targets,eye,end,{against:t=>t.foe})
  if(hit)end.lerpVectors(eye,end,hit.t)
  const block=barrier(cover,eye,end)
  const target=eye.clone().lerp(end,block?.t??(hit?1:.4))
  let role='',gun
  if(block){
   if(enemy(g,flagship(g),block.host))gun=portHit(block)
   if(gun)role='Gunner'
  }else if(hit){
   const unit=hit.target.unit
   role=unit.officer?'Officer':unit.specialist||unit.musket?'Musketeer':'Sailor'
  }
  // The over-shoulder camera can see past a spar that blocks the muzzle.
  // Don't mark that as a clear shot or pull the shot backwards into the camera.
  from??=w.muzzleOf(h)||worldPoint(h.host,h,1.46)
  if(target.clone().sub(from).dot(aim.dir)<=0){
   target.copy(from).addScaledVector(aim.dir,68)
   role=''
  }
  if(role){
   const obstruction=barrier(cover,from,target)
   if(firstBlock(cover,worldPoint(h.host,h,1.46),from)||
      (gun?(!obstruction||obstruction.host!==block.host||portHit(obstruction)!==gun):obstruction))role=''
  }
  h.sight=role?role+' · '+Math.round(from.distanceTo(target))+' m':''
  return target
 }
 function shoot(h){
  const from=w.muzzleOf(h)||worldPoint(h.host,h,1.46)
  const target=aimedPoint||sight(h,from)
  const d=target.distanceTo(from)
  target.y+=4.905*(d/ballSpeed)**2
  if(!aimedPoint){
   target.x+=d*(Math.random()-.5)*.031;target.z+=d*(Math.random()-.5)*.031
   target.y+=d*(Math.random()-.5)*.026
  }
  launch(h,h.host,from,target,false)
  readyAt=g.t+reload+recoil;h.pull=0;c.shake=.071;aimedPoint=null
 }
 function pose(h,dt){
  if(!h)return
  h.hitMark=Math.max(0,(h.hitMark||0)-dt)
  h.reload=Math.max(0,readyAt-g.t)
  if(h.musket&&h.aiming&&!h.reload&&!(h.stun>0)){
   if(!h.sightAt||g.t>=h.sightAt){sight(h);h.sightAt=g.t+.065}
  }else{h.sight='';h.sightAt=0}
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
 function screened(t,from,to){
  return closestHit(targets,from,to,{against:v=>v.unit!==t.unit&&v.owner&&!enemy(g,t.host,v.owner)})
 }
 function deckTarget(t,assigned,last){
  const choices=[],own=flagship(g)
  const range=t.unit.specialist?marksmanSkill(t.unit.grade).range:83
  for(const v of targets){
   if(v.dead||v.unit.level||v.unit.gun||v.feet.y<(v.host.deck||0)-1.4)continue
   if(!v.owner||!enemy(g,t.host,v.owner))continue
   const d=t.feet.distanceTo(v.feet)
   if(d>range)continue
   // Divide the deck between the line. Hired marksmen are an immediate
   // threat and would otherwise join the defense when we grapple.
   const key=v.unit.actor||v.unit
   const focus=t.host===own&&v.host.id===g.target
   const rank=d+(assigned.get(key)||0)*16-(v.unit.specialist?6:v.unit.musket?3:0)
    -(focus?32:0)-(key===last?.key?9:0)
   choices.push({v,key,rank})
  }
  if(!choices.length)return
  choices.sort((a,b)=>a.rank-b.rank)
  const eye=t.feet.clone();eye.y+=1.46
  // In a crowded fleet, check a short list and reassess as the ships move.
  for(let i=0;i<Math.min(choices.length,4);i++){
   const {v,key}=choices[i]
   const point=v.feet.clone();point.y+=1.35
   // Pick a different lane if this one is screened. Actual rounds still
   // test the moving deck, guns, rails and bodies throughout their flight.
   if(screened(t,eye,point))continue
   if(firstBlock(cover,eye,point))continue
   assigned.set(key,(assigned.get(key)||0)+1)
   return {point,key,host:v.host}
  }
 }
 function gunTarget(t){
  let best=Infinity,target
  for(const {host:s,inverse} of cover){
   if(s.r||!enemy(g,t.host,s))continue
   const p=t.feet.clone().applyMatrix4(inverse),side=p.x<0?-1:1
   for(const gun of gunsOnSide(s,side)){
    const dx=side*(p.x-gun.portX),dz=p.z-gun.z
    if(dx<3||Math.abs(dz)>dx*.27||!gunManned(s,gun))continue
    const d=Math.hypot(dx,dz,p.y-gun.portY)
    if(d>marksmanSkill(t.unit.grade).ports)continue
    const rank=d+Math.abs(dz)*.48+gun.level*.8+(gun.index+t.unit.index)%4
    if(rank>=best)continue
    // Aim into the gap above the barrel. The shot can still strike the iron,
    // the rim, or miss the gunner as the hulls move during its flight.
    const point=worldPoint(s,{x:gun.portX,y:gun.portY+.35,z:gun.z+Math.sign(dz||1)*.29})
    target={point,key:gun,host:s};best=rank
   }
  }
  return target
 }
 function volley(){
  if(!g.engaged||g.t<6||g.dock!=null||g.t<lastScan+.16)return
  lastScan=g.t
  const assigned=new Map()
  for(const t of targets){
   const u=t.unit,s=t.host
   if(!t.watch||t.dead)continue
   if(!u.musket||u.reloading||s.musketOrder==='Hold'){aiming.delete(u.actor);continue}
   const last=aiming.get(u.actor)
   const aim=s.musketOrder==='Ports'?gunTarget(t)||deckTarget(t,assigned,last):deckTarget(t,assigned,last)||gunTarget(t)
   if(!aim){aiming.delete(u.actor);continue}
   const p=aim.point,d=t.feet.distanceTo(p)
   const skill=marksmanSkill(u.grade),drill=crewProfile(s).tier-1
   if(aim.host.speed){
    // Track the current bearing until the order to fire. Trained lines
    // estimate the crossing speed better, but cannot predict a turn.
    const lead=Math.min(1,(u.specialist?.75+.24*skill.lead:.55)+drill*.09)
    const travel=aim.host.speed*d/ballSpeed*lead
    p.x-=Math.sin(aim.host.a)*travel
    p.z-=Math.cos(aim.host.a)*travel
   }
   const direction=p.clone().sub(t.feet);direction.y-=1.45
   const yaw=Math.atan2(-direction.x,-direction.z)-s.a,pitch=-Math.atan2(direction.y,d)
   const settle=.54+.05*(u.index%4)+.0016*d-(u.specialist?.08:0)-.05*drill
   if(last?.key!==aim.key||g.t-last.since<settle){
    if(last?.key!==aim.key)aiming.set(u.actor,{key:aim.key,since:g.t})
    aimWatch(s,u,'aim',pitch,yaw);continue
   }
   const from=muzzle(u.actor,new V())
   // Call off a shot when a friendly sailor crosses the line of fire.
   if(screened(t,from,p))continue
   if(!aimWatch(s,u,'fire',pitch,yaw))continue
   aiming.delete(u.actor)
   const spread=(u.specialist?skill.spread:.029)*d*(1-.1*drill)*(1+.42*(g.weather||0))
   p.x+=(Math.random()-.5)*spread;p.z+=(Math.random()-.5)*spread
   p.y+=(Math.random()-.5)*spread*.72+4.905*(d/ballSpeed)**2
   launch(u,s,from,p,t.foe,true)
  }
 }
 function update(dt){
  volley()
  for(let i=rounds.length-1;i>=0;i--){
   const b=rounds[i],start=new V(b.x,b.y,b.z)
   b.life-=dt
   b.x+=b.vx*dt;b.y+=(b.vy-4.905*dt)*dt;b.z+=b.vz*dt;b.vy-=9.81*dt
   const end=new V(b.x,b.y,b.z),hit=closestHit(targets,start,end,b)
   if(hit)end.lerpVectors(start,end,hit.t)
   const block=barrier(cover,start,end)
   if(block){
    const host=block.host
    if(b.owner&&!host.r&&enemy(g,b.owner,host)){
     const gun=portHit(block)
     if(gun){
      // Distant watches omit most below-deck actors, but every actual gun
      // still has one roster slot, and a hit only consumes that slot once.
      const shown=targets.find(t=>t.host===host&&t.unit.gun?.id===gun.id)
      wound(shown||{unit:{gun},host,watch:true},b.shooter)
     }
    }
    fx('wood',end.lerpVectors(start,end,block.t),{x:0,y:1,z:0},.22);b.life=0
   }else if(end.y<=0){
    fx('water',end,{x:0,y:1,z:0},.22);b.life=0
   }else if(hit&&wound(hit.target,b.shooter))b.life=0
   if(b.life<=0)rounds.splice(i,1)
  }
 }
 return {prepare,pose,trigger,crewFire,update}
}
