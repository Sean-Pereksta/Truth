import {active,classes,clamp,dist,enemy,flagship,fleet,hostile,houses,speed} from './voyage.js'
import {guards} from './empire.js'
import {delegated,nextProject,projects,standing,startBuilding} from './development.js'
import {freightFee,sendShipment} from './shipping.js'
import {charterFleet,charterQuote,purchase,rebuildCost,yardTier} from './harbor.js'
import {resetTactics} from './tactics.js'
import {distress,gunsReady,privateerTick} from './privateering.js'
import {council,dispatchLog,foreignShipyards,infamy,settleWarrants,warrantShips,recordImpact} from './notoriety.js'

export const policies=['Balanced','Defensive','Expansionist','Commerce','Anti-piracy','Isolationist']
export const governorships=[
 ['Merchant','24% more revenue and faster wealth growth'],
 ['Marshal','Trains garrison reserves and restores public order'],
 ['Shipwright','20% faster builds and extra timber'],
 ['Steward','Protects food stocks and raises happiness']
]
export const candidates=[
 ['Mara Thorn','Tactician',88,78,82,30],
 ['Edwin Locke','Cautious',78,72,95,52],
 ['Ana Reyes','Aggressive',83,97,62,14],
 ['Corin Bell','Merchant',96,58,87,40],
 ['Nell Pike','Privateer',90,91,70,23],
 ['Cyrus Vale','Veteran',80,90,95,34]
]
export const ranks=['Captain','Senior Captain','Commodore','Rear Admiral','Vice Admiral','Admiral','Grand Admiral']
export const slots=a=>[1,3,6,12,20,35,60][a.rank]
export const templates=[
 ['Coastal patrol',[2,2,2]],
 ['Merchant escort',[5,5,10]],
 ['Raiding party',[5,5,5,5,10,10]],
 ['Invasion fleet',[8,8,8,10,10,10,10,13,13]],
 ['Siege fleet',[12,12,12,12,9,9,9,9]],
 ['Grand armada',[17,17,16,16,16,16,16,16,10,10,10,10,10,10,10,10]],
 ['Recovery fleet',[8,8,8,4,4]]
]
export const missions={
 Invade:'Defeat the guard fleet, send boats and raise your flag.',
 Bombard:'Break the coastal guns, then withdraw.',
 Blockade:'Keep the approaches under guard for 90 seconds.',
 Patrol:'Defend the port for 90 seconds.',
 Defend:'Maintain a patrol until recalled. Break off pursuit beyond the perimeter.',
 Scout:'Reach the coast and report on defenses.',
 Trade:'Collect a shipment and deliver it for profit.',
 Salvage:'Collect floating treasure in these waters.',
 Hunt:'Intercept a wanted squadron and claim its bounty.'
}
// Each commission belongs to one court. Reserve it for the squadron on
// dispatch. If the order is recalled, another officer may still accept.
export function contracts(g){
 const c=council(g)
 const live=q=>q.deadline>g.t&&!hostile(g,{faction:q.flag})&&
  (q.kind==='Hunt'?c.warrants.some(w=>w.id===q.target&&hostile(g,w)&&warrantShips(g,w).length):
   q.kind==='Trade'?g.ports[q.target].faction===q.flag:
   q.kind==='Patrol'?g.ports[q.target].owned:hostile(g,g.ports[q.target]))
 if(!c.contracts||g.t>=c.renew){
  c.renew=g.t+300
  const nearest=where=>g.ports.filter(where).sort((a,b)=>dist(a,flagship(g))-dist(b,flagship(g)))[0]
  const market=nearest(p=>p.faction&&!hostile(g,p))
  const frontier=nearest(p=>hostile(g,p)&&p.fort>0)
  const defense=nearest(p=>p.owned&&p.alarm?.until>g.t)||nearest(p=>p.owned)
  const w=c.warrants.find(w=>hostile(g,w)&&warrantShips(g,w).length)
  c.contracts=[]
  function offer(flag,kind,target,coins){
   if(!target)return
   const issuer=flag?houses[flag]:'Free Captains'
   const deadline=g.t+Math.max(240,Math.round(dist(flagship(g),kind==='Hunt'?warrantShips(g,target)[0]:target)/6)+180)
   c.contracts.push({id:++c.serial,issuer,flag,kind,name:target.name,target:target.id,coins,deadline})
  }
  offer(market?.faction,'Trade',market,330)
  offer(0,'Patrol',defense,450)
  offer(g.league||0,'Invade',frontier,950+175*(frontier?.level||0))
  offer(g.league||0,'Hunt',w,700)
 }
 return c.contracts.filter(live)
}
export function acceptContract(g,a,id){
 const c=council(g),q=contracts(g).find(v=>v.id===id)
 if(!q||a.mission)return 'Assignment no longer available'
 const result=dispatch(g,a,q.kind,q.target)
 if(a.mission){
  a.mission.contract=q
  c.contracts=c.contracts.filter(v=>v!==q)
 }
 return result
}
export const squadron=(g,a)=>g.ships.filter(s=>s.commodore===a.id&&!s.faction&&active(s)&&s.id!==g.flag)
export const reserved=(g,a)=>g.ports.reduce((n,p)=>n+(p.yard?.filter(job=>job.officer===a.id).length||0),0)
export const passengers=s=>s.crew+(s.musketeers||0)+(s.assault||0)
export const hands=ships=>ships.reduce((n,s)=>n+passengers(s),0)
export const province=p=>{
 const founding=300+160*p.level
 return p.province??={founding,people:founding,order:75,loyalty:70,happiness:70,wealth:50,
  tax:1,budget:0,guardGoal:20,reserve:2000,autonomy:'Manual',governor:null}
}
export const eligible=(s,g)=>s&&(!g.captains||s.owner===g.seat)&&!s.faction&&active(s)&&s.id!==g.flag&&s.crew>0&&!s.detached&&!s.consignment&&!s.convoyGuard&&!s.moored&&!s.landing&&!s.freight
export function recruit(g,i){
 const c=council(g),offer=candidates[i]
 if(!offer||c.captains.some(a=>a.id===i)||!Number.isInteger(i))return 'Officer unavailable'
 const [name,trait,navigation,gunnery,discipline,retreat]=offer
 if(g.gold<400)return 'Commission requires 400 g'
 g.gold-=400
 c.captains.push({id:i,name,trait,navigation,gunnery,discipline,retreat,rank:1,xp:0,infamy:0,wins:0,volunteer:false})
 return name+' commissioned'
}
// A two-player voyage shares the admiralty and gold, but a squadron
// cannot take orders from two helms. Include ships yet to be launched.
export const canCommand=(g,a)=>!g.captains||(
 (a.mission?.owner==null||a.mission.owner===g.seat)&&
 squadron(g,a).every(s=>(s.owner??0)===g.seat)&&
 !g.ports.some(p=>p.yard?.some(j=>j.officer===a.id&&(j.owner??0)!==g.seat)))
