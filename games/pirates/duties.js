// Paid specialists have separate berths. Only surviving ordinary hands
// still aboard may take a pump handle, tools, or a gun station.
const hands=n=>Math.max(0,Math.trunc(Number(n)||0))
// A vacant station stays hidden until stand-down. The casualty has
// already been removed from the roster and cannot be subtracted twice.
export function fallenHand(s,station){
 if(station&&s.detached?.has(station.id))(s.detached.fallen??=new Set()).add(station.id)
}
export function missingHands(s,role){
 if(!s.watchLost)return 0
 let n=0
 for(const index in s.watchLost)if(s.watchLost[index].duty===role)n++
 return n
}
export function dutyCounts(s){
 let away=0
 if(s.detached?.has)for(const id of s.detached)
  if(!/^(assault|marks):/.test(id)&&!s.detached.fallen?.has(id))away++
 // All hands keeps a third of the surviving watch off guns and repair
 // details until the captain stands them down. Preserve the saved split.
 const crew=hands(s.crew),remaining=Math.max(0,crew-(s.defense==='all'?Math.max(away,Math.floor(crew/3)):away))
 const r=hands(s.assignments?.repair),p=hands(s.assignments?.pumps)
 const split=!!(r+p)
 const repair=r+p>remaining?Math.round(remaining*r/(r+p)):r
 const pumps=Math.min(p,remaining-repair)
 // Hold explicit billets open while relief is on its way. The missing
 // hand has already left the crew count and cannot be subtracted twice.
 const working=Math.max(0,repair-missingHands(s,'repair'))
 const bailing=Math.max(0,pumps-missingHands(s,'pumps'))
 return {repair:working,pumps:bailing,free:remaining-working-bailing,split}
}
export function assignHands(s,job,amount){
 if(job==='reset'){delete s.assignments;return}
 // Edit the requested roster, not the temporarily depleted working party.
 const {free,repair,pumps}=dutyCounts(s.watchLost?{...s,watchLost:null}:s)
 const available=free+repair+pumps
 if(job==='damage'){
  const n=Math.min(6,Math.floor(available/3))
  s.assignments={repair:n,pumps:n}
 }else if(job==='repair'||job==='pumps'){
  const next={repair,pumps}
  next[job]=Math.min(next[job]+free,hands(next[job]+Number(amount)))
  s.assignments=next
 }else return
 if(!s.assignments.repair&&!s.assignments.pumps)delete s.assignments
 if(s.order==='Repair'||s.order==='Pumps')s.order='Battle'
}
export function allHands(s,order){
 if(!order)return
 s.order=order
 if(order==='Repair'||order==='Pumps')delete s.assignments
}
