import {project} from './flotillas.js'
import {padNames} from './controls.js'

// Keep the controller's location independent of browser focus. Card HTML
// can be replaced underneath it while the live clock is running.
export function chartPad(ui){
 const {canvas,root,reticle,hint,v,box,button,drawer,detail,wheel,header,list,state}=ui
 let mode='',names=padNames(),field=null,anchor=null,repeat=0,lastDir=0,xTime=null
 const center=()=>({x:v.width/2,y:v.height/2})
 const clearBox=()=>{box.hidden=true;anchor=null}
 function focus(n){
  field?.classList.remove('pad-focus')
  field=n
  if(!n)return
  if(n!==canvas)n.classList.add('pad-focus')
  if(ui.canFocus!==false)n.focus({preventScroll:true})
  if(n!==canvas)n.scrollIntoView?.({block:'nearest',inline:'nearest'})
 }
 function labels(){
  const [a,b,x,y,lb,rb]=names
  const message=mode==='header'?a+' Open · '+b+' Map':
   mode==='roster'?a+' Select · ← Multi '+(state().multi?'on':'off')+' · '+x+' Search · → Orders · '+b+' Map':
   mode==='signals'?a+' Signal · '+x+' Find island · '+b+' Map':
   mode==='actions'?(state().call?a+' Choose · ↑↓ Move · '+x+' Review order · '+b+' Back':a+' Choose · '+x+' Send · '+b+' Back'):
   anchor?'Hold '+a+' and pan to select · Release to finish · '+b+' Cancel':
   a+' + stick Box · Hold '+x+' Orders · '+names[6]+' Multi '+(state().multi?'on':'off')+' · '+names[7]+' Fast travel · ← Fleets · '+lb+'/'+rb+' Zoom · '+y+' Menus'
  if(hint.textContent!==message)hint.textContent=message
 }
 function fields(){
  const host=mode==='header'?header:mode==='signals'?root:state().radial?wheel:detail
  const query=mode==='signals'?'.chart-signals button:enabled,.chart-foot button:enabled,.chart-tools button:enabled,.general-attack':
   'button:enabled,input[type=range],summary'
  return [...host?.querySelectorAll(query)||[]].filter(n=>n.offsetWidth)
 }
 function restore(all){
  if(all.includes(field))return true
  const key=['map','do','plan'].find(k=>field?.dataset[k])
  if(!key)return false
  const replacement=all.find(n=>n.dataset[key]===field.dataset[key])
  if(!replacement)return false
  focus(replacement)
  return true
 }
 function refresh(){
  if(mode==='actions'&&!field?.isConnected)restore(fields())
 }
 function enter(next,preferred){
  if(state().disposed)return
  clearBox()
  mode=next
  drawer(next==='roster'||next==='signals')
  if(next==='map')focus(canvas)
  else if(next==='roster'){focus(list);ui.focusRow(0)}
  else{
   const all=fields()
   if(next==='actions'&&!preferred&&state().plan?.fast)preferred='confirm:fast'
   const pick=all.find(n=>preferred&&n.dataset.map===preferred)||
    all.find(n=>next==='header'&&n.dataset.do==='show:Chart')||
    all.find(n=>next==='actions'&&n.dataset.map?.startsWith('confirm'))||
    all.find(n=>next==='actions'&&n.dataset.map?.startsWith('strategy:')&&n.getAttribute?.('aria-pressed')==='true')||
    all.find(n=>!['clear','undo','cancelCall'].includes(n.dataset.map))||all[0]
   if(!pick)return enter('map')
   focus(pick)
  }
  reticle.hidden=next!=='map'
  labels()
 }
 function activate(layout){
  names=layout||padNames()
  ui.hotkeys?.(names)
  root.classList.add('using-pad');hint.hidden=false
  enter('map')
 }
 function pointer(){
  if(!mode)return
  ui.hotkeys?.()
  mode='';xTime=null;clearBox();focus(null);lastDir=repeat=0
  root.classList.remove('using-pad');hint.hidden=true;reticle.hidden=true
 }
 function point(send){
  ui.point(send)
  const {disposed,plan,reading,port,target,expanded,radial}=state()
  if(disposed)return
  if(plan||reading)return enter('actions',reading?'report:'+reading:undefined)
  if(send&&expanded&&(port||target)){
   const choices=[...detail.querySelectorAll('button:enabled')].map(n=>n.dataset.map)
   const first=(target?['order:Attack','lock']:['order:Defend','travel:normal','defendAll']).find(k=>choices.includes(k))
   return enter('actions',first)
  }
  if(radial)return enter('actions','orders')
  if(target)return enter('actions','muster:Capture')
  if(port)return enter('actions',detail.querySelector('[data-map="muster:Siege"]')?'muster:Siege':'muster:Defend')
  enter('map')
 }
 function direction(axis,dt){
  const x=axis(0),z=axis(1)
  if(Math.max(Math.abs(x),Math.abs(z))<.56){lastDir=repeat=0;return}
  const dir=Math.abs(x)>Math.abs(z)?x>0?15:14:z>0?13:12
  repeat-=dt
  if(dir===lastDir&&repeat>0)return
  repeat=dir===lastDir?.14:.32
  lastDir=dir
  return dir
 }
 function moveFocus(id){
  const all=fields()
  if(!all.length)return enter('map')
  const i=restore(all)?all.indexOf(field):-1
  if(i>=0&&field.type==='range'&&id>=14){
   if(id===14)field.stepDown();else field.stepUp()
   field.dispatchEvent(new Event('input',{bubbles:true}))
   return
  }
  const delta=id===12||id===14||id===4||id===6?-1:1
  focus(all[i<0?0:(i+delta+all.length)%all.length])
 }
 function press(id){
  if(mode==='actions'&&id===2&&state().radial)return point(true)
  const all=fields()
  if(!restore(all))return enter(mode)
  const {map,do:action}=field.dataset
  // X never activates an unrelated menu command or slider.
  if(id===2&&!/^(confirm|order:|travel:|defendAll|huntGold|lootNearby|follow$|lock$)/.test(map||'')&&
     !/^cmd:(intercept|relief):/.test(action||''))return
  field.click()
  const {disposed,expanded,plan,reading}=state()
  if(disposed)return
  if(mode==='header')return enter('map')
  if(map==='drawer')return enter('roster')
  if(!expanded||map==='all'||map==='follow'||map==='confirm'||map?.startsWith('confirm:'))return enter('map')
  if(plan||reading||mode==='actions'){
   const keep=map==='commitCall'||map?.startsWith('pick:')||map?.startsWith('strategy:')||map==='pace'||map==='after'||map==='beach'||map?.startsWith('report:')
   enter('actions',keep?map:undefined)
  }else enter('map')
 }
 function mapInput(id,axis,dt,held){
  if(id===14)return enter('roster')
  if(id===13)return enter('signals')
  if(id===12){button('general');return enter('map')}
  if(id===15)return enter(state().expanded?'actions':'roster')
  if(id===4||id===5){clearBox();button(id===4?'less':'more');labels();return}
  if(id===11){button('home');return enter('map')}
  if(id===6){button('multi');return enter('map')}
  if(id===7){ui.fast();return enter(state().plan?'actions':'map')}
  if(id===2){clearBox();return point(true)}
  if(id===0){
   if(!held)return point(false)
   anchor={x:v.x,z:v.z}
  }
  const dx=axis(0)*480+axis(2)*130,dz=axis(1)*480+axis(3)*130
  if((dx||dz)&&(!anchor||held)){
   ui.clearPoint()
   v.x+=dx*dt/v.k;v.z+=dz*dt/v.k;ui.dirty()
  }
  if(!anchor)return
  const from=project(v,anchor),to=center()
  const moved=Math.hypot(from.x-to.x,from.y-to.y)>=6
  if(held){
   if(moved)ui.showBox(from,to)
   else box.hidden=true
   labels();return
  }
  clearBox()
  if(!moved)return point(false)
  ui.selectBox(from,to)
  enter('map')
 }
 function input(buttons,axis,dt,held=false,layout,signalHeld=false){
  if(state().drag)return true
  let id=buttons[0]
  if(!mode){
   if(!buttons.length&&!axis(0)&&!axis(1)&&!axis(2)&&!axis(3))return true
   activate(layout)
  }
  const {options,call,plan,reading,radial,port,target,mark}=state()
  const overlay=!!(call||plan||reading||radial||port||target||mark)
  if(options){
   if(id===1)button('dismiss')
   else if(id!=null)ui.spoke(id)
   if(!state().options&&!state().disposed)enter(state().expanded?'actions':'map')
   return true
  }
  if(id===9||id===8){
   clearBox();xTime=null
   if(!overlay&&mode==='map')return false
   id=1
  }
  // A card can be opened by mouse, touch or a Council shortcut while
  // the pad is idle. Never let a returning stick move the chart behind it.
  if(mode==='map'&&(call||reading||radial||overlay&&id!==2))enter('actions')
  if((id===10||id===11)&&(overlay||mode!=='map'||anchor))return true
  if(overlay&&mode==='map'&&id===12){enter('actions');return true}
  if(call&&id===2){enter('actions','commitCall');return true}
  if(id===2&&signalHeld&&!anchor&&(mode==='map'||mode==='actions')&&!(call||plan||reading))xTime=0
  if(xTime!==null){
   if(id===1){xTime=null;return true}
   if(signalHeld){
    xTime+=dt
    if(xTime>=.29){xTime=null;clearBox();ui.openDial(names);reticle.hidden=true}
    return true
   }
   xTime=null;id=2
  }
  if(id===3){if(!overlay&&!anchor)enter(mode==='header'?'map':'header');return true}
  if(id===10){
   button('battles')
   enter(state().reading?'actions':'map',state().reading?'report:'+state().reading:undefined)
   return true
  }
  if(id===1){
   if(anchor){clearBox();labels();return true}
   if(mode==='actions'||mode==='map'&&state().expanded){
    if(state().call){button('cancelCall');enter('actions')}
    else if(state().plan){button('undo');enter('actions')}
    else{button('clear');enter('map')}
   }else if(mode==='map')return false
   else enter('map')
   return true
  }
  if(id===2&&(mode==='roster'||mode==='signals')){
   const ships=mode==='roster'
   ui.search?.(ships,names,done=>enter(ships?'roster':done&&state().expanded?'actions':'signals'))
   return true
  }
  if(mode==='map'){mapInput(id,axis,dt,held);return true}
  // Only the destination itself owns this trigger. Orders, reports and
  // confirmations keep their navigation, even above the same ship or port.
  if(mode==='actions'&&id===7&&ui.destinationTravel?.()){
   button('travel:fast')
   if(!state().disposed)enter('actions')
   return true
  }
  if(id==null)id=direction(axis,dt)
  if(mode==='roster'){
   if(id===0){ui.pickRow();enter(state().multi?'roster':'map')}
   else if(id===14){button('multi');drawer(true);ui.focusRow(0);labels()}
   else if(id===15){if(!state().expanded)ui.pickRow();enter(state().expanded?'actions':'map')}
   else if(id===12||id===13||id===4||id===5)ui.focusRow(id===12?-1:id===13?1:id===4?-6:6)
   return true
  }
  if(id===0||id===2)press(id)
  else if(id>=12&&id<=15||id>=4&&id<=7)moveFocus(id)
  else if(mode==='actions'&&axis(3))detail.scrollTop+=axis(3)*dt*420
  return true
 }
 return {activate,input,pointer,refresh}
}
