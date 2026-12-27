import {active,flagship,dist,hostile,houses} from './voyage.js'

// A report is derived from the campaign. Opening the chart cannot spawn
// either force or advance a siege. Port ID zero is a valid home island.
const strength=s=>(s.crew||0)+(s.musketeers||0)+(s.assault||0)
function report(g,f,at,key,name,p,flags,ships){
 const hulls=new Set(),counts=new Map()
 let crew=0
 for(const s of ships){
  if(hulls.has(s.id))continue
  hulls.add(s.id)
  counts.set(s.faction,(counts.get(s.faction)||0)+1)
  crew+=strength(s)
 }
 const sides=flags.map(i=>(houses[i]||'Unknown')+(counts.has(i)?' · '+counts.get(i):''))
 const field=p?.battle?.units?.filter(u=>u.hp>0&&!u.swimming).length||0
 return {x:at.x,z:at.z,key,name,hulls,crew,field,sides,port:p?.id,home:!!p?.owned,
  distance:Math.round(dist(f,at)),size:hulls.size,age:Math.max(0,Math.floor(g.t-(at.start??g.t)))}
}
export function battleReports(g){
 const list=[],f=flagship(g)
 if(!f)return list
 const byId=new Map(),coasts=new Map(),seen=new Set()
 for(const s of g.ships){
  if(!active(s))continue
  byId.set(s.id,s)
  const id=s.raid??s.landing?.port??(s.mission==='Siege'?s.patrol:null)
  const p=g.ports[id]
  if(!p)continue
  if(s.raid!=null?(!p.owned||!hostile(g,s)):p.owned||!hostile(g,p))continue
  if(dist(s,p)>p.r+440)continue
  if(!coasts.has(id))coasts.set(id,[])
  coasts.get(id).push(s)
 }
 for(const e of g.conflicts||[]){
  if(e.ended!=null)continue
  const p=g.ports[e.port]
  if(p?.owned)continue
  const ships=(e.ships||[]).map(id=>byId.get(id)).filter(s=>s?.faction&&s.conflict===e.id)
  const flags=[...new Set(ships.map(s=>s.faction))]
  if(flags.length<2)continue
  const r=report(g,f,e,'e'+e.id,e.name,p,e.flags||flags,ships)
  if(e.retreating)r.sides[e.flags.indexOf(e.retreating)]+=' · Withdrawing'
  list.push(r)
  if(p)seen.add(p.id)
 }
 for(const p of g.ports){
  if(seen.has(p.id))continue
  const attackers=coasts.get(p.id)||[]
  if(!attackers.length&&!p.battle&&!p.occupation)continue
  const pFlags=new Set([p.faction,...attackers.map(s=>s.faction)])
  if(p.battle)pFlags.add(0)
  if(p.occupation)pFlags.add(p.occupation.faction)
  const ships=[...attackers]
  for(const s of byId.values()){
   if(dist(s,p)>p.r+214)continue
   if(s.guard===p.id||s.faction===p.faction||s.landedOn!=null&&s.patrol===p.id)ships.push(s)
  }
  // Approach the water outside the threatened shore. Never aim into a
  // hill or auto-dock the player during an amphibious operation.
  const dx=f.x-p.x,dz=f.z-p.z,d=Math.hypot(dx,dz)
  const r=p.r+106
  const at={x:p.x+(d?dx/d:0)*r,z:p.z+(d?dz/d:1)*r}
  list.push(report(g,f,at,'p'+p.id,(p.owned?'Defend ':'Siege of ')+p.name,p,[...pFlags],ships))
 }
 return list.sort((a,b)=>+b.home-+a.home||b.size-a.size||a.distance-b.distance)
}
export function battleCourse(g,key){
 const r=battleReports(g).find(r=>r.key===key)
 if(!r)return null
 const goal={x:r.x,z:r.z,name:r.name}
 if(key[0]==='e')goal.conflict=+key.slice(1)
 else {goal.relief=r.port;goal.held=r.home}
 return goal
}
// The existing helm follows moving event centres. Stop pursuing a report
// if it ends before arrival, including across save/load and ownership flips.
export function battleEnded(g,course,event){
 if(course.conflict!=null)return !event||event.ended!=null
 if(course.relief==null)return false
 const p=g.ports[course.relief]
 if(!p||!!p.owned!==course.held)return true
 if(course.checked!=null&&g.t>=course.checked&&g.t-course.checked<.75)return false
 course.checked=g.t
 return !battleReports(g).some(r=>r.key==='p'+p.id)
}

// Keep just a reference to the interrupted dispatch for this captain. Once the
// player chooses Resume, sail at normal speed through the existing exchange.
// The first clear stretch consumes that choice. A later attack interrupts again.
export function pauseBattle(g,course){
 if(g.invasion||g.link||g.dock!=null||course.conflict==null&&course.relief==null)return
 const key=course.conflict!=null?'e'+course.conflict:'p'+course.relief
 g.pausedBattle={key,flag:g.flag,held:course.held,name:course.name}
}
export function checkPausedBattle(g){
 const q=g.pausedBattle
 if(!q)return
 const f=flagship(g)
 if(g.course||g.flag!==q.flag||g.invasion||g.link||g.dock!=null||!f||!active(f)){
  delete g.pausedBattle;return
 }
 if(g.t<q.nextCheck&&q.nextCheck-g.t<=.75)return
 const goal=battleCourse(g,q.key)
 if(!goal||goal.held!==q.held){delete g.pausedBattle;return}
 q.nextCheck=g.t+.75
}
export function sailToReport(g,key){
 const q=g.pausedBattle,goal=battleCourse(g,key)
 const resume=q?.key===key&&q.flag===g.flag
 if(!goal||resume&&q.held!==goal.held){
  if(resume)delete g.pausedBattle
  return 'The battle has ended'
 }
 if(g.invasion||g.link||g.dock!=null&&resume)return 'Return to the helm first'
 goal.dispatch=true
 if(resume)goal.resuming=true
 delete g.pausedBattle
 goal.departing=true;g.course=goal;g.fast=!resume
 return (resume?'Resuming · ':'Course set for ')+goal.name
}
