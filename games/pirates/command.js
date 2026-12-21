// Orders and the admiralty desk. Ships and routes are referenced by ID so that
// captures, sinkings and saved games never depend on the current array order.
import {houses,colors,rival,classes,goods,dist,pier,capacity,flagship,fleet,diplomacy,hostile,active} from './voyage.js'

const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const hex=n=>'#'+n.toString(16).padStart(6,'0')
const btn=(title,what,id=0,disabled=false)=>
  '<button data-do="cmd:'+what+':'+id+'"'+(disabled?' disabled':'')+'>'+title+'</button>'
const row=(title,sub,buttons='')=>'<div class="row"><span>'+title+'<small>'+sub+'</small></span>'+buttons+'</div>'
const byRange=(g,origin)=>g.ports.slice().sort((a,b)=>dist(pier(a),origin)-dist(pier(b),origin))
const meters=(s,p)=>Math.round(dist(s,p)).toLocaleString('en-US')+' m'
const badge=i=>'<b style="display:inline-block;width:.78em;height:.78em;margin-right:.44em;background:'+hex(colors[i])+';border:1px solid #ffffff99;transform:rotate(45deg)"></b>'
const standing=(g,p)=>p.owned?'Yours':hostile(g,p)?'Hostile':p.faction===g.league?'Friendly':'Neutral'
const available=(g,p)=>p&&!hostile(g,p)
const missions=['Follow','Line','Attack','Defend','Patrol','Trade']
const transferRange=145

function relations(g){
  let html='<h3>'+badge(g.league)+houses[g.league]+'</h3><p>Joining is free. You leave your former banner, make peace with your new faction and go to war with its rival. Member ports pay 98% of the market quote for cargo, up from 88%.</p>'
  html+='<p>Leaving is free and keeps existing wars. Declaring war costs nothing and ends membership with that faction. A truce costs 400 gold. The Dread Armada refuses treaties.</p>'
  for(let i=1;i<houses.length;i++){
    const atWar=g.war.includes(i), member=i===g.league
    const ports=g.ports.filter(p=>p.faction===i).length
    const vessels=g.ships.filter(s=>s.faction===i&&active(s)).length
    const actions=i===5?'':(member?btn('Leave','leave',i):btn('Join','join',i))+
      (atWar?btn('Peace · 400 g','peace',i,g.gold<400):btn('Declare war','war',i))
    const status=atWar?'At war':member?'Your faction':'Neutral'
    html+=row(badge(i)+houses[i]+' · '+status,ports+' ports · '+vessels+' ships · Rival '+houses[rival[i]],actions)
  }
  return html
}

