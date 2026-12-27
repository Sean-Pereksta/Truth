import {gunsOnSide,gunManned} from './stations.js'
import {burnWood} from './scenery.js'
import {hullHalf} from './ship.js'
import {active,clamp,dist,enemy,flagship,hostile,local,point,rival,spawn} from './voyage.js'

const captains=['Hunter','Brawler','Marksman','Boarder','Destroyer','Raider','Admiral','Defensive','Coward','Veteran']
export function personality(s){
 return s.personality??=s.kind===19?'Admiral':s.guard!=null&&s.kind>12?'Defensive':captains[(s.id*7+s.kind)%captains.length]
}
const title=n=>n<5?'Pirate skirmish':n<8?'Merchant convoy':n<11?'Military patrol':n<16?'Naval engagement':n<24?'Fleet battle':n<40?'Regional invasion':'Legendary battle'
const sides=(g,p)=>{
 const defender=p?.faction
 if(defender>=1&&defender<=4&&enemy(g,p,{faction:rival[defender]}))return [defender,rival[defender]]
 // Pick actual political rivals, never invent a war to stage an encounter.
 return enemy(g,{faction:1},{faction:3})?[1,3]:[2,4]
}
function clearWater(g,at,r){
 return !g.ports.some(p=>dist(p,at)<p.r+r+55)&&!g.ships.some(s=>active(s)&&dist(s,at)<r+.72*s.length)
}
function berth(g,at,r){
 if(clearWater(g,at,r))return at
 for(let ring=1;ring<=16;ring++)for(let k=0;k<8*ring;k++){
  const a=k*Math.PI/(4*ring)
  const p={x:at.x+ring*44*Math.cos(a),z:at.z+ring*44*Math.sin(a)}
  if(clearWater(g,p,r))return p
 }
}
// Two forces converge in staggered columns. Every hull is a persistent world
// ship from launch, including at the strategic simulation distance.
export function stageBattle(g,count=30,center,port){
 const n=clamp(Math.floor(count),2,60),f=flagship(g)
 if(!center)center=port?{x:port.x,z:port.z+port.r+239}:point(f,0,-310)
 const flags=sides(g,port)
 if(port&&flags[0]!==port.faction)port=null
 const e={x:center.x,z:center.z,id:g.serial+1,name:port?(port.level===5?'Siege of ':'Invasion of ')+port.name:title(n),
  start:g.t,ships:[],port:port?.id,flags}
 const column=Math.ceil(Math.sqrt(n/2)*1.24)
 // Give the leading ranks a shorter run into musket range. Preserve room
 // between files for evasive turns and the full berth clearance check.
 const approach=n>=16?61:69
 for(let i=0;i<n;i++){
  const team=i%2,slot=i>>1,side=team?1:-1
  const row=slot%column,file=Math.floor(slot/column)
  const merchant=n>=5&&n<=7&&!team&&slot===0
  const kind=merchant?8:!slot&&n>=12?(n>=40?16:11):slot===1&&n>=20?9:
   n>=15&&n<40&&slot===3?23+(team*3+Math.floor(n/10))%9:(slot*7+team*3)%5
  const x=center.x+side*(approach+file*62),z=center.z+(row-(column-1)*.5)*86+side*file*9
  const at=berth(g,{x,z},kind>10?57:kind>4?36:28)
  if(!at)continue
  const s=spawn(g,kind,at.x,at.z,flags[team])
  // Sailing complements differ from the maximum berth count. Large fleets
  // need light escorts and prize crews alongside the capital batteries.
  const complement=merchant?31:n>=40?(kind>10?99:kind>5?48:20):n>=12?(kind>5?68:28):32
  const extra=s.musketeers+s.assault
  s.crew=Math.min(s.crew,Math.max(Math.ceil(s.crew*.31),complement-extra))
  if(merchant){
   e.merchant=s.id
   e.destination=g.ports.filter(p=>p.faction===s.faction).sort((a,b)=>dist(s,a)-dist(s,b))[0]?.id
  }
  s.a=team?Math.PI:0;s.speed=n>=16?5:4;s.sail=.4
  s.conflict=e.id;s.wing=slot;s.merchant=merchant
  s.personality=s.role==='gunship'?'Marksman':s.role==='galley'||s.role==='raider'?'Boarder':merchant?'Coward':!slot&&n>7?'Admiral':captains[(slot+team*3)%captains.length]
  if(port)s.patrol=port.id
  e.ships.push(s.id)
 }
 e.count=e.ships.length
 e.initial=flags.map(flag=>g.ships.filter(s=>s.conflict===e.id&&s.faction===flag).length)
 e.crew=g.ships.reduce((n,s)=>n+(s.conflict===e.id?s.crew+s.musketeers+s.assault:0),0)
 ;(g.conflicts??=[]).push(e)
 return e
}
function eventsAtSea(g){
 const counts=[6,9,15,22,32,44,52,60]
 const i=g.encounterIndex||0
 const strength=g.ships.reduce((n,s)=>n+(!s.faction&&active(s)?1:0),0)
 const tier=Math.min(counts.length-1,Math.max(i,Math.floor((g.chapter||0)*.92),Math.floor(strength/4)))
 const count=counts[tier]
 g.encounterIndex=i+1
 const f=flagship(g)
 if(count===32){
  const coast=g.ports.filter(p=>!p.owned&&p.level>1&&p.level<5&&p.faction>=1&&p.faction<=4&&
   enemy(g,p,{faction:rival[p.faction]})).sort((a,b)=>dist(f,a)-dist(f,b))[0]
  if(coast)return stageBattle(g,count,undefined,coast)
 }
 const angle=f.a+1.64+.71*i
 const center=point({...f,a:angle},0,-(500+count*6))
 return stageBattle(g,count,center)
}
function capital(g){
 const f=flagship(g)
 return g.ports.filter(p=>!p.owned&&p.level===5&&p.faction>=1&&p.faction<=4&&p.fort>0&&
  enemy(g,p,{faction:rival[p.faction]})).sort((a,b)=>Number(hostile(g,b))-Number(hostile(g,a))||dist(f,a)-dist(f,b))[0]
}
// A rout requires both catastrophic hull losses and a decisive local
// disadvantage. A lone heavy ship can still fight off a group of cutters.
const force=s=>(6+s.guns+.14*s.crew)*clamp(s.hp/s.max)*clamp(s.crew/8)
function breakOff(g,e,ships,note){
 if(e.retreating||e.ended!=null||!e.flags?.length)return
 for(const [index,flag] of e.flags.entries()){
  const initial=e.initial?.[index]??Math.ceil(e.ships.length/2)
  const left=ships.filter(s=>s.faction===flag)
  if(initial<4||!left.length||left.length>initial*.35)continue
  const x=left.reduce((v,s)=>v+s.x,0)/left.length,z=left.reduce((v,s)=>v+s.z,0)/left.length
  let threat=0,dx=0,dz=0
  for(const b of g.ships){
   if(!active(b)||!enemy(g,left[0],b)||(b.x-x)**2+(b.z-z)**2>625**2)continue
   const k=force(b)
   dx+=(x-b.x)*k;dz+=(z-b.z)*k;threat+=k
  }
  if(!threat||threat<2.2*left.reduce((v,b)=>v+force(b),0))continue
  const bearing=Math.hypot(dx,dz)>1?Math.atan2(dx,dz):index?Math.PI/2:-Math.PI/2
  for(const s of left){
   if(s.guard!=null||s.major||s.legend||s.kind===19)continue
   const a=bearing+((s.wing||0)%5-2)*.088
   s.withdraw={x:s.x+2100*Math.sin(a),z:s.z+2100*Math.cos(a)}
   delete s.focusId
  }
  if(!left.some(s=>s.withdraw))continue
  e.retreating=flag
  if(left.some(s=>dist(s,flagship(g))<900))note?.(e.name+' · '+left.length+' survivors breaking away')
  return
 }
}
const pursued=(g,s)=>(g.captains||[g]).some(v=>s.id===v.target||s.id===v.link||s.id===v.launchRaid||s.id===v.cutOff||
 v.course?.ship===s.id||s.warrant&&v.course?.warrant===s.warrant||dist(flagship(v),s)<=1250)||
 g.ships.some(b=>!b.faction&&active(b)&&(b.orderTarget===s.id||dist(b,s)<550))
