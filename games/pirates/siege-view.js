import * as T from '../stonefall/three.module.js'
import {makePirate,poseSeat} from './crew.js'
import {makeLaunch,poseLaunch,sweeps} from './launch-view.js'
import {dist} from './voyage.js'
import {count} from './shore-war.js'
import {boatFalls,seatPose,fallTime,fallPoint} from './boat-combat.js'
import {risingSmoke} from './caldera.js'
import {floor} from './terrain.js'
import {pileOpacity} from './rubble.js'
import {fallingGun,fallingStones} from './islands.js'

export function animateBanner(root,p,f,t,wind=0){
 risingSmoke(root,t,wind)
 const banner=root.userData.colors
 const q=(p.battle?.hold||0)/10
 banner.position.y=banner.userData.top-6*(q<.4?q/.4:(1-q)/.6)
 banner.material.color.setHex(q>=.4?f.color:p.color)
 const pos=banner.geometry.attributes.position
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i)+2
  pos.setZ(i,x*.126*Math.sin(x*1.8-t*3.6))
 }
 pos.needsUpdate=true
}
function tender(){
 const model=makeLaunch(),{body,rig}=model.userData.launch
 rig.removeFromParent()
 const parts=new T.Group()
 const blades=sweeps()
 parts.name='Launch crew'
 parts.userData.seats=new Map()
 parts.userData.blades=blades
 parts.add(blades)
 body.add(parts)
 model.userData.rowers=parts
 return model
}
function climbLines(m,b){
 let lines=m.userData.climbLines
 if(!b.along){if(lines)lines.visible=false;return}
 if(!lines){
  lines=new T.InstancedMesh(new T.CylinderGeometry(.044,.044,1,5),new T.MeshLambertMaterial({color:0xd9b982}),2)
  lines.frustumCulled=false
  lines.name='Boarding ropes'
  m.add(lines)
  m.userData.climbLines=lines
 }
 lines.visible=true
 const rise=b.along.deck+.44-m.position.y
 for(const i of [0,1]){
  dummy.position.set(-b.flank*1.21,.45+rise*.5,i?.48:-.48)
  dummy.rotation.set(0,0,b.flank*Math.atan2(1.46,rise))
  dummy.scale.set(1,Math.hypot(rise,1.46),1)
  dummy.updateMatrix()
  lines.setMatrixAt(i,dummy.matrix)
 }
 lines.instanceMatrix.needsUpdate=true
}
const dummy=new T.Object3D(),color=new T.Color()
const shaft=new T.Vector3(),handle=new T.Vector3(0,1,0)
function rowers(group,b,t,horizon){
 if(horizon)group.updateWorldMatrix(true,false)
 const {seats,blades}=group.userData
 const phase=b.speed?Math.cos(t*4.8+b.id):1
 let n=0
 for(const actor of seats.values())actor.visible=false
 for(let i=0,total=count(b.team);i<total;i++){
  const seat=seatPose(b,i,t)
  const {side,x,z,slot,stroke,armed}=seat
  const distant=horizon?.seat(group,b,seat)
  if(!distant){
   let actor=seats.get(slot)
   if(!actor){
    actor=makePirate(b.color??0x226570,false,(slot*5+b.id)%6,true,armed)
    actor.name='Thwart '+(slot+1)
    actor.userData.slot=slot
    seats.set(slot,actor)
    group.add(actor)
   }
   actor.visible=true
   actor.position.set(x,0,z)
   actor.rotation.y=0
  }
  if(!armed){
   const yaw=.51*stroke
   shaft.set(side*Math.cos(yaw),-.313+.124*phase,-Math.sin(yaw)).normalize()
   dummy.position.set(x+side*.397,.648,z-.294)
   dummy.quaternion.setFromUnitVectors(handle,shaft)
   dummy.scale.setScalar(1);dummy.updateMatrix()
   blades.setMatrixAt(n++,dummy.matrix)
  }
  if(!distant)poseSeat(seats.get(slot),t,seat,shaft)
 }
 blades.count=n
 blades.visible=!!n
 blades.instanceMatrix.needsUpdate=true
}
function fallingRower(v){
 const group=new T.Group()
 group.name='Sailor overboard'
 const actor=makePirate(v.color??0x226570,false,v.variant??v.slot,true,!!v.armed)
 actor.position.y=-.859
 group.add(actor)
 return group
}
// A soft contact patch ties the bouncing chunks to the local slope, even
// when a distant battery lies outside the flagship's moving shadow map.
let contactMap
const normal=new T.Vector3(),vertical=new T.Vector3(0,1,0)
function patches(capacity){
 if(!contactMap){
  const bytes=new Uint8Array(32*32*4)
  for(let i=0;i<1024;i++){
   const x=(i%32-15.5)/16,y=((i>>5)-15.5)/16
   bytes.set([38,19,26,Math.round(146*Math.max(0,1-x*x-y*y)**2)],i*4)
  }
  contactMap=new T.DataTexture(bytes,32,32)
  contactMap.minFilter=contactMap.magFilter=T.LinearFilter
  contactMap.needsUpdate=true
 }
 const m=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
   new T.MeshBasicMaterial({map:contactMap,transparent:true,depthWrite:false,polygonOffset:true,
   polygonOffsetFactor:-2,polygonOffsetUnits:-2}),capacity)
 m.frustumCulled=false
 return m
}
function contactPatch(p,r,patch,count){
 const x=r.x,z=r.z,y=floor(p,x,z)
 const h=Math.max(0,r.y-y-(r.bed??.66))
 if(h>2.8)return count
 const dx=floor(p,x+.32,z)-floor(p,x-.32,z)
 const dz=floor(p,x,z+.32)-floor(p,x,z-.32)
 const size=(3.87-.93*h)*(r.size??1)
 normal.set(-dx,.64,-dz).normalize()
 dummy.position.set(x,y+.043,z)
 dummy.quaternion.setFromUnitVectors(vertical,normal)
 dummy.scale.set(size,1,size)
 dummy.updateMatrix();patch.setMatrixAt(count,dummy.matrix)
 return count+1
}
function fadeBlock(mesh,opacity){
 const m=mesh.material
 m.opacity=opacity
 if(m.transparent!==(opacity<1)){
  m.transparent=opacity<1
  m.needsUpdate=true
 }
 mesh.castShadow=opacity>.41
}
export function drawLandings(g,f,focus,height,model,range=430,horizon,aimed){
 for(const p of g.ports){
  if(!(p.collapse?.length||p.rubble?.length)||dist(p,focus)>Math.max(g.graphics?.distance||960,400))continue
  const opacity=pileOpacity(p)
  const count=(p.collapse?.length||0)+(p.rubble?.length||0)
  const capacity=Math.max(32,2**Math.ceil(Math.log2(count)))
  const mesh=model(p,'rubble'+p.id,'fall'+capacity,()=>{
   const m=fallingStones(capacity)
   m.frustumCulled=false;m.castShadow=true;m.receiveShadow=true
   return m
  })
  mesh.position.set(p.x,0,p.z)
  const shade=model(p,'grounding'+p.id,'shadow'+capacity,()=>patches(capacity))
  shade.position.copy(mesh.position)
  shade.material.opacity=opacity
  let n=0,k=0,patch=0
  fadeBlock(mesh,opacity)
  for(const data of [p.collapse,p.rubble])if(data)for(const r of data){
   patch=contactPatch(p,r,shade,patch)
   const a=r.turn+(r.delay>0?.022*Math.sin(g.t*29+r.y):0)
   if(r.gun){
    const gun=model(r,'fallenGun'+p.id+'-'+k++,'battery',fallingGun)
    gun.position.set(p.x+r.x,r.y+(r.bed||data===p.collapse?0:.4),p.z+r.z)
    gun.rotation.set(a,r.yaw??a*.45,r.tilt??a*.86)
    fadeBlock(gun.children[0],opacity)
    continue
   }
   const size=r.size??.79
   dummy.position.set(r.x,r.y+(r.bed||data===p.collapse?0:.38),r.z)
   dummy.scale.set(1.92*size,1.16*size,1.57*size)
   dummy.rotation.set(a,r.yaw??a*.41,r.tilt??a*.85);dummy.updateMatrix()
   mesh.setMatrixAt(n,dummy.matrix)
   mesh.setColorAt(n++,color.setHex(r.stone?r.tint??(r.spin>0?0xe2c292:0xbaa688):0x845332))
  }
  shade.count=patch;shade.instanceMatrix.needsUpdate=true
  mesh.count=n;mesh.instanceMatrix.needsUpdate=true
  if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
 }
 for(const b of g.cuttings||[]){
  const d=dist(b,focus)
  if(b.dock||d>range)continue
  const m=model(b,'boat'+b.id,'boat',tender)
  const y=b.lower?b.y:height(b.x,b.z)
  poseLaunch(m,{...b,y,surface:height,lowering:b.lower},g.t)
  m.userData.rowTime=g.t
  rowers(m.userData.rowers,b,g.t,d>52&&!aimed?.(b,d,6)?horizon:null)
  climbLines(m,b)
 }
 for(const v of boatFalls(g)){
  if(dist(v,focus)>range+3)continue
  const m=model(v,v,'overboard',()=>fallingRower(v))
  const age=Math.min(1,(g.t-v.at)/fallTime)
  poseSeat(m.children[0],g.t,{slot:v.slot,armed:v.armed,side:v.side,stroke:0,lean:(1-age)*.16,recoil:1-age},shaft,age)
  m.position.copy(fallPoint(v,age,height))
  m.rotation.set(-age*.8,v.a,-v.side*age*2.42,'YXZ')
 }
 const p=g.ports[g.dock]
 if(!p?.battle)return
 const deck=f.deck,dy=deck-2.15
 const plank=model(p.battle,'gangway','pier',()=>new T.Mesh(new T.BoxGeometry(2.75,.17,Math.hypot(5,dy)),new T.MeshStandardMaterial({color:0x896143})))
 plank.position.set(p.x,deck-dy*.5-.09,p.z+p.r+26.5)
 plank.rotation.x=-Math.atan2(dy,5)
}
