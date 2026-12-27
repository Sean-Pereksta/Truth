import {sailToReport} from './battle-reports.js'
import {active,clamp,classes,dist,flagship,fleet,hostile,point,local} from './voyage.js'

export const shapes=['Line ahead','Line abreast','Wedge','Defensive circle','Encirclement','Escort','Loose','Double line','Screen','Siege arc']
export const signals=[
 ['Follow','Follow me'],['Attack','Attack target'],['Focus','Concentrate fire'],['Sails','Destroy sails'],
 ['Board','Prepare to board'],['Capture','Capture target'],['Defend','Defend flagship'],['Protect','Protect ship'],
 ['Distance','Maintain distance'],['Free','Engage freely'],['Hold','Hold position'],['Disengage','Disengage'],
 ['Repair','Retreat & repair'],['Regroup','Regroup'],['Bombard','Bombard port'],['Blockade','Blockade']
]
export const radii=[100,250,500,1000,2000]
const chartMode=new WeakMap()
const scales=[.015,.03,.06,.12,.25,.52,1]
const chartCenter=new WeakMap()
const centerOf=g=>chartCenter.get(g)||flagship(g)
const chartScale=g=>Number.isFinite(g.chartScale)&&g.chartScale>0?g.chartScale:.52
const markerSize=k=>clamp(Math.sqrt(k/.25),.36,1)

// Orders stay in world metres. Change only the chart projection, including
// when a controller crosshair is already marking a point.
function setView(g,k,center){
 g.chartScale=k
 if(center)chartCenter.set(g,{x:center.x,z:center.z})
 else chartCenter.delete(g)
 if(g.chartAim&&chartMode.get(g)){
  const c=centerOf(g)
  if(Math.abs(g.chartAim.x-c.x)*k>278||Math.abs(g.chartAim.z-c.z)*k>175)delete g.chartAim
 }
 return ''
}
export function panFleet(g,key){
 const center=centerOf(g),scale=38/chartScale(g)
 const x=center.x+scale*({a:-1,d:1}[key]||0),z=center.z+scale*({w:-1,s:1}[key]||0)
 setView(g,chartScale(g),{x,z})
}
function zoom(g,inward,anchor){
 const old=chartScale(g),center=centerOf(g)
 const k=inward?scales.find(n=>n>old):scales.filter(n=>n<old).at(-1)
 if(!k)return ''
 if(!anchor)return setView(g,k,chartCenter.get(g))
 // Keep the world point under the mouse stationary when the scale changes.
 return setView(g,k,{x:anchor.x-(anchor.x-center.x)*old/k,z:anchor.z-(anchor.z-center.z)*old/k})
}
function fitFleet(g){
 const f=flagship(g)
 let left=f.x,right=f.x,top=f.z,bottom=f.z
 for(const s of escorts(g)){
  left=Math.min(left,s.x);right=Math.max(right,s.x)
  top=Math.min(top,s.z);bottom=Math.max(bottom,s.z)
 }
 // Leave room for the selection halos and distance legend on every edge.
 return setView(g,Math.min(.52,504/(right-left),298/(bottom-top)),{x:(left+right)/2,z:(top+bottom)/2})
}
const orders=new Map([...signals,['Hunt','Attack near point'],['Cover','Battle near me'],['Guard','Defend point'],['Advance','Attack move']])
export function areaTarget(g,s,f,world){
 const center=s.task==='Cover'?f:s.area
 if(!center)return
 const radius=s.area.radius
 // A division shares a lookout scan for each distinct order and simulation step.
 const cache=world.lookouts??=new Map(),key=center.x+','+center.z+','+radius
 if(cache.has(key))return cache.get(key)
 let chosen,best=radius*radius
 for(const v of g.ships){
  if(!v.faction||v.id===g.link||!active(v)||!hostile(g,v))continue
  const d=(v.x-center.x)**2+(v.z-center.z)**2
  if(d<=best){best=d;chosen=v}
 }
 cache.set(key,chosen)
 return chosen
}
export const orderName=s=>s.task==='Port'||s.task==='Starboard'?s.task+' broadside':s.guardStation?'Defend':orders.get(s.task)||(s.task==='Move'?'Move to mark':s.mission)
const escorts=g=>fleet(g).filter(s=>s.id!==g.flag&&active(s))
const selected=g=>escorts(g).filter(s=>g.fleetIds?g.fleetIds.includes(s.id):!s.campaignOrder)
const byId=(g,id)=>g.ships.find(s=>s.id===id&&active(s))
for(const [key,label] of Object.entries({Raid:'Send raiders',Assault:'Full assault',Grapple:'Grapple & board',Screen:'Cover assault'}))orders.set(key,label)
const targetSignals=new Set(['Port','Starboard','Attack','Focus','Sails','Board','Capture','Raid','Assault','Grapple','Screen'])
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')

