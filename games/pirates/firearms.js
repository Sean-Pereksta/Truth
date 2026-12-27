import {chestHeight,headHeight,shotHeight,lowered,stability} from './stance.js'
import {approach,seatAim,reportRail} from './boat-aim.js'
import {safeLane} from './fire-lane.js'
import {roleName,stationMessage} from './watch-bill.js'
import {wetAt,surface as waveSurface} from './swell.js'
import {tornPlanks} from './splinter.js'
import {Vector3 as V,Matrix4} from '../stonefall/three.module.js'
import {boatGrid,boatContact,strikeBoat,boatDuty} from './boat-combat.js'
import {active,enemy,flagship,dist,clamp} from './voyage.js'
import {marksProfile} from './volunteers.js'
import {aimWatch,repelWatch,watchLine,dropWatch,watchTargets,muzzle} from './crew.js'
import {strikePlank,rotaryBoatDamage} from './hull-damage.js'
import {burnWood,timberImpact} from './scenery.js'
import {hullHalf,openGunport} from './ship.js'
import {hullBlock} from './sightline.js'
import {floor,buildingAt} from './islands.js'
import {wallRay} from './wall-ray.js'
import {wallAt,chipWall,durability,alarm} from './fort.js'
import {impact} from './impact.js'
import {rememberHit} from './marks.js'
import {musketHit,interrupt} from './brawl.js'
import {currentItem,currentWeapon,gearStats,watchReload as reload} from './armory.js'
import {gunsOnSide,gunManned,killGunner} from './stations.js'

