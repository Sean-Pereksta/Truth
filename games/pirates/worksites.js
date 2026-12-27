import {height} from './terrain.js'
import {projects,lotKey,phase} from './development.js'

// Build on the flanks of the sea wall, leaving the gate and landing
// lanes open. The high plinth extends down into the sloping shoreline.
export function addSites(p,lots,reserve=false){
 for(const [i,spec] of projects.entries()){
  if(!reserve&&!p.estates?.[i]&&p.project?.index!==i)continue
  const x=p.r*(i%2?1:-1)*(i<2?.315:.51),z=p.r*(i<2?.737:.696)
  const stage=p.project?.index===i?phase(p):3
  const base=Math.max(2.1,height(p,x,z))
  lots.push({key:lotKey(i),site:i,stage,x,z,w:i===1?5.8:8.1,d:5.9,base,
   h:spec.height*[.17,.7,1,1][stage],kind:i===1?'barracks':'warehouse',hp:spec.hp})
 }
}
export function waterfront(p,l,t,detail,flag){
 const {x,z,w,d,h,base:y,site:i,stage}=l
 const box=t.box.bind(t),tube=t.tube.bind(t),face=t.face.bind(t)
 const plank=0xa86935,oak=0x653824,tar=0x302832,cream=0xffecc2,stone=0xbea47d,trim=0x167067
 const roof=[0xc54b28,0x186569,0x2b6e71,0xb14b27][i]
 const loss=(p.buildingDamage?.[l.key]||0)/l.hp
 box(x,y*.5-1,z,w+.6,y+2,d+.56,stone)
 box(x,y+.09,z,w+.85,.23,d+.88,oak)
 if(loss>=1){
  for(let n=0;n<7;n++)box(x+Math.cos(n*2)*w*.34,y+.46,z+Math.sin(n*2)*2,1.53,.8,1.1,n%2?tar:stone)
  return
 }
 const top=y+h
 for(const a of [-1,1])for(const b of [-1,1]){
  const X=x+a*(w*.5-.2),Z=z+b*(d*.5-.2)
  box(X,y+h*.5,Z,.38,h,.38,oak)
  if(stage<3){
   box(X,y+h*.5+.64,Z,.22,h+1.68,.22,plank)
   tube([X,y+.2,Z],[x-a*(w*.5-.2),top,Z],.09,.09,plank,4)
  }
 }
 if(stage===0){
  for(let n=0;n<6;n++)box(x-w*.18,y+.32+n*.17,z+Math.sin(n)*.41,w*.48,.16,.4,plank)
  box(x+w*.28,y+.85,z,1.46,1.55,1.4,oak)
  return
 }
 if(stage===1){
  for(let n=1;n<=3;n++)box(x,y+n*h/3,z,w+.6,.18,d+.48,plank)
  return
 }
 const tower=i===1,H=tower?top-2.3:top
 box(x,(H+y)/2,z,w-.56,H-y,d-.42,i===3?0xe5b474:cream)
 box(x,H-.16,z,w+.33,.32,d+.3,oak)
 if(tower){
  box(x,H-.28,z,w+1,.46,d+1,tar)
  box(x,H-1.31,z,w-.35,1.45,d-.22,0xc24528)
  box(x,H+1,z,2.85,1.8,2.9,0xffb642)
  if(detail)for(const a of [-1,1])for(const b of [-1,1])box(x+a*2.15,H+1,z+b*2.18,.23,2.35,.23,oak)
 }
 for(const a of [-1,1]){
  const Z=z+a*(d/2+.42),X=x+a*(w/2+.54)
  if(loss<.5||a<0)face([x-w/2-.54,top,Z],[x+w/2+.54,top,Z],[x+w/2+.54,top+2,z],[x-w/2-.54,top+2,z],roof)
  face([X,top,z+d/2+.42],[X,top,z-d/2-.42],[X,top+2,z],null,cream)
  if(detail){
   box(x+a*w*.3,y+2.45,z+d*.5,1.12,1.72,.14,trim)
   if(!tower)box(x+a*w*.3,y+h-.94,z+d*.5,1.22,.98,.14,tar)
   box(x+a*w*.49,y+1.06,z,.32,2.11,1.4,tar)
  }
 }
 box(x,y+1.6,z+d*.5,i===2?3.67:1.84,3.08,.21,tar)
 if(stage<3||loss>.5)return
 if(tower||i===0)flag(x,top+1.72,z,tower?6.7:4.8)
 if(i===0)for(let k=-3;k<=3;k++){
  const left=x+k*.69
  face([left,y+3.15,z+d/2+1.48],[left+.7,y+3.15,z+d/2+1.48],[left+.7,y+4,z+d/2],[left,y+4,z+d/2],k%2?trim:cream)
 }
 if(i===2){
  const X=x-w*.4
  tube([X,y,z+2],[X,top+5,z+2],.21,.16,oak,6)
  tube([X,top+3,z+2],[X,top+4,z+8],.22,.18,plank,6)
  tube([X,top+4,z+8],[X,y+3,z+8],.057,.057,tar,4)
  box(X,y+2.5,z+8,1.36,1.2,1.33,plank)
 }
}
