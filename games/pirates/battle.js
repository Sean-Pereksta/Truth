import {surface,wetAt,sprayScale} from './swell.js'
import {shellContact} from './sightline.js'
import {wallRay} from './wall-ray.js'
import {salvo,joinSalvo,salvoOf,impact as recordImpact} from './impact.js'
import {engagePort,shoreImpact,shoreCover} from './coastal-fire.js'
import {boatGrid,boatContact,strikeBoat} from './boat-combat.js'
import {weapon,supports,layAngle} from './batteries.js'
import { active, breach, clamp, dist, enemy, breachDeck, local, point, rate } from './voyage.js'
import { gunsOnSide, gunManned } from './stations.js'
import { operated, deckGuns, gunLine, gunState, patterns, loadedAmmo } from './mounts.js'
import { Vector3 } from '../stonefall/three.module.js'
import {igniteTimber,strikePlank,ignitionChance} from './hull-damage.js'
import { burnWood, sceneryHit, hitScenery, deckLocal, timberImpact } from './scenery.js'
import { hullHalf, impactZ, mastLocations, mastPart, deckObstacles } from './ship.js'

// Indices match the names in voyage.ammo. Ranges are effective horizontal metres.
const load = [
  // velocity, range, hull damage, aim, fall acceleration
  [88,290, 6.8,'hull',9.81],
  [83,245, 1.7,'rig', 9.81],
  [93,125,  .6,'crew',9.81],
  [80,255, 3.4,'hull',9.81],
  [72,160,11.7,'hull',9.81],
  [74,245, 7.4,'deck',13],
  [82,210, 2.3,'rig', 9.81],
  [98,290, 4.8,'low', 9.81],
  [54,380, 6.2,'deck',19],
  [85,65,  .3,'crew',9.81],
  [77,210, 3.3,'deck',11]
]
const random = () => Math.random()*2-1
const gate = p => ({x:p.x, z:p.z+.28*p.r-1.7})
export const maxGunRange=ammo=>load[ammo][1]
export const gunRange=(s,ammo)=>s.kind===20?clamp(s.gunRange||150,60,320):clamp(s.gunRange||100,50,maxGunRange(ammo))
export function adjustRange(s,ammo,step){
  const range=gunRange(s,ammo)
  const next=step<0?Math.ceil(range/25)-1:Math.floor(range/25)+1
  s.gunRange=s.kind===20?clamp(25*next,60,320):clamp(25*next,50,load[ammo][1])
  // A new range order supersedes manual elevation on both beams and all decks.
  delete s.elevations
  return s.gunRange
}
// How far the captain must turn the hull. Never used to steer a projectile.
export function broadside(s,target){
  const b=target.fort!==undefined?gate(target):target
  const {x,z}=local(s,b),side=x<0?-1:1
  if(s.kind===20){
    const error=Math.atan2(-x,deckGuns(s)[0].z-z),distance=dist(s,b)
    return {side:0,error,distance,aligned:Math.abs(error)<=patterns.siege.autoArc&&distance<=320}
  }
  const error=-side*Math.atan2(z,Math.abs(x))
  const span=b.length ? Math.abs(Math.cos(s.a-b.a))*b.length*.5+Math.abs(Math.sin(s.a-b.a))*b.beam*.5 : 12
  return {side,error,distance:dist(s,b),aligned:Math.abs(z)<.19*s.length+.54*span&&Math.abs(error)<.39}
}
const noop = () => {}

export function batteryReadiness(g,s,side,row=0){
  let wait=Infinity,ready=0,total=0
  if(s.kind===20){
    const v=deckGuns(s)[0]
    if(operated(s,v,g.t)&&!v.empty){
      wait=Math.max(0,Math.max(v.ready,s.disruptedUntil||0)-g.t)
      ready=wait===0?1:0
    }
    return {ready,total:1,wait}
  }
  for(const v of gunsOnSide(s,side)){
    if(row&&v.level!==row||!gunManned(s,v))continue
    total++
    const state=s.batteries?.[v.id]
    if(state?.queued)continue
    const legacy=s.batteries?0:s[side<0?'lastPort':'lastStarboard']+rate(s)
    const left=Math.max(state?.ready??legacy,s.disruptedUntil||0)-g.t
    if(left<=0)ready++
    wait=Math.min(wait,Math.max(0,left))
  }
  return {ready,total,wait}
}

// Recycle the high-volume loads only. Keep the pool outside the voyage
// so neither a long session nor a large battle can inflate a save.
const pools=new WeakMap()
function pool(g){
 let cache=pools.get(g)
 if(!cache){cache=[];pools.set(g,cache)}
 return cache
}
function pellet(g,b,x,y,z){
 const v=pool(g).pop()||{}
 v.x=b.x;v.z=b.z;v.y=b.y
 v.vx=x;v.vy=y;v.vz=z;v.gravity=b.gravity;v.life=b.life
 v.faction=b.faction;v.source=b.source;v.ammo=b.ammo
 v.power=b.power;v.crewDamage=b.crewDamage;v.gun=b.gun;v.top=b.top;v.manual=b.manual
 v.travel=0;v.targetFlag=b.targetFlag
 g.balls.push(joinSalvo(v,salvoOf(b)))
}
// All shots enter the same swept ballistic simulation. A canister opens
// into individual pellets at the muzzle, not an area effect at the target.
export const shotCone=ammo=>ammo===9?.285:ammo===2?.135:0
function discharge(g,b,emit,k,permit=null){
  const balls=g.balls??=[]
  const count=b.ammo===9?13:b.ammo===2?8:1
  if(permit&&!permit(b,shotCone(b.ammo)))return false
  if(count===1)balls.push(b)
  else{
    const cone=shotCone(b.ammo)
    const speed=Math.hypot(b.vx,b.vz)
    const pending=permit?[]:null
    b.power*=2/count
    for(let i=0;i<count;i++){
      const angle=i?cone*random():0
      const x=b.vx-b.vz*angle,y=b.vy+(i?random()*speed*cone*.46:0),z=b.vz+b.vx*angle
      if(pending){
        if(i&&!permit({...b,vx:x,vy:y,vz:z},0,true))return false
        pending.push(x,y,z)
      }else pellet(g,b,x,y,z)
    }
    if(pending)for(let i=0;i<pending.length;i+=3)pellet(g,b,pending[i],pending[i+1],pending[i+2])
  }
  if(k){
    const d=Math.hypot(b.vx,b.vy,b.vz)
    emit('cannon',{x:b.x,y:b.y,z:b.z},{x:b.vx/d,y:b.vy/d,z:b.vz/d,
      rotary:!!b.crewDamage,burn:b.ammo===3,scatter:count>1},k)
  }
  return true
}