export function attach(g,a,id){
 const s=g.ships.find(s=>s.id===id)
 if(!eligible(s,g)||a.mission||s.campaignOrder)return 'Vessel on duty or unavailable'
 if(s.commodore===a.id){delete s.commodore;return 'Vessel released'}
 if(s.commodore!=null)return 'Already serving another commander'
 if(!canCommand(g,a))return 'Another player commands this squadron'
 if(squadron(g,a).length+reserved(g,a)>=slots(a))return 'Command full · promote the captain or release a vessel'
 s.commodore=a.id
 return s.name+' now serves '+a.name
}
export function build(g,p,kinds,a){
 if(a&&!canCommand(g,a))return 'Another player commands this squadron'
 if(a&&squadron(g,a).length+reserved(g,a)+kinds.length>slots(a))return 'Not enough command slots'
 if(!charterFleet(g,p,kinds,a?.id))return 'Check funds, shipyard tier and queue space'
 return kinds.length+' hulls ordered at '+p.name
}

// A target counts live ships and all outstanding orders across our islands.
// Manual orders always keep their berth, including during a change of plan.
export function fleetPlan(g,p){
 const v=province(p),kind=v.fleetKind??2,goal=v.fleetGoal??3
 const helm=g.captains?.[v.fleetOwner]||g
 const officer=council(g).captains.find(a=>a.id===v.fleetOfficer)
 const live=officer?squadron(helm,officer).length:fleet(helm).filter(s=>active(s)&&s.id!==helm.flag).length
 const queued=officer?reserved(helm,officer):g.ports.reduce((n,h)=>n+(h.yard?.filter(j=>j.owner===helm.seat||helm.seat==null).length||0),0)
 const tier=yardTier(kind),order=charterQuote(helm,p,[kind])
 const total=order?.total??classes[kind]?.cost
 const target=Math.min(goal,officer?slots(officer):60)
 const reason=!v.governor?'Appoint a governor':!delegated(v,'fleet')?'Awaiting authorization':
  v.fleetOfficer!=null&&!officer?'Select a captain':officer&&!canCommand(helm,officer)?'Another player commands this squadron':
  live+queued>=target?'Target met':
  p.alarm?.until>g.t||p.battle||p.occupation?'Harbor under attack':
  p.yard?.length?'Yard busy':tier>p.level?'Requires tier '+tier:!order?'Yard unavailable':
  total>v.budget?'Raise the spending cap':total>g.gold-v.reserve?'Protecting gold reserve':''
 return {kind,officer,live,queued,target,total,reason}
}
function commission(g,p,cash){
 const v=province(p)
 if(!delegated(v,'fleet')||p.yard?.length)return false
 const {kind,officer,total,reason}=fleetPlan(g,p)
 const helm=g.captains?.[v.fleetOwner]||g
 if(reason||total>cash||!charterFleet(helm,p,[kind],officer?.id))return false
 const job=p.yard[0]
 job.governor=true
 job.follow=!officer
 v.commissioned=(v.commissioned||0)+1
 v.lastOrder={kind,paid:job.paid,at:g.t,officer:officer?.name}
 dispatchLog(g,p.name+' · '+classes[kind].name+' commissioned',v.governor+' spent '+total+' g · '+(officer?.name||'Flagship escort'),null,p.id)
 return true
}
const bounded=n=>clamp(n,0,100)
function develop(g,p){
 const v=province(p),marshal=v.governor==='Marshal',steward=v.governor==='Steward'
 if(standing(p,3))p.stock[13]=Math.min(90,p.stock[13]+6)
 const short=p.stock[13]<4
 const food=Math.min(p.stock[13],Math.max(1,Math.ceil(v.people/440)))
 p.stock[13]-=food
 if(steward)p.stock[13]=Math.min(90,p.stock[13]+4)
 const pressure=p.alarm?.until>g.t?9:0
 v.happiness=bounded(v.happiness+[5,1,-5][v.tax]+(steward?3:0)-(short?5:0)-pressure)
 v.loyalty=bounded(v.loyalty+(v.happiness>65?2:v.happiness<42?-4:0)-Math.floor(pressure/3))
 v.order=bounded(v.order+(marshal?4:0)+((p.guardBonus||0)>=20?2:0)+(v.loyalty>50?1:-4)-pressure)
 v.wealth=bounded(v.wealth+(v.governor==='Merchant'?3:0)+(p.policy==='Trade'?2:0)+(v.order<40?-5:0)-v.tax)
 v.people=clamp(v.people+Math.round((v.happiness-45)/6)-(short?10:0),Math.floor(v.founding*.35),v.founding*2)
 if(v.governor==='Shipwright')g.wood+=2
 if(marshal&&p.fort>0&&(p.guardBonus||0)<v.guardGoal)p.guardBonus=(p.guardBonus||0)+1
 if(!v.governor||v.autonomy==='Manual')return
 const c=council(g),cash=Math.max(0,Math.min(v.budget,g.gold-v.reserve))
 const defensive=c.priority==='Defensive'||marshal||pressure
 const cost=rebuildCost(p),tier=300+250*p.level
 const guards=(p.guardBonus||0)<Math.min(150,v.guardGoal)
 const build=delegated(v,'construction'),site=build?nextProject(p,cash):-1
 const request=delegated(v,'repairs')&&cost&&cost<=cash&&(defensive||p.fort<50||v.duties?.repairs)?'rebuild':
   delegated(v,'guards')&&guards&&cash>=650&&(defensive||v.autonomy==='Full'||v.duties?.guards)?'guard':
   site>=0?'build':
   build&&p.level<5&&cash>=tier?'expand':null
 const before=g.gold
 // Prioritize urgent defenses, then the fleet, then peaceful development.
 const military=request==='guard'||request==='rebuild'
 function doWorks(){
  const funds=g.gold
  const detail=request==='build'?startBuilding(g,p,site):purchase(g,p,request)
  if(g.gold<funds)dispatchLog(g,p.name+' · '+detail,(funds-g.gold)+' g spent by the governor',null,p.id)
 }
 if(military)doWorks()
 if(!pressure)commission(g,p,cash-(before-g.gold))
 if(request&&!military&&(request==='build'?projects[site].price:tier)<=cash-(before-g.gold))doWorks()
 // Ship orders, sailing fees and works share one spending ceiling and gold reserve.
 if(!pressure&&delegated(v,'shipping')&&cash-(before-g.gold)>=freightFee)sendShipment(g,p)
 v.lastSpend=before-g.gold
 if(v.autonomy==='Full'&&!pressure)p.policy=defensive?'Defence':v.governor==='Shipwright'?'Industry':'Trade'
}
function maintain(g,p){
 const plan=p.replacements
 if(!plan||!p.owned||hostile(g,p)||p.yard?.length)return
 const a=council(g).captains.find(a=>a.id===plan.officer)
 if(!a||!canCommand(g,a)||squadron(g,a).length+reserved(g,a)>=slots(a))return
 const roster=squadron(g,a).map(s=>s.kind)
 for(const port of g.ports)for(const job of port.yard||[])if(job.officer===a.id)roster.push(job.kind)
 for(const kind of plan.kinds){
  const index=roster.indexOf(kind)
  if(index>=0){roster.splice(index,1);continue}
  const q=charterQuote(g,p,[kind])
  if(q&&q.total<=plan.budget&&g.gold-q.total>=province(p).reserve&&charterFleet(g,p,[kind],a.id)){
   plan.budget-=q.total
   dispatchLog(g,'Replacement · '+classes[kind].name,p.name+' · '+q.total+' g for '+a.name,null,p.id)
  }
  break
 }
}
export function homePort(g,ships,except){
 const location=ships[0]||flagship(g)
 return g.ports.filter(p=>!hostile(g,p)&&p!==except).sort((a,b)=>dist(a,location)-dist(b,location))[0]
}
export function estimate(g,a,kind,p){
 const ships=squadron(g,a)
 const strength=ships.reduce((n,s)=>n+(s.guns+passengers(s)*.56+8)*clamp(s.hp/s.max),0)
 const threat=p.fort!=null&&hostile(g,p)?p.level*24+p.fort*.65+(p.guardBonus||0)+guards(g,p).reduce((n,s)=>n+s.guns,0):p.guns||1
 const power=strength*(a.gunnery+a.discipline)/150
 const chance=Math.round(100*clamp(power/(threat+power)*1.42,.04,.97))
 const eta=Math.ceil(Math.max(0,...ships.map(s=>dist(s,p)/Math.max(1,speed(s)*.8))))
 return {chance,eta}
}
const offensive=new Set(['Invade','Bombard','Blockade'])
// Unlike a warrant, this standing order chooses a fresh prize after
// each collection. Validate the whole squadron before replacing orders.
export function huntForGold(g,a,note){
 const c=council(g)
 if(!a||!c.captains.includes(a))return 'Captain unavailable'
 const ships=squadron(g,a)
 if(g.link||!ships.length||!ships.every(s=>eligible(s,g)))return 'Assign an available squadron first'
 if(!g.war.length)return 'No hostile factions to hunt'
 if(!ships.some(gunsReady))return 'Release the gun batteries before hunting'
 if(ships.some(distress)||ships.reduce((n,s)=>n+s.hp/s.max,0)*100<ships.length*a.retreat)
  return 'Repair the squadron before hunting'
 if(a.mission?.kind==='Privateer')return a.name+' is already hunting'
 if(a.mission)conclude(g,a,'Recalled',note)
 a.volunteer=false
 const m=a.mission={kind:'Privateer',token:++c.serial,owner:g.seat,ships:ships.map(s=>s.id),
  started:g.t,name:'Open water',phase:'Searching',men:hands(ships),kills:0,recovered:0}
 for(const s of ships){
  resetTactics(s);s.campaignOrder=m.token;s.mission='Follow';s.task='Disengage'
 }
 privateerTick(g,a,ships,note)
 const title=a.name+' · Hunt for gold'
 dispatchLog(g,title,m.phase+' · '+m.name+' · '+ships.length+(ships.length===1?' ship':' ships'))
 return title+' · '+(m.target==null?'Searching for isolated enemies':m.name)
}
export function dispatch(g,a,kind,id,plan={}){
 const c=council(g),ships=squadron(g,a)
 if(!Object.hasOwn(missions,kind)||a.mission||!ships.length||!ships.every(s=>eligible(s,g)))return 'Assign an available squadron first'
 const warrant=kind==='Hunt'&&c.warrants.find(w=>w.id===id)
 const target=warrant&&warrantShips(g,warrant)[0]
 const p=kind==='Hunt'?target:g.ports[id]
 if(!p||kind==='Hunt'&&!hostile(g,p)||offensive.has(kind)&&(!hostile(g,p)||p.owned)||
   ['Patrol','Trade','Defend'].includes(kind)&&hostile(g,p))return 'Invalid destination for this mission'
 if(kind==='Bombard'&&!p.fort)return 'Defenses are already down'
 const home=homePort(g,ships,kind==='Trade'?p:null)
 if(!home&&kind==='Trade')return 'No other friendly trading partner'
 const {eta}=estimate(g,a,kind,p)
 const m=a.mission={token:++c.serial,owner:g.seat,kind,name:warrant?.name||p.name,started:g.t,
  home:home?.id,port:warrant?null:id,warrant:warrant?.id,deadline:g.t+Math.max(480,3*eta+240),
  ships:ships.map(s=>s.id),men:hands(ships),earned:0,kills:0,phase:'Under way'}
 if(kind==='Defend'){
  m.radius=clamp(plan.radius||320,200,1000)
  m.pursuit=clamp(plan.pursuit||500,m.radius,1800)
  delete m.deadline
 }else if(plan.eta)m.deadline=Math.max(m.deadline,g.t+plan.eta*3+240)
 if(kind==='Invade')m.hold=plan.hold!==false
 if(kind==='Trade')m.deadline+=Math.ceil(dist(home,p)/4)
 for(const s of ships){
  resetTactics(s)
  s.campaignOrder=m.token
  s.mission='Patrol'
  s.patrol=warrant?(home?.id??0):id
  if(plan.paths?.[s.id])s.passage=plan.paths[s.id].map(v=>({...v}))
  if(kind==='Defend')s.guardStation={port:id,radius:m.radius,pursuit:m.pursuit}
  if(kind==='Invade')s.mission='Siege'
  if(kind==='Trade'){
   s.mission='Trade';s.home=home.id;s.boundHome=false;m.earned+=s.earned||0
  }
  if(kind==='Bombard'||kind==='Blockade')s.task=kind
  if(kind==='Hunt'){s.task='Focus';s.orderTarget=target.id}
  if(kind==='Scout'){s.task='Move';s.station={x:p.x,z:p.z+p.r+175}}
 }
 dispatchLog(g,a.name+' · Departed',kind+' · '+m.name+' · '+ships.length+' ships',null,p.id)
 return a.name+' · '+kind+' · '+m.name
}
function unbind(g,s,m){
 if(s.campaignOrder!==m.token)return
 delete s.campaignOrder;delete s.landedOn
 if(s.faction||s.id===g.flag)return
 if(s.freight){
  const source=g.ports[s.boundHome?s.patrol:s.home]
  if(source)source.stock[s.freight.product]+=s.freight.qty
  delete s.freight
 }
 if(s.landing?.port===m.port)delete s.landing
 resetTactics(s)
 s.mission='Follow'
}
export function conclude(g,a,result,note,detail=''){
 const m=a.mission
 if(!m)return
 const p=g.ports[m.port]
 const ships=g.ships.filter(s=>m.ships.includes(s.id)&&active(s)&&!s.faction)
 const assigned=ships.filter(s=>s.campaignOrder===m.token)
 const won=result==='Complete'
 const xp=won?(m.kind==='Invade'?4:['Hunt','Bombard'].includes(m.kind)?3:2):0
 a.xp+=xp
 if(won){
  a.wins++
  if(a.xp>=4*a.rank&&a.rank<ranks.length-1){
   a.rank++;a.gunnery=Math.min(100,a.gunnery+4);a.discipline=Math.min(100,a.discipline+3)
   detail+=' · Promoted to '+ranks[a.rank]
  }
 }
 if(m.contract){
  const c=council(g)
  const {deadline,issuer,flag,coins}=m.contract
  if(won&&deadline>=g.t&&!hostile(g,{faction:flag})){
   g.gold+=coins
   detail+=' · '+issuer+' paid '+coins+' g'
  }else{
   detail+=' · No commission paid'
   if(result==='Recalled'&&g.t<c.renew&&!c.contracts.some(q=>q.kind===m.kind&&q.target===m.contract.target))c.contracts.push(m.contract)
  }
 }
 for(const s of assigned){
  unbind(g,s,m)
  if(m.kind==='Privateer'&&result==='Retreated')s.task='Disengage'
  if(won&&p?.owned&&m.kind==='Invade'&&m.hold!==false){
   s.mission='Patrol';s.patrol=p.id;s.guardStation={port:p.id,radius:320,pursuit:500}
  }
 }
 if(m.crates)detail+=' · '+m.crates+' crates · +'+m.recovered+' g recovered'
 const deployed=Math.max(0,m.men-hands(ships))
 dispatchLog(g,a.name+' · '+m.kind+' · '+result,m.name+' · '+ships.length+'/'+m.ships.length+' ships afloat · '+deployed+' hands lost or ashore · '+m.kills+' sunk · +'+xp+' XP'+detail,note,p?.id)
 delete a.mission
}
function execute(g,a,note){
 const c=council(g),m=a.mission
 const ships=squadron(g,a).filter(s=>s.campaignOrder===m.token)
 const end=(result,detail)=>conclude(g,a,result,note,detail)
 const p=g.ports[m.port]
 if(!ships.length)return end('Interrupted',' · No ships remain under orders')
 const arrived=p&&ships.some(s=>!s.passage?.length&&dist(p,s)<=Math.max(p.r+205,m.radius||0))
 if(m.port!=null&&!p)return end('Interrupted',' · Destination lost')
 const blocked=ships.filter(s=>s.assaultPlan?.blocked)
 if(blocked.length===ships.length)return end('Retreated',' · '+blocked[0].assaultPlan.blocked)
 if(m.kind==='Invade'&&p.owned)return end(m.landed?'Complete':'Stood down',' · Port secured')
 if(m.kind==='Hunt'){
  const w=c.warrants.find(w=>w.id===m.warrant)
  const target=w&&warrantShips(g,w)[0]
  if(!target)return end(w?.paid&&w.rewardAt>=m.started?'Complete':'Dispersed')
  if(!hostile(g,target))return end('Peace declared')
  for(const s of ships)s.orderTarget=target.id
 }
 if(m.deadline!=null&&g.t>m.deadline)return end('Timed out')
 if(offensive.has(m.kind)&&!hostile(g,p)||m.kind==='Trade'&&[p,g.ports[m.home]].some(v=>hostile(g,v))||['Patrol','Defend'].includes(m.kind)&&hostile(g,p))return end('Treaty changed')
 const hull=ships.reduce((n,s)=>n+s.hp/s.max,0)/m.ships.length
 if(!ships.some(s=>s.crew>0))return end('Interrupted',' · No sailing crew')
 if(hull*100<a.retreat)return end('Retreated',' · Falling back to the flagship')
 if(m.kind==='Privateer'){
  if(!g.war.length)return end('Peace declared')
  if(ships.some(distress))return end('Retreated',' · Ship in distress')
  return privateerTick(g,a,ships,note)
 }
 if(!m.distress&&hull<Math.max(.4,a.retreat/100+.13)){
  m.distress=true
  dispatchLog(g,a.name+' · Distress',m.name+' · '+Math.round(hull*100)+'% strength remaining',note,p?.id)
 }
 if(p&&arrived){
  p.surveyed=true
  const contact=ships.some(s=>s.guardStation?.target||s.underFireUntil>g.t||s.lastHit>g.t-4)
  if(contact&&!m.contact&&(!m.lastContact||g.t-m.lastContact>20)){
   m.lastContact=g.t
   dispatchLog(g,a.name+' · Contact',m.name+' · '+ships.length+' ships engaged',note,p.id)
  }
  m.contact=contact
  if(m.kind==='Defend')m.phase=contact?'Intercepting':ships.some(s=>s.guardStation?.returning)?'Returning to station':'On station'
 }
 if(m.kind==='Trade'){
  const coins=ships.reduce((n,s)=>n+(s.earned||0),0)-m.earned
  if(coins>0){
   const premium=Math.floor(coins*(a.trait==='Merchant'?.22:a.navigation/1000))
   g.gold+=premium
   return end('Complete',' · +'+(coins+premium)+' g from trade')
  }
 }
 if(m.kind==='Invade'&&arrived){
  m.landed||=ships.some(s=>s.landedOn===m.token)||!!p.battle?.units.some(u=>ships.some(s=>u.originId===s.id))
  const wave=g.cuttings?.some(b=>b.goal===p.id&&!b.returning&&m.ships.includes(b.source)&&b.hp>0)
  const party=p.battle?.units.some(u=>!u.foe&&u.hp>0&&m.ships.includes(u.originId))
  m.phase=party?'Storming the square':wave?'Landing troops':guards(g,p).length?'Fighting the guard fleet':
   ships.some(s=>s.assaultPlan&&!s.assaultPlan.covered&&p.fort)?'Suppressing batteries':'Launching boats'
  if(m.landed&&!wave&&!party&&!ships.some(s=>s.landing||s.passage?.length)){
   m.failedAt??=g.t
   if(g.t-m.failedAt>9)return end('Retreated',' · Landing repelled')
  }else delete m.failedAt
 }
 // Keep the siege menu and command intact between silencing the
 // batteries and the player's next order. Standalone contracts still end.
 const siege=ships.some(s=>s.siegeCall)
 if(m.kind==='Bombard'&&!p.fort){
  if(!siege)return end(arrived?'Complete':'Stood down')
  m.phase='Batteries silenced · awaiting orders'
 }
 if(m.kind==='Scout'&&arrived)return end('Complete',' · '+Math.round(p.fort)+'% fort · '+guards(g,p).length+' guard ships · '+(p.guardBonus||0)+' reserve troops')
 if(['Patrol','Blockade'].includes(m.kind)&&arrived){
  m.onStation=(m.onStation||0)+Math.min(1.5,g.t-(m.last||g.t))
  m.phase=siege?'Maintaining blockade':'On station · '+Math.floor(m.onStation)+'/90 s'
  if(!siege&&m.onStation>=90)return end('Complete')
 }
 if(m.kind==='Salvage'&&arrived){
  const chests=(g.loot||[]).filter(ch=>ch.collected==null&&dist(ch,p)<p.r+400&&ch.age<300)
  if(!chests.length)return end(m.crates?'Complete':'Empty waters')
  m.searching=true;m.phase='Recovering cargo'
  for(const s of ships)if(!s.search)s.search={x:p.x,z:p.z,until:g.t+90}
 }
 m.last=g.t
}

