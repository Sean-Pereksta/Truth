import * as T from '../stonefall/three.module.js'
import {makeLaunch,poseLaunch} from './launch-view.js'
import {dist} from './voyage.js'
import {count} from './shore-war.js'
import {boatFalls,seatPose,fallTime,fallPoint} from './boat-combat.js'
import {fallingGun} from './islands.js'

export function animateBanner(root,p,f,t){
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
 // A single instanced batch for the occupants, oars and guns.
 const parts=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.81}),96)
 parts.frustumCulled=false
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
function rowers(mesh,b,t){
 let n=0
 function block(x,y,z,w,h,d,tint,angle=0,tilt=0){
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d)
  dummy.rotation.set(0,angle,tilt);dummy.updateMatrix()
  mesh.setMatrixAt(n,dummy.matrix);mesh.setColorAt(n++,color.setHex(tint))
 }
 for(let i=0,n=count(b.team);i<n;i++){
  const {side,x,z,armed,stroke,lean,recoil,slot}=seatPose(b,i,t)
  block(x,.45,z-.18,.47,.24,.62,0x352d2a)
  block(x,.78,z+lean,.46,.58,.32,recoil?0xff6035:b.color)
  block(x,1.23,z+lean,.27,.33,.28,slot%2?0xb2724d:0xd69470)
  block(x,1.41,z+lean,.39,.114,.44,0x392e27)
  for(const arm of [-1,1])block(x+arm*.254,.84,z-.18+lean,.127,.15,.52,0xe4d9ba)
  if(armed)block(x+side*.24,.96,z-.47,.08,.08,1.35,0x433029)
  else{
   block(x+side*.94,.48,z-.37,2.16,.078,.074,0xb68754,side*stroke*.48,-side*.32)
   block(x+side*1.98*Math.cos(stroke*.48),.14,z-.37-stroke*.48,.55,.077,.23,0x804829,side*stroke*.48,-side*.32)
  }
 }
 mesh.count=n;mesh.instanceMatrix.needsUpdate=true
 if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
}
function fallingRower(v){
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),7)
 mesh.name='Sailor overboard'
 const skin=v.slot%2?0xb2724d:0xd69470
 let i=0
 function part(x,y,z,w,h,d,tint,tilt=0){
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,0,tilt)
  dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i++,color.setHex(tint))
 }
 part(0,0,0,.46,.58,.32,v.color)
 part(0,.45,0,.27,.33,.28,skin)
 part(0,.63,0,.39,.114,.44,0x392e27)
 for(const side of [-1,1]){
  part(side*.39,.09,0,.14,.63,.15,skin,-side*1.25)
  part(side*.13,-.48,-.12,.2,.54,.28,0x352d2a,side*.19)
 }
 return mesh
}
export function drawLandings(g,f,focus,height,model,range=430){
 for(const p of g.ports){
  if(!p.collapse?.length||dist(p,focus)>Math.max(g.graphics?.distance||960,400))continue
  const data=p.collapse
  const capacity=2**Math.ceil(Math.log2(data.length||1))
  const mesh=model(data,'rubble'+p.id,'fall'+capacity,()=>{
   const m=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.94}),capacity)
   m.frustumCulled=false;m.castShadow=true;m.receiveShadow=true
   return m
  })
  mesh.position.set(p.x,0,p.z)
  let n=0,k=0
  for(const r of data){
   const a=r.turn+(r.delay>0?.022*Math.sin(g.t*29+r.y):0)
   if(r.gun){
    const gun=model(r,'fallenGun'+p.id+'-'+k++,'battery',fallingGun)
    gun.position.set(p.x+r.x,r.y,p.z+r.z)
    gun.rotation.set(a,a*.45,a*.86)
    continue
   }
   dummy.position.set(r.x,r.y,r.z)
   dummy.scale.set(1.92*r.size,1.16*r.size,1.57*r.size)
   dummy.rotation.set(a,a*.41,a*.85);dummy.updateMatrix()
   mesh.setMatrixAt(n,dummy.matrix)
   mesh.setColorAt(n++,color.setHex(r.stone?(r.spin>0?0xbeaa8b:0x9b876c):0x845332))
  }
  mesh.count=n;mesh.instanceMatrix.needsUpdate=true
  if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
 }
 for(const b of g.cuttings||[]){
  if(b.dock||dist(b,focus)>range)continue
  const m=model(b,'boat'+b.id,'boat',tender)
  const y=b.lower?b.y:height(b.x,b.z)
  poseLaunch(m,{...b,y,surface:height,lowering:b.lower},g.t)
  m.userData.rowTime=g.t
  rowers(m.userData.rowers,b,g.t)
  climbLines(m,b)
 }
 for(const v of boatFalls(g)){
  if(dist(v,focus)>range+3)continue
  const m=model(v,v,'overboard',()=>fallingRower(v))
  const age=Math.min(1,(g.t-v.at)/fallTime)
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
