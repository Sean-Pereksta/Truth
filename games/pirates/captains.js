import {admiral} from './prize-fleet.js'
import {gunsOnSide,gunManned} from './stations.js'
import {alarm} from './fort.js'
import {infamy} from './notoriety.js'
import {active,bearing,clamp,dist,enemy,hostile,local,navigate,pier,point,rate,speed,turn,wrap} from './voyage.js'
import {broadside,fire,maxGunRange,batteryReadiness,sideMode,manualBattery} from './battle.js'
import {capital,hookRange} from './grapple-watch.js'
import {sendRaid,raidsOn} from './raid-boats.js'
import {bestRange} from './volunteers.js'
import {grappleFleet} from './flotilla.js'
import {personality,strategicVolley,remoteShip} from './conflicts.js'
import {resetTactics,station,areaTarget} from './tactics.js'
import {coast} from './regions.js'

const standOff={Hunter:114,Brawler:83,Marksman:221,Boarder:96,Destroyer:126,Raider:92,Admiral:171,Defensive:141,Coward:155,Veteran:172}
const estimates=new WeakMap()
const threatened=s=>s.hp<s.max*.22||s.flood>.61||s.fire>.54
const attackOrders=new Set(['Port','Starboard','Attack','Focus','Sails','Capture','Board','Raid','Assault','Screen','Grapple'])
const passive=new Set(['Disengage','Repair','Regroup','Move'])

