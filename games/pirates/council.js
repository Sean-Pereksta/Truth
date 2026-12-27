import {filters,territory,buildingPane,routePane,delegatedPane,defendButton} from './territory.js'
import {duties,delegated,startBuilding} from './development.js'
import {sendShipment} from './shipping.js'
import {legendPanel,patrolPanel} from './legends.js'
import {badge,portBadge,shipPlate} from './ship-plate.js'
import {icon} from './icons.js'
import {mounted,works} from './fort.js'
import {classes,hullStrength,shipRank,dist,flagship,hostile,houses,active} from './voyage.js'
import {territoryIncome} from './empire.js'
import {charterQuote,purchase,rebuildCost,yardTier} from './harbor.js'
import {council,bountyValue,stars,warrantShips,actionDetail} from './notoriety.js'
import {policies,candidates,governorships,templates,missions,province,fleetPlan,canCommand,recruit,attach,build,dispatch,conclude,recommendation,squadron,reserved,slots,ranks,hands,eligible,estimate,contracts,acceptContract,huntForGold} from './campaign.js'
import {lootNearby} from './salvage.js'
import {huntBrief,lootBrief,orderTitle} from './flotillas.js'

const tabs={war:'War room',captains:'Captains',missions:'Missions',islands:'Islands',yards:'Shipyards',wanted:'Wanted',reports:'Reports'}
export function councilTabs(g,diplomacy){
 const {v}=context(g)
 return Object.entries(tabs).map(([key,label])=>btn(label,'tab:'+key,!diplomacy&&v.tab===key?'on':'')).join('')+
  '<button data-do="show:Factions" class="'+(diplomacy?'on':'')+'">'+badge('flags')+'Diplomacy</button>'
}
const views=new WeakMap()
function context(g){
 const c=council(g)
 if(!views.has(g))views.set(g,{tab:'war',kind:'Invade',page:0,officer:0,port:0,retainer:null})
 const v=views.get(g)
 const p=g.ports[v.port]?.owned?g.ports[v.port]:g.ports.find(p=>p.owned)
 const a=c.captains.find(a=>a.id===v.officer)||c.captains[0]
 return {c,v,p,a}
}
const esc=n=>String(n).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const fmt=n=>Math.round(n).toLocaleString('en-US')
const gold=n=>fmt(n)+' g'
const clock=t=>Math.floor(t/60)+'m '+Math.floor(t%60)+'s'
const meter=n=>'<div class="cc-meter"><span style="width:'+Math.max(0,Math.min(100,Math.round(n)))+'%"></span></div>'
const art={war:'swords',captains:'captain',missions:'scroll',islands:'island',yards:'anchor',wanted:'skull',reports:'log'}
function ornament(act){
 const [cmd,a,b]=act.split(':')
 if(cmd==='tab')return badge(art[a])
 if(cmd==='huntGold'||cmd==='lootNearby')return badge(cmd==='huntGold'?'coins':'chest')
 if(cmd==='notices')return badge(({admirals:'captain',legends:'skull',warrants:'scroll'})[a])
 if(cmd==='harbor')return badge(({economy:'island',defenses:'fort',governor:'crown',yards:'yard',works:'mallet',shipping:'sails'})[b])
 if(cmd==='rush'||cmd==='promote')return icon(cmd)
 if(cmd==='local')return icon(({cancel:'close',expand:'promote',rebuild:'hammer',guard:'shield'})[a])
 if(cmd==='assign'||cmd==='recruit'||cmd==='appoint'||cmd==='yardFor')return icon(cmd==='yardFor'?'dock':'crew')
 if(cmd==='track'||cmd==='dispatch'||cmd==='recall')return icon(cmd==='recall'?'return':'compass')
 return ''
}
function btn(title,act,style='',off=false){
 const buy=/^(package|hull):/.test(act),price=String(title).match(/^(Build|Upgrade) · ([\d,]+) g$/)
 const label=price?'<span>'+price[1]+'</span><span class="price">'+badge('coins')+price[2]+'</span>':esc(title)
 const prefix=buy&&!price?icon('lock'):ornament(act)
 return '<button data-do="council:'+act+'" class="'+style+(price?' buy':'')+'"'+(off?' disabled':'')+(price?' aria-label="'+esc(title)+'"':'')+'>'+prefix+label+'</button>'
}
const item=(name,detail,buttons='')=>'<div class="cc-item"><div><b>'+esc(name)+'</b><small>'+esc(detail)+'</small></div><div class="cc-buttons">'+buttons+'</div></div>'
const portrait=id=>'<i aria-hidden="true" class="captain-portrait" style="background-position:'+(id%4)*100/3+'% '+(id%8>3?100:0)+'%"></i>'
const card=(label,headline,detail,buttons='')=>'<div class="cc-card"><div class="cc-kicker">'+esc(label)+'</div><strong>'+esc(headline)+'</strong><small>'+esc(detail)+'</small><div class="cc-buttons">'+buttons+'</div></div>'
const note=text=>'<p>'+esc(text)+'</p>'
const title=text=>'<h3>'+esc(text)+'</h3>'
const stat=(value,name)=>'<div><b>'+esc(value)+'</b><small>'+esc(name)+'</small></div>'
const band=stats=>'<div class="cc-stats">'+stats.map(([v,k])=>stat(v,k)).join('')+'</div>'
const line=html=>'<div class="cc-buttons">'+html+'</div>'
const choice=(arr,key,current)=>line(arr.map((n,i)=>btn(n,key+':'+i,current===n?'active':'')).join(''))
const empty=()=>card('No territory','Secure your first harbor','Charter Tortuga at the governor’s office for 900 g or capture a hostile island. Then manage taxes, guards and construction from anywhere.',btn('Plan an invasion','tab:missions'))
const shipsOf=(g,a)=>squadron(g,a).length+' ships • '+reserved(g,a)+' building • '+slots(a)+' command slots'
const roster=(g,c,a)=>line(c.captains.map(o=>btn(o.name,'officer:'+o.id,a===o?'active':'')).join(''))
const ownSquadron=(g,ships)=>!g.captains||ships.every(s=>(s.owner??0)===g.seat)
function quickOrders(g,a,ships){
 if(!ships.length)return ''
 if(!ownSquadron(g,ships))return note('Another player commands this squadron.')
 const m=a.mission,hunting=m?.kind==='Privateer'
 const actions=(hunting?'':btn('Hunt for gold','huntGold:'+a.id,'gold'))+
  btn('Loot nearby','lootNearby:'+a.id)+(m?btn('Recall squadron','recall:'+a.id):'')
 return item(hunting?m.phase+' · '+m.name:'Quick orders',huntBrief(m),actions)+note(lootBrief)
}
function war(g,c){
 const owned=g.ports.filter(p=>p.owned),ships=g.ships.filter(s=>!s.faction&&active(s))
 const alarms=owned.filter(p=>p.alarm?.until>g.t||g.ships.some(s=>s.raid===p.id&&hostile(g,s)&&active(s)))
 const income=owned.reduce((n,p)=>n+territoryIncome(g,p),0)
 const leads=c.captains.map(a=>{
  const m=a.mission
  if(m)return item(a.name+' · '+orderTitle(m.kind),m.name+' • '+m.phase,btn('Orders','officer:'+a.id+':missions'))
  const task=recommendation(g,a)
  return item(a.name,task?task[0]+' • '+task[1].name:shipsOf(g,a),btn('Review','officer:'+a.id+':missions'))
 }).join('')
 const words=[
 'Protect threatened ports first, then seek a profitable voyage.',
 'Prioritize threatened settlements and nearby patrols.',
 'Invade weaker enemy islands and scout stronger ones.',
 'Dispatch trading voyages between friendly markets.',
 'Hunt wanted squadrons, then defend your islands.',
 'Suspend voluntary dispatches. Existing orders continue.'
 ]
 return band([[ships.length,'Ships'],[owned.length,'Islands'],[gold(income),'Revenue / min'],[alarms.length,'Under threat']])+
  card('Standing orders',c.priority,words[policies.indexOf(c.priority)],choice(policies,'priority',c.priority))+
  note('Only captains set to automatic accept new orders at the minute bell. All others wait for your approval.')+
  (alarms.length?title('Calls for aid')+alarms.map(p=>item(p.name,Math.round(p.fort)+'% fort • '+(p.guardBonus||0)+' reserves',btn('Reinforce','plan:Patrol:'+p.id))).join(''):'')+
  title('War council')+(leads||card('Commission a squadron','Your first command','Hire a captain, assign escorts or fund a new squadron, then dispatch it while you sail elsewhere.',btn('Meet captains','tab:captains','gold')+btn('Build remotely','tab:yards')))+
  title('Foreign powers')+houses.slice(1).map((n,j)=>{
   const id=j+1,ports=g.ports.filter(p=>p.faction===id)
   return item(n+' · '+(hostile(g,{faction:id})?'At war':g.league===id?'Allied':'At peace'),ports.length+' ports • '+g.ships.filter(s=>s.faction===id&&active(s)).length+' hulls • '+ports.filter(p=>p.drydock).length+' under construction')
  }).join('')
}
function captains(g,c,a){
 let body=''
 if(a){
  const ships=squadron(g,a)
  const others=g.ships.filter(s=>eligible(s,g)&&s.commodore==null)
  body=roster(g,c,a)+'<div class="captain-bio">'+portrait(a.id)+card(ranks[a.rank]+' · '+a.trait,a.name,shipsOf(g,a)+' • '+a.xp+' XP'+(a.rank<ranks.length-1?' / '+4*a.rank+' to promotion':'')+' • '+a.wins+' missions won',btn('Mission orders','tab:missions','gold')+btn('Build ships','yardFor:'+a.id))+'</div>'+
   quickOrders(g,a,ships)+band([[a.navigation,'Navigation'],[a.gunnery,'Gunnery'],[a.discipline,'Discipline'],[a.infamy,'Infamy']])+title('Squadron')
  body+=ships.map(s=>item(s.name,classes[s.kind].name+' • '+s.crew+' crew • '+Math.round(100*s.hp/s.max)+'% hull',btn('Release','assign:'+s.id,'',!!a.mission||!eligible(s,g)))).join('')
  if(!ships.length)body+=note('Assign an escort below or commission ships at a controlled yard. Your flagship always stays with you.')
  if(others.length)body+=title('Available escorts')+others.map(s=>item(s.name,classes[s.kind].name+' • '+s.crew+' crew',btn('Assign','assign:'+s.id,'',!!a.mission||ships.length+reserved(g,a)>=slots(a)))).join('')
 }
 if(c.captains.length<candidates.length)body+=title('Officers available')
 return body+candidates.map(([name,trait,nav,gun,disc,retreat],id)=>c.captains.some(o=>o.id===id)?'':
  '<div class="recruit-bio">'+portrait(id)+item(name+' · '+trait,'Navigation '+nav+' • Gunnery '+gun+' • Discipline '+disc+' • Withdraw below '+retreat+'% hull',btn('Hire · 400 g','recruit:'+id,'',g.gold<400))+'</div>').join('')
}
function missionDesk(g,c,v,a){
 if(!a)return card('No commissions','Select your first captain','A senior captain can lead three ships. Missions earn promotions and larger commands.',btn('Choose captain','tab:captains','gold'))
 const ships=squadron(g,a)
 const hull=ships.reduce((n,s)=>n+s.hp/s.max,0)/Math.max(1,ships.length)*100
 let html=roster(g,c,a)+card(ranks[a.rank]+' · '+a.trait,a.name,ships.length+' sails • '+hands(ships)+' aboard • '+Math.round(hull)+'% average hull',btn('Manage ships','tab:captains')+btn(a.volunteer?'Automatic':'Manual orders','auto',a.volunteer?'active':''))+
  quickOrders(g,a,ships)+meter(hull)+note('Withdraw below '+a.retreat+'% combined hull, including lost ships. Automatic captains follow the war room strategy.')+
  line([15,30,50].map(r=>btn(r+'%','retreat:'+r,r===a.retreat?'active':'')).join(''))
 const m=a.mission
 if(m)return html+title('Current assignment')+card(m.phase,orderTitle(m.kind)+' · '+m.name,clock(g.t-m.started)+' elapsed • '+m.kills+' ships sunk • '+(m.deadline==null?'Until recalled':clock(Math.max(0,m.deadline-g.t))+' until recall'))+
  (m.contract?item(m.contract.issuer+' · '+gold(m.contract.coins),m.contract.deadline>g.t?'Finish within '+clock(m.contract.deadline-g.t)+' to earn the bonus':'Bonus expired · Mission continues'):'')+
  ships.map(s=>item(s.name,classes[s.kind].name+' • '+s.crew+' crew • '+Math.round(s.hp/s.max*100)+'% hull • '+(s.task||s.mission))).join('')
 if(!ships.length)return html+item('Squadron empty','Assign a vessel or build one at a controlled port.',btn('Assign ships','tab:captains','gold')+btn('Shipyards','yardFor:'+a.id))
 const advice=recommendation(g,a)
 if(advice)html+=item('Recommended · '+advice[0],advice[1].name,btn('Review','plan:'+advice[0]+':'+advice[1].id))
 const offers=contracts(g)
 if(offers.length)html+=title('Faction contracts · bonus for timely completion')+offers.map(q=>item(q.kind+' · '+q.name,q.issuer+' • '+clock(q.deadline-g.t)+' left',btn('Dispatch · +'+gold(q.coins),'contract:'+q.id))).join('')
 html+=title('Choose an objective')+line(Object.keys(missions).map(k=>btn(k,'kind:'+k,k===v.kind?'active':'')).join(''))+note(missions[v.kind])
 const kind=v.kind
 const targets=kind==='Hunt'?c.warrants.filter(w=>hostile(g,w)&&warrantShips(g,w).length):
  g.ports.filter(p=>kind==='Scout'||kind==='Salvage'||(kind==='Trade'||kind==='Patrol'||kind==='Defend'?!hostile(g,p):hostile(g,p)&&!p.owned&&(kind!=='Bombard'||p.fort>0)))
 const pos=h=>kind==='Hunt'?warrantShips(g,h)[0]:h
 targets.sort((x,y)=>Number(y.id===v.target)-Number(x.id===v.target)||dist(ships[0],pos(x))-dist(ships[0],pos(y)))
 const max=Math.max(0,Math.ceil(targets.length/6)-1),page=Math.min(v.page,max)
 if(!targets.length)return html+note('No eligible targets. Choose another objective.')
 html+=title('Targets · '+(page+1)+' / '+(max+1))
 for(const destination of targets.slice(page*6,page*6+6)){
  const p=pos(destination),{eta,chance}=estimate(g,a,kind,p)
  const detail=[fmt(dist(p,ships[0]))+' m',clock(eta)+' sail',houseName(p),...(['Invade','Bombard'].includes(kind)?[chance+'% estimated odds']:[])]
  html+=item(destination.name,detail.join(' • '),btn('Dispatch','dispatch:'+kind+':'+destination.id,'gold'))
 }
 return html+line(btn('Previous','page:'+(page-1),'',!page)+btn('Next','page:'+(page+1),'',page===max))+
  note('Estimates use current strength. Actual battles, weather and reinforcements decide the result. Survivors return to the flagship or patrol a captured port.')
}
const houseName=p=>p.owned?'Your territory':houses[p.faction]
function harborTabs(g,p){
 const ports=g.ports.filter(q=>q.owned),i=ports.indexOf(p)
 if(ports.length<2)return ''
 return '<div class="choose-harbor">'+btn('‹','focus:'+ports[(i+ports.length-1)%ports.length].id)+
   '<select aria-label="Managed port" id="harbor-select">'+ports.map(q=>'<option value="'+q.id+'"'+(q===p?' selected':'')+'>'+esc(q.name)+'</option>').join('')+'</select>'+
   btn('›','focus:'+ports[(i+1)%ports.length].id)+'</div>'
}
const tax=['Low','Regular','High'],authority=['Manual','Limited','Full'],ceilings=[0,650,1500,3000,5500,11000,20000,38000,70000],reserves=[0,2000,5000,20000],garrisons=[20,50,100,150]
const divisions={economy:'Develop',works:'Build',shipping:'Trade',defenses:'Defenses',governor:'Governor',yards:'Shipyard'}
function harborHead(g,p,tab){
 const cost=300+p.level*250
 const expand=btn(p.level>=5?'Fully developed':'Upgrade · '+gold(cost),'local:expand','upgrade',p.level>=5||g.gold<cost)
 return '<div class="harbor-return">'+btn('‹ All islands','tab:islands')+defendButton(p)+'</div><div class="domain">'+harborTabs(g,p)+portBadge(p)+'<div class="domain-title"><span class="cc-kicker">Island &amp; shipyard · Tier '+p.level+'</span><strong>'+esc(p.name)+'</strong></div>'+
   '<div class="domain-income">'+badge('coins')+fmt(territoryIncome(g,p))+' / min<small>'+Math.round(p.fort)+'% fort · '+p.stock[13]+' food</small></div>'+
   expand+'</div><div class="domain-tabs">'+
   Object.entries(divisions).map(([id,label])=>btn(label,'harbor:'+p.id+':'+id,id===tab?'active':'')).join('')+'</div>'
}
const fleetGoals=[1,2,3,6,12,20,35,60]
const shipTypes=classes.map((_,i)=>i).filter(i=>!classes[i].prizeOnly).sort((a,b)=>classes[a].cost-classes[b].cost)
function fleetOffice(g,p,v){
 const {live,queued,kind,target,total,officer,reason}=fleetPlan(g,p)
 const hull=classes[kind],on=delegated(v,'fleet'),last=v.lastOrder
 const name=officer?.name||'Whole fleet'
 const helm=g.captains?.[v.fleetOwner]||g
 const recipient=g.captains?' · Player '+(helm.seat+1):''
 const status=reason||'Ready to commission'
 const staff=council(g).captains.map(a=>btn(a.name,'fleetLead:'+a.id,officer===a?'active':'',!canCommand(helm,a))).join('')
 return harborHead(g,p,'governor')+
  item('Governor’s fleet orders · '+(v.governor||'Vacant'),status+' · '+name+recipient+' · '+live+' sailing, '+queued+' building · Target '+target,
   btn('Governor','harbor:'+p.id+':governor')+btn(on?'Pause orders':'Delegate fleet','duty:'+duties.findIndex(d=>d[0]==='fleet'),on?'active':'gold',!v.governor||v.autonomy==='Manual'))+
  (!v.governor||v.autonomy==='Manual'?note('Appoint a governor and choose Limited or Full authority to delegate ship orders.'):'')+
  '<div class="cc-item fleet-pick">'+shipPlate(kind)+'<div><b>'+esc(hull.name)+' · '+gold(total)+'</b><small>Tier '+yardTier(kind)+' · '+hull.guns+' guns · '+hull.crew+' hands included</small></div>'+
  '<div class="cc-buttons">'+btn('‹ Previous','fleetHull:-1')+btn('Next ›','fleetHull:1')+'</div></div>'+
  title('Build for')+line(btn('Whole fleet','fleetLead:none',officer?'':'active')+staff)+
  title('Target strength · ships')+line(fleetGoals.map((n,i)=>btn(n,'fleetSize:'+i,n===(v.fleetGoal??3)?'active':'',!!officer&&n>slots(officer))).join(''))+
  note(officer?'Launches patrol here under '+name+'. Orders stop at the captain’s command limit.':'All active ships except the flagship count toward this target. New ships sail to join you.')+
  title('Shared cap per minute')+choice(ceilings,'budget',v.budget)+title('Protect this much gold')+choice(reserves,'reserve',v.reserve)+
  note('One hull per minute while the yard is idle. Defensive repairs and recruitment come first. The governor will replace losses up to your target.')+
  (last?item('Last commission · '+classes[last.kind].name,gold(last.paid)+' · '+(last.officer||'Flagship escort')+' · '+v.commissioned+' ordered here',btn('View yard','harbor:'+p.id+':yards')):'')
}
function governance(g,p,tab='economy'){
 if(!p)return empty()
 const v=province(p),cost=rebuildCost(p)
 if(tab==='fleet')return fleetOffice(g,p,v)
 const head=harborHead(g,p,tab)
 if(tab==='works')return head+buildingPane(g,p)
 if(tab==='shipping')return head+routePane(g,p)
 if(tab==='defenses'){
  const guns=works(p).filter(w=>w.gun)
  return head+band([[Math.round(p.fort)+'%','Fort'],[guns.filter(w=>mounted(p,w)).length+' / '+guns.length,'Guns'],[p.guardBonus||0,'Reserves'],[v.order+'%','Public order']])+
    item('Rebuild fort & town','Repairs walls, coastal batteries and damaged buildings.',btn(cost?'Restore · '+gold(cost):'Intact','local:rebuild','',!cost||cost>g.gold))+
    item('Hire guards','Add 10 troops to the island reserve, up to 150.',btn('Hire · 650 g','local:guard','',g.gold<650||(p.guardBonus||0)>=150))+
    title('Governor’s reserve target')+choice(garrisons,'guards',v.guardGoal)+note('A governor with limited or full authority may recruit guards up to this target.')+
    title('Local priority')+choice(['Trade','Defence','Industry'],'policy',p.policy)
 }
 if(tab==='governor')return head+
  title('Governor · '+(v.governor||'Vacant'))+governorships.map(([name,info],i)=>item(name,info,btn(v.governor===name?'In office':'Appoint · 300 g','appoint:'+i,v.governor===name?'active':'',v.governor===name||g.gold<300))).join('')+
  title('Authority')+choice(authority,'authority',v.autonomy)+note('Choose a preset, then pick individual duties. Full authority also sets local policy. Spending is reviewed once a minute.')+
  delegatedPane(p,v)+
  title('Spending cap per minute')+choice(ceilings,'budget',v.budget)+title('Protect this much gold')+choice(reserves,'reserve',v.reserve)
 return head+
  band([[fmt(v.people),'Residents'],[v.happiness+'%','Happiness'],[v.loyalty+'%','Loyalty'],[v.order+'%','Public order']])+
  title('Taxes · '+v.wealth+'% prosperity')+choice(tax,'tax',tax[v.tax])+note('Low tax cuts receipts by 25% and raises happiness. High tax adds 38% but can erode loyalty. Low food slows growth.')+
  title('Local priority')+choice(['Trade','Defence','Industry'],'policy',p.policy)+
  note('Upgrade the island to increase its income, expand the fort and unlock heavier ships at the yard.')+
  item('Governor · '+(v.governor||'Vacant'),v.autonomy+' authority',btn('Plan fleet','fleetPlan:'+p.id)+btn('Manage','harbor:'+p.id+':governor'))+
  item('Coastal defenses',(p.guardBonus||0)+' reserve troops',btn('Inspect','harbor:'+p.id+':defenses'))
}
function yards(g,c,v,p){
 if(!p)return empty()
 const office=c.captains.find(a=>a.id===v.retainer)
 const jobs=p.yard||[]
 const filters=btn('Local patrol','retainer:none',office?'':'active')+c.captains.map(a=>btn(a.name,'retainer:'+a.id,office===a?'active':'')).join('')
 const list=[...templates,...c.custom||[]]
 function quote(name,kinds,action){
  const tier=Math.max(...kinds.map(yardTier)),book=charterQuote(g,p,kinds)
  const full=office&&squadron(g,office).length+reserved(g,office)+kinds.length>slots(office)
  const label=tier>p.level?'Tier '+tier:full?'Command full':!book?(jobs.length+kinds.length>18?'Queue full':'Unavailable'):'Build · '+gold(book.total)
  const buy=btn(label,action,'',full||!book||book.total>g.gold)
  const i=kinds[0],k=classes[i]
  if(action.startsWith('hull:'))return '<div class="yard-hull">'+shipPlate(i)+'<div><b>'+esc(name)+'</b><small>'+k.guns+' guns · '+k.crew+' hands · '+fmt(hullStrength(i))+' hull</small>'+
    '<small>'+k.length+' m · '+k.rows+' gun deck'+(k.rows>1?'s':'')+(book?' · '+clock(book.jobs[0].duration):'')+'</small></div>'+buy+'</div>'
  const desc=[...new Set(kinds)].map(i=>kinds.filter(k=>k===i).length+' × '+classes[i].name).join(' • ')
  return item(name,desc,buy)
 }
 const queue=jobs.map((job,i)=>'<div class="berth"><span class="berth-number">'+(i+1)+'</span>'+shipPlate(job.kind)+item(classes[job.kind].name,clock(job.left)+' left · '+(c.captains.find(a=>a.id===job.officer)?.name||(job.remote&&!job.follow?'Local patrol':'Flagship escort'))+(job.governor?' · Governor':''),
    (i===0?btn('Rush · 4 iron','rush','',(g.stores?.iron||0)<4||job.left<=1):btn('Prioritize','promote:'+i))+btn('Cancel','local:cancel:'+i,'cancel'))+'</div>').join('')
 const next=jobs[0]
 return harborHead(g,p,'yards')+'<div class="yard-berths"><div class="yard-total"><b>Build queue · '+jobs.length+' / 18</b><small>'+(g.reserve||0)+' reserve hands · '+(g.stores?.iron||0)+' iron</small></div>'+
   (next?meter(100*(1-next.left/(next.duration||next.left||1)))+'<div class="yard-jobs" tabindex="0" aria-label="Queued launches">'+queue+'</div>':'<small>No ships under construction</small>')+'</div>'+
   '<div class="yard-tools"><details class="assign-yard"><summary>'+badge('captain')+'Launch to <b>'+esc(office?.name||'Local patrol')+'</b>'+icon('caret')+'</summary>'+line(filters)+note(office?shipsOf(g,office)+' · New launches join the next mission.':'Launches patrol this harbor. Prices include crew and materials. Ships build one at a time while you sail.')+'</details>'+
   '<details class="blueprints"><summary>'+badge('plans')+'Squadron blueprints <b>'+list.length+'</b>'+icon('caret')+'</summary>'+list.map(([name,kinds],i)=>quote(name,kinds,'package:'+i)).join('')+'</details></div>'+
   item('Governor’s fleet orders',delegated(province(p),'fleet')?'Target '+fleetPlan(g,p).target+' ships · '+classes[p.province.fleetKind??2].name:'Set a target for your fleet or a captain.',btn('Plan fleet','fleetPlan:'+p.id))+
   (p.replacements?item('Replace losses',gold(p.replacements.budget)+' available • One hull per minute while the yard is idle.',btn('Stop','stopPlan')):'')+
   (office?title('Standing orders')+note('Save this squadron as a blueprint or authorize the yard to replace missing hulls. Replacement spending stops at 5,000 g and respects the island treasury reserve.')+
    line(btn('Save layout','saveLayout','',!squadron(g,office).length)+btn('Replace losses · 5,000 g cap','replace','',!squadron(g,office).length)):'')+
   title('Commission a ship')+'<div class="yard-catalog">'+classes.map((k,i)=>({k,i})).filter(x=>!x.k.prizeOnly).sort((a,b)=>yardTier(a.i)-yardTier(b.i)).map(({i,k})=>quote(k.name,[i],'hull:'+i)).join('')+'</div>'+
   note('Legendary and prize-only flagships must be captured at sea.')
}
function wanted(g,c,v){
 const page=v.notices||'admirals'
 const tabs=[['admirals','Roaming admirals'],['legends','Legends & citadels'],['warrants','Bounties · '+c.warrants.filter(w=>warrantShips(g,w).length).length]]
 return '<div class="hunt-tabs">'+tabs.map(([key,label],i)=>btn(label,'notices:'+key,key===page?'on':'')).join('')+'</div>'+
  (page==='admirals'?patrolPanel(g):page==='legends'?legendPanel(g):warrants(g,c))
}
function warrants(g,c){
 const posted=c.warrants.filter(w=>warrantShips(g,w).length).sort((a,b)=>b.score-a.score)
 let html=card('Admiralty notices','Infamy · '+c.infamy,c.infamy>=8?'Hostile powers can commission hunters against you.':'At 8 infamy, hostile factions can commission hunters. Sinkings and bombardment raise notoriety.')+
  note('Each enemy hull pays its share once. Capture it alive for 50% extra. A truce suspends all payments against that flag.')
 if(!posted.length)return html+note('No outstanding warrants. Look for squadrons attacking ports or devastating other fleets.')
 for(const w of posted){
  const ships=warrantShips(g,w),s=ships[0],open=hostile(g,w)
  const money=ships.reduce((n,k)=>n+Math.max(1,Math.round(bountyValue(w)*(shipRank(k)+1)/w.tonnage)),0)
  const coast=g.ports.reduce((a,p)=>dist(p,s)<dist(a,s)?p:a)
  html+='<div class="cc-wanted">'+card('★'.repeat(stars(w.score))+' · '+houses[w.faction]+' · Admiral '+w.commander,w.name+' · '+gold(money),ships.length+' sails • '+w.kills+' sunk • '+w.shellings+' bombardments • '+w.ports+' ports taken • '+fmt(dist(flagship(g),s))+' m to '+s.name+' near '+coast.name,
   btn(open?'Track squadron':'Truce','track:'+w.id,'gold',!open||g.link!=null||g.dock!=null||g.shoreVisit!=null||g.launchAfloat)+btn('Send captain','plan:Hunt:'+w.id,'',!open))+'</div>'
 }
 return html
}
function journal(g,c){
 return (c.battle?card('Ongoing action',c.battle.enemy+' hostile ships sunk',actionDetail(c.battle)):'')+
  title('Dispatches · '+c.reports.length)+(!c.reports.length?note('Mission outcomes, prize payments, naval engagements and governor decisions appear here.'):'')+
  c.reports.map(r=>item(clock(r.at)+' · '+r.title,r.detail,g.ports[r.port]?.owned?btn('Manage','port:'+r.port):'')).join('')
}
export function councilPanel(g){
 const {c,v,p,a}=context(g)
 const fn={war:()=>war(g,c),captains:()=>captains(g,c,a),missions:()=>missionDesk(g,c,v,a),islands:()=>!p?empty():v.section?governance(g,p,v.section):territory(g,v,g.ports.filter(q=>q.owned)),yards:()=>yards(g,c,v,p),wanted:()=>wanted(g,c,v),reports:()=>journal(g,c)}
 return '<div class="cc">'+fn[v.tab]()+'</div>'
}

