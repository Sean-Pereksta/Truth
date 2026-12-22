import {active,clamp,classes,dist,flagship,fleet,hostile,point} from './voyage.js'

export const shapes=['Line ahead','Line abreast','Wedge','Defensive circle','Encirclement','Escort','Loose']
export const signals=[
 ['Follow','Follow me'],['Attack','Attack target'],['Focus','Concentrate fire'],['Sails','Destroy sails'],
 ['Board','Prepare to board'],['Capture','Capture target'],['Defend','Defend flagship'],['Protect','Protect ship'],
 ['Distance','Maintain distance'],['Free','Engage freely'],['Hold','Hold position'],['Disengage','Disengage'],
 ['Repair','Retreat & repair'],['Regroup','Regroup'],['Bombard','Bombard port'],['Blockade','Blockade']
]
const orders=new Map(signals)
export const orderName=s=>orders.get(s.task)||(s.task==='Move'?'Move to mark':s.mission)
const escorts=g=>fleet(g).filter(s=>s.id!==g.flag&&active(s))
const selected=g=>escorts(g).filter(s=>!g.fleetIds||g.fleetIds.includes(s.id))
const byId=(g,id)=>g.ships.find(s=>s.id===id&&active(s))
const targetSignals=new Set(['Attack','Focus','Sails','Board','Capture'])
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')