// The lookout's estimate is an ID and a short-lived bearing, never a copy
// of the target. Scan schedules are offset by ship, including after a load.
export function quarry(g,s,f,near,world){
 if(s.bountyHunter){
  const target=world.byId.get(s.bountyHunter)
  if(target&&active(target)&&enemy(g,s,target)&&!(target===f&&g.dock!=null))return target
  if(!target||!active(target)||!enemy(g,s,target))delete s.bountyHunter
 }
 if(s.faction&&(s.legend>=20||s.role==='citadel'||s.major)){
  // A hunt belongs to the captain who accepted it. Small escorts cannot
  // drag the prize to the other end of the world while the flagship is away.
  s.personality=s.major?admiral(s).captain:s.kind===20?'Marksman':s.kind===21?'Admiral':'Veteran'
  const range=dist(s,f)
  if(g.dock==null&&active(f)&&enemy(g,s,f)&&(range<600||range<780&&g.t-s.lastHit<12)){
   s.focusId=f.id
   return f
  }
  const target=near.find(b=>!b.faction&&b!==f&&active(b)&&enemy(g,s,b)&&dist(s,b)<275&&(!s.lair||dist(s.lair,b)<680))
  s.focusId=target?.id
  return target
 }
 const ally=!s.faction,role=personality(s),task=s.task
 if(ally&&s.mission==='Trade')return
 if(ally&&s.area){
  if(task==='Advance'){
   // Engage along the route, then defend the destination.
   let best=s.area.radius,chosen
   for(const v of (best>490?g.ships:near)){
    if(v.id===g.link||!active(v)||!hostile(g,v))continue
    const d=dist(v,s)
    if(d<best&&dist(v,s.area)<=dist(s,s.area)+40){chosen=v;best=d}
   }
   return chosen
  }
  return areaTarget(g,s,f,world)
 }
 const specific=ally&&attackOrders.has(task)?s.orderTarget:ally&&s.mission==='Attack'?g.target:null
 if(specific){
  const target=world.byId.get(specific)
  // Privateers must wait for the next threat assessment after a kill
  // instead of automatically engaging a reinforcement or boarded hull.
  if(s.mission==='Privateer'&&(!target||target.moored||target.detached||target.id===g.link||
     !active(target)||!hostile(g,target)))return
  if(target&&active(target)&&hostile(g,target))return target
  // On a commissioned hunt the admiral chooses the next surviving member
  // of the squadron at the next campaign update.
  if(task&&s.orderTarget&&!s.campaignOrder)resetTactics(s)
 }
 const estimate=estimates.get(s)
 if(estimate?.until>g.t&&estimate.task===task){
  const last=world.byId.get(estimate.id)
  if(!estimate.id||last&&active(last)&&enemy(g,s,last)&&dist(s,last)<estimate.range+35)return last
 }
 const convoy=world.byId.get(world.events.get(s.conflict)?.merchant)
 const ward=task==='Protect'?world.byId.get(s.orderTarget):task==='Defend'||s.mission==='Defend'?f:
  convoy&&convoy!==s&&s.faction===convoy.faction?convoy:null
 const range=s.conflict||task==='Free'||s.mission==='Attack'?490:
  s.guard!=null?270:s.faction===g.league||role==='Hunter'?335:252
 let target,score=Infinity,leader
 if(s.conflict&&role!=='Admiral')leader=world.leaders.get(s.conflict+'-'+s.faction)
 for(const b of near){
  if(s===b||Math.abs(b.x-s.x)>range||Math.abs(b.z-s.z)>range||!active(b)||!enemy(g,s,b))continue
  if(s.guard!=null&&(b.guard!=null||dist(g.ports[s.guard],b)>470))continue
  if(b.id===g.link&&ally&&task!=='Capture'&&task!=='Board')continue
  const d=dist(s,b)
  if(d>range||ward&&dist(ward,b)>240&&d>95)continue
  let weight=d
  if(ward)weight=.33*d+.67*dist(ward,b)
  if(role==='Hunter'||role==='Admiral')weight*=.55+.53*b.hp/b.max
  if(role==='Hunter'&&!near.some(o=>o!==b&&o.faction===b.faction&&dist(o,b)<115))weight*=.63
  if(role==='Boarder')weight*=.52+.48*b.rig+.14*Math.min(2,b.crew/Math.max(1,s.crew))
  if(role==='Raider'&&(b.kind===8||b.mission==='Trade'||b.merchant))weight*=.31
  if(role==='Defensive'&&s.guard!=null)weight=.4*d+.6*dist(b,g.ports[s.guard])
  if(leader?.focusId===b.id&&s.wing%3!==0)weight*=.49
  if(b.moored&&role!=='Boarder')weight*=1.45
  if(weight<score){score=weight;target=b}
 }
 if(role==='Admiral')s.focusId=target?.id
 const far=dist(f,s)>550
 estimates.set(s,{id:target?.id,range,task,until:g.t+(far?1.25:.28)+s.id%11*(far?.07:.022)})
 return target
}

function clearShot(s,b,near,g){
 const dx=b.x-s.x,dz=b.z-s.z,d2=dx*dx+dz*dz
 if(!d2)return false
 for(const a of near){
  if(a===s||a===b||!active(a)||enemy(g,s,a))continue
  const x=a.x-s.x,z=a.z-s.z,k=(x*dx+z*dz)/d2
  if(k<=0||k>=1)continue
  const side=Math.abs(x*dz-z*dx)/Math.sqrt(d2)
  if(side>a.length*.6+s.length*.3)continue
  const span=Math.abs(dx*Math.cos(a.a)-dz*Math.sin(a.a))/Math.sqrt(d2)
  if(side<a.beam*.5+(a.length-a.beam)*span*.52+s.length*.24)return false
 }
 return true
}

// Player batteries never steer the helm or change the captain's manual range.
const nextScan=new WeakMap()
export function autoBroadsides(g,s,near){
 if(!s.sideOrders||s.kind===20||!active(s)||g.link||g.dock!=null||g.fast||g.launchAfloat||g.launchRaid!=null||g.cutOff!=null)return
 if((nextScan.get(s)??0)>g.t)return
 nextScan.set(s,g.t+.16)
 for(const side of [-1,1]){
  if(manualBattery.get(g)===side||sideMode(s,side)!=='auto'||!batteryReadiness(g,s,side,g.decks).ready)continue
  let target,range=maxGunRange(g.ammo)
  for(const b of near){
   if(b===s||!active(b)||!enemy(g,s,b)||raidsOn(g,b))continue
   const aim=broadside(s,b)
   if(aim.side!==side||!aim.aligned||aim.distance>maxGunRange(g.ammo))continue
   if((b.id!==g.target&&aim.distance>range)||!clearShot(s,b,near,g))continue
   target=b;range=aim.distance
   if(b.id===g.target)break
  }
  if(target)fire(g,s,side,target,g.emit,s.rolling?'rolling':'full',Math.max(50,range))
 }
}

