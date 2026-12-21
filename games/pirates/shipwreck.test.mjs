import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from '../stonefall/three.module.js'
import {spawn} from './voyage.js'
import {makeShip,updateShip} from './ship.js'

// Node has no drawing surface. Keep the real ship builder, mesh transforms
// and material maps, substituting only the offscreen texture paint calls.
function canvasStub(){
 const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})})
 return {getContext:()=>ctx}
}
test('A ram splits both detailed and distant geometry once in the rolling ship frame',()=>{
 const previous=globalThis.document
 globalThis.document={createElement:canvasStub}
 try{
  for(const level of [0,1,2]){
   const s=spawn({ships:[],serial:0},0,20,40,3)
   const group=makeShip(s,level),scene=new Group()
   scene.add(group)
   group.position.set(20,0,40);group.rotation.set(.08,.83,-.11)
   s.sinking=.1
   updateShip(group,s,10,1)
   assert.equal(group.userData.wreck,undefined)
   s.split=true;s.splitSide=1
   updateShip(group,s,10,1)
   const {bow,stern,debris}=group.userData.wreck
   assert.ok(debris.visible)
   for(const [half,dir] of [[bow,-1],[stern,1]]){
    assert.ok(half.getObjectByName('Broken frames'))
    let masks=0
    for(const m of half.children){
     if(m.name==='Broken frames')continue
     const {position,uv,uv1}=m.geometry.attributes
     if(uv1){masks++;assert.equal(position.count,uv1.count)}
     assert.equal(position.count,uv.count)
     for(let i=0;i<position.count;i++)assert.ok(dir*position.getZ(i)>-1e-6)
    }
    if(level)assert.equal(masks,2)
   }
   const first=bow.position.distanceTo(stern.position)
   s.sinking=3
   group.position.set(65,-2,48);group.rotation.y=-1.14
   updateShip(group,s,13,1)
   assert.equal(group.userData.wreck.bow,bow)
   assert.ok(bow.position.distanceTo(stern.position)>first+4)
   assert.ok(bow.rotation.x*stern.rotation.x<0)
   const local=group.worldToLocal(bow.getWorldPosition(new Vector3()))
   assert.ok(local.distanceTo(bow.position)<1e-6)
   assert.equal(debris.visible,false)
   let released=false
   debris.addEventListener('dispose',()=>{released=true})
   group.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose()}})
   assert.ok(released)
  }
 }finally{
  if(previous===undefined)delete globalThis.document
  else globalThis.document=previous
 }
})
