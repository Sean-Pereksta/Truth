import {clearPosts} from './watch-bill.js'
import {finishHunt} from './legends.js'
import {begin,deploy} from './brawl.js'
import {dist,clamp,bearing,active,flagship,hostile} from './voyage.js'
import {boardingWatch,returnWatch,loseWatch,defendingMarks,restoreMarks} from './crew.js'
import {reserveHands} from './reserve.js'
import {pathTo,landing,swingRoute,swingSample,freePoint,rescueParty} from './traversal.js'
import {decorateSoldier} from './soldiers.js'
import {gradeAt,fighterSkill} from './volunteers.js'
import {dutyCounts} from './duties.js'
import {flyColors} from './colors.js'
import {climbTime} from './defenses.js'

// Each member belongs to a particular ship and berth throughout the action.
// The detachment borrows the actor's position until that sailor returns.
export function muster(flag,opponent,side,defending=false,solo=false){
 const host=defending?flag:opponent
 const f=begin(host,flag,{x:0,y:host.deck,z:0},false,opponent,true)
 f.defending=defending
 // A launch brings only its captain. Never borrow watch slots, reserve
 // hands or even a "Board Enemy" firing line from the distant flagship.
 f.solo=solo&&!defending
 f.members=f.solo?f.units.filter(u=>u.foe):f.units
 if(f.solo)f.allies=0
 f.units=[]
 f.elapsed=0
 f.released=false
 f.railSide=side
 f.nextCall=0
 f.nextLeap=0
 for(const s of f.solo?[opponent]:[flag,opponent]){
  const attackers=s!==host
  const watch=boardingWatch(s)
  const below=reserveHands(s)
  const reserves=below.filter(v=>!v.assault).concat(watch.filter(v=>v.level))
  // The watch on deck fights first. Call the closest relief, not an
  // arbitrary berth five decks down at the other end of the flagship.
  const stair=landing(s,-1)
  const travel=v=>v.level*7+dist(v,stair)
  reserves.sort((a,b)=>travel(a)-travel(b))
  const regulars=watch.filter(v=>!v.level).concat(reserves)
  const assault=below.filter(v=>v.assault)
  Object.defineProperties(s,{
   detached:{value:new Set(),configurable:true},
   detachedGuns:{value:new Set(),configurable:true}
  })
  const own=f.members.filter(u=>u.foe===(s===opponent))
  // Space the launch lanes down the rail. Each lane uses a clear exit
  // and a separate landing on the actual receiving hull.
  const scale=Math.min(flag.length,opponent.length)
  for(const [i,u] of own.entries()){
   const berth=(u.assault?assault:regulars).shift()
   if(!berth)throw Error('Missing boarding station')
   s.detached.add(berth.id)
   if(berth.gun)s.detachedGuns.add(berth.gun.id)
   Object.assign(u,{station:berth,origin:s,host:s,x:berth.x,y:berth.y,z:berth.z,
    a:berth.a,level:berth.level,entering:true,delay:i*.075,action:'idle'})
   if(attackers){
    const z=scale*(.24-.49*(i+.5)/own.length)
    u.lane=swingRoute(s,host,defending?-side:side,z)
   }
  }
  if(s===flag&&!defending){
   // Preserve specialist roles before a casualty reindexes the roster.
   // No station is detached until the captain actually calls that wave.
   f.reserveAssault=assault.map(v=>relief(s,v,false))
   f.reserveCrew=regulars
  }
  if(s===host){
   // Snapshot combat roles before casualties can reindex the roster.
   // Only the relief actually called to the stairs leaves its station.
   const sailors=s.role==='citadel'?Math.ceil(s.crew*.12):defending?Math.floor(s.crew/3):0
   f.guardReserve=assault.concat(regulars.slice(0,sailors)).map(v=>relief(s,v,!defending))
   f.guardFront=own.length
   f.nextGuard=0
  }
 }
 for(const owner of f.solo?[opponent]:[opponent,flag]){
  const foe=owner===opponent
  if(owner!==host&&owner.soldierOrder!=='board')continue
  const marks=defendingMarks(owner)
  Object.defineProperty(owner,'detachedMarks',{value:true,configurable:true})
  for(const v of marks){
   const u={station:v,...v,host:owner,origin:owner,foe,specialist:true,entering:true,delay:0,
    variant:v.index%4,color:owner.color,side:v.index%2?1:-1,hp:68,max:68,move:0,turn:0,brace:0,
    action:'musket',marksman:true,musket:true,ready:.4,pitch:0,reload:0,recoil:0,aimTime:0,
    phase:0,stun:0,next:.4,pistol:Infinity}
   u.y=owner.deck
   if(owner!==host)u.lane=swingRoute(owner,host,side,v.z)
   decorateSoldier(u,owner,'musketeers',v.berth??marks.indexOf(v))
   // Rotate the fortress watches instead of animating every rifleman at once.
   if(owner===host&&host.role==='citadel'&&v.berth>=28){
    f.guardReserve.push(u)
    continue
   }
   f.members.push(u)
   if(foe)f.foes++;else f.allies++
  }
  f.starting=f.foes
 }
 return f
}

