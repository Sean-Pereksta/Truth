import {active,flagship,hostile} from './voyage.js'
import {conclude,dispatch,estimate,squadron} from './campaign.js'
import {assign,resetTactics,fleetMark} from './tactics.js'
import {release,issue} from './command.js'
import {assessment,knownPort} from './flotillas.js'
import {planPassage,passage} from './passage.js'
import {headland,beachPoint} from './headlands.js'
import {ground} from './islands.js'
import {complement} from './shore-war.js'

export const expeditions=['Invade','Defend','Patrol','Scout','Bombard','Blockade','Salvage','Land']
const offensive=['Invade','Bombard','Blockade','Land']
const requiresTarget=['Focus','Attack','Grapple','Capture','Raid','Assault','Screen']
export function beachLane(p,index=0){
 const b=beachPoint(p,index)
 return ground(p,b.x,b.z)!=null?b:null
}
export function prepareOrder(g,rows,kind,{port,mark,target,...opts}={}){
 const cap=rows.length===1?rows[0].captain:null
 const ships=rows.flatMap(r=>r.ships).filter(s=>s.id!==g.flag)
 const roster=ships.map(s=>s.id)
 const risk=rows.some(r=>r.captain?.mission||r.partial?.mission)
 const authority=ships.map(s=>[s.commodore??'',s.campaignOrder??''].join('/')).join(',')
 const plan={kind,port,mark,target,roster,risk,authority,hold:opts.hold!==false}
 const detach=rows.filter(r=>r.partial)
 if(detach.some(r=>r.ships.some(s=>s.commodore!==r.partial.id)))return {...plan,error:'The division changed · select it again'}
 const block=error=>({...plan,error})
 if(new Set(roster).size!==roster.length)return block('Each ship can only take one order')
 if(!ships.length)return block('Select a captain with ships or an escort')
 if(g.link)return block('Finish boarding first')
 if(ships.some(s=>!g.ships.includes(s)))return block('Ship no longer in the fleet')
 if(port&&port!==g.ports[port.id])return block('Port changed · select a destination again')
 if(target&&!g.ships.includes(target))return block('Target lost')
 for(const r of rows)if(r.captain){
  const live=squadron(g,r.captain)
  if(!g.council?.captains.includes(r.captain)||live.length!==r.ships.length||!live.every(s=>r.ships.includes(s)))
   return block('The squadron changed · review the order again')
 }
 if(ships.some(s=>s.faction||!active(s)||!s.crew||s.moored||s.detached||g.captains&&s.owner!==g.seat))return block('A ship is lost, uncrewed or unavailable')
 if(kind==='Recall')return plan
 if(ships.some(s=>s.landing||s.freight))return block('Recall the landing party or trader before rerouting')
 if(requiresTarget.includes(kind)&&(!active(target||{})||!hostile(g,target)))return block('Select a hostile vessel')
 if(kind==='Move'){
  if(!mark)return block('Mark a destination on open water')
  plan.paths={}
  for(const s of ships){
   const path=passage(g.ports,s,fleetMark(flagship(g),mark,ships,ships.indexOf(s)))
   if(!path)return block('No safe route to this mark for '+s.name)
   plan.paths[s.id]=path.points
  }
 }
 if(!expeditions.includes(kind))return plan
 if(!port)return block('Choose a port first')
 if(offensive.includes(kind)&&(!hostile(g,port)||port.owned))return block('Attack requires a hostile port · check Factions')
 if(['Defend','Patrol'].includes(kind)&&hostile(g,port))return block('Choose a friendly or neutral port to defend')
 if(kind==='Bombard'&&port.fort<=0)return block('The batteries are already down')
 if(kind==='Scout'&&!cap)return block('Commission a captain to send a scouting report')
 if(['Land','Invade'].includes(kind)){
  const available=ships.filter(s=>complement(s)>(s.boatsLost||0))
  if(!available.length)return block('No serviceable boats remain')
  if(!assessment(available).troops)return block('No landing troops · leave four hands aboard and check duties')
  if(opts.flank!==false&&!beachLane(port))return block('Beach blocked · choose the main approach')
  plan.beach=opts.flank===false?'Main approach':headland(port).beach
 }
 const route=planPassage(g,ships,port,kind,{...opts,flank:!!plan.beach&&opts.flank!==false})
 if(route.error)return block(route.error)
 const chance=cap&&knownPort(g,port)&&offensive.includes(kind)?estimate(g,cap,kind,port).chance:null
 return {...plan,...route,chance,fallback:flagship(g).name}
}
// Re-evaluate both the selected hulls and the target at commit time. No
// changes (including mission release) happen while inspecting a route.
export function sendOrder(g,rows,seen,note){
 const next=prepareOrder(g,rows,seen.kind,seen)
 if(next.error)return next.error
 if(next.roster.join()!==seen.roster.join()||seen.authority!==next.authority)return 'The squadron changed · review the order again'
 const {port,mark,kind,target,paths,radius,pursuit,flank,hold}=next
 const cap=rows.length===1?rows[0].captain:null
 const ships=rows.flatMap(r=>r.ships).filter(s=>s.id!==g.flag)
 for(const r of rows)if(r.captain){
  r.captain.volunteer=false
  if(r.captain.mission)conclude(g,r.captain,'Recalled',note)
 }
 // A selected division can be detached without cancelling the rest of
 // the captain's order or counting the reassigned ships as casualties.
 for(const r of rows)if(r.partial?.mission){
  const m=r.partial.mission
  const leaving=r.ships.filter(s=>s.campaignOrder===m.token)
  m.ships=m.ships.filter(id=>!leaving.some(s=>s.id===id))
  m.men=Math.max(0,m.men-leaving.reduce((n,s)=>n+s.crew+(s.assault||0)+(s.musketeers||0),0))
  for(const s of leaving)resetTactics(s)
  if(!m.ships.length)conclude(g,r.partial,'Recalled',note)
 }
 const campaign=cap&&expeditions.includes(kind)&&kind!=='Land'
 let message
 if(campaign){
  message=dispatch(g,cap,kind,port.id,next)
  if(!cap.mission)return message
 }else if(expeditions.includes(kind)){
  for(const s of ships){
   release(g,s);resetTactics(s);s.patrol=port.id
   s.mission=kind==='Invade'?'Siege':'Patrol'
   if(kind==='Bombard'||kind==='Blockade')s.task=kind
   if(kind==='Salvage')s.search={x:port.x,z:port.z,until:g.t+next.eta*2+120}
   if(kind==='Land')s.landing={port:port.id,left:assessment([s]).troops,chart:true}
  }
  message=kind+' · '+port.name
 }else if(kind==='Loot'){
  for(const s of ships)message=issue(g,'Loot',s.id)
 }else{
  if(target)g.target=target.id
  if(kind==='Protect')g.ward=g.flag
  message=assign(g,kind==='Recall'?'Follow':kind,release,mark,false,ships)
 }
 for(const s of ships){
  if(paths)s.passage=paths[s.id].map(p=>({...p}))
  if(kind==='Invade')s.assaultPlan={stage:{...paths[s.id].at(-1)},flank,hold}
  if(flank)s.flankPort=port.id
  if(kind==='Defend')s.guardStation={port:port.id,radius,pursuit}
 }
 return message
}
