import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Group,Vector3,Matrix4} from '../stonefall/three.module.js'
import {castTime,spawn} from './voyage.js'
import {towGrapple} from './collisions.js'
import {rigging} from './rigging.js'
import {grip,makePirate,pose} from './crew.js'
import {hullHalf,boardingBlock} from './ship.js'

function setup(side){
 const g={serial:0,ships:[],side,grappleAt:9,t:9}
 const s=spawn(g,10,0,0),b=spawn(g,8,side*48,0,3)
 g.flag=s.id
 const scene=new Scene()
 for(const o of [s,b]){
  o.view=new Group()
  o.view.position.set(o.x,0,o.z)
 }
 return {g,s,b,scene,ropes:rigging(scene)}
}

test('Grapnels fly before towing, attach to either rolling rail, then clear when released',()=>{
 for(const side of [-1,1])for(const incoming of [false,true]){
  const {g,s,b,scene,ropes}=setup(side)
  g.incoming=incoming
  g.t+=castTime*.5
  towGrapple(g,s,b,.04)
  assert.equal(b.x,side*48)
  ropes.tow(g,s,b)
  const hooks=scene.children.filter(o=>o.isGroup)
  assert.equal(hooks.length,2)
  for(const hook of hooks)assert.ok(hook.position.y>Math.max(s.deck,b.deck)+2)
  g.t+=castTime
  const target=incoming?s:b
  target.view.rotation.set(.2,.12,-.13)
  ropes.tow(g,s,b)
  for(const hook of hooks){
   const p=target.view.worldToLocal(hook.position.clone())
   assert.ok(Math.abs(p.y-target.deck-.86)<1e-6)
   assert.ok(Math.abs(p.x-(incoming?side:-side)*hullHalf(target,p.z))<1e-6)
  }
  towGrapple(g,s,b,.04)
  assert.ok(Math.abs(b.x-s.x)<48)
  ropes.tow(g,s,null)
  assert.ok(scene.children.every(o=>!o.visible))
 }
})

test('Every airborne sailor has their own hand line and the rig is reused',()=>{
 const {s,b,scene,ropes}=setup(1)
 scene.add(s.view,b.view)
 const line=scene.getObjectByName('Boarding lines'),span=new Matrix4()
 const size=scene.children.length
 const people=[true,false,false].map((captain,i)=>{
  const actor=makePirate(s.color,captain,i)
  s.view.add(actor)
  actor.position.set(4+i,s.deck+2,i*3)
  pose(actor,.4,0,'swing',.5)
  return actor
 })
 for(let i=0;i<3;i++){
  ropes.begin()
  for(const [n,actor] of people.entries()){
   const first=line.count
   ropes.swing(s,b,actor,actor.position.z,1,.5)
   assert.ok(line.visible&&line.count>first+2)
   line.getMatrixAt(first,span)
   const hand=new Vector3(0,.5,0).applyMatrix4(span)
   const block=new Vector3(0,-.5,0).applyMatrix4(span)
   const anchor=boardingBlock(s,1,actor.position.z,new Vector3())
   assert.ok(block.distanceTo(anchor)<.00001)
   assert.ok(hand.distanceTo(grip(actor,new Vector3()))<.00001)
   line.getMatrixAt(first+2,span)
   const second=new Vector3(0,.5,0).applyMatrix4(span)
   assert.ok(second.distanceTo(grip(actor,new Vector3(),1))<.00001)
  }
  // The hand and knot transforms share one batch for the entire party.
  assert.equal(scene.children.length,size)
 }
 ropes.begin()
 assert.equal(line.count,0)
 assert.equal(line.visible,false)
})