export function tickConflicts(g,note){
 if(g.t<(g.nextDispatch??12))return
 g.nextDispatch=g.t+2
 const byId=new Map(g.ships.map(s=>[s.id,s]))
 const keep=[],departing=new Set()
 for(const e of g.conflicts||[]){
  const ships=e.ships.map(id=>byId.get(id)).filter(s=>s&&s.faction&&active(s)&&s.conflict===e.id)
  if(!ships.length)continue
  breakOff(g,e,ships,note)
  const escaped=e.retreating&&ships.every(s=>s.faction!==e.retreating||
   !ships.some(b=>s.faction!==b.faction&&dist(b,s)<490))
  if(escaped||ships.every(s=>s.faction===ships[0].faction)||g.t-e.start>520||e.port!=null&&g.ports[e.port]?.owned)e.ended??=g.t
  if(e.ended!=null&&g.t-e.ended>30){
   for(const s of ships){
    // A player following the survivors can still board them. Retire the
    // detachment only when offscreen, out of combat and no longer targeted.
    if(!s.moored&&g.t-(s.lastHit??-99)>45&&!pursued(g,s)&&
     !(s.warrant&&g.council?.captains.some(a=>a.mission?.warrant===s.warrant)))departing.add(s.id)
   }
   if(ships.every(s=>departing.has(s.id)))continue
  }
  if(e.port==null){
   e.x=ships.reduce((sum,s)=>sum+s.x,0)/ships.length
   e.z=ships.reduce((sum,s)=>sum+s.z,0)/ships.length
  }
  e.crew=ships.reduce((sum,s)=>sum+s.crew+s.musketeers+s.assault,0)
  e.count=ships.length
  keep.push(e)
 }
 if(departing.size)g.ships=g.ships.filter(s=>!departing.has(s.id))
 g.conflicts=keep
 if(g.t<(g.nextEncounter??12)||keep.length>=3)return
 const event=eventsAtSea(g)
 if(!g.capitalDispatch){
  g.capitalDispatch=true
  const p=capital(g)
  if(p)stageBattle(g,36,undefined,p)
 }
 g.nextEncounter=g.t+104
 if(!g.link&&g.dock==null)note(event.name+' · '+event.ships.length+' sails reported on the chart')
}

