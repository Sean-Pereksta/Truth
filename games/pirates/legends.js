import {active,bearing,classes,dist,flagship,hostile,houses,point,spawn} from './voyage.js'

import {admirals} from './prize-fleet.js'
import {shipPlate} from './ship-plate.js'
import {icon} from './icons.js'

const hulls=[20,21,22]
const traits=[
 'One bow cannon · punches through the waterline. Approach on the beam.',
 '196 guns · five gun decks. Cripple the rudder before you close.',
 '240 guns · six gun decks. Break the masts and sweep the rails before boarding.'
]
function requirement(g,k){
 if(k===20)return g.kills+g.prizes>0?'':'Sink or capture a ship'
 if(k===21){
  if(!g.legends?.[20])return 'Defeat Sea Kraken'
  return g.bossDead?'':'Defeat the Dread Admiral at Tempest Reach'
 }
 if(!g.legends?.[21])return 'Defeat Sea Emperor'
 const holdings=g.ports.filter(p=>p.owned).length
 return holdings>=3?'':'Control three ports · '+holdings+' / 3'
}
const afloat=(g,k)=>g.ships.find(s=>s.kind===k&&active(s))
export function legendPanel(g){
 const current=g.ships.find(s=>s.legend&&s.faction&&active(s))
 let html='<details'+(current?' open':'')+'><summary>Legendary hunts · Sea Kraken, Sea Emperor &amp; Sea God</summary>'+
  '<p>Challenge the Dread Armada in open water. Board to take the ship. Sinking it unlocks the next hunt, and you can challenge it again.</p>'
 for(const k of hulls){
  const target=afloat(g,k),owned=target&&!target.faction
  const reason=owned?'In your fleet':target?'':current?'Finish the current hunt':requirement(g,k)||
   (g.ships.some(s=>s.kind===k)?'Wait for the wreck to sink':g.dock!=null?'Leave port to challenge':'')
  const title=target&&!owned?'Intercept · '+Math.round(dist(flagship(g),target))+' m':g.legends?.[k]?'Challenge again':'Challenge'
  html+='<div class="row"><span><b>'+classes[k].name+'</b><small>'+traits[k-20]+'</small></span>'+
    (reason?'<small>'+reason+'</small>':'<button data-do="hunt:'+k+'">'+title+'</button>')+'</div>'
 }
 html+='</details><details><summary>Sea citadels · Capture only</summary>'+
  '<p>Each admiral commands one unique hull. Disable the sails, silence the firing line and send several crews. A sunk citadel is lost for this voyage.</p>'
 for(const [k,spec] of classes.entries()){
  if(spec.role!=='citadel')continue
  const s=afloat(g,k)
  const reason=!s?'Lost at sea':!s.faction?'Captured':!hostile(g,s)?'At peace with '+houses[s.faction]:g.dock!=null?'Depart first':''
  const location=s?.faction&&g.ports[s.patrol]?' · '+g.ports[s.patrol].name:''
  const action=reason?'<small>'+reason+'</small>':'<button data-do="hunt:'+k+'">Intercept · '+Math.round(dist(flagship(g),s))+' m</button>'
  html+='<div class="row"><span><b>'+spec.name+'</b><small>'+spec.length+' m · '+spec.guns+' guns · '+spec.rows+' decks'+location+'</small></span>'+action+'</div>'
 }
 return html+'</details>'
}
export function patrolPanel(g){
 const f=flagship(g)
 const records=admirals.map(entry=>({entry,s:afloat(g,entry.kind)}))
 const captured=records.filter(r=>r.s&&!r.s.faction).length
 const state=record=>!record.s?3:!record.s.faction?2:hostile(g,record.s)?0:1
 records.sort((a,b)=>state(a)-state(b)||(a.s&&b.s?dist(f,a.s)-dist(f,b.s):0))
 const cards=records.map(({entry,s})=>{
  const {kind,type,post,hull,notes}=entry
  const area=s?.faction?g.ports[post]?.name:''
  const reason=!s?'Lost at sea':!s.faction?'In your fleet':!hostile(g,s)?'At peace · '+houses[s.faction]:
   g.dock!=null||g.link||g.shoreVisit!=null||g.launchAfloat?'Take the helm':''
  const action=reason?'<span class="hunt-state">'+reason+'</span>':
   '<button class="gold" data-do="hunt:'+kind+'" aria-label="Intercept '+hull.name+'">'+icon('compass')+' Intercept · '+Math.round(dist(f,s)).toLocaleString('en-US')+' m</button>'
  return '<section class="prize-entry"><div class="prize-hull">'+shipPlate(kind)+'</div>'+
   '<div><div class="cc-kicker">'+type+(area?' · '+area:'')+'</div><strong>'+hull.name+'</strong>'+
   '<small>'+hull.length+' m · '+hull.guns+' guns · '+hull.crew+' hands</small></div>'+
   '<small class="prize-advice">'+notes+'</small>'+action+'</section>'
 }).join('')
 return '<div class="prize-title"><strong>Roaming admirals</strong><b>'+captured+' / '+records.length+' taken</b></div>'+
  '<p>Board to claim a ship. Each sails once per voyage. A sunken hull is lost for good.</p><div class="prize-register">'+cards+'</div>'
}
function deepWater(g,f){
 for(const d of [420,500,595,710])for(let i=0;i<24;i++){
  const angle=Math.ceil(i/2)*(i%2?1:-1)*Math.PI/12
  const p=point({...f,a:f.a+angle},0,-d)
  if(!g.ports.some(o=>dist(o,p)<o.r+172)&&!g.ships.some(o=>dist(o,p)<o.length+82))return p
 }
}
// One living adversary or prize per class, including after save and reload.
export function challenge(g,k){
 const patrol=classes[k]?.role==='citadel'||classes[k]?.major
 if(!patrol&&!hulls.includes(k)||g.link||g.dock!=null||!active(flagship(g)))return 'Return to open water'
 const f=flagship(g)
 let s=afloat(g,k)
 if(s&&!s.faction)return 'Already in your fleet'
 if(patrol&&!s)return 'Lost at sea'
 if(patrol&&!hostile(g,s))return 'This fleet is at peace with you'
 if(!s){
  if(g.ships.some(o=>o.kind===k||o.legend&&o.faction&&active(o)))return 'Finish the current hunt'
  const reason=requirement(g,k)
  if(reason)return reason
  const at=deepWater(g,f)
  if(!at)return 'Sail into open water to start a hunt'
  s=spawn(g,k,at.x,at.z,5)
  s.legend=k;s.lair=at;s.personality=k===20?'Marksman':k===21?'Admiral':'Veteran'
  s.a=bearing(s,f)+(k===20?0:Math.PI/2);s.sail=.78;s.speed=5
  s.assault=k===20?6:8;s.musketeers=s.musketBerths
  s.deckOrder=k===20?'Nearest':'Guns'
  s.color=[0x14695d,0x9a243f,0x15396d][k-20]
 }
 if(!patrol&&!g.war.includes(5))g.war.push(5)
 g.target=s.id;g.fast=false
 g.course={name:classes[k].name,x:s.x,z:s.z,hunt:s.id}
 return 'Approaching '+classes[k].name+' · '+Math.round(dist(s,f))+' m'
}
export function finishHunt(g,s,won){
 if(!s.legend&&s.role!=='citadel'&&!s.major)return
 if(won&&s.legend)(g.legends??={})[s.kind]=true
 if(g.course?.hunt===s.id){g.course=null;g.fast=false}
 if(g.target===s.id)g.target=null
 delete s.legend;delete s.lair
}
