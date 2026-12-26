import {boardingPanel,boardingOrder} from './boarding-command.js'
import {storesPanel,priorities} from './spoils.js'
import {launchSeats} from './launch.js'
import {lootOrder} from './salvage.js'
import {dispatchLootBoats} from './shore-war.js'
// Orders and the admiralty desk. Ships and routes are referenced by ID so that
// captures, sinkings and saved games never depend on the current array order.
import {houses,colors,classes,goods,dist,pier,capacity,flagship,fleet,hostile,active} from './voyage.js'
import {guards,territoryIncome} from './empire.js'
import {relations,diplomaticOrder} from './diplomacy.js'
import {tactics,tacticalOrder,bindChart,resetTactics,orderName} from './tactics.js'

export const wireTactics=(g,node,redraw,note,direct)=>bindChart(g,node,redraw,note,release,direct)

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
const missions=['Follow','Line','Attack','Defend','Patrol','Trade','Siege']
const transferRange=145

// Viewing a region is separate from changing the ship's course or fleet post.
const focus = new WeakMap()
const fraction = (held,total)=>held===total?'Full rule':held>total/2?'Majority':held+'/'+total
const count = (g,p)=>guards(g,p).length
const tone = (g,p)=>p.owned?'#61ffcf':hostile(g,p)?'#ff866b':'#f4dab0'
function regionStats(g,r){
  const ports=g.ports.filter(p=>p.region===r.id),owned=ports.filter(p=>p.owned)
  const n=owned.length, bonus=n===ports.length?50:n>ports.length/2?25:0
  const raided=owned.some(p=>g.ships.some(s=>s.raid===p.id&&active(s)&&hostile(g,s)))
  const lead=houses.map((_,i)=>ports.filter(p=>!p.owned&&p.faction===i).length)
  const leader=lead.indexOf(Math.max(...lead))
  return {r,ports,n,bonus,raided,gold:owned.reduce((sum,p)=>sum+territoryIncome(g,p),0),
    color:bonus?'#5eedd3':hex(colors[leader]),ruler:bonus?'Your waters':lead[leader]>ports.length/2?houses[leader]:'Contested'}
}

