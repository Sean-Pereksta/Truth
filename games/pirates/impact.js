import {Vector3} from '../stonefall/three.module.js'

// Shots, fragments and rolling orders share a report. A weak association keeps
// these links out of the save, and is reset whenever a pellet is recycled.
const reports=new WeakMap(),states=new WeakMap()
export function salvo(side){
 return {side,hull:0,structures:0,kills:0,guns:0,breaches:0,fires:0}
}
export function joinSalvo(shot,report){
 if(report)reports.set(shot,report)
 else reports.delete(shot)
 return shot
}
export function salvoOf(shot){return reports.get(shot)}
export function feedback(g){
 let state=states.get(g)
 if(!state){
  state={labels:[],marks:[],reports:[],soundAt:-Infinity,marker:null}
  states.set(g,state)
 }
 return state
}
const colors={hit:'#fffcf3',hull:'#fffbeb',armor:'#99dfff',kill:'#ff7868',headshot:'#ff6b57',
 critical:'#ffdc67',structure:'#ffbb70',collapse:'#ff9a4b',destroyed:'#ff913d',
 deflect:'#d2dee2',crush:'#dea1ff',friendly:'#e8b1ff'}
const captions={hull:'Hull',headshot:'Headshot',kill:'Eliminated',armor:'Armor',critical:'Critical',
 structure:'Structure',collapse:'Collapse',destroyed:'Destroyed',deflect:'Deflected',crush:'Crushed',friendly:'Friendly fire'}
const priority={destroyed:6,headshot:5,kill:4,crush:4,collapse:4,critical:3,friendly:3,armor:2}
// Call only for a player impact. Amounts are the actual health removed,
// after protection and remaining-health limits, not theoretical damage.
export function impact(g,p,amount,kind='hit',details={}){
 if(!p||!Number.isFinite(amount))return
 g.recordImpact?.(g,amount,kind,details)
 const state=feedback(g),time=g.t||0,report=salvoOf(details.ball)
 if(report){
  report.hull+=details.hull??(kind==='hull'?amount:0)
  report.structures+=details.structure??(['structure','collapse','destroyed'].includes(kind)?amount:0)
  for(const key of ['kills','guns','fires','breaches'])report[key]+=details[key]||0
  const old=state.reports.indexOf(report)
  if(old!==-1)state.reports.splice(old,1)
  report.time=time
  state.reports.unshift(report)
  if(state.reports.length>2)state.reports.pop()
 }
 const rank=priority[kind]||1
 if(!state.marker||time-state.marker.time>.13||rank>=state.marker.rank){
  state.marker={time,kind,rank}
  if(time-state.soundAt>.1||rank>=4&&state.soundRank<4){
   g.hitCue?.(details.kills||kind==='kill'?'kill':rank>=3?'critical':'strike')
   state.soundAt=time;state.soundRank=rank
  }
 }
 if(g.damageNumbers===false)return
 const caption=details.label??captions[kind]??''
 const existing=state.labels.find(v=>v.kind===kind&&v.caption===caption&&time-v.time<.21&&
  (v.x-p.x)**2+(v.y-p.y)**2+(v.z-p.z)**2<(report?30:1.1))
 if(existing){
  existing.amount+=amount;existing.time=time
  return
 }
 state.labels.unshift({x:p.x,y:p.y,z:p.z,time,kind,caption,amount})
 if(state.labels.length>16)state.labels.pop()
}

