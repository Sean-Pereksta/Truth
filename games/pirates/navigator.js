import {clamp,flagship,active,hostile} from './voyage.js'
import {issue} from './command.js'
import {roster,selection,findRows,normalize,zoomAt,focusView,fitBounds,worldBounds,unproject} from './flotillas.js'
import {plot} from './atlas-plot.js'
import {badge} from './ship-plate.js'
import {battleReports} from './battle-reports.js'
import {battleSheet} from './battle-sheet.js'
import {icon} from './icons.js'
import {card,key,go,fleetButton,portWheel} from './chart-cards.js'
import {prepareOrder,sendOrder,availableShips,followNearby,signalRange} from './expedition.js'
import {chartKeys,combineSelection,markedShips} from './chart-input.js'

const memory=new WeakMap()
export function chartPage(){
 return `<div id="navigation">
  <aside id="fleets" aria-label="Fleets">
   <div class="fleet-heading"><span>Fleets</span><sup id="fleet-count"></sup>${key('multi','Select','multi')}${key('drawer','×','drawer-toggle')}</div>
   <label class="find-fleet"><span aria-hidden="true">${icon("search")}</span><input id="fleet-search" type="text" autocomplete="off" spellcheck="false" placeholder="Captain, fleet or ship" aria-label="Find a captain, fleet or ship"><button data-map="reset" aria-label="Clear search" hidden>×</button></label>
   <div id="fleet-list" role="listbox" aria-label="Your fleets" aria-multiselectable="true" tabindex="0"><div></div></div>
   <div class="chart-signals">${key('all','All escorts')}${key('follow','Follow me · '+signalRange+' m')}</div>
   <div class="chart-foot">${go('council:tab:captains','Captains')}${go('register:Fleet','Ship orders')}<div class="drawer-toggle">${go('register:Chart','Directory')}${key('world','World map')}</div></div>
  </aside>
  <div id="chart-sea">
   <canvas id="caribbean" tabindex="0" aria-label="Caribbean chart. WASD or arrows to pan. Left click or drag to select ships. Shift adds to selection. Right click to order. Plus and minus to zoom."></canvas>
   <div id="chart-box" hidden></div>
   <div class="chart-hint">WASD / arrows to pan · Drag to select · Shift to add · Right-click to order</div>
   <div class="chart-tools">
    ${key('drawer','Fleets','drawer-toggle')}<div id="find-island"><input aria-label="Find island" placeholder="Find island…" autocomplete="off" spellcheck="false"><div hidden></div></div>
    <button data-map="battles" aria-label="Battles and sieges" title="Battles and sieges · Left stick click">${badge('swords')}Battles <span id="dispatch-count"></span></button>
    ${key('home','Flagship')}${key('world','World')}${go('register:Chart','Directory')}
    <div class="chart-zoom">${key('less','−')}${key('more','+')}</div>
   </div>
   <div id="chart-cursor" hidden aria-hidden="true"></div>
   <div id="port-compass" role="group" aria-label="Harbor commands" hidden></div>
   <div id="chart-card" hidden></div>
   <div id="chart-report" role="status" hidden></div>
  </div></div>`
}

