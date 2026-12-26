import {batteryArc,layAngle,supports} from './batteries.js'
import {gunManned,gunsOnSide} from './stations.js'
import {active,clamp,flagship,rate,ammo} from './voyage.js'
import {broadPath,broadside,gunRange,adjustRange,rangeElevation,fire,flightTime,sideMode,manualBattery} from './battle.js'
import {badge} from './ship-plate.js'
import {keyLabel} from './preferences.js'

// Aiming belongs to a camera, including in split screen. Only the chosen
// gun elevations and a rolling salvo travel with the ship in the save.
export const batteryKey=(side,row)=>side+'/'+(row||0)
const degree=angle=>Math.round(angle*10)/10
export function waterline(s,v,load){
 const range=gunRange(s,load)-Math.abs(v.portX)-.8
 // Solve the low trajectory for the current range mark, including heel
 // and the true trunnion height. Crossing seas can still lift the target.
 let [lo,hi]=batteryArc(s,v)
 for(let i=0;i<13;i++){
  const mid=(lo+hi)*.5,b=broadPath(s,v,load,range,0,0,mid)
  const t=range/Math.max(1,v.side*(b.vx*Math.cos(s.a)-b.vz*Math.sin(s.a)))
  if(b.y+t*(b.vy-.5*b.gravity*t)>0)hi=mid
  else lo=mid
 }
 return degree((lo+hi)*.5)
}
export function batteryInfo(g,s,yaw){
 const sin=Math.sin(yaw),side=sin>0?-1:1,row=g.decks||0,key=batteryKey(side,row)
 let manned=0,total=0,ready=0,wait=Infinity,gun,rank=Infinity
 const compatible=[],legacy=s.batteries?0:s[side<0?'lastPort':'lastStarboard']+rate(s)
 for(const v of gunsOnSide(s,side)){
  if(row&&v.level!==row||!gunManned(s,v))continue
  manned++
  if(!supports(s,v,g.ammo))continue
  compatible.push(v);total++
  const state=s.batteries?.[v.id]
  const delay=state?.queued?Infinity:Math.max(0,Math.max(state?.ready??legacy,s.disruptedUntil||0)-g.t)
  if(!delay)ready++
  wait=Math.min(wait,delay)
  // Match fire(..., 'single') even when center guns are loading.
  const value=(delay?1000:0)+Math.abs(v.z)+v.level*.00001
  if(value<rank){rank=value;gun=v}
 }
 const [low,high]=gun?batteryArc(s,gun):[0,0]
 const saved=s.elevations?.[key]
 const sight=Number.isFinite(s.gunRange)&&!Number.isFinite(saved)?gunRange(s,g.ammo):null
 const angle=!gun?0:sight!=null?degree(rangeElevation(s,gun,g.ammo,sight)):
  layAngle(s,gun,Number.isFinite(saved)?saved:waterline(s,gun,g.ammo))
 const out=Math.abs(sin)<.5,held=sideMode(s,side)==='hold'
 const reason=out?'Out of arc':held?'Holding fire':!total?manned?'Wrong shot':'Ports blocked':
  !ready?Number.isFinite(wait)?'Loading':'Rolling fire':'Ready'
 const tilts=new Map()
 if(!out&&!held)for(const v of compatible)tilts.set(v.id,
  sight!=null?rangeElevation(s,v,g.ammo,sight):layAngle(s,v,angle))
 return {ship:s.id,side,row,key,gun,ready,total,wait,load:g.ammo,low,high,angle,sight,out,held,reason,tilts}
}
export function setAngle(s,a,angle){
 if(!a?.gun||!Number.isFinite(angle))return
 s.elevations??={}
 s.elevations[a.key]=degree(clamp(angle,a.low,a.high))
}
export function plotBattery(g,s,a){
 if(!a?.gun||a.ship!==s.id||a.out||a.held)return
 const ball=broadPath(s,a.gun,a.load,a.sight,0,0,a.sight==null?a.angle:null)
 const end=flightTime(g,ball)
 a.range=Math.round(end*Math.hypot(ball.vx,ball.vz))
 a.limit=end>=ball.life
 return {ball,end}
}

