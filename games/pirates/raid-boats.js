import {active,bearing,clamp,classes,dist,flagship,hostile,local,point,shipRank} from './voyage.js'
import {dutyCounts} from './duties.js'
import {launchSeats,safeDrop} from './launch.js'
import {hullHalf} from './ship.js'
import {colorsAt} from './colors.js'
import {commissionPrize} from './boarding.js'
import {passengers,leaveSeat,seatPose,berthCrew,boatContact,strikeBoat} from './boat-combat.js'
import {decorateSoldier,transferSoldier} from './soldiers.js'
import {fighterSkill,gradeAt,loseSpecialist} from './volunteers.js'
import {assaultBoat,climbTime,defensePower} from './defenses.js'
import {freePoint,walkDeck,swingArc,swingRoute,swingSample} from './traversal.js'
import {railLane,ladderFrame} from './boarding-lanes.js'

const byId=(g,id)=>g.ships.find(s=>s.id===id)
const own=(g,s)=>s&&active(s)&&!s.faction&&(!g.captains||s.owner===g.seat)
const enemy=(g,t)=>t&&t.deck&&active(t)&&t.faction&&hostile(g,t)
const captain=(g,owner)=>g.captains?.[owner]||g
const afloat=(g,s)=>launchSeats(s).filter(v=>!g.cuttings?.some(b=>b.source===s.id&&!b.dock&&b.slot===v.index))
export function raidsOn(g,t){
 if(!t)return 0
 const waves=t.raiding?.waves
 let n=t.raiding?.waveCount||0
 if(g.cuttings)for(const b of g.cuttings){
  if(b.raid===t.id&&b.hp>0&&!b.returning&&!b.done&&!waves?.[b.id])n++
 }
 return n
}
// Count the people already dispatched when applying the captain's reserve.
// Pressing the button repeatedly cannot bypass the guard percentage.
function available(g,s){
 if(!own(g,s)||s.detached||s.landing)return 0
 let away=0
 for(const b of g.cuttings||[])if(b.raid!=null&&b.source===s.id)away+=passengers(b.team)
 for(const t of g.ships)if(t.raiding)for(const u of t.raiding.units)if(u.source===s.id&&u.hp>0)away++
 const n=(s.assault||0)+Math.max(0,dutyCounts(s).free-4)
 return Math.max(0,n-Math.ceil((n+away)*clamp(s.keepGuard??.4)))
}
export function raidReady(g,s){
 return s&&!s.moored&&afloat(g,s).some(v=>safeDrop(g,s,v))?Math.min(assaultBoat(s).seats,available(g,s)):0
}
function embark(s,n){
 const team={assault:0,musketeers:0,crew:0,assaultBerths:n}
 while(team.assault<n&&transferSoldier(s,team,'assault')){}
 team.crew=n-team.assault
 s.crew-=team.crew
 return team
}
function freeLane(g,t,side){
 const used=(g.cuttings||[]).filter(b=>b.raid===t.id&&b.flank===side&&!b.returning)
 const max=Math.floor(t.length*.34/5)
 for(let i=0;i<=max;i++)for(const z of [i*5,-i*5])if(!used.some(b=>b.lane===z))return z
 return null
}
export function sendRaid(g,s,t,all=false){
 if(!own(g,s)||!enemy(g,t)||s.moored||dist(s,t)>350||!g.ships.includes(t)||!g.ships.includes(s))return 0
 if(g.captains?.some(c=>c!==g&&c.link===t.id))return 0
 let left=available(g,s),sent=0
 const kit=assaultBoat(s),side=local(s,t).x<0?-1:1
 for(const slot of afloat(g,s).sort((a,b)=>side*(b.side-a.side))){
  if(!left)break
  if(!safeDrop(g,s,slot))continue
  const n=Math.min(kit.seats,left)
  const bit=1<<slot.index
  s.emptyDavits|=bit;s.raidDavits|=bit
  const b={...point(s,slot.x,slot.z),y:slot.y,a:s.a,slot:slot.index,lower:1,speed:0,
   id:g.boatSerial=(g.boatSerial||0)+1,source:s.id,owner:s.owner,raid:t.id,
   team:embark(s,n),capacity:kit.seats,hp:Math.round(80*kit.hp),color:s.color,faction:0,
   pace:kit.speed,fast:s.role==='raider',until:g.t+48,fire:g.t+1.8}
  ;(g.cuttings??=[]).push(berthCrew(b))
  left-=n;sent++
  if(!all)break
 }
 return sent
}
export function recallRaid(g,s){
 if(!own(g,s))return 0
 let count=0
 for(const b of g.cuttings||[])if(b.raid!=null&&b.source===s.id&&!b.returning&&!b.done){
  b.returning=true;count++
 }
 return count
}

