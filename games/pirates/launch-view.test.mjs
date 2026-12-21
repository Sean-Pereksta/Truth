import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../stonefall/three.module.js'
import {spawn} from './voyage.js'
import {launchSeats,lowerBoat,launchTick,restockBoats} from './launch.js'
import {makeLaunch,drawStowed,poseLaunch} from './launch-view.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-4,a+' ≠ '+b)
function setup(kind=10){
 const g={t:20,serial:0,ships:[],ports:[]}
 const s=spawn(g,kind,60,140)
 const h={host:s,hp:100,x:-s.beam*.49,y:s.deck,z:-s.length*.14}
 return {g,s,h}
}
test('davit count, stowage and simplified distant geometry match the hull',()=>{
 for(const [kind,n] of [[0,0],[5,1],[10,2],[19,2]]){
  const {s}=setup(kind),high=new T.Group(),low=new T.Group()
  drawStowed(high,s,0,0)
  assert.equal(high.children.length,0)
  drawStowed(high,s,1,2);drawStowed(low,s,1,1);drawStowed(high,s,2,2)
  assert.equal(high.children.length,n)
  assert.equal(low.children.length,n)
  high.updateMatrixWorld(true)
  for(const seat of launchSeats(s)){
   const root=high.children[seat.index]
   near(root.position.x,seat.x);near(root.position.y,seat.y);near(root.position.z,seat.z)
   const hull=root.getObjectByName('Stowed launch'),bounds=new T.Box3().setFromObject(hull)
   assert.ok(seat.side<0?bounds.max.x<-s.beam*.5:bounds.min.x>s.beam*.5)
   assert.equal(hull.material.userData.shared,true)
   assert.equal(hull.geometry.userData.shared,true)
   const distant=low.children[seat.index].getObjectByName('Stowed launch')
   assert.ok(distant.geometry.attributes.position.count<hull.geometry.attributes.position.count)
  }
 }
})
test('lowering moves the falls with the same berth and keeps the other lifeboat stowed',()=>{
 const {g,s,h}=setup()
 const root=new T.Group(),model=makeLaunch()
 drawStowed(root,s,g.t,2)
 assert.equal(lowerBoat(g,h),'')
 const berth=root.children[h.launch.index],other=root.children[1-h.launch.index]
 g.t+=.5;launchTick(g,h,.5)
 drawStowed(root,s,g.t,2)
 poseLaunch(model,h.launch,g.t)
 assert.equal(berth.getObjectByName('Stowed launch').visible,false)
 assert.equal(berth.getObjectByName('Falls').visible,true)
 assert.equal(other.getObjectByName('Stowed launch').visible,true)
 assert.equal(model.getObjectByName('Launch wake').visible,false)
 assert.equal(model.getObjectByName('Reefed spritsail').visible,false)
 const hook=berth.getObjectByName('Sling').getWorldPosition(new T.Vector3())
 near(hook.y,h.launch.y)
 near(hook.x,h.launch.x-s.x)
 near(hook.z,h.launch.z-s.z)
 g.t+=.5;launchTick(g,h,.5)
 drawStowed(root,s,g.t,2)
 assert.equal(berth.getObjectByName('Falls').visible,false)
 restockBoats(s)
 drawStowed(root,s,g.t+1,2)
 assert.equal(berth.getObjectByName('Stowed launch').visible,true)
})
test('a deployed launch follows the simulated waterline, preserves foot height and reuses wake buffers',()=>{
 const {g,s,h}=setup()
 const model=makeLaunch(),second=makeLaunch()
 const wake=model.getObjectByName('Launch wake'),geometry=wake.geometry
 assert.equal(model.getObjectByName('Clinker hull').geometry,second.getObjectByName('Clinker hull').geometry)
 assert.notEqual(geometry,second.getObjectByName('Launch wake').geometry)
 const water=(x,z)=>.41*Math.sin(.24*x-.18*z)
 assert.equal(lowerBoat(g,h),'')
 for(let i=0;i<180;i++){
  g.t+=.025
  launchTick(g,h,.025,i<120?.03:0,1,true,water)
  poseLaunch(model,h.launch,g.t)
  near(model.position.x,h.x);near(model.position.z,h.z)
  near(model.position.y+.38,h.y)
  near(model.rotation.y,h.launch.a)
  if(!h.launch.lowering)near(model.position.y,water(h.x,h.z))
 }
 assert.ok(h.launch.speed>20)
 assert.ok(wake.visible&&model.getObjectByName('Reefed spritsail').visible)
 assert.equal(wake.geometry,geometry)
 assert.ok(geometry.attributes.position.array.every(Number.isFinite))
 assert.equal(geometry.drawRange.count,geometry.attributes.position.count)
 const length=geometry.drawRange.count
 h.launch.speed=0
 poseLaunch(model,h.launch,g.t)
 assert.ok(geometry.drawRange.count<length)
 assert.ok(!JSON.stringify(h.launch).includes('surface'))
})