// Use the same north-up transform for coastlines, vessels and navigation.
function seaChart(g,f,stats,region,selected){
  const world=!region, ports=world?g.ports:region.ports, h=world?360:490
  const pts=world?g.regions:ports
  const xs=pts.map(p=>p.x),zs=pts.map(p=>p.z)
  const cx=(Math.min(...xs)+Math.max(...xs))/2, cz=(Math.min(...zs)+Math.max(...zs))/2
  const k=Math.min((560-(world?154:84))/Math.max(1,Math.max(...xs)-Math.min(...xs)),
       (h-(world?190:82))/Math.max(1,Math.max(...zs)-Math.min(...zs)))
  const x=p=>Math.round(280+(p.x-cx)*k), z=p=>Math.round(h/2+(p.z-cz)*k)
  const at=p=>'translate('+x(p)+' '+z(p)+')'
  const inside=s=>x(s)>5&&x(s)<555&&z(s)>6&&z(s)<h-6
  let svg='<svg class="atlas-sea" viewBox="0 0 560 '+h+'" aria-label="Sea chart, north up">'
  svg+='<defs><pattern id="longitude" width="46" height="46" patternUnits="userSpaceOnUse"><path d="M46 0H0V46" stroke="#99d5c4" stroke-opacity=".19" fill="none"/></pattern></defs>'
  svg+='<rect width="100%" height="100%" fill="url(#longitude)"/>'
  svg+='<g stroke="#d5b574" opacity=".22" fill="none" transform="translate(280 '+h/2+')">'
  for(let i=0;i<8;i++)svg+='<path d="M0 -420 V420" transform="rotate('+i*22.5+')"/>'
  svg+='</g>'
  if(world)for(const {r,color} of stats){
    const radius=Math.min(64,(r.r||1350)*k+7)
    svg+='<g transform="'+at(r)+'" fill="'+color+'" stroke="'+color+'">'
    svg+='<circle r="'+radius+'" fill-opacity=".15" stroke-width="2" stroke-dasharray="5 4"/></g>'
  }
  const waterline='#8ddfd3'
  for(const p of ports){
    const radius=world?5:Math.max(16,p.r*k)
    const coast=[]
    for(let i=0;i<18;i++){
      const a=i*Math.PI/9, len=radius*(1.06+.17*Math.sin(a*3+p.id)+.13*Math.cos(7*a+p.id))
      coast.push(Math.round(len*Math.cos(a)*1.13)+','+Math.round(len*Math.sin(a)))
    }
    const shore=coast.join(' ')
    svg+='<g transform="'+at(p)+'"><polygon points="'+shore+'" stroke="'+waterline+'" stroke-width="'+(world?4:13)+'" opacity=".21"/>'
    svg+='<polygon points="'+shore+'" fill="'+(world?hex(p.color):'#769a62')+'" stroke="#eed7a5" stroke-width="'+(world ? .9 : 2)+'"/></g>'
  }
  if(g.course)svg+='<path d="M'+x(f)+' '+z(f)+' L'+x(g.course)+' '+z(g.course)+'" stroke="#ffe797" stroke-width="2" stroke-dasharray="6 3"/>'
  const arrow=(s,color,scale)=>'<path d="M0 -13L7 10L0 6L-7 10Z" fill="'+color+'" stroke="#051b24" stroke-width="1.8" transform="'+at(s)+' rotate('+(-s.a*180/Math.PI)+') scale('+scale+')"/>'
  for(let s of g.ships)if(s!==f&&active(s)&&inside(s)&&(!world||s.faction===0))
    svg+=arrow(s,s.faction===0?'#99ffef':hostile(g,s)?'#ff866b':'#ede3bf',world ? .43 : .66)
  if(world){
    for(const {r,n,ports} of stats){
      svg+='<g class="atlas-hit" data-do="cmd:region:'+r.id+'" transform="'+at(r)+'"><title>'+esc(r.name)+' · '+n+'/'+ports.length+' held</title>'
      svg+='<circle r="59" fill="transparent"/><circle r="17" fill="#0c2d3d" stroke="#f1cf86" stroke-width="2"/>'
      svg+='<text y="7">'+(r.id+1)+'</text><rect x="-52" y="37" width="104" height="25" rx="6" fill="#06202c"/>'
      svg+='<text y="56" font-size="17">'+fraction(n,ports.length)+'</text></g>'
    }
  }else for(let p of ports){
    const pinned=p===selected,post=g.route===p.id
    svg+='<g class="atlas-hit" data-do="cmd:inspect:'+p.id+'" transform="'+at(p)+'">'
    svg+='<title>'+esc(p.name)+' · '+standing(g,p)+' · '+meters(f,pier(p))+'</title>'
    svg+='<circle r="29" fill="transparent"/>'
    if(pinned)svg+='<circle r="26" stroke="#ffecad" fill="none" stroke-width="3" stroke-dasharray="7 3"/>'
    svg+='<circle r="17" fill="'+hex(p.color)+'" stroke="'+tone(g,p)+'" stroke-width="3"/>'
    svg+='<text y="7">'+(p.id+1)+'</text>'
    if(post)svg+='<path d="M12 -14V-34L29 -29L12 -24" stroke="#533500" fill="#ffde7a"/>'
    svg+='</g>'
  }
  if(inside(f)){
    // Offset the flagship glyph only when it would hide a numbered marker.
    const center=pts.find(o=>Math.hypot(x(o)-x(f),z(o)-z(f))<25)
    const shift=center?(x(f)<x(center)?-26:26):0
    svg+='<g pointer-events="none" transform="translate('+shift+' 0)">'+arrow(f,'#ffdc62',1.01)+'</g>'
  }
  return svg+'</svg>'
}

