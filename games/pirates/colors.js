// A display of colors belongs to the scene. It never holds the simulation
// open, grants a prize or adds troops, and is not serialized into a save.
import {shipPlate,badge} from './ship-plate.js'
const captures=new WeakMap(),latest=new WeakMap()
const duration=4
export const prizeGold=s=>240+(s.consignment?.value||0)
export function flyColors(g,s,old,crew){
 const automatic=!!crew
 const show={s,old,crew:automatic?crew.filter(u=>u.hp>0&&!u.joined).slice(0,24):[],
  start:g.t,automatic,gold:prizeGold(s)}
 captures.set(s,show)
 latest.set(g,show)
}
export function colorsAt(s,t){
 const show=captures.get(s)
 // Ship construction primes the meshes at t=0 before the first real draw.
 if(!show||t<show.start)return
 if(t-show.start>6.4||s.sinking||s.faction){
  captures.delete(s)
  show.crew=[]
  return
 }
 if(t-show.start<duration&&show.automatic)return show
 show.crew=[]
}
export function showPrize(g,fight,el){
 const live=fight?.raising>0,display=latest.get(g)
 const s=live?fight.opponent:display?.s,age=live?fight.raising:g.t-display?.start
 const show=s&&!s.sinking&&age>=0&&(live||age<(display.automatic?6:3.6))
 if(!show){
  if(!el.hidden){el.hidden=true;el.replaceChildren();delete el.dataset.phase}
  if(display&&age>=6)latest.delete(g)
  return
 }
 const progress=live||display.automatic?age:4
 const phase=progress>=4?2:progress>=2?1:0
 const key=s.id+'-'+phase
 if(el.dataset.phase!==key){
  const status=phase===2?'Prize taken':phase===1?'Hoisting our colors':live&&fight.surrendered?'They surrender':'Striking enemy colors'
  const detail=phase===2?s.guns+' guns  ·  '+Math.ceil(s.hp*100/s.max)+'% hull  ·  +'+(live?prizeGold(s):display.gold)+' gold':''
  el.dataset.phase=key
  el.innerHTML=shipPlate(s.kind)+'<div><small>'+status+'</small><strong></strong>'+
   (detail?'<span>'+detail+'</span>':'<i><b></b></i>')+'</div>'+badge(phase===2?'coins':'flags')
  el.querySelector('strong').textContent=s.name
  el.hidden=false
 }
 if(phase<2)el.style.setProperty('--raised',progress*25+'%')
}