function ammunition(s,b,d,role){
 if(s.task==='Sails')return 1
 if(s.task==='Board'||s.task==='Capture'||s.task==='Grapple'||role==='Boarder')return b.rig>.47||d>115?1:2
 if(capital(s)&&s.kind>=21){
  if(d<126)return 4
  if(d<207&&b.speed>7&&b.rig>.65)return 6
  if(s.kind===22&&b.fire<.09&&b.flood<.12&&d<226)return 3
  return 7
 }
 if(role==='Brawler'&&d<137)return 4
 if(role==='Destroyer')return d<135?4:7
 if(role==='Raider'&&d<97&&b.crew>10)return 2
 if(role==='Marksman')return d<255?7:0
 if(role==='Veteran')return b.speed>7&&b.rig>.5?6:b.flood>.16?7:d<130?4:3
 if(d<100&&s.rows>1)return 4
 return role==='Admiral'&&b.fire<.08?3:0
}
function ballisticLead(s,b,d,role){
 const t=d/(s.aiAmmo===4?72:s.aiAmmo===7?98:s.aiAmmo===3?80:86)
 const factor=role==='Marksman'||role==='Veteran'?.96:role==='Admiral'?.83:.53
 return {a:b.a,length:b.length,beam:b.beam,
  x:b.x+(Math.sin(s.a)*s.speed-Math.sin(b.a)*b.speed)*t*factor,
  z:b.z+(Math.cos(s.a)*s.speed-Math.cos(b.a)*b.speed)*t*factor}
}
function broadsideOrder(g,s,f,b,d,near,role,requested=0){
 if(s!==f)s.aiAmmo=ammunition(s,b,d,role)
 const aim=ballisticLead(s,b,d,role)
 const {side,aligned}=broadside(s,aim)
 s.watchSide=side
 const hold=(requested&&side!==requested)||!s.faction&&(s.task==='Screen'||s.task==='Raid'||s.task==='Assault'||b.id===g.link||raidsOn(g,b))
 if(!hold&&aligned&&sideMode(s,side)!=='hold'&&d<265&&g.t>9&&!(b===f&&g.dock!=null)&&
  g.t-s[side<0?'lastPort':'lastStarboard']>=rate(s)&&clearShot(s,b,near,g)){
  const officer=s.campaignOrder&&g.council?.captains.find(a=>a.id===s.commodore)
  const step=officer?Math.max(2,Math.round((110-officer.gunnery)*.16)):capital(s)&&s.kind>=21?3:role==='Marksman'||role==='Veteran'?5:role==='Admiral'?12:25
  s.gunRange=Math.max(50,step*Math.round(dist(s,aim)/step))
  if(remoteShip(g,s,f)&&remoteShip(g,b,f))strategicVolley(g,s,b,side)
  else fire(g,s,side,b,g.emit)
 }
 return bearing(s,aim)+(requested||side)*Math.PI/2
}

// Keep the chosen rail facing the moving target even when the opposite
// side was initially closer. The flagship retains its own gun controls.
export function presentGuns(g,s,f,b,side,near,dt,cover=false){
 const d=dist(s,b)
 if(s.kind===20){trainKraken(g,s,f,b,dt,near);return}
 if(d>226){navigate(g,s,b,dt,165);return}
 // A coordinated invasion explicitly calls for covering fire. Plain
 // heading orders still leave the flagship's triggers to its captain.
 const auto=cover&&manualBattery.get(g)!==side
 const heading=s===f&&!auto?bearing(s,b)+side*Math.PI/2:broadsideOrder(g,s,f,b,d,near,'Veteran',side)
 s.watchSide=side
 turn(s,heading,dt)
 s.sail=0
}

