import test from 'node:test'
import assert from 'node:assert/strict'
import {classes,spawn} from './voyage.js'
import {ladders,ladderClearance,hullHalf} from './ship.js'
import {gunsOnSide} from './stations.js'
import {railLane,ladderFrame} from './boarding-lanes.js'
import {landing,pathTo,freePoint} from './traversal.js'
import {rung} from './boarding-pose.js'

test('Both sides of every rescue ladder clear every aperture, barrel and port lid on all decks',()=>{
 for(const kind of classes.keys()){
  const s=spawn({serial:0,ships:[]},kind,0,0)
  const list=ladders(s)
  assert.equal(list.length,s.length>40?2:1,s.name)
  for(const side of [-1,1])for(const fraction of list){
   const z=fraction*s.length
   assert.ok(ladderClearance(s,z)>=.12,classes[kind].name)
   for(const v of gunsOnSide(s,side)){
    assert.ok(Math.abs(z-v.z)>=v.halfWidth+.43+.119,classes[kind].name+' · '+v.id)
   }
   const rail=side*(hullHalf(s,z)-.88)
   const foot=freePoint(s,0,rail,z)
   assert.ok(foot&&pathTo(s,0,foot,landing(s,1)),classes[kind].name+' · ladder '+fraction)
  }
 }
})

test('The captain and raiders share a clear, continuous climb on both flanks of the frigate',()=>{
 const s=spawn({serial:0,ships:[]},10,0,0)
 for(const side of [-1,1]){
  const a=railLane(s,side,-.65),b=railLane(s,side,.65,{avoid:[a]})
  assert.ok(Math.abs(a.z-b.z)>=.94)
  for(const lane of [a,b]){
   assert.ok(ladderClearance(s,lane.z)>.08)
   let previous
   for(let i=0;i<=400;i++){
    const u=ladderFrame(s.deck,lane,i*.01,4)
    if(previous)assert.ok(Math.hypot(previous.x-u.x,previous.y-u.y,previous.z-u.z)<.115)
    previous=u
   }
   assert.ok(Math.abs(previous.y-s.deck)<1e-6)
   assert.equal(previous.x,lane.deck.x)
  }
 }
})

test('Gripping hands and boots alternate between fixed rungs without drifting during the plant',()=>{
 const a=rung(7,1.1,1.7,0),b=rung(7,1.18,1.7,0)
 assert.equal(a.up,0)
 assert.equal(b.up,0)
 assert.ok(Math.abs(a.h+1.1-b.h-1.18)<1e-9)
})

import {makePirate,pose} from './crew.js'
import {Vector3} from '../stonefall/three.module.js'

// Sample the transformed leather and sole vertices, not just the targets.
// A smooth ankle arc can still put the toe through the next rung.
test('Boots rest on top of a rung and clear every intermediate rung while changing feet',()=>{
 for(const small of [false,true]){
  const actor=makePirate(0x1296af,!small,2,small),mesh=actor.children[0]
  const {skinIndex}=mesh.geometry.attributes,sole=[]
  for(let i=0;i<skinIndex.count;i++)if([20,21].includes(skinIndex.getX(i)))sole.push(i)
  assert.ok(sole.length)
  for(const [radius,pitch] of [[.061,.35],[.056,.35],[.036,.36]]){
   const point=new Vector3(),top=7.23
   for(let tick=0;tick<360;tick++){
    const y=1.32+2*pitch*tick/360
    const frame={y,top,radius,pitch,phase:y/(2*pitch),over:0,reach:1}
    pose(actor,y,1,'climb',frame.phase,0,{ladderPose:frame})
    actor.updateMatrixWorld(true);mesh.skeleton.update()
    const plants=[rung(top,y,.168,1,pitch),rung(top,y,.168,0,pitch)]
    const floors=[Infinity,Infinity]
    for(const i of sole){
     const v=mesh.getVertexPosition(i,point),side=skinIndex.getX(i)-20
     const h=top-y-v.y,delta=h-pitch*Math.round(h/pitch)
     const gap=Math.hypot(v.z+.38,delta)-radius
     if(gap<.0019)assert.fail('Toe inside a rung at '+tick+' · '+gap)
     floors[side]=Math.min(floors[side],v.y-plants[side].h-radius)
    }
    for(const [side,p] of plants.entries())if(p.up===0)assert.ok(Math.abs(floors[side]-.002)<.0001)
   }
  }
 }
})