export function resetTactics(s){
 delete s.siegeCall;delete s.stealthPost;delete s.passage;delete s.fastPassage;delete s.guardStation;delete s.flankPort;delete s.assaultPlan;delete s.landedOn
 if(s.landing&&(s.landing.chart||s.campaignOrder||s.assaultedPort!=null))delete s.landing
 delete s.assaultedPort;delete s.area;delete s.waypoints;delete s.campaignOrder;delete s.search
 if(s.previousDeckOrder!=null){s.deckOrder=s.previousDeckOrder;delete s.previousDeckOrder}
 delete s.raidDispatched;delete s.raidLane;delete s.task;delete s.orderTarget;delete s.station;delete s.aiAmmo
}
export const fleetSpacing=ships=>Math.max(...ships.map(s=>s.length))*1.36+10
export function fleetMark(f,mark,ships,i,step=fleetSpacing(ships),behind=false){
 const cols=Math.ceil(Math.sqrt(ships.length)),row=Math.floor(i/cols),len=Math.min(cols,ships.length-row*cols)
 return point({...mark,a:f.a},((i%cols)-(len-1)/2)*step,(row+(behind?1:0))*step)
}
export function assign(g,task,release,mark,append=false,list=selected(g)){
 if(!list.length)return 'Select at least one escort'
 const target=byId(g,g.target),ward=byId(g,g.ward),post=g.ports[g.route]
 if(targetSignals.has(task)&&!hostile(g,target))return 'Select a hostile ship on the chart'
 if(task==='Protect'&&(!ward||ward.faction))return 'Choose a ship to protect'
 if((task==='Bombard'||task==='Blockade')&&!hostile(g,post))return 'Set a hostile fleet post on the world chart'
 const f=flagship(g)
 const grapplers=list.filter(v=>task==='Grapple'||task==='Board'||task==='Capture'&&v.role==='galley')
 // Give each pair its nearest rail, even when selection order is reversed.
 for(let i=0;i<grapplers.length;i+=2){
  const a=grapplers[i],b=grapplers[i+1]
  if(b&&local(target,a).x<local(target,b).x)[grapplers[i],grapplers[i+1]]=[b,a]
 }
 const spacing=fleetSpacing(list)
 for(const [i,s] of list.entries()){
  if(append&&mark&&['Move','Advance'].includes(s.task)&&s.station){
   ;(s.waypoints??=[]).push({x:mark.x,z:mark.z,task,radius:g.zoneRadius||250})
   continue
  }
  release(g,s)
  resetTactics(s)
  if(['Hunt','Guard','Cover','Advance'].includes(task)){
   const center=task==='Cover'?f:mark
   const radius=g.zoneRadius||250
   s.area={x:center.x,z:center.z,radius}
   const phase=2*Math.PI*i/list.length,r=list.length===1?0:Math.min(radius*.65,spacing*list.length/(2*Math.PI))
   s.station={x:center.x+r*Math.sin(phase),z:center.z+r*Math.cos(phase)}
  }
  s.mission='Follow';s.task=task
  const lane=grapplers.indexOf(s)
  if(lane!==-1)s.raidLane=lane%2?-1:grapplers[lane+1]?1:Math.sign(local(target,s).x)||1
  const deckOrder=({Sails:'Sails',Capture:'Crew',Board:'Crew',Grapple:'Crew',Screen:'Crew',Raid:'Crew',Assault:'Crew',Focus:'Guns',Disengage:'Hold',Repair:'Hold'})[task]
  if(deckOrder){s.previousDeckOrder=s.deckOrder||'Defend';s.deckOrder=deckOrder}
  if(targetSignals.has(task))s.orderTarget=target.id
  if(task==='Protect'&&s!==ward)s.orderTarget=ward.id
  if(task==='Bombard'||task==='Blockade')s.patrol=post.id
  if(task==='Hold')s.station={x:s.x,z:s.z}
  if(task==='Move')s.station=fleetMark(f,mark,list,i,spacing)
 }
 return orderName(list[0])+' · '+list.length+(list.length===1?' escort':' escorts')
}
export function tacticalOrder(g,action,i,release){
 switch(action){
 case 'place':{
  const mode=chartMode.get(g)
  if(!mode)return 'Select a command first'
  chartMode.delete(g)
  return assign(g,mode,release,g.chartAim||centerOf(g))
 }
 case 'zone':delete g.chartAim;chartMode.set(g,['','Hunt','Guard','Advance'][i]||'');return i?'Tap the chart to place the order':'Select ships or tap water to move'
 case 'cover':chartMode.delete(g);return assign(g,'Cover',release)
 case 'radius':g.zoneRadius=radii[i]||250;return ''
 case 'gap':g.spacing=[1,1.25,1.6][i]||1;return ''
 case 'spread':return setView(g,.12)
 case 'zoom':return zoom(g,i===1)
 case 'fitFleet':return fitFleet(g)
 case 'all':g.fleetIds=null;return ''
 case 'only':g.fleetIds=escorts(g).filter(s=>s.id===i).map(s=>s.id);return ''
 case 'class':g.fleetIds=escorts(g).filter(s=>s.kind===i).map(s=>s.id);return ''
 case 'ward':if(byId(g,i)?.faction===0)g.ward=i;return ''
 case 'quarry':if(hostile(g,byId(g,i)))g.target=i;return ''
 case 'storeGroup':
  if(i>8||!selected(g).length)return 'Select ships first'
  ;(g.fleetGroups??=[])[i]=selected(g).map(s=>s.id)
  return 'Saved division '+(i+1)
 case 'group':
  if(!g.fleetGroups?.[i]?.length)return 'No ships in this division'
  g.fleetIds=escorts(g).filter(s=>g.fleetGroups[i].includes(s.id)).map(s=>s.id)
  return ''
 case 'shape':{
  const list=selected(g)
  if(!shapes[i]||!list.length)return 'Select ships first'
  if(i===4&&!hostile(g,byId(g,g.target)))return 'Choose a hostile ship to encircle'
  if(!g.fleetIds)g.formation=i
  for(const s of list){
   s.formation=i
   delete s.fileIndex
   if(i===4)s.encircleId=g.target
   else delete s.encircleId
   if(s.mission!=='Follow'||['Hunt','Cover','Guard','Advance','Hold','Move','Blockade','Bombard','Disengage','Repair'].includes(s.task)){
    release(g,s);s.mission='Follow';resetTactics(s)
   }
  }
  const all=ranks(g,flagship(g),g.ships)
  const sailing=list.filter(s=>all.has(s))
  const slots=sailing.map(s=>all.get(s))
  const positions=slots.map(rank=>({rank,at:station(g,list[0],flagship(g),rank)}))
  // Match nearby hulls first so changing formation does not make the port
  // wing cross the bows of the flagship to join the starboard wing.
  const cost=(s,p)=>(s.x-p.at.x)**2+(s.z-p.at.z)**2
  for(let pass=0;pass<3;pass++){
   for(let a=0;a<slots.length;a++)for(let b=a+1;b<slots.length;b++){
    const left=positions[a],right=positions[b]
    if(cost(sailing[a],right)+cost(sailing[b],left)<cost(sailing[a],left)+cost(sailing[b],right)){
     positions[a]=right;positions[b]=left
    }
   }
  }
  positions.forEach((p,j)=>sailing[j].fileIndex=p.rank.index)
  return shapes[i]+' · '+list.length+' escorts'
 }
 case 'signal':cancelArea(g);return signals[i]?assign(g,signals[i][0],release):'Unknown signal'
 case 'scale':return setView(g,[.25,.52,1][i]||.52)
 case 'relief':
 case 'intercept':{
  return sailToReport(g,(action==='relief'?'p':'e')+i)
 }
 }
}

