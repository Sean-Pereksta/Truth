import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Group} from '../stonefall/three.module.js'
import {spawn,local,point} from './voyage.js'
import {armCutters,lineRisk,lineWarning,severLine} from './lines.js'
import {rigging} from './rigging.js'
import {swingRoute,swingSample,crossingTime} from './traversal.js'

function encounter(kind=11){
 const g={ships:[],serial:0,war:[3],t:10,grappleAt:10,winched:12,side:1}
 const f=spawn(g,10,0,0),b=spawn(g,kind,28,0,3)
 g.flag=f.id;g.link=b.id
 return {g,f,b}
}

test('Rope cutter timing rewards a matched approach and casualties on the open deck',()=>{
 const {g,f,b}=encounter()
 const safe=lineRisk(f,b)
 b.speed=9
 const fast=lineRisk(f,b)
 assert.ok(fast.fast&&safe.interval>fast.interval)
 f.speed=9
 assert.equal(lineRisk(f,b).interval,safe.interval)
 f.a=Math.PI
 assert.ok(lineRisk(f,b).fast)
 armCutters(g,f,b,{losses:2,gunners:1})
 assert.equal(g.cutters.delay,2.5)
 const deadline=g.cutters.next
 g.t=deadline
 assert.equal(severLine(g,b,null,{losses:4,gunners:1}),0)
 assert.equal(g.cutters.next,deadline+2.5)
 assert.equal(severLine(g,b,null,{losses:6}),0)
 assert.equal(g.cutters.next,deadline+2.5)
})

test('Each hook disappears once as ropes snap, and a fresh grapple resets both',()=>{
 const {g,f,b}=encounter(),scene=new Scene(),ropes=rigging(scene)
 for(const ship of [f,b]){
  ship.view=new Group()
  ship.view.position.set(ship.x,0,ship.z)
 }
 const hooks=()=>scene.children.filter(o=>o.isGroup&&o.visible).length
 armCutters(g,f,b)
 ropes.tow(g,f,b)
 assert.equal(hooks(),2)
 g.t=g.cutters.next
 assert.equal(severLine(g,b,null),1)
 assert.match(lineWarning(g),/Last rope/)
 ropes.tow(g,f,b)
 assert.equal(hooks(),1)
 g.t=g.cutters.next
 assert.equal(severLine(g,b,null),2)
 assert.equal(severLine(g,b,null),0)
 delete g.cutters
 ropes.tow(g,f,null)
 assert.equal(hooks(),0)
 g.t+=.45
 ropes.tow(g,f,null)
 assert.ok(scene.children.every(m=>!m.visible))
 ropes.tow(g,f,b)
 assert.equal(hooks(),2)
})

test('No severing during incoming raids, after launch, on an uncrewed ship or on another grapple',()=>{
 const {g,f,b}=encounter(6)
 assert.equal(lineRisk(f,encounter(8).b),null)
 g.incoming=true
 armCutters(g,f,b)
 assert.equal(g.cutters,undefined)
 g.incoming=false
 armCutters(g,f,b)
 g.t=g.cutters.next+1
 assert.equal(severLine(g,b,{released:true}),0)
 assert.equal(lineWarning(g),'')
 assert.equal(severLine(g,b,null),0)
 armCutters(g,f,b)
 g.link=null
 assert.equal(severLine(g,b,null),0)
 g.link=b.id
 armCutters(g,f,b)
 b.crew=0
 assert.equal(severLine(g,b,null),0)
 assert.equal(lineRisk(f,b),null)
})

test('All three crossing styles have distinct arcs and land on the moving target, on either side',()=>{
 for(const side of [-1,1])for(const kind of [0,7,16,19]){
  const {f,b}=encounter(kind)
  const {from,to}=swingRoute(f,b,side)
  const heights=new Set(),times=new Set()
  for(const style of [0,1,2]){
   const start=swingSample(f,b,from,to,0,style)
   assert.deepEqual([start.x,start.y,start.z],[from.x,f.deck,from.z])
   heights.add(swingSample(f,b,from,to,.5,style).y)
   times.add(crossingTime(f,b,style))
   b.a+=.012;b.z+=.03
   const last=swingSample(f,b,from,to,1,style),dest=local(f,point(b,to.x,to.z))
   assert.ok(Math.hypot(last.x-dest.x,last.y-b.deck,last.z-dest.z)<1e-8)
  }
  assert.equal(heights.size,3)
  assert.equal(times.size,3)
 }
})
