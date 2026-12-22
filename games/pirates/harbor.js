// Harbor counters use the same unit-by-unit stock changes for quotes and orders.
import {goods,classes,hullStrength,colors,flagship,capacity,trade,dist,pier,spawn,price,salePrice,demand,specialty,active,fleet,hostile,canDock,visitingPort} from './voyage.js'
import {territoryIncome} from './empire.js'
import {expandWorks} from './fort.js'
import {assaultLimit,musketLimit} from './stations.js'
import {volunteerOffer,recruitVolunteer,replacementLevel} from './volunteers.js'
import {refitGuns,partsCost} from './mounts.js'
import {specialties,hireSoldier,roleAt} from './soldiers.js'
import {icon} from './icons.js'
import {boatCapacity,launchSeats,restockBoats} from './launch.js'

const work = [
  ['Oak ribs','+8% base hull strength and better armor'],
  ['Gun tackles','½ second faster base reload'],
  ['Topsails','+1.2 m/s under full sail'],
  ['Balanced rudder','+13% base turning speed'],
  ['Bilge pumps','+30% base pumping power'],
  ['Expanded hold','+25 cargo space']
]
const policies = [
  ['Trade','Collect 32 extra gold each minute'],
  ['Defence','Restore 15 fort strength each minute'],
  ['Industry','Deliver 6 repair timber each minute']
]
const paint = [
  ['Lagoon',colors[0]],['Midnight',0x192442],['Garnet',0x8d2028],
  ['Saffron',0xd18c23],['Ivory',0xf3dcac],['Juniper',0x18543c]
]
const lots=[1,10,Infinity], lotIndex=new WeakMap()
const expandedMarkets=new WeakSet(),heardNews=new WeakSet(),lastDeal=new WeakMap()
const sum=arr=>arr.reduce((a,b)=>a+b,0)
const button=(text,action,i=0,disabled=false,style='')=>
  '<button data-do="harbor:'+action+':'+i+'"'+(disabled?' disabled':'')+(style?' class="'+style+'"':'')+'>'+text+'</button>'
const row=(name,info,actions,style='')=>'<div class="row'+(style?' '+style:'')+'"><span>'+name+'<small>'+info+'</small></span>'+actions+'</div>'
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const gold=n=>n.toLocaleString('en-US')+' g'
export const yardTier=kind=>Math.max(1,Math.ceil((kind-6)/3))
const refitCost=(s,i)=>150+60*i+210*s.refit[i]
const upgradeCost=p=>300+250*p.level
// Price the fraction lost, so the same damage percentage costs the same
// to repair on an existing voyage after a hull balance change.
const repairCost=s=>Math.ceil(Math.max(0,1-s.hp/s.max)*(78+s.kind*26.4+36*s.refit[0])+Math.max(0,1-s.rig)*175+s.fire*80+s.flood*120+sum(s.water)*4+s.holes.length*14)+partsCost(s)
const batch=g=>lots[lotIndex.get(g)??0]
const queueLimit=3, wage=8
const musketPrice=160, hireLots=[1,4]
const specialists=[
  {action:'assault',field:'assault',name:'Assault sailors',glyph:'sword',price:55,limit:assaultLimit,
    duty:'Level 1 · 94 HP · 17 sword damage. Boards ships and storms forts.'},
  {action:'musketeer',field:'musketeers',name:'Musketeers',glyph:'musket',price:70,limit:musketLimit,
    duty:'Level 1 · Shoots at sailors within 96 m and gunports within 80 m.'}
]
const seconds=n=>Math.ceil(n)+'s'
const pct=job=>Math.floor(100*(1-job.left/job.duration))
const paused=(g,p)=>hostile(g,p)
const refund=job=>Math.floor(job.paid*(job.left===job.duration?1:.75))