function harborDetails(g,f,p){
  const defenders=guards(g,p), enemy=hostile(g,p)
  const target=enemy&&!p.owned
  const power=defenders.reduce((n,s)=>n+s.guns,0)
  const tools=btn('Plot course','course',p.id)+btn('Sail ×5','fast',p.id)
  let summary=p.owned?'Governor · '+p.policy:p.faction===0?'Charter this port at the governor’s office.':!enemy?'Open for trade. Declare war under Factions to attack.':
      defenders.length?'Sink or capture the guard fleet, or destroy the fort and land marines.':
      'No guards left. Dock to take control.'
  const raid=g.ships.filter(s=>s.raid===p.id&&active(s)&&hostile(g,s)).length
  const assigned=fleet(g).filter(s=>s.patrol===p.id&&s.mission==='Siege').length
  return '<div class="atlas-inspector"><b>'+badge(p.faction)+(p.id+1)+' · '+esc(p.name)+'</b>'+
    '<small>'+houses[p.faction]+' · '+standing(g,p)+' · '+meters(f,pier(p))+'</small>'+
    '<div class="atlas-facts">'+
    '<span>Guards<b>'+defenders.length+' ships · '+power+' guns</b></span>'+
    '<span>Fort<b>'+Math.round(p.fort)+'%</b></span>'+
    '<span>'+(p.owned?'Port dues':'If held')+'<b>'+territoryIncome(g,p)+' g/min</b></span>'+
    '<span>Yard<b>Tier '+p.level+'</b></span></div>'+
    (raid?'<em>Raid · '+raid+' hostiles</em>':'')+
    '<p>'+summary+'</p><div class="atlas-line">'+tools+
    btn(g.route===p.id?'Fleet post':'Set fleet post','post',p.id,g.route===p.id)+'</div>'+
    (target?'<div class="atlas-line">'+btn('Send available escorts','besiege',p.id,fleet(g).length<2)+
     '<small>'+(assigned?assigned+' on siege duty':'Redirect available escorts')+'</small></div>':'')+
     '</div>'
}