const format=n=>n>=10?String(Math.round(n)):n>0&&n<.1?'<0.1':String(Math.round(n*10)/10)
export function reportRows(r){
 const rows=[]
 if(r.hull)rows.push(['Hull damage',format(r.hull)])
 if(r.structures)rows.push(['Structure damage',format(r.structures)])
 for(const [key,label] of [['guns','Guns destroyed'],['kills','Casualties'],['breaches','Breaches'],['fires','Fires started']]){
  if(r[key])rows.push([label,r[key]])
 }
 return rows
}
function node(parent,name,tag='div'){
 const child=document.createElement(tag)
 child.className=name
 parent.appendChild(child)
 return child
}
function put(el,text){if(el.textContent!==text)el.textContent=text}
function setup(root){
 const overlay=node(root,'impact-layer')
 const marker=node(overlay,'hit-confirm'),breath=node(overlay,'steady-aim'),salvos=node(overlay,'salvos')
 const cards=Array.from({length:2},()=>node(salvos,'salvo-card'))
 const popups=Array.from({length:12},()=>{
  const el=node(overlay,'impact-label')
  return {el,number:node(el,'amount','span'),caption:node(el,'caption','span')}
 })
 return {overlay,marker,breath,cards,popups,point:new Vector3()}
}
export function drawFeedback(g,camera,hero){
 if(!camera||typeof document==='undefined')return
 const state=feedback(g),time=g.t||0
 if(!state.ui){
  const root=document.getElementById('hud')
  if(!root)return
  state.ui=setup(root)
 }
 const {popups,marker,breath,point,cards}=state.ui
 const glass=hero?.aiming&&hero.musket&&hero.weapon?.scope&&!hero.reload&&!hero.mount&&!hero.climb&&!hero.shoreStep
 breath.hidden=!glass
 if(glass){
  breath.style.setProperty('--reserve',Math.round(100*(hero.breath??1))+'%')
  put(breath,hero.holdingBreath?'Steady':hero.winded?'Recovering':hero.move>.1?'Moving':
   document.getElementById('hud').dataset.input==='keys'?'Shift · Steady':'Focus')
 }
 const pulse=state.marker,elapsed=time-pulse?.time
 marker.hidden=!pulse||elapsed>.34||g.hitMarkers===false||!hero
 if(!marker.hidden){
  marker.style.color=colors[pulse.kind]||colors.hit
  marker.style.opacity=String(Math.min(1,(.34-elapsed)*6))
  marker.classList.toggle('broken',pulse.kind==='destroyed'||pulse.kind==='collapse')
 }
 let used=0
 while(state.labels.length&&time-state.labels.at(-1).time>1.24)state.labels.pop()
 if(state.labels.length&&g.damageNumbers!==false){
  camera.updateMatrixWorld()
  for(const v of state.labels){
   const age=time-v.time
   if(age>=1.24||age<0)continue
   point.set(v.x,v.y,v.z).project(camera)
   if(point.z>1||point.z< -1||Math.abs(point.x)>1||Math.abs(point.y)>1)continue
   const x=Math.max(55,Math.min(innerWidth-55,(point.x+1)*.5*innerWidth))
   let y=Math.max(50,(1-point.y)*.5*innerHeight-15-42*age)
   if(glass&&Math.hypot(x-innerWidth*.5,y-innerHeight*.5)>.36*Math.min(innerWidth,innerHeight))continue
   // Pack simultaneous impacts upward. Keep the crosshair clear.
   for(let i=0;i<used;i++){
    if(Math.abs(x-popups[i].x)<106&&Math.abs(y-popups[i].y)<40){
     y=popups[i].y-40;i=-1
    }
   }
   if(y<38)continue
   const slot=popups[used++],{el,number,caption}=slot
   slot.x=x;slot.y=y
   el.hidden=false
   el.style.color=colors[v.kind]||colors.hit
   el.style.opacity=String(Math.min(1,(1.24-age)*3.1))
   const scale=1+Math.min(.32,v.amount/450)+Math.max(0,.16-age)*1.2
   el.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0) translate(-50%,-100%) scale('+scale+')'
   put(number,v.amount>0?format(v.amount):'')
   put(caption,v.caption)
   if(used===popups.length)break
  }
 }
 for(let i=used;i<popups.length;i++)popups[i].el.hidden=true
 for(let i=0;i<cards.length;i++){
  const el=cards[i],r=state.reports[i]
  el.hidden=!r||time-r.time>3.8||g.battleReports===false
  if(el.hidden)continue
  const rows=reportRows(r)
  if(!rows.length){el.hidden=true;continue}
  el.style.opacity=String(Math.min(1,(3.8-time+r.time)*2))
  const heading=r.side===-1?'Port broadside':r.side===1?'Starboard broadside':'Deck gun'
  const key=heading+rows.join('|')
  if(el.key===key)continue
  el.key=key
  el.replaceChildren()
  node(el,'salvo-title').textContent=heading
  for(const [label,total] of rows){
   const row=node(el,'salvo-row')
   row.textContent=label
   node(row,'salvo-value','b').textContent=total
  }
 }
}
