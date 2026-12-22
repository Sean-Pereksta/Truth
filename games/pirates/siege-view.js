import * as T from '../stonefall/three.module.js'
import {makeLaunch,poseLaunch} from './launch-view.js'
import {dist} from './voyage.js'
import {count} from './shore-war.js'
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
 const parts=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.81}),80)
 parts.frustumCulled=false
 body.add(parts)
 model.userData.rowers=parts
 return model
}
const dummy=new T.Object3D(),color=new T.Color()
function rowers(mesh,b,t){
 let n=0
 function block(x,y,z,w,h,d,tint,angle=0,tilt=0){
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d)
  dummy.rotation.set(0,angle,tilt);dummy.updateMatrix()
  mesh.setMatrixAt(n,dummy.matrix);mesh.setColorAt(n++,color.setHex(tint))
 }
 for(let i=0;i<count(b.team);i++){
  const side=i%2?1:-1,x=side*.39,z=(Math.floor(i/2)-1.5)*.95
  const armed=i<b.team.musketeers,stroke=b.speed?Math.sin(t*4.8+b.id):0
  const lean=armed?0:stroke*.13
  block(x,.45,z-.18,.47,.24,.62,0x352d2a)
  block(x,.78,z+lean,.46,.58,.32,b.color)
  block(x,1.23,z+lean,.27,.33,.28,i%2?0xb2724d:0xd69470)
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
export function drawLandings(g,f,focus,height,model){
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
  if(b.dock||dist(b,focus)>430)continue
  const m=model(b,'boat'+b.id,'boat',tender)
  const y=b.lower?b.y:height(b.x,b.z)
  poseLaunch(m,{...b,y,surface:height,lowering:b.lower},g.t)
  rowers(m.userData.rowers,b,g.t)
 }
 const p=g.ports[g.dock]
 if(!p?.battle)return
 const deck=f.deck,dy=deck-2.15
 const plank=model(p.battle,'gangway','pier',()=>new T.Mesh(new T.BoxGeometry(2.75,.17,Math.hypot(5,dy)),new T.MeshStandardMaterial({color:0x896143})))
 plank.position.set(p.x,deck-dy*.5-.09,p.z+p.r+26.5)
 plank.rotation.x=-Math.atan2(dy,5)
}
