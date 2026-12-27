import {active,flagship,hostile} from './voyage.js'
import {voyageMusic} from './sound.js'
import {eligible} from './campaign.js'
import {selection,assessment,hullCount} from './flotillas.js'
import {badge,shipPlate,portBadge} from './ship-plate.js'
import {key,safe} from './chart-cards.js'
import {padNames} from './controls.js'

// The order of the spokes stays clockwise. Physical buttons and the
// displayed legends come from the same table, including non-Xbox layouts.
export const signalKeys=[3,5,7,0,6,4,12]
export function clearToTravel(g){
 const f=flagship(g)
 return !!f&&active(f)&&!g.link&&!g.invasion&&!(f.struckAt>g.t-8)&&!(f.underFireUntil>g.t)&&
  voyageMusic(g,f,false,false)!=='battle'
}
export function signals(g,group,port,target){
 const flag=group.some(r=>r.lead),escorts=group.some(r=>!r.lead&&r.ships.length)
 const fast=flag&&clearToTravel(g)?['travel:fast','Fast travel ×5','compass']:null
 const sail=['travel:normal','Set course','sails']
 const more=['orders','Details','scroll']
 if(target&&hostile(g,target))return [
  ['muster:Capture','Capture','hook'],['muster:Starboard','Starboard','gun'],
  ['muster:Raid','Raid','chest'],['lock','Mark target','spyglass'],
  ['muster:Attack','Attack','swords'],['muster:Port','Port','gun'],...(fast?[fast]:[])]
 if(target)return [more,['clear','Dismiss','helm']]
 if(port){
  const foe=hostile(g,port),post=['post','Fleet post','anchor']
  return [foe?['muster:Siege','Call siege','flags']:['muster:Defend','Call defense','fort'],
   foe?['muster:Bombard','Bombard','gun']:['detail','Inspect','spyglass'],fast||post,
   sail,more,foe?['muster:Blockade','Blockade','anchor']:port.owned?['govern','Govern','crown']:['muster:Patrol','Patrol','flags'],
   ...(fast?[post]:[])]
 }
 return [sail,escorts?['order:Advance','Attack move','swords']:['all','All escorts','flags'],
  fast||['lootNearby','Loot nearby','chest'],['follow','Recall nearby','anchor'],
  ['general','General attack','swords'],more]
}
export function compassHTML(options,title,number,names=padNames()){
 names||=padNames()
 const n=options.length
 return '<div class="orders-dial"><div class="dial-rays"></div>'+
  options.map((o,i)=>{
   const a=i*Math.PI*2/n
   return '<button data-map="spoke:'+i+'" style="left:'+(50+36*Math.sin(a))+'%;top:'+(50-36*Math.cos(a))+'%">'+
    badge(o[2])+'<strong>'+safe(o[1])+'</strong><kbd>'+safe(names[signalKeys[i]])+' · '+(i+1)+'</kbd></button>'
  }).join('')+'<button class="dial-hub" data-map="dismiss"><small>'+hullCount(number)+'</small><b>'+
  safe(title)+'</b><kbd>'+safe(names[1])+' · Esc</kbd></button></div>'
}

export const strategies=[
 ['Invade','Coordinated invasion','flags','Silence the guns, then land on several fronts.'],
 ['Bombard','Naval bombardment','gun','Fire on shore batteries from stand-off range.'],
 ['Blockade','Starvation blockade','anchor','Cut off supplies until the garrison yields.'],
 ['Land','Stealth landing','boat','Approach the flank under cover. Hold fire until spotted.'],
 ['Terms','Negotiate surrender','coins','Pay for safe withdrawal. The defenders keep their fleet and stores.']
]
export const titles={Siege:'Call for siege',Defend:'Call to defend',Capture:'Capture ship',
 Port:'Port broadside',Starboard:'Starboard broadside',Raid:'Raid ship',Attack:'Attack ship',Patrol:'Patrol'}