// Rebuild numbered stations after a loss or capture. Fleet-wide work runs
// once per frame, never once per pair. Ships travelling independently do
// not leave permanent gaps behind in the battle line.
export function ranks(g,f,ships){
 const result=new Map(),groups=new Map()
 for(const s of ships){
  if(s.faction||s===f||s.moored||!active(s)||['Trade','Patrol','Siege'].includes(s.mission))continue
  const shape=s.mission==='Line'?0:s.formation??g.formation??2
  const key=shape+'-'+(s.task==='Protect'?s.orderTarget:s.task==='Blockade'?s.patrol:'')
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(s)
 }
 for(const group of groups.values()){
  group.sort((a,b)=>(a.fileIndex??Infinity)-(b.fileIndex??Infinity))
  const step=(Math.max(f.length,...group.map(s=>s.length))*1.32+9)*(g.spacing||1)
  for(const [i,s] of group.entries())result.set(s,{index:i,count:group.length,step,shape:s.mission==='Line'?0:s.formation??g.formation??2})
 }
 return result
}
export function station(g,s,f,rank){
 const {index:i,count:n,step:d,shape}=rank||{index:0,count:1,step:78,shape:2}
 const row=Math.floor(i/2)+1,side=i%2?1:-1
 const center=s.task==='Protect'&&byId(g,s.orderTarget)||f
 if(shape===0)return point(center,0,(i+1)*d)
 if(shape===1)return point(center,side*row*d*.78,0)
 if(shape===3||shape===4||shape===5){
  const b=shape===4?byId(g,s.encircleId):null
  const anchor=b&&hostile(g,b)?b:center
  const r=Math.max(shape===4?156:d, d/(2*Math.sin(Math.PI/Math.max(n,2))))
  const a=Math.PI*2*i/n+(shape===5?Math.PI/4:0)
  // Use global bearings for an encirclement. A turn by the target should
  // not cause every escort to cross the diameter in pursuit of its station.
  if(anchor===b)return {x:b.x+r*Math.sin(a),z:b.z+r*Math.cos(a)}
  return point(anchor,Math.sin(a)*r,(shape===5?1.5:1)*Math.cos(a)*r)
 }
 if(shape===7)return point(center,side*d*.58,row*d)
 if(shape===8)return point(center,side*row*d,-d*1.3)
 if(shape===9){
  const theta=(i-(n-1)/2)*Math.PI/(n+1),r=d*(1+n/Math.PI)
  return point(center,Math.sin(theta)*r,-Math.cos(theta)*r)
 }
 if(shape===6)return point(center,side*(1+((row-1)%3))*d*1.36,Math.ceil(row/3)*d*1.7)
 return point(center,side*row*d*.68,row*d*.82)
}