// Every contract lives on its home port. Only simulation time counts toward work.
export function initYards(g){
  if(!Number.isSafeInteger(g.reserve)||g.reserve<0)g.reserve=0
  for(const p of g.ports)p.yard??=[]
}
function contract(g,p,i){
  const k=classes[i],reserve=Math.min(g.reserve,k.crew)
  const bonus=p.owned&&p.province?.governor==='Shipwright'?.8:1
  const duration=Math.max(15,Math.round((15+2*i+.21*i*i)*(1-.055*(p.level-1))*bonus))
  return {kind:i,duration,left:duration,paid:k.cost-wage*reserve,reserve}
}
// A remote charter pays and reserves crew for the entire squadron at once.
// It uses the same serial yard, cancellation and refund rules as local builds.
export function charterQuote(g,p,kinds){
  if(!p?.owned||paused(g,p)||!kinds.length||kinds.length+(p.yard?.length||0)>18)return
  const book={reserve:g.reserve||0},jobs=[]
  let total=0
  for(const i of kinds){
    if(!Number.isInteger(i)||!classes[i]||classes[i].prizeOnly||p.level<yardTier(i))return
    const job=contract(book,p,i)
    book.reserve-=job.reserve;total+=job.paid;jobs.push(job)
  }
  return {jobs,total,reserve:book.reserve}
}
export function charterFleet(g,p,kinds,officer){
  const quote=charterQuote(g,p,kinds)
  if(!quote||quote.total>g.gold)return false
  g.gold-=quote.total
  g.reserve=quote.reserve
  for(const job of quote.jobs)(p.yard??=[]).push({...job,officer,remote:true})
  return true
}
export function tickYards(g,dt,note=()=>{}){
  if(!Number.isFinite(dt)||dt<=0)return
  for(const p of g.ports){
    if(!p.yard?.length||paused(g,p))continue
    let remaining=dt
    while(p.yard.length&&remaining>0){
      const job=p.yard[0]
      if(job.remote&&!p.owned)break
      const spent=Math.min(remaining,job.left)
      job.left-=spent
      remaining-=spent
      if(job.left>1e-7)break
      job.left=0
      const at=launchSite(g,p,classes[job.kind])
      if(!at)break
      const ship=spawn(g,job.kind,at.x,at.z)
      restockBoats(ship)
      p.yard.shift()
      if(job.remote){
        ship.mission='Patrol';ship.patrol=p.id
        if(job.officer!=null)ship.commodore=job.officer
      }
      note(ship.name+' launched at '+p.name+' · '+ship.crew+' hands · '+(job.remote?'Patrolling home waters':'Following you'))
    }
  }
}
function progress(g,p,j){
  const job=p.yard[j]
  const percent=pct(job)
  const stage=paused(g,p)||job.remote&&!p.owned?'Suspended':j?'Queued':!job.left?'Awaiting clear water':
    percent<25?'Laying the keel':percent<60?'Planking the hull':percent<85?'Setting masts':'Fitting guns'
  const eta=p.yard.slice(0,j+1).reduce((n,q)=>n+q.left,0)
  return stage+' · '+percent+'%'+(eta&&!paused(g,p)?' · '+seconds(eta)+' to launch':'')
}
export function yardStatus(g){
  let yard=null,total=0
  for(const p of g.ports){
    if(!p.yard?.length)continue
    total+=p.yard.length
    if(!paused(g,p)&&(!p.yard[0].remote||p.owned)&&(!yard||p.yard[0].left<yard.left))yard=p.yard[0]
  }
  if(!total)return ''
  if(!yard)return 'Shipbuilding suspended · '+total
  return classes[yard.kind].name+' · '+(yard.left?seconds(yard.left):'Ready')+(total>1?' · +'+(total-1)+' more':'')
}
export function yardReport(g){
  const busy=g.ports.filter(p=>p.yard?.length)
  if(!busy.length)return ''
  return '<h3>Ships under construction</h3>'+busy.map(p=>p.yard.map((job,j)=>
    row(classes[job.kind].name+' · '+esc(p.name),progress(g,p,j),gold(job.paid)+' paid')).join('')).join('')
}

// Preview a transaction against isolated cargo, treasury and stock.
function exchange(g,p,i,sign,quote,max=batch(g)){
  const room=Math.max(0,capacity(flagship(g))-sum(g.cargo))
  const limit=Math.min(max,sign===1?Math.min(room,p.stock[i]):g.cargo[i])
  if(quote){
    g={...g,cargo:g.cargo.slice()}
    p={...p,stock:p.stock.slice()}
  }
  const start=g.gold
  let count=0
  while(count<limit && trade(g,p,i,sign)) count++
  return {count,value:Math.abs(g.gold-start)}
}
// Compare the entire load, including the effect of each sale on the next
// unit's price. Loot already aboard has no recorded purchase cost.
export function tradeNews(g,p){
  const deals=[],room=capacity(flagship(g))-sum(g.cargo)
  const localSales=[]
  for(const to of g.ports){
    if(to.id===p.id||hostile(g,to))continue
    const distance=Math.round(dist(pier(p),pier(to)))
    for(const i of demand(to)){
      const carried=g.cargo[i],buy=price(p,i),sell=salePrice(to,i,g.league)
      const here=carried?salePrice(p,i,g.league):buy,gain=sell-here
      if(gain<=0||!carried&&(!p.stock[i]||room<=0||g.gold<buy))continue
      const order=carried?{
        count:carried,
        cost:localSales[i]??=exchange(g,p,i,-1,true,carried).value,
        value:exchange(g,to,i,-1,true,carried).value
      }:shipment(g,p,{i,to})
      const extra=order.value-order.cost
      if(extra<=0)continue
      // Reward short runs while leaving room for a high-value ocean crossing.
      deals.push({to,i,carried,buy,sell,here,gain,distance,order,extra,score:extra/(1200+distance)})
    }
  }
  deals.sort((a,b)=>b.score-a.score||b.gain-a.gain)
  const results=[],last=lastDeal.get(p)
  const add=d=>{
    if(d&&results.length<3&&!results.some(r=>r.to.id===d.to.id))results.push(d)
  }
  // Keep the route the player just stocked on screen after prices move.
  if(last)add(deals.find(d=>d.carried&&d.to.id===last.to&&d.i===last.i))
  for(const d of deals)if(d.carried&&!results.some(r=>r.i===d.i))add(d)
  for(const d of deals)if(!results.some(r=>r.i===d.i))add(d)
  for(const d of deals)add(d)
  return results
}