function guardRelief(f){
 if(!f.guardReserve?.length||f.result||!f.released||f.elapsed<f.nextGuard||
    !f.defending&&!f.landed&&!f.sent)return
 const s=f.host
 const citadel=s.role==='citadel',all=s.defense==='all'
 const extra=citadel?10:all?14:s.defense==='repel'?10:s.defense==='fortify'?6:0
 let room=f.guardFront+extra,crew=0,total=0
 for(const u of f.members){
  if(!u.hp||u.origin!==s)continue
  total++
  if(!u.specialist)room--
  if(!u.assault&&!u.specialist)crew++
 }
 room=Math.min(6,room,74-total)
 if(room<=0&&total>0){f.nextGuard=f.elapsed+.25;return}
 const wave=Math.min(f.guardReserve.length,Math.max(1,room))
 for(let i=0;i<wave;i++){
  const u=f.guardReserve.shift()
  if(!u.specialist&&!u.assault){
   if(crew>=s.crew)continue
   crew++
  }
  detach(f,u,i*.14)
 }
 f.nextGuard=f.elapsed+(all||citadel?1.4:s.defense==='repel'?1.9:2.6)
}

export function releaseParty(f){f.released=true}

// Send commits the same sailors as Board. The captain remains a target on
// the home deck, and only a living raider can establish a foothold.
export function sendParty(f,h){
 if(!f||f.released||f.defending||h?.host!==f.flag||!f.members.some(u=>!u.foe&&u.hp&&u.lane))return false
 h.foe=false
 f.hero=h;f.sent=true
 releaseParty(f)
 return true
}
export function landedOnEnemy(f,h){
 if(h.host!==f.opponent||f.defending||f.landed)return
 f.hero=h;f.landed=true;f.bracedUntil=f.t+3
}

function relief(s,station,foe){
 const i=station.index,marksman=!station.assault&&i%3===1
 const grade=station.assault?gradeAt(s,'assault',i):1
 const hp=station.assault?fighterSkill(grade).hp:foe?78:65+Math.min(12,s.xp||0)
 return decorateSoldier({...station,station,origin:s,host:s,foe,entering:true,
  variant:i,color:s.color,side:i%2?1:-1,hp,max:hp,move:0,turn:0,brace:0,
  action:'idle',marksman,musket:marksman,ready:.4,pitch:0,reload:0,recoil:0,aimTime:0,
  phase:0,stun:0,next:.4,pistol:Infinity,grade},s,station.assault?'assault':'crew',i)
}
function detach(f,u,delay,lane,legs){
 const {origin:s,station}=u
 Object.assign(u,{delay:f.elapsed+delay,lane,legs})
 s.detached.add(station.id)
 if(station.gun)s.detachedGuns.add(station.gun.id)
 f.members.push(u)
 if(u.foe){f.foes++;f.starting++}else f.allies++
}

