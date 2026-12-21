import test from 'node:test'
import assert from 'node:assert/strict'
import {point,spawn} from './voyage.js'
import {fire,shots,broadside,adjustRange,gunRange} from './battle.js'
import {gunsOnSide,killGunner,relieveGunners} from './stations.js'

function pair(kind=10){
 const g={ships:[],ports:[],t:0,war:[3],weather:.19,serial:0,ammo:0}
 const a=spawn(g,kind,0,0),b=spawn(g,kind,100,0,3)
 g.flag=a.id
 return {g,a,b}
}
test('Changing a selected target or its course cannot change the paths of the shot',t=>{
 t.mock.method(Math,'random',()=>.36)
 for(const side of [-1,1])for(const ai of [false,true]){
  const {g,a,b}=pair(17)
  a.a=.73
  if(ai){g.flag=b.id;a.faction=3;b.faction=0}
  for(const target of [point(a,side*100,0),point(a,side*82,77),point(a,-side*70,-50)]){
   Object.assign(b,target,{speed:target.z,a:target.x})
   assert.equal(fire(g,a,side,b),'')
   if(g.previous)assert.deepEqual(g.balls,g.previous)
   for(const v of g.balls){
    assert.ok((v.vx*Math.cos(a.a)-v.vz*Math.sin(a.a))*side>87)
    assert.ok(Math.abs(v.vx*Math.sin(a.a)+v.vz*Math.cos(a.a))<1.4)
   }
   g.t+=12;g.previous=g.balls;g.balls=[]
  }
 }
})
test('A ship off the beam escapes a full volley, then lining up the hull scores hits',()=>{
 const {g,a,b}=pair()
 b.z=-90
 const sight=broadside(a,b)
 assert.equal(sight.aligned,false)
 fire(g,a,1,b);shots(g,4)
 assert.equal(b.hp,b.max)
 a.a+=sight.error
 assert.equal(broadside(a,b).aligned,true)
 assert.equal(adjustRange(a,0,1),125)
 assert.equal(adjustRange(a,0,1),150)
 assert.equal(gunRange(a,2),125)
 g.t=10;fire(g,a,1,b);shots(g,4)
 assert.ok(b.hp<b.max)
})
test('A missing gunner silences only that port, including across a save, until relieved',()=>{
 const {g,a,b}=pair(17),ports=gunsOnSide(a,1),gun=ports[21]
 assert.ok(killGunner(a,gun,g.t))
 assert.ok(!killGunner(a,gun,g.t))
 let restored=JSON.parse(JSON.stringify(a))
 for(const time of [1,10,19]){
  g.t=time;g.balls=[]
  relieveGunners(restored,g.t)
  assert.equal(fire(g,restored,1,b),'')
  assert.equal(g.balls.length,ports.length-(time<18?1:0))
  assert.equal(g.balls.some(v=>v.gun===gun.id),time>=18)
 }
 restored.crew=5
 const gun2=ports.at(-1)
 assert.ok(killGunner(restored,gun2,g.t))
 relieveGunners(restored,100)
 assert.ok(restored.vacancies[gun2.id])
})