// The sight is a shared distance. Guns on different decks need different
// launch angles to reach the same part of the target at that mark.
const heights={hull:2.35,low:1.48,rig:11,crew:5.15,deck:5.4}
function sightRise(s,gun,ammo,sight){
  const [speed,,,aim,gravity]=load[ammo],flight=(sight-s.beam*.5)/speed
  return (heights[aim]-gun.portY)/flight+.5*gravity*flight
}
export function rangeElevation(s,gun,ammo,sight){
  return layAngle(s,gun,Math.atan2(sightRise(s,gun,ammo,sight),load[ammo][0])*180/Math.PI)
}

// The optional practice guide uses the same nominal muzzle, ship velocity
// and gravity as a live shot. Only the live firing path rolls dispersion.
export function broadPath(s,gun,ammo,sight,yawError=0,riseError=0,elevation=null){
  const [speed,range,,,gravity]=load[ammo]
  if(elevation!=null){
    const elevationRad=layAngle(s,gun,elevation)*Math.PI/180
    const pivot=.86*(s.beam<8?.63:1),reach=.803+pivot
    const x=gun.portX+gun.side*(reach*Math.cos(elevationRad)-pivot)
    const y=gun.portY+reach*Math.sin(elevationRad)
    const rise=elevationRad+riseError*.43
    const v=new Vector3(gun.side*Math.cos(yawError)*Math.cos(rise),Math.sin(rise),-gun.side*Math.sin(yawError)*Math.cos(rise))
    const muzzle=new Vector3(x,y,gun.z),matrix=s.view?.matrixWorld
    if(matrix){
      muzzle.applyMatrix4(matrix)
      v.transformDirection(matrix)
    }else{
      Object.assign(muzzle,point(s,x,gun.z))
      v.x=gun.side*Math.cos(s.a+yawError)*Math.cos(rise)
      v.z=-gun.side*Math.sin(s.a+yawError)*Math.cos(rise)
    }
    return {x:muzzle.x,y:muzzle.y,z:muzzle.z,vx:v.x*speed-s.speed*Math.sin(s.a),vy:v.y*speed,
      vz:v.z*speed-s.speed*Math.cos(s.a),gravity,life:(range+22)/speed,faction:s.faction,
      source:s.id,ammo,power:1,gun:gun.id}
  }
  const muzzle=point(s,gun.portX+gun.side*.8,gun.z)
  muzzle.y=gun.portY
  const angle=s.a+yawError
  const vx=gun.side*Math.cos(angle)*speed,vz=-gun.side*Math.sin(angle)*speed
  const vy=sightRise(s,gun,ammo,sight)+riseError*speed*.43
  return {...muzzle,vx:vx-s.speed*Math.sin(s.a),vy,vz:vz-s.speed*Math.cos(s.a),
    gravity,life:(range+22)/speed,faction:s.faction,source:s.id,ammo,power:1,gun:gun.id}
}

function broadGun(g,s,gun,ammo,sight,emit,individual,targetFlag,report,elevation){
  const state=gunState(s,gun.id)
  delete state.queued
  if(!active(s)||!gunManned(s,gun)||g.t<s.disruptedUntil||state.ready>g.t)return
  const spread=(elevation!=null?.0028:.009)+(g.weather||0)*.016+.016*state.damage
  const ball=broadPath(s,gun,ammo,sight,random()*spread,random()*spread,elevation)
  const spec=weapon(s,gun)
  ball.power*=spec[4]
  ball.breaker=spec[0]==='Fortress breaker'
  ball.targetFlag=targetFlag
  joinSalvo(ball,report)
  state.fired=g.t;state.ready=g.t+rate(s)*spec[5]*(1+.6*state.damage)
  if(elevation==null)delete state.elevation
  else state.elevation=layAngle(s,gun,elevation)
  state.ammo=ammo;state.angle=Math.atan2(ball.vy,load[ammo][0])
  const flash=individual||gun.index%Math.ceil(gun.count/5)===0
  discharge(g,ball,emit,flash?(ammo===4?1.22:.84):0)
}

export function siegeTarget(g,s){
  const chosen=g.target<0?g.ports[-1-g.target]:g.ships.find(t=>t.id===g.target&&active(t))
  if(chosen&&enemy(g,s,chosen))return chosen
  let nearest,reach=321
  for(const b of g.ships){
    if(b===s||Math.abs(s.x-b.x)>reach||Math.abs(s.z-b.z)>reach||!active(b)||!enemy(g,s,b))continue
    const d=dist(s,b)
    if(d<reach&&siegeAim(s,b)){nearest=b;reach=d}
  }
  return nearest
}