// Voluntary delegation only. Changing grand strategy never cancels a manual
// order, conscripts a ship or authorizes a governor to spend more gold.
export function recommendation(g,a){
 const c=council(g),ships=squadron(g,a)
 if(!ships.length||a.mission)return
 const nearest=arr=>arr.sort((x,y)=>dist(ships[0],x)-dist(ships[0],y))[0]
 const holdings=g.ports.filter(p=>p.owned)
 const threatened=nearest(holdings.filter(p=>p.alarm?.until>g.t||g.ships.some(s=>s.raid===p.id&&hostile(g,s)&&active(s))))
 const target=nearest(g.ports.filter(p=>hostile(g,p)&&!p.owned&&!c.captains.some(cap=>cap.mission?.port===p.id)))
 const mark=c.warrants.find(w=>hostile(g,w)&&warrantShips(g,w).length)
 if(threatened&&c.priority!=='Isolationist')return ['Patrol',threatened]
 if(c.priority==='Anti-piracy'&&mark)return ['Hunt',mark]
 if(c.priority==='Expansionist'&&target)return [estimate(g,a,'Invade',target).chance>52?'Invade':'Scout',target]
 if(['Balanced','Commerce'].includes(c.priority)){
  const port=nearest(g.ports.filter(p=>!hostile(g,p)&&dist(ships[0],p)>300))
  if(port)return ['Trade',port]
 }
 if(holdings.length)return ['Patrol',nearest(holdings)]
}
function strategicReview(g,note){
 const c=council(g)
 for(const p of g.ports)if(p.owned){
  develop(g,p)
  maintain(g.captains?.[p.replacements?.owner]||g,p)
 }
 foreignShipyards(g,note)
 for(const a of c.captains)if(a.volunteer&&!a.mission&&c.priority!=='Isolationist'){
  const task=recommendation(g,a)
  if(task)dispatch(g,a,task[0],task[1].id)
 }
}
function annex(g,note){
 for(const event of g.conflicts||[]){
  const p=g.ports[event.port]
  if(event.ended||!p||p.fort>0||p.owned||p.battle||p.faction!==event.flags[0])continue
  const victors=g.ships.filter(s=>s.conflict===event.id&&active(s)&&s.faction===event.flags[1]&&enemy(g,p,s)&&dist(p,s)<p.r+290)
  if(!victors.length||g.ships.some(s=>s.faction===p.faction&&active(s)&&dist(p,s)<p.r+250)){
   delete event.occupation;continue
  }
  if(g.t-(event.occupation??=g.t)<20||[g.shoreVisit,g.dock].includes(p.id))continue
  const leader=victors[0]
  infamy(g,leader,6,'ports')
  for(const s of g.ships)if(s.guard===p.id)delete s.guard
  p.faction=leader.faction;p.color=leader.color;p.fort=24;delete p.outpost;delete p.dormant
  for(const s of victors.slice(0,2)){delete s.conflict;s.guard=s.patrol=p.id}
  event.ended=g.t
  dispatchLog(g,p.name+' changed hands',leader.name+' took the harbor after a sustained blockade',note,p.id)
 }
}
export function tickCampaign(g,note){
 g.recordImpact??=recordImpact
 const c=council(g)
 if(c.nextTick>g.t)return
 c.nextTick=g.t+.8
 settleWarrants(g,note)
 annex(g,note)
 for(const a of c.captains)if(a.mission){
  const helm=g.captains?.[a.mission.owner]||g
  execute(helm,a,helm.note||note)
 }
 if(g.t>=c.nextReview){
  c.nextReview=Math.floor(g.t/60)*60+60
  strategicReview(g,note)
 }
}