function chart(g,f){
  const nearest=byRange(g,f)[0], stats=g.regions.map(r=>regionStats(g,r))
  const view=focus.get(g),region=stats.find(a=>a.r.id===view?.region)
  const selected=region?.ports.find(p=>p.id===view?.port)||region?.ports[0]
  const held=stats.reduce((n,s)=>n+s.n,0)
  const gold=stats.reduce((n,s)=>n+s.gold,0)
  const heading=region?esc(region.r.name):'World chart'
  let html='<div class="atlas"><div class="atlas-line"><h3>'+heading+'</h3>'+
   (region?btn('All waters','world'):'')+btn('Near ship','here')+'</div>'
  html+='<small>'+(region?region.n+'/'+region.ports.length+' held · '+region.ruler+' · '+region.gold+' g/min · '+(region.bonus?'+'+region.bonus+'% dues':'7 ports for +25% dues'):
       held+'/'+g.ports.length+' ports · '+stats.filter(s=>s.bonus).length+' regions ruled · '+gold+' g/min')+'</small>'
  if(g.course)html+='<div class="atlas-line">To '+esc(g.course.name)+' · '+meters(f,g.course)+(g.fast?' · ×5':'')+btn('Cancel','stop')+'</div>'
  if(g.conflicts?.some(e=>!e.ended)){
    html+='<div class="atlas-register ports">'+g.conflicts.filter(e=>!e.ended).map(e=>
     btn('<span>'+esc(e.name)+'<small>'+e.count+' ships · '+e.crew+' crew · '+meters(f,e)+'</small></span>Intercept','intercept',e.id)
    ).join('')+'</div>'
  }
  html+='<div class="atlas-grid"><div>'+seaChart(g,f,stats,region,selected)+
    '<small class="atlas-key"><strong>▲ Flagship</strong> · North up · '+(region?'<em>Hostile</em> · <i>Yours</i> · ⚑ Post':'Select a region to inspect its harbors.')+'</small></div>'
  if(!region){
    html+='<div class="atlas-register">'
    for(const {r,n,ports,color,ruler,bonus,raided} of stats)html+='<button data-do="cmd:region:'+r.id+'"><b style="border-color:'+color+'">'+(r.id+1)+'</b><span>'+esc(r.name)+'<small>'+(raided?'<em>Under attack</em>':ruler)+(bonus?' · +'+bonus+'%':'')+'</small></span><small>'+n+'/'+ports.length+'</small></button>'
    html+='</div></div><small>Hold 7 ports for +25% regional income or all 12 for +50%. Your nearest port is '+esc(nearest.name)+'.</small>'
  }else{
    html+=harborDetails(g,f,selected)+'</div><div class="atlas-register ports">'
    for(const p of region.ports){
      const strength=count(g,p)
      html+='<button data-do="cmd:inspect:'+p.id+'" class="'+(p===selected?'on':'')+'"><b style="background:'+hex(p.color)+';border-color:'+tone(g,p)+'">'+(p.id+1)+'</b><span>'+esc(p.name)+'<small>'+standing(g,p)+' · '+strength+' guards</small></span></button>'
    }
    html+='</div>'
  }
  return html+'</div>'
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
    btn('Loot','Loot',id)+(escorts.some(v=>(!id||v.id===id)&&v.search)?btn('Stop looting','StopLoot',id):'')+
    missions.map(m=>btn(m==='Defend'?'Defend flagship':m,m,id,(m==='Trade'&&!trade||m==='Siege'&&!hostile(g,post))||current===m)).join('')+'</div>'
  const summary=s=>classes[s.kind].name+' · '+Math.ceil(100*s.hp/s.max)+'% hull · '+s.crew+' crew · '+(s.kind===20?'1 siege gun':s.guns+' guns')
  let html='<h3>'+all.length+' vessels · '+all.reduce((n,s)=>n+s.crew,0)+' sailors · '+all.reduce((n,s)=>n+(s.kind===20?1:s.guns),0)+' guns</h3>'
  html='<div class="fleet-banner">'+html+'<button data-do="council:tab:missions">Captain missions ↗</button></div>'
  if(escorts.length)html+=tactics(g,f,btn,boardingPanel(g,true))
  html+=storesPanel(g)
  const preferences=id=>'<div class="atlas-line"><small>Salvage first</small>'+priorities.map((name,i)=>btn(name,'prefer'+i,id,(id?g.ships.find(s=>s.id===id).lootPreference??g.lootPreference??0:g.lootPreference??0)===i)).join('')+'</div>'
  html+=preferences(0)
  html+=row('Flagship · '+esc(f.name),summary(f))
  const searching=(g.cuttings||[]).filter(b=>b.salvaging&&b.search&&(!g.captains||b.source===g.flag)).length
  html+=row('Floating treasure',launchSeats(f).length+' lifeboats ready · 500 m · Up to two hands per boat · One chest each, paid on return.',
    btn('Send loot boats','LootBoats')+(searching?btn('Recall boats · '+searching,'RecallLoot'):''))
  if(!escorts.length)return html+'<p>Commission ships at a port shipyard or take prizes in boarding combat. They join your fleet as escorts. Come back here to issue individual or fleet orders.</p>'
  html+='<h3>Available escorts</h3><p>Follow the flagship, form a battle line, attack enemies or defend the flagship. Patrols guard the fleet post. Siege attacks its defending fleet and claims a defeated hostile island. Traders earn gold on each delivery between peaceful ports and return to the fleet if war closes either end.</p>'
  html+=row('Post · '+esc(post.name),trade?'Freight · '+esc(home.name)+' ↔ '+esc(post.name):'Trade unavailable. Choose a peaceful post on the chart.',
    g.route!=null?btn('Use nearest','nearest'):'')
  html+=orders(0)
  html+='<h3>Individual orders</h3><p>Transfer command at sea within '+transferRange+' m. The new flagship needs room for your cargo. Set a new post on the chart, then reissue Patrol or Trade to redirect a ship.</p>'
  const cargo=g.cargo.reduce((a,b)=>a+b,0)
  for(const s of escorts.sort((a,b)=>dist(a,f)-dist(b,f))){
    const far=dist(s,f)>transferRange, short=capacity(s)<cargo
    let destination=''
    if(s.mission==='Patrol'||s.mission==='Siege')destination=' · '+esc(g.ports[s.patrol]?.name)
    if(s.mission==='Trade'){
      destination=' · '+esc(g.ports[s.home]?.name)+' ↔ '+esc(g.ports[s.patrol]?.name)
      destination+='<br>'+(s.freight?s.freight.qty+' '+goods[s.freight.product]:'Collecting freight')+' · Earned '+(s.earned||0)+' g'
    }
    const blocked=g.link!=null||g.dock!=null||s.moored
    html+='<details class="escort-card"><summary>'+esc(s.name)+' · '+esc(orderName(s))+' · '+Math.ceil(100*s.hp/s.max)+'% hull · '+meters(s,f)+'</summary>'+row(esc(s.name)+' · '+meters(s,f),summary(s)+'<br>'+(s.search?'Looting · then ':'')+esc(orderName(s))+destination,
       btn('Select','only',s.id)+btn('Protect this','ward',s.id)+
       btn(blocked?'Cast off first':far?'Out of reach':short?'Hold too small':'Take command','flag',s.id,far||short||blocked))
    html+=orders(s.id,s.task||['Patrol','Trade','Siege'].includes(s.mission)?null:s.mission)+preferences(s.id)+'</details>'
  }
  return html
}

