import {active,clamp,dist,flagship,fleet,speed} from './voyage.js'
import {orderName} from './tactics.js'
import {ready} from './shore-war.js'
import {mounted,works} from './fort.js'
import {guards} from './empire.js'

export const normalize=value=>String(value||'').trim().toLowerCase()
export const hullCount=n=>n+' ship'+(n===1?'':'s')
export const duration=n=>n<60?Math.ceil(n)+'s':Math.floor(n/60)+'m '+Math.floor(n%60)+'s'
export const orderTitle=name=>({Invade:'Capture',Salvage:'Loot',Protect:'Escort',Recalled:'Recall',Privateer:'Hunt for gold'})[name]||name
export const huntBrief=m=>m?.kind==='Privateer'?
 (m.kills||0)+' sunk · '+(m.recovered||0).toLocaleString('en-US')+' g recovered':
 (m?'Hunting replaces '+orderTitle(m.kind)+'. ':'')+'Sink lone or weakened enemy ships and collect their gold.'
export const lootBrief='Loot nearby calls all available escorts within 500 m of your flagship.'
export const markOf=(g,s)=>s.task==='Move'||s.task==='Hold'?s.station:
 s.orderTarget?g.ships.find(v=>v.id===s.orderTarget):s.area||
 (['Patrol','Trade','Siege'].includes(s.mission)?g.ports[s.patrol]:null)

export function roster(g){
 const groups=new Map(),loose=[]
 for(const a of g.council?.captains||[])groups.set(a.id,{key:'c'+a.id,captain:a,ships:[],portrait:a.id%8})
 for(const s of fleet(g)){
  if(!active(s))continue
  const lead=s.id===g.flag
  const row=!lead&&groups.get(s.commodore)
  if(row)row.ships.push(s)
  else loose.push({key:'s'+s.id,ships:[s],lead,portrait:lead?6:7})
 }
 const result=[...groups.values(),...loose]
 for(const row of result){
  const {ships,captain:a,lead}=row,s=ships[0],m=a?.mission
  row.ship=s
  row.title=a?.name||s.name
  row.name=a?.fleetName||s?.fleetName||(lead?'Flagship':a?a.name.split(' ').at(-1)+' Squadron':'Independent')
  row.order=orderTitle(m?.kind||(lead?(g.course?'Sailing':'At helm'):s?orderName(s):'No assignment'))
  if(lead?g.fast:ships.some(v=>v.fastPassage))row.order+=' ×5'
  if(m?.kind==='Privateer'){
   const chest=ships.find(v=>v.search?.chest!=null)?.search.chest
   row.end=m.phase==='Recovering gold'?g.loot?.find(v=>v.collected==null&&v.age<300&&
    (chest!=null?v.id===chest:v.wreckId===m.target)):g.ships.find(v=>v.id===m.target&&active(v))
  }else row.end=m?g.ports[m.port]||g.ships.find(v=>v.id===s?.orderTarget):lead?g.course:s&&markOf(g,s)
  row.destination=m?.name||row.end?.name||(row.end?'Chart mark':'')
  row.fields=[row.title,row.name,...ships.map(v=>v.name)].map(normalize)
 }
 return result
}

// Stable passes put a full ship match ahead of a partial captain match.
// Keep the captain as the selected entity even when the match is a ship.
export function findRows(rows,term){
 const q=normalize(term)
 if(!q)return rows
 const exact=[],partial=[]
 for(const row of rows){
  if(row.fields.includes(q))exact.push(row)
  else if(row.fields.some(f=>f.includes(q)))partial.push(row)
 }
 return exact.concat(partial)
}
// A recalled division may contain only two of a captain's five hulls.
// Keep those exact IDs and never promote it into a captain-wide order.
export function selection(rows,chosen,subset){
 const result=[]
 for(const row of rows){
  if(!chosen.has(row.key))continue
  if(!subset||!row.ships.length){result.push(row);continue}
  const ships=row.ships.filter(s=>subset.has(s.id))
  if(!ships.length)continue
  if(ships.length===row.ships.length)result.push(row)
  else{
   const s=ships[0]
   result.push({...row,ships,ship:s,partial:row.captain,captain:null,name:row.name+' · Division',
    title:ships.length===1?s.name:row.title,order:orderName(s),destination:'',end:null})
  }
 }
 return result
}
export function knownPort(g,p){
 return p.owned||p.surveyed||g.visit?.includes(p.id)||!!p.battle||
   fleet(g).some(s=>active(s)&&dist(s,p)<p.r+205)
}
export function defenses(g,p){
 if(!knownPort(g,p))return null
 return {guns:works(p).filter(c=>mounted(p,c)),guards:guards(g,p).length,
  garrison:(p.battle?.units||p.outpost?.units)?.filter(v=>v.foe&&v.hp>0).length??(([0,10,20,36,54,78][p.level]||12)+(p.guardBonus||0))}
}
export function assessment(ships,end){
 const stats={guns:0,condition:0,troops:0,eta:0}
 for(const s of ships){
  stats.condition+=clamp(s.hp/s.max)
  stats.guns+=s.guns
  stats.troops+=ready(s)
  if(end)stats.eta=Math.max(stats.eta,dist(s,end)/Math.max(1,speed(s)*.8))
 }
 stats.condition=Math.round(100*stats.condition/Math.max(1,ships.length))
 return stats
}
export function worldBounds(g){
 const bounds={left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity}
 for(const p of [...g.ports,flagship(g)]){
  if(!p)continue
  bounds.left=Math.min(bounds.left,p.x-500);bounds.right=Math.max(bounds.right,p.x+500)
  bounds.top=Math.min(bounds.top,p.z-500);bounds.bottom=Math.max(bounds.bottom,p.z+500)
 }
 return bounds
}
export const project=(v,p)=>({x:(p.x-v.x)*v.k+v.width/2,y:(p.z-v.z)*v.k+v.height/2})
export const unproject=(v,x,y)=>({x:v.x+(x-v.width/2)/v.k,z:v.z+(y-v.height/2)/v.k})
export function zoomAt(v,factor,x=v.width/2,y=v.height/2){
 const before=unproject(v,x,y)
 v.k=clamp(v.k*factor,v.min,5)
 const after=unproject(v,x,y)
 v.x+=before.x-after.x;v.z+=before.z-after.z
}
export function focusView(v,p,k,margin=0){
 v.x=p.x+margin/(2*k);v.z=p.z;v.k=clamp(k,v.min,5)
}
export function fitBounds(v,{left,right,top,bottom}){
 // Leave the northernmost ports below the chart tools on wide screens.
 const room=Math.min(108,v.height*.13)
 const k=Math.min(v.width/(right-left),(v.height-room)/(bottom-top))
 focusView(v,{x:(left+right)/2,z:(top+bottom)/2-room*.2/k},k)
}