function compassMap(g,f){
  const ports=g.ports, edge=Math.max(3000,...ports.flatMap(p=>[Math.abs(p.x)+300,Math.abs(p.z)+300]),Math.abs(f.x)+250,Math.abs(f.z)+250)
  const x=p=>+(300+p.x*290/edge).toFixed(1),z=p=>+(300+p.z*290/edge).toFixed(1)
  let chart='<svg aria-label="Sea chart, north up" viewBox="0 0 600 600" style="display:block;width:100%;max-width:580px;margin:0 auto;border:1px solid #978358;border-radius:5px;background:#0c3039;color:#fbe8ba;font:600 14px Georgia,serif">'
  chart+='<defs><radialGradient id="shoal"><stop stop-color="#317a78"/><stop offset="1" stop-color="#144e58" stop-opacity="0"/></radialGradient></defs>'
  chart+='<rect width="600" height="600" fill="url(#shoal)"/><rect x="6" y="6" width="588" height="588" fill="none" stroke="#baa87c" opacity=".6"/>'
  for(let n=50;n<600;n+=50) chart+='<path d="M'+n+' 7v586M7 '+n+'h586" stroke="#92c7b5" opacity=".16"/>'
  chart+='<g stroke="#eacb86" opacity=".28" fill="none">'
  for(let n=50;n<=250;n+=100)chart+='<circle cx="300" cy="300" r="'+n+'"/>'
  for(let a=0;a<180;a+=22.5)chart+='<path d="M300 7V593" transform="rotate('+a+' 300 300)"/>'
  chart+='</g><g fill="#eacf94" transform="translate(49 61)"><circle r="22" stroke="#ddc38e" fill="none"/><path d="M0 -27 L6 -4 L24 0 L6 4 L0 27 L-6 4 L-24 0 L-6 -4Z"/><path fill="#29505b" d="M0 0V-25L5 -4L21 0ZM0 0V25L-5 4L-21 0Z"/><text y="-31" text-anchor="middle">N</text></g>'
  const route=g.course
  if(route)chart+='<path d="M'+x(f)+' '+z(f)+' L'+x(route)+' '+z(route)+'" stroke="#ffe59f" stroke-width="2" stroke-dasharray="5 3"/>'
  for(let s of g.ships){
    if(!active(s)||s===f)continue
    const color=s.faction===0?'#89fff7':hostile(g,s)?'#ff886c':'#fbf5df'
    chart+='<path d="M0 -5L3 4L0 2L-3 4Z" fill="'+color+'" transform="translate('+x(s)+' '+z(s)+') rotate('+(-s.a*180/Math.PI)+')"><title>'+esc(s.name)+'</title></path>'
  }
  for(let p of ports){
    const color=p.owned?'#88ffdb':hostile(g,p)?'#ff9d83':'#efcf8b'
    const focus=g.route===p.id||route?.name===p.name
    chart+='<g data-do="cmd:course:'+p.id+'" style="cursor:pointer" transform="translate('+x(p)+' '+z(p)+')">'
    chart+='<title>'+esc(p.name)+' · '+standing(g,p)+' · '+meters(f,pier(p))+'</title>'
    chart+='<circle r="20" fill="transparent"/>'
    if(focus)chart+='<circle r="18" stroke="#ffeaae" fill="none" stroke-width="2" stroke-dasharray="4 2"/>'
    chart+='<circle r="13" fill="'+hex(p.color)+'" stroke="'+color+'" stroke-width="2"/>'
    chart+='<text y="5" text-anchor="middle" fill="#fff" stroke="#0007" style="paint-order:stroke;stroke-width:3px">'+(p.id+1)+'</text></g>'
  }
  chart+='<path d="M0 -11L7 8L0 5L-7 8Z" stroke="#41290b" stroke-width="1.5" fill="#ffdf78" pointer-events="none" transform="translate('+x(f)+' '+z(f)+') rotate('+(-f.a*180/Math.PI)+')"/>'
  return chart+'</svg>'
}

function chart(g,f){
  const d=g.course
  let html=d?row('Underway to '+esc(d.name),meters(f,d)+' to the pier',btn('Cancel course','stop')):
    '<h3>Archipelago · '+g.ports.length+' harbors</h3>'
  html+='<p>Select a numbered port to set your course and fleet post. The gold arrow marks your ship. Red rings mark hostile ports, mint rings mark your territory. Choose a post below to dispatch escorts without moving your flagship.</p>'
  html+=compassMap(g,f)
  for(const p of byRange(g,f)){
    html+=row(badge(p.faction)+(p.id+1)+' · '+esc(p.name)+' · '+meters(f,pier(p)),standing(g,p)+' · '+houses[p.faction]+' · Yard '+p.level+' · Fort '+Math.ceil(p.fort)+'%',
      btn('Set course','course',p.id)+btn(g.route===p.id?'Fleet post':'Use as post','post',p.id,g.route===p.id))
  }
  return html
}

