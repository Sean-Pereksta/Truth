import {active,dist,enemy,hostile,navigate} from './voyage.js'
import {manoeuvre,bombard} from './captains.js'
import {resetTactics} from './tactics.js'
import {sideMode} from './battle.js'
import {guards,siegeTarget} from './empire.js'
import {ready,complement} from './shore-war.js'
import {dispatchLog} from './notoriety.js'
import {ground} from './islands.js'
import {beachPoint} from './headlands.js'

// These fields live on the actual ship and travel with it through saving,
// split screen and arrival at a distant battle. No second fleet simulation.
function standDown(g,s,note,reason){
 const port=s.patrol
 resetTactics(s)
 s.mission='Follow'
 dispatchLog(g,s.name+' · Returning',reason,note,port)
}
export function nextLeg(g,s,dt){
 const legs=s.passage
 if(!legs?.length)return false
 // Keep the last escort station relative to the tracked hull. Once the
 // captain takes the helm, rejoin the flagship instead of pursuing alone.
 const station=s.station
 if(station?.approach!=null){
  const course=g.course
  if(course?.hunt!==station.approach){
   resetTactics(s);s.mission='Follow'
   return false
  }
  const end=legs.at(-1)
  station.x=end.x=course.x+station.dx;station.z=end.z=course.z+station.dz
 }
 // A defender can take up its watch from any point inside the ring.
 // Never wait in line for a waypoint while raiders fire on the port.
 const watch=s.guardStation,p=watch&&g.ports[watch.port]
 if(p&&dist(s,p)<=watch.radius)legs.length=0
 const turn=Math.max(24,s.length*.51)
 while(legs.length>1&&dist(s,legs[0])<turn)legs.shift()
 if(legs.length===1&&dist(s,legs[0])<20){
  if(station?.approach!=null){s.sail=0;return true}
  legs.shift()
 }
 if(!legs.length){delete s.passage;delete s.fastPassage;return false}
 navigate(g,s,legs[0],dt,8)
 return true
}
function guard(g,s,f,dt,near,note,world){
 const watch=s.guardStation,p=g.ports[watch.port]
 if(!p||hostile(g,p)){
  if(!s.campaignOrder)standDown(g,s,note,'Port no longer friendly')
  else s.sail=0
  return
 }
 // The marked rings are measured from the harbor. A chased target can
 // leave the inner ring, but cannot drag the patrol past the outer ring.
 const inside=dist(s,p)
 let target=world.byId.get(watch.target)
 const threat=v=>v!==s&&v.id!==g.link&&active(v)&&enemy(g,s,v)
 if(target&&(!threat(target)||dist(p,target)>watch.pursuit||inside>watch.pursuit)){
  target=null;watch.returning=true
 }
 if(!target&&watch.target!=null){delete watch.target;watch.returning=true}
 if(watch.returning&&inside<watch.radius)delete watch.returning
 if(!target&&!watch.returning&&g.t>=(watch.scan||0)&&inside<=watch.pursuit){
  watch.scan=g.t+.53+.031*(s.id%7)
  let best=Infinity
  for(const v of g.ships){
   const x=Math.abs(v.x-p.x),z=Math.abs(v.z-p.z)
   if(x>watch.radius||z>watch.radius||!threat(v))continue
   const d=dist(p,v)
   if(d>watch.radius)continue
   const rank=dist(s,v)+.55*d-(v.raid===p.id?240:0)
   if(rank<best){best=rank;target=v}
  }
 }
 if(target){
  watch.target=target.id
  if(dist(s,target)>252)navigate(g,s,target,dt,130)
  else manoeuvre(g,s,f,world.ranks.get(s),target,dt,near,world)
  return
 }
 const r=Math.min(watch.radius-6,Math.max(p.r+61+s.length*.48,Math.min(watch.radius-20,p.r+155)))
 const theta=g.t*.026+s.id*1.83
 if(watch.returning||inside>watch.radius+15){
  const a=Math.atan2(s.x-p.x,s.z-p.z)
  navigate(g,s,{x:p.x+r*Math.sin(a),z:p.z+r*Math.cos(a)},dt,7)
 }else navigate(g,s,{x:p.x+r*Math.sin(theta),z:p.z+r*Math.cos(theta)},dt,12)
}
export function chartHelm(g,s,f,dt,near,note,world){
 if(!s.passage&&!s.guardStation&&!s.assaultPlan)return false
 const p=g.ports[s.patrol],plan=s.assaultPlan
 if(s.campaignOrder&&!g.council?.captains.some(a=>a.id===s.commodore&&a.mission?.token===s.campaignOrder)){
  standDown(g,s,note,'Captain unavailable')
  return true
 }
 if(plan&&(!p||p.owned||!hostile(g,p))){
  if(!s.campaignOrder){
   const hold=p?.owned&&plan.hold
   resetTactics(s)
   s.mission=hold?'Patrol':'Follow'
   if(hold)s.guardStation={port:p.id,radius:320,pursuit:500}
  }else s.sail=0
  return true
 }
 if(s.guardStation&&(!p||hostile(g,p))){
  standDown(g,s,note,'Port no longer friendly')
  return true
 }
 if(nextLeg(g,s,dt))return true
 if(s.guardStation){guard(g,s,f,dt,near,note,world);return true}
 if(!plan)return false
 const defender=guards(g,p).sort((a,b)=>dist(a,s)-dist(b,s))[0]
 if(defender){
  manoeuvre(g,s,f,world.ranks.get(s),defender,dt,near,world)
  return true
 }
 const off=dist(s,plan.stage),afloat=g.cuttings?.some(b=>b.source===s.id&&b.goal===p.id&&!b.returning)
 const atSea=s.landedOn===s.campaignOrder&&s.campaignOrder!=null||s.assaultedPort===p.id||afloat
 if(off>30&&!atSea){
  navigate(g,s,plan.stage,dt,10)
  return true
 }
 if(!atSea){
  if(!ready(s)||complement(s)<=(s.boatsLost||0)){
   plan.blocked='No landing party or boats'
  }else if(plan.flank){
   const beach=beachPoint(p)
   if(ground(p,beach.x,beach.z)==null)plan.blocked='Beach blocked'
  }
  if(plan.blocked){
   if(!s.campaignOrder)standDown(g,s,note,plan.blocked)
   else s.sail=0
   return true
  }
  if(p.fort>0&&s.guns&&!(p.battle?.suppressed>p.battle?.t)&&!plan.covered){
   // Nearby broadsides travel for several frames. An immediate before/after
   // check only catches distant salvos, which resolve in the same tick.
   plan.fortAtArrival??=p.fort
   plan.started??=g.t
   const held=s.kind!==20&&sideMode(s,-1)==='hold'&&sideMode(s,1)==='hold'
   if(p.fort>=plan.fortAtArrival&&!held)bombard(g,s,p,f,dt)
   if(p.fort<plan.fortAtArrival||p.battle?.suppressed>p.battle?.t)plan.covered=true
   else if(held||g.t-plan.started>50){
    plan.blocked=held?'Both batteries holding fire':'Unable to suppress shore guns'
    s.sail=0
    if(!s.campaignOrder)standDown(g,s,note,plan.blocked)
   }
   return true
  }
  siegeTarget(g,s,note)
 }
 // Keep providing covering fire while the landing craft are approaching.
 // Once friendly troops reach the square, keep explosive shot off them.
 if(afloat&&p.fort>0&&s.guns&&!p.battle?.units.some(u=>!u.foe&&u.hp>0)){
  bombard(g,s,p,f,dt)
 }else if(off>38)navigate(g,s,plan.stage,dt,14)
 else s.sail=0
 return true
}
