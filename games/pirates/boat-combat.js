import {Vector3,Matrix4} from '../stonefall/three.module.js'
import {rotaryBoatDamage} from './hull-damage.js'
import {impact} from './impact.js'
import {enemy} from './voyage.js'
import {loseSpecialist,gradeAt} from './volunteers.js'

// Roster order matches the landing and rescue manifests. Once a passenger
// is hit, keep physical seats stable even when a specialist leaves the boat.
export const passengers=t=>(t?.crew||0)+(t?.musketeers||0)+(t?.assault||0)
// A casualty leaves an empty seat. In an undamaged boat the last
// occupied thwart carries the steering oar. Do not silently promote a
// different rower while the same launch is underway.
export function boatDuty(b,i){
 const t=b.team,seat=b.seats?.[i]
 if((seat?.team??roster(t,i))==='musketeers')return 'Marksman'
 const last=b.steeringSeat??passengers(t)-1
 return last>0&&(seat?.slot??i)===last?'Coxswain':'Rower'
}
const roster=(t,i)=>i<t.musketeers?'musketeers':i<(t.musketeers||0)+(t.assault||0)?'assault':'crew'
// Keep the original seats through boarding and unloading. Animating
// the steering sweep is independent of propulsion and steering authority.
export function berthCrew(b){
 const n=passengers(b.team)
 if(n<2)return b
 b.steeringSeat=n-1
 b.seats=Array.from({length:n},(_,slot)=>({slot,team:roster(b.team,slot),hp:70}))
 return b
}
export function seatPose(b,i,time){
 const slot=b.seats?.[i]?.slot??i,side=slot%2?1:-1
 const armed=i<b.team.musketeers,helm=boatDuty(b,i)==='Coxswain'
 const stroke=b.speed?helm?.22*Math.sin(time*2.1+b.id):Math.sin(time*4.8+b.id):0
 const recoil=Math.max(0,Math.min(1,1-(time-(b.seats?.[i]?.hitAt??-1))/.25))
 const rows=Math.ceil((b.capacity||8)/2)
 const z=((slot>>1)-(rows-1)/2)*Math.min(.95,3/Math.max(1,rows-1))
 return {slot,side,x:side*.39,z,armed,helm,stroke,recoil,lean:(armed?0:stroke*.13)+recoil*.19}
}
export function leaveSeat(b,team,last=false){
 if(!b.seats)return
 const i=last?b.seats.findLastIndex(s=>s.team===team):b.seats.findIndex(s=>s.team===team)
 if(i>=0)return b.seats.splice(i,1)[0]
}

