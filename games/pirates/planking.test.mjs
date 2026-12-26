import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from '../stonefall/three.module.js'
import {spawn,breach,damageControl} from './voyage.js'
import {openBreach,hullHalf} from './ship.js'
import {shellContact} from './sightline.js'
import {shots} from './battle.js'
import {jaggedRim,tornPlanks} from './splinter.js'

function hull(){
 const g={ships:[],ports:[],serial:0,t:5,war:[3],ammo:0}
 const s=spawn(g,10,-31,-50)
 g.flag=s.id
 return {s,g}
}

test('The first ball meets a heeled, moving broadside at the entry plane, then crosses to the far skin',t=>{
 t.mock.method(Math,'random',()=>.01)
 for(const d of [-1,1]){
  const {s,g}=hull(),scene=new Group(),view=new Group()
  s.a=.61
  view.position.set(s.x,.61,s.z)
  view.rotation.set(.093,s.a,.123,'YXZ')
  scene.add(view)
  scene.updateMatrixWorld()
  Object.defineProperty(s,'view',{value:view})
  const z=2.23,y=4.97,x=d*hullHalf(s,z,y)
  const p=new Vector3(x,y,z).applyMatrix4(view.matrixWorld)
  const v=new Vector3(-d*98,0,0).applyQuaternion(view.quaternion)
  function fire(){
   g.balls=[{x:p.x-.004*v.x,y:p.y-.004*v.y,z:p.z-.004*v.z,
    vx:v.x,vy:v.y,vz:v.z,travel:0,life:2,gravity:0,source:9,power:1,faction:3,ammo:0}]
   shots(g,.2)
  }
  fire()
  assert.equal(s.holes.length,1)
  assert.ok(Math.abs(s.holes[0].y-y)<.003&&Math.abs(s.holes[0].z-z)<.003)
  assert.ok(openBreach(s,d,z,y))
  assert.ok(!openBreach(s,-d,z,y))
  assert.ok(!Object.hasOwn(JSON.parse(JSON.stringify(s)),'impactCue'))
  fire()
  assert.ok(openBreach(s,-d,z,y))
  const hp=s.hp
  fire()
  assert.equal(s.hp,hp)
  assert.ok(g.balls.length)
 }
})

test('Separate cuts in the same repair area stay traversable until the carpenter patches them together',()=>{
 const {s}=hull()
 breach(s,6,1.77,1.1,.44,9)
 breach(s,6,1.79,2.84,.48,11)
 assert.equal(s.holes.length,1)
 assert.equal(Array.from(tornPlanks(s)).length,2)
 const ship=JSON.parse(JSON.stringify(s))
 assert.equal(ship.holes[0].cuts[0].burstAt,undefined)
 const pass=z=>!Number.isFinite(shellContact(ship,{x:8,y:1.78,z},{x:4,y:1.78,z}))
 assert.ok(pass(1.1)&&pass(2.84))
 assert.ok(!pass(1.98))
 ship.order='Repair'
 let timber=0
 for(let i=0;i<80;i++)timber+=damageControl(ship,.05,3,1-timber)
 assert.equal(timber,1)
 assert.ok(!pass(1.1)&&!pass(2.84))
 assert.equal(Array.from(tornPlanks(ship)).length,0)
})

test('Fresh grain is deterministic, follows the individual planks and resizes with damage',()=>{
 const h={x:-4,y:2.17,z:5.39,size:.96}
 const first=jaggedRim(h)
 assert.equal(jaggedRim(h),first)
 assert.deepEqual(jaggedRim({...h}),first)
 assert.ok(first.some(([,v])=>Math.abs((v+h.y)/.375-Math.round((v+h.y)/.375))<1e-6))
 h.size=2.2
 assert.ok(jaggedRim(h).length>first.length)
})
