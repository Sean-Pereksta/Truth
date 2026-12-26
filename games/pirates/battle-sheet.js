import {key,safe} from './chart-cards.js'
import {badge,portBadge} from './ship-plate.js'
import {safePassage} from './empire.js'
import {flagship} from './voyage.js'

const range=d=>d>=1000?(d/1000).toFixed(1)+' km':d+' m'
const text=(n,word)=>n+' '+word+(n===1?'':'s')
export function battleSheet(g,list,choice,locked,live=false){
 const title='<div class="chart-caption"><small>Dispatches</small><b>Battles & sieges</b></div>'+
  key('clear','×','chart-close')
 if(!list.length&&g.captains)return title+'<small role="status">All quiet. The shared clock is running. New reports will appear here.</small>'
 if(!list.length)return title+'<small role="status">All quiet for now. '+
  (live?'The clock is running. New reports will appear here.':'Watch for new reports while time passes at sea.')+'</small>'+
  '<button class="sail-report" data-do="clock" aria-pressed="'+live+'">'+badge('swords')+
  '<span>'+(live?'Pause the clock':'Watch for battles')+'</span></button>'
 const selected=list.find(r=>r.key===choice)
 const quick=safePassage(g,{conflict:true})
 const ship=flagship(g),danger=ship.underFireUntil>g.t||ship.struckAt>g.t-8||g.invasion
 const blocks=list.map(r=>{
  const p=g.ports[r.port],picked=selected===r
  const units=[text(r.size,'ship'),r.crew?r.crew+' crew':null,r.field?r.field+' ashore':null].filter(Boolean)
  const action=r.key[0]==='e'?'intercept':'relief'
  const resume=g.pausedBattle?.key===r.key&&!g.invasion
  return '<div class="dispatch'+(picked?' reading':'')+'">'+
   '<button class="dispatch-mark" data-map="report:'+r.key+'" aria-pressed="'+picked+'">'+
    (p?portBadge(p):badge('swords'))+'<span><b>'+safe(r.name)+'</b><span>'+units.join(' · ')+'</span>'+
    '<em>'+range(r.distance)+(r.home?' · Your island':p?' · Siege':' · At sea')+'</em></span></button>'+
   (picked?'<small>'+r.sides.map(safe).join(' vs ')+'</small>'+
    (locked?'<small>Finish boarding to take the helm.</small>':
     danger&&!resume?'<small role="status">Under fire · Break contact to set a course.</small>':
    '<div class="dispatch-pace">'+(resume?'':'<button data-do="cmd:'+action+':'+r.key.slice(1)+':normal">Travel</button>')+
     '<button class="sail-report" data-do="cmd:'+action+':'+r.key.slice(1)+'">'+badge('helm')+
     '<span>'+(resume?'Resume course':'Fast travel ×5')+'</span></button></div>'):'')+'</div>'
 })
 const note=locked?'':selected&&g.pausedBattle?.key===selected.key&&!g.invasion?
  'Resume at normal speed under fire. Sailing speeds up to ×5 once clear.':danger?'':quick?'Fast sailing slows near danger. Steer to take over.':
  'Sail at normal speed until clear, then ×5. Taking fire pauses the route.'
 return title+blocks.join('')+(note?'<small>'+note+'</small>':'')
}
