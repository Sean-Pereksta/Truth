import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../stonefall/three.module.js'
import {makePirate,pose} from './crew.js'
import {watchDraw} from './watch-draw.js'

function crew(){
 const scene=new T.Scene(),ship=new T.Group()
 ship.rotation.set(.064,1.79,.18,'YXZ')
 ship.position.set(4582,3.4,-2618)
 scene.add(ship)
 const team=Array.from({length:11},(_,i)=>{
  const a=makePirate(0x12767b,i===2,i,true,i>6,1,null,'profile')
  a.position.set(i-4,7,i*2-7)
  a.rotation.y=i%2?-1.2:1.46
  a.scale.setScalar(.94+i*.015)
  pose(a,i*.31,.82,i%2?'sail':'load')
  ship.add(a)
  return a.children[0]
 })
 scene.updateMatrixWorld()
 return {scene,team,ship}
}
test('A joined watch preserves each moving bone, weighted seam and muzzle in world space through a turn',()=>{
 const {scene,team,ship}=crew()
 const batch=watchDraw(scene)
 const hidden=[]
 const draw=()=>{
  team.forEach(batch.collect)
  const m=batch.prepare(hidden)
  assert.equal(hidden.length,m?team.length:0)
  for(const node of hidden.splice(0))node.visible=true
  batch.finish()
  return m
 }
 assert.equal(draw(),undefined)
 const group=draw()
 assert.ok(group.isSkinnedMesh&&group.castShadow&&!group.visible)
 assert.equal(group.geometry.index.count,team.reduce((n,m)=>n+m.geometry.index.count,0))
 const p=new T.Vector3(),q=p.clone()
 for(let j=0;j<5;j++){
  ship.rotation.y+=.2
  team.forEach((m,i)=>pose(m.parent,j+i*.13,.65,'idle'))
  scene.updateMatrixWorld()
  assert.equal(draw(),group)
  let start=0
  for(const m of team){
   const n=m.geometry.attributes.position.count
   for(let i=0;i<n;i+=5){
    m.getVertexPosition(i,p).applyMatrix4(m.matrixWorld)
    group.getVertexPosition(start+i,q).applyMatrix4(group.matrixWorld)
    assert.ok(p.distanceTo(q)<.00001)
   }
   start+=n
  }
 }
})
test('A lost sailor or changed outfit immediately retires the old draw without hiding survivors',()=>{
 const {scene,team}=crew(),batch=watchDraw(scene),hidden=[]
 function pass(){
  team.forEach(batch.collect)
  const group=batch.prepare(hidden)
  for(const m of hidden.splice(0))m.visible=true
  batch.finish()
  return group
 }
 pass()
 const a=pass()
 let disposed=0
 a.geometry.addEventListener('dispose',()=>disposed++)
 team.pop()
 assert.ok(!pass()&&!a.parent)
 assert.equal(disposed,1)
 assert.ok(team.every(m=>m.visible))
 const b=pass()
 team[0].geometry=team[1].geometry
 assert.ok(!pass()&&!b.parent)
 const c=pass()
 batch.prepare(hidden)
 assert.ok(!c.parent)
 assert.equal(scene.children.length,1)
})