// The outer reef can extend 54 metres past the beach. A long hull can
// sweep its stern over the reef while pivoting even at low forward speed.
function giveSeaRoom(g,s,dt){
 for(const p of coast(g,s)){
  const radius=p.r+60+.53*s.length
  const gap=dist(s,p)-radius
  if(gap>12+Math.abs(s.speed)*2.1)continue
  const out=bearing(p,s),error=Math.abs(wrap(out-s.a))
  if(error>Math.PI*.65){
   // First back clear of the shoal, then pivot with room for the stern.
   s.sail=0;s.backing=true
   turn(s,out+Math.PI,dt)
  }else{
   turn(s,out,dt);s.sail=clamp(1.36-error)
  }
  return true
 }
 return false
}

// There is no side battery on the Kraken. Train the hull first and leave
// fine aim, ballistic flight, gun damage and reload to its one bow mount.
function trainKraken(g,s,f,b,dt,near,hold=false){
 const fort=b.fort!=null
 const mark=fort?{x:b.x,z:b.z+.28*b.r-1.7}:point(b,0,-b.speed*dist(s,b)/123)
 const d=dist(s,mark),heading=bearing(s,mark)
 s.focusId=fort?-b.id-1:b.id
 s.gunRange=clamp(d,50,290)
 const ordinary=g.autoDeckTime!=null&&g.autoDeckTime>=g.t-1&&dist(f,s)<=425
 if(!ordinary&&s.deckOrder!=='Hold'&&g.t>9&&g.dock==null&&d<=290&&
    Math.abs(wrap(heading-s.a))<.28&&clearShot(s,b,near,g))fire(g,s,0,b,g.emit)
 if(giveSeaRoom(g,s,dt))return
 if(d>184&&!hold){navigate(g,s,mark,dt,144);return}
 const error=wrap(heading-s.a)
 turn(s,s.a+error*clamp(2.6/Math.max(1,Math.abs(error)),1,2.6),dt)
 s.sail=hold?0:clamp((d-144)/64)*clamp(1.22-Math.abs(error))
 if(!hold&&d<114&&Math.abs(error)<.85)s.backing=true
}

function capitalShip(g,s,f,b,near,dt,role){
 const distance=dist(s,b),heading=broadsideOrder(g,s,f,b,distance,near,role)
 // While one side reloads the opposite battery can punish an escort
 // that tries to flank the capital ship. It still needs a clear firing lane.
 const priority=s.watchSide
 if(g.t-s[priority<0?'lastStarboard':'lastPort']>=rate(s)){
  for(const escort of near){
   if(escort===b||escort===s||!active(escort)||!enemy(g,s,escort)||dist(s,escort)>240)continue
   if(Math.sign(local(s,escort).x)===priority)continue
   const oldRange=s.gunRange,oldAmmo=s.aiAmmo
   broadsideOrder(g,s,f,escort,dist(s,escort),near,role)
   s.watchSide=priority;s.gunRange=oldRange;s.aiAmmo=oldAmmo
   break
  }
 }
 if(giveSeaRoom(g,s,dt))return
 const range=s.kind===19?171:s.kind===21?157:198
 if(distance>range+49){
  // Cut across the target's wake and start turning before reaching it.
  navigate(g,s,point(b,0,b.length*.55),dt,range-27)
  return
 }
 const close=distance<95
 const yaw=wrap(heading-s.a)
 turn(s,s.a+clamp(yaw*2.5,-1,1)+(close?priority*.46:0),dt)
 s.sail=close?.77:Math.abs(yaw)>1.18?.48:s.kind===21?.31:.16
}