export function councilAction(g,cmd,arg,extra){
 const {c,v,p,a}=context(g)
 const i=Number(arg),j=Number(extra)
 if(cmd==='tab'&&Object.hasOwn(tabs,arg)){v.tab=arg;v.page=0;if(arg==='islands')v.section=null;return}
 if(cmd==='filter'&&Number.isInteger(i)&&i>=0&&i<filters.length){v.filter=i;return}
 if(cmd==='notices'&&['admirals','legends','warrants'].includes(arg)){v.tab='wanted';v.notices=arg;return}
 if(cmd==='fleetPlan'&&g.ports[i]?.owned){v.port=i;v.tab='islands';v.section='fleet';return}
 if(cmd==='harbor'&&Object.hasOwn(divisions,extra)){
  if(!g.ports[i]?.owned)return 'This harbor is no longer yours'
  v.port=i;v.tab=extra==='yards'?'yards':'islands'
  if(extra!=='yards')v.section=extra
  return
 }
 if(cmd==='priority'&&policies[i]){c.priority=policies[i];return}
 if(cmd==='officer'&&c.captains.some(o=>o.id===i)){v.officer=i;v.page=0;v.tab=extra==='missions'?'missions':'captains';return}
 if(cmd==='huntGold'||cmd==='lootNearby'||cmd==='recall'){
  const legacyRecall=cmd==='recall'&&arg==null
  if(!a||!legacyRecall&&String(arg)!==String(a.id))return 'Choose the captain again'
  if(g.link)return 'Finish boarding first'
  const ships=squadron(g,a)
  if(!ownSquadron(g,ships))return 'Another player commands this squadron'
  if(cmd==='recall'){
   if(!a.mission)return 'No active mission'
   a.volunteer=false;conclude(g,a,'Recalled');return 'Squadron recalled'
  }
  if(!ships.length)return 'Assign ships to this captain first'
  return cmd==='huntGold'?huntForGold(g,a,g.note):lootNearby(g)
 }
 if(cmd==='recruit'){
  const msg=recruit(g,i)
  if(c.captains.some(o=>o.id===i)){v.officer=i;v.tab='captains'}
  return msg
 }
 if(cmd==='plan'&&Object.hasOwn(missions,arg)){v.tab='missions';v.kind=arg;v.target=j;v.page=0;return}
 if(cmd==='kind'&&Object.hasOwn(missions,arg)){v.kind=arg;delete v.target;v.page=0;return}
 if(cmd==='page'&&Number.isInteger(i)&&i>=0){v.page=i;return}
 if(cmd==='track'){
  const w=c.warrants.find(w=>w.id===i)
  const target=w&&warrantShips(g,w)[0]
  if(!target||!hostile(g,target)||g.link||g.dock!=null||g.shoreVisit!=null||g.launchAfloat)return 'Take the helm in open water'
  g.course={warrant:i,x:target.x,z:target.z,name:w.name};g.target=target.id;g.fast=false
  return 'Course set for '+w.name
 }
 if(a){
  if(cmd==='auto'){a.volunteer=!a.volunteer;return}
  if(cmd==='retreat'&&[15,30,50].includes(i)){a.retreat=i;return}
  if(cmd==='assign')return attach(g,a,i)
  if(cmd==='contract')return g.link?'Finish boarding first':acceptContract(g,a,i)
  if(cmd==='dispatch'){
   if(g.link)return 'Finish boarding first'
   return dispatch(g,a,arg,j)
  }
 }
 if((cmd==='port'||cmd==='focus')&&g.ports[i]?.owned){v.port=i;if(cmd==='port'){v.tab='islands';v.section='economy'};return}
 if(cmd==='yardFor'){v.tab='yards';v.retainer=i;return}
 if(!p||!p.owned)return 'Secure a harbor to manage it'
 const city=province(p)
 if(cmd==='project')return startBuilding(g,p,i)
 if(cmd==='ship')return sendShipment(g,p)
 if(cmd==='route'){
  const to=g.ports[i]
  if(!to||p===to||hostile(g,to))return 'Route unavailable'
  p.exportPort=i;return
 }
 if(cmd==='duty'&&duties[i]&&city.governor&&city.autonomy!=='Manual'){
  const [name]=duties[i]
  ;(city.duties??={})[name]=!delegated(city,name)
  if(name==='fleet'&&g.captains){
   if(city.duties[name])city.fleetOwner=g.seat
   else delete city.fleetOwner
  }
  return
 }
 if(cmd==='fleetHull'&&Math.abs(i)===1){
  city.fleetKind=shipTypes[(shipTypes.indexOf(city.fleetKind??2)+shipTypes.length+i)%shipTypes.length]
  return
 }
 if(cmd==='fleetLead'){
  if(arg==='none')delete city.fleetOfficer
  else if(c.captains.some(a=>a.id===i&&canCommand(g.captains?.[city.fleetOwner]||g,a))){
   city.fleetOfficer=i;city.fleetGoal=fleetPlan(g,p).target
  }
  return
 }
 if(cmd==='fleetSize'&&fleetGoals[i]){
  const {officer}=fleetPlan(g,p)
  if(!officer||fleetGoals[i]<=slots(officer))city.fleetGoal=fleetGoals[i]
  return
 }
 const settings={budget:['budget',ceilings],guards:['guardGoal',garrisons],reserve:['reserve',reserves],authority:['autonomy',authority],tax:['tax',[0,1,2]]}
 if(Object.hasOwn(settings,cmd)){
  const [key,list]=settings[cmd]
  if(list[i]!=null){
   if(key==='autonomy'&&city.autonomy!==list[i]){delete city.duties;delete city.fleetOwner}
   city[key]=list[i]
  }
  return
 }
 if(cmd==='local'&&['guard','rebuild','cancel','expand'].includes(arg))return purchase(g,p,arg,j||0)
 if(cmd==='policy')return purchase(g,p,'policy',i)
 if(cmd==='appoint'&&governorships[i]){
  const name=governorships[i][0]
  if(city.governor===name||g.gold<300)return 'Appointment unavailable'
  g.gold-=300;city.governor=name
  return name+' appointed · '+p.name
 }
 if(cmd==='retainer'){v.retainer=c.captains.some(o=>o.id===i)?i:null;return}
 const office=c.captains.find(o=>o.id===v.retainer)
 if(cmd==='hull')return build(g,p,[i],office)
 if(cmd==='package'){
  const layout=[...templates,...c.custom||[]][i]
  if(layout)return build(g,p,layout[1],office)
 }
 if(cmd==='rush'&&p.yard?.[0]?.left>1&&g.stores?.iron>=4){
  g.stores.iron-=4;p.yard[0].left=Math.max(1,p.yard[0].left-20)
  return 'Iron fittings installed'
 }
 if(cmd==='promote'&&Number.isInteger(i)&&i>0&&p.yard?.[i]){
  p.yard.unshift(...p.yard.splice(i,1))
  return 'Order moved to first berth'
 }
 if(cmd==='stopPlan'){delete p.replacements;return}
 if(office&&['replace','saveLayout'].includes(cmd)){
  const kinds=squadron(g,office).map(s=>s.kind).filter(k=>!classes[k].prizeOnly).slice(0,18)
  if(!kinds.length)return 'Assign a buildable hull first'
  if(cmd==='replace'){
   for(const port of g.ports)if(port.replacements?.officer===office.id)delete port.replacements
   p.replacements={kinds,officer:office.id,budget:5000,owner:g.seat}
   return 'Replacement program funded up to 5,000 g'
  }
  ;(c.custom??=[]).push([office.name+' · '+kinds.length+' hulls',kinds])
  if(c.custom.length>8)c.custom.shift()
  return 'Squadron blueprint saved'
 }
 return 'Order unavailable'
}