function tacticalChart(g,f,k){
 const center=centerOf(g),size=markerSize(k)
 const x=p=>280+(p.x-center.x)*k,z=p=>177+(p.z-center.z)*k
 const step=[50,100,200,500,1000,2000,5000].find(v=>v*k>=28)||Math.ceil(28/k)
 const units=step>=1000?step/1000+' km':step+' m'
 let svg='<svg id="fleet-chart" class="atlas-sea" style="touch-action:none;cursor:crosshair" viewBox="0 0 560 354" aria-label="Select escorts or a target, or mark a destination">'
 svg+='<g fill="none" stroke="#85c6b94d"><path d="M0 177H560M280 0V354"/>'
 for(let m=step;m*k<350;m+=step)svg+='<circle cx="280" cy="177" r="'+m*k+'"/>'
 svg+='</g><text x="13" y="22" fill="#c4dcde" font-size="14">N ↑  ·  '+units+' rings</text>'
 for(const p of g.ports)if(dist(center,p)*k<450)svg+='<circle cx="'+x(p)+'" cy="'+z(p)+'" r="'+k*p.r+'" fill="#406453" stroke="#deb978"/>'
 const marked=new Set(selected(g)),zones=new Set()
 for(const s of marked)if(s.area){
  const center=s.task==='Cover'?f:s.area,key=center.x+','+center.z+','+s.area.radius
  if(zones.has(key))continue
  zones.add(key)
  const tint=s.task==='Hunt'?'#ff997f':'#76ebcf'
  svg+='<g transform="translate('+x(center)+' '+z(center)+')" stroke="'+tint+'" stroke-width="1.6"><circle r="'+k*s.area.radius+'" fill="'+tint+'" fill-opacity=".085" stroke-dasharray="6 4"/><path d="M-7 0H7M0 -7V7"/></g>'
 }
 for(const s of g.ships){
  if(!active(s)||x(s)<-12||x(s)>572||z(s)<-12||z(s)>366)continue
  const color=s===f?'#f9d37a':!s.faction?'#8affdc':hostile(g,s)?'#ff8068':'#ede4c8'
  if(marked.has(s)&&s.waypoints?.length)svg+='<polyline points="'+[s.station,...s.waypoints].map(v=>x(v)+','+z(v)).join(' ')+'" fill="none" stroke="#97f0d1" stroke-dasharray="3 4"/>'
  if(marked.has(s)&&s.station&&s.task!=='Cover')svg+='<path d="M'+x(s)+' '+z(s)+'L'+x(s.station)+' '+z(s.station)+'" fill="none" stroke="#97f0d1" stroke-dasharray="4 3"/>'
  svg+='<g transform="translate('+x(s)+' '+z(s)+')"><title>'+esc(s.name)+' · '+s.crew+' crew · '+Math.ceil(100*s.hp/s.max)+'%</title>'
  const scale=s===f||g.target===s.id?Math.max(.8,size):size
  if(marked.has(s)||g.target===s.id||g.ward===s.id)svg+='<circle r="'+13*scale+'" stroke="'+(s.id===g.ward?'#ffc669':color)+'" fill="none" stroke-width="'+Math.max(1,2*scale)+'"/>'
  svg+='<path transform="rotate('+(-s.a*180/Math.PI)+') scale('+scale*clamp(s.length/50,.76,1.24)+')" d="M0 -11Q7 -5 4 9H-4Q-7 -5 0 -11" fill="'+color+'" stroke="#052437"/></g>'
 }
 if(chartMode.get(g))svg+='<circle id="place-zone" cx="'+x(g.chartAim||center)+'" cy="'+z(g.chartAim||center)+'" r="'+(g.zoneRadius||250)*k+'" stroke="#ffdb91" stroke-dasharray="7 3" fill="#edce7623"/>'
 return svg+'<rect id="sweep" fill="#97f0d11f" stroke="#97f0d1" stroke-width="2" width="0" height="0"/></svg>'
}
export function tactics(g,f,btn,boarding=''){
 const list=selected(g),all=escorts(g),k=chartScale(g),ward=byId(g,g.ward),target=byId(g,g.target)
 const summary=new Set(list.map(s=>(shapes[s.mission==='Line'?0:s.formation??g.formation??2])+' · '+orderName(s)))
 const line=html=>'<div class="atlas-line">'+html+'</div>'
 const radius=g.zoneRadius||250,mode=chartMode.get(g)
 const zone=(text,i,on)=>'<button class="'+(on?'on':'')+'" data-do="cmd:zone:'+i+'">'+text+'</button>'
 let html='<div class="atlas battle-desk"><div class="atlas-grid"><div>'+tacticalChart(g,f,k)
 html+=line(btn('− Zoom out','zoom',0,k<=scales[0])+btn('+ Zoom in','zoom',1,k>=scales.at(-1))+
  btn('Fit fleet','fitFleet')+btn('Flagship','scale',1)+btn('Available escorts','all'))
 html+='<small>'+(mode?'Tap to place your '+radius+' m order. Scroll for radius. Use the right stick to aim on controller.':'WASD or arrows pan. Scroll to zoom. Left-click or drag to select. Right-click water to move, an island for orders or a foe to attack. Shift queues a waypoint. On touch, tap a destination.')+'</small></div>'
 html+='<div class="atlas-inspector"><b>'+list.length+' of '+all.length+' escorts</b><small>'+esc(summary.size===1?[...summary][0]:summary.size?'Mixed orders':'Select a ship')+'</small>'
 html+='<small><em>Target</em> · '+(target?esc(target.name)+' · '+Math.ceil(target.hp/target.max*100)+'%':'None')+'<br><i>Protect</i> · '+(ward?esc(ward.name):'Choose below')+'</small>'
 html+='<div class="zone-grid">'+zone('Attack near point',1,mode==='Hunt')+btn('Battle near me','cover')+zone('Defend point',2,mode==='Guard')+zone('Attack move',3,mode==='Advance')+btn('Hold position','signal',10)+btn('Regroup','signal',13)+'</div>'
 html+='<small>Engagement radius · metres</small>'+line(radii.map((v,i)=>'<button class="'+(v===radius?'on':'')+'" data-do="cmd:radius:'+i+'">'+v+'</button>').join(''))
 if(mode)html+=line(zone('Cancel',0,false)+btn('Place at crosshair','place'))
 html+='<div class="fleet-key"><i>◆ Escort</i>　<em>◆ Hostile</em>　◆ Flagship</div>'
 html+='</div></div>'+boarding+'<h3>Formation</h3>'+line(shapes.map((n,i)=>btn(n,'shape',i)).join(''))+line(['Standard','Open','Wide gaps'].map((n,i)=>btn(n,'gap',i)).join(''))+'<h3>Signals</h3>'+line(signals.map((a,i)=>btn(a[1],'signal',i)).join(''))
 html+='<h3>Divisions</h3><small>Ctrl + 1–9 saves, 1–9 recalls. Shift+A attack move · G defend · V battle near me · H hold · R regroup</small>'+line([0,1,2,3,4,5,6,7,8].map(i=>btn('Recall '+(i+1),'group',i,!g.fleetGroups?.[i]?.length)+btn('Save '+(i+1),'storeGroup',i)).join(''))
 html+=line([...new Set(all.map(s=>s.kind))].map(i=>btn(classes[i].name,'class',i)).join(''))
 const enemies=g.ships.filter(s=>hostile(g,s)&&active(s)&&dist(s,f)<600).sort((a,b)=>dist(a,f)-dist(b,f)).slice(0,6)
 if(enemies.length)html+='<small>Nearest hostiles</small>'+line(enemies.map(s=>btn(esc(s.name)+' · '+esc(s.personality||classes[s.kind].name),'quarry',s.id)).join(''))
 return html+'</div>'
}