// Protect both views of a shared sea, including a launch or scoped captain
// watching from a different deck. Only remote batteries use aggregate hits.
function outOfView(g,s,f,range){
 const focus=g.observer||g.launchBoat||f
 const radius=g.scoutingScope?Math.max(range,620,g.sightRange||0):range
 return (s.x-f.x)**2+(s.z-f.z)**2>radius**2&&
  (focus===f||(s.x-focus.x)**2+(s.z-focus.z)**2>radius**2)
}
export function remoteShip(g,s,f,range=430){
 if(!outOfView(g,s,f,range))return false
 return !g.captains||g.captains.every(p=>p===g||outOfView(p,s,flagship(p),range))
}
// Captains well outside sight expend a volley against a real, aligned
// target. Carry over crew, rig, fire, flooding, HP and battery timestamps.
export function strategicVolley(g,s,b,side){
 const key=side<0?'lastPort':'lastStarboard'
 if(g.t-s[key]<6||!s.crew||s.disruptedUntil>g.t)return
 const staffed=gunsOnSide(s,side).filter(v=>gunManned(s,v)).length
 if(!staffed)return
 s[key]=g.t
 const officer=s.campaignOrder&&g.council?.captains.find(a=>a.id===s.commodore)
 const training=officer?(.65+officer.gunnery*.003+officer.discipline*.0015):1
 const power=staffed*clamp(1.2-dist(s,b)/370,.22,.88)*training
 // One flash and smoke bank marks a distant broadside. No physical
 // projectiles, hit tests or secondary point lights for a simulated salvo.
 if(g.emit&&!remoteShip(g,s,flagship(g),620)){
  const muzzle=point(s,side*s.beam*.5,0)
  muzzle.y=s.deck-1
  g.emit('cannon',muzzle,{x:side*Math.cos(s.a),y:.04,z:-side*Math.sin(s.a),distant:true},clamp(.62+staffed*.048,.7,1.65))
 }
 if(s.aiAmmo===1||s.aiAmmo===6)b.rig=clamp(b.rig-power*.014,.14,1)
 if(s.aiAmmo===3){
  // Distant volleys have no physical balls. Resolve their combined chance
  // against one timber on the broadside facing the attacker.
  const z=(Math.random()-.5)*b.length*.7,y=b.deck-1.92
  const x=(local(b,s).x<0?-1:1)*hullHalf(b,z,y)
  burnWood(b,{x,y,z},1-.42**power)
 }
 if(s.aiAmmo===7)b.flood=clamp(b.flood+power*.0025)
 b.hp-=power*(s.aiAmmo===4?9:s.aiAmmo===2?1:5)
 b.struckAt=g.t;b.lastStriker=s.id
 b.crew=Math.max(0,b.crew-Math.floor(Math.random()+power*(s.aiAmmo===2?.62:.055)))
 if(!s.faction)b.lastHit=g.t
}