// This count excludes repair teams, the sailing watch and hands already
// crossing. Larger decks have room for a deeper final rank of raiders.
export function raidersReady(f){
 if(!f?.released||f.result||f.solo||f.cutOff||f.defending||!f.reserveCrew||
    !active(f.flag)||!active(f.host)||f.flag.parts?.ropes>=1)return 0
 const s=f.flag
 let committed=0
 for(const u of f.members)if(u.hp&&u.origin===s&&!u.specialist)committed++
 const capacity=44+Math.floor(f.host.length*.18)
 const spare=Math.min(f.reserveCrew.length,Math.max(0,dutyCounts(s).free-4))
 return Math.max(0,Math.min(10,capacity-committed,f.reserveAssault.length+spare))
}
export function callRaiders(f){
 const count=raidersReady(f)
 if(!count||f.elapsed<f.nextCall)return 0
 const s=f.flag,span=Math.min(s.length,f.host.length)
 let sent=0
 for(let i=0;i<count;i++){
  const lane=swingRoute(s,f.host,f.railSide,span*(.24-.49*(i+.5)/count))
  if(!lane)break
  const u=f.reserveAssault.shift()||relief(s,f.reserveCrew.shift(),false)
  detach(f,u,i*.16,lane)
  sent++
 }
 if(sent)f.nextCall=f.elapsed+4
 return sent
}

// Each additional ship lends a small staggered wave from its own watch.
// Sailors cross intermediate decks on foot, using one rope at a time.
export function reinforce(f,s,chain,foe){
 if(f.solo||f.cutOff||!chain.length||!f.released||f.result||s.detached||!active(s))return false
 const berths=[...reserveHands(s),...boardingWatch(s)]
 const spare=Math.max(0,dutyCounts(s).free-4)
 const detachment=berths.slice(0,Math.min(12,Math.ceil(Math.sqrt(s.crew)*1.4),spare+(s.assault||0)))
 if(!detachment.length)return false
 Object.defineProperties(s,{detached:{value:new Set(),configurable:true},detachedGuns:{value:new Set(),configurable:true}})
 for(const [i,station] of detachment.entries()){
  detach(f,relief(s,station,foe),.27*i,chain[0],chain.slice(1))
 }
 return true
}
export function recallReinforcements(f,origin){
 // A severed rope cuts off the wave before take-off. Defenders who have
 // already reached the prize must still be fought there.
 f.members=f.members.filter(u=>{
  if(u.origin!==origin||!u.entering||u.transit)return true
  if(!u.hp)loseWatch(origin,u.station)
  else{
   if(u.foe){f.foes--;f.starting--}else f.allies--
   returnWatch(origin,{...u.station,below:true})
  }
  origin.detached?.delete(u.station.id)
  if(u.station.gun)origin.detachedGuns?.delete(u.station.gun.id)
  return false
 })
 if(!origin.detached?.size){delete origin.detached;delete origin.detachedGuns;delete origin.nextClimb}
}

// The encounter outlives the tow. Return only the fighters who never
// reached the contested hull, including anyone still waiting on a ladder.
// Keep wounded sailors, gun-deck patrols, and the original casualty records.
export function severBoarding(g,f){
 if(!f?.released||f.result||f.solo||f.cutOff||g.link!==f.opponent.id||
    f.hero?.host!==f.host||!f.hero.hp||!active(f.host))return false
 if(f.defending){
  if(!f.members.some(u=>u.foe&&u.hp&&u.host===f.host))return false
 }else if(!f.landed)return false
 for(const s of new Set(f.members.filter(u=>u.host!==f.host).map(u=>u.origin))){
  recallReinforcements(f,s)
 }
 // Keep g.link as the prize's identity until the fight is resolved.
 g.cutOff=f.opponent.id
 f.cutOff=true
 f.hero.route=null
 f.surrendered=false
 f.zones=[]
 f.foes=f.members.filter(u=>u.foe&&u.hp>0).length
 f.allies=f.members.filter(u=>!u.foe&&u.hp>0).length
 return true
}

// The captain in begin() is a placeholder until the real swing finishes.
// Launching the assault party alone must never establish a foothold.
export function landCaptain(f,h){
 const sw=h?.swing
 if(!f?.released||f.defending||f.landed||f.result||h?.host!==f.flag||
    !sw||sw.target!==f.opponent||sw.p!==1||!active(f.opponent))return false
 const b=f.opponent
 Object.assign(h,{host:b,x:sw.to.x,y:b.deck,z:sw.to.z,swing:null,action:'idle',phase:0,foe:false})
 landedOnEnemy(f,h)
 return true
}