export function aimOrder(g,chart,dx,dz){
 const f=centerOf(g),k=chartScale(g)
 const u=clamp(+chart.getAttribute('cx')+dx,2,558),v=clamp(+chart.getAttribute('cy')+dz,2,352)
 chart.setAttribute('cx',u);chart.setAttribute('cy',v)
 g.chartAim={x:f.x+(u-280)/k,z:f.z+(v-177)/k}
}
export function cancelArea(g,leaving=false){
 chartMode.delete(g);delete g.chartAim
 if(leaving)chartCenter.delete(g)
}
export function bindChart(g,node,redraw,note,release,direct){
 const chart=node.querySelector('#fleet-chart')
 if(!chart)return
 const k=chartScale(g),f=flagship(g),center=centerOf(g),box=chart.querySelector('#sweep')
 const world=e=>{
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(chart.getScreenCTM().inverse())
  return {x:center.x+(p.x-280)/k,z:center.z+(p.y-177)/k,u:p.x,v:p.y}
 }
 const circle=chart.querySelector('#place-zone')
 const moveAim=p=>{
  if(!circle)return
  g.chartAim={x:p.x,z:p.z}
  circle.setAttribute('cx',p.u)
  circle.setAttribute('cy',p.v)
 }
 chart.onwheel=e=>{
  if(e.ctrlKey||e.metaKey||!e.deltaY)return
  e.preventDefault()
  if(start)return
  if(!circle){
   zoom(g,e.deltaY<0,world(e))
   if(k!==chartScale(g))redraw()
   return
  }
  moveAim(world(e))
  const i=radii.indexOf(g.zoneRadius||250)
  g.zoneRadius=radii[clamp(i+Math.sign(e.deltaY),0,4)]
  redraw()
 }
 let start
 chart.oncontextmenu=e=>e.preventDefault()
 chart.onpointerdown=e=>{
  if(start||e.button===1)return
  chart.setPointerCapture(e.pointerId)
  start={...world(e),id:e.pointerId,right:e.button===2}
 }
 chart.onpointermove=e=>{
  if(circle){moveAim(world(e));return}
  if(start?.id!==e.pointerId)return
  const p=world(e)
  for(const [attr,value] of Object.entries({x:Math.min(p.u,start.u),y:Math.min(p.v,start.v),width:Math.abs(p.u-start.u),height:Math.abs(p.v-start.v)}))box.setAttribute(attr,value)
 }
 chart.onpointercancel=()=>{start=null;box.setAttribute('width',0)}
 chart.onpointerup=e=>{
  if(start?.id!==e.pointerId)return
  const p=world(e),a=start
  start=null
  if(g.link!=null||g.boarding){note('Finish boarding first');return}
  const mode=chartMode.get(g)
  if(mode){
   chartMode.delete(g)
   if(!a.right)note(assign(g,mode,release,p,e.shiftKey))
  }else if(!a.right&&dist(a,p)*k>9){
   g.fleetIds=escorts(g).filter(s=>(a.x-s.x)*(p.x-s.x)<=0&&(a.z-s.z)*(p.z-s.z)<=0).map(s=>s.id)
  }else{
   const reach=Math.max(7,15*markerSize(k))
   const hit=g.ships.filter(s=>active(s)&&dist(s,p)*k<reach).sort((a,b)=>dist(a,p)-dist(b,p))[0]
   const command=a.right||e.pointerType==='touch'
   const port=command&&direct&&g.ports.find(q=>dist(q,p)<=q.r)
   const ships=selected(g)
   if(port)return direct(ships.map(s=>s.id),p,port)
   if(hit){
    if(hostile(g,hit)){
     g.target=hit.id
     if(a.right)note(assign(g,'Attack',release))
    }else if(!hit.faction){
     if(a.right||hit===f)g.ward=hit.id
     else if(e.shiftKey){
      const ids=new Set(selected(g).map(s=>s.id))
      if(ids.has(hit.id))ids.delete(hit.id);else ids.add(hit.id)
      g.fleetIds=[...ids]
     }else g.fleetIds=[hit.id]
    }else note('Neutral ship · use Factions to declare war')
   }else if(command){
    if(direct&&!e.shiftKey&&ships.some(s=>dist(s,p)>=350||s.campaignOrder))
     return direct(ships.map(s=>s.id),{x:p.x,z:p.z})
    note(assign(g,'Move',release,p,e.shiftKey))
   }
  }
  redraw()
 }
}