const ballSpeed=230, recoil=.4
const rangeOf=w=>w?.range||(w?.scope?420:w?.velocity>=340?310:215)
const gravityOf=w=>w?.gravity??9.81*.75
export function syncWeapon(g,h){
 if(!h||!g.armory)return
 const item=currentItem(g)
 if(!item)return
 if(h.equipped!==item){
  interrupt(h);h.aiming=false;h.aimTime=0;h.sight='';h.pitch=0
  h.attack=null;h.kick=0;h.draw=.21;h.steady=0
  h.equipped=item;h.weapon=currentWeapon(g);h.scopeZoom=h.weapon.scope||0;h.holdingBreath=false
  h.musket=h.weapon.type!=='melee'
  h.action=h.musket?'musket':'idle'
 }
 h.gear=gearStats(g)
 h.loaded=item.rounds;h.loadTime=h.weapon.reload;h.reload=item.reloadLeft
 Object.defineProperty(h,'voyage',{value:g,configurable:true})
}
export const hitScale=height=>height>=1.52?2.1:height<.83?.64:1
const worldPoint=(host,v,h=0,out=new V())=>{
 out.set(v.x,v.y+h,v.z)
 if(v.launch)return out // The rider stays in world coordinates until boarding.
 if(host.view)return out.applyMatrix4(host.view.matrixWorld)
 return out.applyAxisAngle(new V(0,1,0),host.a||0).add(new V(host.x,0,host.z))
}
const between=(v,a,b)=>v>=a&&v<=b
// Swept projectile against a moving body, in world metres. Sampling only at
// the end of a frame would let a musket ball travel right through a target.
export function rayBody(a,b,feet,r=.39,height=1.89){
 const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z
 const k=(feet.x-a.x)*x+(feet.z-a.z)*z
 const t=clamp(k/(x*x+z*z||1))
 const d=(a.x+x*t-feet.x)**2+(a.z+z*t-feet.z)**2
 if(d>r*r)return Infinity
 let lo=0,hi=1
 if(Math.abs(y)>.0001){
  const t0=(feet.y+.04-a.y)/y,t1=(feet.y+height-a.y)/y
  lo=Math.max(0,Math.min(t0,t1));hi=Math.min(1,Math.max(t0,t1))
 }else if(!between(a.y,feet.y+.04,feet.y+height))return Infinity
 if(lo>hi)return Infinity
 const u=clamp(t,lo,hi)
 return (a.x+x*u-feet.x)**2+(a.z+z*u-feet.z)**2<=r*r?u:Infinity
}
// Sweep the finite island segment, then refine the first contact to millimetres.
// Walking clearance is not bullet cover: a rifle can fire over a low course.
function islandHit(host,start,end,until){
 const r=host.r,dx=end.x-start.x,dz=end.z-start.z
 let lo=0,hi=Math.min(1,until)
 for(const [a,d,min,max] of [[start.x,dx,-r*1.12,r*1.12],[start.z,dz,-r*1.12,r+27]]){
  if(!d){if(a<min||a>max)return;continue}
  const t=(min-a)/d,u=(max-a)/d
  lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u))
 }
 if(lo>hi)return
 const p=new V()
 const masonry=wallRay(host,start.x,start.y,start.z,end.x,end.y,end.z)
 hi=Math.min(hi,masonry)
 function sample(t){
  const {x,y,z}=p.lerpVectors(start,end,t)
  const wall=t>=masonry&&wallAt(host,x,z,y)
  if(wall)return {wall,surface:wall.gun?'metal':wall.c.stone?'stone':'wood'}
  if(Math.abs(x)<2.8&&z>=r*.77&&z<=r+27&&y<=2.15&&y>=1.52)return {surface:'wood',floor:true}
  if(x*x+z*z>1.24*r*r||y<=0)return
  const building=buildingAt(host,x,z,y)
  if(building)return {surface:building,building:true}
  if(y<=floor(host,x,z))return {surface:y<2.3?'sand':'dirt',floor:true}
 }
 const n=Math.max(1,Math.ceil((hi-lo)*start.distanceTo(end)/.31))
 let prev=lo
 for(let j=0;j<=n;j++){
  let t=j===n?hi:lo+(hi-lo)*j/n
  let contact=sample(t)
  if(contact){
   for(let k=0;k<7;k++){
    const mid=(prev+t)*.5,v=sample(mid)
    if(v){t=mid;contact=v}else prev=mid
   }
   p.lerpVectors(start,end,t)
   return {host,start,end,t,p,...contact}
  }
  prev=t
 }
}
// The camera and live projectiles must agree about which plank is in front.
// Keep the contact in ship coordinates so pitch, roll and list move the ports.
// Sight tests only ask whether a line is blocked. Reuse the local line
// there. A projectile still needs an owned record of the nearest contact.
const lineStart=new V(),lineEnd=new V()
function barrier(cover,a,b,any=false){
 let nearest=null
 const x1=Math.min(a.x,b.x),x2=Math.max(a.x,b.x),z1=Math.min(a.z,b.z),z2=Math.max(a.z,b.z)
 for(const {host,inverse,bounds} of cover){
  if(bounds&&(x2<bounds.x1||x1>bounds.x2||z2<bounds.z1||z1>bounds.z2))continue
  const start=(any?lineStart.copy(a):a.clone()).applyMatrix4(inverse)
  const end=(any?lineEnd.copy(b):b.clone()).applyMatrix4(inverse)
  const r=host.r?host.r*1.12+27:host.length*.51,width=host.r?host.r*1.12:host.beam*.55+.2
  if(Math.min(start.x,end.x)>width||Math.max(start.x,end.x)<-width||Math.min(start.z,end.z)>r||Math.max(start.z,end.z)<-r)continue
  if(!host.r){
   const t=hullBlock(host,start,end,null,any)
   if(any&&t<2)return true
   if(t<(nearest?.t??2))nearest={host,t,p:new V().lerpVectors(start,end,t),start,end}
   continue
  }
  const hit=islandHit(host,start,end,nearest?.t??1)
  if(any&&hit&&hit.t<2)return true
  if(hit&&hit.t<(nearest?.t??2))nearest=hit
 }
 return nearest
}
export function firstBlock(cover,a,b){
 return !!barrier(cover,a,b,true)
}
// Check the aperture in ship.js, the iron barrel, then the gunner behind it.
// This is evaluated on impact, regardless of what the shooter originally aimed at.
function portHit({host:s,start,end,p}){
 if(s.r||!openGunport(s,p.z,p.y)||Math.abs(Math.abs(p.x)-hullHalf(s,p.z))>.23)return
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
function closestHit(targets,a,b,shot,wide=false,rider=null){
 let best=null,t=Infinity
 const r=wide?.53:.405,x1=Math.min(a.x,b.x)-r,x2=Math.max(a.x,b.x)+r,
  z1=Math.min(a.z,b.z)-r,z2=Math.max(a.z,b.z)+r,
  y1=Math.min(a.y,b.y)-1.89,y2=Math.max(a.y,b.y)-.04
 for(const target of targets){
  if(target===rider)continue
  const p=target.feet
  if(p.x<x1||p.x>x2||p.z<z1||p.z>z2||p.y<y1||p.y>y2)continue
  if(target.dead||!shot.against(target))continue
  const at=rayBody(a,b,p,r,headHeight(target.unit))
  if(at<t){t=at;best=target}
 }
 return best?{target:best,t}:null
}

// A launch is a shallow, tapered target. Sweep the complete segment in
// its waterline frame so a fast ball can strike a rail between frames.
function launchHull(boat,a,b){
 if(!(boat?.hp>0)||Math.min(a.y,b.y)>boat.y+.46||Math.max(a.y,b.y)<boat.y-.12)return Infinity
 const c=Math.cos(boat.a),s=Math.sin(boat.a),Y=b.y-a.y
 const u=((a.x-boat.x)*c-(a.z-boat.z)*s)/.825,v=((a.x-boat.x)*s+(a.z-boat.z)*c)/2.2
 const x=((b.x-a.x)*c-(b.z-a.z)*s)/.825,z=((b.x-a.x)*s+(b.z-a.z)*c)/2.2
 const length=x*x+z*z,dot=u*x+v*z,d=u*u+v*v-1
 let lo=0,hi=1
 if(Y){
  const low=(boat.y-.12-a.y)/Y,high=(boat.y+.46-a.y)/Y
  lo=Math.max(lo,Math.min(low,high));hi=Math.min(hi,Math.max(low,high))
 }
 if(!length)return d<=0?lo:Infinity
 const det=dot*dot-length*d
 if(det<0)return Infinity
 const r=Math.sqrt(det)
 lo=Math.max(lo,(-dot-r)/length);hi=Math.min(hi,(-dot+r)/length)
 return lo<=hi?lo:Infinity
}

export function firearms(g,w,c,fx,melee,note){
 // Only live scene state belongs here. Keep renderer/actor pointers out of saves.
 const rounds=[],powder=[]
 Object.defineProperties(g,{rounds:{value:rounds},powder:{value:powder}})
 let targets=[],cover=[],hero=null,fight=null,readyAt=0
 const aiming=new WeakMap(),hulls=new WeakMap()
 // A launch can be at sea after its parent hull has broken up.
 const friendly=()=>flagship(g)||{faction:0}
 let rider=null,motion=null
 // Cannon rounds are stepped in short segments. Only look up people in
 // cells touched by that segment, even if fifty other vessels are visible.
 const grid=new Map(),bins=[],subset=[]
 const tile=x=>Math.floor(x/8),cell=(x,z)=>x+65536*z
 function localTargets(a,b,padding=.54){
  if(targets.length<24)return targets
  const x1=tile(Math.min(a.x,b.x)-padding),x2=tile(Math.max(a.x,b.x)+padding)
  const z1=tile(Math.min(a.z,b.z)-padding),z2=tile(Math.max(a.z,b.z)+padding)
  // Long firing lanes often run along a single row of cells. Fall back
  // only when checking the entire grid would cost more than the roster.
  if((x2-x1+1)*(z2-z1+1)>Math.max(25,targets.length/8))return targets
  if(x1===x2&&z1===z2)return grid.get(cell(x1,z1))
  subset.length=0
  for(let x=x1;x<=x2;x++)for(let z=z1;z<=z2;z++){
   const bin=grid.get(cell(x,z))
   if(bin)subset.push(...bin)
  }
  return subset
 }
 // On fleet models the ordinary watches stop at the weather deck.
 // Expose a real gun station through a nearby tear even if its sailor is
 // instanced. World collision still tests the exact timber, deck and gun.
 const behindPort=new WeakMap()
 function exposedGuns(s,foe,add){
  const post=(hit,side)=>{
   for(const gun of gunsOnSide(s,side)){
    if(Math.abs(hit.z-gun.z)>hit.size*1.8+1.35||Math.abs(hit.y-gun.y-.95)>hit.size+1.2)continue
    if(seen.has(gun)||!gunManned(s,gun))continue
    let unit=behindPort.get(gun)
    if(!unit){
     unit={x:gun.x,y:gun.y,z:gun.z,level:gun.level,gun,variant:2}
     behindPort.set(gun,unit)
    }
    add(unit,s,foe,true)
    seen.add(gun)
   }
  }
  seen.clear()
  for(const u of watchRows)if(u.gun)seen.add(u.gun)
  for(const h of s.holes){
   if(h.patched)continue
   const side=h.x<0?-1:1
   post(h,side)
   if(h.cuts)for(const cut of h.cuts)post(cut,side)
  }
 }
 const seen=new Set()
 const watched=new Set(),watchRows=[],watchCache=new WeakMap(),contacts=new WeakMap()
 g.detailedVolley=s=>watched.has(s)
 function prepare(h,f){
  watched.clear()
  hero=h;fight=f;targets.length=0;cover.length=0
  for(const bin of grid.values())bin.length=0
  grid.clear()
  const own=friendly(),launch=h?.launch,focus=launch||f?.host||h?.host
  const add=(unit,host,foe,watch=false)=>{
   // A rider needs last step's world point for swept tests. Watchmen can
   // reuse their own contact and vector, never a different actor's record.
   let target=watch&&contacts.get(unit)
   if(!target){
    target={unit,host,foe,watch,feet:new V(),dead:false,cluster:null,rank:Infinity,below:false}
    if(watch)contacts.set(unit,target)
   }else{
    target.host=host;target.foe=foe;target.dead=false
    target.cluster=null;target.rank=Infinity;target.below=false
   }
   worldPoint(host,unit,0,target.feet)
   targets.push(target)
   const key=cell(tile(target.feet.x),tile(target.feet.z))
   let bin=grid.get(key)
   if(!bin){
    bin=bins[grid.size]??(bins[grid.size]=[])
    grid.set(key,bin)
   }
   bin.push(target)
   return target
  }
  if(h&&g.armory&&h.equipped!==currentItem(g))syncWeapon(g,h)
  const previous=rider
  rider=motion=null
  if(h&&h.hp>0&&!h.swing&&!h.swimming){
   const captain=add(h,launch||h.host,false)
   if(launch){
    rider=captain
    if(previous?.host===launch)motion=captain.feet.clone().sub(previous.feet)
   }
  }
  if(f)for(const u of f.members||f.units)if(u.hp>0&&!u.swimming)add(u,u.host,u.foe)
  let reach=h?.musket?rangeOf(h.weapon):215
  for(const shot of rounds)if(shot.shooter.hero)reach=Math.max(reach,rangeOf(shot.weapon))
  for(const s of g.ships){
   if(!active(s)||!s.view?.parent||!(dist(own,s)<=reach||focus&&dist(focus,s)<=reach))continue
   let hull=hulls.get(s)
   if(!hull){
    hull={host:s,inverse:new Matrix4(),bounds:{}}
    hulls.set(s,hull)
   }
   hull.inverse.copy(s.view.matrixWorld).invert()
   const m=s.view.matrixWorld.elements,bounds=hull.bounds
   const dx=Math.abs(m[0])*s.beam*.55+Math.abs(m[8])*s.length*.51+Math.abs(m[4])*s.length+1
   const dz=Math.abs(m[2])*s.beam*.55+Math.abs(m[10])*s.length*.51+Math.abs(m[6])*s.length+1
   bounds.x1=m[12]-dx;bounds.x2=m[12]+dx;bounds.z1=m[14]-dz;bounds.z2=m[14]+dz
   cover.push(hull)
   const foe=enemy(g,own,s)
   hull.first=targets.length
   for(const u of watchTargets(s,watchRows,watchCache)){
    add(u,s,foe,true)
    if(u.specialist||u.musket)watched.add(s)
   }
   hull.end=targets.length
   if(s.holes?.length&&!s.detached&&s!==f?.host&&s!==f?.opponent)exposedGuns(s,foe,add)
  }
  seen.clear()
  watchRows.length=0
  for(const p of g.ports||[]){
   if(!p.view||dist(focus||own,p)>p.r+27+reach)continue
   let hull=hulls.get(p)
   if(!hull){
    hull={host:p,inverse:new Matrix4()}
    hulls.set(p,hull)
   }
   hull.inverse.copy(p.view.matrixWorld).invert()
   const r=p.r*1.12
   hull.bounds??={x1:p.x-r,x2:p.x+r,z1:p.z-r,z2:p.z+r+27}
   cover.push(hull)
   // Troops fighting a shore battle can be picked off from deck or launch.
   if(p.battle&&p.battle!==f)for(const u of p.battle.units)if(u.hp>0&&!u.swimming)add(u,p,u.foe)
  }
 }
 // A single burn per victim. The identity of a watchman is its actor,
 // since the target list is rebuilt every simulation step.
 const burns=new Map()
 function ignite(t,b){
  if(!b.weapon?.burn||t.dead||t.unit.swimming)return
  const key=t.unit.actor||t.unit
  burns.set(key,{damage:b.weapon.burn,owner:b.shooter,left:3,next:1,glow:0})
 }
 function tickFire(dt){
  for(const [key,fire] of burns){
   const t=targets.find(v=>(v.unit.actor||v.unit)===key)
   if(!t||t.dead||t.unit.swimming||t.unit.hp===0){burns.delete(key);continue}
   fire.next-=dt;fire.glow-=dt
   const at=t.feet.clone();at.y+=.94
   if(fire.glow<=0){fx('flame',at,{x:0,y:1,z:0},.72);fire.glow=.16}
   if(fire.next>0)continue
   wound(t,fire.owner,false,fire.damage,undefined,at)
   if(t.dead||!--fire.left)burns.delete(key)
   else fire.next+=1
  }
 }
 const injuries=new WeakMap()
 function wound(t,shooter,cannon=false,power,weapon,point,head=false,ball,flight=ball){
  const encounter=t.host.battle||fight
  const u=t.unit
  if(t.dead||u.hp===0)return false
  const shielded=t.watch&&u.specialist&&!cannon&&t.host.defenses?.screens
  const damage=(power??(cannon?190:u.hero?58:108))*(shielded?.75:1)
  const before=t.watch?injuries.get(u.actor||u.gun)??65:u.hp
  const blow=flight?{vx:flight.vx,vz:flight.vz,heavy:cannon&&!flight.rotary&&!flight.scatter}:shooter
  function confirm(amount){
   if(!shooter.hero&&(!ball||ball.source!==g.flag))return
   const kind=!t.foe?'friendly':!amount?'deflect':head?'headshot':t.dead?'kill':!t.watch&&u.role?.armor?'armor':'hit'
   if(shooter.hero)shooter.hitMark=.32
   const report=t.foe&&t.dead&&t.watch?stationMessage(u,t.host,g.t):null
   if(report&&shooter.hero)note(report)
   const label=report||(t.foe&&t.dead?(u.officer&&t.host.r?'Officer down · Line disrupted':head?'Headshot · Kill':u.officer?'Officer down':undefined):undefined)
   impact(g,point||t.feet,amount,kind,{ball,kills:+!!t.dead,label})
  }
  if(t.watch){
   const key=u.actor||u.gun
   if(key&&damage<(injuries.get(key)??65)){
    injuries.set(key,(injuries.get(key)??65)-damage)
    melee('hit',{...u,host:t.host})
    confirm(damage)
    return true
   }
   if(key)injuries.delete(key)
   if(u.gun){
    if(!killGunner(t.host,u.gun,g.t))return false
    dropWatch(t.host,u,g.t)
   }else{
    if(!dropWatch(t.host,u,g.t))return false
    if(!u.specialist)t.host.crew=Math.max(0,t.host.crew-1)
   }
   t.dead=true
   // At lower detail the victim can be the gunner behind an open port
   // without a rendered watch slot. Use the physical gun station then.
   const p=u.actor?u:u.gun
   melee('blood',{...p,host:t.host,watch:true,a:u.actor?.rotation.y??-p.side*Math.PI/2,
    variant:u.variant??(u.gun?2:p.index)},blow)
  }else if(!u.launch&&encounter&&(u===hero||(encounter.members||encounter.units).includes(u))){
   musketHit(encounter,weapon?{...shooter,weapon}:shooter,u,damage,
    (kind,v,source)=>melee(kind,v,kind==='blood'?blow:source),true)
   t.dead=!u.hp
  }else if(u===hero){
   if(u.evade?.t<.7)return true
   u.hp=Math.max(0,u.hp-Math.round(damage*(1-(u.gear?.armor||0))))
   if(damage>=5){interrupt(u);u.stun=.14}
   melee('hit',u)
   t.dead=!u.hp
   if(t.dead)melee('blood',u,blow)
  }else return false
  confirm(t.watch?before:before-u.hp)
  if(shooter.hero&&t.dead&&!t.foe)note('Friendly fire!')
  return true
 }
 // The skiff can move farther than the rider's width in one frame.
 // Trace against relative motion to catch a crossing and leave a miss
 // clear, even when the rider changes spatial grid cells in that frame.
 function projectileHit(a,b,shot,wide=false){
  const near=localTargets(a,b)
  const hit=near?.length&&closestHit(near,a,b,shot,wide,rider)
  if(!rider||rider.dead||!shot.against(rider))return hit
  const start=motion?new V().copy(a).add(motion):a
  const body=rayBody(start,b,rider.feet,wide?.53:.405)
  const hull=launchHull(rider.host,start,b)
  if(hull<Math.min(body,hit?.t??Infinity))return {hull:true,t:hull}
  return body<(hit?.t??Infinity)?{target:rider,t:body}:hit
 }
 function strikeLaunch(point,damage){
  const boat=hero.launch
  boat.hp=Math.max(0,boat.hp-damage)
  fx('wood',point,{x:0,y:1,z:0},.54)
 }
 // Cannonballs use the same bodies and casualty accounting as small arms.
 g.safeCannon=(from,to,owner,shooter,r=.09,gun)=>{
  const lane=localTargets(from,to,r+.54)
  if(!lane?.length)return true
  const dx=to.x-from.x,dz=to.z-from.z,l2=dx*dx+dz*dz
  const x0=Math.min(from.x,to.x)-r-.54,x1=Math.max(from.x,to.x)+r+.54
  const z0=Math.min(from.z,to.z)-r-.54,z1=Math.max(from.z,to.z)+r+.54
  for(const t of lane){
   const u=t.unit,v=t.feet
   if(t.dead||u===shooter||gun&&u.mount===gun||v.x<x0||v.x>x1||v.z<z0||v.z>z1)continue
   const team=t.watch?t.host:u.launch?friendly():u.origin||(t.foe?fight?.opponent:friendly())
   if(team?enemy(g,owner,team):t.foe!==!!owner.faction)continue
   const frac=clamp(((v.x-from.x)*dx+(v.z-from.z)*dz)/(l2||1))
   const padding=Math.min(.1,r)+Math.max(0,r-.1)*frac
   if(rayBody(from,to,v,(gun?.46:.39)+padding)<=1)return false
  }
  return true
 }
 const crewContact=(ball,from)=>projectileHit(from,ball,{against:t=>
  !(ball.travel<1&&ball.source===t.host.id&&(t.unit.gun||ball.manual&&t.unit===hero))},true)
 g.sightCrew=(ball,from)=>crewContact(ball,from)?.t??Infinity
 g.hitCrew=(ball,from,contact)=>{
  const hit=crewContact(ball,from)
  if(!hit)return false
  const at=new V().lerpVectors(from,ball,hit.t)
  contact?.copy(at)
  if(hit.hull){
   strikeLaunch(at,ball.crewDamage?rotaryBoatDamage(ball):Math.max(1,Math.round((ball.power??1)*65)))
   return true
  }
  const u={...hit.target.unit,x:hit.target.unit.x-ball.vx,z:hit.target.unit.z-ball.vz,foe:!hit.target.foe,hero:false}
  if(!wound(hit.target,u,true,ball.crewDamage,undefined,at,false,ball))return false
  if(hit.target.unit.role?.armor)fx('spark',at,{x:0,y:1,z:0},.52)
  if(ball.ammo===3)fx('flame',at,{x:0,y:1,z:0},.6)
  return true
 }
 g.exposed=s=>targets.some(t=>!t.dead&&t.host===s&&t.feet.y>s.deck-.85)
 function launch(u,host,from,dest,foe,watch=false,pistol=0,trigger=null){
  const eye=worldPoint(host,u,shotHeight(u))
  const source=from.distanceTo(eye)<2.15?from:eye
  const direction=dest.clone().sub(source).normalize()
  const weapon=u.hero?u.weapon:null,role=pistol?null:u.role
  const speed=direction.multiplyScalar(pistol?139:weapon?.velocity||ballSpeed)
  const b={x:source.x,y:source.y,z:source.z,vx:speed.x,vy:speed.y,vz:speed.z}
  const pellets=weapon?.pellets||role?.pellets||1
  const flash={burn:!!weapon?.burn,clip:!!weapon?.clip,scatter:pellets>1}
  const blocked=firstBlock(cover,eye,source)
  if(trigger&&(blocked||source!==from))return false
  const pending=trigger?[]:rounds
  const report=()=>{
   powder.push({...b,bore:weapon?.weight||2,...flash})
   fx('shot',source,Object.assign(direction.clone().normalize(),flash),pistol||weapon?.type==='pistol'?.56:.82)
  }
  if(!trigger)report()
  if(blocked){fx('wood',eye,{x:0,y:1,z:0},.18);return false}
  const owner=watch?host:foe?fight?.opponent:friendly()
  // Flight and burning damage can outlive this step's target list.
  if(watch)u={...u}
  // A basic rank fires quickly at close quarters. At longer ranges a body
  // hit wounds an ordinary watchman, leaving precision shots and veteran
  // marksmen valuable after a broadside. Player weapons use their own stats.
  const ordinary=watch&&!role?.sniper&&!role?.penetrate&&!(u.grade>1)
  const damage=pistol||weapon?.damage||role?.damage||(watch?u.grade>1?94:72:0)
  for(let i=0;i<pellets;i++){
   const vel=direction.clone()
   if(i){
    const spread=vel.length()*(weapon?.cone??(weapon?.id==='kraken'?.26:.19))*Math.sqrt(Math.random())
    const yaw=i*2.4,dx=Math.cos(yaw)*spread,len=Math.hypot(vel.x,vel.z)||1
    vel.add(new V(-dx*vel.z/len,Math.sin(yaw)*spread,dx*vel.x/len))
   }
   const shot={...b,vx:vel.x,vy:vel.y,vz:vel.z,shooter:u,owner,weapon,
    damage,scoped:!!(weapon?.scope&&u.aiming),pistol:!!pistol,blast:role?.blast||0,ordinary,travel:0,
    gravity:gravityOf(weapon),life:pistol?26/139:pellets>1?.25:rangeOf(weapon)/vel.length(),pierce:weapon?.pierce>=.7||role?.penetrate?1:0,
    against:t=>t.unit!==u&&(!u.actor||t.unit.actor!==u.actor)&&
     (!shot.passed||shot.passed!==(t.unit.actor||t.unit))}
   pending.push(shot)
  }
  if(trigger){
   if(!trigger(pending,eye))return false
   rounds.push(...pending)
   report()
  }
  return true
 }
 function crewFire(u,point){
  const to=worldPoint(u.host,point)
  const x=Math.sin(point.yaw||0),z=Math.cos(point.yaw||0)
  const from=point.pistol?worldPoint(u.host,{x:u.x-.12*z-.61*x,z:u.z+.12*x-.61*z,y:u.y+1.42})
    :w.muzzleOf(u)||worldPoint(u.host,u,1.46)
  if(closestHit(targets,from,to,{against:t=>t.foe===u.foe&&t.unit!==u}))return
  launch(u,u.host,from,to,u.foe,false,point.pistol)
 }
 function trigger(h){
  if(!h?.musket||h.attack||h.stun>0||h.pull||h.kick>0||h.charging||h.guarding||h.evade||h.swimming||h.mount||h.climb?.p<1)return
  if(h.equipped){
   if(h.equipped.reloadLeft>0)return
   if(!h.equipped.rounds){note('Empty · R to reload');return false}
  }else if(readyAt>g.t)return
  // A press during the raise waits only for the remaining motion and
  // lock time. Keep the faster clip action and the hip-fire delay.
  const delay=h.weapon?.clip?.085:.21
  h.pull=h.aiming?Math.min(delay,.04+Math.max(0,.15-(h.aimTime||0))):delay
  return true
 }
 function reloadWeapon(h){
  if(!h?.musket||!h.equipped||h.attack||h.stun>0||h.pull||h.charging||h.guarding||h.evade||h.swimming)return false
  if(h.equipped.rounds>=h.weapon.capacity||h.equipped.reloadLeft>0)return false
  h.equipped.reloadLeft=h.reload=h.weapon.reload
  h.aiming=false;h.aimTime=0
  return true
 }
 const identification=new WeakMap()
 function sight(h,from){
  const aim=w.aim(),eye=new V(aim.x,aim.y,aim.z)
  const end=eye.clone().addScaledVector(aim.dir,rangeOf(h.weapon))
  const body=closestHit(targets,eye,end,{against:t=>t.foe})
  const boat=boatContact(g,eye,end)
  const hit=boat&&boat.t<(body?.t??Infinity)?boat:body
  if(hit)end.lerpVectors(eye,end,hit.t)
  const block=barrier(cover,eye,end)
  const target=eye.clone().lerp(end,block?.t??(hit||h.weapon?.scope?1:.4))
  let role='',gun
  if(block){
   if(enemy(g,friendly(),block.host))gun=portHit(block)
   if(gun)role=roleName({gun})
   else if(h.weapon?.scope)role=block.wall?.gun?'Cannon':block.wall?'Rampart':block.host.r?'Land':'Ship'
  }else if(hit?.boat){
   if(enemy(g,friendly(),hit.boat))role=hit.seat?'Boat crew · '+boatDuty(hit.boat,hit.i):hit.climber?'Boarder':'Lifeboat'
  }else if(hit){
   const unit=hit.target.unit
   role=roleName(unit)
  }
  // The over-shoulder camera can see past a spar that blocks the muzzle.
  // Don't mark that as a clear shot or pull the shot backwards into the camera.
  from??=w.muzzleOf(h)||worldPoint(h.host,h,shotHeight(h))
  if(target.clone().sub(from).dot(aim.dir)<=0){
   target.copy(from).addScaledVector(aim.dir,68)
   role=''
  }
  if(role&&(gun||!block)){
   // A port sits on the first hull contact. At long range its world
   // position can round just outside the rolled beam on the return trip.
   // Probe a centimetre through that surface, still requiring the very
   // same host, clear aperture and gun. The actual aim and shot stay put.
   const endOfProbe=gun?target.clone().add(target.clone().sub(from).setLength(.01)):target
   const obstruction=barrier(cover,from,endOfProbe)
   if(firstBlock(cover,worldPoint(h.host,h,shotHeight(h)),from)||
      (gun?(!obstruction||obstruction.host!==block.host||portHit(obstruction)!==gun):obstruction))role=''
  }
  // A gap seen over a shoulder is not sufficient. Keep the crosshair
  // on one unobstructed body, and settle it again after moving to another.
  if(role&&(gun||!block)){
   const id=gun||hit?.target?.unit.actor||hit?.target?.unit||hit?.climber||hit?.boat
   const prior=identification.get(h)
   const steady=h.aiming&&!(h.move>.1||h.sprinting||h.stun>0||h.kick>0)
   const slot=hit?.seat?.slot
   const since=steady&&prior?.id===id&&slot===prior.slot?prior.since:prior?g.t:g.t-(h.aimTime||0)
   identification.set(h,{id,slot,since:steady?since:g.t})
   const other=closestHit(targets,from,target,{against:t=>t.unit!==h&&t!==hit?.target})
   if(!steady||g.t-since<.29||(h.steady??1)<.35||other)role=''
  }else identification.set(h,{id:null,since:g.t})
  h.sight=role?role+' · '+Math.round(from.distanceTo(target))+' m':''
  return target
 }
 function shoot(h){
  const from=w.muzzleOf(h)||worldPoint(h.host,h,shotHeight(h))
  const target=sight(h,from)
  const d=target.distanceTo(from)
  const weapon=h.weapon
  target.y+=.5*gravityOf(weapon)*(d/(weapon?.velocity||ballSpeed))**2
  if(weapon){
   const walk=h.move||0,settle=1-(h.steady||0)
   const rest=stability(h)
   const spread=d*rest*((1-weapon.accuracy)*.037+settle*.016+walk*.022+(h.aiming?0:.029)+(h.sprinting?.072:0))
   const sway=weapon.type==='musket'?d*rest*(weapon.scope?.0017:.0034)*weapon.sway*(h.holdingBreath?.12:1):0
   const horizontal=(Math.random()-.5)*spread+sway*Math.sin(g.t*1.9)
   target.x+=Math.cos(c.yaw)*horizontal;target.z-=Math.sin(c.yaw)*horizontal
   target.y+=(Math.random()-.5)*spread+sway*Math.sin(g.t*2.6)
   h.loaded=--h.equipped.rounds;h.steady=weapon.clip&&h.aiming?.65:0
   h.kick=h.kickTime=weapon.cycle||(weapon.capacity>1?.24:.32+weapon.weight*.025)
   c.pitch=Math.max(-.88,c.pitch-(weapon.clip?.006:.01)*weapon.weight)
  }else if(!h.aiming){
   target.x+=d*(Math.random()-.5)*.031;target.z+=d*(Math.random()-.5)*.031
   target.y+=d*(Math.random()-.5)*.026
  }
  launch(h,h.host,from,target,false)
  if(!weapon)readyAt=g.t+reload+recoil
  h.pull=0;c.shake=.071
 }
 function pose(h,dt,steady=false){
  if(!h)return
  h.holdingBreath=!!(steady&&h.musket&&h.aiming&&h.weapon?.scope&&!h.reload&&!h.winded&&!(h.move>.1)&&!h.stun)
  h.breath=clamp((h.breath??1)+dt*(h.holdingBreath?-.25:.16))
  if(h.breath===0)h.winded=true
  if(h.breath>=.55)h.winded=false
  h.hitMark=Math.max(0,(h.hitMark||0)-dt)
  h.draw=Math.max(0,(h.draw||0)-dt)
  h.reload=h.equipped?h.equipped.reloadLeft:Math.max(0,readyAt-g.t)
  if(h.musket&&h.aiming&&!h.reload&&!(h.stun>0)){
   if(!h.sightAt||g.t>=h.sightAt){sight(h);h.sightAt=g.t+.065}
  }else{h.sight='';h.sightAt=0;identification.delete(h)}
  if(!h.musket||h.attack||h.stun>0||h.charging||h.guarding||h.evade||h.swimming||h.shoreStep||h.boardClimb||h.launch?.jump||h.swing||h.climb?.p<1||h.mount||h.onSteps||h.stair||h.action==='repair'){
   h.pull=0;return
  }
  h.a=c.yaw-(h.launch?0:h.host.a||0)
  h.pitch=c.pitch
  h.aimTime=h.aiming?(h.aimTime||0)+dt:0
  h.steady=clamp((h.steady||0)+dt*(h.move>.1?-5:h.holdingBreath?3.2:h.aiming?1.4:.7))
  if(h.pull>0){
   h.pull-=dt
   if(h.pull<=0){shoot(h);if(!h.equipped)h.reload=reload+recoil}
  }
  if(h.equipped){
   if(h.kick>0){h.action='fire';h.phase=1-h.kick/h.kickTime;h.kick=Math.max(0,h.kick-dt)}
   else if(h.reload>0){
    h.equipped.reloadLeft=h.reload=Math.max(0,h.reload-dt)
    h.action='reload';h.phase=1-h.reload/h.loadTime
    if(!h.reload)h.loaded=h.equipped.rounds=h.weapon.capacity
   }else{h.action=h.aiming||h.pull?'aim':'musket';h.phase=h.action==='aim'?1:0}
   return
  }
  if(h.reload>reload){h.action='fire';h.phase=clamp((reload+recoil-h.reload)/recoil)}
  else if(h.reload>0){h.action='reload';h.phase=1-h.reload/reload}
  else{h.action=h.aiming||h.pull?'aim':'musket';h.phase=h.action==='aim'?1:0}
 }
 // Build one list per firing ship, not a new hostility scan per barrel.
 // Claims and group sizes only last for this decision pass.
 function firingContacts(){
  const breached=new Set(),friends=friendly()
  for(const {host} of cover)if(host.holes?.some(h=>!h.patched))breached.add(host)
  for(const v of targets){
   if(v.dead)continue
   v.below=!v.unit.launch&&!v.host.r&&(v.unit.level||v.unit.gun||v.unit.y<v.host.deck-1.4)
   v.enclosed=v.below&&!breached.has(v.host)
   v.owner=v.watch?v.host:v.unit.launch?friends:v.unit.origin||(v.foe?fight?.opponent:friends)
  }
 }
 function battlefield(s){
  const deck=[],guns=[],{left,right,near,far,inverse}=hulls.get(s)
  // Watchmen are contiguous in the original contact list. Check each
  // owner's allegiance once per run and preserve all tie breaks.
  let owner,opposed
  for(const v of targets){
   if(v.dead||v.enclosed&&s!==v.host)continue
   // A ship's whole line shares this conservative rectangle. The exact
   // range and line of sight are still checked for each individual shot.
   const {x,z}=v.feet
   if(x<left||x>right||z<near||z>far)continue
   if(v.owner!==owner){owner=v.owner;opposed=owner&&enemy(g,s,owner)}
   if(opposed)deck.push(v)
  }
  for(const hull of cover)if(!hull.host.r&&enemy(g,s,hull.host))guns.push(hull)
  const ordered=['Screen','Capture','Grapple','Assault','Raid','Board'].includes(s.task)&&s.orderTarget!=null
  const priority=ordered&&guns.some(v=>v.host.id===s.orderTarget)?s.orderTarget:null
  const launches=approach(g,s),repel=launches&&(s.soldierOrder==='boats'||s.defense==='repel'||launches.near<48)
  if(repel)repelWatch(s,launches.side,g.t)
  return {deck,guns,claims:new Map(),focus:null,priority,launches,repel,frame:launches?.inverse||inverse}
 }
 function cluster(v){
  if(v.cluster!=null)return v.cluster
  let size=1
  const x=tile(v.feet.x),z=tile(v.feet.z)
  for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++){
   const bin=grid.get(cell(i,j))
   if(!bin)continue
   for(const other of bin){
    if(other!==v&&!other.dead&&v.foe===other.foe&&v.feet.distanceToSquared(other.feet)<6.25)size++
   }
  }
  return v.cluster=Math.min(size,6)
 }
 // Project a breach onto the visible part of a sailor. Test the exact
 // polygon and every intervening deck, hull and fitting before taking aim.
 function visibleBody(from,v){
  const {host:s,unit:u}=v
  const hull=v.below&&hulls.get(s)
  const a=hull&&from.clone().applyMatrix4(hull.inverse)
  if(a&&Math.abs(a.x)>s.beam*.5){
   const side=Math.sign(a.x)
   for(const h of tornPlanks(s)){
    if((h.x<0?-1:1)!==side)continue
    const t=(side*hullHalf(s,h.z,h.y)-a.x)/(u.x-a.x)
    if(t<=0||t>1)continue
    const z=a.z+(h.z-a.z)/t-u.z,y=a.y+(h.y-a.y)/t-u.y
    if(Math.abs(z)>.42+1.3*h.size/t||y<-.02-h.size/t||y>1.9+h.size/t)continue
    const chest=worldPoint(s,u,chestHeight(u))
    if(!firstBlock(cover,from,chest))return chest
    const point=worldPoint(s,{x:u.x,z:u.z+clamp(z,-.26,.26),y:u.y},clamp(y,.23,1.73-lowered(u)))
    if(!firstBlock(cover,from,point))return point
   }
   return
  }
  const chest=worldPoint(s,u,chestHeight(u))
  if(!firstBlock(cover,from,chest))return chest
  // A head can clear a high stern gallery even with the chest obscured.
  const high=worldPoint(s,u,1.72-lowered(u))
  if(!firstBlock(cover,from,high))return high
  const low=worldPoint(s,u,.62)
  if(!firstBlock(cover,from,low))return low
 }
 const alternatives=[]
 function deckTarget(t,field,from,last){
  let best=Infinity,victim,point
  const range=t.range
  const order=t.host.soldierOrder,officers=order==='officers'||t.unit.role?.sniper
  const spread=t.unit.role?.blast||t.unit.role?.pellets
  const repel=t.host.defense==='repel',gunship=t.host.role==='gunship'
  for(const v of field.deck){
   const d2=t.feet.distanceToSquared(v.feet)
   if(d2>range*range){v.rank=Infinity;continue}
   const d=Math.sqrt(d2)
   // Spread the line's fire across different defenders at similar distances.
   let rank=d+((v.unit.index??v.unit.variant??0)+t.unit.index)%5*1.65
   if(order==='focus'&&(v===field.focus||v.host.id===g.target&&!field.focus))rank*=v===field.focus?.01:.32
   if(officers){
    if(v.unit.officer||v.unit.hero)rank*=.21
    else if(v.unit.mount||v.unit.musket)rank*=.52
   }
   if(order==='defend'&&v.host===t.host)rank*=.12
   if(repel&&(v.host===t.host||v.unit.launch))rank*=.05
   if(gunship&&(v.unit.gun||v.unit.specialist))rank*=.7
   if(spread)rank*=.8**(cluster(v)-1)
   // Send long firing lines across the opposing deck. Keep a sight picture
   // stable through small movements rather than restarting every windup.
   if(order!=='focus')rank+=(field.claims.get(v)||0)*(v.unit.hero?11:2.6)
   if(field.priority!=null&&v.host.id===field.priority)rank-=300
   if(last?.key===(v.unit.actor||v.unit))rank-=6
   v.rank=rank
   if(rank<best){victim=v;best=rank}
  }
  if(!victim)return
  // Most barrels need a single trace. Only rank alternatives if the leading
  // target is screened by a mast, another vessel or an intact hull section.
  point=visibleBody(from,victim)
  if(!point){
   victim.rank=Infinity
   // Most hands in a large fight are outside this musket's reach.
   // Sort only genuine alternatives, keeping the contact list intact.
   for(const v of field.deck)if(v.rank<Infinity)alternatives.push(v)
   alternatives.sort((a,b)=>a.rank-b.rank)
   for(const v of alternatives){
    point=visibleBody(from,v)
    if(point){victim=v;break}
   }
   alternatives.length=0
  }
  if(point){
   if(t.host.soldierOrder==='focus'&&!field.focus)field.focus=victim
   field.claims.set(victim,(field.claims.get(victim)||0)+1)
   return {point,key:victim.unit.actor||victim.unit,host:victim.host}
  }
 }
 const localShooter=new V()
 function gunTarget(t,field,from,last){
  let best=Infinity,target
  const skill=t.skill
  for(const {host:s,inverse} of field.guns){
   if(field.priority!=null&&s.id!==field.priority)continue
   const p=localShooter.copy(t.feet).applyMatrix4(inverse),side=p.x<0?-1:1
   if(Math.abs(p.x)>skill.ports+s.beam*.5||Math.abs(p.z)>skill.ports+s.length*.5)continue
   for(const gun of gunsOnSide(s,side)){
    const dx=side*(p.x-gun.portX),dz=p.z-gun.z
    if(dx<3||Math.abs(dz)>dx*.27)continue
    const d2=dx*dx+dz*dz+(p.y-gun.portY)**2
    if(d2>skill.ports**2)continue
    const rank=Math.sqrt(d2)+Math.abs(dz)*.48+gun.level*.8+(gun.index+t.unit.index)%4+
     (field.claims.get(gun)||0)*1.7-(last?.key===gun?4:0)
    if(rank>=best||!gunManned(s,gun))continue
    // Aim into the gap above the barrel. The shot can still strike the iron,
    // the rim, or miss the gunner as the hulls move during its flight.
    const point=worldPoint(s,{x:gun.portX,y:gun.portY+.35,z:gun.z+Math.sign(dz||1)*.29})
    const hit=barrier(cover,from,point)
    if(hit&&(hit.host!==s||portHit(hit)!==gun))continue
    target={point,key:gun,host:s};best=rank
   }
  }
  if(target)field.claims.set(target.key,(field.claims.get(target.key)||0)+1)
  return target
 }
 // Keep a ship's entire firing line together for focus and shared claims.
 // Offset different ships in a crowded engagement so a fleet doesn't
 // perform every sight trace, trigger solve and reload on a single tick.
 const nextLook=new WeakMap(),due=[],scanPeriod=.16
 function volley(){
  if(!hero?.launch&&!fight?.solo&&(!g.engaged&&!g.cuttings?.length||g.t<6||g.dock!=null))return
  due.length=0
  for(const s of watched){
   if(g.controlsShip&&!g.controlsShip(s))continue
   let next=nextLook.get(s)
   if(next==null){
    // Successive ship IDs may all belong to the same battle line.
    const phase=watched.size>=6&&s.id!==g.flag?(s.id*.61803398875)%1:0
    next=g.t+phase*scanPeriod
    nextLook.set(s,next)
   }
   if(g.t<next)continue
   // Preserve phase across fractional steps. After a pause, do one
   // current scan and skip expired slots rather than replaying a backlog.
   // In a skirmish keep the actual time between aims, including a
   // fractional frame, so lead on fast launches stays in sync.
   nextLook.set(s,watched.size<6?g.t+scanPeriod:
    next+scanPeriod*(1+Math.floor((g.t-next)/scanPeriod)))
   const hold=g.t<s.disruptedUntil||s.musketOrder==='Hold'||s.soldierOrder==='hold'||s.soldierOrder==='cover'
   const row=hulls.get(s)
   row.left=row.near=Infinity;row.right=row.far=-Infinity
   // Contacts are contiguous by ship in prepare(). Visit just the watches
   // whose scan is due, retaining ship and station order for focus fire.
   for(let i=row.first;i<row.end;i++){
    const t=targets[i],u=t.unit
    if(hold||!u.musket||u.reloading||t.dead){aiming.delete(u.actor);continue}
    const skill=t.skill=marksProfile(s,u)
    const r=t.range=u.specialist?skill.range:83
    const {x,z}=t.feet
    row.left=Math.min(row.left,x-r);row.right=Math.max(row.right,x+r)
    row.near=Math.min(row.near,z-r);row.far=Math.max(row.far,z+r)
    due.push(t)
   }
  }
  if(!due.length)return
  firingContacts()
  let field,previous
  for(const t of due){
   const {unit:u,host:s,skill}=t
   if(s!==previous){field=battlefield(s);previous=s}
   const ports=s.defense!=='repel'&&(s.musketOrder==='Ports'||u.role?.sniper&&s.soldierOrder!=='officers')
   const prior=aiming.get(u.actor),from=worldPoint(s,u,1.46)
   const last=prior?.epoch===s.fireEpoch?prior:null
   const towards=field.launches&&seatAim(g,s,field.launches,from,
    Math.sign(u.x),t.range,last,ballSpeed,.79+.21*skill.lead)
   const aim=field.repel&&towards||(ports?gunTarget(t,field,from,last)||deckTarget(t,field,from,last):
    deckTarget(t,field,from,last)||gunTarget(t,field,from,last))||towards
   if(!aim){aiming.delete(u.actor);continue}
   const p=aim.point,d=t.feet.distanceTo(p)
   const lead=aim.host===hero?.launch?(.75+.25*skill.lead):skill.lead
   if(!aim.boat&&lead&&aim.host.speed){
    // Estimate the target's movement during the trigger delay and flight.
    // Keep the last observed heading: a turn can still evade the shot.
    const travel=aim.host.speed*(d/ballSpeed+.16)*lead
    p.x-=Math.sin(aim.host.a)*travel
    p.z-=Math.cos(aim.host.a)*travel
   }
   const direction=p.clone().applyMatrix4(field.frame)
   direction.x-=u.x;direction.y-=u.y+1.46;direction.z-=u.z
   let yaw=Math.atan2(-direction.x,-direction.z)
   let pitch=-Math.atan2(direction.y,Math.hypot(direction.x,direction.z))
   if(Math.abs(pitch)>1.14){aiming.delete(u.actor);continue}
   const aimTime=u.role?.aim??(.89+.13*(u.index%9))
   const continuous=!!last&&last.key===aim.key&&g.t-last.seen<.41&&
    last.point.distanceTo(p)/Math.max(1,d)<(aim.boat?.38:.11)
   if(!continuous||g.t-last.since<aimTime||u.role?.volley&&g.t%1.4>.24){
    if(aimWatch(s,u,'aim',pitch,yaw,true))aiming.set(u.actor,{epoch:s.fireEpoch,key:aim.key,
      since:continuous?last.since:g.t,seen:g.t,point:p.clone()})
    else aiming.delete(u.actor)
    continue
   }
   if(u.role?.blast&&targets.some(v=>v.foe===t.foe&&v.feet.distanceTo(p)<u.role.blast))continue
   // A regular uses the last sight picture. For a crossing launch follow
   // the moving seat and use imperfect lead instead of a stale water point.
   if(!aim.boat)p.copy(last.point)
   const inexperienced=!(u.grade>1||u.role?.sniper)
   const spread=(u.specialist?skill.spread:.032)*d*(1+.42*(g.weather||0))*
    (inexperienced?1.38+clamp((d-22)/105)*.54:1)
   p.x+=(Math.random()-.5)*spread;p.z+=(Math.random()-.5)*spread
   p.y+=(Math.random()-.5)*spread*.72+.5*gravityOf()*(d/ballSpeed)**2
   // Resolve the stock's shoulder offset and sway in the rolling frame.
   // The final ray starts at the bone that emits the muzzle flash.
   let line
   for(let i=0;i<3;i++){
    if(!aimWatch(s,u,'aim',pitch,yaw)){line=null;break}
    line=watchLine(u.actor)
    const dir=p.clone().sub(line.tip).normalize()
    if(dir.dot(line.dir)>.999992)break
    if(i===2&&dir.dot(line.dir)<.9995){line=null;break}
    if(i===2)break
    dir.transformDirection(field.frame)
    const bore=line.dir.transformDirection(field.frame)
    yaw+=Math.atan2(-dir.x,-dir.z)-Math.atan2(-bore.x,-bore.z)
    pitch+=Math.asin(clamp(bore.y,-1,1))-Math.asin(clamp(dir.y,-1,1))
    if(Math.abs(pitch)>1.14){line=null;break}
   }
   if(!line){aiming.delete(u.actor);continue}
   const time=line.tip.distanceTo(p)/ballSpeed
   const fired=launch(u,s,line.tip,p,t.foe,true,0,(shots,eye)=>{
    for(let i=0;i<shots.length;i++){
     const shot=shots[i]
     if(!safeLane(g,s,shot,Math.min(time,shot.life),{shooter:u,pivot:i?null:eye,
      frame:field.frame,cone:!i&&shots.length>1?.19:0}))return false
    }
    return aimWatch(s,u,'fire',pitch,yaw)
   })
   if(aim.boat)reportRail(s,g.t,fired)
   if(!fired){last.seen=g.t;last.point.copy(aim.point);continue}
   aiming.delete(u.actor)
   if(aim.host.deck&&!aim.host.faction&&s.faction)aim.host.underFireUntil=g.t+8
  }
 }
 function update(dt){
  tickFire(dt)
  volley()
  const boats=rounds.length&&boatGrid(g)
  for(let i=rounds.length-1;i>=0;i--){
   const b=rounds[i],start=new V(b.x,b.y,b.z)
   b.life-=dt
   const gravity=b.gravity??9.81
   b.x+=b.vx*dt;b.y+=(b.vy-.5*gravity*dt)*dt;b.z+=b.vz*dt;b.vy-=gravity*dt
   const end=new V(b.x,b.y,b.z)
   if(b.ordinary)b.travel+=start.distanceTo(end)
   const wet=wetAt(g,start,end,g.t-dt,dt)
   if(wet<=1){
    end.lerpVectors(start,end,wet)
    end.y=waveSurface(g,end.x,end.z,g.t-dt+wet*dt)
   }
   const body=projectileHit(start,end,b)
   const boat=boatContact(g,start,end,boats)
   const hit=boat&&boat.t<(body?.t??Infinity)?boat:body
   if(hit)end.lerpVectors(start,end,hit.t)
   const block=barrier(cover,start,end)
   if(block){
    const host=block.host
    end.lerpVectors(start,end,block.t)
    let pierced=false
    if(b.owner&&!host.r&&enemy(g,b.owner,host)){
     const gun=portHit(block)
     if(gun){
      // Distant watches omit most below-deck actors, but every actual gun
      // still has one roster slot, and a hit only consumes that slot once.
      const shown=targets.find(t=>t.host===host&&t.unit.gun?.id===gun.id)
      pierced=wound(shown||{unit:{gun},host,watch:true,foe:!!host.faction},b.shooter,false,undefined,b.weapon,end)
     }
    }
    if(!pierced){
     if(!host.r&&openGunport(host,block.p.z,block.p.y)&&
      Math.abs(Math.abs(block.p.x)-hullHalf(host,block.p.z))<.25)block.surface='metal'
     const surface=rememberHit(g,block,!!b.shooter.hero)
     if(surface==='wood'&&!host.r&&host!==b.owner&&b.owner&&enemy(g,b.owner,host)){
      const w=b.weapon,p=block.p,pellets=w?.pellets||1
      const side=p.y<host.deck-.08&&p.y>0&&Math.abs(Math.abs(p.x)-hullHalf(host,p.z,p.y))<.05
      if(side){
       const force=clamp((b.damage||50)/390,.085,.31)/Math.sqrt(pellets)
       const hole=strikePlank(host,p,.13,force,g.t)
       if(hole){
        const {p:at,d}=timberImpact(host,b,hole,hole.size)
        fx('wood',at,d,1.35)
        if(b.shooter.hero)impact(g,at,0,'structure',{breaches:1,label:'Breach'})
       }
      }
      if(w?.burn){
       const lit=burnWood(host,p,1-(1-clamp(w.burn*.026))**(1/pellets))
       fx('flame',end,{x:0,y:1,z:0},lit?1.32:.54)
      }
      if(side||w?.burn){
       if(!b.owner.faction)host.lastHit=g.t
       host.struckAt=g.t;host.lastStriker=b.owner.id
      }
     }
     const material=surface==='wood'?'wood':surface==='metal'?'spark':'dust'
     fx(material,end,{x:0,y:1,z:0},material==='dust'?.49:.28)
     if(b.shooter.hero){
      if(surface==='metal')impact(g,end,0,'deflect')
      else if(block.wall&&enemy(g,friendly(),host)){
       const chip=chipWall(host,block.wall,Math.min(2,(b.damage||70)/85))
       const {c,j}=block.wall
       alarm(g,host,g.flag,0)
       impact(g,end,chip*durability(host,c,j)/100,chip?'structure':'deflect',{label:chip?surface==='stone'?'Stone chip':'Timber chip':undefined})
      }
     }
    }
    b.life=0
   }else if(hit?.boat){
    strikeBoat(g,hit,b,end,fx)
    b.life=0
   }else if(hit?.hull){
    strikeLaunch(end,Math.max(1,Math.round((b.damage||72)*.16)))
    b.life=0
   }else if(!hit&&wet<=1){
    const speed=Math.hypot(b.vx,b.vz)||1
    fx('water',end,{x:b.vx/speed,y:1,z:b.vz/speed,shot:true,rifle:true},.255);b.life=0
   }else if(hit){
    const height=end.y-hit.target.feet.y+lowered(hit.target.unit)
    const falloff=b.ordinary?1-.33*clamp((b.travel-24)/61):1
    const damage=b.damage?b.damage*hitScale(height)*falloff:undefined
    if(wound(hit.target,b.shooter,false,damage,b.weapon,end,height>=1.52,undefined,b)){
     ignite(hit.target,b)
     if(hit.target.unit.role?.armor||hit.target.unit.gear?.armor)fx('spark',end,{x:0,y:1,z:0},.37)
     if(b.pierce>0){
      // Resume at impact next frame so even a second body inside this
      // frame's flight segment can intercept the weakened round.
      b.pierce--;b.damage=(b.damage||108)*.64;b.passed=hit.target.unit.actor||hit.target.unit
      b.x=end.x;b.y=end.y;b.z=end.z
     }else b.life=0
    }
   }
   if(b.blast&&b.life<=0){
    fx('wood',end,{x:0,y:1,z:0},1.3)
    for(const t of targets){
     if(t===hit?.target||t.dead)continue
     const chest=t.feet.clone();chest.y+=1.16
     const d=chest.distanceTo(end)
     if(d<b.blast&&!firstBlock(cover,end,chest))wound(t,b.shooter,false,(b.damage||56)*(1-d/b.blast))
    }
   }
   g.traceShot?.(b,start,end,b.life<=0)
   if(b.life<=0)rounds.splice(i,1)
  }
 }
 return {prepare,pose,trigger,reload:reloadWeapon,crewFire,update}
}
