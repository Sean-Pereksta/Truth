import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,spawn,flagship,bearing,wrap,dist} from './voyage.js'
import {simulate} from './admiralty.js'
import {mendParts} from './mounts.js'
import {dutyCounts} from './duties.js'
import {challenge} from './legends.js'

const quiet=()=>{},sound={play:quiet}
function trial(kind){
 const g=newGame(),f=flagship(g)
 Object.assign(f,{x:2000,z:1100})
 Object.assign(g,{ships:[f],t:16,nextDispatch:9999,emit:quiet,kills:1,bossDead:true,legends:{20:true,21:true}})
 for(const p of g.ports.slice(0,3))p.owned=true
 challenge(g,kind)
 const adversary=g.ships.find(s=>s.legend===kind)
 assert.ok(adversary)
 return {g,f,s:adversary}
}
function run(g,seconds){
 for(let i=0;i<seconds*20;i++)simulate(g,.05,quiet,sound)
}
test('The Dread Admiral can turn out of a stern ambush and keep firing while pumping',()=>{
 const g=newGame(),f=flagship(g)
 Object.assign(f,{x:2000,z:150})
 Object.assign(g,{ships:[f],t:20,nextDispatch:9999,emit:quiet,engaged:true})
 const s=spawn(g,19,f.x+110,f.z-3,5)
 Object.assign(s,{a:-Math.PI/2,speed:2,flood:.14,parts:{rudder:1,wheel:1},
  holes:[{x:4,y:1,z:30,size:1.2,progress:0}]})
 run(g,.05)
 assert.deepEqual(dutyCounts(s),{repair:15,pumps:15,free:420,split:true})
 assert.equal(s.order,'Battle')
 const wood=g.wood
 mendParts(g,s,4.1)
 assert.equal(s.parts.rudder,0)
 mendParts(g,s,4.1)
 assert.equal(s.parts.wheel,0)
 assert.equal(g.wood,wood)
 run(g,12)
 assert.ok(s.lastPort>=20||s.lastStarboard>=20)
 assert.ok(s.holes[0].patched&&s.flood<.14)
 assert.equal(s.assignments,undefined)
})
test('Kraken hunts bow-on, fires one projectile, and backs water against an approaching small ship',()=>{
 const {g,f,s}=trial(20)
 g.course=null
 Object.assign(f,{x:s.x,z:s.z+143})
 s.speed=0;s.a=0
 for(let i=0;i<400&&!g.balls?.length;i++)run(g,.05)
 assert.ok(Math.abs(wrap(bearing(s,f)-s.a))<.3)
 assert.equal(s.focusId,f.id)
 assert.equal(g.balls.length,1)
 assert.ok(g.balls[0].siege)
 run(g,2)
 assert.ok(f.hp<f.max)
 assert.equal(s.guns,0)
 assert.equal(s.topGuns.length,1)
 assert.equal(s.lastPort,-20)
 assert.equal(s.lastStarboard,-20)
 f.z=s.z+84
 run(g,5)
 assert.ok(dist(s,f)>95&&s.speed<0)
})
test('Emperor and God fire each staffed broadside at the opposing flanks while tracking the flagship',()=>{
 for(const kind of [21,22]){
  const {g,f,s}=trial(kind)
  g.course=null
  Object.assign(s,{speed:0,a:0})
  Object.assign(f,{x:s.x+152,z:s.z})
  const escort=spawn(g,8,s.x-130,s.z)
  run(g,.05)
  assert.equal(s.focusId,f.id)
  assert.equal(s.lastPort,g.t)
  assert.equal(s.lastStarboard,g.t)
  assert.equal(g.balls.filter(b=>b.source===s.id).length,s.guns)
  run(g,3)
  assert.ok(f.hp<f.max&&escort.hp<escort.max)
  assert.ok(Math.abs(Math.abs(wrap(bearing(s,f)-s.a))-Math.PI/2)<.2)
 }
})
test('Hunt ships pivot away from shoals and return toward the lair after breaking contact',()=>{
 for(const kind of [20,21,22]){
  const {g,f,s}=trial(kind)
  g.course=null
  const p=g.ports[0]
  Object.assign(s,{x:p.x,z:p.z+p.r+s.length*.53+74,speed:6,a:0})
  s.lair={x:s.x,z:s.z+340}
  Object.assign(f,{x:s.x+80,z:p.z+p.r+75})
  const before=dist(p,s)
  run(g,7)
  assert.equal(s.hp,s.max)
  assert.ok(!s.groundLock&&dist(s,p)>before)
  Object.assign(f,{x:6000,z:9000})
  const start=dist(s,s.lair)
  run(g,20)
  assert.ok(dist(s,s.lair)<start)
  assert.equal(s.focusId,undefined)
 }
})
