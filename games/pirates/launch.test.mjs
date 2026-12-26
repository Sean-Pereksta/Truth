import test from 'node:test'
import assert from 'node:assert/strict'
import {classes,dist,local,newGame,point,spawn} from './voyage.js'
import {freePoint} from './traversal.js'
import {hullHalf} from './ship.js'
import {floor,ground} from './islands.js'
import {alongside,boatCapacity,canJumpBoat,launchSeat,launchSeats,launchTick,lowerBoat,recoverBoat,restockBoats,shoreLanding} from './launch.js'

function crew(kind=10){
 const g=newGame()
 g.ships=[]
 const s=spawn(g,kind,2000,1100)
 g.flag=s.id
 const h={host:s,x:0,y:s.deck,z:0,level:0,hp:100}
 return {g,h,s}
}
test('Only suitable hulls have davits and each boat is accessible from a free point on the upper deck',()=>{
 for(let kind=0;kind<classes.length;kind++){
  const {g,h,s}=crew(kind)
  if(s.length<34){
   assert.equal(boatCapacity(s),0)
   assert.equal(launchSeat(s),null)
   assert.ok(lowerBoat(g,h))
   continue
  }
  const seats=launchSeats(s)
  const special=[2,3,5,2,4,6,1,2,2,4,5,6,5,3,6,3,4,3,5,7,4,4,5,6]
  assert.equal(seats.length,special[kind-23]??(s.length>=54?2:1))
  assert.equal(new Set(seats.map(v=>[v.x,v.z].join())).size,seats.length)
  assert.equal(canJumpBoat(h),false)
  for(const v of seats){
   Object.assign(h,freePoint(s,0,v.x,v.z))
   assert.ok(canJumpBoat(h),s.name+' slot '+v.index)
   h.level=1
   assert.equal(canJumpBoat(h),false)
   assert.ok(lowerBoat(g,h))
   h.level=0
   assert.equal(lowerBoat(g,h),'')
   assert.equal(h.launch.index,v.index)
   assert.equal(launchSeats(s).length,seats.length-1)
   assert.equal(launchSeats(s,true).find(b=>b.index===v.index).empty,true)
   assert.equal(alongside(g,h),null)
   launchTick(g,h,1)
   assert.equal(alongside(g,h),s)
   assert.equal(recoverBoat(g,h,s),'')
   assert.ok(!h.launch)
   assert.ok(lowerBoat(g,h),'davits reset before another drop')
   assert.equal(launchSeats(s).length,seats.length)
   g.t+=6
  }
 }
})
test('Jumping at the rail clears the bulwark and lands aboard the descending boat',()=>{
 const {g,h,s}=crew(),seat=launchSeat(s)
 Object.assign(h,freePoint(s,0,seat.x,seat.z))
 const start=point(s,h.x,h.z)
 assert.equal(lowerBoat(g,h,true),'')
 assert.equal(dist(h,start),0)
 s.x+=1
 launchTick(g,h,.18)
 assert.equal(h.action,'jump')
 assert.ok(h.y>s.deck+1)
 launchTick(g,h,.31)
 assert.equal(h.action,'idle')
 assert.equal(dist(h,h.launch),0)
 assert.ok(!h.launch.jump)
})
test('Blocked falls choose the open rail and cannot launch through a ship on either side',()=>{
 const {g,h,s}=crew()
 const [left,right]=launchSeats(s)
 const obstruct=v=>spawn(g,0,s.x+v.side*(s.beam*.5+4),s.z+v.z)
 obstruct(left)
 const second=obstruct(right)
 assert.match(lowerBoat(g,h),/clear the rail/)
 assert.equal(launchSeats(s).length,2)
 second.z+=100
 assert.equal(lowerBoat(g,h),'')
 assert.equal(h.launch.side,1)
})
test('A departing launch follows the mother ship only while lowering. Waves set the height and boost exceeds ordinary sailing speed',()=>{
 const {g,s,h}=crew()
 s.sail=1;s.speed=5;g.course={x:1,z:1}
 assert.equal(lowerBoat(g,h),'')
 const b=h.launch,initial=b.y
 assert.equal(s.sail,0);assert.equal(g.course,null)
 s.z-=3
 launchTick(g,h,.5)
 assert.ok(b.y>0&&b.y<initial)
 assert.equal(b.z,s.z-.14*s.length)
 launchTick(g,h,.5)
 s.x+=500;s.z+=500
 const start={...b}
 const wave=(x,z)=>Math.sin(x*.05+z*.07)*.6
 launchTick(g,h,3,0,1,false,wave)
 assert.ok(b.speed>23&&b.speed<=24)
 assert.ok(dist(b,start)>50&&dist(b,start)<75)
 assert.equal(b.y,wave(b.x,b.z))
 assert.equal(h.y,b.y+.38)
 assert.equal(b.surface,wave)
 assert.ok(!JSON.stringify(b).includes('surface'))
 launchTick(g,h,2,0,1,true,.44)
 assert.ok(b.speed>28);assert.equal(b.y,.44)
 const a=b.a
 launchTick(g,h,.5,1,1)
 assert.ok(b.a<a)
 launchTick(g,h,2,0,-1)
 assert.ok(b.speed<0)
})
test('A launch survives loss of its host during the drop, but a destroyed launch returns the swimmer signal',()=>{
 const {g,s,h}=crew()
 s.sinking=2;s.hp=0
 assert.equal(lowerBoat(g,h),'')
 launchTick(g,h,.4)
 g.ships=[]
 launchTick(g,h,.6)
 assert.ok(!h.launch.lowering)
 assert.equal(h.launch.y,0)
 const before={...h.launch}
 launchTick(g,h,2,0,1)
 assert.ok(dist(h,before)>20)
 h.launch.hp=0
 assert.equal(launchTick(g,h,.05),'swim')
})
test('Boosting broadside into any hull cannot tunnel through. One collision causes one injury and exposes a boarding interaction',()=>{
 for(let i=0;i<classes.length;i++){
  const {g,s,h}=crew()
  lowerBoat(g,h);launchTick(g,h,1)
  const b=h.launch,target=spawn(g,i,b.x-47,b.z,3)
  b.a=Math.PI/2;b.speed=29
  assert.ok(recoverBoat(g,h,target))
  launchTick(g,h,2,0,1,true)
  const p=local(target,b)
  assert.ok(p.x>hullHalf(target,p.z)+2.15)
  assert.ok(b.hp>0&&b.hp<b.max)
  assert.equal(alongside(g,h),target)
  const remaining=b.hp
  launchTick(g,h,.5,0,1,true)
  assert.equal(b.hp,remaining)
  assert.equal(recoverBoat(g,h,target),'')
  assert.equal(launchSeats(s).length,1)
  const saved=JSON.parse(JSON.stringify(s))
  assert.equal(launchSeats(saved).length,1)
  assert.equal(restockBoats(saved),1)
  assert.equal(restockBoats(saved),0)
 }
})
test('Recovery aboard a different friendly vessel fills exactly one empty berth and does not clone a boat',()=>{
 const {g,s,h}=crew()
 lowerBoat(g,h);launchTick(g,h,1)
 const friend=spawn(g,10,s.x-100,s.z)
 friend.emptyDavits=3
 Object.assign(h.launch,point(friend,friend.beam*.5+3,0))
 assert.equal(recoverBoat(g,h,friend),'')
 assert.ok(recoverBoat(g,h,friend))
 assert.equal(launchSeats(friend).length,1)
 assert.equal(launchSeats(s).length,1)
})
test('Boosting into sand or a quay stops the lifeboat without damaging it',()=>{
 for(const quay of [true,false]){
  const {g,h}=crew()
  lowerBoat(g,h);launchTick(g,h,1)
  const b=h.launch,p=g.ports[0]
  b.hp=9 // A previously damaged boat must survive even a full-speed landing.
  b.x=p.x+(quay?0:30);b.z=p.z+p.r+60;b.a=0;b.speed=29
  launchTick(g,h,3,0,1,true)
  if(quay)assert.ok(b.z>=p.z+p.r+29)
  else for(const offset of [-2,0,2]){
   const tip=point(b,0,offset)
   assert.ok(floor(p,tip.x-p.x,tip.z-p.z)<0)
  }
  assert.equal(shoreLanding(g,h).pier,quay)
  assert.equal(b.hp,9)
  assert.equal(b.hitLock,0)
 }
})
test('A slow lifeboat can land on each coast and reverse out without taking damage',()=>{
 const {g,h}=crew()
 lowerBoat(g,h);launchTick(g,h,1)
 const b=h.launch
 for(const port of g.ports.filter((_,i)=>i%12===0)){
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4
   Object.assign(b,{x:port.x+Math.sin(a)*(port.r+36),z:port.z+Math.cos(a)*(port.r+36),a,speed:0})
   assert.equal(shoreLanding(g,h),null)
   launchTick(g,h,11,0,.25)
   const land=shoreLanding(g,h)
   assert.equal(land?.port,port)
   assert.equal(land.pier,i===0)
   assert.equal(land.y,ground(port,land.x,land.z))
   assert.ok(land.y>0)
   assert.ok(Math.hypot(port.x+land.x-b.x,port.z+land.z-b.z)<=6.001)
   const initial=dist(b,port)
   launchTick(g,h,2,0,-1)
   assert.ok(dist(b,port)>initial+6)
   assert.equal(shoreLanding(g,h),null)
   assert.equal(b.hp,b.max)
  }
 }
})
test('Both sides of a pier are accessible from a live launch in the water',()=>{
 const {g,h}=crew(),port=g.ports[0]
 lowerBoat(g,h)
 const b=h.launch
 for(const side of [-1,1]){
  Object.assign(b,{x:port.x+side*5,z:port.z+port.r+12,lowering:0})
  const land=shoreLanding(g,h)
  assert.ok(land.pier&&Math.sign(land.x)===side)
  assert.equal(land.z,port.r+12)
  assert.equal(land.y,ground(port,land.x,land.z))
 }
 b.lowering=.5
 assert.equal(shoreLanding(g,h),null)
 b.lowering=0;b.hp=0
 assert.equal(shoreLanding(g,h),null)
})
