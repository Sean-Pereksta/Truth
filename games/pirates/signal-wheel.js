import {badge} from './ship-plate.js'
import {readPad} from './pads.js'

const signs={free:'musket',hold:'scroll',focus:'spyglass',officers:'skull',defend:'fort',
 follow:'captain',board:'swords',stay:'anchor',guns:'gun',cover:'coat',boats:'boat'}
const labels={focus:'Focus fire',officers:'Officers',guns:'Man guns',follow:'Follow me',stay:'Hold here'}
let dismiss
export const wheelOpen=()=>!!dismiss
export function signalDirection(x,y,count,neutral=.36){
 if(x*x+y*y<neutral*neutral)return -1
 return (Math.round(Math.atan2(x,-y)*count/(2*Math.PI))+count)%count
}

// A tap opens the menu. When holding a key, pad button or touch target,
// only a deliberate move out of the centre arms an order on release.
export function signals(orders,active,apply,trigger={}){
 if(dismiss)return dismiss()
 const wheel=document.createElement('div')
 wheel.className='crew-signals'
 wheel.setAttribute('role','dialog')
 wheel.setAttribute('aria-modal','true')
 wheel.setAttribute('aria-label','Crew commands')
 const dial=document.createElement('div')
 dial.className='signal-dial'
 const center=document.createElement('button')
 center.type='button'
 center.className='signal-hub'
 center.setAttribute('aria-label','Close crew commands')
 center.innerHTML='<small>Crew orders</small><strong></strong><span></span><b></b>'
 const [title,hint,help]=center.querySelectorAll('strong,span,b')
 const count=orders.length
 let selected=-1,frame,ready=false,neutral=false,armed=false
 let holding=trigger.code||trigger.id!=null||trigger.pad!=null
 const origin=performance.now()
 const current=Math.max(0,orders.findIndex(([key])=>key===active))
 function choose(i){
  selected=(i+count)%count
  buttons.forEach((b,n)=>b.classList.toggle('selected',n===selected))
  title.textContent=orders[selected][1]
  hint.textContent=orders[selected][2]
  help.textContent=armed&&holding?'Release to give order':selected===current?'Current order':'Select to confirm'
 }
 function accept(i){
  if(!dismiss||i<0)return
  dismiss()
  apply(orders[i])
 }
 function point(i){
  if(i<0){
   if(armed){armed=false;choose(current)}
   return
  }
  if(!armed||selected!==i){armed=true;choose(i)}
 }
 function finish(){
  if(armed)return accept(selected)
  if(trigger.id!=null||trigger.chord||performance.now()-origin>240)return dismiss()
  holding=false
  choose(selected)
 }
 const buttons=orders.map(([key,name,description],i)=>{
  const a=i*Math.PI*2/count,b=document.createElement('button')
  const keycap=i===10?'R':String((i+1)%10)
  b.type='button'
  b.dataset.signal=key
  b.setAttribute('aria-label',name+' · '+keycap)
  b.setAttribute('aria-pressed',String(key===active))
  b.title=description
  b.innerHTML='<kbd>'+keycap+'</kbd>'+badge(signs[key])+'<span>'+(labels[key]||name)+'</span>'
  b.style.left=50+40.2*Math.sin(a)+'%'
  b.style.top=50-40.2*Math.cos(a)+'%'
  b.onclick=()=>accept(i)
  b.onfocus=()=>choose(i)
  b.onpointerenter=()=>{if(!holding)choose(i)}
  dial.append(b)
  return b
 })
 const onKey=e=>{
  e.preventDefault();e.stopImmediatePropagation()
  if(e.repeat)return
  if(e.key==='Escape'||(trigger.matches?.(e)??e.code==='KeyC'))dismiss()
  else if(e.code==='KeyR')accept(10)
  else if(/^Digit[0-9]$/.test(e.code))accept((Number(e.code.slice(-1))+9)%10)
  else if(['ArrowRight','ArrowDown','Tab','ArrowLeft','ArrowUp'].includes(e.key)){
   const step=e.shiftKey||['ArrowLeft','ArrowUp'].includes(e.key)?-1:1
   point((selected+count+step)%count);buttons[selected].focus({preventScroll:true})
  }else if(e.key==='Enter'||e.key===' ')accept(selected)
 }
 function onKeyUp(e){
  if(holding&&trigger.code&&e.code===trigger.code){
   e.preventDefault();e.stopImmediatePropagation()
   finish()
  }
 }
 function steer(e){
  if(!holding||trigger.id!=null&&trigger.id!==e.pointerId||trigger.pad!=null)return
  if(trigger.id!=null&&Math.hypot(e.clientX-trigger.x,e.clientY-trigger.y)<14)return point(-1)
  const r=dial.getBoundingClientRect()
  const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2
  point(signalDirection(x,y,count,r.width*.239))
 }
 function release(e){
  if(trigger.id!==e.pointerId||!holding)return
  if(e.type==='pointercancel')return dismiss()
  steer(e)
  // A touch click synthesized after removing this modal must not reach
  // the deck or re-open Orders. A new physical press ends suppression.
  const stop=event=>{
   if(event.detail&&Math.hypot(event.clientX-e.clientX,event.clientY-e.clientY)<20){
    event.preventDefault();event.stopImmediatePropagation()
   }
   end()
  }
  const end=()=>{
   window.removeEventListener('click',stop,true)
   window.removeEventListener('pointerdown',end,true)
  }
  window.addEventListener('click',stop,true)
  window.addEventListener('pointerdown',end,true)
  setTimeout(end,480)
  finish()
 }
 function gamepad(){
  const pad=readPad()
  if(!pad&&trigger.pad!=null&&holding)return dismiss()
  if(pad){
   const [x,y]=pad.axes,mag=Math.hypot(x,y)
   if(mag<.38)neutral=true
   if(neutral&&mag>.61)point(signalDirection(x,y,count))
   else if(holding&&trigger.pad!=null&&pad.buttons[trigger.pad]?.pressed&&mag<.38)point(-1)
   const ok=pad.buttons[0]?.pressed,back=pad.buttons[1]?.pressed
   if(ready&&back)return dismiss()
   if(ready&&ok)return accept(selected)
   if(!ok&&!back)ready=true
   if(holding&&trigger.pad!=null&&!pad.buttons[trigger.pad]?.pressed){
    finish()
    if(!dismiss)return
   }
  }
  frame=requestAnimationFrame(gamepad)
 }
 const listeners={keydown:onKey,keyup:onKeyUp,pointermove:steer,pointerup:release,pointercancel:release,blur:()=>dismiss?.()}
 dismiss=()=>{
  for(const [type,fn] of Object.entries(listeners))window.removeEventListener(type,fn,true)
  cancelAnimationFrame(frame)
  wheel.remove()
  dismiss=null
 }
 center.onclick=()=>dismiss?.()
 wheel.onclick=e=>{if(e.target===wheel||e.target===dial)dismiss?.()}
 dial.append(center);wheel.append(dial)
 document.exitPointerLock?.()
 document.body.append(wheel)
 for(const [type,fn] of Object.entries(listeners))window.addEventListener(type,fn,true)
 choose(current)
 gamepad()
}
