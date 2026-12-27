import {active,flagship,hostile,pier,dist,speed,bearing} from './voyage.js'
import {conclude,dispatch,estimate,squadron,eligible} from './campaign.js'
import {assign,resetTactics,fleetMark,fleetSpacing} from './tactics.js'
import {release,issue} from './command.js'
import {assessment,knownPort,roster,selection,hullCount} from './flotillas.js'
import {planPassage,passage,harborRoute} from './passage.js'
import {headland,beachPoint} from './headlands.js'
import {ground} from './islands.js'
import {complement} from './shore-war.js'

export const expeditions=['Invade','Defend','Patrol','Scout','Bombard','Blockade','Salvage','Land']
const offensive=['Invade','Bombard','Blockade','Land']
const requiresTarget=['Port','Starboard','Focus','Attack','Grapple','Capture','Raid','Assault','Screen']
export const signalRange=500
export function availableShips(g,rows,nearby=false){
 const f=flagship(g),ids=new Set()
 for(const r of rows)for(const s of r.ships){
  if(eligible(s,g)&&(!nearby||dist(s,f)<=signalRange))ids.add(s.id)
 }
 return ids
}
export function generalAttack(g,picked,note){
 const explicit=picked.some(r=>!r.lead&&r.ships.length)
 const rows=explicit?picked:roster(g)
 const f=flagship(g),ids=new Set()
 for(const r of rows)for(const s of r.ships){
  if(!eligible(s,g))continue
  // A local blanket signal must not strip an island's patrol or convoy.
  if(!explicit&&(dist(f,s)>signalRange||s.campaignOrder||s.guardStation||s.siegeCall||
   s.task==='Protect'||['Trade','Siege','Patrol'].includes(s.mission)))continue
  ids.add(s.id)
 }
 if(!ids.size)return 'No free escorts · select ships to redirect them'
 const group=selection(rows,new Set(rows.filter(r=>r.ships.length).map(r=>r.key)),ids)
 const plan=prepareOrder(g,group,'Free')
 if(plan.error)return plan.error
 sendOrder(g,group,plan,note)
 return 'General attack · '+hullCount(ids.size)+' breaking formation'
}
export function followNearby(g,note){
 const rows=roster(g),ids=availableShips(g,rows,true)
 if(!ids.size)return 'No available escorts within '+signalRange+' m'
 const group=selection(rows,new Set(rows.map(r=>r.key)),ids).filter(r=>r.ships.length)
 const plan=prepareOrder(g,group,'Follow')
 return plan.error||sendOrder(g,group,plan,note)
}
export function beachLane(p,index=0){
 const b=beachPoint(p,index)
 return ground(p,b.x,b.z)!=null?b:null
}
// Plot to the edge of the engagement, leaving the moving contact to
// the helm. A guard against a quay may only be reachable from one side.
function approachShip(g,f,ship){
 const heading=bearing(f,ship),range=Math.min(195,dist(f,ship))
 for(const turn of [0,.78,-.78,1.57,-1.57,2.36,-2.36,Math.PI]){
  const a=heading+turn
  const route=passage(g.ports,f,{x:ship.x+Math.sin(a)*range,z:ship.z+Math.cos(a)*range})
  if(route)return route
 }
}
export function prepareOrder(g,rows,kind,{port,mark,target,...opts}={}){
 const cap=rows.length===1?rows[0].captain:null
 const ships=rows.flatMap(r=>r.ships).filter(s=>kind==='Move'||s.id!==g.flag)
 const roster=ships.map(s=>s.id)
 const risk=rows.some(r=>r.captain?.mission||r.partial?.mission)
 const authority=ships.map(s=>[s.commodore??'',s.campaignOrder??''].join('/')).join(',')
 const plan={kind,port,mark,target,roster,risk,authority,hold:opts.hold!==false,fast:!!opts.fast}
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
 if(ships.some(s=>s.faction||!active(s)||!s.crew||s.moored||s.detached||g.captains&&(s.owner??0)!==g.seat))return block('A ship is lost, uncrewed or unavailable')
 if(kind==='Recall')return plan
 if(ships.some(s=>s.landing||s.freight))return block('Recall the landing party or trader before rerouting')
 if(requiresTarget.includes(kind)&&(!active(target||{})||!hostile(g,target)))return block('Select a hostile vessel')
 if(kind==='Move'){
  const f=flagship(g),escorts=ships.filter(s=>s!==f)
  let intercept
  if(target){
   if(!active(target)||!hostile(g,target))return block('Target lost')
   if(!ships.includes(f))return block('Select the flagship to approach a ship')
   intercept=approachShip(g,f,target)
   if(!intercept)return block('No safe approach to '+target.name)
   plan.mark=mark=intercept.points.at(-1)
  }
  if(!mark&&!port)return block('Mark a destination on open water')
  plan.paths={};plan.eta=0;plan.distance=0
  const withFlag=ships.includes(f),spacing=fleetSpacing(ships)
  const heading=target?{a:bearing(mark,target)}:f
  let slot=0
  for(const s of ships){
   // The pier has its own dredged approach in navigate(). Other ships
   // wait offshore, leaving a clear lane for the player to dock.
   let path
   if(s===f&&intercept)path=intercept
   else if(s===f&&port){
    const end=pier(port)
    path={points:[end],length:dist(s,end)}
   }else if(port)path=harborRoute(g.ports,port,s,slot++,escorts.length)
   else path=passage(g.ports,s,s===f?mark:fleetMark(heading,mark,escorts,slot++,spacing,withFlag))
   if(!path)return block('No safe route to this mark for '+s.name)
   plan.paths[s.id]=path.points
   plan.distance=Math.max(plan.distance,path.length)
   plan.eta=Math.max(plan.eta,Math.ceil(path.length/Math.max(.5,speed(s)*.8)))
  }
  return plan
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
 for(const r of rows)if(r.captain&&r.ships.length){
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
 // Each whole squadron keeps its own permanent mission and recall
 // token. A partial squadron gets orders only on its selected hulls.
 const captains=rows.filter(r=>r.captain&&r.ships.length).map(r=>r.captain)
 const campaign=cap&&expeditions.includes(kind)&&kind!=='Land'
 let message
 if(kind==='Defend'||captains.length&&rows.length>1&&['Invade','Bombard','Blockade','Patrol'].includes(kind)){
  const assigned=new Set()
  for(const a of captains){
   const response=dispatch(g,a,kind,port.id,next)
   if(!a.mission)return response
   for(const id of a.mission.ships)assigned.add(id)
  }
  for(const s of ships)if(!assigned.has(s.id)){
   release(g,s);resetTactics(s);s.patrol=port.id;s.mission=kind==='Invade'?'Siege':'Patrol'
   if(kind==='Bombard'||kind==='Blockade')s.task=kind
  }
  message=kind==='Defend'?'Defending '+port.name+' · '+hullCount(ships.length)+' until recalled':kind+' · '+port.name
 }else if(campaign){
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
 }else if(kind==='Move'){
  const f=flagship(g)
  const name=port?.name||target?.name||'Chart mark'
  if(ships.length)assign(g,'Move',release,mark||port,false,ships)
  if(paths[f.id]){
   const via=paths[f.id].slice()
   g.course={...via.pop(),name,via}
   if(target)Object.assign(g.course,{hunt:target.id,x:target.x,z:target.z})
   if(port){g.course.portId=port.id;g.route=port.id}
   else if(next.fast)g.course.departing=true
   g.fast=next.fast
  }
  message=(next.fast?'Fast travel':'Travel')+' · '+hullCount(next.roster.length)+' · '+name
 }else{
  if(target)g.target=target.id
  if(kind==='Protect')g.ward=g.flag
  message=assign(g,kind==='Recall'?'Follow':kind,release,mark,false,ships)
 }
 for(const s of ships){
  if(paths){
   s.passage=paths[s.id].map(p=>({...p}))
   if(next.fast)s.fastPassage=true
   if(kind==='Move'){
    s.station={...s.passage.at(-1)}
    if(target)Object.assign(s.station,{approach:target.id,dx:s.station.x-target.x,dz:s.station.z-target.z})
   }
  }
  if(kind==='Invade')s.assaultPlan={stage:{...paths[s.id].at(-1)},flank,hold}
  if(flank)s.flankPort=port.id
  if(kind==='Defend')s.guardStation={port:port.id,radius,pursuit}
 }
 return message
}