// Clip the entire segment in the boat's rolling frame. A Gatling round
// travels farther than a seated sailor is wide in one ballistics substep.
const start=new Vector3(),end=new Vector3(),delta=new Vector3(),inverse=new Matrix4()
function box(x,y,z,w,h,d){
 let lo=0,hi=1
 for(const axis of ['x','y','z']){
  const offset=start[axis]-(axis==='x'?x:axis==='y'?y:z)
  const span=axis==='x'?w:axis==='y'?h:d,v=delta[axis]
  if(!v){if(Math.abs(offset)>span)return Infinity;continue}
  const a=(-span-offset)/v,b=(span-offset)/v
  lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b))
  if(lo>hi)return Infinity
 }
 return lo
}
// A boat can straddle two cells, a fast shot can cross several, and a
// climber can be standing above the far gunwale. Bin extended footprints
// once for a simulation time and a landing manifest. updateLandings gives
// us a fresh manifest after moving the craft. No seats or hits are cached.
const waterGrid=new WeakMap()
const cell=x=>Math.floor(x/24),cellKey=(x,z)=>x+z*1048576,none=[]
export function boatGrid(g){
 const boats=g.cuttings
 if(!boats||boats.length<9)return
 const previous=waterGrid.get(boats)
 if(previous?.time===g.t&&previous?.count===boats.length)return previous
 const bins=new Map(),order=new Map()
 for(let i=0;i<boats.length;i++){
  const b=boats[i],span=b.along?7:3
  order.set(b,i)
  for(let x=cell(b.x-span);x<=cell(b.x+span);x++)for(let z=cell(b.z-span);z<=cell(b.z+span);z++){
   const k=cellKey(x,z)
   let list=bins.get(k)
   if(!list)bins.set(k,list=[])
   list.push(b)
  }
 }
 const grid={bins,order,time:g.t,count:boats.length}
 waterGrid.set(boats,grid)
 return grid
}
export function nearBoats(g,a,b,margin=0,grid=boatGrid(g)){
 if(!grid)return g.cuttings||none
 const x0=cell(Math.min(a.x,b.x)-margin),x1=cell(Math.max(a.x,b.x)+margin)
 const z0=cell(Math.min(a.z,b.z)-margin),z1=cell(Math.max(a.z,b.z)+margin)
 if(x0===x1&&z0===z1)return grid.bins.get(cellKey(x0,z0))||none
 if((x1-x0+1)*(z1-z0+1)>grid.count*.7)return g.cuttings
 let result
 for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
  const list=grid.bins.get(cellKey(x,z))
  if(!list)continue
  if(!result)result=new Set()
  for(const v of list)result.add(v)
 }
 return result?[...result].sort((a,b)=>grid.order.get(a)-grid.order.get(b)):none
}
export function boatContact(g,a,b,grid=null){
 if(!g.cuttings?.length)return
 const left=Math.min(a.x,b.x),right=Math.max(a.x,b.x)
 const near=Math.min(a.z,b.z),far=Math.max(a.z,b.z)
 let first,limit=Infinity
 for(const boat of grid?nearBoats(g,a,b,0,grid):g.cuttings){
  const r=boat.along?7:3
  if(boat.dock||boat.hp<=0||boat.x<left-r||boat.x>right+r||boat.z<near-r||boat.z>far+r)continue
  const model=boat.view,body=model?.parent&&model.userData.launch?.body
  if(body)inverse.copy(body.matrixWorld).invert()
  else inverse.makeRotationY(boat.a||0).setPosition(boat.x,boat.y||0,boat.z).invert()
  start.copy(a).applyMatrix4(inverse);end.copy(b).applyMatrix4(inverse)
  delta.subVectors(end,start)
  // The gunwale covers the legs, leaving shoulders and heads exposed.
  const hull=box(0,.10,0,.81,.43,2.17)
  if(hull<limit){first={boat,t:hull};limit=hull}
  for(let i=0;i<passengers(boat.team);i++){
   const seat=seatPose(boat,i,model?.userData.rowTime??g.t),z=seat.z+seat.lean
   const chest=box(seat.x,.8,z,.29,.27,.23)
   const head=box(seat.x,1.26,z,.17,.20,.17)
   const t=Math.min(chest,head)
   if(t>=limit)continue
   first={boat,t,i,seat,head:head<chest};limit=t
  }
  const ship=boat.along
  if(ship?.raiding){
   if(ship.view?.parent)inverse.copy(ship.view.matrixWorld).invert()
   else inverse.makeRotationY(ship.a).setPosition(ship.x,0,ship.z).invert()
   start.copy(a).applyMatrix4(inverse);end.copy(b).applyMatrix4(inverse)
   delta.subVectors(end,start)
   for(const u of ship.raiding.units){
    if(u.boat!==boat.id||!u.entry||u.hp<=0)continue
    const chest=box(u.x,u.y+.87,u.z,.3,.53,.3)
    const head=box(u.x,u.y+1.59,u.z,.18,.22,.18)
    const t=Math.min(chest,head)
    if(t<limit){first={boat,t,climber:u,head:head<chest};limit=t}
   }
  }
 }
 return first
}