function reach(u,p,dt){
 if(!u.route){
  const s=u.host
  const from=freePoint(s,u.level,u.x,u.z)
  u.route=from&&pathTo(s,u.level,from,p)
  if(!u.route){
   // An order change can catch someone inside a blocked gun alcove.
   // Rejoin at this deck's landing instead of retrying forever below.
   const exit=landing(s,u.level?-1:1)
   Object.assign(u,exit)
   u.route=pathTo(s,u.level,exit,p)||[p]
  }
 }
 const v=u.route[0],d=dist(u,v),k=Math.min(1,dt*(u.assault?5.7:4.8)/(d||.001))
 u.a=bearing(u,v);u.x+=(v.x-u.x)*k;u.z+=(v.z-u.z)*k
 u.move=1
 if(k===1){
  u.route.shift()
  if(!u.route.length){u.route=null;u.move=0;return true}
 }
 return false
}

function arrive(f,u){
 u.entering=false;u.move=0;u.action=u.marksman?'musket':'idle'
 f.units.push(u)
}

function formRanks(f,u,dt){
 if(!u.post){
  // An order change may catch the watch mid-stair or inside a fitting.
  // Ground everyone on the connected deck and clear the stair mouth
  // as they emerge, even while waiting for the captain to cross.
  const s=u.host,exit=landing(s,1),p=freePoint(s,0,u.x,u.z)
  Object.assign(u,p&&pathTo(s,0,p,exit)?p:exit)
  u.y=s.deck
  const taken=f.members.filter(v=>v!==u&&v.hp&&!v.level&&!v.lane)
   .map(v=>v.entering&&v.post||v)
  u.post=deploy(f,u.x,u.z,[exit,...taken])
  u.inPlace=dist(u,u.post)<.01
 }
 if(!u.inPlace)u.inPlace=reach(u,u.post,dt)
 if(f.released&&u.inPlace)arrive(f,u)
}

