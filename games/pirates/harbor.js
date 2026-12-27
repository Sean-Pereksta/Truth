// Harbor counters use the same unit-by-unit stock changes for quotes and orders.
import {goods,classes,shipRank,hullStrength,colors,flagship,capacity,trade,dist,pier,spawn,price,salePrice,demand,specialty,active,fleet,hostile,canDock,visitingPort} from './voyage.js'
import {territoryIncome} from './empire.js'
import {expandWorks} from './fort.js'
import {assaultLimit,musketLimit} from './stations.js'
import {volunteerOffer,recruitVolunteer,replacementLevel} from './volunteers.js'
import {refitGuns,partsCost} from './mounts.js'
import {specialties,hireSoldier,hireDraft,draftQuote} from './soldiers.js'
import {barracks,boatTypes,fittings,assaultBoat} from './defenses.js'
import {nextQuarters} from './reserve.js'
import {icon} from './icons.js'
import {boatCapacity,launchSeats,restockBoats,spareDavits} from './launch.js'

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
export const yardTier=kind=>classes[kind]?.tier??Math.max(1,Math.ceil((kind-6)/3))
const refitCost=(s,i)=>150+60*i+210*s.refit[i]
const upgradeCost=p=>300+250*p.level
// Price the fraction lost, so the same damage percentage costs the same
// to repair on an existing voyage after a hull balance change.
const repairCost=s=>Math.ceil(Math.max(0,1-s.hp/s.max)*(78+shipRank(s)*26.4+36*s.refit[0])+Math.max(0,1-s.rig)*175+s.fire*80+s.flood*120+sum(s.water)*4+s.holes.length*14+(s.scars?.length||0))+partsCost(s)
const batch=g=>lots[lotIndex.get(g)??0]
const queueLimit=3, wage=8
const musketPrice=160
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
  const rank=k.rank??i
  const duration=Math.max(15,Math.round((15+2*rank+.21*rank*rank)*(1-.055*(p.level-1))*bonus))
  return {owner:g.seat,kind:i,duration,left:duration,paid:k.cost-wage*reserve,reserve}
}
// A remote charter pays and reserves crew for the entire squadron at once.
// It uses the same serial yard, cancellation and refund rules as local builds.
export function charterQuote(g,p,kinds){
  if(!p?.owned||paused(g,p)||!kinds.length||kinds.length+(p.yard?.length||0)>18)return
  const book={reserve:g.reserve||0,seat:g.seat},jobs=[]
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
    if(!p.yard?.length)continue
    let remaining=dt
    while(p.yard.length&&remaining>0){
      const job=p.yard[0]
      const owner=g.captains?.[job.owner]||g
      if(paused(owner,p)||job.remote&&!p.owned)break
      const spent=Math.min(remaining,job.left)
      job.left-=spent
      remaining-=spent
      if(job.left>1e-7)break
      job.left=0
      const at=launchSite(g,p,classes[job.kind])
      if(!at)break
      const ship=spawn(owner,job.kind,at.x,at.z)
      restockBoats(ship)
      p.yard.shift()
      if(job.remote&&!job.follow){
        ship.mission='Patrol';ship.patrol=p.id
        if(job.officer!=null)ship.commodore=job.officer
      }
      const notify=owner.note||note
      notify(ship.name+' launched at '+p.name+' · '+ship.crew+' hands · '+(job.remote&&!job.follow?'Patrolling home waters':'Following you'))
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
const missingBoats=s=>spareDavits(s).length+(s.boatsLost||0)
const canSupplyBoats=(g,p,s)=>visitingPort(g)===p&&g.link==null&&active(s)&&(g.shoreVisit===p.id||canDock(s,p))
function lifeboats(g,p,s){
  const docked=canSupplyBoats(g,p,s)
  return localShips(g,p).filter(b=>b.boatsLost||boatCapacity(b)&&(b===s||missingBoats(b))).map(b=>{
    const slots=boatCapacity(b)+(b.boatsLost||0),n=missingBoats(b),cost=n*lifeboatPrice
    const label=n?'Replace '+n+' &middot; '+gold(cost):b.lootDavits?'Out looting':'Fully stocked'
    return row('Lifeboats &middot; '+esc(b.name),launchSeats(b).length+' / '+slots+' aboard &middot; '+gold(lifeboatPrice)+' each',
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
  html+='<h3>Legendary hulls</h3><p>Open Council → Wanted to hunt legends, intercept a citadel or track a roaming admiral. Board the vessel to take it alive.</p>'
  html+='<h3>Commission an escort</h3><p>Prices include a full crew and lifeboats on ships with davits. Your '+g.reserve+' reserve sailors take the first berths, saving '+wage+' gold each. Larger yards build heavier warships.</p>'
  classes.forEach((k,i)=>{
    if(k.prizeOnly)return
    const locked=p.level<yardTier(i),job=contract(g,p,i)
    const boats=boatCapacity(k)
    if([23,26,29].includes(i))html+='<h3>'+({raider:'Raiders',galley:'Galleys',gunship:'Gunships'})[k.role]+'</h3>'
    const forte=k.role==='gunship'?'Marksmen +'+Math.round(k.rangeBonus*100)+'% range, +'+Math.round(k.accuracyBonus*100)+'% accuracy · ':
      k.role==='raider'?'Fast assault launches · ':k.role==='galley'?'Reinforced grapples and oars · ':''
    html+=row(k.name,forte+k.guns+' guns · '+k.rows+' gun '+(k.rows===1?'deck':'decks')+' · '+k.crew+' hands'+
      ' · '+hullStrength(i)+' hull · Berths for '+assaultLimit(k)+' raiders and '+musketLimit(k)+' musketeers'+
      (boats?' · '+boats+' lifeboat'+(boats===1?'':'s'):'')+' · '+seconds(job.duration),
      button(locked?'Tier '+yardTier(i):'Build · '+gold(job.paid),'launch',i,locked||job.paid>g.gold||p.yard.length>=queueLimit))
  })
  return html
}
const fittingShip=new WeakMap()
const defenseTarget=(g,p,s)=>localShips(g,p).find(v=>v.id===(fittingShip.get(g)??s.id))
function military(g,p,s){
  const ships=localShips(g,p)
  const target=defenseTarget(g,p,s)||s
  fittingShip.set(g,target.id)
  const q=barracks(target),next=nextQuarters(target)
  let html='<h3>Boarding &amp; defense</h3>'
  if(ships.length>1)html+='<div class="sign-ship">'+ships.map(b=>button(esc(b.name),'fortifyShip',b.id,false,b===target?'on':'')).join('')+'</div>'
  html+='<small>'+esc(target.name)+' &middot; '+q.name+' &middot; '+(target.assault||0)+' / '+assaultLimit(target)+' soldiers below deck</small>'
  if(next){
    const space=next.cargo-q.cargo
    const crowded=target===s&&sum(g.cargo||[])>capacity(s)-space
    html+=row(next.name,'+'+(next.extra-q.extra)+' more berths &middot; Uses '+space+' cargo space'+(crowded?' &middot; Unload cargo first':''),
      button(gold(next.cost),'quarters',(target.barracks||0)+1,crowded||g.gold<next.cost))
  }else html+='<small>No room for further quarters on this hull.</small>'
  html+='<details><summary>Defensive fittings</summary>'
  fittings.forEach(([id,name,cost,description],i)=>{
    const owned=target.defenses?.[id]
    html+=row(name,description,button(owned?'Fitted':gold(cost),'fitting',i,owned||g.gold<cost))
  })
  html+='</details>'
  if(boatCapacity(target)){
    html+='<details><summary>Raiding boats &middot; '+assaultBoat(target).name+'</summary>'
    boatTypes.forEach(({name,seats,speed,hp,cost},i)=>{
      const equipped=(target.raidBoat||0)===i,paid=!i||target.ownedBoats?.includes(i)
      html+=row(name,seats+' soldiers &middot; '+Math.round(speed*100)+'% speed &middot; '+Math.round(hp*100)+'% hull',
        button(equipped?'Equipped':paid?'Equip':gold(cost),'raidBoat',i,equipped||!paid&&g.gold<cost))
    })
    html+='</details>'
  }
  return html
}
function refits(g,s,p){
  let html='<h3>'+esc(s.name)+'</h3>'
  work.forEach(([name,info],i)=>{
    const cost=refitCost(s,i),max=s.refit[i]>=5
    html+=row(name+' · '+s.refit[i]+'/5',info,button(max?'Complete':gold(cost),'refit',i,max||cost>g.gold))
  })
  html+=military(g,p,s)
  html+='<h3>Ship registry</h3><div class="row"><input id="hull-name" value="'+esc(s.name)+'" aria-label="Ship name" maxlength="28" style="min-width:0;flex:1;padding:.6em">'+button('Rename','name')+'</div>'
  paint.forEach(([name,col],i)=>{
    html+=row('<b style="color:#'+col.toString(16).padStart(6,'0')+'">◆</b> '+name,'Hull livery',button(s.color===col?'Applied':'Paint','paint',i,s.color===col))
  })
  return html
}
// Ordinary hands are always available. Only specialists have island rosters.
function crewQuote(g,s,limit=Infinity){
  const open=Math.min(limit,Math.max(0,classes[s.kind].crew-s.crew))
  const reserve=Math.min(open,g.reserve??0)
  const hires=Math.min(open-reserve,Math.floor(g.gold/wage))
  return {n:reserve+hires,reserve,cost:hires*wage}
}
function crewRow(g,s){
  const {n,cost,reserve}=crewQuote(g,s),max=classes[s.kind].crew
  const label=s.crew>=max?'Crew full':!n?'Need '+gold(wage):
    (s.crew+n===max?'Fill crew':'Add '+n)+' · '+gold(cost)
  return row(esc(s.name),s.crew+' / '+max+' crew'+(reserve?' · '+reserve+' from reserve':''),
    button(label,'muster',s.id,!n))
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
    const hired=s[role]||0,max=role==='assault'?assaultLimit(s):musketLimit(s),replace=replacementLevel(s,local)
    const label=!available?'None left':replace===0?'Berths full':replace?'Replace Lv '+replace:'Recruit 1'
    const status=available?available+' available · Free':
      'More in '+Math.floor(refillIn/60)+':'+String(refillIn%60).padStart(2,'0')+' at sea'
    html+=row(icon(role==='assault'?'sword':'musket')+' '+esc(title)+' · Level '+level,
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
// Signing lists belong to the island, including after saving or a change
// of captain. Visiting another counter never rolls a new selection.
const recruiting=new WeakMap()
const names=['Ari','Kit','Sal','Mara','Cass','Eli','Inez','Cal','Will','Bea','Tom','Luz','Finn','Ana','Ed','Sol']
const surnames=['Marin','Thorne','Reed','Fontaine','Ward','Pike','Silva','Grey','Quill','Bell','Vega','Costa','Cruz']
export function tavernRoster(g,p){
 if(!p.signing||p.signing.until<=g.t){
  const seed=p.id*13+Math.floor(g.t/600)*7
  const list=Array.from({length:3+seed%3},(_,i)=>{
   const n=seed+i*7
   const id=i%2?12+(seed+2+(i>>1)*3)%(specialties.length-12):(seed+5+(i>>1)*5)%12
   return {id,name:names[n%names.length]+' '+surnames[(p.id+n*5)%surnames.length]}
  })
  p.signing={list,until:g.t+600}
 }
 return p.signing
}
export function tavern(g,p,s,tab='All',index=0){
 const ships=localShips(g,p)
 const target=ships.find(b=>b.id===recruiting.get(g))||s
 recruiting.set(g,target.id)
 let html=''
 if(tab==='All'||tab==='Hire'){
  const {list,until}=tavernRoster(g,p)
  if(ships.length>1)html+='<div class="sign-ship">'+ships.map(b=>button(esc(b.name),'recruitShip',b.id,false,b===target?'on':'')).join('')+'</div>'
  if(!list.length)html+='<p>No specialists left here. Try another island.</p>'
  else{
   const pos=(index+list.length)%list.length,person=list[pos],role=specialties[person.id]
   const limit=role.range?musketLimit(target):assaultLimit(target),used=target[role.roster]||0
   const stats=role.range?Math.round(role.range*(1+(target.rangeBonus||0)))+' m · '+role.load+' s reload':role.hp+' HP · '+role.cut+' melee'
   html+='<div class="candidate"><button data-do="browse:-1" aria-label="Previous recruit">‹</button><div><small>'+esc(role.name)+' · '+(pos+1)+' / '+list.length+'</small><h3>'+person.name+'</h3>'+role.description+'<small>'+stats+' · '+used+'/'+limit+' berths</small></div><button data-do="browse:1" aria-label="Next recruit">›</button></div>'+
    button(used>=limit?'Full':'Hire · '+gold(role.cost),'specialist',person.id,used>=limit||role.cost>g.gold,'gold')
  }
  html+='<small>New specialists in '+Math.ceil((until-g.t)/60)+' min at sea</small>'
  for(const r of ['assault','musketeers']){
   const {count,cost,price}=draftQuote(g,target,r)
   const limit=r==='assault'?assaultLimit(target):musketLimit(target),n=target[r]||0
   html+=row(r==='assault'?'Regular marines':'Line musketeers',n+'/'+limit+' berths &middot; '+gold(price)+' each',
     button(count?'Hire '+count+' &middot; '+gold(cost):n>=limit?'Full':'Need gold',r==='assault'?'marines':'rifles',target.id,!count))
  }
  if(tab==='Hire'&&ships.includes(target)&&target.crew<classes[target.kind].crew)html+=crewRow(g,target)
 }
 if(tab==='All'||tab==='Hands'){
  html+='<h3>Deckhands · '+gold(wage)+' each</h3><small>Always available · '+(g.reserve??0)+' in reserve</small>'
  for(const b of ships)html+=crewRow(g,b)
  html+=row('Sign a reserve hand','Reserves fill vacancies first, including on new ships.',button('Add · '+gold(wage),'reserve',1,g.gold<wage))
  html+=volunteers(g,p,s)
 }
 if(tab==='All'||tab==='News')html+=rumors(g,p)
 if(tab==='All'||tab==='Work')html+=g.armory?button('Browse armory','musket'):button(g.hasMusket?'Owned':'Buy musket · '+gold(musketPrice),'musket',0,g.hasMusket||g.gold<musketPrice)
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
  if(tab==='Refit') return refits(g,s,p)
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
  if(action==='recruitShip'){
    if(localShips(g,p).some(v=>v.id===i))recruiting.set(g,i)
    return ''
  }
  if(action==='fortifyShip'){
    if(localShips(g,p).some(v=>v.id===i))fittingShip.set(g,i)
    return ''
  }
  if(action==='marines'||action==='rifles'){
    const target=localShips(g,p).find(b=>b.id===i)
    if(target?.raidDavits)return 'Recover your boats first.'
    return hireDraft(g,target,action==='marines'?'assault':'musketeers')
  }
  if(action==='quarters'||action==='fitting'||action==='raidBoat'){
    const t=defenseTarget(g,p,s)
    if(!t||t.detached||t.moored||t.faction||t.raidDavits)return 'Recover your boats and bring that ship to the pier.'
    if(action==='quarters'){
      const next=nextQuarters(t)
      if(!next||i!==(t.barracks||0)+1)return 'No more space below deck.'
      if(g.gold<next.cost)return insufficient
      if(t===s&&sum(g.cargo||[])>capacity(t)+barracks(t).cargo-next.cargo)return 'Unload cargo first.'
      t.barracks=i;t.barracksCargo=next.cargo
      g.gold-=next.cost
      return next.name+' built. Hire marines at the tavern.'
    }
    if(action==='fitting'&&fittings[i]){
      const [id,name,cost]=fittings[i]
      if(t.defenses?.[id])return 'Already fitted.'
      if(g.gold<cost)return insufficient
      ;(t.defenses??={})[id]=true
      g.gold-=cost
      return name+' installed.'
    }
    if(action==='raidBoat'&&boatTypes[i]&&boatCapacity(t)){
      const kit=boatTypes[i]
      if(i&&!t.ownedBoats?.includes(i)){
        if(g.gold<kit.cost)return insufficient
        g.gold-=kit.cost
        ;(t.ownedBoats??=[]).push(i)
      }
      t.raidBoat=i
      return kit.name+' equipped for future raids.'
    }
    return 'Order unavailable.'
  }
  if(action==='specialist'){
    const target=localShips(g,p).find(b=>b.id===(recruiting.get(g)??s.id))
    if(!target)return 'Choose a ship at this pier.'
    if(target.raidDavits)return 'Recover your boats first.'
    const {list}=tavernRoster(g,p),position=list.findIndex(r=>r.id===i)
    if(position<0)return 'That recruit is no longer here.'
    const gold=g.gold,message=hireSoldier(g,target,i)
    if(g.gold<gold)list.splice(position,1)
    return message
  }
  if(action==='volunteer'&&i===0)return recruitVolunteer(g,p,s)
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
    s.holes=[];s.scars=[];s.fires=[];s.localHeat=0;s.water.fill(0);refitGuns(s)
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
  if(action==='reserve'&&i===1){
    if(g.gold<wage)return insufficient
    g.reserve++
    g.gold-=wage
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
    delete p.collapse;delete p.rubble;delete p.rubbleTTL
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