// The bow cannon rests well ahead of the hull centre. Estimate flight to
// the near wall of a moving ship, then rotate the launch vector back into
// the pitching deck frame. After launch the projectile is unguided.
export function siegeAim(s,target){
  const v=deckGuns(s)[0],spec=patterns.siege
  const {pivot}=gunLine(s,v)
  const fort=target?.fort!=null
  const aim=fort?gate(target):target||point(s,0,-gunRange(s,7))
  const range=dist(s,aim)
  if(range>320)return
  const ownX=Math.sin(s.a)*s.speed,ownZ=Math.cos(s.a)*s.speed
  const leadX=target?.speed?-Math.sin(target.a)*target.speed:0
  const leadZ=target?.speed?-Math.cos(target.a)*target.speed:0
  const dir=new Vector3()
  let time=dist(pivot,aim)/spec.speed
  for(let i=0;i<4;i++){
    const x=aim.x+leadX*time-pivot.x,z=aim.z+leadZ*time-pivot.z
    const span=Math.hypot(x,z)
    if(span<spec.length+1)return
    let wall=0
    if(target?.deck){
      const radial=Math.atan2(x,z)-target.a
      wall=Math.min(.5*target.beam/Math.max(.001,Math.abs(Math.sin(radial))),
        .46*target.length/Math.max(.001,Math.abs(Math.cos(radial))))
    }
    const distance=Math.max(spec.length+1,span-wall)
    dir.set(x*distance/span+ownX*time,(fort?5.3:1.76)-pivot.y+4.905*time*time,
      z*distance/span+ownZ*time)
    time=(dir.length()-spec.length)/spec.speed
  }
  if(s.view){
    const m=s.view.matrixWorld.elements,{x,y,z}=dir
    dir.set(x*m[0]+y*m[1]+z*m[2],x*m[4]+y*m[5]+z*m[6],x*m[8]+y*m[9]+z*m[10])
  }else dir.applyAxisAngle(new Vector3(0,1,0),-s.a)
  dir.normalize()
  const yaw=Math.atan2(-dir.x,-dir.z),elevation=Math.asin(dir.y)
  if(Math.abs(yaw)>spec.autoArc||elevation<-.29||elevation>.54)return
  return {yaw,elevation}
}

// Suppress only the battery under manual control. Never serialize a
// held input, or an automatic battery could stay silent after loading.
export const manualBattery=new WeakMap()
export const sideMode=(s,side)=>s.sideOrders?.[side<0?'port':'starboard']||'command'

export function fire(g,s,side,target,emit=noop,mode='full',range,elevation){
  if(s.kind!==20&&sideMode(s,side)==='hold')return (side<0?'Port':'Starboard')+' guns holding fire · O for Orders'
  if(!active(s)||s.crew<1) return 'No gun crews available'
  if(g.t<s.disruptedUntil)return 'Gun crews recovering'
  const stamp=side<0?'lastPort':'lastStarboard'
  const flagship=s.id===g.flag
  const fort=target && target.fort!==undefined
  const close=!flagship&&!fort&&target&&s.rows>=2&&dist(s,target)<=100
  let ammo=flagship?g.ammo:s.aiAmmo??(close&&s.closeVolleys===2?4:0)
  if(target){
    if(!enemy(g,s,target)) return 'Declare war before firing on this flag'
    if(fort?target.fort<=0:!active(target)) return 'Target already defeated'
  }
  if(s.kind===20){
    const v=deckGuns(s)[0]
    if(!operated(s,v,g.t))return v.damage>=1?'Siege gun wrecked':'Bow gun unavailable'
    if(v.ready>g.t)return 'Reloading · '+Math.ceil(v.ready-g.t)+'s'
    if(v.empty)return 'Reload the bow gun'
    const aim=siegeAim(s,target)
    if(!aim)return 'Point the bow at the target · 320 m maximum'
    Object.assign(v,aim)
    const {muzzle,dir}=gunLine(s,v)
    fireMount(g,s,v,muzzle,dir,emit)
    if(target?.deck&&!target.faction)target.underFireUntil=g.t+8
    g.balls.at(-1).targetFlag=target?.faction
    v.empty=false;v.loading=g.t;v.ready=g.t+patterns.siege.reload*(1+.55*v.damage)
    if(fort){engagePort(g,target,{source:s.id,faction:s.faction});if(flagship)g.engagedFort=target.id}
    return ''
  }
  if(!s.batteries){
    // Preserve the reload clocks from saves made before independent guns.
    for(const dir of [-1,1]){
      const ready=s[dir<0?'lastPort':'lastStarboard']+rate(s)
      if(ready>g.t)for(const v of gunsOnSide(s,dir))gunState(s,v.id).ready=ready
    }
    s.batteries??={}
  }
  const row=flagship?g.decks:0
  const staffed=gunsOnSide(s,side).filter(v=>(!row||v.level===row)&&gunManned(s,v))
  if(staffed.length&&!staffed.some(v=>supports(s,v,ammo))){
    if(flagship)return 'No '+(g.ammo===4?'heavy ':'')+'compatible guns on this side · Change shot or refit'
    ammo=weapon(s,staffed[0])[3][0]
  }
  const guns=staffed.filter(v=>supports(s,v,ammo))
  if(!guns.length)return 'No staffed, dry guns on this battery'
  const available=guns.filter(v=>!s.batteries[v.id]?.queued&&!(s.batteries[v.id]?.ready>g.t))
  if(!available.length){
    const {wait}=batteryReadiness(g,s,side,row)
    return Number.isFinite(wait)?'Reloading · '+Math.ceil(wait)+'s':'Rolling fire under way'
  }
  if(mode==='single'){
    available.sort((a,b)=>Math.abs(a.z)-Math.abs(b.z)||a.level-b.level)
    available.length=1
  }
  if(mode==='rolling')available.sort((a,b)=>a.z-b.z)
  const sight=range??gunRange(s,ammo),report=flagship?salvo(side):null
  for(const [i,gun] of available.entries()){
    if(i&&mode==='rolling'){
      gunState(s,gun.id).queued=true
      const queue=s.roll??=[]
      queue.push(joinSalvo({id:gun.id,side,ammo,sight,elevation,targetFlag:target?.faction,time:g.t+i*Math.min(.135,3/available.length)},report))
    }else broadGun(g,s,gun,ammo,sight,emit,mode!=='full',target?.faction,report,elevation)
  }
  if(fort)engagePort(g,target,{source:s.id,faction:s.faction})
  if(target?.deck&&!target.faction)target.underFireUntil=g.t+8
  if(close)s.closeVolleys=((s.closeVolleys||0)+1)%3
  if(target&&(flagship||target.deck&&target.id===g.flag)){
    g.gunfireUntil=g.t+Math.max(12,rate(s)+2)
    if(fort)g.engagedFort=target.id
  }
  if(mode!=='single'){
    s[stamp]=g.t
    s.slip=(s.slip||0)-side*Math.min(.68,available.length*.036)
  }
  return ''
}

