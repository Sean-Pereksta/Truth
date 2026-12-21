// Harbor counters use the same unit-by-unit stock changes for quotes and orders.
import {goods,classes,hullStrength,colors,flagship,capacity,trade,dist,pier,spawn,price,active,fleet,hostile} from './voyage.js'
import {territoryIncome} from './empire.js'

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
const sum=arr=>arr.reduce((a,b)=>a+b,0)
const button=(text,action,i=0,disabled=false)=>
  '<button data-do="harbor:'+action+':'+i+'"'+(disabled?' disabled':'')+'>'+text+'</button>'
const row=(name,info,actions)=>'<div class="row"><span>'+name+'<small>'+info+'</small></span>'+actions+'</div>'
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const gold=n=>n.toLocaleString('en-US')+' g'
const yardTier=kind=>Math.max(1,Math.ceil((kind-6)/3))
const refitCost=(s,i)=>150+60*i+210*s.refit[i]
const upgradeCost=p=>300+250*p.level
// Price the fraction lost, so the same damage percentage costs the same
// to repair on an existing voyage after a hull balance change.
const repairCost=s=>Math.ceil(Math.max(0,1-s.hp/s.max)*(78+s.kind*26.4+36*s.refit[0])+Math.max(0,1-s.rig)*175+s.fire*80+s.flood*120+sum(s.water)*4+s.holes.length*14)
const batch=g=>lots[lotIndex.get(g)??0]
const queueLimit=3, wage=8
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
  const duration=Math.max(15,Math.round((15+2*i+.21*i*i)*(1-.055*(p.level-1))))
  return {kind:i,duration,left:duration,paid:k.cost-wage*reserve,reserve}
}
export function tickYards(g,dt,note=()=>{}){
  if(!Number.isFinite(dt)||dt<=0)return
  for(const p of g.ports){
    if(!p.yard?.length||paused(g,p))continue
    let remaining=dt
    while(p.yard.length&&remaining>0){
      const job=p.yard[0]
      const spent=Math.min(remaining,job.left)
      job.left-=spent
      remaining-=spent
      if(job.left>1e-7)break
      job.left=0
      const at=launchSite(g,p,classes[job.kind])
      if(!at)break
      const ship=spawn(g,job.kind,at.x,at.z)
      p.yard.shift()
      note(ship.name+' launched at '+p.name+' · '+ship.crew+' hands · Following you')
    }
  }
}
function progress(g,p,j){
  const job=p.yard[j]
  const percent=pct(job)
  const stage=paused(g,p)?'Suspended during war':j?'Queued':!job.left?'Awaiting clear water':
    percent<25?'Laying the keel':percent<60?'Planking the hull':percent<85?'Setting masts':'Fitting guns'
  const eta=p.yard.slice(0,j+1).reduce((n,q)=>n+q.left,0)
  return stage+' · '+percent+'%'+(eta&&!paused(g,p)?' · '+seconds(eta)+' to launch':'')
}
export function yardStatus(g){
  let yard=null,total=0
  for(const p of g.ports){
    if(!p.yard?.length)continue
    total+=p.yard.length
    if(!paused(g,p)&&(!yard||p.yard[0].left<yard.left))yard=p.yard[0]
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
function exchange(g,p,i,sign,quote){
  const max=batch(g), room=Math.max(0,capacity(flagship(g))-sum(g.cargo))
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
function market(g,p,s){
  const special=p.id%goods.length
  let html='<h3>Cargo '+sum(g.cargo)+' / '+capacity(s)+'</h3><p>Local specialty · '+goods[special]+'. Prices change with supply. Buttons show the total for the available lot.</p>'
  html+=row('Lot size','Limited by funds, stock and space',lots.map((n,i)=>button(i===2?'Max':n,'lot',i,n===batch(g))).join(''))
  for(const i of [special,...goods.map((_,i)=>i).filter(i=>i!==special)]){
    const buy=exchange(g,p,i,1,true),sell=exchange(g,p,i,-1,true)
    html+=row(goods[i],p.stock[i]+' in port · '+g.cargo[i]+' aboard',
      button(buy.count?'Buy '+buy.count+' · '+gold(buy.value):'Buy · '+gold(price(p,i)),'buy',i,!buy.count)+
      button(sell.count?'Sell '+sell.count+' · '+gold(sell.value):'Sell','sell',i,!sell.count))
  }
  return html
}
function yard(g,p,s){
  const cost=repairCost(s)
  let html='<h3>Shipwright · Tier '+p.level+'</h3>'
  html+=row(esc(s.name),Math.ceil(s.hp)+' / '+s.max+' hull · '+Math.round(s.rig*100)+'% rigging · '+s.holes.length+' patches or breaches',
    button(cost?'Repair · '+gold(cost):'Seaworthy','repair',0,!cost||g.gold<cost))
  html+=row('Repair timber',g.wood+' aboard · 1 per patch',button('+10 · 60 g','wood',0,g.gold<60))
  html+='<h3>Building at '+esc(p.name)+' · '+p.yard.length+' / '+queueLimit+'</h3>'
  html+='<p>Close the menu to advance construction. Each port builds one ship at a time. Ships launch here and sail to your flagship. Hostile yards suspend work until peace or capture.</p>'
  p.yard.forEach((job,j)=>{
    const k=classes[job.kind]
    html+=row((j+1)+'. '+k.name,progress(g,p,j)+'<meter min="0" max="100" value="'+pct(job)+'"></meter>'+
      gold(job.paid)+' paid · '+k.crew+' hands signed'+(job.reserve?' · '+job.reserve+' from reserve':''),
      button('Cancel · recover '+gold(refund(job)),'cancel',j))
  })
  html+='<h3>Commission an escort</h3><p>Prices include a full crew. Your '+g.reserve+' reserve sailors take the first berths, saving '+wage+' gold each. Larger yards build heavier warships.</p>'
  classes.forEach((k,i)=>{
    if(i===19) return // the Dread Admiral's unique ship
    const locked=p.level<yardTier(i),job=contract(g,p,i)
    html+=row(k.name,k.guns+' guns · '+k.rows+' gun '+(k.rows===1?'deck':'decks')+' · '+k.crew+' hands · '+seconds(job.duration),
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
function tavern(g,p,s){
  const ships=localShips(g,p)
  let html='<h3>Reserve · '+g.reserve+' sailors</h3><p>Sign sailors for '+gold(wage)+' each. Ships take reserves first, then hire as many new hands as you can afford. Short crews reload slowly.</p>'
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
function launchSite(g,p,k){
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
export function purchase(g,p,action,index=0){
  const s=flagship(g),i=Number(index)
  const insufficient='Not enough gold.'
  if(!s||!active(s)||!g.ports.includes(p)||paused(g,p)||!Number.isSafeInteger(i)||i<0||!Number.isFinite(g.gold)||g.gold<0)return 'Order unavailable.'
  initYards(g)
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
  if(action==='launch' && i<classes.length-1){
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
    s.holes=[];s.water.fill(0)
    return 'Hull sealed, bilges dry and rigging restored.'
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
    g.gold-=cost;p.level++
    return 'Port expanded to tier '+p.level+'.'
  }
  if(action==='policy' && p.owned && i<policies.length){
    p.policy=policies[i][0]
    return 'Governor assigned to '+p.policy+'.'
  }
  return 'Order unavailable.'
}