export function resetTactics(s){
 delete s.search
 if(s.previousDeckOrder!=null){s.deckOrder=s.previousDeckOrder;delete s.previousDeckOrder}
 delete s.task;delete s.orderTarget;delete s.station;delete s.aiAmmo
}
function assign(g,task,release,mark){
 const list=selected(g)
 if(!list.length)return 'Select at least one escort'
 const target=byId(g,g.target),ward=byId(g,g.ward),post=g.ports[g.route]
 if(targetSignals.has(task)&&!hostile(g,target))return 'Select a hostile ship on the chart'
 if(task==='Protect'&&(!ward||ward.faction))return 'Choose a ship to protect'
 if((task==='Bombard'||task==='Blockade')&&!hostile(g,post))return 'Set a hostile fleet post on the world chart'
 const f=flagship(g)
 const spacing=Math.max(...list.map(s=>s.length))*1.36+10
 for(const [i,s] of list.entries()){
  release(g,s)
  resetTactics(s)
  s.mission='Follow';s.task=task
  const deckOrder=({Sails:'Sails',Capture:'Crew',Board:'Crew',Focus:'Guns',Disengage:'Hold',Repair:'Hold'})[task]
  if(deckOrder){s.previousDeckOrder=s.deckOrder||'Defend';s.deckOrder=deckOrder}
  if(targetSignals.has(task))s.orderTarget=target.id
  if(task==='Protect'&&s!==ward)s.orderTarget=ward.id
  if(task==='Bombard'||task==='Blockade')s.patrol=post.id
  if(task==='Hold')s.station={x:s.x,z:s.z}
  if(task==='Move'){
   const cols=Math.ceil(Math.sqrt(list.length))
   const row=Math.floor(i/cols),len=Math.min(cols,list.length-row*cols)
   s.station=point({...mark,a:f.a},((i%cols)-(len-1)/2)*spacing,row*spacing)
  }
 }
 return orderName(list[0])+' · '+list.length+' escorts'
}
export function tacticalOrder(g,action,i,release){
 switch(action){
 case 'all':g.fleetIds=null;return ''
 case 'only':g.fleetIds=escorts(g).filter(s=>s.id===i).map(s=>s.id);return ''
 case 'class':g.fleetIds=escorts(g).filter(s=>s.kind===i).map(s=>s.id);return ''
 case 'ward':if(byId(g,i)?.faction===0)g.ward=i;return ''
 case 'quarry':if(hostile(g,byId(g,i)))g.target=i;return ''
 case 'storeGroup':
  if(i>2||!selected(g).length)return 'Select ships first'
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
   if(s.mission!=='Follow'||['Hold','Move','Blockade','Bombard','Disengage','Repair'].includes(s.task)){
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
 case 'signal':return signals[i]?assign(g,signals[i][0],release):'Unknown signal'
 case 'scale':g.chartScale=[.25,.52,1][i]||.52;return ''
 case 'intercept':{
  const e=g.conflicts?.find(e=>e.id===i)
  if(!e)return 'The fleet has left'
  g.course={x:e.x,z:e.z,name:e.name,conflict:e.id};g.fast=true
  return 'Course set for '+e.name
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
  const step=Math.max(f.length,...group.map(s=>s.length))*1.32+9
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
 if(shape===6)return point(center,side*(1+((row-1)%3))*d*1.36,Math.ceil(row/3)*d*1.7)
 return point(center,side*row*d*.68,row*d*.82)
}

function tacticalChart(g,f,k){
 const x=p=>280+(p.x-f.x)*k,z=p=>177+(p.z-f.z)*k
 let svg='<svg id="fleet-chart" class="atlas-sea" style="touch-action:none;cursor:crosshair" viewBox="0 0 560 354" aria-label="Select escorts or a target, or mark a destination">'
 svg+='<g fill="none" stroke="#85c6b94d"><path d="M0 177H560M280 0V354"/>'
 for(let m=100;m*k<350;m+=100)svg+='<circle cx="280" cy="177" r="'+m*k+'"/>'
 svg+='</g><text x="13" y="22" fill="#c4dcde" font-size="14">N ↑  ·  100 m rings</text>'
 for(const p of g.ports)if(dist(f,p)*k<450)svg+='<circle cx="'+x(p)+'" cy="'+z(p)+'" r="'+k*p.r+'" fill="#406453" stroke="#deb978"/>'
 const marked=new Set(selected(g))
 for(const s of g.ships){
  if(!active(s)||x(s)<-12||x(s)>572||z(s)<-12||z(s)>366)continue
  const color=s===f?'#f9d37a':!s.faction?'#8affdc':hostile(g,s)?'#ff8068':'#ede4c8'
  if(marked.has(s)&&s.station)svg+='<path d="M'+x(s)+' '+z(s)+'L'+x(s.station)+' '+z(s.station)+'" fill="none" stroke="#97f0d1" stroke-dasharray="4 3"/>'
  svg+='<g transform="translate('+x(s)+' '+z(s)+')"><title>'+esc(s.name)+' · '+s.crew+' crew · '+Math.ceil(100*s.hp/s.max)+'%</title>'
  if(marked.has(s)||g.target===s.id||g.ward===s.id)svg+='<circle r="13" stroke="'+(s.id===g.ward?'#ffc669':color)+'" fill="none" stroke-width="2"/>'
  svg+='<path transform="rotate('+(-s.a*180/Math.PI)+') scale('+clamp(s.length/50,.76,1.24)+')" d="M0 -11Q7 -5 4 9H-4Q-7 -5 0 -11" fill="'+color+'" stroke="#052437"/></g>'
 }
 return svg+'<rect id="sweep" fill="#97f0d11f" stroke="#97f0d1" stroke-width="2" width="0" height="0"/></svg>'
}
export function tactics(g,f,btn){
 const list=selected(g),all=escorts(g),k=g.chartScale||.52,ward=byId(g,g.ward),target=byId(g,g.target)
 const summary=new Set(list.map(s=>(shapes[s.mission==='Line'?0:s.formation??g.formation??2])+' · '+orderName(s)))
 const line=html=>'<div class="atlas-line">'+html+'</div>'
 let html='<div class="atlas"><div class="atlas-grid"><div>'+tacticalChart(g,f,k)
 html+=line(['Wide','Battle','Close'].map((label,i)=>btn(label,'scale',i)).join('')+btn('All escorts','all'))
 html+='<small>Drag a box to select. Tap a ship to select it or a foe to target it. Tap clear water to move the selection. Right-click a foe to attack.</small></div>'
 html+='<div class="atlas-inspector"><b>'+list.length+' of '+all.length+' escorts</b><small>'+esc(summary.size===1?[...summary][0]:summary.size?'Mixed orders':'Select a ship')+'</small>'
 html+='<small><em>Target</em> · '+(target?esc(target.name)+' · '+Math.ceil(target.hp/target.max*100)+'%':'None')+'<br><i>Protect</i> · '+(ward?esc(ward.name):'Choose below')+'</small>'
 html+=line(shapes.map((n,i)=>btn(n,'shape',i)).join(''))
 html+='</div></div><h3>Signals</h3>'+line(signals.map((a,i)=>btn(a[1],'signal',i)).join(''))
 html+='<h3>Divisions</h3>'+line([0,1,2].map(i=>btn('Recall '+(i+1),'group',i,!g.fleetGroups?.[i]?.length)+btn('Save '+(i+1),'storeGroup',i)).join(''))
 html+=line([...new Set(all.map(s=>s.kind))].map(i=>btn(classes[i].name,'class',i)).join(''))
 const enemies=g.ships.filter(s=>hostile(g,s)&&active(s)&&dist(s,f)<600).sort((a,b)=>dist(a,f)-dist(b,f)).slice(0,6)
 if(enemies.length)html+='<small>Nearest hostiles</small>'+line(enemies.map(s=>btn(esc(s.name)+' · '+esc(s.personality||classes[s.kind].name),'quarry',s.id)).join(''))
 return html+'</div>'
}

export function bindChart(g,node,redraw,note,release){
 const chart=node.querySelector('#fleet-chart')
 if(!chart)return
 const k=g.chartScale||.52,f=flagship(g),box=chart.querySelector('#sweep')
 const world=e=>{
  const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(chart.getScreenCTM().inverse())
  return {x:f.x+(p.x-280)/k,z:f.z+(p.y-177)/k,u:p.x,v:p.y}
 }
 let start
 chart.oncontextmenu=e=>e.preventDefault()
 chart.onpointerdown=e=>{
  if(start)return
  chart.setPointerCapture(e.pointerId)
  start={...world(e),id:e.pointerId,right:e.button===2}
 }
 chart.onpointermove=e=>{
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
  if(dist(a,p)*k>9){
   g.fleetIds=escorts(g).filter(s=>(a.x-s.x)*(p.x-s.x)<=0&&(a.z-s.z)*(p.z-s.z)<=0).map(s=>s.id)
  }else{
   const hit=g.ships.filter(s=>active(s)&&dist(s,p)*k<15).sort((a,b)=>dist(a,p)-dist(b,p))[0]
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
   }else note(assign(g,'Move',release,p))
  }
  redraw()
 }
}
