import {badge} from './ship-plate.js'
import {readPad} from './pads.js'
import * as T from '../stonefall/three.module.js'
import {makePirate,pose} from './crew.js'
import {wearGear,weaponModel} from './gear.js'
import {catalog,rarities,tints,slots,slotChoices,initArmory,itemAt,gearStats,shop,merchant,refreshTime,resale,buy,sell,equip,unequip} from './armory.js'

let close=null
export const lockerOpen=()=>!!close
export function closeLocker(){close?.()}
const categories=['All','Melee','Pistols','Muskets','Armor','Clothing','Rare items','Scoped guns','Clip-fed','Incendiary','Scattershot','Favorites']
const coin=n=>n.toLocaleString('en-US')+' g'
const percent=n=>Math.round(n*100)+'%'
const options=(values,index)=>values.map((s,i)=>'<option value="'+i+'" '+(index===i?'selected':'')+'>'+s+'</option>').join('')
const button=(label,action,disabled=false,style='')=>'<button data-lock="'+action+'" class="'+style+'" '+(disabled?'disabled':'')+'>'+label+'</button>'
const tone=w=>'style="--tone:'+tints[w.rarity]+'"'
const label=w=>w.type==='melee'?'Melee':w.type==='pistol'?'Pistol':w.type==='musket'?w.clip?'Clip rifle':'Long gun':slots[w.slot]
const power=w=>w.damage*w.pellets
const icon=w=>{
 if(w.type==='melee')return badge('blade')
 if(w.type==='musket')return badge('musket')
 if(w.type==='pistol')return badge('pistol')
 if(w.style==='head')return badge('captain')
 if(w.style==='coat')return badge('coat')
 const path=w.scope?'M2 11H22M2 14H20L22 19H18L15 14M7 6H18V9H7ZM5 5V10M20 5V10':w.type==='melee'?'M4 20L19 5L22 3L21 8L10 18M5 12L13 20M3 19L6 22':
 w.capacity?'M2 7H22M2 10H21M16 10L19 18H22L20 10M11 10V14H16M18 7L16 4':
 w.style==='coat'?'M3 5L9 3Q12 10 15 3L21 5L19 10L17 9V21H7V9L5 10Z':
 w.style==='boots'?'M6 3H17L15 14L21 18V21H6V3M6 6H16':
 w.style==='head'?'M3 15Q12 8 21 15L18 18H6ZM6 13L9 6H15L18 13':
 'M7 3L11 10M17 3L13 10M7 15L12 10L17 15L12 21Z'
 return '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>'
}