export function mountPath(s,v,muzzle,dir,scatter=0){
  const spec=patterns[v.type],ammo=loadedAmmo(v)
  const speed=spec.speed
  const vx=(dir.x+(scatter?scatter*random():0))*speed-Math.sin(s.a)*s.speed
  const vz=(dir.z+(scatter?scatter*random():0))*speed-Math.cos(s.a)*s.speed
  const vy=(dir.y+(scatter?scatter*random():0))*speed
  const gravity=ammo===8?9.81:load[ammo][4]
  const maxFlight=ammo===8?14:(load[ammo][1]+15)/speed
  return {x:muzzle.x,y:muzzle.y,z:muzzle.z,vx,vy,vz,gravity,life:maxFlight,
    crewDamage:spec.drum?(ammo===2?29:ammo===3?62:91):undefined,
    faction:s.faction,source:s.id,ammo,power:spec.power,gun:v.id,top:true,manual:!!v.manual,siege:v.type==='siege'}
}

export function fireMount(g,s,v,muzzle,dir,emit=noop,pro=false,permit=null){
  if(s.faction&&!operated(s,v,g.t))return
  const spec=patterns[v.type]
  if(spec.drum&&(v.empty||v.ready>g.t||!v.rounds||v.damage>=1||!active(s)))return false
  const shot=mountPath(s,v,muzzle,dir,spec.drum?.005:v.manual?0:v.type==='siege'?.0015:pro?.004:.016)
  if(s.id===g.flag&&(v.manual||shot.siege))joinSalvo(shot,salvo(0))
  if(!discharge(g,shot,emit,Math.sqrt(shot.power),permit))return false
  if(shot.siege)s.speed-=Math.min(1.55,Math.max(0,s.speed)*.3)
  v.fired=g.t
  if(spec.drum){
   v.volley=(v.volley||0)+1
   v.empty=!--v.rounds
   v.ready=g.t+spec.cycle
  }else{v.empty=true;v.ready=0}
  g.gunfireUntil=g.t+12
  return true
}

export function impactFace(s,b,p){
  const speed=Math.hypot(b.vx,b.vz)||1
  const side=Math.abs(b.vx*Math.cos(s.a)-b.vz*Math.sin(s.a))/speed
  const along=(b.vz*Math.cos(s.a)+b.vx*Math.sin(s.a))/speed
  if(p.z>.43*s.length&&along<-.48)return 'stern'
  if(p.z<-.36*s.length&&along>.48)return 'bow'
  return side<.76?'glance':'beam'
}

function fragment(g,b,emit,power){
  emit('cannon',b,{x:0,y:1,z:0},power)
  const count=b.ammo===10?18:10
  const piece={x:b.x,y:b.y+.2,z:b.z,life:.26,gravity:14,faction:b.faction,source:b.source,power:.14,ammo:9}
  joinSalvo(piece,salvoOf(b))
  for(let i=0;i<count;i++){
    const a=i*6.283/count
    pellet(g,piece,31*Math.sin(a),4+random()*8,31*Math.cos(a))
  }
}

