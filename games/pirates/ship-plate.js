import {firstAdmiral,admirals} from './prize-fleet.js'
// Baked from the in-game hulls at outfit quality. Each cell uses a
// transparent ground so the yard and the log can share a single atlas.
const cell=(i,cols,rows)=>'background-position:'+(i%cols)*100/(cols-1)+'% '+Math.floor(i/cols)*100/(rows-1)+'%'
export function shipPlate(i){
 if(!Number.isInteger(i)||i<0||i>=firstAdmiral+admirals.length)return ''
 if(i>=firstAdmiral)return '<i aria-hidden="true" class="ship-plate admiral" style="'+cell(i-firstAdmiral,4,3)+'"></i>'
 return '<i aria-hidden="true" class="ship-plate" style="'+cell(i,5,7)+'"></i>'
}
const art=['swords','captain','scroll','island','anchor','skull','log','flags','mallet','fort','crown','yard','gun','sails','plans','coins']
const equipment=['blade','pistol','musket','coat','helm','map','water','ammo','spyglass','powder','boat','chest','wood','canvas','compass','hook']
export function badge(name){
 const i=art.indexOf(name)
 if(i<0){
  const j=equipment.indexOf(name)
  return j<0?'':'<i class="medallion article-icon" aria-hidden="true" style="'+cell(j,4,4)+'"></i>'
 }
 return '<i class="medallion" aria-hidden="true" style="'+cell(i,4,4)+'"></i>'
}
export const islandArt=p=>({0:0,3:1,4:2,5:3,6:4})[p.id]??([1,4,6].includes(p.region)?[0,1,0,0,6,0,4][p.region]:[7,3,8,5,6,0,2][p.id%7])
export function portBadge(p){
 return '<i class="port-badge" aria-hidden="true" style="'+cell(islandArt(p),3,3)+'"></i>'
}
