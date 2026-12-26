import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,flagship} from './voyage.js'
import {works,wallAt,mounted,integrity,expandWorks,course,breakWall} from './fort.js'
import {wallRay} from './wall-ray.js'
import {shots} from './battle.js'
import {floor} from './islands.js'
import {advanceCollapse} from './collapse.js'
import {counterFire} from './coastal-fire.js'

test('A round above the old cutoff destroys the raised gun and its supports only once',()=>{
 for(const id of [0,4]){
  const g=newGame(),p=g.ports[id],s=flagship(g)
  g.ships=[s]
  const [c,b]=works(p).filter(w=>w.hill&&mounted(p,w))
  const y=c.base+.62
  assert.ok(y>18&&Math.abs(floor(p,c.x,c.z)-c.base)<.29)
  const ray=()=>wallRay(p,c.x,y,c.z+4,c.x,y,c.z-.64)
  assert.ok(ray()<1)
  const initial=p.fort
  const fire=()=>{
   g.balls=[{x:p.x+c.x,z:p.z+c.z+4,y,vx:0,vy:0,vz:-102,gravity:0,life:1,power:3,ammo:4,source:s.id,faction:s.faction}]
   shots(g,.05)
  }
  fire()
  assert.equal(mounted(p,c),false)
  assert.equal(mounted(p,b),true)
  assert.equal(wallAt(p,c.x,c.z,y),undefined)
  assert.ok(p.fort<initial)
  assert.ok(p.collapse.some(r=>r.gun&&r.y>c.base+c.rows*course))
  assert.equal(ray(),Infinity)
  assert.ok(wallRay(p,c.x,y,c.z+4,c.x,y,c.z-2)<1) // rear pier still stands
  const left=p.fort
  fire()
  assert.equal(left,p.fort)
  const save=JSON.parse(JSON.stringify(p))
  advanceCollapse(g,save,9)
  assert.ok(!save.collapse&&save.rubble.some(r=>r.gun))
  for(const port of [p,save]){
   expandWorks(port)
   const platform=works(port).find(w=>w.hill&&w.x===c.x&&w.z===c.z)
   assert.ok(!mounted(port,platform))
   assert.equal(integrity(port,platform,0),0)
   assert.equal(integrity(port,platform,platform.rows-1),0)
  }
 }
})

test('A lone missing stone bridges the hill curtain, two adjacent gaps collapse it',()=>{
 const p=newGame().ports[0]
 const [a,b]=works(p).filter(w=>w.hill&&w.outer&&!w.turret)
 const fire=c=>breakWall(p,{c,j:0},{ammo:4,power:3,source:-1})
 assert.equal(fire(a),0)
 assert.ok(integrity(p,a,1)>0)
 assert.ok(fire(b)>0)
 assert.equal(integrity(p,a,1),0)
 assert.equal(integrity(p,b,1),0)
})

test('Batteries cannot counterfire through the back of a fort',()=>{
 const g=newGame(),s=flagship(g)
 for(const id of [0,3,4,5,6]){
  const p=g.ports[id]
  Object.assign(s,{x:p.x,z:p.z+p.r+65})
  assert.ok(counterFire(g,p,s),p.name)
  s.z=p.z-p.r-40
  assert.equal(counterFire(g,p,s),false,p.name)
 }
})