// A ship is one battlefield. Keep a small rearguard near the chartroom
// and follow the captain below without emptying the entire main deck.
function dispatchWatch(f){
 if(!f.landed&&!f.defending||f.hero.host!==f.host||f.hero.swimming)return
 const target=f.hero.level||0
 if(f.recheck>f.elapsed)return
 f.recheck=f.elapsed+.46
 let escorts=0,hunters=0
 for(const u of f.units){
  if(!u.hp||u.swimming||u.host!==f.host)continue
  const orders=u.origin?.soldierOrder
  let goal=0
  if(u.foe){
   const guard=u.officer&&!f.defending&&f.host.rows>1&&f.elapsed<34&&f.foes>2
   if(target&&hunters++<3)goal=target
   else if(guard)goal=1
  }else if(target&&(orders==='follow'||!orders||orders==='free')&&escorts++<(orders==='follow'?4:1))goal=target
  if(u.entering||u.attack||u.stun>0||u.level===goal||orders==='stay')continue
  const dir=Math.sign(goal-u.level),exit=landing(f.host,dir)
  const path=pathTo(f.host,u.level,u,exit)
  if(!path)continue
  Object.assign(u,{entering:true,transit:dir,route:path,path:null,aimAt:null,target:null,step:0,action:'idle'})
 }
}
function moveWatch(f,u,dt){
 const s=u.host,dir=u.transit
 if(!u.step){
  if(!reach(u,landing(s,dir),dt)||f.elapsed<(s.nextClimb||0))return
  Object.defineProperty(s,'nextClimb',{value:f.elapsed+.36,configurable:true})
 }
 u.step=clamp(u.step+dt*1.23)
 u.z=s.length*.22+dir*(2*u.step-1)*1.43
 u.y=s.deck-2.65*(u.level+dir*clamp((u.step-.14)/.72))
 u.a=dir>0?Math.PI:0;u.move=1
 if(u.step===1){
  u.level+=dir;u.step=0;u.transit=0;u.entering=false;u.move=0;u.thinkAt=0
 }
}
// Boarding from the captain's deck and attacking by launch share the
// same fight. A boat already paid for these fighters at embarkation.
// Their temporary origin prevents losses charging the flagship twice.
function joinRaiders(f){
 const raid=f.host.raiding
 if(!raid||f.defending||!f.released||f.result)return
 let room=32
 for(const u of f.members)if(u.raidRecord&&u.hp>0)room--
 for(const v of raid.units){
  if(!room)break
  if(v.hp<=0||v.entry||v.joined)continue
  const u={...v,host:f.host,raidRecord:v,origin:{crew:1,assault:+v.assault},
   foe:false,level:0,turn:0,brace:0,stun:0,action:'idle',move:0,phase:0,
   next:f.t+.2,pistol:v.officer?f.t+1.2:Infinity,ready:0,reload:0,aimTime:0,recoil:0}
  Object.defineProperty(v,'joined',{value:true,configurable:true})
  f.members.push(u);f.units.push(u);f.allies++
  room--
 }
}
export function advanceParty(f,dt){
 joinRaiders(f)
 f.elapsed+=dt
 guardRelief(f)
 rescueParty(f,dt)
 dispatchWatch(f)
 for(const u of f.members){
  if(!u.hp||!u.entering||f.elapsed<u.delay)continue
  if(u.transit){moveWatch(f,u,dt);continue}
  const s=u.host
  if(u.level){
   const haste=(s.role==='galley'?1.35:1)*(s===f.host&&['fortify','repel','all'].includes(s.defense)?1.25:1)
   if(!u.step){
    if(!reach(u,landing(s,-1),dt)||f.elapsed<(s.nextClimb||0))continue
    // Keep a small interval between sailors on the same flight of steps.
    Object.defineProperty(s,'nextClimb',{value:f.elapsed+.195/haste,configurable:true})
    u.step=.001
   }
   u.step=clamp(u.step+dt*1.32*haste)
   u.z=s.length*.22+(1-2*u.step)*1.43
   u.y=s.deck-2.65*(u.level-clamp((u.step-.14)/.72))
   u.a=0;u.move=1
   if(u.step>=1){u.level--;u.step=0;u.move=0}
   continue
  }
  if(!u.lane){
   formRanks(f,u,dt)
   continue
  }
  const {from,target}=u.lane
  if(!u.readyToJump){
   if(!reach(u,from,dt))continue
   u.readyToJump=true;u.a=-Math.sign(from.x)*Math.PI/2
  }
  if(!f.released)continue
  if(!u.flight){
   if(f.elapsed<f.nextLeap)continue
   // Separate landing spots even if several gunners use the same rope.
   // Include those still airborne to avoid assigning the same plank twice.
   const occupied=[]
   for(const v of f.members){
    if(v===u||!v.hp||v.swimming)continue
    if(v.flight>0&&v.flight<1&&v.lane?.target===target)occupied.push(v.lane.to)
    else if(v.host===target&&!v.level)occupied.push(v)
   }
   const p=u.lane.to
   // The rope can carry someone over a low fitting if the first ranks have
   // already occupied the rail. Keep defenders' walking paths separate.
   const to=deploy({host:target,hero:f.hero},p.x,p.z,occupied)
   if(to)u.lane={...u.lane,to}
   f.nextLeap=f.elapsed+.068
   u.flight=0;u.action='jump'
  }
  const {to}=u.lane
  const opposing=target===f.host&&u.foe===f.defending
  const delay=opposing?climbTime(target):1
  u.phase=u.flight=clamp(u.flight+dt/((1.14+Math.abs(s.deck-target.deck)*.06)*delay))
  Object.assign(u,swingSample(s,target,from,to,u.flight))
  if(u.flight===1){
   Object.assign(u,{host:target,x:to.x,y:target.deck,z:to.z,phase:0})
   if(opposing&&target.defenses?.spikes)u.stun=.6
   if(u.legs?.length){
    u.lane=u.legs.shift();u.flight=0;u.readyToJump=false;u.action='idle';continue
   }
   arrive(f,u)
  }
 }
}

export function readyCount(f){
 const line=f.members.filter(u=>u.lane&&u.hp)
 return line.filter(u=>u.readyToJump).length+' / '+line.length
}