function woundGear(g,s,b,p,emit,face){
  const parts=s.parts??={},a=b.ammo
  let shattered=false
  const force=(a===4?.68:a===7?.57:a===5||a===8?.54:a===10?.49:.35)*b.power
  const harm=(key,n)=>{
    const was=parts[key]||0
    parts[key]=clamp(was+n)
    if(was<1&&parts[key]===1)shattered=true
  }
  const y=b.y-s.deck
  const places=mastLocations(s)
  if(a===1||a===6||y>1.65){
    const nearest=places.reduce((u,v)=>Math.abs(p.z-u*s.length)<Math.abs(p.z-v*s.length)?u:v)
    const key=mastPart(s,places.indexOf(nearest))
    harm('rigging',(a===6?.17:.08)*b.power)
    harm(key,(a===1?.37:.16)*b.power)
    if(key==='fore'||places.length===1)harm('nest',.26*b.power)
    return shattered
  }
  if(face==='stern')harm('rudder',force*1.23)
  if(face==='stern'||p.z>s.length*.27&&y>-.62)harm('wheel',force)
  if(y>-.2){
    if(s.moored||!g.launchRaid&&!g.cutOff&&g.link&&(s.id===g.link||s.id===g.flag))harm('ropes',force*(s.role==='galley'?.23:.46))
  }
  if(b.y<2.65&&Math.abs(p.z)<s.length*.13)harm('pumps',force*.14)
  if((a===5||a===3||a===8||a===7)&&Math.abs(p.z-.115*s.length)<2){
    const primed=!(parts.powder>=1)
    harm('powder',force)
    if(primed&&parts.powder>=1){
      s.hp=Math.max(0,s.hp-s.max*.045)
      s.fire=clamp(s.fire+.18)
      fragment(g,b,emit,1.9)
    }
  }
  const gun=y>=-.6?deckGuns(s).find(v=>Math.abs(v.z-p.z)<1.38&&Math.abs(v.x-p.x)<1.7):
    gunsOnSide(s,p.x<0?-1:1).find(v=>Math.abs(v.portY-b.y)<.74&&Math.abs(v.z-p.z)<.94)
  if(gun){
    const state=gun.type?gun:gunState(s,gun.id)
    const intact=state.damage<1
    state.damage=clamp(state.damage+force*(a===7||a===10?2.15:1.48))
    if(intact&&state.damage>=1&&b.source===g.flag)recordImpact(g,b,0,'destroyed',{ball:b,guns:1,label:'Gun destroyed'})
    if(state.damage>=1)emit('spark',b,{x:0,y:1,z:0},.72)
  }
  return shattered
}

function hit(g,b,s,where,emit){
  const hp=s.hp,crew=s.crew,holes=s.holes.filter(h=>!h.patched).length,burning=s.fire>0
  const rotary=!!b.crewDamage, n=b.power, a=b.ammo
  const rigging=a===1||a===6, grape=a===2||a===9, heavy=a===4, shell=a===5||a===10
  const face=impactFace(s,b,where)
  const above=(where.height??b.y)>s.deck+.4
  // A square hit at close range is what makes heavy shot dangerous.
  const incidence=Math.abs(b.vx*Math.cos(s.a)-b.vz*Math.sin(s.a))/(Math.hypot(b.vx,b.vz)||1)
  const square=clamp((incidence-.52)/.4)
  const close=clamp((150-b.travel)/60)
  const low=(where.height??b.y)<=2.7
  const crushing=heavy&&!above?close*square:0
  let damage=load[a][2]*(1+random()*.13)*n
  if(b.siege)damage*=10
  if(!rigging&&!grape){
    damage*=face==='stern'?1.75:face==='bow'?1.25:face==='glance'?.65+.24*incidence:1
    if(a!==7)damage*=1-.27*clamp((b.travel-100)/170)
    damage*=1+crushing*(low?1.55:1.15)
  }
  if(crushing>.66)s.heavyUntil=g.t+1.6
  if(above&&!grape&&!rigging) damage*=.57
  if(a!==7) damage/=1+s.refit[0]*.09
  s.hp=Math.max(0,s.hp-damage)
  const shattered=!rotary&&!grape&&woundGear(g,s,b,where,emit,face)
  if(!grape&&!rigging&&!above){
    const weight=damage*(low?2:1)
    s.trimImpulse=(s.trimImpulse||0)-where.z/s.length*weight
    s.heelImpulse=(s.heelImpulse||0)+where.x/s.beam*weight
    s.trim=s.trimImpulse<0?-1:1
    s.sinkSide=s.heelImpulse<0?-1:1
  }
  if(shell||a===8)fragment(g,b,emit,a===8?1.4:1)
  if(!rotary&&face==='stern'&&!grape&&!rigging&&b.ammo!==5&&b.ammo!==8&&b.ammo!==10){
    b.rake=s.id
    b.life=Math.min(b.life,s.length/Math.hypot(b.vx,b.vz))
    s.crew=Math.max(0,s.crew-(a===7?2:1))
  }
  if(rigging) s.rig=clamp(s.rig-(a===1?.027:.041)*n,.14,1)
  if(a===8||shell) s.fire=clamp(s.fire+.018*n)
  const casualties=grape?(s.id===b.source||g.exposed?.(s)?0:.93):shell||a===8?.36:above?.16:.045
  s.crew=Math.max(0,s.crew-Math.floor(Math.random()+casualties*n))
  const chance=(a===7?.35:heavy?.28+.20*crushing:shell?.23:a===0?.115:.08)+(a!==7&&b.y<=1.93?.095:0)
  let burst,lit=false
  if(!rigging&&!grape&&!above){
    const y=clamp(where.height??b.y,1.68,s.deck-.26)
    const z=impactZ(s,clamp(where.z,-s.length*.468,s.length*.468),y)
    const x=(where.x<0?-1:1)*hullHalf(s,z,y)
    const plank={x,y,z}
    let opening
    if(b.siege){
      opening=breach(s,x,y,z,2.2+.4*square,g.t)
      if(opening)s.heavyUntil=g.t+2.2
    }else if(!rotary&&Math.random()<1-(1-chance)**n){
      const size=(heavy?.79+.26*crushing:a===7?.72:shell?.69:.4)+random()*.09
      opening=breach(s,x,y,z,size,g.t)
    }
    if(!opening){
      const size=heavy?.46+.10*crushing:shell||a===8?.43:a===7?.38:b.crewDamage?.21:.34
      const force=rotary?1/patterns.gatling.drum:heavy?1.6:a===7||shell?1.25:1
      opening=strikePlank(s,plank,size,force,g.t)
    }
    if(a===3&&!opening)lit=igniteTimber(s,plank,plank,ignitionChance(b),breachDeck(s,plank))
    const strike=opening?.cuts?.find(p=>p.burstAt===g.t&&p.z===z&&p.y===y)||opening
    burst=timberImpact(s,b,strike||{x,y,z},strike?.size||0)
    if(opening&&b.siege)emit('spark',burst.p,burst.d,1.5)
  }else{
    const p=deckLocal(s,b)
    const overhead=p.y>s.deck||s.id===b.source
    if(!overhead)p.x=(p.x<0?-1:1)*hullHalf(s,p.z,p.y)
    if(a===3)lit=burnWood(s,p,ignitionChance(b))
    burst=timberImpact(s,b,p,0,overhead?{x:0,y:1,z:0}:null)
  }
  if(!rotary&&!grape&&!rigging){
    // Visual shock in ship space. No extra casualties, aim penalty or save event.
    if(!s.impactCue)Object.defineProperty(s,'impactCue',{value:{},configurable:true})
    Object.assign(s.impactCue,{x:where.x,z:where.z,y:where.height??b.y,t:g.t,scale:burst.d.radius||.36})
  }
  s.lastStriker=b.source;s.struckAt=g.t
  if(!b.faction) s.lastHit=g.t
  if(b.source===g.flag){
    const hull=hp-s.hp,kills=crew-s.crew,breaches=Math.max(0,s.holes.filter(h=>!h.patched).length-holes)
    const critical=!rotary&&face==='stern'||crushing>.66
    const kind=s.faction===b.faction?'friendly':critical?'critical':'hull'
    recordImpact(g,burst.p,hull,kind,{ball:b,hull,structure:0,kills,breaches,fires:+(lit||!burning&&s.fire>0),
      label:kind==='friendly'?undefined:!s.hp?'Hull lost':breaches?'Breach':kind==='critical'?'Critical hull':'Hull'})
  }
  emit('wood',burst.p,burst.d,rotary&&!burst.d.radius?(grape?.15:.29):b.siege?2.4:crushing>.66?1.6:shattered?1.5:heavy||shell?1.23:grape?.38:.83)
}