// A launch passenger leaves the boat manifest exactly once. The receiving
// hull owns the fighter even if the empty launch sinks or a line is cut.
function cross(g,t,team,source,side,z,duration,from,delay=0,passenger){
 const battle=t.raiding??={owner:source.owner,units:[],guards:[],waves:{},waveCount:0,next:g.t+.5,
  watch:Math.ceil(Math.sqrt(t.crew)*(t.role==='citadel'?2:1.25))}
 if(!battle.waves[source.id]){battle.waves[source.id]=true;battle.waveCount++}
 const assault=team.assault>0,i=assault?team.assault-1:team.crew-1
 const grade=assault?gradeAt(team,'assault',i):1
 const hp=assault?fighterSkill(grade).hp:68
 const u=decorateSoldier({assault,grade,hp,max:hp,variant:(battle.units.length%6)+1,
  x:from.x,z:from.z,y:from.y,side,a:side*Math.PI/2,color:source.color,source:source.source,boat:source.id,
  action:from.swing?'swing':'climb',phase:0,move:0},team,assault?'assault':'crew',i)
 if(passenger)u.hp=Math.max(1,Math.round(u.hp*passenger.hp/70))
 if(assault)loseSpecialist(team,'assault',grade,i)
 else team.crew--
 const rail=side*hullHalf(t,z)
 const to=from.end||from.lane?.deck||freePoint(t,0,rail-side*1.14,z)||{x:rail-side*1.14,z}
 u.entry={from,rail,to,duration,at:g.t+delay}
 battle.units.push(u)
}
export function sendGrapplers(g,s,t,side){
 if(!own(g,s)||!enemy(g,t)||g.link===t.id||dist(s,t)>85)return 0
 const galley=s.role==='galley'
 const count=Math.min(available(g,s),galley?14:8)
 if(!count)return 0
 const team=embark(s,count)
 const wave={id:g.boatSerial=(g.boatSerial||0)+1,source:s.id,owner:s.owner,color:s.color}
 for(let i=0;i<count;i++){
  const z=(i-(count-1)/2)*Math.min(1.8,Math.min(s.length,t.length)*.46/count)
  const path=swingRoute(s,t,-side,z)
  const start=path?.from||{x:-side*(hullHalf(s,z)-.54),z}
  const from=local(t,point(s,start.x,start.z))
  cross(g,t,team,wave,side,z,1.2*climbTime(t),
   {...from,y:s.deck,swing:true,start,end:path?.to},i*(galley?.115:.18))
 }
 return count
}
function release(s,b,lost){
 b.done=true
 if(!s)return
 s.raidDavits&=~(1<<b.slot)
 if(!lost)s.emptyDavits&=~(1<<b.slot)
}
function recover(g,s,b,dt,rowTo){
 const port=own(g,s)?s:g.ships.filter(v=>own(g,v)).sort((a,c)=>dist(a,b)-dist(c,b))[0]
 if(!port){release(s,b,true);return}
 const side=local(port,b).x<0?-1:1
 if(rowTo(g,b,point(port,side*(port.beam*.5+2),0),dt,23*b.pace,port)>3)return
 while(transferSoldier(b.team,port,'assault')){}
 const free=Math.max(0,classes[port.kind].crew-port.crew)
 const crew=b.team.crew+b.team.assault
 port.crew+=Math.min(free,crew)
 if(crew>free)g.reserve=(g.reserve||0)+crew-free
 release(s,b,port!==s)
}
// A rail watch can fire back while the launch is still exposed. Use
// shared boat damage, wounds, overboard animation and splash handling.
function volley(g,t,b){
 if(g.detailedVolley?.(t)||g.t<t.disruptedUntil||!t.musketeers||t.musketOrder==='Hold'||t.soldierOrder==='hold'||g.t<b.fire||dist(b,t)>t.beam/2+94)return
 b.fire=g.t+3.3
 const i=Math.floor(Math.random()*passengers(b.team)),seat=seatPose(b,i,g.t)
 const from={...point(t,b.flank*hullHalf(t,b.lane),b.lane),y:t.deck+1.35}
 const end={...point(b,seat.x,seat.z+seat.lean),y:(b.y||0)+.93}
 const hit=Math.random()<Math.min(.67,.08+t.musketeers*.011)
 if(!hit){end.y=0;end.x+=3}
 const d=Math.max(1,dist(from,end))
 const contact=boatContact(g,from,end)
 if(contact&&contact.boat!==b)return
 if(g.safeCannon&&!g.safeCannon(from,end,t))return
 g.emit?.('shot',from,{x:(end.x-from.x)/d,y:(end.y-from.y)/d,z:(end.z-from.z)/d},.4)
 g.traceShot?.({visualSpeed:220},from,end,true)
 if(contact){
  const at={x:from.x+(end.x-from.x)*contact.t,y:from.y+(end.y-from.y)*contact.t,z:from.z+(end.z-from.z)*contact.t}
  strikeBoat(g,contact,{shooter:t,damage:74},at,g.emit||(()=>{}))
 }else g.emit?.('water',end,{x:0,y:1,z:0},.38)
}
function tickBoat(g,b,dt,rowTo){
 const s=byId(g,b.source),t=byId(g,b.raid)
 if(b.hp<=0||b.abandonedAt!=null){
  g.emit?.('water',b,{x:0,y:1,z:0},1.4)
  release(s,b,true);return
 }
 if(b.lower&&s){
  b.lower=Math.max(0,b.lower-dt*(b.fast?1.33:1))
  const slot=launchSeats(s,true)[b.slot]
  Object.assign(b,point(s,slot.x+slot.side*2.35*(1-b.lower),slot.z),{a:s.a,y:b.lower*slot.y})
  return
 }
 b.lower=0;b.y=0
 if(!enemy(g,t)||g.t>b.until)b.returning=true
 if(b.latched&&!b.returning){
  // A non-serialized link lets projectile sweeps follow the climbing crew
  // against the real ship transform, including roll and pitch.
  if(!b.along)Object.defineProperty(b,'along',{value:t,configurable:true})
  if(!passengers(b.team)&&!t.raiding?.units.some(u=>u.boat===b.id&&u.entry&&u.hp))b.returning=true
 }
 if(b.returning){delete b.along;return recover(g,s,b,dt,rowTo)}
 if(!b.latched){
  const flank=local(t,b).x<0?-1:1
  if(flank!==b.flank||b.lane==null){b.flank=flank;b.lane=freeLane(g,t,flank)}
  if(b.lane==null){b.speed=0;return}
 }
 if(passengers(b.team))volley(g,t,b)
 const dest=point(t,b.flank*(hullHalf(t,b.lane)+1.85),b.lane)
 if(!b.latched){
  if(rowTo(g,b,dest,dt,18*b.pace,t)>2)return
  b.latched=true;b.next=g.t+.45
 }
 Object.assign(b,dest,{a:t.a,speed:0})
 if(g.t<b.next||!passengers(b.team))return
 if(!b.ladders?.length){
  const first=railLane(t,b.flank,b.lane-.65,{limit:1.42})
  const second=railLane(t,b.flank,b.lane+.65,{avoid:first?[first]:[],limit:1.42})
  b.ladders=[first,second].filter(Boolean)
  if(!b.ladders.length){b.returning=true;note('Rail blocked · returning to ship');return}
 }
 const lane=b.ladders[passengers(b.team)%b.ladders.length]
 b.next=g.t+(b.fast?.487:.577)*2/b.ladders.length
 const start=seatPose(b,Math.max(0,passengers(b.team)-1),g.t)
 const seat=leaveSeat(b,b.team.assault?'assault':'crew',true)
 const z=lane.z
 cross(g,t,b.team,b,b.flank,z,(1.28+t.deck*.362)*climbTime(t)*(b.fast?.83:1),
  {x:b.flank*(hullHalf(t,b.lane)+1.85)+start.x,y:.4,z:b.lane+start.z,lane},0,seat)
}