// Buy only while each extra unit would still earn gold at today's prices.
// The exchange itself goes through the normal stock and hold checks.
function shipment(g,p,deal){
  const {i,to}=deal,source={...p,stock:p.stock.slice()},dest={...to,stock:to.stock.slice()}
  const max=Math.min(10,p.stock[i],capacity(flagship(g))-sum(g.cargo))
  let count=0,cost=0,value=0
  while(count<max){
    const next=price(source,i),payout=salePrice(dest,i,g.league)
    if(next+cost>g.gold||next>=payout)break
    source.stock[i]--;dest.stock[i]++;cost+=next;value+=payout;count++
  }
  return {count,cost,value}
}
function market(g,p,s){
  const special=specialty(p),wanted=demand(p),all=goods.map((_,i)=>i)
  const carried=all.filter(i=>g.cargo[i]&&!wanted.includes(i))
  const offers=new Set([special,...tradeNews(g,p).map(d=>d.i)])
  const buys=[...offers].filter(i=>!g.cargo[i]&&!wanted.includes(i)&&p.stock[i]>0)
  const rest=all.filter(i=>!wanted.includes(i)&&!carried.includes(i)&&!buys.includes(i))
  const open=expandedMarkets.has(p)
  function good(i){
    const buy=exchange(g,p,i,1,true),sell=exchange(g,p,i,-1,true)
    const info=[wanted.includes(i)||sell.count?'Pays '+gold(salePrice(p,i,g.league))+' for one':'',
      i===special?'Local specialty':'',p.stock[i]+' in port',g.cargo[i]?g.cargo[i]+' aboard':''].filter(Boolean)
    const label=buy.count?'Buy '+buy.count+' · '+gold(buy.value):p.stock[i]?'Buy · '+gold(price(p,i)):'Sold out'
    return row(goods[i],info.join(' · '),button(label,'buy',i,!buy.count)+
      (sell.count?button('Sell '+sell.count+' · '+gold(sell.value),'sell',i,false,'sell'):''),'trade-good')
  }
  const section=(name,list)=>list.length?'<h3>'+name+'</h3>'+list.map(good).join(''):''
  return '<div class="market"><div class="market-head"><strong>'+icon('chest')+' Cargo '+sum(g.cargo)+' / '+capacity(s)+'</strong>'+
    '<div class="trade-lots">Quantity '+lots.map((n,i)=>button(i===2?'Max':n,'lot',i,false,n===batch(g)?'on':'')).join('')+
    '</div><button data-do="show:Tavern">Tavern news</button></div>'+
    section('Wanted in '+esc(p.name),wanted)+section('In your hold',carried)+section('Local buys',buys)+
    (rest.length?button(open?'Show fewer goods':'Show '+rest.length+' more goods','list')+(open?rest.map(good).join(''):''):'')+'</div>'
}
function rumors(g,p){
  const open=heardNews.has(p),speaker=['Mara the broker','Silas the dockhand','Inés the trader','Finn the shipwright'][p.id%4]
  let html='<div class="trade-news"><div class="news-head"><span>'+icon('trade')+' '+speaker+'</span>'+
    button(open?'Hide trade news':'Ask for trade news','news')+'</div>'
  if(!open)return html+'</div>'
  const reports=tradeNews(g,p)
  html+=reports.length?'<small>“My contacts in '+esc(reports[0].to.name)+' need '+goods[reports[0].i].toLowerCase()+
    '. These are today’s prices. They may change while you sail.”</small>':
    '<small>“No better offers right now. Check the local market or ask again after the next shipment.”</small>'
  for(const d of reports){
    const {i,to,carried,distance,extra,order:{count,cost,value}}=d
    const range=distance<1000?distance+' m':(distance/1000).toFixed(1)+' km'
    const label='<strong>'+goods[i]+' → '+esc(to.name)+'</strong> · '+range
    const info=(carried?carried+' aboard · ':'')+'Sell '+count+' for '+gold(value)+
      ' · <i>+'+gold(extra)+(carried?' over selling here':' profit')+'</i>'
    let actions=carried?'':button('Buy '+count+' · '+gold(cost),'supply',to.id)
    actions+='<button'+(carried?' class="trade-route"':'')+' data-do="tradeRoute:'+to.id+'">Set course</button>'
    html+=row(label,info,actions,'trade-tip')
  }
  return html+'</div>'
}
const lifeboatPrice=40
const missingBoats=s=>boatCapacity(s)-launchSeats(s).length+(s.boatsLost||0)
const canSupplyBoats=(g,p,s)=>visitingPort(g)===p&&g.link==null&&active(s)&&(g.shoreVisit===p.id||canDock(s,p))
function lifeboats(g,p,s){
  const docked=canSupplyBoats(g,p,s)
  return localShips(g,p).filter(b=>b.boatsLost||boatCapacity(b)&&(b===s||missingBoats(b))).map(b=>{
    const slots=boatCapacity(b)+(b.boatsLost||0),n=missingBoats(b),cost=n*lifeboatPrice
    const label=n?'Replace '+n+' &middot; '+gold(cost):'Fully stocked'
    return row('Lifeboats &middot; '+esc(b.name),(slots-n)+' / '+slots+' aboard &middot; '+gold(lifeboatPrice)+' each',
      button(label,'boats',b.id,!docked||!n||b.moored||cost>g.gold))
  }).join('')
}
function yard(g,p,s){
  const cost=repairCost(s)
  let html='<h3>Shipwright · Tier '+p.level+'</h3>'
  html+=row(esc(s.name),Math.ceil(s.hp)+' / '+s.max+' hull · '+Math.round(s.rig*100)+'% rigging · '+s.holes.length+' patches or breaches',
    button(cost?'Repair · '+gold(cost):'Seaworthy','repair',0,!cost||g.gold<cost))
  html+=row('Repair timber',g.wood+' aboard · 1 per patch',button('+10 · 60 g','wood',0,g.gold<60))
  html+=lifeboats(g,p,s)
  html+='<h3>Building at '+esc(p.name)+' · '+p.yard.length+' queued · '+queueLimit+' local slots</h3>'
  html+='<p>Close the menu to advance construction. Each port builds one ship at a time. Ships launch here and sail to your flagship. Hostile yards suspend work until peace or capture.</p>'
  p.yard.forEach((job,j)=>{
    const k=classes[job.kind]
    html+=row((j+1)+'. '+k.name,progress(g,p,j)+'<meter min="0" max="100" value="'+pct(job)+'"></meter>'+
      gold(job.paid)+' paid · '+k.crew+' hands signed'+(job.reserve?' · '+job.reserve+' from reserve':''),
      button('Cancel · recover '+gold(refund(job)),'cancel',j))
  })
  html+='<h3>Legendary hulls</h3><p>Sea Kraken, Sea Emperor and Sea God must be taken by boarding. See Legendary hunts on the Chart.</p>'
  html+='<h3>Commission an escort</h3><p>Prices include a full crew and lifeboats on ships with davits. Your '+g.reserve+' reserve sailors take the first berths, saving '+wage+' gold each. Larger yards build heavier warships.</p>'
  classes.forEach((k,i)=>{
    if(k.prizeOnly)return
    const locked=p.level<yardTier(i),job=contract(g,p,i)
    const boats=boatCapacity(k)
    html+=row(k.name,k.guns+' guns · '+k.rows+' gun '+(k.rows===1?'deck':'decks')+' · '+k.crew+' hands'+
      ' · Berths for '+assaultLimit(k)+' raiders and '+musketLimit(k)+' musketeers'+
      (boats?' · '+boats+' lifeboat'+(boats===1?'':'s'):'')+' · '+seconds(job.duration),
      button(locked?'Tier '+yardTier(i):'Build · '+gold(job.paid),'launch',i,locked||job.paid>g.gold||p.yard.length>=queueLimit))
  })
  return html
}
function refits(g,s){
  let html='<h3>'+esc(s.name)+'</h3>'
  work.forEach(([name,info],i)=>{
    const cost=refitCost(s,i),max=s.refit[i]>=5
    html+=row(name+' · '+s.refit[i]+'/5',info,button(max?'Complete':gold(cost),'refit',i,max||cost>g.gold))
  })
  html+='<h3>Ship registry</h3><div class="row"><input id="hull-name" value="'+esc(s.name)+'" aria-label="Ship name" maxlength="28" style="min-width:0;flex:1;padding:.6em">'+button('Rename','name')+'</div>'
  paint.forEach(([name,col],i)=>{
    html+=row('<b style="color:#'+col.toString(16).padStart(6,'0')+'">◆</b> '+name,'Hull livery',button(s.color===col?'Applied':'Paint','paint',i,s.color===col))
  })
  return html
}
function crewQuote(g,s,limit=Infinity){
  const open=Math.min(limit,Math.max(0,classes[s.kind].crew-s.crew))
  const reserve=Math.min(open,g.reserve)
  const hires=Math.min(open-reserve,Math.floor(g.gold/wage))
  return {n:reserve+hires,reserve,cost:hires*wage}
}
const localShips=(g,p)=>fleet(g).filter(b=>active(b)&&(b.id===g.flag||dist(b,pier(p))<=220))
function volunteers(g,p,s){
  if(hostile(g,p))return ''
  const local=volunteerOffer(g,p),from=pier(p)
  let lead=null
  for(const port of g.ports){
    if(port===p||hostile(g,port))continue
    const offer=volunteerOffer(g,port)
    if(!offer?.available||offer.role===local?.role||replacementLevel(s,offer)===0)continue
    const distance=dist(from,pier(port))
    if(!lead||distance<lead.distance)lead={offer,port,distance}
  }
  if(!local&&!lead)return ''
  let html='<h3>Volunteers</h3>'
  if(local){
    const {role,level,title,benefit,available,refillIn}=local
    const station=specialists.find(r=>r.field===role)
    const hired=s[role]||0,max=station.limit(s),replace=replacementLevel(s,local)
    const label=!available?'None left':replace===0?'Berths full':replace?'Replace Lv '+replace:'Recruit 1'
    const status=available?available+' available · Free':
      'More in '+Math.floor(refillIn/60)+':'+String(refillIn%60).padStart(2,'0')+' at sea'
    html+=row(icon(station.glyph)+' '+esc(title)+' · Level '+level,
      esc(benefit)+'<br><i>'+status+'</i> · '+hired+' / '+max+' '+(role==='assault'?'assault':'musket')+' berths filled',
      button(label,'volunteer',0,!available||replace===0,'gold'),'volunteer')
  }
  if(lead){
    const {offer,port,distance}=lead
    const range=distance<1000?Math.round(distance)+' m':(distance/1000).toFixed(1)+' km'
    html+=row(icon('compass')+' '+esc(port.name)+' · '+range,
      esc(offer.title)+' · Level '+offer.level+' · '+offer.available+' available',
      '<button data-do="crewRoute:'+port.id+'">Set course</button>','volunteer-lead')
  }
  return html
}
// Sign a named specialist directly onto any friendly ship at the pier.
const recruiting=new WeakMap()
function barracks(g,p,s,ships){
  const selection=recruiting.get(g)
  const target=ships.find(b=>b.id===selection?.id)||s
  if(selection&&selection.id!==target.id)recruiting.set(g,{id:target.id,role:selection.role})
  const roster=selection?.role||'musketeers'
  const limit=roster==='musketeers'?musketLimit(target):assaultLimit(target)
  const full=(target[roster]||0)>=limit
  const duty=Array.from({length:target[roster]||0},(_,i)=>roleAt(target,roster,i)?.name||'Regular')
  let html='<h3>Recruit a specialist</h3><p>Assign recruits at this pier. Press C at sea to give orders.</p>'
  if(ships.length>1)html+='<div>'+ships.map(b=>button(esc(b.name),'recruitShip',b.id,false,b===target?'on':'')).join('')+'</div>'
  html+='<div>'+['Musketeers','Assault'].map((name,i)=>button(name,'recruitTab',i,false,roster===name.toLowerCase()?'on':'')).join('')+'</div>'
  html+='<p>'+esc(target.name)+' &middot; '+duty.length+' / '+limit+' assigned'+(duty.length?' &middot; '+[...new Set(duty)].map(n=>duty.filter(t=>t===n).length+' '+n).join(', '):'')+'</p>'
  for(const [i,r] of specialties.entries()){
    if(r.roster!==roster)continue
    const stats=r.range?r.range+' m &middot; '+r.load+' s reload':r.hp+' HP &middot; '+r.cut+' melee'
    html+=row(icon(r.range?'musket':'sword')+' '+r.name,r.description+'<br>'+stats,
      button(full?'Full':'Hire &middot; '+gold(r.cost),'specialist',i,full||g.gold<r.cost)+
      (duty.length+4<=limit?button('Hire 4 &middot; '+gold(4*r.cost),'squad',i,g.gold<4*r.cost):''))
  }
  return html
}
function tavern(g,p,s){
  const ships=localShips(g,p)
  let html=rumors(g,p)+volunteers(g,p,s)+'<h3>Captain’s armory</h3>'
  if(g.armory)html+=row(icon('musket')+' Weapons and equipment','Equip weapons, browse local stock and sell loot.',button('Browse armory','musket'))
  else html+=row(icon('musket')+' Captain’s musket','Yours on every ship. Use X or D-pad left to equip or stow on foot.',
    button(g.hasMusket?'Owned':'Buy · '+gold(musketPrice),'musket',0,g.hasMusket||g.gold<musketPrice))
  html+='<h3>Specialists · '+esc(s.name)+'</h3><p>These extra berths stay with this ship. Replace fallen specialists here.</p>'
  for(const role of specialists){
    const hired=s[role.field]??0,max=role.limit(s)
    const fill=Math.min(max-hired,Math.floor(g.gold/role.price))
    const raiders=role.field==='assault'
    html+=row(icon(role.glyph)+' '+role.name+' · '+hired+' / '+max,role.duty,
      hired>=max?button('Full',role.action,1,true):hireLots.map(n=>
        button('Hire '+n+' · '+gold(n*role.price),role.action,n,hired+n>max||g.gold<n*role.price)).join('')+
        (fill>4?button((fill+hired===max?(raiders?'Fill party':'Fill deck'):'Hire max')+' &middot; '+fill+' for '+gold(fill*role.price),raiders?'fillAssault':'fillWatch',fill):''))
  }
  html+=barracks(g,p,s,ships)
  html+='<h3>Reserve · '+g.reserve+' sailors</h3><p>Sign sailors for '+gold(wage)+' each. Ships take reserves first, then hire as many new hands as you can afford. Short crews reload slowly.</p>'
  html+=row('Recruit ahead','Reserve sailors can staff a new build or replace casualties in port.',
    [1,10,50].map(n=>button('+'+n+' · '+gold(wage*n),'reserve',n,g.gold<wage*n)).join(''))
  html+='<h3>Flagship and nearby escorts</h3><p>Escorts within 220 m of this pier can take on hands.</p>'
  for(const b of [s,...ships.filter(b=>b!==s)]){
    const max=classes[b.kind].crew,{n,reserve,cost}=crewQuote(g,b)
    html+=row(esc(b.name)+(b===s?' · Flagship':''),b.crew+' / '+max+' sailors'+
      (n?' · '+reserve+' from reserve · '+(n-reserve)+' new hires':''),
      (b===s?button('Add 1','hire',1,!n):'')+
      button(b.crew>=max?'Full crew':n?'Add '+n+' · '+gold(cost):'Lacking gold','muster',b.id,!n))
  }
  return html
}
function govern(g,p){
  if(!p.owned){
    return p.id===0?'<h3>Charter of Tortuga</h3>'+row('Take office','Collect port income and set development policy.',button('Buy · 900 g','charter',0,g.gold<900)):
      '<h3>Foreign territory</h3><p>Capture the port before appointing a governor.</p>'
  }
  const cost=upgradeCost(p)
  let html='<h3>'+esc(p.name)+' · Tier '+p.level+'</h3><p>'+gold(territoryIncome(g,p))+' per minute · Fort '+Math.round(p.fort)+'% · '+p.policy+' policy</p>'
  html+=row('Develop the port','Higher income and shipyard tier',button(p.level>=5?'Complete':'Expand · '+gold(cost),'expand',0,p.level>=5||cost>g.gold))
  html+='<h3>Governor’s orders</h3>'
  const repairQuote=rebuildCost(p)
  html+=row('Government guard',(p.guardBonus||0)+' troops stationed · Slows enemy occupation',button('Hire 10 · 650 g','guard',0,g.gold<650||(p.guardBonus||0)>=150))
  html+=row('Rebuild island','Repair damaged buildings, ramparts and coastal batteries',button(repairQuote?'Restore · '+repairQuote+' g':'Intact','rebuild',0,!repairQuote||repairQuote>g.gold))
  policies.forEach(([name,info],i)=>{html+=row(name,info,button(p.policy===name?'Active':'Assign','policy',i,p.policy===name))})
  return html
}
export function harbor(g,p,tab){
  initYards(g)
  const s=flagship(g)
  if(tab==='Shipyard') return yard(g,p,s)
  if(tab==='Refit') return refits(g,s)
  if(tab==='Tavern') return tavern(g,p,s)
  if(tab==='Governor') return govern(g,p)
  return market(g,p,s)
}