function deckContact(b,from,nearby){
  let first
  for(const s of nearby){
    if(!active(s)||s.id===b.source&&!b.top)continue
    const bound=s.length*.5+3
    if(Math.abs(b.x-s.x)>bound||Math.abs(b.z-s.z)>bound||
      Math.min(from.y,b.y)>s.deck+5||Math.max(from.y,b.y)<s.deck-5&&s.id!==b.rake)continue
    const contact=sceneryHit(s,from,b)
    if(contact&&(!first||contact.t<first.t))first=contact
  }
  return first
}

function hullContact(s,b,from){
  const radius=.54*s.length
  if(Math.abs(s.x-b.x)>radius||Math.abs(s.z-b.z)>radius||
    !active(s)||s.id===b.rake) return
  if(s.id===b.source){
    // A swivel firing inward can strike its own crew, spars or planks.
    if(!b.top||b.y>s.deck+6)return
    const p=deckLocal(s,b)
    if(Math.abs(p.z)>s.length*.5||Math.abs(p.x)>hullHalf(s,p.z))return
    const height=p.y-s.deck
    if(height>.02&&!deckObstacles(s).some(r=>r.h>height&&Math.abs(p.x-r.x)<r.w/2&&Math.abs(p.z-r.z)<r.d/2))return
    return p
  }
  // Resolve the *first* strike in the heeling hull's coordinates, too.
  // A fast ball may travel two planks into a ship in a single physics step.
  // Once inside, keep tracing to the far wall without re-hitting the near side.
  if(from&&Math.min(from.y,b.y)<s.deck+1.7+s.beam*.32){
    const a=deckLocal(s,from),z=deckLocal(s,b)
    if(Math.max(a.y,z.y)<s.deck){
      const t=shellContact(s,a,z)
      if(Number.isFinite(t)){
        return {x:a.x+(z.x-a.x)*t,z:a.z+(z.z-a.z)*t,height:a.y+(z.y-a.y)*t}
      }
      if(s.holes?.some(h=>!h.patched))return
      if(Math.abs(z.z)>s.length*.5||Math.abs(z.x)>hullHalf(s,z.z,z.y))return
      return {x:z.x,z:z.z,height:z.y}
    }
  }
  const p=local(s,b)
  if(Math.abs(p.z)>s.length*.5) return
  if(b.y>s.deck+1.75){
    // Only anti-rigging loads snag high canvas.
    if((b.ammo!==1&&b.ammo!==6)||b.y>s.deck+s.length*.64||
      Math.abs(p.z)>s.length*.41||Math.abs(p.x)>s.beam*.8) return
  }else if(Math.abs(p.x)>hullHalf(s,p.z,b.y)) return
  // Broken sections open an actual line of fire. The swept test handles
  // planks, crates and barrels before any non-destructible deck fitting.
  else if(b.y>s.deck-3){
    const at=deckLocal(s,b),height=at.y-s.deck
    if(height>.035&&!deckObstacles(s).some(r=>!r.kind&&height<=r.h&&
      Math.abs(at.x-r.x)<r.w*.5&&Math.abs(at.z-r.z)<r.d*.5))return
  }
  return p
}

