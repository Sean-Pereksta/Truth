import test from 'node:test'
import assert from 'node:assert/strict'
import {autoResolution} from './resolution.js'

function session(){
 const controller=autoResolution(),history=[]
 let now=0
 controller.sample(now,true)
 function frames(count,dt,active=true){
  for(let i=0;i<count;i++){
   now+=dt
   if(controller.sample(now,active))history.push(controller.scale)
  }
  return controller.scale
 }
 return {history,frames}
}

test('A single loading hitch, title gap and pause cannot lower the resolution',()=>{
 const {frames,history}=session()
 frames(5,16)
 frames(1,242)
 frames(120,16)
 frames(30,40)
 frames(100,50,false)
 frames(20,40)
 frames(1,900)
 assert.equal(frames(400,16),1)
 assert.deepEqual(history,[])
})

test('Auto responds to sustained slow draws, stays bounded, then recovers gradually',()=>{
 const {frames,history}=session()
 assert.equal(frames(45,40),.8)
 assert.equal(frames(60,30),.7)
 assert.equal(frames(72,25),.6)
 assert.equal(frames(250,20),.6)
 assert.equal(frames(180,16),.6)
 assert.equal(frames(1360,16),1)
 assert.deepEqual(history,[.8,.7,.6,.7,.8,.9,1])
})

test('At a fixed 30 Hz reverting a fruitless probe prevents endless reallocations',()=>{
 const {frames,history}=session()
 assert.equal(frames(1150,1000/30),1)
 assert.deepEqual(history,[.9,1])
 frames(160,16)
 assert.equal(frames(100,30),.9)
 assert.equal(frames(160,20),.9)
})

test('A failed attempt to raise quality defers the next increase',()=>{
 const {frames}=session()
 assert.equal(frames(60,30),.9)
 assert.equal(frames(339,16),1)
 assert.equal(frames(60,30),.9)
 assert.equal(frames(800,16),.9)
 assert.equal(frames(870,16),1)
})
