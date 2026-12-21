// Harbor counters use the same unit-by-unit stock changes for quotes and orders.
import {goods,classes,colors,flagship,capacity,trade,income,dist,pier,spawn,price} from './voyage.js'

const work = [
  ['Oak ribs','+60 hull strength'],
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
const repairCost=s=>Math.ceil(Math.max(0,s.max-s.hp)*.6+Math.max(0,1-s.rig)*175+s.fire*80+s.flood*120+sum(s.water)*4+s.holes.length*14)
const batch=g=>lots[lotIndex.get(g)??0]

// Preview a transaction against isolated cargo, treasury and stock.
function exchange(g,p,i,sign,quote){
  const max=batch(g), room=capacity(flagship(g))-sum(g.cargo)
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
  html+='<h3>Commission an escort</h3><p>Every new vessel arrives fully crewed and follows your flagship. Larger yards build heavier warships.</p>'
  classes.forEach((k,i)=>{
    if(i===19) return // the Dread Admiral's unique ship
    const locked=p.level<yardTier(i)
    html+=row(k.name,k.guns+' guns · '+k.rows+' gun '+(k.rows===1?'deck':'decks')+' · '+k.crew+' hands',
      button(locked?'Tier '+yardTier(i):'Launch · '+gold(k.cost),'launch',i,locked||k.cost>g.gold))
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
function tavern(g,s){
  const max=classes[s.kind].crew,missing=Math.max(0,max-s.crew),n=Math.min(missing,Math.floor(g.gold/8))
  return '<h3>Recruit for '+esc(s.name)+'</h3><p>'+s.crew+' / '+max+' crew. A short-handed gun deck takes longer to reload. Replacement sailors report to the flagship.</p>'+
    row('Sign a sailor','8 gold per hand',button('Hire one','hire',1,!n))+
    row('Muster a crew',missing?missing+' open berths':'All berths filled',button(n?'Hire '+n+' · '+gold(8*n):'Hire','hire',0,!n))
}
function govern(g,p){
  if(!p.owned){
    return p.id===0?'<h3>Charter of Tortuga</h3>'+row('Take office','Collect port income and set development policy.',button('Buy · 900 g','charter',0,g.gold<900)):
      '<h3>Foreign territory</h3><p>Capture the port before appointing a governor.</p>'
  }
  const cost=upgradeCost(p)
  let html='<h3>'+esc(p.name)+' · Tier '+p.level+'</h3><p>'+gold(income(p))+' per minute · Fort '+Math.round(p.fort)+'% · '+p.policy+' policy</p>'
  html+=row('Develop the port','Higher income and shipyard tier',button(p.level>=5?'Complete':'Expand · '+gold(cost),'expand',0,p.level>=5||cost>g.gold))
  html+='<h3>Governor’s orders</h3>'
  policies.forEach(([name,info],i)=>{html+=row(name,info,button(p.policy===name?'Active':'Assign','policy',i,p.policy===name))})
  return html
}
export function harbor(g,p,tab){
  const s=flagship(g)
  if(tab==='Shipyard') return yard(g,p,s)
  if(tab==='Refit') return refits(g,s)
  if(tab==='Tavern') return tavern(g,s)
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
  if(!s || !Number.isInteger(i) || i<0) return 'Order unavailable.'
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
    const k=classes[i]
    if(p.level<yardTier(i)) return 'Visit a tier '+yardTier(i)+' yard.'
    if(g.gold<k.cost) return insufficient
    const at=launchSite(g,p,k)
    if(!at) return 'The anchorage is full.'
    const ship=spawn(g,i,at.x,at.z)
    g.gold-=k.cost
    return ship.name+' joins your fleet.'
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
    if(i===0){s.max+=60;s.hp+=60}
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
  if(action==='hire'){
    const n=Math.min(classes[s.kind].crew-s.crew,Math.floor(g.gold/8),i===1?1:Infinity)
    if(n<1) return s.crew>=classes[s.kind].crew?'All berths filled.':insufficient
    s.crew+=n;g.gold-=n*8
    return n===1?'One sailor joined the crew.':n+' sailors joined the crew.'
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
