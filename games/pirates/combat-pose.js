import * as T from '../stonefall/three.module.js'
import {lowered} from './stance.js'
import {captainArm} from './tailor.js'
import {weaponModel,wearGear,sightHeight} from './gear.js'
import {bladePose,cut} from './fencing.js'
import {clamp} from './voyage.js'

const V=T.Vector3,down=new V(0,-1,0),forward=new V(0,0,-1)
const {sin,cos,PI}=Math
const refs=new WeakMap(),views=new WeakMap()
const smooth=t=>clamp(t)**2*(3-2*clamp(t))
const trailMaterial=new T.MeshBasicMaterial({color:0x91e7ff,transparent:true,opacity:.21,
 blending:T.AdditiveBlending,side:T.DoubleSide,depthWrite:false})
const brightMaterial=trailMaterial.clone()
brightMaterial.color.set(0xffbe45);brightMaterial.opacity=.38

// The ribbon uses blade samples rather than render frames, so a fast
// dagger sweep is visible even when frame updates are widely spaced.
function newTrail(){
 const geo=new T.BufferGeometry(),index=[]
 const points=new T.BufferAttribute(new Float32Array(11*6),3).setUsage(T.DynamicDrawUsage)
 for(let i=0;i<20;i+=2)index.push(i,i+1,i+2,i+2,i+1,i+3)
 geo.setAttribute('position',points);geo.setIndex(index)
 const mesh=new T.Mesh(geo,trailMaterial)
 mesh.visible=false;mesh.frustumCulled=false
 return mesh
}
function trail(mesh,a,f){
 mesh.visible=!!a?.weapon&&f>=.36&&f<.68
 if(!mesh.visible)return
 const attr=mesh.geometry.attributes.position
 mesh.material=a.counter||a.scale>=1.6?brightMaterial:trailMaterial
 const start=Math.max(.36,f-.105),end=Math.min(f,.58)
 for(let i=0;i<=10;i++){
  const [x,y,z,X,Y,Z]=bladePose(a,start+(end-start)*i/10)
  const k=.18+.82*i/10
  attr.setXYZ(i*2,X+(x-X)*k*.67,Y+(y-Y)*k*.67,Z+(z-Z)*k*.67)
  attr.setXYZ(i*2+1,X,Y,Z)
 }
 attr.needsUpdate=true
}
function mounted(group,h){
 let state=refs.get(group)
 if(!state){
  state={trail:newTrail()}
  refs.set(group,state);group.add(state.trail)
  group.addEventListener('removed',()=>state.trail.geometry.dispose())
 }
 if(state.weapon!==h.weapon){
  state.primary?.removeFromParent();state.second?.removeFromParent()
  const w=h.weapon
  state.weapon=w
  state.primary=weaponModel(w);group.add(state.primary)
  state.second=w.style==='dual'||w.style==='fist'?weaponModel(w):null
  if(state.second)group.add(state.second)
  if(w.type!=='melee'){
   const muzzle=new T.Object3D()
   state.primary.add(muzzle);muzzle.position.set(0,0,-w.barrel)
   group.userData.weaponMuzzle=muzzle
  }else delete group.userData.weaponMuzzle
 }
 return state
}
function gesture(h,t){
 const a=h.attack
 if(a?.weapon)return bladePose(a,h.phase)
 if(h.weapon.style==='fist'&&!h.charging){
  const y=h.guarding?1.54:1.31+.022*sin(5*t)
  return [-.18,y,-.32,-.18,y,-.49]
 }
 if(h.charging){
  const p=bladePose(cut(h),.2),k=smooth(h.held/.23)
  const rest=[-.28,1.07,-.37,-.49,1.16,-1.14]
  return p.map((v,i)=>rest[i]+k*(v-rest[i]))
 }
 const close=['axe','hammer','great'].includes(h.weapon.style)
 if(h.guarding||h.action==='guard')return close?
  [-.31,1.25,-.48,.45,1.75,-.52]:[-.36,1.12,-.49,.54,1.83,-.58]
 if(h.evade)return [-.49,.95,.04,-.9,.47,.48]
 if(h.weapon.style==='thrust')return [-.28,1.08,-.23,-.38,1.29,-1.68]
 const bob=.05*sin(t*10.9)*(h.move||0)
 return [-.34,.99+bob,-.26,-.53,1.32+bob,-1.18]
}
const hand=new V(),direction=new V(),chestInverse=new T.Matrix4()
function animateArms(b,which,reachGrip,p){
 // Arm IK is solved relative to the shirt, with the feet still planted
 // in the ship's own rolling deck space.
 hand.copy(p).applyMatrix4(chestInverse)
 reachGrip(b,which,hand)
}
function gunPose(model,h,t){
 const w=h.weapon,f=h.phase||0,short=w.type==='pistol'
 const reload=h.action==='reload'?sin(f*PI):0
 const recoil=h.action==='fire'?sin(Math.min(1,f*2.8)*PI):0
 const raise=h.action==='fire'?1:h.action==='aim'?smooth((h.aimTime||0)/.15+(h.pull?.65:0)):0
 const sway=sin(t*2.6)*.007*w.sway
 model.position.set(.28-.155*raise-.32*reload,1.06+.465*raise-.09*reload+sway,
  (short?-.51:-.36)+.11*recoil+.13*reload)
 model.rotation.set(.41*(1-raise)+raise*(.19*recoil-(h.pitch||0)+sway)+reload*.86,
  .91*(1-raise)*(1-reload),-.05-.26*reload,'YXZ')
}

