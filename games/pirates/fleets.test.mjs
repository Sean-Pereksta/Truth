import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,spawn,flagship,dist,turn,move} from './voyage.js'
import {simulate} from './admiralty.js'
import {issue,command} from './command.js'
import {station,ranks,shapes} from './tactics.js'
import {anchorTurn,steer} from './sailing.js'
import {driftShip,avoidTraffic,collideShips} from './collisions.js'
import {stageBattle,tickConflicts} from './conflicts.js'

const quiet=()=>{},sound={play:quiet}
function openSea(){
 const g=newGame(),f=flagship(g)
 Object.assign(f,{x:2000,z:1100,a:0,sail:.54})
 Object.assign(g,{t:15,nextDispatch:9999,ships:[f],emit:quiet})
 return {g,f}
}
function run(g,seconds){
 for(let i=0;i<seconds*20;i++)simulate(g,.05,quiet,sound)
}
test('A lighter hull accelerates, turns and weighs anchor more quickly. Anchor turns disrupt the crew temporarily',()=>{
 const {g}=openSea()
 const small=spawn(g,0,1850,1100),large=spawn(g,18,2150,1100)
 for(const s of [small,large]){
  s.sail=1
  for(let i=0;i<20;i++){steer(g,s,1,.05);move(g,s,.05)}
 }
 assert.ok(small.speed>large.speed&&small.a<large.a)
 for(const s of [small,large]){
  s.speed=11;s.a=0
  assert.match(anchorTurn(g,s),/Anchor turn/)
  assert.ok(s.disruptedUntil>g.t)
  for(let i=0;i<15;i++){driftShip(s,.05);move(g,s,.05)}
  assert.ok(s.speed<2&&s.a<0)
  assert.match(anchorTurn(g,s),/Raising anchor/)
 }
 assert.ok(small.weighAt<large.weighAt&&small.a<large.a)
 g.t+=7
 assert.equal(anchorTurn(g,small),'Full sail')
})
test('Mast and rudder damage affect actual navigation',()=>{
 const {g,f}=openSea(),broken=spawn(g,f.kind,f.x+170,f.z)
 broken.parts={main:1,fore:1,rudder:1,wheel:.5}
 for(const s of [f,broken]){
  s.sail=1;turn(s,1,.1)
  for(let i=0;i<20;i++)move(g,s,.05)
 }
 assert.ok(broken.speed<f.speed*.55&&broken.a<f.a*.35)
})
test('Approaching an anchored leader slows an escort before contact. Ramming a stern disables steering once',()=>{
 const {g,f}=openSea()
 f.sail=0
 const s=spawn(g,5,f.x,f.z+100)
 s.sail=1;s.speed=14
 avoidTraffic(g,s,[s,f],.05,s.a)
 assert.ok(s.sail<.9)
 s.a=0;s.z=f.z+54
 assert.ok(collideShips(g,f,s,.08))
 assert.ok(f.parts.rudder>0&&f.disruptedUntil>g.t)
 const hp=f.hp
 s.z-=2;s.speed=12;g.t+=.3
 collideShips(g,f,s,.08)
 assert.equal(f.hp,hp)
})
test('Eight moving escorts form up in six distinct layouts without friendly hull damage',()=>{
 for(const shape of [0,1,2,3,5,6]){
  const {g,f}=openSea()
  for(let i=0;i<8;i++)spawn(g,i%4,f.x+(i%2?-1:1)*(90+Math.floor(i/2)*20),f.z+Math.floor(i/2)*105)
  issue(g,'shape',shape)
  run(g,65)
  const r=ranks(g,f,g.ships)
  for(const s of g.ships.slice(1)){
   assert.equal(s.hp,s.max,shapes[shape]+' collision')
   assert.ok(dist(s,station(g,s,f,r.get(s)))<14,shapes[shape]+' drift')
   assert.ok(Math.abs(s.speed-f.speed)<1.5)
  }
 }
})
test('Saved divisions, fleet classes, target selection and encirclement transfer by ID, never by ship position',()=>{
 const {g,f}=openSea(),a=spawn(g,5,1900,1080),b=spawn(g,5,2100,1080),c=spawn(g,7,1850,1250),target=spawn(g,11,2000,900,3)
 issue(g,'class',5);issue(g,'storeGroup',0);issue(g,'all')
 issue(g,'signal',10)
 issue(g,'group',0);issue(g,'quarry',target.id);issue(g,'shape',4);issue(g,'signal',2)
 assert.equal(c.task,'Hold')
 assert.equal(a.task,'Focus');assert.equal(b.orderTarget,target.id)
 const r=ranks(g,f,g.ships),p=station(g,a,f,r.get(a)),q=station(g,b,f,r.get(b))
 assert.ok(dist(p,q)>300&&dist(target,p)>150)
 const restored=JSON.parse(JSON.stringify(g))
 restored.ships.reverse();issue(restored,'group',0)
 assert.deepEqual(new Set(restored.fleetIds),new Set([a.id,b.id]))
 assert.match(command(restored,'Fleet'),/Concentrate fire/)
 issue(restored,'signal',3);run(restored,.1)
 assert.equal(restored.ships.find(s=>s.id===a.id).aiAmmo,1)
 issue(g,'Patrol',a.id)
 assert.equal(a.task,undefined);assert.equal(a.mission,'Patrol')
})
test('World conflicts surface on the chart, persist through saves and resolve unattended with real casualties',()=>{
 const {g,f}=openSea()
 delete g.nextDispatch
 tickConflicts(g,quiet)
 assert.ok(g.conflicts.length>=2)
 const capital=g.conflicts.find(e=>e.port!=null)
 assert.ok(capital&&capital.ships.length>=30&&capital.crew>=700)
 assert.match(command(g,'Chart'),/Intercept/)
 issue(g,'intercept',capital.id)
 assert.equal(g.course.conflict,capital.id)
 const save=JSON.parse(JSON.stringify(g))
 assert.deepEqual(save.conflicts.map(e=>e.ships),g.conflicts.map(e=>e.ships))
 assert.equal(save.course.conflict,capital.id)
 const strength=()=>g.ships.filter(s=>s.conflict===capital.id).reduce((n,s)=>n+s.hp,0)
 const start=strength()
 g.course=null;f.sail=0
 run(g,11)
 assert.ok(strength()<start)
})
test('Sixty campaign ships generate physical volleys at close range and visible state carries through serialization',()=>{
 const {g,f}=openSea()
 const event=stageBattle(g,60,{x:f.x,z:f.z-150})
 assert.equal(event.ships.length,60)
 assert.ok(event.crew>=1000&&event.crew<=1500)
 run(g,.25)
 assert.ok(g.balls?.length>0)
 run(g,2)
 const damaged=g.ships.filter(s=>s.conflict===event.id&&s.hp<s.max)
 assert.ok(damaged.length)
 const saved=JSON.parse(JSON.stringify(g))
 for(const s of damaged){
  const restored=saved.ships.find(o=>o.id===s.id)
  assert.deepEqual([restored.hp,restored.crew,restored.x,restored.z],[s.hp,s.crew,s.x,s.z])
 }
})