// Short-lived visual state is shared by both cameras and never serialized.
export function boatFalls(g){
 const sea=g.captains?.[0]||g
 if(!sea.boatFalls)Object.defineProperty(sea,'boatFalls',{value:[]})
 return sea.boatFalls
}
// Both the falling model and the splash use the same point on the waves.
export const fallTime=.72
export function fallPoint(v,age,height){
 const out=v.side*v.distance*age
 const x=v.x+Math.cos(v.a)*out,z=v.z-Math.sin(v.a)*out
 const surface=height?.(x,z)??0
 return {x,y:v.y+(surface-v.y)*age*age+1.75*age*(1-age),z}
}
export function strikeBoat(g,hit,shot,p,emit){
 const {boat:b,i,head,seat}=hit
 const small=!!shot.shooter
 const player=small?(shot.shooter.hero?g:null):g.captains?.find(v=>v.flag===shot.source)??(shot.source!=null&&shot.source===g.flag?g:null)
 const hostile=player&&enemy(player,{faction:0,owner:player.seat},b)
 const up={x:0,y:1,z:0}
 if(hit.climber){
  const u=hit.climber
  const loss=Math.min(u.hp,(shot.crewDamage??(small?shot.damage||70:140))*(head?2:1))
  u.hp-=loss
  emit('blood',p,up,u.hp?.85:1.5)
  if(!u.hp){
   const falls=boatFalls(g)
   if(falls.length>=24)falls.shift()
   falls.push({at:g.t,x:p.x,y:p.y,z:p.z,a:b.a,side:u.side,color:b.color,slot:u.variant,distance:2.12})
  }
  if(player)impact(player,p,loss,hostile?'hit':'friendly',{ball:shot,label:hostile?'Climber':'Friendly fire'})
  return
 }
 if(!seat){
  const damage=small?(shot.damage||70)*.016:shot.crewDamage?rotaryBoatDamage(shot):([2,9].includes(shot.ammo)?59:111)*shot.power
  const loss=Math.min(b.hp,damage)
  b.hp-=loss
  emit('wood',p,up,small||shot.crewDamage?.32:.94)
  if(player)impact(player,p,loss,!hostile?'friendly':b.hp?'hull':'destroyed',
   {ball:shot,hull:loss,label:!hostile?'Friendly boat':b.hp?'Lifeboat':'Boat sunk'})
  return
 }
 const team=b.team
 b.steeringSeat??=passengers(team)-1
 b.seats??=Array.from({length:passengers(team)},(_,slot)=>({slot,team:roster(team,slot),hp:70}))
 const person=b.seats[i],role=person.team
 const damage=shot.crewDamage??(small?shot.damage||70:[2,9].includes(shot.ammo)?55:140)
 // A deliberate scoped torso shot is decisive even from the light carbine.
 const loss=Math.min(person.hp,damage*(head?2:shot.scoped?1.2:1))
 person.hp-=loss
 person.hitAt=g.t
 emit('blood',p,up,person.hp?.85:1.5)
 if(!person.hp){
  const index=i-b.seats.findIndex(v=>v.team===role)
  if(role==='crew')team.crew--
  else loseSpecialist(team,role,gradeAt(team,role,index),index)
  b.seats.splice(i,1)
  const falls=boatFalls(g)
  if(falls.length>=24)falls.shift()
  falls.push({at:g.t,x:p.x,y:p.y,z:p.z,a:b.a||0,side:seat.side,color:b.color,slot:seat.slot,variant:(seat.slot*5+b.id)%6,armed:seat.armed,
   distance:shot.scoped?2.15:1.62})
  if(!passengers(team)){b.speed=0;b.abandonedAt=g.t}
 }
 if(player)impact(player,p,loss,!hostile?'friendly':head?'headshot':person.hp?'hit':'kill',
  {ball:shot,kills:hostile&&!person.hp?1:0,label:!hostile?'Friendly fire':head?'Headshot':person.hp?'Boat crew':shot.scoped?'Sniped · Overboard':'Overboard'})
}