export function combatPose(group,h,b,reachGrip,t){
 if(!h?.weapon)return
 const w=h.weapon,state=mounted(group,h),model=state.primary
 const stowed=!!(h.swing||h.swimming||h.climb?.p<1||h.mount||h.action==='repair'||h.action==='load')
 if(h.voyage)wearGear(h.voyage,group,stowed)
 const blade=w.type==='melee'||h.attack?.bayonet||h.guarding||h.charging
 model.visible=!stowed
 if(state.second)state.second.visible=!stowed
 for(const j of [13,15,16])b[j].scale.setScalar(.00001)
 trail(state.trail,h.attack,h.phase)
 if(stowed)return
 if(h.evade){
  const dip=sin(PI*h.evade.t)
  b[0].position.y-=.17*dip;b[1].rotation.x=-.49*dip
  b[9].rotation.x+=.41*dip;b[11].rotation.x-=.41*dip
 }else if(h.charging){
  const scale=smooth(h.held/.45),s=cut(h).side
  b[1].rotation.set(.1*scale,s*.62*scale,-s*.17*scale)
  b[2].rotation.y=-s*.47*scale;b[0].position.y-=.068*scale
 }else if(h.attack?.weapon){
  const a=h.attack,phase=h.phase
  b[1].rotation.set((a.bash?-.5:a.finisher?-.37:-.22)*sin(PI*phase),a.side*.59*cos(PI*smooth((phase-.25)/.44)),0)
  if(a.thrust)b[1].position.z=-.082*sin(PI*phase)
 }
 if(!h.attack?.thrust)b[1].position.z=0
 b[0].updateMatrix();b[1].updateMatrix()
 chestInverse.multiplyMatrices(b[0].matrix,b[1].matrix).invert()
 const draw=smooth((h.draw||0)/.21)
 if(!blade){
  gunPose(model,h,t)
  model.position.y-=lowered(h)+.27*draw;model.rotation.x-=.57*draw
  const right=new V(.014,-.074,.015).applyQuaternion(model.quaternion).add(model.position)
  const left=new V(-.015,-.072,w.type==='pistol'?-.042:-.28).applyQuaternion(model.quaternion).add(model.position)
  if(h.action==='reload'){
   const f=h.phase
   if(w.clip){
    // Keep the trigger hand planted while the other hand seats the clip.
    const feed=new V(0,-.142-w.capacity*.012,-.155).applyQuaternion(model.quaternion).add(model.position)
    const pickup=new V(-.24,.91-lowered(h),-.19).lerp(feed,smooth((f-.32)/.34))
    left.lerp(pickup,smooth(f/.32)*(1-smooth((f-.8)/.2)))
   }else{
    const paper=smooth(f/.12)*(1-smooth((f-.72)/.2))
    right.lerp(new V(.22,1-lowered(h)+sin(f*PI)*.61,-.31-.13*sin(f*PI*5)),paper)
   }
  }
  animateArms(b,6,reachGrip,right);animateArms(b,3,reachGrip,left)
 }else{
  const [x,y,z,X,Y,Z]=gesture(h,t)
  direction.set(X-x,Y-y,Z-z).normalize()
  model.position.set(x,y-draw*.17-lowered(h),z+draw*.2)
  model.quaternion.setFromUnitVectors(w.capacity?forward:down,direction)
  const grip=h.attack?.side===-1||h.charging&&cut(h).side===-1?6:3
  const two=w.style==='great'||w.id==='pike'||w.id==='spear'||w.weight>=5||w.capacity
  if(h.attack?.bash&&w.style!=='fist')model.rotation.set(.1,0,-1.51*h.attack.side)
  if(w.capacity)model.position.addScaledVector(direction,.205)
  animateArms(b,grip,reachGrip,model.position)
  if(two){
   const back=model.position.clone().addScaledVector(direction,w.reach>2?-.29:-.114)
   animateArms(b,grip===3?6:3,reachGrip,back)
  }
  if(state.second){
   if(w.style==='fist')state.second.position.set(grip===3?.18:-.18,h.guarding?1.54:1.32,-.29)
   else state.second.position.set(grip===3?.36:-.36,1.14,-.39)
   state.second.position.y-=lowered(h)
   state.second.rotation.set(1.61,.1,grip===3?.27:-.27)
   animateArms(b,grip===3?6:3,reachGrip,state.second.position)
  }
 }
}
function cameraRig(scene){
 const root=new T.Group()
 const {arm:sleeve,palm:fist}=captainArm()
 root.add(sleeve,fist);scene.add(root)
 const other=new T.Group(),offHand=fist.clone(),offArm=sleeve.clone()
 other.add(offArm,offHand);root.add(other)
 const rig={root,sleeve,fist,other,offHand,offArm}
 views.set(scene,rig)
 return rig
}
export function firstPersonWeapon(camera,scene,h,t){
 const visible=h?.weapon&&!(h.aiming&&h.weapon.scope&&!h.reload)&&!(h.climb?.p<1)&&!h.swimming&&!h.mount&&!h.stair&&!h.swing&&h.action!=='repair'&&h.action!=='load'
 let rig=views.get(scene)
 if(!visible){if(rig)rig.root.visible=false;return}
 if(!rig)rig=cameraRig(scene)
 const {root,fist,sleeve}=rig,w=h.weapon
 root.visible=true;root.position.copy(camera.position);root.quaternion.copy(camera.quaternion)
 if(rig.weapon!==w){
  rig.model?.removeFromParent();rig.model=weaponModel(w)
  root.add(rig.model);rig.weapon=w
  rig.second?.removeFromParent()
  rig.other.visible=w.style==='fist'||w.style==='dual'||w.type==='musket'
  if(rig.other.visible&&w.type!=='musket'){
   rig.second=weaponModel(w)
   rig.other.add(rig.second)
  }
 }
 const m=rig.model
 if(w.capacity&&!h.charging&&!h.guarding&&!h.attack){
  const aim=h.aiming&&!h.reload?smooth((h.aimTime||0)/.15):0
  const kick=h.action==='fire'?sin(clamp(h.phase*2.4)*PI):0
  const loading=h.action==='reload'?sin(h.phase*PI):0
  const d=w.type==='pistol'?.44:.37
  // Align both sights with the camera. Recoil comes back into the shoulder
  // and pivots around the bead so the muzzle never climbs over the target.
  const hip=1-aim,sway=hip*sin(t*2.6)*w.sway*.004
  const eye=sightHeight(w),rest=w.scope?.215:Math.max(.128,eye+.012)
  const rise=.046*kick
  m.position.set(.172*hip+.11*loading,-eye-(rest-eye)*hip+sway-rise*w.barrel,-d-.044+.056*kick)
  m.rotation.set(rise+.65*loading+sway,.29*hip-.58*loading,.29*loading,'YXZ')
 }else if(!h.attack&&!h.charging&&!h.guarding&&!h.evade&&w.style==='sword'){
  // Keep the broad face of the blade in the lower quarter of the view.
  const sway=.005*sin(t*2.7)+.012*sin(t*10.9)*(h.move||0)
  m.position.set(.268,-.224+sway,-.62)
  direction.set(-.72,.112+sway,-.82).normalize()
  m.quaternion.setFromUnitVectors(down,direction)
  m.rotateY(1.16)
 }else{
  const [x,y,z,X,Y,Z]=gesture(h,t)
  direction.set(X-x,Y-y,Z-z).normalize()
  m.position.set(-x*.58,(y-1.47)*.43,Math.min(-.35,z-.15))
  direction.x*=-1
  m.quaternion.setFromUnitVectors(w.capacity?forward:down,direction)
  if(h.attack?.bash&&w.style!=='fist')m.rotation.set(.1,0,-1.51*h.attack.side)
 }
 m.position.y-=h.draw||0
 fist.position.copy(m.position);fist.position.y-=w.capacity?.066:0
 fist.rotation.set(-.23,w.capacity?.19:.38,w.capacity?-.18:-1.53)
 const hand=rig.other.visible&&h.attack?.side===-1?-1:1
 forearm(sleeve,fist,hand)
 if(w.type==='musket'){
  rig.offHand.position.set(0,-.063,-Math.min(.43,w.barrel*.46)).applyQuaternion(m.quaternion).add(m.position)
  rig.offHand.rotation.set(0,0,1.58)
  forearm(rig.offArm,rig.offHand,-1)
 }else if(rig.other.visible){
  const punches=w.style==='fist'
  rig.second.position.set(-hand*.157,(h.guarding?-.048:-.116)-(h.draw||0)+.006*sin(t*4),-.426)
  rig.second.rotation.set(punches?1.47:-2.1,0,hand*(punches?.24:-.39))
  rig.offHand.position.copy(rig.second.position)
  forearm(rig.offArm,rig.offHand,-hand)
 }
}
function forearm(sleeve,fist,side){
 const elbow=new V(side*.43,-.26,-.08)
 sleeve.position.lerpVectors(fist.position,elbow,.5)
 direction.subVectors(elbow,fist.position)
 sleeve.scale.y=direction.length()/.34
 sleeve.quaternion.setFromUnitVectors(down,direction.normalize())
}
