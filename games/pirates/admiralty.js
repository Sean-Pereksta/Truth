import {battleEnded,pauseBattle,checkPausedBattle} from './battle-reports.js'
import {chartHelm,nextLeg} from './sea-orders.js'
import {relieveWatch,clearPosts} from './watch-bill.js'
import {watchGrapples} from './grapple-watch.js'
import {watchCaptain} from './local.js'
import {safePassage} from './empire.js'
import {gunsOnSide,gunManned} from './stations.js'
import {assignLoot,destination} from './salvage.js'
import {counterFire} from './coastal-fire.js'
import {alarm} from './fort.js'
import {relief,updateLandings,evacuate} from './shore-war.js'
import {finishHunt} from './legends.js'
import {guards,siegeTarget,territoryIncome,salvage,wreck} from './empire.js'
import {bestRange} from './volunteers.js'
import {tickYards} from './harbor.js'
import {tickDiplomacy,raidPlan} from './diplomacy.js'
import {active,dist,hostile,flagship,fleet,local,navigate,move,clamp,damageControl,demand,specialty,canDock,resolvePier,pier,spawn,stationFleet} from './voyage.js'
import {collideShips,driftShip,towGrapple,avoidTraffic} from './collisions.js'
import {linkedPair,towFleet} from './flotilla.js'
import {ranks} from './tactics.js'
import {tickConflicts,remoteShip} from './conflicts.js'
import {manoeuvre,quarry,autoBroadsides,presentGuns,bombard} from './captains.js'
import {updateOperations} from './operations.js'
import {ready} from './shore-war.js'
import {relieveGunners} from './stations.js'
import {shots} from './battle.js'
import {tradeAim} from './command.js'
import {recordLoss,infamy} from './notoriety.js'
import {tickCampaign} from './campaign.js'
import {commerce,steerMerchant,escortPost} from './shipping.js'
import {standing} from './development.js'
export const objective=g=>[
 'Set sail and travel 100 m',
 'Sink or capture a hostile ship',
 'Dock at another island',
 'Take a prize by boarding',
 'Defeat the Dread Admiral at Tempest Reach',
 'Crown secured  ·  Free voyage'
][g.chapter]
function economy(g,note){
 let coins=0
 for(let p of g.ports){
  if(p.owned){
   coins+=territoryIncome(g,p)
   if(p.policy==='Defence')p.fort=Math.min(100,p.fort+15)
   if(p.policy==='Industry')g.wood+=6
  }
  const needs=demand(p)
  p.stock=p.stock.map((v,i)=>clamp(v+(specialty(p)===i?8:needs.includes(i)?-5:Math.round((40-v)*.13)),0,90))
 }
 if(coins){g.gold+=coins;note('Island revenue  +'+coins+' gold')}
 // Hostile flags periodically dispatch a squadron against a conquered island.
 if(Math.floor(g.t/60)%4===3){
  const plan=raidPlan(g)
  if(!plan)return
  const {flag,port:p,count}=plan
  for(let i=0;i<count;i++){
   const angle=(i-(count-1)/2)*.26
   let raider=spawn(g,6+2*i,p.x+470*Math.sin(angle),p.z+470*Math.cos(angle),flag)
   raider.raid=p.id;raider.patrol=p.id;raider.wave=Math.floor(g.t/60)
  }
  note(count+' raiders approaching '+p.name+'  ·  Dispatch a patrol')
 }
}
// Small sea sectors keep distant fleets out of each captain's scan.
const sectorIndex=new WeakMap()
const seaCell=s=>Math.floor(s.x/500)+Math.floor(s.z/500)*1048576
export function sectors(ships,sea){
 // Preserve encounter order and reuse the contact lists until a vessel
 // crosses a sector boundary, launches, sinks or changes its position in
 // the roster. The lists hold live objects, never stale hull coordinates.
 let index=sea&&sectorIndex.get(sea)
 if(index&&ships.length===index.members.length){
  let i=0
  while(i<ships.length&&ships[i]===index.members[i]&&seaCell(ships[i])===index.cells[i])i++
  if(i===ships.length)return index.neighbors
 }
 const bins=new Map(),key=(x,z)=>x+z*1048576
 for(const s of ships){
  const k=seaCell(s)
  if(!bins.has(k))bins.set(k,[])
  bins.get(k).push(s)
 }
 const nearby=new Map()
 const neighbors=s=>{
  let x=Math.floor(s.x/500),z=Math.floor(s.z/500),k=key(x,z)
  if(!nearby.has(k)){
   let list=[]
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    let v=bins.get(key(x+i,z+j));if(v)list.push(...v)
   }
   nearby.set(k,list)
  }
  return nearby.get(k)
 }
 if(sea)sectorIndex.set(sea,{members:ships.slice(),cells:ships.map(seaCell),neighbors})
 return neighbors
}
function captain(g,s,f,dt,neighbors,note,world){
 const ally=!s.faction
 if(s.consignment){steerMerchant(g,s,dt,world,g.note||note);return}
 if(s.convoyGuard){
  const {target,station}=escortPost(g,s,world,neighbors)
  if(!s.crew||!station){s.sail=0;return}
  if(target&&dist(s,station)<285)manoeuvre(g,s,f,null,target,dt,neighbors,world)
  else navigate(g,s,station,dt,12)
  return
 }
 if(s.crew<=0){s.sail=0;return}
 if(s.faction&&s.withdraw){
  s.order='Repair'
  navigate(g,s,s.withdraw,dt,12)
  return
 }
 if(s.safeConduct>g.t){
  const destination=g.ports[s.departure]
  if(destination)navigate(g,s,destination,dt,destination.r+90)
  else s.sail=1
  return
 }
 if(ally&&chartHelm(g,s,f,dt,neighbors,note,world))return
 if(ally&&s.siegeCall&&s.flankPort!=null&&s.deckOrder==='Hold'){
  if(!(g.ports[s.flankPort]?.alarm?.until>g.t)){s.sail=0;return}
  s.deckOrder=s.previousDeckOrder||'Defend';delete s.previousDeckOrder
 }
 const help=ally&&(s.campaignOrder||s.task||s.landing)?null:relief(g,s,world.alerts)
 if(help){
  const {p,attacker}=help
  if(!attacker||dist(s,attacker)>295)navigate(g,s,attacker||pier(p),dt,attacker?110:22)
  else manoeuvre(g,s,f,world.ranks.get(s),attacker,dt,neighbors,world)
  return
 }
 if(s.landing&&dist(s,g.ports[s.landing.port])>g.ports[s.landing.port].r+355){
  navigate(g,s,pier(g.ports[s.landing.port]),dt,70);return
 }
 const chest=destination(g,s)
 if(chest){navigate(g,s,chest,dt,2);return}
 if(s.id===2&&g.t<35&&!g.engaged){s.sail=0;return}
 const b=ally&&s.mission==='Siege'?siegeTarget(g,s,note):quarry(g,s,f,neighbors,world)
 if(manoeuvre(g,s,f,world.ranks.get(s),b,dt,neighbors,world))return
 if(s.raid!=null&&hostile(g,s)&&g.ports[s.raid].owned){
  let p=g.ports[s.raid]
  navigate(g,s,p,dt,p.r+72)
  if(dist(p,s)<p.r+125&&g.t-(s.bombarded||0)>7&&g.dock!==p.id&&
     gunsOnSide(s,local(s,p).x<0?-1:1).some(v=>gunManned(s,v))){
   s.bombarded=g.t;alarm(g,p,s.id,s.faction)
   infamy(g,s,1,'shellings')
   p.fort=Math.max(0,p.fort-(standing(p,1)?4.5:7)/(1+(p.guardBonus||0)/65))
   // Fort batteries must still be able to repel a raid on a defended port.
   s.hp-=s.max*((p.policy==='Defence'?.125:.027)+p.level*.004+(standing(p,1)?.035:0))
   const from={x:s.x,y:s.deck,z:s.z},to={x:p.x,y:4,z:p.z+.28*p.r}
   const range=Math.hypot(to.x-s.x,to.z-s.z)||1
   g.emit('cannon',from,{x:(to.x-s.x)/range,y:(to.y-s.deck)/range,z:(to.z-s.z)/range},1)
   g.traceShot?.({ammo:0,visualSpeed:88},from,to,true)
   if(!p.fort){
    if(!p.occupation||p.occupation.faction!==s.faction)p.occupation={faction:s.faction,since:g.t}
    if(g.t-p.occupation.since<10)return
    delete p.occupation;delete p.alarm;delete p.veterans;delete p.guardBonus
    infamy(g,s,6,'ports')
    p.owned=false;p.faction=s.faction;p.color=s.color;p.fort=28
    for(let b of g.ships)if(b.raid===p.id&&b.faction===p.faction&&active(b)){b.guard=p.id;delete b.raid}
    if(!guards(g,p).length)stationFleet(g,p)
    note(p.name+' fell to raiders')
   }
  }
 }else if(ally&&s.mission==='Siege')navigate(g,s,pier(g.ports[s.patrol]),dt,32)
 else if(ally&&s.mission==='Trade')navigate(g,s,tradeAim(g,s),dt,16)
 else{
  let p=g.ports[s.patrol],a=g.t*.031+s.id*1.83
  let b={x:p.x+(p.r+111)*Math.cos(a),z:p.z+(p.r+111)*Math.sin(a)}
  navigate(g,s,b,dt,16)
 }
}
// Apply extra navigation/keel steps to the travelling hull only. Weapon
// timers, other players, storms and the world clock stay at normal speed.
export function checkTravel(g,note){
 if(g.pausedBattle)checkPausedBattle(g)
 const course=g.course
 const travelling=g.fast||course?.departing
 if(!travelling&&!course?.dispatch)return
 const f=flagship(g)
 const resuming=course?.resuming&&!g.fast
 if(course&&(g.invasion||!resuming&&(f.underFireUntil>g.t||f.struckAt>g.t-8))){
  pauseBattle(g,course)
  g.fast=false;g.course=null
  note(g.pausedBattle?'Under attack · Battle course paused':'Under attack · Take the helm')
  return
 }
 if(!travelling)return
 // A battle can be selected inside the starting patrol perimeter. Keep
 // that one request until the first stretch of clear sea. Later danger
 // ends fast sailing normally, so the approach stays at combat speed.
 if(!g.fast&&course.departing&&course.nextCheck>g.t)return
 if(safePassage(g)){
  if(course?.departing){
   delete course.departing;delete course.nextCheck;delete course.resuming
   if(!g.fast){g.fast=true;note('Clear water · Sailing ×5')}
  }
  return
 }
 if(course?.departing)course.nextCheck=g.t+.35
 if(g.fast&&course)note(course.departing?'Normal speed · ×5 once clear':'Travel interrupted · Normal speed')
 g.fast=false
}
function siegeHelm(g,f,world,near,dt,note,course){
 const op=g.operations?.find(o=>o.id===course.operation),p=op&&g.ports[op.port]
 if(!p||!hostile(g,p)){g.course=null;f.sail=0;return}
 while(course.via?.length&&dist(f,course.via[0])<Math.max(24,f.length*.51))course.via.shift()
 if(course.via?.length||dist(f,p)>p.r+148){
  navigate(g,f,course.via?.[0]||course,dt,10)
  return
 }
 f.sail=0
 if(op.kind==='Blockade')return
 if(op.kind==='Invade'){
  const foe=guards(g,p).sort((a,b)=>dist(a,f)-dist(b,f))[0]
  if(foe){
   presentGuns(g,f,f,foe,local(f,foe).x<0?-1:1,near,dt,true)
   return
  }
 }
 if(op.kind!=='Land'&&p.fort>0&&!course.landed){
  course.initialFort??=p.fort
  if(op.kind==='Bombard'||p.fort>=course.initialFort){
   bombard(g,f,p,f,dt);return
  }
 }
 if(op.kind==='Bombard'||course.landed)return
 if(!ready(f)){course.landed=true;note('No troops available on the flagship');return}
 course.landed=true
 if(op.kind==='Land')f.flankPort=p.id
 f.landing={port:p.id,left:ready(f),stealth:op.kind==='Land',operation:op.id}
 note(p.name+' · Launching landing boats')
}
function helmStep(g,f,world,near,dt,note){
 checkTravel(g,note)
 if(f.sideOrders&&f.siegeHold==null)autoBroadsides(g,f,near)
 for(let i=0;i<(g.fast?5:1);i++){
  if(g.dock!=null)f.sail=f.speed=f.spin=f.slip=0
  else if(g.course?.lineSide){
   const b=world.byId.get(g.course.hunt)
   if(!b||!active(b)||!hostile(g,b)){g.course=null;f.sail=0;note('Target lost · Take the helm')}
   else{
    g.course.x=b.x;g.course.z=b.z
    presentGuns(g,f,f,b,g.course.lineSide,near,dt)
   }
  }else if(g.course?.operation)siegeHelm(g,f,world,near,dt,note,g.course)
  else if(g.course){
   const course=g.course,hunt=world.byId.get(course.hunt),event=world.events.get(course.conflict)
   if(course.hunt!=null&&(!hunt||!active(hunt)||!hostile(g,hunt))){
    g.course=null;g.fast=false;f.sail=0
    note('Target lost · Take the helm')
    continue
   }
   if(battleEnded(g,course,event)){
    g.course=null;g.fast=false;f.sail=0
    note(course.name+' has ended · Take the helm')
    continue
   }
   const target=hunt||event
   if(target){course.x=target.x;course.z=target.z}
   // A large formation can stretch hundreds of metres from its marker.
   // Hand over at the near line even if it is neutral. At a siege or
   // major engagement stop just inside the 350 m launch range so the
   // captain can pick a flank before running into concentrated fire.
   const contact=course.dispatch&&event&&dist(f,event)<850&&near.some(b=>
    b.conflict===event.id&&b.faction&&active(b)&&dist(f,b)<(event.port!=null||event.ships.length>=24?335:215))
   const initial=f.a
   while(course.via?.length&&dist(f,course.via[0])<Math.max(24,f.length*.51))course.via.shift()
   navigate(g,f,course.via?.[0]||course,dt,hunt&&!course.via?.length?185:course.chest!=null?1:10)
   avoidTraffic(g,f,near,dt,initial,g.fast?5:1)
   if(contact||course.chest==null&&(course.portId!=null?canDock(f,g.ports[course.portId]):dist(f,course)<(hunt?210:event?190:course.relief!=null?65:21))){
    note('Arrived at '+course.name)
    g.course=null;g.fast=false;f.sail=0
   }
  }
  if(g.dock==null)driftShip(f,dt)
  move(g,f,dt,note)
  g.distance=(g.distance||0)+Math.abs(f.speed)*dt
  checkTravel(g,note)
 }
}
// Only repeat the navigation step. No extra salvos, campaign ticks,
// damage control, target selection or simulated time for the rest of the sea.
function fastSteps(g,s,near){
 if(!s.fastPassage)return 1
 if(!s.passage?.length||!s.crew||s.underFireUntil>g.t||s.struckAt>g.t-8||s.fire||
    s.holes.some(h=>!h.patched)||s.groundLock>0){
  delete s.fastPassage
  return 1
 }
 if(near.some(b=>active(b)&&hostile(g,b)&&dist(s,b)<355)||
    g.ports.some(p=>hostile(g,p)&&p.fort>0&&dist(s,p)<p.r+200))return 1
 return 5
}
// Keep a compact, transient contact row for each hull. Campaign objects
// acquire many different shapes over time. Read their bounds once here,
// and always refresh both ends of a collision before examining the next
// pair. A stationary pair cannot acquire a new overlap on the second pass.
const contactRows=new WeakMap()
function updateBounds(row,pass){
 const s=row.ship
 row.x=s.x;row.z=s.z;row.last=pass
}
export function resolveTraffic(g,neighbors,pairs,dt){
 for(const s of g.ships){
  let row=contactRows.get(s)
  if(!row){row={ship:s,x:0,z:0,length:0,id:0,last:-1};contactRows.set(s,row)}
  row.id=s.id;row.length=s.length;updateBounds(row,-1)
 }
 for(let pass=0;pass<3;pass++){
  let touched=false
  for(const a of g.ships){
   if(!active(a))continue
   const A=contactRows.get(a),near=neighbors(a)
   // Refresh each row above. Preserve encounter order so a ship pushed
   // sideways can still strike the next ship.
   const rows=near.contacts??=near.map(s=>contactRows.get(s))
   for(let i=0;i<rows.length;i++){
    const B=rows[i]
    if(B.id<=A.id||pass&&A.last<pass-1&&B.last<pass-1)continue
    const limit=(A.length+B.length)*.76
    if(Math.abs(A.x-B.x)>limit||Math.abs(A.z-B.z)>limit)continue
    const b=B.ship
    if(!active(b)||linkedPair(a,b)||pairs.length&&pairs.some(({link,f})=>a===f&&b===link||a===link&&b===f))continue
    if(collideShips(g,a,b,pass?0:dt)){
     touched=true
     resolvePier(g,a);resolvePier(g,b)
     updateBounds(A,pass);updateBounds(B,pass)
    }
   }
  }
  for(const {g,link,f} of pairs){
   if(touched)towGrapple(g,f,link,0)
   for(const [a,b] of [[f,link],[link,f]]){
    const shift=resolvePier(g,a)
    if(shift){b.x+=shift.x;b.z+=shift.z;touched=true}
   }
   if(touched){updateBounds(contactRows.get(f),pass);updateBounds(contactRows.get(link),pass)}
  }
  if(!touched)break
 }
}
// A distant helm can hold its last rudder between decisions. Only the
// lookout, destination and avoidance decisions are staggered. Movement,
// keel checks, hull contact, projectiles and damage still run every tick.
// Weak state keeps a saved game independent of the render frame rate.
const helmOrders=new WeakMap()
function aiStep(g,s,f,dt,near,note,world,steps){
 // In a crowded formation, the middle ranks can hold a rudder for
 // two frames. Keep both players, their targets and close action live.
 const npc=s.faction&&s.kind<19&&s.id!==g.target&&!g.captains?.some(p=>p.target===s.id)
 const distant=npc&&remoteShip(g,s,f)
 const stagger=distant||npc&&s.conflict&&near.length>=24&&remoteShip(g,s,f,120)
 let order=stagger&&helmOrders.get(s)
 if(order&&order.until>g.t&&order.crew===s.crew&&order.hp===s.hp&&
    order.withdraw===s.withdraw&&order.distant===distant&&!s.groundLock&&!s.spin&&
    !(g.t-s.struckAt<.6)){
  s.turnRate=order.rudder
  s.a+=order.rudder*dt
  s.backing=order.backing
  return
 }
 const initial=s.a
 captain(g,s,f,dt,near,note,world)
 if(!s.moored)avoidTraffic(g,s,near,dt,initial,s.fastPassage?steps:1)
 if(!stagger||s.raid!=null||s.consignment||s.convoyGuard||s.bountyHunter||
    s.safeConduct>g.t||s.detached||s.groundLock||s.recoil>0||s.moored||s.backing||
    g.t-s.struckAt<.6||g.t-s.lastHit<2)return
 if(!order){order={};helmOrders.set(s,order)}
 order.distant=distant
 const interval=!distant?s.avoidUntil>g.t?.034:.065:s.avoidUntil>g.t?.074:s.conflict||near.length>9?.126:.32
 const phase=s.id*.618
 order.until=(Math.floor(g.t/interval+phase)+1-phase)*interval
 order.crew=s.crew;order.hp=s.hp;order.withdraw=s.withdraw
 order.rudder=s.turnRate||0;order.backing=s.backing
}
export function simulate(g,dt,note,sound,launch){
 const players=g.captains||[g],f=flagship(g)
 if(players.some(v=>flagship(v).sail||v.course||v.link))g.engaged=true
 if(f.sail>0||g.link||g.course||g.target||g.dock!=null||g.t>=35||f.lastPort>=0||f.lastStarboard>=0)g.engaged=true
 g.t+=dt;g.day=(.39+g.t/1020)%1;g.wind=.5+g.t*.002
 g.weather=clamp(.15+.71*Math.sin(g.t*.024)**4+.13*Math.sin(g.t*.073),.04,.99)
 tickYards(g,dt,note)
 commerce(g,note)
 for(const player of players)tickDiplomacy(player,dt,player.note||note)
 for(const player of players)updateOperations(player,dt,player.note||note)
 tickCampaign(g,note)
 tickConflicts(g,note)
 if(Math.floor(g.t/60)>Math.floor((g.t-dt)/60))economy(g,note)
 assignLoot(g,launch)
 const neighbors=sectors(g.ships,g)
 for(const player of players)watchGrapples(player,neighbors(flagship(player)),player.note||note)
 const formation=players.length===1?ranks(g,f,g.ships):new Map(players.flatMap(v=>[...ranks(v,flagship(v),fleet(v))]))
 const world={alerts:g.ports.filter(p=>p.alarm?.until>g.t),byId:new Map(),ranks:formation,events:new Map((g.conflicts||[]).map(e=>[e.id,e])),leaders:new Map()}
 for(const s of g.ships){
  world.byId.set(s.id,s)
  if(s.conflict&&s.personality==='Admiral'&&active(s))world.leaders.set(s.conflict+'-'+s.faction,s)
 }
 // A solo raid or a severed grapple keeps the encounter ID for victory,
 // without a tow or a rescue that would remove the captain mid-fight.
 const helms=players.map(g=>{
  const away=g.launchAfloat||g.launchRaid!=null||g.cutOff!=null
  return {g,away,f:flagship(g),link:away?null:world.byId.get(g.link)}
 })
 const pairs=helms.filter(v=>v.link)
 for(const {g,f,link} of helms){
 if(f.musketeers){
  const range=bestRange(f)
  let contact=link,reach=range+39
  if(!link)for(const b of neighbors(f)){
   if(!active(b)||!hostile(g,b))continue
   const d=dist(f,b)
   if(d<reach){contact=b;reach=d}
   if(b.id===g.target&&d<range+14){contact=b;break}
  }
  if(contact)f.watchSide=link?g.side:local(f,contact).x<0?-1:1
 }
 }
 for(let s of g.ships){
  if(s.sinking){s.sinking+=dt*clamp(56/s.length,.56,1.35);continue}
  const driver=players.length===1?0:watchCaptain(players,s).seat
  const {g,f,link}=helms[driver]
  relieveGunners(s,g.t)
  if(s.watchLost)relieveWatch(s,g.t)
  if(link&&(s===link||s===f)){s.watchSide=s===link?-g.side:g.side;continue}
  if(s.moored)continue
  if(s.id===g.launchRaid||s.id===g.cutOff||g.cutOff!=null&&s===f){
   // The fighting crews cannot set a new course. The hulls can drift,
   // collide and take damage independently while the decks are contested.
   s.sail=0
  }else if(s!==f){
   const near=neighbors(s),steps=fastSteps(g,s,near)
   aiStep(g,s,f,dt,near,note,world,steps)
   if(s.moored)continue
   if(steps>1&&s.fastPassage){
    driftShip(s,dt);move(g,s,dt,g.note||note)
    for(let i=1;i<steps&&s.fastPassage&&!s.groundLock;i++){
     const heading=s.a
     if(!nextLeg(g,s,dt))break
     avoidTraffic(g,s,near,dt,heading,steps)
     driftShip(s,dt);move(g,s,dt,g.note||note)
    }
    continue
   }
  }
  else{
   helmStep(g,f,world,neighbors(f),dt,g.note||note)
   continue
  }
  driftShip(s,dt)
  move(g,s,dt,g.note||note)
 }
 for(const {g,away,f,link} of helms){
  if(away)g.invasion=null
  if(link)towGrapple(g,f,link,dt)
  towFleet(g,dt,g.note||note)
 }
 resolveTraffic(g,neighbors,pairs,dt)
 shots(g,dt,g.emit)
 for(let p of g.ports){
  if(p.occupation&&(p.fort||!g.ships.some(v=>v.raid===p.id&&v.faction===p.occupation.faction&&active(v)&&dist(v,p)<p.r+125)))delete p.occupation
  for(const {g,f} of helms)if(!f.sinking&&p.fort>0&&hostile(g,p)&&dist(p,f)<p.r+140&&(p.alarm?.until>g.t||guards(g,p).length)&&g.t>(p.last||0)+10){
   if(counterFire(g,p,f)){f.underFireUntil=g.t+8;p.last=g.t;g.engagedFort=p.id;g.gunfireUntil=g.t+12}
  }
 }
 for(let s of g.ships){
  if(s.sinking)continue
  const {g,f}=helms[players.length===1?0:watchCaptain(players,s).seat]
  const repairing=s.order==='Repair'||s.assignments?.repair
  const pooled=s!==f&&repairing&&(!s.view?.userData.visibleCrew||!s.workers&&!s.fires?.length)
  // A flagship change leaves the original watch at work on its own ship.
  if(pooled){
   for(const h of s.holes)delete h.workers
   for(const f of s.fires||[])delete f.workers
  }
  const workers=pooled?s.assignments?.repair||3:s.workers||0
  const used=s.flood>=1||s.hp<=0?0:damageControl(s,dt,workers,s.faction?99:g.wood,g)
  if(used&&!s.faction){
   g.wood-=used
   if(s===f){note('Breach sealed  ·  '+g.wood+' timber left');sound.play('repair')}
  }
  if(s.hp<=0||s.flood>=1){
   recordLoss(g,s)
   clearPosts(s,g.t)
   s.sinking=.001;s.speed=0;evacuate(g,s)
   const openings=s.holes.filter(h=>!h.patched)
   if(openings.length)s.trim=clamp(-openings.reduce((n,h)=>n+h.z,0)/(s.length*.2*openings.length),-1,1)
   if(dist(s,f)<450){
    const burning=s.fire>.18||s.fires?.some(f=>f.heat>.35)
    const powder=!s.split&&s.hp<=0&&(burning||s.parts?.powder>=1||s.flood<.63)
    const blast=powder?burning?1.16:1:0
    g.emit('sink',{x:s.x,y:s.deck*.74,z:s.z},
      {x:0,y:1,z:0,blast,burning,split:s.split,beam:s.beam,len:s.length,deck:s.deck,heading:s.a},
      clamp(.96+s.beam*.061,1,2.6))
    sound.play('sink')
    if(blast)sound.play('powder',.92)
   }
   if(s.kind===19)g.bossDead=true
   finishHunt(g,s,s.lastHit!=null&&g.t-s.lastHit<100)
   wreck(g,s,note)
  }
 }
 for(const player of players)checkTravel(player,player.note||note)
 updateLandings(g,dt,note)
 salvage(g,dt,note,sound,launch)
 g.ships=g.ships.filter(s=>!s.delivered&&s.sinking<11||helms.some(v=>v.f===s))
 for(const {g,f,away} of helms)if(!away&&f.sinking>5&&(!g.swimmerUntil||g.t>=g.swimmerUntil)){
  let next=fleet(g)[0]
  if(!next){next=spawn(g,2,g.ports[0].x,g.ports[0].z+g.ports[0].r+62);g.gold=Math.floor(g.gold*.65)}
  g.flag=next.id;g.link=null;g.dock=null;g.decks=0;g.course=null
  note('Flagship lost  ·  Rescued by '+next.name)
 }
 if(g.quickBattle)return
 let ch=g.chapter
 while([g.distance>=100,g.kills+g.prizes>0,g.visit.length>1,g.prizes>0,g.bossDead][g.chapter])g.chapter++
 if(ch!==g.chapter){sound.play('victory');g.gold+=300;note('Chapter complete  +300 gold')}
}
