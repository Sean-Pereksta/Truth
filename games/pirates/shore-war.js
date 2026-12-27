import {beachPoint} from './headlands.js'
import {boatTargets,destination} from './salvage.js'
import {tickRaids} from './raid-boats.js'
import {firearmReload,infantryReload} from './armory.js'
import {active,classes,clamp,dist,enemy,flagship,hostile,local,point,wrap} from './voyage.js'
import {begin,fightTick} from './brawl.js'
import {dutyCounts} from './duties.js'
import {ground,floor,shore} from './islands.js'
import {specialties,transferSoldier} from './soldiers.js'
import {launchSeats} from './launch.js'
import {surrender,deliverChest} from './empire.js'
import {alarm,square} from './fort.js'
import {advanceCollapse} from './collapse.js'
import {deploy,landingSite} from './fronts.js'
import {muster,postRanks} from './drill.js'
import {passengers,leaveSeat,berthCrew,boatFalls,fallPoint,fallTime} from './boat-combat.js'

const absence=()=>({hp:0,hero:true,stun:0,x:0,z:0,move:0})
const noop=()=>{}
const beachSlots=[-1,1,-2,2,-3,3,-4,4,-5,5]
export const complement=s=>s.boats||[1,1,1,2,2,3,3,4,4,3,4,6,5,6,7,8,9,10,10,12,5,14,18][s.kind]||1
const boatTeam=()=>({crew:0,musketeers:0,assault:0,assaultBerths:8,musketBerths:8})
export const count=passengers
export const ready=s=>Math.max(0,dutyCounts(s).free-4)+(s.musketeers||0)+(s.assault||0)
const role=id=>specialties.find(r=>r.id===id)
function transfer(a,b,limit,reserve=0){
 let n=0
 while(n<limit){
  if((!b.musketeers||!a.assault)&&transferSoldier(a,b,'musketeers')){n++;continue}
  if(transferSoldier(a,b,'assault')){n++;continue}
  if(a.crew<=reserve||b.kind!=null&&b.crew>=classes[b.kind].crew)break
  a.crew--;b.crew++;n++
 }
 return n
}
function place(f,m){
 const r=role(m.job),marksman=m.team==='musketeers',hp=m.hp??r?.hp??72
 const u={host:f.host,foe:m.foe,x:m.x,z:m.z,y:ground(f.host,m.x,m.z)??floor(f.host,m.x,m.z),hp,max:r?.hp??72,
  job:m.job,team:m.team,originId:m.originId,grade:m.grade||1,role:r,style:r?.style||'defensive',
  officer:m.officer,wing:m.wing,marksman,musket:marksman,specialist:marksman,assault:m.team==='assault',
  variant:m.variant,color:m.foe?f.host.color:f.flag.color,a:m.foe?Math.PI:0,move:0,
  action:marksman?'musket':'idle',phase:0,stun:0,turn:0,brace:0,reload:0,recoil:0,aimTime:0,
  next:f.t+.7,ready:f.t+.65,pistol:Infinity,side:m.variant%2?1:-1,postAt:m.postAt,entry:m.entry}
 if(u.entry)u.entering=true
 f.units.push(u)
 return u
}
function defenders(f,n){
 const p=f.host
 for(let i=0;i<n;i++){
  const {x,z,job,officer}=muster(p,i)
  place(f,{x,z,foe:true,job,team:role(job)?.roster,officer,variant:i,postAt:{x,z}})
 }
}
// Runtime actor graphs stay out of the campaign JSON.
export function joinBattle(g,p,h){
 if(!p.battle){
  const flag=flagship(g),f=begin(p,flag,{...absence(),ashore:true},true)
  Object.defineProperty(p,'battle',{value:f,writable:true,configurable:true})
  Object.assign(f,{units:[],hero:absence(),siege:true,zones:[square(p)],hold:p.outpost?.hold||0})
  if(p.outpost){
   for(const m of p.outpost.units)place(f,m)
   delete p.outpost;delete p.dormant
  }else defenders(f,([0,10,20,36,54,78][p.level]||12)+(p.guardBonus||0))
  postRanks(f)
  if(f.units.some(u=>!u.foe&&u.wing!=null))deploy(f)
 }
 const f=p.battle
 if(h){f.flag=flagship(g);f.hero=h;h.foe=false;alarm(g,p,g.flag,0)}
 return f
}
function snapshot(f){
 return {hold:f.hold,units:f.units.filter(u=>u.hp>0).map(
  ({x,z,job,team,hp,foe,grade,variant,postAt,entry,originId,officer,wing})=>({x,z,job,team,hp,foe,grade,variant,postAt,entry,originId,officer,wing}))}
}
export function archive(g){
 return g.ports.map(p=>p.battle?{...p,outpost:snapshot(p.battle)}:p)
}
export function leaveBattle(f){
 if(f?.siege)f.hero=absence()
}
function unload(f,b,x,z,from){
 const t=b.team,k=t.musketeers?'musketeers':t.assault?'assault':'crew'
 const i=--t[k],job=t.squads?.[k]?.[i],grade=t.training?.[k]?.[i]
 const passenger=leaveSeat(b,k,true)
 place(f,{x,z,job,grade,hp:passenger?.hp<70?passenger.hp:undefined,team:k,variant:f.units.length,originId:b.source,foe:false,wing:b.wing,
  entry:{x,z,from,t:0,duration:b.dock?2.35:1.45}})
}
function embark(g,s,p,limit,rescue=false,dock=false,loot=null){
 const boats=g.cuttings??=[],team=boatTeam()
 const slots=complement(s)-(s.boatsLost||0)
 const taken=boats.filter(b=>b.source===s.id&&!b.dock)
 const free=Array.from({length:slots},(_,i)=>i).filter(i=>!taken.some(b=>b.slot===i))
 const facing=loot&&local(s,loot).x>0?1:0
 const seat=loot&&launchSeats(s).find(v=>free.includes(v.index)&&v.index===facing)
 const slot=loot?(seat||launchSeats(s).find(v=>free.includes(v.index)))?.index:free[0]
 if(!dock&&slot==null)return 0
 const n=loot?Math.min(2,Math.max(0,dutyCounts(s).free-4)):transfer(s,team,Math.min(8,limit),rescue?0:s.crew-Math.max(0,dutyCounts(s).free-4))
 if(!n)return 0
 if(loot){
  s.crew-=n;team.crew=n
  s.lootDavits=(s.lootDavits||0)|(1<<slot)
  s.emptyDavits=(s.emptyDavits||0)|(1<<slot)
 }
 const side=slot%2?1:-1,z=((slot||0)>>1)*5.7-s.length*.19
 const pos=dock?{x:p.x,z:p.z+p.r+29}:point(s,side*(s.beam*.5+2),z)
 const ordinal=(g.boatSerial=(g.boatSerial||0)+1)
 const x=p?beachSlots[ordinal%10]*p.r*.081:0
 const flank=!!p&&s.flankPort===p.id,stealth=!!s.landing?.stealth
 const spread=p&&!dock&&!flank&&(s.siegeCall||s.assaultPlan||s.landing?.spread||boats.filter(b=>b.goal===p.id&&!b.returning).length>=3)
 const wing=stealth?Math.sign(beachPoint(p).x):spread?(ordinal%3)-1:undefined
 boats.push(berthCrew({...pos,id:ordinal,slot,source:s.id,faction:s.faction,color:s.color,team,hp:80,a:s.a,y:s.deck,
  lower:dock?0:1,dock,goal:p?.id,rescue,flank,stealth,wing,
  beach:!p?null:flank?beachPoint(p,(ordinal%5)-2):spread?landingSite(p,wing,ordinal):{x,z:Math.sqrt((p.r*.91)**2-x*x)},
  next:g.t+(dock?.2:2),fire:g.t+2+ordinal%4}))
 return n
}
export function dispatchLootBoats(g,recall=false){
 const s=flagship(g)
 if(recall){
  for(const b of g.cuttings||[])if(b.salvaging&&!b.faction&&(!g.captains||b.source===s.id))delete b.search
  return 'Loot boats returning'
 }
 if(!active(s)||s.moored||s.detached||g.link||s.landing)return 'Flagship unavailable'
 const targets=boatTargets(g)
 if(!targets.length)return 'No unclaimed treasure within 500 m'
 let n=0
 for(const c of targets){
  if(!embark(g,s,null,2,false,false,c))break
  const b=g.cuttings.at(-1)
  b.salvaging=true
  b.search={x:s.x,z:s.z,until:g.t+95,chest:c.id,deadline:g.t+55}
  n++
 }
 return n?'Loot boats away · '+n:'No spare boats or sailors'
}
export function evacuate(g,s){
 if(s.abandoned)return
 s.abandoned=true
 while(embark(g,s,null,8,true)){}
}
export function sendBoats(g,p,all=false,dock=false,limit=Infinity){
 if(!p||!hostile(g,p))return 0
 let total=0
 for(const s of g.ships){
  if(!active(s)||s.faction||s.moored||s.detached||s.consignment||s.convoyGuard||g.captains&&s.owner!==g.seat||(!all&&s.id!==g.flag)||s.id===g.link)continue
  const quota=Math.min(limit,ready(s))
  if(!quota)continue
  if(dist(p,s)>p.r+355){
   if(all){s.landing={port:p.id,left:quota,spread:true};total+=quota}
   continue
  }
  let left=quota,n
  while(left&&(n=embark(g,s,p,left,false,dock))){left-=n;if(dock)break}
  total+=left<quota?quota:0
  if(left&&left<quota)s.landing={port:p.id,left,dock}
  else if(!left)delete s.landing
 }
 if(total){joinBattle(g,p);alarm(g,p,g.flag,0)}
 return total
}
function advance(b,dest,dt,speed){
 const d=dist(b,dest),k=Math.min(1,speed*dt/Math.max(.01,d))
 b.a=Math.atan2(b.x-dest.x,b.z-dest.z)
 b.x+=(dest.x-b.x)*k;b.z+=(dest.z-b.z)*k;b.speed=speed
 return d
}
// Use the nearest clear bow or stern when the direct path crosses a hull.
// A tangent waypoint around a headland keeps the launch in open water.
function rowTo(g,b,dest,dt,speed,alongside){
 const distance=dist(b,dest)
 if(distance<2)return advance(b,dest,dt,speed)
 let waypoint=dest,nearest=distance
 for(const p of g.ports){
  const r=p.r+8,d=dist(p,b)
  if(d>distance+r)continue
  const dx=(dest.x-b.x)/distance,dz=(dest.z-b.z)/distance
  const forward=(p.x-b.x)*dx+(p.z-b.z)*dz
  const offset=(p.x-b.x)*dz-(p.z-b.z)*dx
  if(forward<=0||forward>distance||Math.abs(offset)>=r||d>=nearest)continue
  const angle=Math.atan2(b.x-p.x,b.z-p.z)+(offset<0?-1:1)*.42
  waypoint={x:p.x+(r+6)*Math.sin(angle),z:p.z+(r+6)*Math.cos(angle)}
  nearest=d
 }
 for(const s of g.ships){
  if(s===alongside||!active(s)||dist(s,b)>s.length+12)continue
  const a=local(s,b),v=local(s,waypoint),w=s.beam*.5+1.5,h=s.length*.5+2.8
  const t=clamp(a.x/(a.x-v.x||.0001))
  if(Math.abs(a.x+(v.x-a.x)*t)>w||Math.abs(a.z+(v.z-a.z)*t)>h)continue
  const end=Math.sign(a.z+v.z)||1
  const side=Math.sign(Math.abs(a.z)>=h?v.x:a.x)||1
  waypoint=point(s,side*(w+1.7),end*(h+2))
  break
 }
 advance(b,waypoint,dt,speed)
 return distance
}
function rescueBoat(g,b,s,dt){
 const candidates=g.ships.filter(v=>active(v)&&v.faction===b.faction&&(!b.rejected?.includes(v.id))&&
  (!count(b.team)&&v===s||b.team.crew&&v.crew<classes[v.kind].crew||b.team.musketeers&&v.musketeers<v.musketBerths||b.team.assault&&v.assault<v.assaultBerths))
 const target=b.salvaging&&s&&active(s)&&s.faction===b.faction?s:candidates.sort((a,c)=>dist(b,a)-dist(b,c))[0]
 if(!target){
  b.speed=0
  if(g.t>(b.retry||0)){b.retry=g.t+6;b.rejected=[]}
  return !count(b.team)
 }
 const side=(b.x-target.x)*Math.cos(target.a)-(b.z-target.z)*Math.sin(target.a)>0?1:-1
 const dest=point(target,side*(target.beam*.5+1),0)
 const gap=b.salvaging?rowTo(g,b,dest,dt,17,target):advance(b,dest,dt,15)
 if(gap>3||g.t<b.next)return false
 if(b.salvaging){
  transfer(b.team,target,8)
  g.reserve=(g.reserve||0)+b.team.crew
  return true
 }
 if(!count(b.team))return true
 b.next=g.t+.47
 const {musketeers,assault}=b.team
 if(!transfer(b.team,target,1))(b.rejected??=[]).push(target.id)
 else leaveSeat(b,b.team.musketeers<musketeers?'musketeers':b.team.assault<assault?'assault':'crew')
 return !count(b.team)
}
function tickBoat(g,b,dt,note){
 const s=g.ships.find(v=>v.id===b.source),p=g.ports[b.goal]
 if(b.abandonedAt!=null&&g.t-b.abandonedAt<1.5&&b.hp>0)return false
 if(b.hp<=0||b.abandonedAt!=null){
  if(s&&!b.dock&&!b.salvaging)s.boatsLost=(s.boatsLost||0)+1
  g.emit?.('water',b,{x:0,y:1,z:0},1.7)
  return true
 }
 if(b.dock&&(!s||!active(s)||(g.captains?.[s.owner]||g).dock!==p?.id)){
  if(s&&active(s))transfer(b.team,s,8)
  return true
 }
 if(b.stealth&&p&&(dist(p,b)<p.r+17||p.alarm?.until>g.t||g.ships.some(v=>active(v)&&v.faction===p.faction&&dist(v,b)<48)))b.stealth=false
 if(!b.stealth&&!b.rescue&&!b.returning&&p&&hostile(g,p))alarm(g,p,b.source,b.faction)
 if(b.lower>0){
  b.lower=Math.max(0,b.lower-dt*.58)
  b.y=b.lower*(s?.deck||4)
  return false
 }
 if(b.salvaging){
  const chest=destination(g,b)
  if(!chest){
   if(!rescueBoat(g,b,s,dt))return false
   if(s)s.emptyDavits&=~(1<<b.slot)
   if(b.cargo)deliverChest(g,b.cargo,b,note)
   return true
  }
  const d=rowTo(g,b,chest,dt,Math.min(14,dist(b,chest)*1.6))
  if(d<=5)b.speed=0
  return false
 }
 if(!b.stealth&&!b.dock&&b.team.musketeers&&g.t>b.fire){
  b.fire=g.t+firearmReload(5)
  const v=(g.cuttings||[]).find(v=>enemy(g,b,v)&&v.hp>0&&dist(b,v)<67)||
   g.ships.find(v=>enemy(g,b,v)&&active(v)&&dist(b,v)<70)
  if(v){
   const d=Math.max(1,dist(b,v))
   const from={x:b.x,y:(b.y||0)+1,z:b.z},to={x:v.x,y:(v.deck||v.y||0)+1,z:v.z}
   g.emit?.('shot',from,{x:(v.x-b.x)/d,y:(to.y-from.y)/d,z:(v.z-b.z)/d},.4)
   g.traceShot?.({visualSpeed:198},from,to,true)
   if(Math.random()<.42){if(v.team)v.hp-=17;else v.crew=Math.max(0,v.crew-1)}
  }
 }
 if(b.rescue||!p||!hostile(g,p)||b.returning)return rescueBoat(g,b,s,dt)
 const f=joinBattle(g,p)
 if(b.wing!=null&&!b.stealth)deploy(f)
 if(!b.dock&&!b.beached){
  let dest={x:p.x+b.beach.x,z:p.z+b.beach.z}
  // Round the headland outside the reef. A flank landing lines up with
  // the surveyed cove instead of steering back across the central guns.
  if(!b.approach){
   const a=Math.atan2(b.x-p.x,b.z-p.z),bearing=b.flank||b.wing?Math.atan2(b.beach.x,b.beach.z):0
   const error=wrap(a-bearing)
   if(b.flank||b.wing?Math.abs(error)<.23:b.z>p.z+p.r*.89&&Math.abs(b.x-p.x)<p.r*.79)b.approach=true
   else{
    const next=a-Math.sign(error)*Math.min(.42,Math.abs(error))
    dest={x:p.x+Math.sin(next)*(p.r+19),z:p.z+Math.cos(next)*(p.r+19)}
   }
  }
  const distance=advance(b,dest,dt,b.approach?clamp(dist(b,dest)*.75,2,11):12)
  if(!b.approach||distance>3)return false
  b.speed=0;b.beached=true
 }
 if(g.t<b.next)return false
 const x=b.dock?(count(b.team)%2?.82:-.82):b.beach.x,z=b.dock?p.r+24:b.beach.z
 if(ground(p,x,z)==null){b.beach.x*=.88;b.beach.z*=.98;return false}
 unload(f,b,x,z,{x:b.x-p.x,z:b.z-p.z,y:b.dock?s?.deck||4:.25})
 b.next=g.t+(b.dock?.23:.37)
 if(!count(b.team)){
  if(b.dock)return true
  b.returning=true
 }
 return false
}
function land(u,dt){
 const e=u.entry,q=e.t=clamp(e.t+dt/e.duration)
 const y=ground(u.host,e.x,e.z)??2
 u.x=e.from.x+(e.x-e.from.x)*q;u.z=e.from.z+(e.z-e.from.z)*q
 u.y=e.from.y+(y-e.from.y)*q+Math.sin(q*Math.PI)*.37
 u.a=Math.atan2(e.from.x-e.x,e.from.z-e.z);u.move=1
 if(q===1){delete u.entry;delete u.entering}
}
// The sea watch uses the same shoulder, recoil and reload poses as the
// infantry duel. An officer's whistle can release only a settled sight.
function openLane(f,u,dx,dz,length){
 for(const m of f.units){
  if(m===u||!m.foe||m.hp<=0)continue
  const x=m.x-u.x,z=m.z-u.z,along=x*dx+z*dz
  if(along>0&&along<length&&Math.abs(x*dz-z*dx)<.44)return false
 }
 return true
}
function standDownRifle(u){
 delete u.seaAim
 if(u.action==='aim'&&!u.target){u.action='musket';u.pitch=0;u.phase=0}
}
export function shoreFire(g,p,f,dt){
 const seek=g.t>=(p.nextSights||0),whistle=g.t>=(p.volley||0)
 if(seek)p.nextSights=g.t+.19
 if(whistle){p.volley=g.t+1.2;p.firingRank=1-(p.firingRank||0)}
 let vessels,shots=0
 for(const u of f.units){
  if(!u.foe||!u.marksman)continue
  if(!u.hp||u.target||u.attack||u.disrupted>f.t||u.reload>0||u.recoil>0||u.stun>0||u.move>.05||!u.marchPost||dist(u,u.marchPost)>.52||
     u.shoreReady>g.t||f.shakenUntil>f.t||f.suppressed>f.t||f.lastStand||u.entering){
   if(u.seaAim)standDownRifle(u)
   continue
  }
  if(!u.seaAim&&!seek)continue
  const range=u.role?.sniper?155:Math.min(u.role?.range||88,88)
  const start={x:p.x+u.x,z:p.z+u.z,y:u.y+1.47}
  if(!u.seaAim){
   vessels??=[...(g.cuttings||[]),...g.ships].filter(b=>!b.dock&&!b.stealth&&active(b)&&enemy(g,p,b)&&dist(p,b)<p.r+160)
   const v=vessels.find(b=>dist(b,start)<range&&clearShore(p,u,b))
   if(!v)continue
   u.seaAim={v,held:0};u.aimAt=null;u.aimTime=0;u.musket=true
  }
  const sight=u.seaAim,v=sight.v,d=dist(v,start)
  if(!active(v)||v.dock||!enemy(g,p,v)||d>=range||d<1||
     (seek||whistle)&&(!(v.team?g.cuttings:g.ships)?.includes(v)||!clearShore(p,u,v))){
   standDownRifle(u);continue
  }
  const dx=(v.x-start.x)/d,dz=(v.z-start.z)/d
  const yaw=Math.atan2(-dx,-dz),turn=wrap(yaw-u.a)
  const pitch=Math.atan2(start.y-(v.team?(v.y||0)+1.1:v.deck+1.3),d)
  u.a+=clamp(turn,-3.8*dt,3.8*dt)
  u.pitch=(u.pitch||0)+clamp(pitch-(u.pitch||0),-dt*1.6,dt*1.6)
  const aligned=Math.abs(wrap(yaw-u.a))<.045&&Math.abs(pitch-u.pitch)<.045
  const duration=Math.max(.8,u.role?.aim||.9)
  sight.held=aligned?sight.held+Math.min(dt,.1):0
  u.action='aim';u.phase=clamp(sight.held/duration)
  if(!whistle||sight.held<duration||shots>=(f.ordered?6:4))continue
  if(f.ordered&&u.drilled&&u.rank%2!==p.firingRank)continue
  if(!openLane(f,u,dx,dz,d))continue
  delete u.seaAim
  u.shoreReady=g.t+firearmReload(5);u.action='fire';u.phase=0;u.recoil=.28;u.reload=u.role?.load||infantryReload
  const barrel=u.role?.id==='pirate'||u.role?.id==='scout'?1.12:1.435
  const direction={x:dx*Math.cos(pitch),y:-Math.sin(pitch),z:dz*Math.cos(pitch)}
  const muzzle={x:start.x+barrel*direction.x,y:start.y+barrel*direction.y,z:start.z+barrel*direction.z}
  g.emit?.('shot',muzzle,direction,.57)
  g.traceShot?.({shooter:u,visualSpeed:230},muzzle,{x:v.x,y:(v.team?(v.y||0)+1.1:v.deck+1.3),z:v.z},true)
  if(Math.random()<(u.role?.sniper?.53:.28)){
   if(v.team)v.hp-=12
   else v.crew=Math.max(0,v.crew-1)
  }
  shots++
 }
}
function clearShore(p,u,v){
 const x=v.x-p.x,z=v.z-p.z
 for(let i=1;i<40;i++){
  const k=i/40,a=u.x+(x-u.x)*k,b=u.z+(z-u.z)*k
  if(shore(p,a,b)<.83&&ground(p,a,b)==null)return false
 }
 return true
}
function remoteShot(g,f,u,t){
 const v=u.target
 if(!v?.hp)return
 const d=dist(u,v)
 const from={x:u.x+f.host.x,y:u.y+1.4,z:u.z+f.host.z}
 g.emit?.('shot',from,{x:-Math.sin(u.a),z:-Math.cos(u.a),y:0},.35)
 g.traceShot?.({shooter:u,pistol:!!t.pistol,visualSpeed:t.pistol?139:230},from,
  {x:t.x+f.host.x,y:t.y,z:t.z+f.host.z},true)
 if(dist(v,t)<.79+Math.random()*.44&&Math.random()<1-d*.005)v.hp=Math.max(0,v.hp-(u.role?.damage||60))
}
export function updateLandings(g,dt,note=noop){
 for(const s of g.ships)if(s.landing){
  const q=s.landing,p=g.ports[q.port],owner=g.captains?.[s.owner]||g
  if(!active(s)||s.faction||!hostile(owner,p)||q.dock&&owner.dock!==p.id){delete s.landing;continue}
  if(dist(s,p)>p.r+355||s.passage?.length)continue
  if(q.dock&&g.cuttings?.some(b=>b.dock&&b.source===s.id))continue
  let n
  while(q.left>0&&(n=embark(g,s,p,q.left,false,q.dock))){q.left-=n;if(q.dock)break}
  if(!q.left||!ready(s))delete s.landing
 }
 if(g.cuttings?.length||g.boatFalls?.length){
  const falls=boatFalls(g)
  for(let i=falls.length-1;i>=0;i--){
   const v=falls[i]
   if(g.t-v.at<fallTime)continue
   falls.splice(i,1)
   g.emit?.('water',fallPoint(v,1,g.waterHeight),{x:0,y:1,z:0},1.05)
  }
 }
 tickRaids(g,dt,note,rowTo)
 if(g.cuttings)g.cuttings=g.cuttings.filter(b=>{
  if(b.raid!=null)return !b.done
  const source=g.ships.find(s=>s.id===b.source),owner=g.captains?.[source?.owner]||g
  const done=tickBoat(owner,b,dt,owner.note||note)
  if(done&&b.salvaging){
   if(source)source.lootDavits&=~(1<<b.slot)
  }
  return !done
 })
 const players=g.captains||[g]
 for(const p of g.ports){
  const g=players.length===1?players[0]:
   players.find(v=>v.flag===p.battle?.flag?.id&&hostile(v,p))||
   players.find(v=>hostile(v,p)&&dist(flagship(v),p)<p.r+500)||
   players.find(v=>hostile(v,p))||players[0]
  const approaching=flagship(g)
  const near=approaching&&Math.abs(approaching.x-p.x)<p.r+500&&Math.abs(approaching.z-p.z)<p.r+500
  // Preserve casualties at quiet, distant garrisons without keeping an
  // active battle graph, blocking their shipyard or slowing every broadside.
  if(p.outpost&&(!p.dormant||near||p.collapse||p.alarm?.until>g.t)){
   joinBattle(g,p)
  }
  // Lookouts muster the garrison at sight of a hostile sail. Merely sailing
  // past does not extend the bombardment alarm or trigger a counterattack.
  if(!p.battle&&near&&active(approaching)&&dist(p,approaching)<p.r+(g.scoutingScope?420:118)&&hostile(g,p)){
   joinBattle(g,p).watchUntil=g.t+18
  }
  if(p.collapse||p.rubble)advanceCollapse(g,p,dt)
  const f=p.battle
  if(!f)continue
  if(!f.hero.hp&&!f.units.some(u=>u.hp>0&&!u.foe))f.hold=0
  if(!hostile(g,p)){
   p.battle=null;delete p.alarm;continue
  }
  for(const u of f.units)if(u.entry)land(u,dt)
  if(f.hero.hp>0){alarm(g,p,g.flag,0);shoreFire(g,p,f,dt);continue}
  const invaders=f.units.some(u=>!u.foe&&u.hp>0)
  if(!invaders&&!near&&!p.collapse&&!(p.alarm?.until>g.t)&&!(f.watchUntil>g.t)){
   p.outpost=snapshot(f);p.dormant=true;p.battle=null
   continue
  }
  if(invaders||p.alarm?.until>g.t||f.watchUntil>g.t){
   if(invaders)alarm(g,p,g.flag,0)
   f.elapsed=(f.elapsed||0)+dt
   if(f.elapsed>=.075){
    const result=fightTick(f,f.elapsed,(kind,u,t)=>{if(kind==='musket')remoteShot(g,f,u,t)})
    f.elapsed=0
    if(result==='win'){secure(g,p,note);continue}
   }
  }
  if(p.alarm?.until>g.t)shoreFire(g,p,f,dt)
  else if(p.nextSights){
   for(const u of f.units)if(u.seaAim)standDownRifle(u)
   delete p.nextSights
  }
 }
}
export function secure(g,p,note){
 if(!surrender(g,p,note,true))return
 const f=p.battle
 p.veterans=f.units.filter(u=>!u.foe&&u.hp>0).map(u=>({team:u.team,job:u.job,grade:u.grade}))
 p.guardBonus=p.veterans.length
 p.battle=null
 delete p.alarm
}
export function relief(g,s,alerts){
 if(s.merchant||s.moored||s.legend||s.crew<1)return
 let best=950,help
 for(const p of alerts){
  // The list is built once per tick. An earlier raider can take the port
  // and clear its alarm before the rest of the squadron moves.
  const call=p.alarm
  if(s.faction!==p.faction||!(call?.until>g.t)||!enemy(g,s,call)||dist(s,p)>p.r+850)continue
  const attacker=g.ships.find(v=>v.id===call.source&&active(v)&&enemy(g,s,v)&&dist(p,v)<p.r+460)||
   g.ships.filter(v=>active(v)&&enemy(g,s,v)&&dist(p,v)<p.r+370).sort((a,b)=>dist(p,a)-dist(p,b))[0]
  const d=dist(p,s)-p.r
  if(d<best){best=d;help={p,attacker}}
 }
 return help
}