// Trace the centre of the pattern against current cover only. Never roll
// dispersion, move a ship, spend a round or apply damage during a preview.
export function flightTime(g,b){
  const speed=Math.hypot(b.vx,b.vz)
  const sea=b.gravity>0?(b.vy+Math.sqrt(Math.max(0,b.vy*b.vy+2*b.gravity*(b.y+3.3))))/b.gravity:Infinity
  const end=Math.min(b.life,sea),span=speed*end
  const ships=g.ships.filter(s=>active(s)&&dist(s,b)<span+s.length)
  const ports=g.ports.filter(p=>dist(p,b)<span+p.r*1.5+30)
  const start=new Vector3().copy(b),probe={...b}
  const boats=boatGrid(g)
  const steps=Math.max(1,Math.ceil(span/1.3),Math.ceil(end*10))
  function sample(t){
    probe.x=b.x+b.vx*t;probe.z=b.z+b.vz*t;probe.y=b.y+(b.vy-.5*b.gravity*t)*t
  }
  function solid(){
    return ships.some(s=>hullContact(s,probe,start))||
      ports.some(p=>shoreCover(g,p,probe))
  }
  for(let i=1;i<=steps;i++){
    let a=(i-1)*end/steps,z=i*end/steps
    sample(z)
    probe.travel=z*speed
    const wave=wetAt(g,start,probe,g.t+a,z-a)
    let fraction=deckContact(probe,start,ships)?.t??Infinity
    if(wave<=1){
      // Refine the time on the parabola itself. A straight chord can put
      // a shallow shot in the water slightly before its actual descent.
      let lo=a,hi=z
      for(let j=0;j<18;j++){
        const t=.5*(lo+hi)
        const y=b.y+(b.vy-.5*b.gravity*t)*t
        if(y>surface(g,b.x+b.vx*t,b.z+b.vz*t,g.t+t))lo=t
        else hi=t
      }
      fraction=Math.min(fraction,(hi-a)/(z-a))
    }
    if(g.cuttings?.length)fraction=Math.min(fraction,boatContact(g,start,probe,boats)?.t??Infinity)
    if(g.sightCrew)fraction=Math.min(fraction,g.sightCrew(probe,start))
    for(const p of ports)
      fraction=Math.min(fraction,wallRay(p,start.x-p.x,start.y,start.z-p.z,probe.x-p.x,probe.y,probe.z-p.z))
    if(fraction<=1){z=a+(z-a)*fraction;sample(z)}
    if(solid()){
      for(let j=0;j<6;j++){
        const t=(a+z)*.5;sample(t)
        if(solid())z=t
        else a=t
      }
      return z
    }
    if(fraction<=1)return z
    start.copy(probe)
  }
  return end
}

function impact(g,b,emit,nearby,ports,from,water){
  for(const s of nearby){
    const p=hullContact(s,b,from)
    if(!p)continue
    hit(g,b,s,p,emit)
    return !b.rake
  }
  if(water){
    const speed=Math.hypot(b.vx,b.vz)||1
    emit('water',b,{x:b.vx/speed,y:1,z:b.vz/speed,shot:true,ammo:b.ammo,
      steep:Math.min(1,Math.abs(b.vy)/speed),rotary:!!b.crewDamage},sprayScale(b))
    return true
  }
  for(const p of ports){
    if(Math.abs(b.x-p.x)>p.r+5||Math.abs(b.z-p.z)>p.r+27)continue
    if(p.id===b.coastId||!shoreImpact(g,p,b,emit))continue
    if([5,8,10].includes(b.ammo))fragment(g,b,emit,1.1)
    return true
  }
  return false
}

