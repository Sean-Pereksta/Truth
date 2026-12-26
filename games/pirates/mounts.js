import {admiral} from './prize-fleet.js'
import {hullHalf} from './ship.js'
import {clamp,active,dist,visitingPort} from './voyage.js'
import {dutyCounts} from './duties.js'
import {repairScenery,repairSection,sceneryCost} from './scenery.js'
import {Vector3} from '../stonefall/three.module.js'

// Mount coordinates are ship-local. An angle of zero points straight forward.
// Rack order also defines the number keys available at each station.
const mount=(name,arc,reload,speed,power,rack,length=1.25)=>
 ({name,arc:Math.PI,autoArc:arc*Math.PI/360,reload,speed,power,rack,length})
export const patterns={
 light:mount('Light swivel',270,3.5,66,.48,[2,9,0],.96),
 heavy:mount('Heavy swivel',180,4.8,75,.78,[2,9,0,10]),
 bow:mount('Bow chaser',70,6,109,.93,[0,1,6,7],1.7),
 stern:mount('Stern chaser',70,5.5,98,.84,[1,0,6,3],1.52),
 deck:mount('Deck cannon',112,6,88,1,[0,1,2,3,4,5],1.43),
 long:mount('Long cannon',84,8,116,1.18,[7,0,1,5],1.91),
 grape:mount('Grapeshot cannon',180,4.1,73,.65,[2,9,10]),
 fire:mount('Incendiary cannon',90,8,79,.85,[3,5,0]),
 mortar:mount('Mortar',360,10,62,1.35,[8,5,10],.82),
 carronade:mount('Heavy carronade',104,7,64,1.67,[4,2,9,5],1.08),
 chain:mount('Chain cannon',90,6,86,1,[1,6,0]),
 repeater:mount('Repeating swivel',180,1.6,64,.42,[2,9,0],.95),
 gatling:{...mount('Tempest Gatling',240,6.5,215,.01,[0,2],1.68),drum:48,cycle:.11},
 siege:mount('Kraken siege cannon',56,11,123,3.2,[7],6.05)
}
const batteries=[0,1,1,2,4,4,4,4,8,6,8,10,10,12,12,14,16,16,18,20,0,20,20]
const swivels=  [1,2,2,2,4,4,4,4,6,4,6, 8, 8, 8,10,10,10,12,12,12,0,12,12]
const up=new Vector3(0,1,0)
export function gunLine(s,v){
 const spec=patterns[v.type]
 const pivot=new Vector3(v.x,s.deck+(v.height||1.36),v.z)
 const dir=new Vector3(-Math.sin(v.yaw)*Math.cos(v.elevation),Math.sin(v.elevation),
  -Math.cos(v.yaw)*Math.cos(v.elevation))
 if(s.view){
  pivot.applyMatrix4(s.view.matrixWorld)
  dir.transformDirection(s.view.matrixWorld)
 }else{
  pivot.applyAxisAngle(up,s.a).add(new Vector3(s.x,0,s.z))
  dir.applyAxisAngle(up,s.a)
 }
 const muzzle=pivot.clone().addScaledVector(dir,spec.length+.02)
 return {pivot,dir,muzzle}
}
export function gunnerPost(v){
 const d=v.type==='siege'?3.46:.99
 return {x:v.x+d*Math.sin(v.yaw),z:v.z+d*Math.cos(v.yaw)}
}
// Keep a clear stretch for the ropes beside the companionway and at the waist.
// The two innermost swivels are trained diagonally across the weather deck.
export function deckGuns(s){
 if(s.topGuns)return s.topGuns
 if(!s.deck||s.kind==null)return []
 const special=admiral(s)
 const list=s.topGuns=[],n=special?.battery??(s.role?({raider:2,galley:2,gunship:0,citadel:20})[s.role]:batteries[s.kind]),
  v=special?.swivels??(s.role?({raider:2,galley:4,gunship:2,citadel:12})[s.role]:swivels[s.kind])
 if(s.kind===20){
  list.push({id:'top0',type:'siege',x:0,z:-.425*s.length,width:2.8,depth:5.3,height:2.08,
   base:0,yaw:0,elevation:-.012,load:0,ready:0,damage:0})
  return list
 }
 function add(type,side,at,base,defence=false){
  const z=at*s.length,inset=defence?Math.min(1.47,s.beam*.14):.44
  const x=side*(hullHalf(s,z)-inset)
  list.push({id:'top'+list.length,x,z,type,base,defence,yaw:base,
   elevation:type==='mortar'?.87:defence?-.023:.025,
   load:0,ready:0,damage:0})
 }
 for(const side of [-1,1]){
  const count=Math.floor((v+(side===1?1:0))/2)
  const normal=-side*Math.PI/2
  if(count)add((s.role?s.role==='citadel'||s.major:s.kind>=17)?'repeater':'light',side,.166,side*.65,true)
  if(count>=2)add('heavy',side,-.245,normal)
  if(count>=3)add('grape',side,.351,normal)
  if(count>=4)add('light',side,-.143,normal)
  if(count>=5)add('heavy',side,.275,normal)
  if(count>=6)add('repeater',side,-.031,normal)
  // Chasers need a clear firing sector off the ends of the keel.
  if(n>=2||n&&side===1)add('bow',side,-.302,0)
  if(n>=4)add('stern',side,.44,Math.PI)
  const bores=['deck','chain','long','carronade','fire','mortar','long','carronade']
  const spacing=[-.059,.034,.308,-.222,.197,-.167,.245,.08]
  for(let i=0;i<n/2-2;i++){
   const type=special?.pattern[i]??(side===1&&i===1?'fire':side===1&&i===2?'carronade':bores[i])
   add(type,side,spacing[i],normal)
  }
 }
 return list
}
// Replace the waist swivel on the chosen rail. Keeping the same record means
// the gunner, collision box, damage, vacancy and save all refer to one post.
export const gatlingPrice=24000,incendiaryPrice=60000
const incendiaryRack=[...patterns.gatling.rack,3]
// Keep solid and scatter in the same slots after upgrading. Check the rack
// again when firing so a stale save cannot put fire rounds in a standard gun.
export const rackFor=v=>v.type==='gatling'&&v.incendiary===true?incendiaryRack:patterns[v.type].rack
export function loadedAmmo(v){
 const rack=rackFor(v)
 return rack[v.load]??rack[0]
}
export const swivel=(s,side)=>deckGuns(s).find(v=>Math.sign(v.x)===side&&(v.defence||v.type==='gatling'))
function yardError(g,s,side){
 const p=visitingPort(g)
 if(!p||!s||!g.ships.includes(s)||s.faction||!active(s)||s.moored||s.detached||g.captains&&s.owner!==g.seat||
   s.id!==g.flag&&dist(p,s)>=p.r+115)return 'Bring your ship to a friendly yard'
 if(side!==-1&&side!==1)return 'Choose a rail'
}
export function fitIncendiary(g,s,side){
 const error=yardError(g,s,side)
 if(error)return error
 const v=swivel(s,side)
 if(v?.type!=='gatling')return 'Rig a Gatling on this rail first'
 if(v.incendiary)return 'Incendiary feed already fitted'
 if(v.damage>=1||v.manual)return 'Repair or leave the gun before refitting'
 if(g.gold<incendiaryPrice)return 'Need '+incendiaryPrice.toLocaleString('en-US')+' gold per feed'
 g.gold-=incendiaryPrice
 v.incendiary=true
 v.load=0
 return (side<0?'Port':'Starboard')+' incendiary feed fitted · Select shot 3 to use it'
}
export function fitGatling(g,s,side){
 const error=yardError(g,s,side)
 if(error)return error
 const v=swivel(s,side)
 if(!v||v.type==='gatling'||v.manual)return 'No free swivel on this rail'
 if(v.damage>=1)return 'Repair the swivel first'
 if(g.gold<gatlingPrice)return 'Need 24,000 gold per gun'
 g.gold-=gatlingPrice
 const yaw=-side*Math.PI/2
 // Raise the trunnions so a depressed shot clears the waist rail.
 Object.assign(v,{type:'gatling',height:1.58,defence:false,base:yaw,yaw,load:0,elevation:0,
  incendiary:false,rounds:patterns.gatling.drum,empty:false,ready:g.t,volley:0})
 return 'Tempest Gatling rigged · '+(side<0?'Port':'Starboard')+' waist · Hold fire to crank'
}
export function assigned(s,v,t){
 if(!s.crew||s.split||s.detachedMarks||v.damage>=1||s.sinking||v.manual||t<(v.relief||0))return false
 const i=Number(v.id.slice(3)),n=s.topGuns.length
 // Reduced watches cover both rails, starting with anti-boarding stations.
 const {free}=dutyCounts(s)
 return free>0&&(2*(i%Math.ceil(n/2))+(i>=Math.ceil(n/2)?1:0))<Math.max(1,Math.floor(free*.26))
}
// When an enemy deck is rendered, only a live, visible gunner at this
// fitting can fire. At distance the same roster assignment is authoritative.
export function operated(s,v,t){
 if(!assigned(s,v,t))return false
 return !s.faction||!s.view||!s.gunWatch||s.gunWatch.some(u=>u.mount===v&&u.hp>0&&u.actor.visible)
}
export function gunState(s,id){
 const states=s.batteries??={}
 return states[id]??={damage:0,ready:0}
}
export function partsCost(s){
 const sum=a=>a.reduce((x,y)=>x+y,0)
 return sceneryCost(s)+Math.ceil(10*sum(Object.values(s.parts||{}))+6*sum([...(s.topGuns||[]),
  ...Object.values(s.batteries||{})].map(v=>v.damage||0)))
}
export function refitGuns(s){
 delete s.parts
 delete s.carpentry
 repairScenery(s)
 for(const gun of [...Object.values(s.batteries||{}),...(s.topGuns||[])])gun.damage=0
}
// Repair the highest priority failed part first. Breach crews have first
// claim on the ship's stock, then one timber rebuilds one assembly.
export function mendParts(g,s,dt){
 if((s.order!=='Repair'&&!s.assignments?.repair)||!s.crew||(!s.faction&&!(g.wood>0)))return
 const {split,repair,free}=dutyCounts(s)
 if(split?!repair:!free)return
 // Each leak takes up to three carpenters. Spare hands can restore
 // the helm or pumps even during flooding. Cosmetic work still waits.
 const open=s.holes.reduce((n,h)=>n+!h.patched,s.fires?.length||0)
 const spare=split?Math.max(0,repair-3*open):0
 const urgent=['rudder','wheel','pumps'].find(k=>s.parts?.[k]>=.45)
 if(open&&(!urgent||!spare))return
 const key=urgent||Object.keys(s.parts||{}).find(k=>s.parts[k]>0)
 const gun=!key&&((s.topGuns||[]).find(v=>v.damage>0)||Object.values(s.batteries||{}).find(v=>v.damage>0))
 if(!key&&!gun&&!s.sceneryDamage)return
 const id=key||(gun?'gun':'scenery')
 if(s.carpentry?.id!==id)s.carpentry={id,work:0}
 s.carpentry.work+=dt*(split?clamp((open?spare:repair)/6,.15,1.5):clamp(free/12,.2,1))
 if(s.carpentry.work<6)return
 if(key)s.parts[key]=0
 else if(gun)gun.damage=0
 else if(!repairSection(s))return
 if(!s.faction)g.wood--
 delete s.carpentry
}
