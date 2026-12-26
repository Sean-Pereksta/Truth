import {badge} from './ship-plate.js'
import {catalog,itemAt,tints} from './armory.js'
import {fleet} from './voyage.js'
import {keyLabel} from './preferences.js'

// Commands go through the same dispatch and movement locks as keyboard input.
export function quickDeck(root,act){
 const trigger=document.createElement('button'),list=document.createElement('div')
 trigger.setAttribute('aria-controls','deck-actions')
 list.id='deck-actions'
 root.append(trigger,list)
 let mode='',last='',open=false
 function toggle(value=!open){
  open=value
  list.hidden=!open
  trigger.setAttribute('aria-expanded',String(open))
 }
 toggle(false)
 trigger.onclick=()=>act('0')
 list.onclick=e=>{
  const button=e.target.closest('[data-order]')
  if(!button)return
  const key=button.dataset.order
  if(!['[',']','j','l','zoomIn','zoomOut'].includes(key))toggle(false)
  act(key)
 }
 document.addEventListener('pointerdown',e=>{if(open&&!root.contains(e.target))toggle(false)})
 function update(g,h,s,disabled,range,ammo){
  const next=disabled?'':h?.mount?'Cannon':h?'Arms':'Battery'
  if(next!==mode){mode=next;toggle(false);root.hidden=!mode;trigger.innerHTML=badge(h?.mount?'gun':h?'blade':'gun')+mode+' ▾'}
  if(!mode||!open)return
  const rows=[]
  function row(key,title,detail='',active=false,color=''){
   rows.push([key,title,detail,active,color])
  }
  if(mode==='Arms'){
   for(let i=0;i<4;i++){
    const item=itemAt(g,i)
    if(!item)continue
    const w=catalog[item.id]
    row(String(i+1),w.name,w.capacity?(w.scope?w.scope+'× · ':'')+item.rounds+'/'+w.capacity:'',i===g.armory.active,tints[w.rarity])
   }
   if(h.musket){
    row('5',h.aiming?'Lower gun':'Raise gun',h.weapon.scope?h.weapon.scope+'×':'')
    if(h.weapon.scope){
     row('zoomIn','Zoom in',h.scopeZoom+'×')
     row('zoomOut','Zoom out')
    }
    row('r',h.reload?'Reloading…':'Reload')
   }
   if(!h.host?.r&&!h.level&&!g.link)row('y','Gunner orders')
   row('x','Swap weapon')
   row('v','Change view')
  }else{
   const mounted=mode==='Cannon'
   row('o','Fire orders')
   if(!mounted)row('v','Change view')
   const reading=mounted?Math.round(h.mount.elevation*180/Math.PI)+'°':range+' m'
   row(']',mounted?'Raise barrel':'Longer range',reading)
   row('[',mounted?'Lower barrel':'Shorter range')
   if(mounted){
    row('q','Toggle sights')
    row('r','Reload')
    if(h.mount.type!=='siege')row('l','Cycle shot')
   }else if(s.kind!==20){
    row('l','Cycle shot',ammo)
    row('j','Broadside',s.rolling?'Rolling':'Together')
   }
  }
  if(!h?.launch&&!h?.ashore&&!s.sinking)row('repelBoats','Repel boats',s.soldierOrder==='boats'?'On · tap to clear':'Top deck',s.soldierOrder==='boats')
  if(!g.link&&!h?.mount&&(!h||h.launch)){
   const escorts=fleet(g).some(v=>v.search)
   const boats=g.cuttings?.some(b=>b.search&&b.salvaging&&(!g.captains||b.source===g.flag))
   if(!h)row('.','Battle near me',(g.zoneRadius||250)+' m')
   row('8',escorts?'Stop looting':'Loot with escorts','500 m',escorts)
   row('9',boats?'Recall loot boats':'Send loot boats','500 m',boats)
  }
  const stamp=JSON.stringify([rows,g.bindings])
  if(last===stamp)return
  last=stamp
  list.replaceChildren(...rows.map(([key,title,detail,active,color])=>{
   const button=document.createElement('button'),cap=document.createElement('kbd'),info=document.createElement('small')
   cap.hidden=key==='repelBoats'
   cap.textContent=cap.hidden?'':key==='zoomIn'?'+':key==='zoomOut'?'−':keyLabel(g,key)
   info.textContent=detail
   button.dataset.order=key
   if(active)button.setAttribute('aria-current','true')
   if(color)button.style.color=color
   const mark=({repelBoats:'boat',o:'scroll','8':'chest','9':'boat',j:'gun',l:'ammo',v:'spyglass',x:'pistol',y:'captain','1':'blade','2':'blade','3':'pistol','4':'musket','5':'musket','.':'swords',r:'powder'})[key]
   if(mark)button.insertAdjacentHTML('afterbegin',badge(mark))
   button.append(cap,title,info)
   return button
  }))
 }
 return {update,toggle,close(){toggle(false)},get open(){return open}}
}
