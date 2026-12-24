import {flagship,fleet,active,dist,hostile} from './voyage.js'
import {sendRaid,recallRaid,raidReady,raidsOn} from './raid-boats.js'
import {assign,resetTactics} from './tactics.js'
import {releaseEscort} from './flotilla.js'

const scopes=['My ship','Nearby · 250 m','Selected','Fleet']
const stances=['balanced','fortify','repel','all']
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const btn=(text,cmd,on=false)=>'<button data-do="boarding:'+cmd+'"'+(on?' class="on"':'')+'>'+text+'</button>'

// Nearby and Fleet use available escorts. Explicit selection may override a mission.
// The flagship never gives up its helm because a fleet signal was sent.
export function division(g,scope){
 const f=flagship(g)
 return fleet(g).filter(s=>active(s)&&(scope===0?s===f:s!==f&&
  (scope===2&&g.fleetIds?g.fleetIds.includes(s.id):!s.campaignOrder&&
   (scope===2||s.mission!=='Trade'&&!s.landing&&(scope===3||dist(f,s)<=250)))))
}
function targets(g,f){
 return g.ships.filter(b=>active(b)&&hostile(g,b)&&(b.id===g.target||dist(b,f)<550))
  .sort((a,b)=>dist(a,f)-dist(b,f))
}
export function boardingPanel(g,chart=false){
 const s=flagship(g),scope=chart?2:g.raidScope||0
 const ships=division(g,scope),enemies=targets(g,s)
 const b=enemies.find(b=>b.id===g.target)
 const pending=ships.reduce((n,v)=>n+raidReady(g,v),0)
 const summary=b?esc(b.name)+' · '+Math.round(dist(s,b))+' m · '+b.crew+' crew · '+(b.assault||0)+' guards · '+(b.musketeers||0)+' musketeers'+
  (b.prizeOnly?' · Capture only':'')+(raidsOn(g,b)?' · '+raidsOn(g,b)+' waves committed':''):'Choose a hostile ship'
 const scopeButtons=chart?'':scopes.map((label,i)=>btn(label,'scope:'+i,i===scope)).join('')
 let html='<div class="row"><span><b>Boarding · '+(chart?ships.length+' selected':scopes[scope])+'</b><small>'+summary+'</small></span>'+scopeButtons+'</div>'
 if(!chart&&enemies.length){
  html+='<div class="atlas-line">'+enemies.slice(0,5).map(v=>btn(esc(v.name)+' · '+Math.round(dist(s,v))+' m','mark:'+v.id,b===v)).join('')+'</div>'
 }
 const order=(label,key)=>btn(label,key+':'+scope)
 html+='<div class="atlas-line">'
 if(b&&ships.length){
  html+=order('Send raiders','send')+order('Full assault','all')
  html+=scope?order('Grapple & board','grapple')+order('Capture together','capture')+order('Cover assault','support'):btn('Grapple','hook')
 }
 html+=order('Recall boats','recall')+(scope?order('Break contact','withdraw'):'')+'</div>'
 html+='<small>'+ships.length+' vessel'+(ships.length===1?'':'s')+' · '+pending+' ready in first boats · '+
  (scope?'Escorts close to launch. Capture combines boats, grapples and covering fire.':'One boat or all within 350 m. Recall only reaches troops still afloat.')+'</small>'
 return html
}
export function defencePanel(s,open){
 const stance=s.defense||'balanced',guard=s.keepGuard??.4
 const choices=['Balanced','Fortify','Repel boarders','All hands']
 let html='<div class="row"><span>Ship defense<small>'+choices[stances.indexOf(stance)]+' · Keep '+Math.round(guard*100)+'% aboard</small></span>'+
  '<button data-do="detail:guard" aria-expanded="'+open+'">'+(open?'Done':'Set guard')+'</button></div>'
 if(open)html+='<div class="atlas-line">'+choices.map((v,i)=>btn(v,'stance:'+i,stance===stances[i])).join('')+'</div>'+
  '<small>All hands diverts repair and gun crews. Reserve a share of the available raiders for defense.</small>'+
  '<div class="atlas-line">'+[0,20,40,60,80,100].map(v=>btn(v+'%','keep:'+v,guard===v/100)).join('')+'</div>'
 return html
}

export function boardingOrder(g,key,i,release){
 const f=flagship(g)
 if(key==='stance'&&stances[i]){f.defense=stances[i];return ''}
 if(key==='keep'&&i>=0&&i<=100){f.keepGuard=i/100;return ''}
 if(key==='scope'&&scopes[i]){g.raidScope=i;return ''}
 if(key==='mark'&&targets(g,f).some(v=>v.id===i)){g.target=i;return ''}
 if(!scopes[i])return 'Choose a division'
 const ships=division(g,i)
 if(!ships.length)return 'No available ships in this group'
 if(key==='recall'||key==='withdraw'){
  let n=0
  for(const s of ships){
   n+=recallRaid(g,s)
   if(key==='withdraw'&&s!==f){
    releaseEscort(g,s)
    release(g,s);resetTactics(s);s.mission='Follow';s.task='Disengage'
   }
  }
  return (key==='withdraw'?'Breaking contact · ':'')+n+' boats recalled · Landed crews keep fighting'
 }
 const reinforce=key==='supportFleet'&&i===1&&g.link!=null&&!g.incoming&&g.cutOff==null&&g.launchRaid==null
 const b=g.ships.find(v=>v.id===(reinforce?g.link:g.target)&&active(v)&&hostile(g,v))
 if(!b)return 'Select a hostile ship first'
 if(g.link!=null&&!reinforce||g.dock!=null||g.launchAfloat||g.shoreVisit!=null)return 'Return to open water first'
 if(!i){
  if(!['send','all'].includes(key))return 'Choose escorts first'
  if(dist(f,b)>350)return 'Close to 350 m to launch boats'
  const n=sendRaid(g,f,b,key==='all')
  return n?n+' boats attacking '+b.name:'No boat or spare raiders · Check guard and davits'
 }
 if(reinforce)g.target=b.id
 const task=({supportFleet:'Capture',send:'Raid',all:'Assault',grapple:'Grapple',capture:'Capture',support:'Screen'})[key]
 if(!task)return 'Unknown signal'
 const ready=ships.filter(s=>!s.moored&&!s.detached)
 if(!ready.length)return 'All selected ships are already engaged'
 return assign(g,task,release,null,false,ready)+' · '+b.name
}