export function musters(g,rows,ids){
 return selection(rows,new Set(rows.filter(r=>r.ships.length).map(r=>r.key)),ids)
}
export function musterable(g,s,kind){
 return s.id===g.flag?['Siege','Port','Starboard'].includes(kind)&&active(s)&&s.crew>0&&!s.moored&&!s.landing&&!s.freight:eligible(s,g)
}
export function beginCall(g,kind,group){
 const approach=strategies.find(([id])=>id===kind)?.[0]
 if(approach)kind='Siege'
 const ids=new Set(group.flatMap(r=>r.ships).filter(s=>musterable(g,s,kind)).map(s=>s.id))
 return {kind,approach:approach||'Invade',ids}
}
export function changeCall(g,call,rows,which){
 const {ids,kind}=call
 if(which==='none')return ids.clear()
 const units=rows.filter(r=>which==='all'||r.key===which||which.startsWith('h'))
  .flatMap(r=>r.ships).filter(s=>(!which.startsWith('h')||s.id===+which.slice(1))&&musterable(g,s,kind))
 const remove=which!=='all'&&units.every(s=>ids.has(s.id))
 for(const s of units)if(remove)ids.delete(s.id);else ids.add(s.id)
}
export function manifest(g,call,rows,destination,price){
 const {ids,kind,approach}=call
 const ships=musters(g,rows,ids).flatMap(r=>r.ships)
 const {guns,troops}=assessment(ships)
 const siege=kind==='Siege',strategy=strategies.find(o=>o[0]===approach)
 const pill=(action,title,detail,art,on,off=false,style='hull')=>
  '<button class="roll-'+style+'" data-map="'+action+'" aria-pressed="'+on+'"'+(off?' disabled':'')+'>'+
  art+'<span><b>'+safe(title)+'</b><small>'+safe(detail)+'</small></span><i>'+(on===true?'✓':on==='mixed'?'–':'')+'</i></button>'
 const line=r=>{
  const available=r.ships.filter(s=>musterable(g,s,kind)),count=available.filter(s=>ids.has(s.id)).length
  const cap=r.captain?pill('pick:'+r.key,r.title,count+' / '+available.length+' ready · '+r.order,badge('captain'),
   count===0?false:count===available.length?true:'mixed',!available.length,'captain'):''
  const list=r.ships.map(s=>{
   const off=!musterable(g,s,kind)
   const text=off?(r.lead?'At your helm · escorts only':'Unavailable'):((r.lead?'Flagship':s.guns+' guns')+' · '+Math.ceil(s.hp*100/s.max)+'% hull')
   return pill('pick:h'+s.id,s.name,text,shipPlate(s.kind),ids.has(s.id),off)
  }).join('')
  return '<div class="roll-crew">'+cap+list+'</div>'
 }
 const same=ids.size===ships.length
 const ready=same&&ships.length&&ships.every(s=>musterable(g,s,kind))
 const money=siege&&approach==='Terms'
 const cost=money?' · '+price.toLocaleString('en-US')+' g':''
 const desc=siege?strategy[3]:kind==='Defend'?'Guard this island until recalled.':
  kind==='Port'||kind==='Starboard'?'Each selected ship turns its '+kind.toLowerCase()+' guns toward the target.':
  kind==='Capture'?'Aim at the crew and board to take the ship intact.':'Only the checked ships will receive this order.'
 return '<div class="muster">'+key('cancelCall','×','chart-close')+
  '<div class="roll-title">'+(destination.r?portBadge(destination):badge('swords'))+
  '<div><small>'+titles[kind]+'</small><strong>'+safe(destination.name)+'</strong></div></div>'+
  (siege?'<div class="roll-modes">'+strategies.map(([id,title,art])=>'<button data-map="strategy:'+id+'" aria-label="'+title+'" title="'+title+
   '" aria-pressed="'+(id===approach)+'">'+badge(art)+'</button>').join('')+'</div><b>'+strategy[1]+cost+'</b>':'')+
  '<small>'+desc+'</small><div class="roll-filter"><b>Commanders & ships</b>'+key('pick:all','All')+key('pick:none','Clear')+'</div>'+
  rows.filter(r=>r.ships.length).map(line).join('')+
  '<div class="roll-footer"><small>'+(!same?'Fleet changed · clear and reselect':!ready?'Choose ships to send':
   hullCount(ships.length)+' · '+guns+' guns · '+troops+' troops')+'</small>'+
  key('commitCall',!ready?'Select ships':money&&g.gold<price?'Insufficient gold':money?(call.quote===price?'Confirm terms':'Offer terms')+cost:titles[kind],'seal',!ready||money&&g.gold<price)+'</div></div>'
}