// One offscreen WebGL context draws both still life and portrait on demand.
// Neither canvas has a render loop or keeps a reference to the live captain.
function atelier(g,portrait,display){
 let renderer
 try{renderer=new T.WebGLRenderer({alpha:true,antialias:true})}
 catch{return {draw(){},dispose(){}}}
 renderer.setPixelRatio(1)
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,30)
 const sky=new T.HemisphereLight(0xfff6e5,0xcbdef9,1.74)
 const key=new T.DirectionalLight(0xffedcf,2.65),edge=new T.DirectionalLight(0xabdeff,2.45)
 key.position.set(3,4,-4);edge.position.set(-2,1,2)
 scene.add(sky,key,edge)
 const actor=makePirate(0xb04537,true,0)
 pose(actor,0)
 const bones=actor.children[0].skeleton.bones
 bones[13].scale.setScalar(.00001)
 bones[3].rotation.z=-.32;bones[6].rotation.z=.32
 let selected,model,spin=-.31,turn=0
 function paint(canvas,object,shot){
  const ratio=Math.min(2,window.devicePixelRatio||1)
  const width=Math.round(canvas.clientWidth*ratio),height=Math.round(canvas.clientHeight*ratio)
  if(!width||!height||!object)return
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
  const aspect=width/height
  const size=shot?1.17:Math.max(1.26,.64/aspect)
  camera.top=size;camera.bottom=-size;camera.left=-size*aspect;camera.right=size*aspect
  camera.position.set(0,shot?0:1.12,-6);camera.lookAt(0,camera.position.y,0)
  camera.updateProjectionMatrix()
  if(!shot){
   wearGear(g,actor,true)
   actor.rotation.y=spin
  }else{
   const w=selected
   const blade=w.type==='melee'
   const gun=!!w.capacity
   model.rotation.set(gun?turn:0,(gun||blade?Math.PI/2:0)+(gun?0:turn),blade?-1.31:gun?-.22:0,'ZXY')
   model.position.set(0,0,0);model.scale.setScalar(1)
   const bounds=new T.Box3().setFromObject(model,true),extent=bounds.getSize(new T.Vector3())
   const zoom=Math.min(1.97*aspect/extent.x,1.85/extent.y)
   model.scale.setScalar(zoom);model.position.copy(bounds.getCenter(new T.Vector3())).multiplyScalar(-zoom)
  }
  renderer.setSize(width,height,false)
  scene.add(object);renderer.render(scene,camera);scene.remove(object)
  const ctx=canvas.getContext('2d')
  ctx.clearRect(0,0,width,height);ctx.drawImage(renderer.domElement,0,0)
 }
 function draw(w=selected){
  if(selected!==w||!w){
   selected=w;turn=0;model=w?weaponModel(w):null
   if(w?.style==='dual'){
    const second=weaponModel(w)
    second.position.z=.22
    model.add(second)
   }
   if(!w)display.width=display.width
  }
  paint(portrait,actor,false);paint(display,model,true)
 }
 function drag(canvas,shot){
  let last
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);last=e.clientX}
  canvas.onpointermove=e=>{
   if(!canvas.hasPointerCapture(e.pointerId))return
   const amount=.017*(e.clientX-last)
   last=e.clientX
   if(shot)turn+=amount
   else spin+=amount
   paint(canvas,shot?model:actor,shot)
  }
 }
 drag(portrait,false);drag(display,true)
 const observer=new ResizeObserver(()=>draw())
 observer.observe(portrait);observer.observe(display)
 return {draw,dispose(){observer.disconnect();actor.children[0].skeleton.dispose();renderer.dispose();renderer.forceContextLoss()}}
}
function comparisons(w,against){
 const number=n=>String(Math.round(n*100)/100)
 const rows=w.slot!=null?[
  ['Damage absorbed',a=>a.armor||0,percent],['Extra guard',a=>a.guard||0,percent],['Movement',a=>a.movement||0,percent]
 ]:w.capacity?[
  ['Damage',power,number,false,w.pellets>1?w.damage+' × '+w.pellets:w.damage],
  ['Accuracy',a=>a.accuracy,percent],['Reload',a=>a.reload,v=>v+' s',true],
  ...(w.clip?[['Clip cycle',a=>a.cycle||0,v=>v?v+' s':'—',true]]:[]),
  ...(w.burn?[['Burn over 3 s',a=>(a.burn||0)*3,number]]:[]),
  ['Optic',a=>a.scope||0,v=>v?v+'×':'Iron sights'],['Shot velocity',a=>a.velocity,v=>v+' m/s'],['Capacity',a=>a.capacity,number],
  ...(w.style==='bayonet'?[['Bayonet',a=>a.meleeDamage||0,number],['Thrust reach',a=>a.meleeDamage?a.reach:0,v=>v+' m']]:[])
 ]:[
  ['Damage',power,number],['Full charge',a=>Math.round(a.damage*a.heavy),number],
  ['Attack time',a=>a.speed,v=>v+' s',true],['Recovery',a=>a.recovery,v=>v+' s',true],
  ['Reach',a=>a.reach,v=>v+' m'],['Parry',a=>a.parry,v=>v+' s']
 ]
 rows.push(['Weight',a=>a.weight,number,true])
 return rows.map(([name,value,format,inverse,custom])=>{
  const v=value(w),old=against?value(against):v,tag=(inverse?v<old:v>old)?'i':'em'
  return '<div><span>'+name+'</span><b>'+(custom??format(v))+'</b>'+(against&&v!==old?'<'+tag+'>vs '+format(old)+'</'+tag+'>':'')+'</div>'
 }).join('')
}
export function openLocker(g,port=null,onClose=()=>{}){
 if(close)return
 const p=port&&(g.dock===port.id||g.shoreVisit===port.id)?port:null,a=initArmory(g)
 let store=p?shop(g,p):null
 const dialog=document.createElement('dialog')
 const compact=matchMedia('(max-width:740px),(max-height:520px)')
 dialog.dataset.view='list'
 dialog.id='locker';dialog.setAttribute('aria-label','Captain’s armory')
 dialog.innerHTML='<div class="lk-head"><div><small>Captain’s armory</small><h2></h2></div><div class="lk-tabs"></div><strong></strong>'+button('Close','close')+'</div>'+
 '<div class="lk-layout"><section class="lk-collection"><div class="lk-filter"><select aria-label="Category"></select><select aria-label="Sort"></select></div><div class="lk-list"></div><small class="lk-hint"></small></section>'+
 '<section class="lk-center"><div class="lk-portrait"><span>Drag to rotate</span><canvas aria-label="Equipped captain"></canvas></div><div class="lk-bonus"></div><div class="lk-slots"></div></section>'+
 '<section class="lk-item"><div class="lk-stand"><canvas aria-label="Selected equipment"></canvas></div><div class="lk-info"></div></section></div><div class="lk-message" role="status"></div>'
 document.body.append(dialog);dialog.showModal()
 const $=s=>dialog.querySelector(s),list=$('.lk-list'),info=$('.lk-info')
 const stage=atelier(g,$('.lk-portrait canvas'),$('.lk-stand canvas'))
 let trade=!!p,category=0,sort=0,selected=trade?null:a.slots[a.active],compare=true,inspect=false,slot=null,confirm=null
 let frame,previous=[],lastMove=0,listOffset=0
 const view=()=>dialog.dataset.view
 function page(next){
  if(compact.matches&&view()==='list')listOffset=list.scrollTop
  dialog.dataset.view=next
  if(next==='list'&&compact.matches)list.scrollTop=listOffset
  inspect=false
  if(next==='item')$('.lk-item').scrollTop=0
 }
 function back(){
  if(!compact.matches||view()==='list')return closeLocker()
  page('list');render()
  list.querySelector('.on')?.focus({preventScroll:true})
 }
 const message=t=>{$('.lk-message').textContent=t}
 const categoryPicker=$('select'),sortPicker=$('select:last-child')
 const match=(w,item)=>[true,w.type==='melee',w.type==='pistol',w.type==='musket',w.type==='armor',w.type==='clothing',w.rarity>=2,w.scope,w.clip,w.burn,w.pellets>1,item?.favorite][category]
 function entries(){
  const items=trade?store.ids.map(id=>({id,uid:id})):a.items
  const result=items.filter(i=>match(catalog[i.id],i))
  const rank=i=>[catalog[i.id].rarity,catalog[i.id].price,power(catalog[i.id]),trade?0:i.uid][sort]
  return result.sort((x,y)=>rank(y)-rank(x))
 }
 function render(){
  if(p)store=shop(g,p)
  const scroll=list.scrollTop,optionsList=entries()
  const pick=optionsList.find(i=>i.uid===selected)??optionsList[0]
  selected=pick?.uid
  if(!pick&&view()==='item')page('list')
  $('h2').textContent=trade?merchant(p)+' arms':'Equipment'
  const kitView=compact.matches&&view()==='kit'
  $('.lk-tabs').innerHTML=(view()==='list'?'':button('‹ Back','back',false,'lk-compact'))+
   button('Inventory','bag',false,trade||kitView?'':'on')+(p?button('Shop','shop',false,trade&&!kitView?'on':''):'')+
   button('Gear','kit',false,'lk-compact'+(kitView?' on':''))
  $('.lk-head strong').textContent=coin(g.gold)
  categoryPicker.innerHTML=options(trade?categories.slice(0,-1):categories,category)
  sortPicker.innerHTML=options(trade?['Rarity','Value','Damage']:['Rarity','Value','Damage','Newest'],sort)
  list.innerHTML=optionsList.map(item=>{
   const w=catalog[item.id],idx=a.slots.indexOf(item.uid)
   return '<button data-lock="pick-'+item.uid+'" class="'+(item===pick?'on':'')+'" '+tone(w)+'>'+icon(w)+'<span>'+(item.favorite?'★ ':'')+w.name+
    '<small>'+rarities[w.rarity]+' · '+(w.scope?w.scope+'× · ':'')+(idx<0?label(w):slots[idx])+'</small></span>'+(trade?'<b>'+coin(w.price)+'</b>':idx>=0?'<b>✓</b>':'')+'</button>'
  }).join('')||'<p>No pieces in this category.</p>'
  list.scrollTop=scroll
  $('.lk-hint').textContent=trade?p.name+' · New stock in '+Math.ceil(((store.epoch+1)*refreshTime-g.t)/60)+' min at sea':
   'Hunt the Dread Flagship for the King’s Executioner. Seek the Sea Reaper on Nassau.'
  const kit=gearStats(g)
  $('.lk-bonus').innerHTML='<span>'+percent(kit.armor)+' armor</span><span>'+percent(kit.guard)+' guard</span><span>'+percent(kit.speed)+' pace</span>'
  $('.lk-slots').innerHTML=slots.map((name,i)=>{
   const w=catalog[itemAt(g,i)?.id]
   return button('<small>'+(i<4?i+1+' · ':'')+name+'</small><b>'+(w?.name||'Empty')+'</b>','slot-'+i,false,i===a.active?'on':'')
  }).join('')
  dialog.classList.toggle('lk-inspect',!!pick&&inspect)
  const w=catalog[pick?.id]
  stage.draw(w||null)
  if(!pick){info.innerHTML='<p>Select another category to inspect equipment.</p>';return}
  const choices=slotChoices(w),idx=a.slots.indexOf(selected)
  if(!choices.includes(slot))slot=idx>=0?idx:choices.includes(a.active)?a.active:choices.find(i=>a.slots[i])??choices[0]
  const other=compare?itemAt(g,slot):null
  const against=other&&other.uid!==selected?catalog[other.id]:null
  const actions=trade?button('Buy · '+coin(w.price),'buy',g.gold<w.price,'gold'):
   (idx>=0&&idx===slot?button('Unequip','remove'):button(idx>=0?'Move':'Equip','equip',false,'gold'))+
   button(pick.favorite?'★ Saved':'☆ Favorite','favorite')+
   button(confirm===selected?'Confirm sale':'Sell · '+coin(resale(w,p)),'sell',!p||idx>=0||pick.favorite)
  info.innerHTML='<div '+tone(w)+'><small>'+rarities[w.rarity]+' · '+label(w)+'</small><h3>'+w.name+'</h3></div>'+
   '<p>'+w.trait+'</p><div class="lk-tools">'+button(inspect?'Back':'Inspect','inspect')+button('Compare','compare',false,compare?'on':'')+
   (choices.length===2?button('Slot '+(slot+1)+' ↔','swap'):'')+'</div>'+
   '<div class="lk-actions">'+actions+'</div>'+
   (against?'<small>Compared with '+against.name+'</small>':'')+'<div class="lk-stats">'+comparisons(w,against)+'</div>'+
   '<small>Value '+coin(w.price)+' · '+(p?'Offer ':'Est. sale ')+coin(resale(w,p))+'</small>'+
   (trade?'':!p?'<small>Dock at a friendly port to sell.</small>':idx>=0||pick.favorite?'<small>Equipped and favorite pieces are protected.</small>':'')
 }
 categoryPicker.onchange=()=>{category=+categoryPicker.value;selected=confirm=null;list.scrollTop=0;render()}
 sortPicker.onchange=()=>{sort=+sortPicker.value;list.scrollTop=0;render()}
 function changeMarket(value,uid=null){
  page('list');listOffset=0;trade=value;category=sort=0;selected=uid;slot=null;inspect=false;list.scrollTop=0
 }
 dialog.onclick=e=>{
  e.stopPropagation()
  const btn=e.target.closest('button')
  if(!btn)return
  const [action,key]=btn.dataset.lock.split('-')
  if(action==='close'){closeLocker();return}
  if(action==='back')return back()
  if(action!=='sell')confirm=null
  message('')
  if(action==='pick'){selected=trade?key:+key;slot=null;page('item')}
  else if(action==='kit')page('kit')
  else if(action==='bag'||action==='shop')changeMarket(action==='shop')
  else if(action==='slot'){
   const i=+key
   changeMarket(false,a.slots[i])
   slot=i
   if(selected)page('item')
   else{category=i<2?1:0;message('Choose a compatible piece for '+slots[i].toLowerCase()+'.')}
  }else if(action==='buy'){
   const item=buy(g,p,selected)
   if(item){changeMarket(false,item.uid);page('item');message(catalog[item.id].name+' purchased.')}
   else message('Check the current stock and your gold.')
  }else if(action==='sell'){
   if(confirm===selected){if(sell(g,p,selected)){message('Sold to the local merchant.');page('list')}confirm=null}
   else {confirm=selected;message('Select Confirm sale to finish.')}
  }else if(action==='favorite'){
   const piece=a.items.find(i=>i.uid===selected)
   piece.favorite=!piece.favorite
  }else if(action==='equip'){
   if(equip(g,selected,slot))message('Equipped in '+slots[slot].toLowerCase()+'.')
  }else if(action==='remove'){
   if(!unequip(g,selected))message('Keep at least one weapon equipped.')
  }else if(action==='inspect')inspect=!inspect
  else if(action==='compare')compare=!compare
  else if(action==='swap')slot^=1
  render()
  const again=dialog.querySelector('[data-lock="'+btn.dataset.lock+'"]:enabled')
  const focus=again?.offsetWidth?again:compact.matches&&view()==='item'?$('.lk-actions button:enabled'):list.querySelector('.on')
  focus?.focus({preventScroll:true})
  if(!compact.matches&&['slot','buy'].includes(action))list.querySelector('.on')?.scrollIntoView({block:'nearest'})
 }
 dialog.onkeydown=e=>{
  e.stopPropagation()
  if(e.key==='Escape'||e.key.toLowerCase()==='i'){e.preventDefault();if(!e.repeat)back()}
 }
 dialog.oncancel=e=>{e.preventDefault();back()}
 dialog.onpointerdown=dialog.onwheel=e=>e.stopPropagation()
 function gamepad(t){
  frame=requestAnimationFrame(gamepad)
  const pad=readPad()
  if(!pad)return
  const buttons=pad.buttons.map(b=>b.pressed)
  const tap=i=>buttons[i]&&previous[i]===false
  const direction=buttons[13]||buttons[15]||pad.axes[1]>.6?1:buttons[12]||buttons[14]||pad.axes[1]<-.6?-1:0
  if(tap(1)){previous=buttons;back();return}
  const current=dialog.querySelector('.pad-focus')||document.activeElement
  if(tap(0)&&dialog.contains(current))current.click()
  if((!compact.matches||view()==='list')&&(tap(2)||tap(3))){
   const field=tap(2)?categoryPicker:sortPicker
   field.selectedIndex=(field.selectedIndex+1)%field.options.length
   field.onchange()
  }
  if(pad.axes[3])$('.lk-item').scrollTop+=pad.axes[3]*12
  if(tap(4)||tap(5)){changeMarket(p&&!trade);render()}
  if(direction&&t-lastMove>155){
   lastMove=t
   const fields=[...dialog.querySelectorAll('button:enabled')].filter(n=>n.offsetWidth)
   const next=fields[(fields.indexOf(current)+fields.length+direction)%fields.length]
   current?.classList.remove('pad-focus')
   next?.classList.add('pad-focus');next?.scrollIntoView({block:'nearest'})
  }
  previous=buttons
 }
 close=()=>{
  close=null;cancelAnimationFrame(frame);stage.dispose();dialog.close();dialog.remove();onClose()
 }
 render()
 frame=requestAnimationFrame(gamepad)
}