function stations(g,f){
  const nearby=byRange(g,f)
  const post=g.ports[g.route]||nearby[0]
  const home=nearby.find(p=>p!==post&&available(g,p))
  return {post,home,trade:!!home&&available(g,post)}
}
function ships(g,f){
  const all=fleet(g).filter(active), escorts=all.filter(s=>s!==f)
  const {post,home,trade}=stations(g,f)
  const orders=(id,current)=>'<div style="display:flex;flex-flow:row wrap;gap:5px;margin:.4em 0">'+
    missions.map(m=>btn(m,m,id,(m==='Trade'&&!trade)||current===m)).join('')+'</div>'
  const summary=s=>classes[s.kind].name+' · '+Math.ceil(100*s.hp/s.max)+'% hull · '+s.crew+' crew · '+s.guns+' guns'
  let html='<h3>'+all.length+' vessels · '+all.reduce((n,s)=>n+s.crew,0)+' sailors · '+all.reduce((n,s)=>n+s.guns,0)+' guns</h3>'
  html+=row('Flagship · '+esc(f.name),summary(f))
  if(!escorts.length)return html+'<p>Commission ships at a port shipyard or take prizes in boarding combat. They join your fleet as escorts. Come back here to issue individual or fleet orders.</p>'
  html+='<h3>All escorts</h3><p>Follow the flagship, form a battle line, attack enemies or defend the flagship. Patrols guard the fleet post. Traders earn gold on each delivery between peaceful ports and return to the fleet if war closes either end.</p>'
  html+=row('Post · '+esc(post.name),trade?'Freight · '+esc(home.name)+' ↔ '+esc(post.name):'Trade unavailable. Choose a peaceful post on the chart.',
    g.route!=null?btn('Use nearest','nearest'):'')
  html+=orders(0)
  html+='<h3>Individual orders</h3><p>Transfer command at sea within '+transferRange+' m. The new flagship needs room for your cargo. Set a new post on the chart, then reissue Patrol or Trade to redirect a ship.</p>'
  const cargo=g.cargo.reduce((a,b)=>a+b,0)
  for(const s of escorts.sort((a,b)=>dist(a,f)-dist(b,f))){
    const far=dist(s,f)>transferRange, short=capacity(s)<cargo
    let destination=''
    if(s.mission==='Patrol')destination=' · '+esc(g.ports[s.patrol]?.name)
    if(s.mission==='Trade'){
      destination=' · '+esc(g.ports[s.home]?.name)+' ↔ '+esc(g.ports[s.patrol]?.name)
      destination+='<br>'+(s.freight?s.freight.qty+' '+goods[s.freight.product]:'Collecting freight')+' · Earned '+(s.earned||0)+' g'
    }
    const blocked=g.link!=null||g.dock!=null
    html+=row(esc(s.name)+' · '+meters(s,f),summary(s)+'<br>'+esc(s.mission)+destination,
       btn(blocked?'Cast off first':far?'Out of reach':short?'Hold too small':'Take command','flag',s.id,far||short||blocked))
    html+=orders(s.id,['Patrol','Trade'].includes(s.mission)?null:s.mission)
  }
  return html
}

export function command(g,tab){
  const f=flagship(g)
  return tab==='Chart'?chart(g,f):tab==='Factions'?relations(g):ships(g,f)
}
// Shipping contracts reserve local stock. Cancelled orders release reservations.
function release(g,s){
  if(!s.freight)return
  const port=g.ports[s.boundHome?s.patrol:s.home]
  if(port)port.stock[s.freight.product]+=s.freight.qty
  s.freight=null
}
// Traders carry freight independently of the player's hold. Only reaching the
// second pier pays. They prefer local specialities, then any surplus goods.
export function tradeAim(g,s){
  const a=g.ports[s.home],b=g.ports[s.patrol]
  if(s.mission!=='Trade'||!available(g,a)||!available(g,b)||a===b){
    s.mission='Follow'
    release(g,s)
    return flagship(g)
  }
  const source=s.boundHome?b:a,dest=s.boundHome?a:b
  if(!s.freight){
    const berth=pier(source)
    if(dist(s,berth)>42)return berth
    let product=source.id%source.stock.length
    if(!source.stock[product])product=source.stock.indexOf(Math.max(...source.stock))
    const qty=Math.min(source.stock[product],4+Math.floor(capacity(s)/12))
    if(!qty)return berth
    source.stock[product]-=qty
    s.freight={product,qty}
  }
  const wharf=pier(dest)
  if(dist(s,wharf)>42)return wharf
  const {product,qty}=s.freight
  const payment=Math.round(qty*(6+Math.min(20,dist(source,dest)/170)))
  g.gold+=payment
  dest.stock[product]+=qty
  s.earned=(s.earned||0)+payment
  s.boundHome=!s.boundHome
  s.freight=null
  return wharf
}