export function mountChart(g,article,note,blocked,canSail=()=>true,onSail=note){
 const one=sel=>article.querySelector(sel)
 const root=one('#navigation'),canvas=one('#caribbean'),detail=one('#chart-card'),report=one('#chart-report')
 const wheel=one('#port-compass')
 const box=one('#chart-box')
 const list=one('#fleet-list'),space=list.firstElementChild,search=one('#fleet-search')
 const island=one('#find-island input'),matches=one('#find-island div'),toggle=one('.multi')
 const small=()=>matchMedia('(max-width:780px),(max-height:430px)').matches
 const f=flagship(g),bounds=worldBounds(g),state=memory.get(g)||{}
 const v={x:f.x,z:f.z,k:.6,...state.view}
 const chosen=new Set(state.selection||['s'+f.id])
 let rows=[],shown=[],term='',saved=state.scroll||0,cursor=0,first=-1,multi=false
 let port,target,mark,plan,radial=false,expanded=false,id=0,disposed=false,reportAt=0,rendered=''
 let live=false,now=g.t,refreshed=performance.now(),lastEvent
 let division=state.division&&new Set(state.division),spot
 let reports=battleReports(g),reading,dispatchTime=g.t
 const dispatchButton=one('[data-map="battles"]')
 const reticle=one('#chart-cursor')
 const selected=()=>selection(rows,chosen,division)
 const draw=()=>{
  id=0
  if(!disposed)map.render(g,v,rows,chosen,port,plan,target,mark,division,spot,reports,reading)
 }
 function dirty(){if(!disposed&&!id)id=requestAnimationFrame(draw)}
 const map=plot(canvas,dirty)
 function tell(text){
  if(!text)return
  report.textContent=text;report.hidden=false;reportAt=performance.now()+4400
 }
 function layout(){
  v.width=canvas.clientWidth;v.height=canvas.clientHeight
  v.min=Math.max(.012,Math.min(v.width/(bounds.right-bounds.left),v.height/(bounds.bottom-bounds.top))*.87)
  if(!state.view&&!v.initial&&v.width&&v.height){
   const span=small()?790:1530
   v.k=clamp(Math.min(v.width/span,v.height/(small()?1070:1890)),.28,.87)
   v.z=f.z-(small()?175:545);v.initial=true
  }
  if(radial&&port)centerWheel()
  if(plan?.paths)framePlan()
  if(reading)frameReport()
  drawRows(true);dirty()
 }
 function drawRows(force=false){
  const height=parseFloat(getComputedStyle(list).getPropertyValue('--row'))||96
  const start=Math.max(0,Math.floor(list.scrollTop/height)-3)
  if(!force&&first===start)return
  first=start
  const count=Math.ceil(list.clientHeight/height)+7
  space.style.height=shown.length*height+'px'
  const html=shown.length?shown.slice(start,start+count).map((row,j)=>fleetButton(row,term,chosen.has(row.key),start+j)).join(''):
   '<div class="empty-chart">No fleets found.<br>Try a ship’s name or clear your search.'+key('reset','Clear search')+'</div>'
  if(space._html!==html)space.innerHTML=space._html=html
  space.querySelector('.cursor')?.classList.remove('cursor')
  if(space.querySelector('[data-index="'+cursor+'"]'))list.setAttribute('aria-activedescendant','fleet-'+shown[cursor].key)
  else list.removeAttribute('aria-activedescendant')
  space.querySelector('[data-index="'+cursor+'"]')?.classList.add('cursor')
 }
 function refreshRows(restore){
  const current=shown[cursor]?.key
  rows=roster(g)
  const activeKeys=new Set(rows.filter(r=>!division||r.ships.some(s=>division.has(s.id))).map(r=>r.key))
  for(const q of chosen)if(!activeKeys.has(q))chosen.delete(q)
  if(!chosen.size)division=null
  if(!chosen.size&&rows.length&&!multi)chosen.add(rows.find(r=>r.lead)?.key||rows[0].key)
  shown=findRows(rows,search.value)
  cursor=Math.max(0,shown.findIndex(r=>r.key===(current||chosen.values().next().value)))
  one('#fleet-count').textContent=shown.length
  one('[data-map="reset"]').hidden=!search.value
  drawRows(true)
  if(restore!=null){list.scrollTop=restore;drawRows(true)}
 }
 function filter(){
  const before=term;term=normalize(search.value)
  if(!before&&term)saved=list.scrollTop
  refreshRows(term?0:saved);cursor=0;drawRows(true)
 }
 function focusRow(i){
  if(!shown.length)return
  cursor=clamp(i,0,shown.length-1)
  const n=parseFloat(getComputedStyle(list).getPropertyValue('--row'))
  list.scrollTop=clamp(list.scrollTop,Math.max(0,(cursor+1)*n-list.clientHeight),cursor*n)
  drawRows(true);list.focus({preventScroll:true})
 }
 function update(){
  const previous=reading
  if(Math.abs(g.t-dispatchTime)>=.72){
   reports=battleReports(g);dispatchTime=g.t
   if(reading&&!reports.some(r=>r.key===reading))reading=reports[0]?.key||'empty'
  }
  one('#dispatch-count').textContent=reports.length||''
  dispatchButton.setAttribute('aria-pressed',String(!!reading))
  if(!port?.owned||!expanded||plan)radial=false
  if(radial){
   const menu=portWheel(port,selected().some(r=>!r.lead))
   if(wheel._template!==menu)wheel.innerHTML=wheel._template=menu
  }
  wheel.hidden=!radial
  const html=reading?battleSheet(g,reports,reading,blocked(),live):expanded&&!radial?card(g,selected(),port,target,mark,plan,detail.querySelector('details')?.open):''
  if(html!==rendered){
   const scroll=detail.scrollTop,focus=detail.contains(document.activeElement)&&document.activeElement.dataset.map
   const act=detail.contains(document.activeElement)&&document.activeElement.dataset.do
   detail.innerHTML=rendered=html
   detail.scrollTop=scroll
   if(previous!==reading&&(act||focus)){
    const first=detail.querySelector('.dispatch-mark[aria-pressed=true], [data-do="clock"]')
    first?.focus({preventScroll:true})
   }else if(act)detail.querySelector('[data-do="'+act+'"]')?.focus({preventScroll:true})
   if(focus)detail.querySelector('[data-map="'+focus+'"]')?.focus({preventScroll:true})
  }
  detail.hidden=!expanded||radial;root.classList.toggle('has-card',!detail.hidden)
  if(reading&&previous!==reading){
   detail.scrollTop=0
   frameReport()
  }
  toggle.textContent=multi?'Done · '+selected().reduce((n,r)=>n+r.ships.length,0):'Select'
  toggle.setAttribute('aria-pressed',String(multi))
  dirty()
 }
 function resetPoint(){port=target=mark=plan=reading=null;spot=null;detail.scrollTop=0;radial=false}
 function frameReport(){
  const r=reports.find(item=>item.key===reading)
  if(!r||!v.width||!v.height)return
  const sheet=detail.offsetWidth>v.width*.83
  const width=v.width-(sheet?0:detail.offsetWidth+18),height=v.height-(sheet?detail.offsetHeight+10:0)
  const k=clamp(Math.min(width,height)/(r.size>30?770:540),.24,.95)
  const action=detail.querySelector('.sail-report')
  if(action){
   const box=action.getBoundingClientRect(),pane=detail.getBoundingClientRect()
   if(box.bottom>pane.bottom-10)detail.scrollTop+=box.bottom-pane.bottom+10
   if(box.top<pane.top+10)detail.scrollTop-=pane.top+10-box.top
  }
  focusView(v,r,k,v.width-width)
  v.z+=(v.height-height-88)/(2*v.k)
 }
 function battles(key){
  resetPoint();drawer(false);expanded=true
  reports=battleReports(g);dispatchTime=g.t
  reading=reports.find(r=>r.key===key)?.key||reports[0]?.key||'empty'
  update();frameReport()
  const button=detail.querySelector('.dispatch-mark[aria-pressed=true], [data-do="clock"]')||detail.querySelector('.chart-close')
  button?.focus({preventScroll:true})
  button?.parentElement?.scrollIntoView({block:'nearest'})
  dirty()
 }
 function centerWheel(){
  focusView(v,port,clamp(v.k,.37,.89))
  v.z-=Math.min(27,v.height*.05)/v.k
  dirty()
 }
 function leaveWheel(){
  if(radial){expanded=false;resetPoint();update()}
 }
 function drawer(open){
  root.classList.toggle('roster-open',open)
  for(const n of root.querySelectorAll('.drawer-toggle'))n.setAttribute('aria-expanded',String(open))
  if(open)drawRows(true)
 }
 function center(point,k=v.k){
  if(point)focusView(v,point,k,expanded&&v.width>690?Math.min(304,v.width*.27):0)
  dirty()
 }
 function selectShips(ids,mode='replace'){
  const previous=selected().flatMap(r=>r.ships.map(s=>s.id))
  division=combineSelection(previous,ids,mode)
  chosen.clear()
  for(const r of rows)if(r.ships.some(s=>division.has(s.id)))chosen.add(r.key)
  resetPoint()
  expanded=chosen.size>0
  drawer(false);drawRows(true);update()
 }
 function allEscorts(){
  const ids=availableShips(g,rows)
  if(!ids.size){tell('No available escorts');return false}
  selectShips(ids)
  return true
 }
 function select(row,add=false,move=true){
  if(!row)return
  if(division&&(add||multi)&&row.ships.length){
   selectShips(row.ships.map(s=>s.id),row.ships.every(s=>division.has(s.id))?'toggle':'add')
   if(move)center(row.ship,Math.max(.47,v.k))
   return
  }
  resetPoint()
  if(division){chosen.clear();division=null}
  if(!add&&!multi)chosen.clear()
  if(chosen.has(row.key)&&(add||multi))chosen.delete(row.key)
  else chosen.add(row.key)
  expanded=chosen.size>0
  cursor=Math.max(0,shown.indexOf(row))
  if(!multi&&small())drawer(false)
  const match=term&&(row.ships.find(s=>normalize(s.name)===term)||row.ships.find(s=>normalize(s.name).includes(term)))
  spot=match?.id
  if(move)center(match||row.ship,Math.max(.47,v.k))
  drawRows(true);update()
 }
 function choosePoint(hit,point,add=false,command=false,mouse=false){
  if(hit?.report)return battles(hit.report.key)
  if(!command&&hit?.row){
   if(!mouse)return select(hit.row,add,false)
   return selectShips(markedShips(hit).map(s=>s.id),add||multi?'toggle':'replace')
  }
  if(command&&!hit?.p&&!selected().some(r=>r.ships.length))return tell('Select ships first')
  resetPoint()
  if(hit?.rows&&!command){
   center(hit.rows[0].ship,.42);expanded=false
  }else if(hit?.p){
   port=hit.p;expanded=true
   if(port.owned&&!command){
    radial=true;centerWheel()
   }
  }
  else if(hit?.target){target=hit.target;expanded=true}
  else if(command||!mouse&&selected().some(r=>r.ships.length)){
   mark=point;expanded=true
   if(command){
    drawer(false)
    plan=prepareOrder(g,selected(),'Move',{mark})
    if(!plan.error&&!plan.risk&&plan.distance<350)return execute()
    update();framePlan();return
   }
  }
  else expanded=false
  drawer(false);update()
 }
 function findPort(p){
  if(!p)return
  choosePoint({p});if(!radial)center(p,Math.max(.69,Math.min(2,v.k)))
  island.value='';matches.hidden=true
 }
 function showPorts(){
  const q=normalize(island.value)
  const hits=g.ports.filter(p=>normalize(p.name).includes(q)).sort((a,b)=>Number(normalize(b.name)===q)-Number(normalize(a.name)===q))
  matches.innerHTML=hits.slice(0,18).map(p=>key('port:'+p.id,p.name)).join('')||'<small>No island found</small>'
  matches.hidden=false
 }
 function framePlan(){
  // Keep both ends of the route above the bottom sheet in portrait, or
  // alongside the manifest in landscape. Respect zoom after the initial fit.
  if(!plan?.paths||plan.error||!v.width||!v.height)return
  const anchors=[...selected().flatMap(r=>r.ships),...Object.values(plan.paths).flat()]
  if(port)anchors.push(port)
  if(!anchors.length)return
  const xs=anchors.map(p=>p.x),zs=anchors.map(p=>p.z)
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...zs),bottom=Math.max(...zs)
  const sheet=detail.offsetWidth>v.width*.83
  const rightPad=sheet?0:detail.offsetWidth+16,bottomPad=sheet?detail.offsetHeight+14:0
  const width=Math.max(140,v.width-rightPad),height=Math.max(130,v.height-bottomPad)
  const k=clamp(Math.min((width-86)/(right-left+166),(height-180)/(bottom-top+164)),v.min,1.2)
  focusView(v,{x:(left+right)/2+rightPad/(2*k),z:(top+bottom)/2+(bottomPad-74)/(2*k)},k)
  dirty()
 }
 function order(kind,settings={}){
  plan=prepareOrder(g,selected(),kind,{port,mark,target,...settings})
  detail.scrollTop=0;update();framePlan()
 }
 function execute(){
  if(!plan||plan.error)return
  if(blocked())return tell('Finish boarding first')
  const confirmed=plan,previous=g.course
  if(confirmed.kind==='Move'&&confirmed.roster.includes(g.flag)&&!canSail())return tell('Climb aboard a seaworthy ship to take command')
  plan=null
  const message=sendOrder(g,selected(),confirmed,note)
  if(previous!==g.course&&g.course)return onSail(message)
  tell(message)
  refreshRows()
  resetPoint();update()
 }
 function button(code){
  const [act,arg]=code.split(':')
  switch(act){
  case 'report':battles(arg);break
  case 'battles':if(reading)button('clear');else battles();break
  case 'drawer':drawer(!root.classList.contains('roster-open'));break
  case 'all':allEscorts();break
  case 'defendAll':{
   const destination=port
   if(destination&&allEscorts()){port=destination;order('Defend')}
   break
  }
  case 'follow':
   if(blocked())return tell('Finish boarding first')
   tell(followNearby(g,note));resetPoint();refreshRows();update();break
  case 'reset':search.value='';filter();search.focus();break
  case 'multi':multi=!multi;if(!multi)drawer(false);else if(selected().every(r=>r.lead)){chosen.clear();division=null}drawRows(true);update();break
  case 'home':multi=false;select(rows.find(r=>r.lead));break
  case 'world':drawer(false);fitBounds(v,bounds);expanded=false;resetPoint();update();break
  case 'less':case 'more':leaveWheel();zoomAt(v,act==='less'?.75:1.333);dirty();break
  case 'port':findPort(g.ports[+arg]);break
  case 'orders':radial=false;update();break
  case 'detail':{
   radial=false;update()
   const h=v.width<570?v.height*.51:v.height
   const w=v.width<570?v.width:Math.max(v.width*.56,v.width-320)
   center(port,clamp(Math.min(h,w)/(2.7*port.r),1.36,3.75))
   if(v.width<570)v.z+=(v.height*.245-27)/v.k
   else v.z-=23/v.k
   break
  }
  case 'reveal':spot=+arg;center(g.ships.find(s=>s.id===+arg),Math.max(1.1,v.k));break
  case 'lock':if(target&&hostile(g,target)){g.target=target.id;tell('Target · '+target.name)}break
  case 'post':if(port)tell(issue(g,'post',port.id));break
  case 'order':order(arg);break
  case 'travel':
   plan=prepareOrder(g,selected(),'Move',{port,mark,fast:arg==='fast'})
   if(plan.error||plan.risk){update();framePlan()}else execute()
   break
  case 'pace':if(plan){plan.fast=!plan.fast;update()}break
  case 'undo':plan=null;update();break
  case 'beach':if(plan)order(plan.kind,{flank:plan.flank===false,hold:plan.hold});break
  case 'after':if(plan){plan.hold=!plan.hold;update()}break
  case 'confirm':if(plan&&arg)plan.fast=arg==='fast';execute();break
  case 'clear':resetPoint();expanded=false;update();break
  }
 }
 function onMap(){
  drawer(false)
  canvas.focus({preventScroll:true})
  reticle.hidden=false
 }
 function pointAtCenter(){
  choosePoint(map.pick(v.width*.5,v.height*.5),{x:v.x,z:v.z})
  reticle.hidden=true
 }
 function keydown(e){
  if(e.defaultPrevented)return
  const key=e.key
  if(e.target.matches('input')){
   if(e.target===search&&['ArrowDown','Enter'].includes(key)){
    e.preventDefault();if(key==='Enter')select(shown[0]);else focusRow(0)
   }else if(e.target===island&&key==='Enter'){
    e.preventDefault();matches.querySelector('button')?.click()
   }else if(key==='Escape'){matches.hidden=true;e.target.blur()}
   e.stopPropagation();return
  }
  if(key==='Escape'&&(plan||expanded||root.classList.contains('roster-open'))){
   e.preventDefault();e.stopPropagation()
   if(root.classList.contains('roster-open'))drawer(false)
   else button(plan?'undo':'clear')
   return
  }
  const delta={ArrowDown:1,ArrowUp:-1,PageDown:5,PageUp:-5,Home:-Infinity,End:Infinity}
  if(e.target===list||e.target.closest('#fleet-list')){
   if(key in delta){e.preventDefault();focusRow(cursor+delta[key])}
   if(['+','=','-'].includes(key)){e.preventDefault();return}
   if(['Enter',' '].includes(key)){e.preventDefault();select(shown[cursor],e.ctrlKey||e.shiftKey)}
  }else if(e.target===canvas){
   if(key==='Enter'||key===' '){e.preventDefault();pointAtCenter()}
  }
  if(['+','=','-'].includes(key)){e.preventDefault();button(key==='-'?'less':'more')}
  if(/^[1-9]$/.test(key)){
   e.preventDefault()
   if(e.ctrlKey)g.fleetIds=selected().filter(r=>!r.lead).flatMap(r=>r.ships.map(s=>s.id))
   const out=issue(g,e.ctrlKey?'storeGroup':'group',+key-1)
   if(out)tell(out)
   else{
    division=new Set(g.fleetIds)
    chosen.clear()
    for(const r of rows)if(r.ships.some(s=>division.has(s.id)))chosen.add(r.key)
    resetPoint();expanded=chosen.size>0;drawRows(true);update()
    const ship=selected()[0]?.ship
    if(ship)center(ship)
    tell('Division '+key+' · '+division.size+' selected')
   }
  }
 }
 const fingers=new Map()
 let drag
 const stopPan=chartKeys(window,(x,z)=>{
  if(drag)return
  leaveWheel();reticle.hidden=false
  v.x+=x/v.k;v.z+=z/v.k;dirty()
 })
 const local=e=>{const b=canvas.getBoundingClientRect();return {x:e.clientX-b.left,y:e.clientY-b.top}}
 const pinch=()=>{
  const [a,b]=fingers.values()
  return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y))}:a
 }
 canvas.oncontextmenu=e=>e.preventDefault()
 canvas.onpointerdown=e=>{
  if(![0,1,2].includes(e.button))return
  if(e.pointerType!=='touch'&&drag)return
  const q=local(e);canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,q)
  const mouse=e.pointerType!=='touch',pan=!mouse||e.button===1
  drag={start:q,at:pinch(),moved:fingers.size>1,mouse,pan,command:e.button===2,
   mode:e.ctrlKey||e.metaKey?'toggle':e.shiftKey||multi?'add':'replace'}
  if(pan)canvas.classList.add('panning')
  if(e.button===1)e.preventDefault()
  matches.hidden=true
 }
 canvas.onpointermove=e=>{
  if(!drag||!fingers.has(e.pointerId))return
  fingers.set(e.pointerId,local(e))
  const next=pinch(),old=drag.at
  if(!drag.moved&&Math.hypot(next.x-drag.start.x,next.y-drag.start.y)<4)return
  if(drag.command)return
  leaveWheel()
  drag.moved=true
  if(!drag.pan){
   const a=drag.start
   box.hidden=false
   Object.assign(box.style,{left:Math.min(next.x,a.x)+'px',top:Math.min(next.y,a.y)+'px',
    width:Math.abs(next.x-a.x)+'px',height:Math.abs(next.y-a.y)+'px'})
   return
  }
  if(old.d&&next.d)zoomAt(v,next.d/old.d,old.x,old.y)
  v.x-=(next.x-old.x)/v.k;v.z-=(next.y-old.y)/v.k
  drag.at=next;dirty()
 }
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  if(!fingers.delete(e.pointerId))return
  if(fingers.size){drag.at=pinch();return}
  canvas.classList.remove('panning');box.hidden=true
  const d=drag;drag=null
  if(e.type!=='pointerup'||d.pan&&d.mouse)return
  const {x,y}=local(e)
  if(d.moved){
   if(!d.pan)selectShips(map.box(d.start,{x,y}),d.mode)
  }else choosePoint(map.pick(x,y,d.command),unproject(v,x,y),e.shiftKey||e.ctrlKey||e.metaKey,d.command,d.mouse)
 }
 canvas.addEventListener('wheel',e=>{
  e.preventDefault()
  if(drag)return
  const {x,y}=local(e)
  leaveWheel();zoomAt(v,Math.exp(-clamp(e.deltaY*(e.deltaMode?18:1),-340,340)*.0017),x,y);dirty()
 },{passive:false})
 root.addEventListener('pointerdown',()=>{reticle.hidden=true},true)
 root.addEventListener('focusin',e=>{if(e.target!==canvas)reticle.hidden=true})
 root.addEventListener('keydown',keydown)
 root.addEventListener('click',e=>{
  const btn=e.target.closest('button')
  if(!e.target.closest('#find-island'))matches.hidden=true
  if(!btn)return
  if(btn.dataset.map)button(btn.dataset.map)
  if(btn.dataset.fleet)select(rows.find(r=>r.key===btn.dataset.fleet),e.ctrlKey||e.shiftKey)
  if(btn.dataset.do==='register:Fleet'&&selected().some(r=>!r.lead))g.fleetIds=selected().flatMap(r=>r.ships.map(s=>s.id))
 })
 root.addEventListener('input',e=>{
  if(!plan||!e.target.dataset.plan)return
  const attr=e.target.dataset.plan
  plan[attr]=+e.target.value
  plan.pursuit=Math.max(plan.pursuit,plan.radius)
  for(const input of detail.querySelectorAll('input[data-plan]')){
   const name=input.dataset.plan
   if(name==='pursuit')input.min=plan.radius
   input.value=plan[name];input.previousElementSibling.value=plan[name]+' m'
  }
  dirty()
 })
 search.oninput=filter;island.oninput=island.onfocus=showPorts
 list.onscroll=()=>drawRows()
 list.addEventListener('wheel',e=>e.stopPropagation(),{passive:true})
 const observer=new ResizeObserver(layout);observer.observe(canvas)
 refreshRows(saved);layout()
 const timer=setInterval(()=>{
  const time=performance.now()
  if(time>reportAt)report.hidden=true
  if(now===g.t&&time-refreshed<1100)return
  if(now===g.t&&!live||detail.querySelector(':active'))return
  now=g.t;refreshed=time
  if(target&&!active(target))resetPoint()
  if(!root.contains(document.activeElement)||document.activeElement?.type!=='range'){
   refreshRows()
   if(v.k>=1.35)map.invalidate()
   update()
  }else dirty()
 },240)
 return {
  battles,
  direct(ids,point,island){
   selectShips(ids)
   center(island||point)
   choosePoint(island?{p:island}:null,point,false,true,true)
  },
  get live(){return live},
  setLive(value){live=value;if(reading==='empty')update()},
  pad(buttons,axis,dt){
   const [buttonId]=buttons
   const inList=document.activeElement===list||list.contains(document.activeElement)
   if(buttonId===10){button('battles');return true}
   if(buttonId===2){drawer(true);focusRow(cursor);return true}
   if(inList){
    if(buttonId===0){select(shown[cursor]);if(!multi)onMap()}
    else if(buttonId===1||buttonId===15)onMap()
    else if(buttonId===3)button('multi')
    else if(buttonId===12||buttonId===13)focusRow(cursor+(buttonId===12?-1:1))
    else if(buttonId===4||buttonId===5)focusRow(cursor+(buttonId===4?-6:6))
    else if((axis(1)||axis(3))&&performance.now()-(lastEvent||0)>145){
     focusRow(cursor+Math.sign(axis(1)||axis(3)));lastEvent=performance.now()
    }
    return true
   }
   if(buttonId===4||buttonId===5){button(buttonId===4?'less':'more');return true}
   if(buttonId===3){button('home');return true}
   if(buttonId===1&&(expanded||plan)){button(plan?'undo':'clear');onMap();return true}
   if(buttonId===14&&(!expanded||document.activeElement===canvas)){drawer(true);focusRow(cursor);return true}
   if(buttonId===0&&(document.activeElement===canvas||!expanded&&!root.contains(document.activeElement))){
    pointAtCenter()
    if(!expanded)onMap()
    else (radial?wheel:detail).querySelector('button:enabled')?.focus({preventScroll:true})
    return true
   }
   if((buttonId>=12&&buttonId<=15||buttonId===0)&&expanded){
    const host=radial?wheel:detail
    const all=[...host.querySelectorAll('button:enabled,input[type=range],summary')].filter(n=>n.offsetWidth)
    const i=all.indexOf(document.activeElement),n=all[i]
    if(!all.length)return true
    if(buttonId===0&&n){n.click();return true}
    if(n?.type==='range'&&buttonId>=14){
     if(buttonId===14)n.stepDown();else n.stepUp()
     n.dispatchEvent(new Event('input',{bubbles:true}))
     return true
    }
    const next=all[i<0?0:(i+all.length+([12,14].includes(buttonId)?-1:1))%all.length]
    next.focus({preventScroll:true});next.scrollIntoView({block:'nearest'})
    return true
   }
   if(!buttons.length&&(axis(0)||axis(1))){
    leaveWheel()
    if(document.activeElement!==canvas)onMap()
    reticle.hidden=false
    v.x+=axis(0)*dt*480/v.k;v.z+=axis(1)*dt*480/v.k;dirty()
   }
   if(!buttons.length&&!detail.hidden&&axis(3))detail.scrollTop+=axis(3)*dt*420
   if(buttonId===12||buttonId===13){drawer(true);focusRow(cursor);return true}
   return !buttons.length
  },
  close(){
   disposed=true;stopPan();cancelAnimationFrame(id);observer.disconnect();clearInterval(timer)
   memory.set(g,{selection:[...chosen],division:division&&[...division],view:{x:v.x,z:v.z,k:v.k},scroll:term?saved:list.scrollTop})
  }
 }
}