export function standDown(f){
 if(!f?.members)return
 f.landed=false;f.released=false
 const origins=new Set([f.opponent,...f.members.map(u=>u.origin).filter(Boolean)])
 if(!f.solo)origins.add(f.flag)
 for(const s of origins)if(s.detachedMarks)restoreMarks(s,f.members.filter(u=>u.origin===s))
 for(const u of f.members){
  if(u.raidRecord){
   Object.assign(u.raidRecord,{hp:u.hp,x:u.x,z:u.z,y:u.y})
   delete u.raidRecord.joined
   continue
  }
  const origin=u.origin||(u.foe?f.opponent:f.flag)
  if(!u.hp)loseWatch(origin,u.station)
  else returnWatch(origin,{...u.station,x:u.x,y:u.y,z:u.z,a:u.a,level:u.level,
   below:u.host!==origin||!!u.flight||!!u.step})
 }
 for(const s of origins){
  delete s.detached;delete s.detachedGuns;delete s.nextClimb
 }
}

export const crewLeft=s=>Math.max(0,s.crew)+(s.assault||0)+(s.musketeers||0)

// Defeating the armed party brings the remaining watch to surrender. If
// nobody survives, draw a prize crew from the flagship's actual roster.
export function awardPrize(g,f){
 const remote=f?.sent&&!f.cutOff&&f.hero.host===f.flag&&f.hero.hp>0&&!f.hero.swimming&&
  f.units.some(u=>!u.foe&&u.hp>0&&u.host===f.host&&!u.swimming)
 if(!f?.landed&&!remote||!f.released||f.defending||f.result!=='win')return false
 const {flag,opponent:b}=f
 if(b.role==='citadel'&&f.guardReserve?.length)return false
 if(f.solo&&(g.launchRaid!==b.id||!f.hero.hp||f.hero.swimming))return false
 if(f.cutOff&&(g.cutOff!==b.id||!f.hero.hp||f.hero.swimming))return false
 const rescue=(f.solo||f.cutOff)&&flag.sinking
 if(g.link!==b.id||!g.ships.includes(b)||flagship(g)!==flag||f.host!==b||!remote&&f.hero.host!==b||
    f.hero.swing||!rescue&&!active(flag)||!active(b)||!b.faction||!hostile(g,b))return false
 if(f.members.some(u=>u.foe&&u.hp>0)&&
    !(!f.cutOff&&f.surrendered&&f.resolve===0&&f.zones.filter(z=>z.progress===1).length>=2))return false
 commissionPrize(g,b,flag)
 // A captain may sail an empty prize away from a lost flagship.
 if(rescue){
  b.crew=Math.max(1,b.crew)
  b.sail=b.speed=0
  g.flag=b.id;g.decks=0;g.course=null;g.fast=false;g.target=null
  delete g.swimmerUntil
 }else if(!f.solo){
  const transfer=Math.min(Math.max(0,4-b.crew),Math.max(0,flag.crew-4))
  b.crew+=transfer;flag.crew-=transfer
 }
 flagship(g).xp++
 return true
}
export function commissionPrize(g,b,flag,raiders){
 clearPosts(b,g.t)
 flyColors(g,b,b.color,raiders)
 delete b.guard;delete b.raid;delete b.withdraw;delete b.conflict
 if(b.kind===19)g.bossDead=true
 finishHunt(g,b,true)
 if(b.assignments?.automatic)delete b.assignments
 if(g.captains)b.owner=g.seat
 b.faction=0;b.color=flag.color;b.mission='Follow';b.order='Repair'
 delete b.training;delete b.squads;delete b.task;delete b.orderTarget
 if(b.consignment){
  g.gold+=b.consignment.value
  g.note?.('Cargo seized · +'+b.consignment.value+' g')
  delete b.consignment;delete b.merchant
 }
 delete b.convoyGuard
 b.prize=true;b.survivors=b.crew
 b.assault=0;b.musketeers=0;b.watchSide=0;b.musketOrder='Deck'
 // The captured hull keeps its breaches, fire, damaged guns and steering.
 // Repair orders above put the surviving hands to work immediately.
 g.prizes++;g.gold+=240
 if(g.target===b.id)g.target=null
}
