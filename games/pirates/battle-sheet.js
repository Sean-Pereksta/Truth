import {key,safe} from './chart-cards.js'
import {badge,portBadge} from './ship-plate.js'
import {safePassage} from './empire.js'

const range=d=>d>=1000?(d/1000).toFixed(1)+' km':d+' m'
const text=(n,word)=>n+' '+word+(n===1?'':'s')
export function battleSheet(g,list,choice,locked){
 const title='<div class="chart-caption"><small>Dispatches</small><b>Battles & sieges</b></div>'+
  key('clear','×','chart-close')
 if(!list.length)return title+'<small>All quiet for now. Sail on or turn on Live to watch for the next dispatch.</small>'
 const selected=list.find(r=>r.key===choice)
 const blocks=list.map(r=>{
  const p=g.ports[r.port],picked=selected===r
  const units=[text(r.size,'ship'),r.crew?r.crew+' crew':null,r.field?r.field+' ashore':null].filter(Boolean)
  const action=r.key[0]==='e'?'intercept':'relief'
  const quick=safePassage(g,{conflict:true})
  return '<div class="dispatch'+(picked?' reading':'')+'">'+
   '<button class="dispatch-mark" data-map="report:'+r.key+'" aria-pressed="'+picked+'">'+
    (p?portBadge(p):badge('swords'))+'<span><b>'+safe(r.name)+'</b><span>'+units.join(' · ')+'</span>'+
    '<em>'+range(r.distance)+(r.home?' · Your island':p?' · Siege':' · At sea')+'</em></span></button>'+
   (picked?'<small>'+r.sides.map(safe).join(' vs ')+'</small>'+
    (locked?'<small>Finish boarding to take the helm.</small>':
    '<button class="sail-report" data-do="cmd:'+action+':'+r.key.slice(1)+'">'+badge('helm')+
     '<span>Sail to battle'+(quick?' ×5':'')+'</span></button>'):'')+'</div>'
 })
 const note=locked?'':safePassage(g,{conflict:true})?'Fast sailing slows near danger. Steer to take over.':
  'Normal speed while in danger, docked or taking water.'
 return title+blocks.join('')+(note?'<small>'+note+'</small>':'')
}