// The coastline is static between expansions. Reuse its index across
// shots and ticks, including at a second salvo's very first wall contact.
const coastlines=new WeakMap(),empty=[]
const sector=(x,z)=>x+65536*z
function coastalCells(ports){
 let cache=coastlines.get(ports)
 if(cache?.length===ports.length)return cache.cells
 const cells=new Map()
 for(const p of ports){
  for(let x=Math.floor((p.x-p.r-9)/160);x<=Math.floor((p.x+p.r+9)/160);x++)
   for(let z=Math.floor((p.z-p.r-31)/160);z<=Math.floor((p.z+p.r+31)/160);z++){
    const key=sector(x,z)
    if(!cells.has(key))cells.set(key,[])
    cells.get(key).push(p)
   }
 }
 coastlines.set(ports,{length:ports.length,cells})
 return cells
}
const fleetIndices=new WeakMap()
function fleetCells(g,dt){
 let state=fleetIndices.get(g)
 if(!state){state={cells:new Map(),pool:[]};fleetIndices.set(g,state)}
 const {cells,pool}=state
 cells.clear()
 // A volley in one harbor need not index every hull in the world. Bound
 // the entire step, including both ends of every swept shot and a full
 // cell of clearance for a hull overlapping the outermost occupied cell.
 let west=Infinity,east=-Infinity,north=Infinity,south=-Infinity
 for(const b of g.balls){
  const x=b.x+b.vx*dt,z=b.z+b.vz*dt
  west=Math.min(west,b.x,x);east=Math.max(east,b.x,x)
  north=Math.min(north,b.z,z);south=Math.max(south,b.z,z)
 }
 for(const s of g.ships){
  if(!active(s))continue
  const radius=Math.max(.54*s.length,s.length*.5+3)
  if(s.x<west-radius-64||s.x>east+radius+64||s.z<north-radius-64||s.z>south+radius+64)continue
  for(let i=Math.floor((s.x-radius)/64);i<=Math.floor((s.x+radius)/64);i++)
   for(let j=Math.floor((s.z-radius)/64);j<=Math.floor((s.z+radius)/64);j++){
    const id=sector(i,j)
    let bin=cells.get(id)
    if(!bin){
     bin=pool[cells.size]??(pool[cells.size]=[])
     bin.length=0
     cells.set(id,bin)
    }
    bin.push(s)
   }
 }
 return cells
}
export function shots(g,dt,emit=noop){
  for(const s of g.ships)if(s.roll){
    let count=0
    for(const shot of s.roll){
      if(shot.time>g.t){s.roll[count++]=shot;continue}
      const v=gunsOnSide(s,shot.side).find(g=>g.id===shot.id)
      if(v&&supports(s,v,shot.ammo))broadGun(g,s,v,shot.ammo,shot.sight,emit,true,shot.targetFlag,salvoOf(shot),shot.elevation)
    }
    if(count)s.roll.length=count
    else delete s.roll
  }
  if(!g.balls?.length||dt<=0) return
  // Cutters now sweep the whole segment. Only an active siege needs the
  // smaller coastal steps, even when an entire fleet launches lifeboats.
  const steps=Math.ceil(dt*(g.ports.some(p=>p.battle)?110:50)), h=dt/steps
  // Hash large fleets only while shots are in flight. Overlap each
  // hull into adjacent cells so crossing a boundary never drops a hit.
  const coast=coastalCells(g.ports)
  const boats=boatGrid(g)
  const cells=g.ships.length>18&&g.balls.length>7?fleetCells(g,dt):null
  let keep=0
  const from={x:0,y:0,z:0},start=new Vector3(),body=new Vector3()
  for(const b of g.balls){
    // Keep the campaign truce rule for a salvo already ordered against
    // that flag. A friendly ship sailing into a hostile salvo is still hit.
    if(b.targetFlag!=null&&!enemy(g,b,{faction:b.targetFlag}))continue
    start.copy(b)
    let endpoint=b
    const distance=Math.hypot(b.vx,b.vz)*h
    for(let j=0;j<steps;j++){
      b.travel=(b.travel||0)+distance
      from.x=b.x;from.y=b.y;from.z=b.z
      b.x+=b.vx*h
      b.z+=b.vz*h
      b.y+=(b.vy-.5*b.gravity*h)*h
      b.vy-=b.gravity*h
      b.life-=h
      // Stop the sweep at the first wave. A boat or plank lying in front
      // of this point can still intercept the shot in its usual order.
      const when=g.t-dt+j*h
      const wet=wetAt(g,from,b,when,h)
      let water=wet<=1
      if(water){
        b.x=from.x+(b.x-from.x)*wet
        b.z=from.z+(b.z-from.z)*wet
        b.y=surface(g,b.x,b.z,when+wet*h)
      }
      const ports=coast.get(sector(Math.floor(b.x/160),Math.floor(b.z/160)))||empty
      if(ports.length){
        // Stop the body sweep at the first remaining course. The wall itself
        // is resolved in shoreImpact, preserving all normal damage accounting.
        let t=1
        for(const p of ports)if(p.id!==b.coastId){
          t=Math.min(t,wallRay(p,from.x-p.x,from.y,from.z-p.z,b.x-p.x,b.y,b.z-p.z))
        }
        if(t<1){
          water=false
          b.x=from.x+(b.x-from.x)*t
          b.y=from.y+(b.y-from.y)*t
          b.z=from.z+(b.z-from.z)*t
        }
      }
      const nearby=cells?cells.get(sector(Math.floor(b.x/64),Math.floor(b.z/64)))||empty:g.ships
      const cover=deckContact(b,from,nearby)
      const boat=g.cuttings?.length?boatContact(g,from,b,boats):null
      const contact=boat&&boat.t<(cover?.t??Infinity)?boat:cover
      if(contact){
        // Stop at the first fitting, boat or passenger. Deck crews and a
        // captain in a launch can still intercept the round before it.
        b.x=from.x+(b.x-from.x)*contact.t
        b.y=from.y+(b.y-from.y)*contact.t
        b.z=from.z+(b.z-from.z)*contact.t
      }
      const struck=g.hitCrew?.(b,from,body)
      if(struck&&!b.rake&&b.ammo!==7)endpoint=body
      if(contact&&(!struck||b.rake||b.ammo===7)){
        if(contact.boat){
          strikeBoat(g,contact,b,b,emit)
          if([5,8,10].includes(b.ammo))fragment(g,b,emit,1)
          b.life=0;break
        }
        const {s,prop}=contact,hp=s.hp,burning=s.fire>0,prior=s.sceneryDamage?.[prop.id]||0
        hitScenery(g,contact,b,emit)
        s.lastStriker=b.source;s.struckAt=g.t
        if(b.source===g.flag){
          const hull=hp-s.hp,after=s.sceneryDamage?.[prop.id]||0
          const structure=hull?0:(after-prior)*100
          recordImpact(g,b,hull||structure,s.faction===b.faction?'friendly':after>=1?'destroyed':'structure',
            {ball:b,hull,structure,fires:+(!burning&&s.fire>0),label:prop.kind+(after>=1?' broken':' hit')})
        }
        if(b.ammo===5||b.ammo===8||b.ammo===10)fragment(g,b,emit,b.ammo===8?1.4:1)
        b.life=0;break
      }
      if(struck&&[5,8,10].includes(b.ammo))fragment(g,b,emit,1)
      if((struck&&!(b.rake||b.ammo===7))||impact(g,b,emit,nearby,ports,from,water)){ b.life=0;break }
      if(b.life<=0) break
    }
    g.traceShot?.(b,start,endpoint,b.life<=0)
    if(b.life>0) g.balls[keep++]=b
    else if((b.ammo===2||b.ammo===9)&&pool(g).length<1200)pool(g).push(b)
  }
  g.balls.length=keep
}
