import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Raycaster,Scene,Vector3} from '../stonefall/three.module.js'
import {catalog} from './armory.js'
import {firstPersonWeapon} from './combat-pose.js'
import {weaponModel} from './gear.js'
import {gunCamera,renderOrdnance} from './gunview.js'
import {patterns} from './mounts.js'
import {spawn} from './voyage.js'

// Inspect actual triangles, including lock, stock, sleeves and supporting hand.
// The inner circle is roughly 12 pixels across at 720p and a 27 degree FOV.
const camera=new PerspectiveCamera(27,16/9,.06,2500),ray=new Raycaster()
function clear(root,label,radius=.004){
 camera.updateMatrixWorld()
 root.updateMatrixWorld(true)
 const meshes=[]
 root.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
 for(let i=-1;i<8;i++){
  const r=i<0?0:radius,a=i*Math.PI/4
  ray.set(camera.position,new Vector3(r*Math.cos(a),r*Math.sin(a),-1).normalize().applyQuaternion(camera.quaternion))
  ray.near=camera.near
  assert.equal(ray.intersectObjects(meshes,false).length,0,label+' ray '+i)
 }
}
test('Every firearm leaves the aim point clear during raise, sway and recoil',()=>{
 const scene=new Scene()
 for(const weapon of Object.values(catalog).filter(w=>w.capacity)){
  // Equipment can be cached on the captain's back before it is drawn.
  weaponModel(weapon,true)
  const h={weapon,aiming:false,action:'musket'}
  firstPersonWeapon(camera,scene,h,.6)
  clear(scene,weapon.name+' at rest')
  h.aiming=true;h.action='aim'
  for(const aimTime of [0,.05,.1,.15,.45]){
   h.aimTime=aimTime
   firstPersonWeapon(camera,scene,h,.6)
   clear(scene,weapon.name+' raise '+aimTime)
  }
  if(weapon.scope){
   assert.equal(scene.children[0].visible,false)
   continue
  }
  const model=scene.getObjectByName(weapon.name)
  assert.ok(model?.visible)
  // A hidden or lowered gun alone would pass the clearance check. Require
  // the two shoulders to bracket the ray, with the front bead underneath.
  const depth=-model.position.z
  for(const side of [-1,1]){
   ray.set(camera.position,new Vector3(side*.018,0,-depth-.105).normalize())
   assert.ok(ray.intersectObject(model,true).length,weapon.name+' rear notch')
  }
  ray.set(camera.position,new Vector3(0,-.018,-depth-weapon.barrel*(weapon.pellets>1?.977:.9)).normalize())
  const bead=ray.intersectObject(model,true)[0]
  assert.ok(bead?.distance>depth+weapon.barrel*.8,weapon.name+' front bead')
  for(const time of [.6,1.8]){
   for(const phase of [0,.1,.21,.35]){
    Object.assign(h,{action:'fire',phase})
    firstPersonWeapon(camera,scene,h,time)
    clear(scene,weapon.name+' recoil '+phase)
   }
  }
 }
})
test('Mounted sights clear the barrel at both ends of the elevation range',()=>{
 for(const type of Object.keys(patterns)){
  const s=spawn({ships:[],serial:0},type==='siege'?20:10,0,0)
  const root=s.view=new Group()
  root.rotation.set(.06,.34,-.12)
  const v={type,id:'top0',manual:true,x:0,z:0,yaw:.8,base:.8,height:type==='siege'?2.08:type==='gatling'?1.58:1.36,damage:0,ready:0}
  s.topGuns=[v]
  const elevations=type==='mortar'?[.46,.87,1.34]:[['light','heavy','repeater','gatling'].includes(type)?-1.12:-.29,0,.54]
  for(const elevation of elevations){
   v.elevation=elevation
   renderOrdnance(root,s,1,2)
   gunCamera(camera,{host:s,mount:v},{precision:true})
   clear(root,type+' at '+elevation)
  }
 }
})