// Actor positions are local to the moving deck. A save stores only the
// crossing, wounds and orders. Renderer-only host links never enter JSON.
function enter(g,t,u){
 const {from,to,at,rail,duration}=u.entry
 const p=clamp((g.t-at)/duration)
 if(!from.swing){
  // Older saves retain just the destination and rail.
  const lane=from.lane??={deck:to,side:u.side,z:to.z,x:rail+.565*u.side}
  const pose=u.ladderPose=ladderFrame(t.deck,lane,g.t-at,duration,from.y)
  u.phase=pose.phase
  u.x=from.x+(pose.x-from.x)*pose.reach
  u.z=from.z+(pose.z-from.z)*pose.reach
  u.y=from.y+(pose.y-from.y)*pose.reach+.32*Math.sin(Math.PI*pose.reach)
 }else{
  u.phase=p
  const base=from.start&&byId(g,u.source)
  if(base&&active(base)){
   // The direction of time is reversed because a wave is stored in
   // the receiving hull's space. Both endpoints follow the live decks.
   Object.assign(u,swingSample(t,base,to,from.start,1-p))
  }else Object.assign(u,swingArc(from,from.y,{...to,y:t.deck},p))
 }
 if(p===1){delete u.entry;delete u.ladderPose;u.arrived=g.t;u.move=1;u.action='idle';u.phase=0}
}
function stationGuards(t,q,n){
 // Use a bounded front rank. Reserves are committed and lost one at a
 // time through the same roster that fills the batteries and musket rail.
 q.guards.length=Math.min(q.guards.length,n)
 while(q.guards.length<n){
  const i=q.guards.length,x=(i%2?1:-1)*t.beam*(.14+.045*(i%3))
  const z=((i>>1)-Math.floor(n/4))*Math.min(4.5,t.length*.07)
  q.guards.push({...freePoint(t,0,x,z)||{x,z},y:t.deck,variant:i%4,color:t.color,
   action:'guard',phase:0,a:0,move:0,hp:1})
 }
}
function engage(t,u,v,dt,time){
 const d=dist(u,v),k=clamp((d-1.2)/(d||1),0,dt*3.8/(d||1))
 u.a=bearing(u,v)
 u.move=d>1.7?1:0
 u.action=u.move?'idle':'slash'
 u.phase=(time*1.22+u.variant*.27)%1
 if(u.move)walkDeck(t,u,(v.x-u.x)*k,(v.z-u.z)*k,0)
}
function casualty(g,t,q){
 const group=t.assault?'assault':t.musketeers?'musketeers':'crew'
 if(group==='crew'){
  if(!q.watch||!t.crew)return
  t.crew--;q.watch--
 }else loseSpecialist(t,group,gradeAt(t,group,t[group]-1),t[group]-1)
 const v=q.guards.pop()
 if(v)blood(g,t,v)
}
function blood(g,t,v){
 g.emit?.('blood',{...point(t,v.x,v.z),y:v.y+1.15},{x:0,y:1,z:0},1)
}
function enlistSurvivors(g,t,q){
 for(const u of q.units){
  if(u.hp<=0)continue
  if(u.assault&&transferSoldier({assault:1,squads:{assault:[u.role?.id||null]},training:{assault:[u.grade]}},t,'assault'))continue
  if(t.crew<classes[t.kind].crew)t.crew++
  else g.reserve=(g.reserve||0)+1
 }
 // A specialist can take the helm of an otherwise empty prize.
 if(!t.crew&&t.assault){loseSpecialist(t,'assault',gradeAt(t,'assault',0),0);t.crew++}
 delete t.raiding
}
function tickDeck(g,t,dt,note){
 const q=t.raiding
 if(!active(t)){delete t.raiding;return}
 if(!t.faction){enlistSurvivors(g,t,q);return}
 if(!hostile(g,t)){
  for(const u of q.units){
   const source=byId(g,u.source)
   if(own(g,source))enlistSurvivors(g,source,{units:[u]})
  }
  delete t.raiding;return
 }
 q.units=q.units.filter(u=>u.hp>0)
 if(!q.units.length){delete t.raiding;return}
 const attackers=[]
 for(const u of q.units){
  if(u.entry)enter(g,t,u)
  if(!u.entry)attackers.push(u)
 }
 // The captain's live sword fight takes over both sides while enrolled.
 if(t.detached||!attackers.length)return
 const defenders=()=>Math.min(q.watch,t.crew)+(t.assault||0)+(t.musketeers||0)
 const count=defenders()
 stationGuards(t,q,Math.min(count,12,attackers.length+2))
 const guard=q.guards
 if(guard.length){
  for(let i=0;i<guard.length;i++)engage(t,guard[i],attackers[i%attackers.length],dt,g.t)
  const front=Math.min(attackers.length,36)
  for(let i=0;i<front;i++)engage(t,attackers[i],guard[i%guard.length],dt,g.t)
 }
 if(g.t<q.next)return
 q.next=g.t+1.55
 // Resolve one shared exchange across all flanks, even for a distant
 // prize. Attackers beyond the first ranks replace casualties in waves.
 const power=defensePower(t)*(t.role==='citadel'?1.19:1)
 const strength=attackers.slice(0,36).reduce((sum,u)=>sum+(u.assault?(u.role?.cut||17)/14+.18*(u.grade-1):.72),0)
 q.pressure=(q.pressure||0)+strength*.23/power
 while(q.pressure>=1&&defenders()>0){q.pressure--;casualty(g,t,q)}
 let damage=Math.min(30,count)*power*11
 for(const u of attackers){
  if(damage<=0)break
  const armor=1-(u.role?.armor||0),hit=Math.min(u.hp,damage*armor)
  u.hp-=hit;damage-=hit/armor
  if(!u.hp)blood(g,t,u)
 }
 q.units=q.units.filter(u=>u.hp>0)
 if(!q.units.length){
  delete t.raiding
  if(!raidsOn(g,t))note('Raiding party lost aboard '+t.name)
  return
 }
 q.waves={};q.waveCount=0
 for(const u of q.units)if(!q.waves[u.boat]){q.waves[u.boat]=true;q.waveCount++}
 if(!defenders()&&q.units.some(u=>!u.entry)){
  if((g.captains||[g]).some(v=>v.link===t.id)){
   if(!q.awaiting)note('Deck cleared · Board or release the grapple to claim '+t.name)
   q.awaiting=true
   return
  }
  const flag=flagship(g)
  if(!flag)return
  const gold=commissionPrize(g,t,flag,q.units)
  enlistSurvivors(g,t,q)
  flag.xp++
  g.reward?.(t.prizeOnly?'legend':shipRank(t)>=12?'elite':'captain','ship:'+t.id)
  note(t.name+' captured · '+q.units.length+' surviving raiders · +'+gold+' gold'+(gold>240?' with cargo':''))
 }
}
export function tickRaids(g,dt,note,rowTo){
 for(const b of g.cuttings||[])if(b.raid!=null&&!b.done)tickBoat(captain(g,b.owner),b,dt,rowTo)
 for(const t of g.ships)if(t.raiding){
  const owner=captain(g,t.raiding.owner)
  tickDeck(owner,t,dt,owner.note||note)
 }
}
export function raidActors(g,focus){
 const actors=[]
 for(const s of g.ships){
  const q=s.raiding
  const parade=colorsAt(s,g.t)
  if(dist(focus,s)>245)continue
  if(!q&&parade){
   for(const u of parade.crew){
    if(u.entry?.at>g.t)continue
    // These sailors have already been counted exactly once by
    // enlistSurvivors. Finish the crossing on the visible model only.
    if(u.entry)enter(g,s,u)
    if(!u.entry){
     u.action='cheer';u.phase=(g.t-parade.start)*.25;u.move=0
    }
    if(!u.host)Object.defineProperty(u,'host',{value:s})
    actors.push(u)
    if(actors.length>=48)return actors
   }
  }
  if(!q)continue
  for(const u of [...(s.detached?[]:q.guards),...q.units]){
   if(!u.hp||u.joined||u.entry?.at>g.t||s.detached&&!u.entry)continue
   if(!u.host)Object.defineProperty(u,'host',{value:s})
   actors.push(u)
   if(actors.length>=48)return actors
  }
 }
 return actors
}