export function batteryAim(g,c,fx,note,quarry,el){
 const $=name=>el.querySelector('[data-lay="'+name+'"]')
 el.innerHTML='<div class="shot-trim"><button data-lay="more" aria-label="Raise elevation">+</button>'+
  '<input data-lay="slider" type="range" step=".1" orient="vertical" aria-label="Battery elevation">'+
  '<button data-lay="less" aria-label="Lower elevation">−</button></div>'+
  '<div class="shot-readout"><button data-lay="side" title="Sight the other battery">'+badge('gun')+'<span></span></button>'+
  '<strong data-lay="angle"></strong><strong data-lay="range"></strong>'+
  '<span data-lay="load"></span><span data-lay="count"></span><span data-lay="state"></span></div>'+
  '<div class="shot-actions"><button data-lay="reset">Waterline</button><button data-lay="shot">Fire</button>'+
  '<button data-lay="volley">Volley</button><button data-lay="close" title="Leave sights" aria-label="Leave sights">×</button></div>'+
  '<div class="shot-hint"></div>'
 const slider=$('slider'),hint=el.querySelector('.shot-hint')
 const cache=Object.fromEntries(['angle','range','load','count','state','shot','volley','reset','side'].map(n=>[n,$(n)]))
 cache.side=cache.side.querySelector('span')
 let dragging=null,source='',pressed=0,repeat=0,lastText='',stickDir=0,stickDelay=0
 function close(){
  el.hidden=true;source='';dragging=null;pressed=0;repeat=0;stickDir=0;stickDelay=0
  el.parentNode.classList.remove('training')
  manualBattery.delete(g)
  delete c.battery
 }
 function update(){
  const s=flagship(g)
  if(!active(s)||s.kind===20||g.link||g.dock!=null||c.title||s.id!==c.battery?.ship)return close()
  const a=batteryInfo(g,s,c.yaw)
  if(a.sight==null&&!a.out&&!a.held&&a.gun){
   // Keep a chosen angle fixed while the sea is rolling underneath it.
   if(!Number.isFinite(s.elevations?.[a.key]))setAngle(s,a,a.angle)
  }
  const prev=c.battery
  if(prev?.gun===a.gun&&prev?.angle===a.angle&&prev?.sight===a.sight&&prev?.load===a.load&&!a.out&&!a.held){
   a.range=prev.range;a.limit=prev.limit
  }
  c.battery=a
  manualBattery.set(g,a.out?0:a.side)
  return a
 }
 function render(names){
  const a=c.battery
  if(!a)return
  const s=flagship(g),side=a.side<0?'Port':'Starboard',can=a.reason==='Ready'
  const status=(can?'✓ ':a.out?'↻ ':a.total&&!a.held?'◷ ':'⊘ ')+a.reason+
   (!can&&!a.out&&!a.held&&a.wait>0&&Number.isFinite(a.wait)?' '+a.wait.toFixed(1)+'s':'')
  const keys=names?[names[7],names[0],names[15]]:source==='touch'?['','','']:[keyLabel(g,'attack'),keyLabel(g,' '),keyLabel(g,'\\')]
  const fields={side:side+(a.row?' · '+a.row:''),angle:a.gun?(a.angle>0?'+':'')+a.angle.toFixed(1)+'°':'—',
   range:a.sight!=null?a.sight+' m':a.range==null?'— m':(a.limit?'>':'')+a.range+' m',load:ammo[a.load],
   count:a.ready+'/'+a.total+' guns',state:status,shot:(keys[0]?keys[0]+' · ':'')+'Fire',
   volley:(keys[1]?keys[1]+' · ':'')+(s.rolling?'Rolling volley':'Full volley'),reset:(keys[2]?keys[2]+' · ':'')+'Waterline'}
  const text=Object.values(fields).join('/')
  if(text!==lastText){
   lastText=text
   for(const [name,value] of Object.entries(fields))if(cache[name].textContent!==value)cache[name].textContent=value
   el.classList.toggle('clear-shot',can)
   cache.shot.disabled=cache.volley.disabled=!can
   slider.min=a.low;slider.max=a.high;slider.disabled=!a.gun
   if(+slider.value!==a.angle)slider.value=a.angle
  }
  const tip=names?'Look stick ↑ ↓  Ship range ±25 m   ·   D-pad  Elevation   ·   Bumpers  Side   ·   '+names[3]+'  Pattern':
   source==='touch'?'Drag to look  ·  Tap the gun to change sides':
   'Wheel or '+keyLabel(g,'[')+' '+keyLabel(g,']')+'  Elevation     ·     '+keyLabel(g,'shift')+'  Fine     ·     '+keyLabel(g,'q')+' / '+keyLabel(g,'e')+'  Select side'
  if(hint.textContent!==tip)hint.textContent=tip
 }
 function select(side){
  c.yaw=-side*Math.PI/2
  c.pitch=clamp(c.pitch,.195,.54)
  c.followRails=false
  update()
 }
 function begin(mode,side){
  const s=flagship(g)
  if(!active(s)||s.kind===20||g.link||g.dock!=null||c.title)return false
  c.manualSight=true
  c.battery={ship:s.id}
  el.hidden=false;el.parentNode.classList.add('training')
  source=mode
  if(side)select(side)
  else if(Math.abs(Math.sin(c.yaw))>=.5)select(Math.sin(c.yaw)>0?-1:1)
  else update()
  return true
 }
 function adjust(step,absolute=false){
  const a=update()
  if(!a?.gun)return
  const s=flagship(g)
  setAngle(s,a,step==null?waterline(s,a.gun,g.ammo):absolute?step:a.angle+step)
  update()
 }
 function shoot(all){
  const a=update()
  if(!a)return
  if(a.reason!=='Ready')return note(a.reason)
  const s=flagship(g),b=quarry(),line=b&&broadside(s,b)
  const target=line?.aligned&&line.side===a.side?b:null
  const msg=fire(g,s,a.side,target,fx,all?s.rolling?'rolling':'full':'single',a.sight,a.sight==null?a.angle:null)
  if(msg)note(msg)
  else c.shake=all?.18:.048
  update()
 }
 function key(k,fine=false){
  if(!c.battery)return false
  if(k==='q'||k==='e')select(k==='q'?-1:1)
  else if(k==='['||k===']')adjust((k===']'?1:-1)*(fine?.1:.5))
  else if(k==='\\')adjust(null)
  else if(k==='attack'||k===' ')shoot(k===' ')
  else if(k==='escape')close()
  else return false
  return true
 }
 function stick(y,dt){
  if(!c.battery)return
  // A flick moves one mark. Release nearer the centre than the activation
  // threshold so a drifting stick cannot repeatedly cross the same mark.
  if(Math.abs(y)<.32){stickDir=0;return}
  const dir=y<0?1:-1
  if(dir!==stickDir){
   if(Math.abs(y)<.58)return
   stickDir=dir;stickDelay=.43
  }else{
   stickDelay-=dt
   if(stickDelay>0)return
   stickDelay=.2
  }
  const s=flagship(g)
  if(s.id!==c.battery.ship)return
  adjustRange(s,g.ammo,dir)
  update()
 }
 function tick(dt,held,fine){
  if(!c.battery)return
  const dir=Number(held(']'))-Number(held('['))
  if(dir!==pressed){pressed=dir;repeat=.34}
  if(dir){
   repeat-=dt
   if(repeat<=0){repeat+=.075;adjust(dir*(fine?.1:.5))}
  }
  update()
 }
 function startDrag(e,k){
  if(e.pointerType==='mouse')return
  dragging={id:e.pointerId,y:e.clientY,side:k==='q'?-1:1}
 }
 function drag(e){
  if(!dragging||e.pointerId!==dragging.id)return false
  const dy=dragging.y-e.clientY
  if(dragging.angle==null){
   if(Math.abs(dy)<7||!begin('touch',dragging.side))return false
   dragging.angle=c.battery.angle
  }
  adjust(dragging.angle+dy*.082,true)
  return true
 }
 function drop(e){
  if(dragging?.id===e.pointerId)dragging=null
 }
 function activate(button){
  const id=button?.dataset.lay
  if(!c.battery||!id||button.disabled)return
  if(id==='close')return close()
  if(id==='shot'||id==='volley')shoot(id==='volley')
  if(id==='more'||id==='less')adjust(id==='more'?.5:-.5)
  if(id==='reset')adjust(null)
  if(id==='side')select(-c.battery.side)
  button.blur()
 }
 // A swipe on the side control can cancel the browser's synthetic touch
 // click. Commit on an in-bounds release and consume its compatibility click.
 const taps=new Map()
 el.addEventListener('pointerdown',e=>{
  const b=e.target.closest('button')
  if(b&&e.pointerType==='touch'&&!b.disabled)taps.set(e.pointerId,b)
 })
 el.addEventListener('pointercancel',e=>taps.delete(e.pointerId))
 el.addEventListener('pointerup',e=>{
  const b=taps.get(e.pointerId)
  if(!b)return
  taps.delete(e.pointerId)
  const box=b.getBoundingClientRect()
  if(e.clientX>=box.left&&e.clientX<box.right&&e.clientY>=box.top&&e.clientY<box.bottom)activate(b)
 })
 el.addEventListener('click',e=>{
  if(e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents)return
  activate(e.target.closest('button'))
 })
 slider.addEventListener('input',()=>{if(c.battery)adjust(+slider.value,true)})
 return {begin,adjust,stick,render,close,tick,key,startDrag,drag,drop,
  release(){if(source==='hold')close()}}
}
