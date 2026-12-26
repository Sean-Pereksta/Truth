import {salvageScore} from './spoils.js'
import {active,bearing,clamp,dist,flagship,fleet,wrap} from './voyage.js'

const range=500
export const availableChest=c=>c.collected==null&&c.age<300
const nearby=(g,at)=>(g.loot||[]).filter(c=>availableChest(c)&&(at.wreckId==null||at.wreckId===c.wreckId)&&dist(c,at)<=range)
const eligible=(g,s)=>s.id!==g.flag&&!s.faction&&active(s)&&s.crew>0&&!s.moored&&!s.detached&&!s.landing
const manualClaims=(g,launch)=>{
 const ids=new Set([g.course?.chest,launch?.chest])
 for(const v of g.captains||[])for(const id of [v.course?.chest,v.launchBoat?.chest])if(id!=null)ids.add(id)
 return ids
}
const allotted=(g,launch)=>{
 const ids=manualClaims(g,launch)
 for(const v of [...g.ships,...(g.cuttings||[])])if(v.search?.chest!=null&&active(v))ids.add(v.search.chest)
 return ids
}

// An order is a temporary diversion. Keep the underlying patrol, freight
// contract, formation and tactical orders intact while searching.
export function lootOrder(g,ships,stop=false){
 if(stop){
  for(const s of ships)delete s.search
  return 'Loot orders cancelled · Resuming duties'
 }
 let n=0
 for(const s of ships){
  if(!eligible(g,s)||!nearby(g,s).length)continue
  s.search={x:s.x,z:s.z,until:g.t+95}
  n++
 }
 return n?'Loot · '+n+' escort'+(n===1?'':'s')+' searching within 500 m':'No available escort near treasure'
}
// A local signal borrows available escorts for one sweep. Leave both
// flagships at their helms, and never cancel a captain's standing orders.
const committed=new Set(['Move','Advance','Guard','Cover','Protect','Defend','Grapple','Board','Capture','Assault','Raid','Screen','Repair','Disengage'])
export function lootNearby(g){
 const f=flagship(g)
 if(!f||!active(f)||g.link)return 'Return to the helm after boarding'
 const ships=fleet(g).filter(s=>eligible(g,s)&&dist(s,f)<=range&&!s.search&&
  !s.campaignOrder&&!s.guardStation&&!s.assaultPlan&&!s.passage?.length&&!s.freight&&
  !['Siege','Trade','Defend'].includes(s.mission)&&!committed.has(s.task)&&!s.raidDispatched)
 if(!ships.length)return 'No available escorts within '+range+' m'
 const reserved=allotted(g,g.launchBoat)
 for(const s of ships)s.search={x:s.x,z:s.z,until:g.t+95}
 allocate(g,ships,reserved)
 const n=ships.filter(s=>s.search).length
 return n?'Loot · '+n+' nearby escort'+(n===1?'':'s')+' gathering treasure':'No unclaimed treasure near available escorts'
}
export function boatTargets(g){
 const s=flagship(g),claimed=allotted(g)
 return nearby(g,s).filter(c=>!claimed.has(c.id)).sort((a,b)=>salvageScore(g,s,a,dist(s,a))-salvageScore(g,s,b,dist(s,b)))
}
export function assignLoot(g,launch){
 const searchers=[]
 for(const s of g.ships)if(s.search){
  if(eligible(g,s))searchers.push(s)
  else delete s.search
 }
 for(const b of g.cuttings||[])if(b.search&&active(b))searchers.push(b)
 if(!searchers.length)return
 allocate(g,searchers,manualClaims(g,launch))
}
function allocate(g,searchers,reserved){
 const pairs=[]
 for(const v of searchers){
  const q=v.search
  if(q.until<=g.t){delete v.search;continue}
  const candidates=nearby(g,q)
  if(!candidates.length){delete v.search;continue}
  const old=candidates.find(c=>c.id===q.chest)
  if(old&&!reserved.has(old.id)&&q.deadline>g.t){
   reserved.add(old.id)
   continue
  }
  if(old&&q.deadline<=g.t)q.skip=old.id
  delete q.chest
  for(const c of candidates)if(c.id!==q.skip){const d=dist(c,v);pairs.push({v,c,d,score:salvageScore(g,v,c,d)})}
 }
 // Assign closest pairs first. A sunken or recalled collector releases
 // its claim immediately, and nobody ever pursues a collected pile.
 pairs.sort((a,b)=>a.score-b.score)
 for(const {v,c,d} of pairs){
  if(v.search.chest!=null||reserved.has(c.id))continue
  v.search.chest=c.id
  v.search.deadline=g.t+22+d/6
  reserved.add(c.id)
 }
 for(const v of searchers)if(v.search?.chest==null)delete v.search
}
export const destination=(g,v)=>v.search&&(g.loot||[]).find(c=>c.id===v.search.chest&&availableChest(c))

export function steerToChest(g,b,x,z){
 if(b.chest==null)return [x,z]
 const c=g.loot.find(v=>v.id===b.chest&&availableChest(v))
 if(!c||x||z||b.chestUntil<=g.t){
  delete b.chest;delete b.chestUntil
  return [x,z]
 }
 const error=wrap(b.a-bearing(b,c))
 const throttle=clamp((dist(b,c)-1.5)/17)*clamp(1.15-Math.abs(error))
 return [clamp(error*1.6,-1,1),throttle]
}
export function targetChest(g,b,id){
 const c=nearby(g,b).filter(c=>id==null||c.id===id).sort((a,z)=>dist(a,b)-dist(z,b))[0]
 if(!c)return false
 b.chest=c.id;b.chestUntil=g.t+45
 return true
}