// Search seaward in widening arcs. A mass purchase must not stack hulls.
export function launchSite(g,p,k){
  const dock=pier(p)
  for(let ring=1;ring<=20;ring++){
    const r=ring*38+k.length*.5
    for(let j=0;j<ring*7;j++){
      const a=(j%2?-1:1)*Math.ceil(j/2)*Math.PI/(ring*7)
      const at={x:dock.x+r*Math.sin(a),z:dock.z+r*Math.cos(a)}
      if(!g.ports.some(q=>dist(q,at)<q.r+k.length*.5+12) &&
         !g.ships.some(b=>dist(b,at)<(k.length+b.length)*.56+6)) return at
    }
  }
}
export function rebuildCost(p){
 return Math.ceil(Math.max(0,100-p.fort)*6+Object.values(p.masonry||{}).reduce((n,v)=>n+(100-v)*.3,0)
  +Object.values(p.buildingDamage||{}).reduce((n,v)=>n+v*.35,0))
}
export function purchase(g,p,action,index=0){
  const s=flagship(g),i=Number(index)
  const insufficient='Not enough gold.'
  // Surviving captains can run the town and order a replacement after a wreck.
  const local=g.shoreVisit===p?.id&&['guard','rebuild','charter','expand','policy','reserve','launch','cancel','news','list'].includes(action)
  if(!s||(!active(s)&&!local)||!g.ports.includes(p)||paused(g,p)||!Number.isSafeInteger(i)||i<0||!Number.isFinite(g.gold)||g.gold<0)return 'Order unavailable.'
  initYards(g)
  if(action==='news'||action==='list'){
    const expanded=action==='news'?heardNews:expandedMarkets
    if(expanded.has(p))expanded.delete(p)
    else expanded.add(p)
    return ''
  }
  if(action==='supply'){
    const deal=tradeNews(g,p).find(d=>d.to.id===i&&!d.carried)
    if(!deal)return 'That offer has changed.'
    const {order}=deal
    if(!order.count)return 'Check cargo space, stock and gold.'
    const {count,value}=exchange(g,p,deal.i,1,false,order.count)
    lastDeal.set(p,{to:i,i:deal.i})
    return 'Loaded '+count+' '+goods[deal.i].toLowerCase()+' for '+gold(value)+' · Bound for '+deal.to.name
  }
  if(action==='musket'&&i===0){
    if(g.hasMusket)return 'You already own a musket.'
    if(g.gold<musketPrice)return insufficient
    g.gold-=musketPrice
    g.hasMusket=true
    return 'Musket ready · On foot, use X or D-pad left to equip or stow.'
  }
  if(['recruitShip','recruitTab','specialist','squad'].includes(action)){
    const chosen=recruiting.get(g)||{id:s.id,role:'musketeers'}
    const ships=localShips(g,p)
    const target=ships.find(b=>b.id===(action==='recruitShip'?i:chosen.id))||s
    if(action==='specialist'||action==='squad'){
      if(target.id!==chosen.id)return 'Choose a ship at this pier.'
      if(action==='squad'){
        const specialist=specialties[i]
        if(!specialist||!active(target)||target.faction)return 'No specialist berths available.'
        const limit=specialist.roster==='assault'?assaultLimit(target):musketLimit(target)
        if((target[specialist.roster]||0)+4>limit)return 'Not enough specialist berths.'
        if(g.gold<specialist.cost*4)return insufficient
        for(let j=0;j<4;j++)hireSoldier(g,target,i)
        return 'Four recruits joined the '+(specialist.roster==='assault'?'boarding party':'firing line')+' on '+target.name+'.'
      }
      return hireSoldier(g,target,i)
    }
    recruiting.set(g,{id:target.id,role:action==='recruitTab'&&i<2?['musketeers','assault'][i]:chosen.role})
    return ''
  }
  if(action==='volunteer'&&i===0)return recruitVolunteer(g,p,s)
  const bulk=action==='fillWatch'||action==='fillAssault'
  const role=specialists.find(r=>r.action===(action==='fillWatch'?'musketeer':action==='fillAssault'?'assault':action))
  if(role&&(bulk?i>0:hireLots.includes(i))){
    const hired=s[role.field]??0
    if(bulk&&i!==Math.min(role.limit(s)-hired,Math.floor(g.gold/role.price)))return 'Recruitment quote has changed.'
    if(hired+i>role.limit(s))return 'Not enough specialist berths.'
    if(g.gold<i*role.price)return insufficient
    g.gold-=i*role.price
    if(s.squads?.[role.field])s.squads[role.field]=Array.from({length:hired+i},(_,n)=>n<hired?s.squads[role.field][n]??null:null)
    s[role.field]=hired+i
    return role.name+' aboard '+s.name+' · '+s[role.field]+' / '+role.limit(s)
  }
  if(action==='lot' && i<lots.length){
    lotIndex.set(g,i)
    return i===2?'Trading the largest available lot.':'Lot size set to '+lots[i]+'.'
  }
  if((action==='buy'||action==='sell') && i<goods.length){
    const buy=action==='buy'
    const {count,value}=exchange(g,p,i,buy?1:-1,false)
    if(!count) return buy?'Check cargo space, stock and gold.':'None aboard.'
    return (buy?'Bought ':'Sold ')+count+' '+goods[i].toLowerCase()+' for '+gold(value)+'.'
  }
  if(action==='launch' && classes[i]&&!classes[i].prizeOnly){
    const k=classes[i],job=contract(g,p,i)
    if(p.level<yardTier(i)) return 'Visit a tier '+yardTier(i)+' yard.'
    if(p.yard.length>=queueLimit)return 'This shipyard is full.'
    if(g.gold<job.paid) return insufficient
    g.gold-=job.paid
    g.reserve-=job.reserve
    p.yard.push(job)
    return k.name+' commissioned · '+seconds(p.yard.reduce((n,q)=>n+q.left,0))+' to launch'
  }
  if(action==='cancel'&&i<p.yard.length){
    const [job]=p.yard.splice(i,1)
    g.gold+=refund(job)
    g.reserve+=job.reserve
    return classes[job.kind].name+' cancelled · '+gold(refund(job))+' returned'
  }
  if(action==='repair'){
    const cost=repairCost(s)
    if(g.gold<cost) return insufficient
    g.gold-=cost
    s.hp=s.max;s.rig=1;s.fire=0;s.flood=0;s.list=0
    s.holes=[];s.scars=[];s.water.fill(0);refitGuns(s)
    return 'Hull sealed, bilges dry and rigging restored.'
  }
  if(action==='boats'){
    if(!canSupplyBoats(g,p,s))return 'Dock at this pier before replacing lifeboats.'
    const target=localShips(g,p).find(b=>b.id===(i||s.id))
    if(!target||target.moored)return 'Bring that ship to the pier first.'
    const n=missingBoats(target),cost=lifeboatPrice*n
    if(!n)return boatCapacity(target)?'All lifeboats aboard.':'This hull has no davits.'
    if(g.gold<cost)return insufficient
    restockBoats(target);delete target.boatsLost
    delete target.boatDrop
    g.gold-=cost
    return target.name+' received '+n+' lifeboat'+(n===1?'':'s')+' for '+gold(cost)+'.'
  }
  if(action==='wood'){
    if(g.gold<60) return insufficient
    g.gold-=60;g.wood+=10
    return '10 repair timber stowed.'
  }
  if(action==='refit' && i<work.length){
    if(s.refit[i]>=5) return 'Refit complete.'
    const cost=refitCost(s,i)
    if(g.gold<cost) return insufficient
    g.gold-=cost;s.refit[i]++
    if(i===0){const max=hullStrength(s.kind,s.refit[0]);s.hp+=max-s.max;s.max=max}
    return work[i][0]+' upgraded to level '+s.refit[i]+'.'
  }
  if(action==='paint' && i<paint.length){
    s.color=paint[i][1]
    return paint[i][0]+' livery applied.'
  }
  if(action==='name'){
    const name=globalThis.document?.getElementById('hull-name')?.value.trim().replace(/\s+/g,' ')
    if(!name || !/^[\p{L}\p{N} .’-]{1,28}$/u.test(name.replaceAll("'",'’'))) return 'Use letters, numbers, spaces, apostrophes or hyphens.'
    s.name=name.replaceAll("'",'’')
    return s.name+' entered in the register.'
  }
  if(action==='reserve'&&[1,10,50].includes(i)){
    if(g.gold<wage*i)return insufficient
    g.reserve+=i
    g.gold-=i*wage
    return g.reserve+' in reserve.'
  }
  if(action==='muster'||(action==='hire'&&i<=1)){
    const target=action==='hire'?s:localShips(g,p).find(b=>b.id===i)
    if(!target)return 'Bring that ship to the pier first.'
    const {n,reserve,cost}=crewQuote(g,target,action==='hire'&&i===1?1:Infinity)
    if(n<1)return target.crew>=classes[target.kind].crew?'All berths filled.':insufficient
    g.reserve-=reserve
    g.gold-=cost
    target.crew+=n
    return target.name+' · '+n+' joined the crew.'
  }
  if(action==='charter' && p.id===0 && !p.owned){
    if(g.gold<900) return insufficient
    g.gold-=900;p.owned=true;p.faction=0;p.color=colors[0];p.policy='Trade'
    return 'Tortuga now pays you port dues.'
  }
  if(action==='expand' && p.owned && p.level<5){
    const cost=upgradeCost(p)
    if(g.gold<cost) return insufficient
    g.gold-=cost;expandWorks(p)
    return 'Port expanded to tier '+p.level+'.'
  }
  if(action==='rebuild'&&p.owned){
    const cost=rebuildCost(p)
    if(g.gold<cost)return insufficient
    g.gold-=cost;p.fort=100;delete p.masonry;p.wallRevision=(p.wallRevision||0)+1
    delete p.collapse;delete p.rubble
    delete p.buildingDamage;p.townRevision=(p.townRevision||0)+1
    return 'Ramparts restored.'
  }
  if(action==='guard'&&p.owned&&(p.guardBonus||0)<150){
    if(g.gold<650)return insufficient
    g.gold-=650;p.guardBonus=(p.guardBonus||0)+10
    return 'Ten troops joined the garrison.'
  }
  if(action==='policy' && p.owned && i<policies.length){
    p.policy=policies[i][0]
    return 'Governor assigned to '+p.policy+'.'
  }
  return 'Order unavailable.'
}