export function issue(g,action,index=0){
  const i=Number(index),f=flagship(g)
  if(!Number.isInteger(i)||i<0||!f)return 'Order unavailable.'
  if(action==='nearest'){
    g.route=null
    return 'New assignments use the nearest island.'
  }
  if(action==='stop'){
    g.course=null
    f.sail=0
    return 'Course cancelled. Sails furled.'
  }
  if(action==='course'||action==='post'){
    const p=g.ports[i]
    if(!p)return 'Port unavailable.'
    g.route=i
    if(action==='post')return p.name+' is the new fleet post.'
    g.course={...pier(p),name:p.name}
    return 'Course set for '+p.name+'.'
  }
  if(['join','leave','war','peace'].includes(action)){
    if(i===5)return 'The Dread Armada rejects diplomacy.'
    if(i<1||i>=houses.length)return 'Unknown faction.'
    const atWar=g.war.includes(i)
    if(action==='leave'&&g.league!==i)return 'You do not sail under this banner.'
    if(action==='join'&&g.league===i)return 'Already a member.'
    if(action==='war'&&atWar)return 'Already at war.'
    if(action==='peace'&&!atWar)return 'Already at peace.'
    if(action==='peace'&&g.gold<400)return 'A truce costs 400 gold.'
    diplomacy(g,i,action)
    for(const ship of fleet(g))if(ship.mission==='Trade'&&
      (!available(g,g.ports[ship.home])||!available(g,g.ports[ship.patrol]))){
      release(g,ship)
      ship.mission='Follow'
    }
    const name=houses[i]
    if(action==='join')return 'Joined '+name+'. At war with '+houses[rival[i]]+'.'
    if(action==='leave')return 'Left '+name+'. Existing wars continue.'
    return action==='war'?'War declared on '+name+'.':'Truce with '+name+' signed for 400 gold.'
  }
  const ships=fleet(g).filter(s=>s!==f&&active(s)&&(!i||s.id===i))
  if(!ships.length)return 'No escorts available.'
  if(action==='flag'&&i){
    const s=ships[0]
    if(g.link!=null||g.dock!=null)return 'Cast off before changing ships.'
    if(dist(s,f)>transferRange)return 'Come within '+transferRange+' m to change ships.'
    if(capacity(s)<g.cargo.reduce((a,b)=>a+b,0))return 'Sell cargo first. This hold is too small.'
    f.mission=s.mission='Follow'
    release(g,s)
    s.sail=0
    g.flag=s.id
    g.decks=0
    g.course=null
    g.target=null
    return 'Now commanding '+s.name+'.'
  }
  if(!missions.includes(action))return 'Unknown order.'
  const {post,home,trade}=stations(g,f)
  if(action==='Trade'&&!trade)return 'Choose a peaceful trade post on the chart.'
  for(const s of ships){
    if(action==='Trade'&&s.mission==='Trade'&&s.patrol===post.id&&s.home===home.id)continue
    s.mission=action
    release(g,s)
    if(action==='Patrol'||action==='Trade')s.patrol=post.id
    if(action==='Trade'){
      s.home=home.id
      s.boundHome=dist(s,pier(post))<dist(s,pier(home))
    }
  }
  return action+' orders sent to '+(i?ships[0].name:ships.length+' escorts')+'.'
}
