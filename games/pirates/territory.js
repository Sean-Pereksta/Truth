import {active,dist,goods,hostile} from './voyage.js'
import {territoryIncome} from './empire.js'
import {badge,portBadge} from './ship-plate.js'
import {province,fleetPlan} from './campaign.js'
import {projects,duties,standing,delegated,projectPhase,progress} from './development.js'
import {freightFee,partners,merchantShips,quote,outbound} from './shipping.js'
import {safe} from './chart-cards.js'

const fmt=n=>Math.round(n).toLocaleString('en-US')
const button=(what,label,style='',off=false)=>'<button data-do="'+what+'" class="'+style+'"'+(off?' disabled':'')+'>'+label+'</button>'
const local=(key,label,style,off)=>button('council:'+key,label,style,off)
const visit=(p,k,label)=>local('harbor:'+p.id+':'+k,label)
export const defendButton=(p,urgent=false)=>button('muster:Defend:'+p.id,badge('fort')+'Call to defend',urgent?'distress':'')
const progressBar=p=>'<div class="land-progress"><i style="width:'+progress(p)+'%"></i></div>'
export const filters=['All islands','At risk','Building','At sea','No governor','Fleet orders']
const underAttack=(g,p)=>p.alarm?.until>g.t||p.occupation||g.ships.some(s=>s.raid===p.id&&active(s)&&hostile(g,s)&&dist(s,p)<(standing(p,1)?850:500))
export function territory(g,v,ports){
 const traffic=merchantShips(g),routes=new Map(traffic.map(s=>[s.consignment.from,s]))
 const ledger=ports.map(p=>{
  const gov=province(p),income=territoryIncome(g,p),s=routes.get(p.id),raid=!!underAttack(g,p)
  const risk=raid||p.fort<50||p.stock[13]<4
  return {p,gov,income,s,raid,risk}
 }).sort((a,b)=>Number(b.raid)-Number(a.raid)||Number(b.risk)-Number(a.risk)||b.income-a.income)
 const matches=r=>[true,r.risk,!!r.p.project||!!r.p.yard?.length,!!r.s,!r.gov.governor,delegated(r.gov,'fleet')]
 const index=v.filter||0
 const shown=ledger.filter(r=>matches(r)[index])
 const total=ledger.reduce((n,r)=>n+r.income,0)
 const cargo=ledger.reduce((n,r)=>n+(r.s?.consignment.value||0),0)
 const hot=ledger.filter(r=>r.raid).length
 const summary=(icon,n,label)=>'<div>'+badge(icon)+'<span><b>'+n+'</b><small>'+label+'</small></span></div>'
 function row({p,gov,income,s,raid,risk}){
  const job=p.project,packet=s?.consignment
  const fleet=delegated(gov,'fleet')&&fleetPlan(g,p)
  const order=fleet?'Fleet · '+fleet.live+' / '+fleet.target+(fleet.queued?' + '+fleet.queued+' building':''):'Plan fleet'
  const manage=gov.governor?local('fleetPlan:'+p.id,order,'land-office'):local('harbor:'+p.id+':governor','Appoint governor','land-office')
  const state=raid?'Under attack':p.fort<50?'Fort damaged':p.stock[13]<4?'Food low':gov.governor?gov.governor:'No governor'
  const trade=packet?'To '+g.ports[packet.to].name+' · '+fmt(packet.value)+' g':'Open trade route'
  return '<div class="island-row'+(raid?' attacked':'')+'">'+
   '<div class="land-title">'+portBadge(p)+'<div><small>'+safe(g.regions[p.region].name)+' · Tier '+p.level+'</small><strong>'+safe(p.name)+'</strong>'+
    '<span class="'+(risk?'at-risk':'')+'">'+safe(state)+'</span>'+manage+'</div></div>'+
   '<div class="land-figures"><b>'+fmt(income)+' g <small>/ min</small></b><span>Fort '+Math.ceil(p.fort)+'% · '+fmt(gov.people)+' residents</span>'+
    '<span>'+fmt(p.guardBonus||0)+' reserves · '+p.stock[13]+' food</span>'+
    (p.yard?.length?'<span>'+p.yard.length+' ship'+(p.yard.length>1?'s':'')+' building</span>':'')+'</div>'+
   '<div class="land-routes">'+visit(p,'works',badge('mallet')+(job?projects[job.index].name+' · '+progress(p)+'%':'Construction'))+
    (job?progressBar(p):'')+visit(p,'shipping',badge('sails')+safe(trade))+'</div>'+
   '<div class="land-buttons">'+visit(p,'economy','Manage')+defendButton(p,raid)+'</div></div>'
 }
 return '<div class="territory"><div class="estate-head"><div><small>Island council</small><strong>Territory overview</strong></div>'+
  summary('island',ledger.length,'Islands')+summary('coins',fmt(total)+' g','Per minute')+
  summary('sails',fmt(cargo)+' g','In transit')+summary('fort',hot,'Under attack')+'</div>'+
  '<div class="land-filter">'+filters.map((label,i)=>local('filter:'+i,label+' <b>'+ledger.filter(r=>matches(r)[i]).length+'</b>',index===i?'active':'')).join('')+'</div>'+
  (shown.length?shown.map(row).join(''):'<p>No islands in this view.</p>')+'</div>'
}
export function buildingPane(g,p){
 const job=p.project
 return (job?'<div class="cc-item"><div><b>'+projects[job.index].name+' · '+projectPhase(p)+'</b>'+progressBar(p)+'</div><strong>'+progress(p)+'%</strong></div>':'')+
 '<h3>Waterfront construction</h3>'+projects.map((spec,i)=>{
  const built=p.estates?.[i],active=job?.index===i
  const status=standing(p,i)?'In service':active?'Building':built?'Needs repair':'Build · '+fmt(spec.price)+' g'
  const time=Math.ceil(spec.seconds/(p.province?.governor==='Shipwright'?1.25:1))
  return '<div class="cc-item waterfront-work">'+badge(spec.icon)+'<div><b>'+spec.name+(built?'':' · '+time+' s')+'</b><small>'+spec.effect+'</small></div>'+
   (built&&!standing(p,i)?visit(p,'defenses',status):
    local('project:'+i,status,built?'active':'gold',built||!!job||g.gold<spec.price))+'</div>'
 }).join('')+'<p>Crews build one site at a time while the clock runs. Repair damaged sites in Defenses.</p>'
}
export function routePane(g,p){
 const s=outbound(g,p),routes=partners(g,p),q=quote(g,p),packet=s?.consignment
 const candidates=routes.slice(0,6)
 if(q&&!candidates.includes(q.port))candidates.push(q.port)
 const loading=Math.max(0,Math.ceil((p.nextSailing||0)-g.t))
 const protect=standing(p,2)?'Guard sloop assigned':standing(p,1)?'Reinforced merchant hull':'Unescorted'
 const on=packet&&g.ships.some(b=>b.id===packet.guard&&active(b))
 const label=loading?'Loading · '+loading+' s':'Dispatch · '+freightFee+' g'
 return '<h3>Merchant shipping</h3>'+
  (packet?'<div class="cc-item waterfront-work">'+badge('sails')+'<div><b>At sea · '+safe(g.ports[packet.to].name)+'</b><small>'+
   packet.crates+' '+goods[packet.product]+' · '+Math.round(s.hp*100/s.max)+'% hull · '+(on?'Escorted':'Unescorted')+' · '+fmt(packet.value)+' g on arrival</small></div>'+
   button('shipment:'+s.id,'Track on map','gold')+'</div>':'')+
  (q?'<h3>Destination</h3><div class="cc-buttons">'+candidates.map(dest=>local('route:'+dest.id,safe(dest.name)+' · '+Math.round(dist(p,dest))+' m',q.port===dest?'active':'')).join('')+
  '</div><div class="cc-item waterfront-work">'+badge('chest')+'<div><b>'+q.crates+' '+goods[q.product]+' → '+safe(q.port.name)+'</b><small>'+
   (q.crates<6?'Waiting for a surplus of at least 6 crates':fmt(q.value)+' g on delivery · '+fmt(q.value-freightFee)+' g profit · '+protect)+'</small></div>'+
  local('ship',packet?'At sea':label,'gold',!!packet||!!loading||g.gold<freightFee||q.crates<6)+'</div>':'<p>No friendly ports in reach.</p>')+
  '<p>Delivered to date · '+fmt(p.freightIncome||0)+' g. A lost vessel earns nothing. Look for gold merchant pennants on the map to raid hostile cargo.</p>'+
  '<div class="cc-buttons">'+visit(p,'works',badge('fort')+'Build protection')+visit(p,'governor',badge('crown')+'Delegate shipments')+defendButton(p)+'</div>'
}
export function delegatedPane(p,v){
 return '<h3>Governor’s duties</h3>'+duties.map(([name,label,detail],i)=>{
  const on=delegated(v,name)
  return '<div class="cc-item"><div><b>'+label+'</b><small>'+detail+'</small></div>'+
   '<div class="cc-buttons">'+(name==='fleet'?local('fleetPlan:'+p.id,'Plan fleet'):'')+
   local('duty:'+i,on?'Delegated':'Manual',on?'active':'',!v.governor||v.autonomy==='Manual')+'</div></div>'
 }).join('')+'<p>Last review · '+fmt(v.lastSpend||0)+' g spent. Fees and projects share the spending cap and the protected gold reserve.</p>'
}