export function command(g,tab){
  const f=flagship(g)
  return tab==='Chart'?chart(g,f):tab==='Factions'?relations(g):ships(g,f)
}
export function transferCommand(g,s){
  const f=flagship(g)
  if(s===f||g.captains&&!fleet(g).includes(s))return
  f.mission=s.mission='Follow'
  resetTactics(f);resetTactics(s)
  release(g,s)
  s.sail=0
  g.flag=s.id;g.fast=false
  g.decks=0
  g.course=null
  g.target=null
}
// Shipping contracts reserve local stock. Cancelled orders release reservations.
export function release(g,s){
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

export const issueBoarding=(g,key,i)=>boardingOrder(g,key,i,release)
export function issue(g,action,index=0){
  const i=Number(index),f=flagship(g)
  if(!Number.isInteger(i)||i<0||!f)return 'Order unavailable.'
  if(action==='world'){focus.delete(g);return ''}
  if(['here','inspect','region'].includes(action)){
    const port=action==='inspect'?g.ports[i]:byRange(g,f).find(p=>action==='here'||p.region===i)
    if(!port)return 'Unknown harbor.'
    focus.set(g,{region:port.region,port:port.id})
    return ''
  }
  if(action==='nearest'){
    g.route=null
    return 'New assignments use the nearest island.'
  }
  if(action==='stop'){
    g.course=null;g.fast=false;f.sail=0
    return 'Course cancelled. Sails furled.'
  }
  if(['course','fast','post','besiege'].includes(action)){
    const p=g.ports[i]
    if(!p)return 'Port unavailable.'
    if(action==='besiege'&&(!hostile(g,p)||p.owned))return 'Only hostile ports can be attacked.'
    g.route=i
    if(action==='besiege')return issue(g,'Siege',0)
    if(action==='post')return p.name+' is the new fleet post.'
    g.course={...pier(p),name:p.name,portId:p.id};g.fast=action==='fast'
    return 'Course set for '+p.name+'.'
  }
  const tactic=tacticalOrder(g,action,i,release)
  if(tactic!=null)return tactic
  const response=diplomaticOrder(g,action,i)
  if(response!=null){
    for(const ship of fleet(g)){
      if(ship.mission==='Trade'&&(!available(g,g.ports[ship.home])||!available(g,g.ports[ship.patrol]))){
        release(g,ship)
        ship.mission='Follow'
      }
      if(ship.mission==='Siege'&&!hostile(g,g.ports[ship.patrol]))ship.mission='Follow'
    }
    return response
  }
  if(/^prefer[0-3]$/.test(action)){
    const index=+action.at(-1)
    const ship=i&&fleet(g).find(s=>s.id===i)
    if(i&&!ship)return 'Ship unavailable'
    if(ship)ship.lootPreference=index
    else{
      g.lootPreference=index
      for(const s of fleet(g))delete s.lootPreference
    }
    return (ship?.name||'Fleet')+' · '+priorities[index]
  }
  if(action==='LootBoats'||action==='RecallLoot')return dispatchLootBoats(g,action==='RecallLoot')
  const ships=fleet(g).filter(s=>s!==f&&active(s)&&(i?s.id===i:!s.campaignOrder))
  if(action==='Loot'||action==='StopLoot')return lootOrder(g,ships,action==='StopLoot')
  if(!ships.length)return 'No escorts available.'
  if(action==='flag'&&i){
    const s=ships[0]
    if(g.link!=null||g.dock!=null||s.moored)return 'Cast off before changing ships.'
    if(dist(s,f)>transferRange)return 'Come within '+transferRange+' m to change ships.'
    if(capacity(s)<g.cargo.reduce((a,b)=>a+b,0))return 'Sell cargo first. This hold is too small.'
    transferCommand(g,s)
    return 'Now commanding '+s.name+'.'
  }
  if(!missions.includes(action))return 'Unknown order.'
  const {post,home,trade}=stations(g,f)
  if(action==='Siege'&&!hostile(g,post))return 'Choose a hostile fleet post on the chart.'
  if(action==='Trade'&&!trade)return 'Choose a peaceful trade post on the chart.'
  for(const s of ships){
    if(action==='Trade'&&s.mission==='Trade'&&s.patrol===post.id&&s.home===home.id)continue
    resetTactics(s)
    s.mission=action
    if(action==='Line')s.formation=0
    release(g,s)
    if(action==='Patrol'||action==='Trade'||action==='Siege')s.patrol=post.id
    if(action==='Trade'){
      s.home=home.id
      s.boundHome=dist(s,pier(post))<dist(s,pier(home))
    }
  }
  return action+' orders sent to '+(i?ships[0].name:ships.length+' escorts')+'.'
}