function retreat(g,s,b,dt){
 const safe=point({...s,a:bearing(s,b)},0,168)
 navigate(g,s,safe,dt)
 // Back water if a pursuer is dead ahead and there is no room to swing.
 if(dist(s,b)<.7*(s.length+b.length)&&Math.abs(wrap(s.a-bearing(s,b)))<.72)s.backing=true
}

export function formUp(g,s,f,rank,dt,near){
 const target=station(g,s,f,rank)
 const d=dist(s,target),center=s.task==='Protect'&&g.ships.find(b=>s.orderTarget===b.id)||f
 if(rank?.shape===4&&s.encircleId&&d<31){
  s.sail=0;return
 }
 if(d>32||s.depth<8){
  // Aim just beyond a moving station. The extra look-ahead lets a ship
  // match its leader's speed instead of braking to a halt at each waypoint.
  const aim=point({...target,a:center.a},0,-Math.max(0,center.speed)*1.5)
  navigate(g,s,passingMark(s,aim,center,near),dt,8)
  return
 }
 const along=local({...target,a:center.a},s)
 const heading=center.a+clamp(along.x/34,-.68,.68)
 turn(s,heading,dt)
 const wind=(.9+.14*Math.cos(s.a-g.wind))*(1-.18*g.weather)
 s.sail=clamp((center.speed+along.z*.3)/Math.max(1,speed(s)*wind))*clamp(1.5-Math.abs(wrap(s.a-heading)))
 if(d>11&&center.speed<1)navigate(g,s,target,dt,6)
}

// A follower which must pass a slower ship to reach its assigned station
// takes an outside lane. Speed matching alone would trap it astern forever.
function passingMark(s,aim,leader,near){
 const destination=local(leader,aim),from=local(leader,s)
 if(from.z-destination.z<28)return aim
 let nearest=Infinity,pass
 for(const b of near){
  if(b===s||b.faction||!active(b)||Math.abs(wrap(leader.a-b.a))>1.08)continue
  const p=local(leader,b),ahead=from.z-p.z
  if(ahead<-.7*b.length||p.z<destination.z+.2*b.length||ahead>nearest)continue
  const clearance=(b.beam+s.beam)*.75+15
  if(Math.abs(from.x-p.x)>clearance*1.3&&ahead>0)continue
  if(ahead>.7*(s.length+b.length)+90)continue
  const nearX=from.x+(destination.x-from.x)*clamp(ahead/(from.z-destination.z))
  if(Math.abs(nearX-p.x)>clearance)continue
  const side=Math.sign(Math.abs(from.x-p.x)>4?from.x-p.x:destination.x-p.x)||((s.id%2)*2-1)
  pass=point(leader,p.x+side*(clearance+14),p.z+Math.min(ahead-35,-.6*b.length))
  nearest=ahead
 }
 return pass||aim
}

export function bombard(g,s,p,f,dt){
 if(s.kind===20){trainKraken(g,s,f,p,dt,[s]);return}
 const gate={x:p.x,z:p.z+p.r*.28-1.7}
 const {aligned,side,distance}=broadside(s,p)
 if(dist(s,p)>p.r+144){navigate(g,s,p,dt,p.r+112);return}
 turn(s,bearing(s,gate)+side*Math.PI*.5,dt)
 s.sail=0
 const staffed=gunsOnSide(s,side).filter(v=>gunManned(s,v)).length
 if(!staffed||!aligned||sideMode(s,side)==='hold'||g.t-s[side<0?'lastPort':'lastStarboard']<rate(s)||!p.fort)return
 alarm(g,p,s.id,s.faction)
 infamy(g,s,1,'shellings')
 s.aiAmmo=8;s.gunRange=distance
 if(dist(f,s)<440)fire(g,s,side,p,g.emit)
 else{
  s[side<0?'lastPort':'lastStarboard']=g.t
  p.fort=Math.max(0,p.fort-.65*staffed)
 }
 // Coastal guns answer the nearest attackers, even in an unattended siege.
 if(p.fort&&g.t>(p.counterBattery||0)+6){
  p.counterBattery=g.t;s.hp-=28+p.level*6
  if(dist(s,f)<440){
   const from={...gate,y:7},to={x:s.x,z:s.z,y:s.deck}
   const range=dist(from,to)||1
   g.emit?.('cannon',from,{x:(to.x-gate.x)/range,y:(s.deck-7)/range,z:(to.z-gate.z)/range},1)
   g.traceShot?.({ammo:0,visualSpeed:88},from,to,true)
   g.emit?.('wood',to,{x:0,y:1,z:0},1)
  }
 }
}

function nextWaypoint(s){
 const next=s.waypoints?.shift()
 if(!next)return false
 s.task=next.task
 s.station={x:next.x,z:next.z}
 if(next.task==='Move')delete s.area
 else s.area={...s.station,radius:next.radius}
 return true
}

export function manoeuvre(g,s,f,rank,b,dt,near,world){
 const ally=!s.faction,task=ally&&s.task,role=s.faction?personality(s):'Veteran'
 const d=b?dist(s,b):Infinity
 if(b&&s.orderTarget===b.id&&(task==='Port'||task==='Starboard')){
  presentGuns(g,s,f,b,task==='Port'?-1:1,near,dt)
  return true
 }
 const event=s.conflict&&world.events.get(s.conflict)
 const port=g.ports[ally?s.patrol:event?.port]
 const invasion=event&&!event.ended&&port&&s.faction&&s.faction!==port.faction&&enemy(g,s,port)
 if(task==='Repair'||s.flood>.28||s.fire>.21||s.fires?.some(f=>f.age>4)||s.holes.some(h=>!h.patched)||threatened(s)||s.parts?.rudder>.45)s.order='Repair'
 else s.order='Battle'
 // A flagship has enough hands to work the bilge, plug leaks and keep
 // its batteries in action. Leave a reserve even after heavy casualties.
 if(!ally&&capital(s)){
  const damaged=s.order==='Repair'||s.flood>.01||s.parts?.wheel>.35||s.parts?.pumps>.35
  if(damaged&&s.crew>=9){
   const team=Math.min(3*s.rows,Math.floor(s.crew/4))
   if(!s.assignments||s.assignments.repair!==team)s.assignments={repair:team,pumps:team,automatic:true}
   s.order='Battle'
  }else if(s.assignments?.automatic)delete s.assignments
 }
 if(!ally&&capital(s)){
  if(!b){
   if(s.kind===19)return false
   if(giveSeaRoom(g,s,dt))return true
   if(s.lair&&dist(s,s.lair)>55)navigate(g,s,s.lair,dt,18)
   else s.sail=0
  }else if(s.kind===20)trainKraken(g,s,f,b,dt,near)
  else capitalShip(g,s,f,b,near,dt,role)
  return true
 }
 if(ally&&s.area&&task==='Cover'&&!b){formUp(g,s,f,rank,dt,near);return true}
 if(ally&&s.area&&task!=='Cover'&&(!b||task==='Guard'&&dist(s,s.station)>s.area.radius*.45)){
  if(dist(s,s.station)>13)navigate(g,s,s.station,dt,7)
  else{
   s.sail=0
   if(task==='Advance'){
    if(!nextWaypoint(s))s.task='Guard'
   }
  }
  return true
 }
 if(task==='Move'||task==='Hold'){
  if(!s.station){delete s.task;return false}
  const delta=dist(s,s.station)
   if(task==='Move'&&delta<=13){if(nextWaypoint(s))return true;s.task='Hold'}
  if(delta>13)navigate(g,s,s.station,dt,7)
  else{
   s.sail=0
   if(b&&s.kind===20)trainKraken(g,s,f,b,dt,near,true)
   else if(b)turn(s,broadsideOrder(g,s,f,b,d,near,role),dt)
  }
  return true
 }
 if(passive.has(task)){
  if(b&&d<205&&task!=='Regroup')retreat(g,s,b,dt)
  else formUp(g,s,f,rank,dt,near)
  if(task==='Regroup'&&dist(s,station(g,s,f,rank))<25)s.task='Follow'
  return true
 }
 if(task==='Bombard'||task==='Blockade'){
  if(!port||!hostile(g,port)){delete s.task;return false}
  if(task==='Bombard'&&port.fort){bombard(g,s,port,f,dt);return true}
  if(!b||d>170){
   const a=(rank?.index||0)*Math.PI*2/(rank?.count||1),r=port.r+121
   navigate(g,s,{x:port.x+Math.sin(a)*r,z:port.z+Math.cos(a)*r},dt,10)
   return true
  }
 }
 if(invasion&&port.fort&&(!b||s.wing%3===0||d>180)){bombard(g,s,port,f,dt);return true}
 if(!b){
  if(event&&s.faction){
   const merchant=world.byId.get(event.merchant)
   const destination=g.ports[event.destination]
   if(!event.ended&&merchant&&active(merchant)&&destination&&s.faction===merchant.faction){
    if(s===merchant){
     navigate(g,s,pier(destination),dt,14)
     if(dist(s,pier(destination))<42){
      destination.stock[0]=Math.min(90,destination.stock[0]+15)
      event.ended=g.t
     }
    }else navigate(g,s,point(merchant,s.wing%2?-66:66,s.wing*29),dt,18)
    return true
   }
   if(event.ended!=null){
    navigate(g,s,{x:event.x+(s.faction===event.flags[0]?1:-1)*1400,z:event.z+(s.wing%5)*120},dt)
   }else{
    const a=s.wing*2.4,r=135+s.wing*3
    navigate(g,s,{x:event.x+r*Math.cos(a),z:event.z+r*Math.sin(a)},dt)
   }
   return true
  }
  if(ally&&!['Patrol','Trade','Siege'].includes(s.mission)){formUp(g,s,f,rank,dt,near);return true}
  return false
 }
 if(ally&&s.orderTarget===b.id&&['Raid','Assault','Grapple','Board','Capture','Screen'].includes(task)){
  // A capture signal dispatches one wave per hull. Reissuing it is the
  // captain's decision, so loitering ships cannot empty their reserves.
  const capture=task==='Capture'
  const boats=task==='Raid'||task==='Assault'||capture&&s.role!=='gunship'&&s.role!=='galley'
  const hook=task==='Grapple'||task==='Board'||capture&&(s.role==='galley'||!s.role&&s.length<34)
  if(boats&&!s.raidDispatched&&d<=235){
   if(sendRaid(g,s,b,task!=='Raid'))s.raidDispatched=true
  }
  if(hook&&!s.raidDispatched){
   const side=b.id===g.link?g.side:s.raidLane||Math.sign(local(b,s).x)||1
   const engaged=g.tethers?.some(t=>t.base===b.id&&t.side===side)
   const here=local(b,s)
   if(!engaged&&d<=hookRange(s)&&(here.x*side>0||b.id!==g.link&&!g.tethers?.some(t=>t.base===b.id))){
    s.order='Board'
    if(grappleFleet(g,s,b))return true
   }
   if(!engaged){
    // Pass around a long bow or stern when assigned the far rail.
    const wide=here.x*side<0
    const z=wide?(Math.sign(here.z)||side)*.74*(b.length+s.length):0
    const x=side*((s.beam+b.beam)*.5+12)
    navigate(g,s,point(b,wide&&Math.abs(here.z)<.68*(b.length+s.length)?here.x:x,z),dt,3)
    if(d<95)s.sail=Math.min(.62,s.sail)
    return true
   }
  }
  // Keep a clear field for the marksmen and leave both rails open.
  const reach=s.musketeers?Math.max(62,bestRange(s)*.8):145
  const radius=Math.max(reach,.52*b.length+s.beam+12)
  s.watchSide=local(s,b).x<0?-1:1
  if(d>radius+14)navigate(g,s,b,dt,radius-15)
  else{
   turn(s,bearing(s,b)+s.watchSide*Math.PI/2,dt)
   s.sail=d<radius*.7?.7:.16
  }
  return true
 }
 if(s.kind===20&&task!=='Capture'&&task!=='Board'){
  trainKraken(g,s,f,b,dt,near);return true
 }
 const incoming=!ally&&b===f&&s.id===g.hookWarning?.id
 if(incoming){
  navigate(g,s,point(f,(Math.sign(local(f,s).x)||1)*(.5*(s.beam+f.beam)+15),0),dt,6)
  if(d<hookRange(s))s.sail=Math.min(s.sail,.21)
  return true
 }
 const board=role==='Boarder'||role==='Raider'&&b.kind===8
 // A wounded quarry tends to break away around 210 m. Turn the guns
 // while still inside their range instead of chasing its stern forever.
 const standBack=task==='Distance'||s.mission==='Privateer'&&(b.merchant||b.hp<b.max*.68)
 const reach=standBack?228:s.role==='gunship'?Math.max(75,bestRange(s)*.78):board?53:standOff[role]
 const courage=role==='Coward'?.68:role==='Brawler'?.09:.2
 if(!ally&&(s.merchant||s.hp<s.max*courage||s.flood>.7)&&s.guard==null&&d<210){
  retreat(g,s,b,dt);return true
 }
 if(ally&&threatened(s)&&d<115&&task!=='Capture'){
  retreat(g,s,b,dt);return true
 }
 if(board&&b!==f&&d<hookRange(s)&&s.crew>=5){
  s.order='Board'
  if((s.crew>b.crew*.68||b.id===g.link)&&grappleFleet(g,s,b))return true
 }
 if(s.kind===20){navigate(g,s,b,dt,37);return true}
 const heading=broadsideOrder(g,s,f,b,d,near,role)
 if(ally&&task!=='Free'&&rank?.shape===4&&s.encircleId===b.id&&!board){
  const aim=station(g,s,f,rank)
  if(dist(s,aim)>29){navigate(g,s,aim,dt,12);return true}
 }
 const anchored=ally&&((!task||task==='Follow'||task==='Defend'||task==='Protect')&&s.mission==='Follow'||s.mission==='Line')
 if(anchored&&!board&&rank&&rank.shape!==4&&rank.shape!==6){
  const delta=dist(s,station(g,s,f,rank))
  if(delta>rank.step*.42||f.speed>3||d>reach+32){formUp(g,s,f,rank,dt,near);return true}
 }
 if(board&&d<120&&d>50){
  navigate(g,s,b,dt,39);s.sail=Math.min(s.sail,.56);return true
 }
 if(d>reach+24){
  // Light wings approach opposite quarters. The admiral and gun line
  // keep pressure on the centre while the third division cuts rigging.
  let aim=b
  if(s.conflict&&s.wing&&s.wing%3){
   aim=point(b,(s.wing%3===1?-1:1)*Math.min(87,d*.26),b.length*.65)
  }else if(role==='Hunter'||role==='Veteran')aim=point(b,0,b.length*.65)
  navigate(g,s,aim,dt,Math.min(reach*.3,35));return true
 }
 // Closing to a broadside on a lone cutter takes priority over staying
 // at fleet standoff range. Otherwise a fast, tight circle can keep the
 // cutter astern of the gun arc even after the next battery is loaded.
 const close=d<.62*(s.length+b.length)||s.mission!=='Privateer'&&d<reach*.64
 turn(s,heading+(close?s.watchSide*.46:0),dt)
 s.sail=close?.74:d>reach+8?.37:role==='Marksman'||role==='Defensive'?.04:.21
 return true
}
