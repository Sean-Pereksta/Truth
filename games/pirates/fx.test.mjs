import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../stonefall/three.module.js'
import {createFX} from './fx.js'
import {createTracers,flightStyle} from './tracers.js'
import {catalog} from './armory.js'
import {ammo,newGame} from './voyage.js'
import {shareSea} from './local.js'

test('A siege impact scatters moving timber, bounds simultaneous volleys and clears the sea',()=>{
 const scene=new T.Scene(),fx=createFX(scene,{graphics:{particles:35,smoke:40}})
 const strike=()=>fx.burst('wood',new T.Vector3(1,2,0),new T.Vector3(1,.3,0),2.4,{radius:2.6,hot:true,vx:1,vz:0})
 strike()
 fx.update(.12,.12,[])
 const timber=scene.children.find(m=>m.isInstancedMesh)
 assert.ok(timber.visible&&timber.count>15)
 const first=timber.instanceMatrix.array.slice(0,16)
 fx.update(.04,.16,[])
 assert.notDeepEqual(first,timber.instanceMatrix.array.slice(0,16))
 for(let i=0;i<70;i++)strike()
 fx.update(.05,.21,[])
 assert.ok(timber.count>15&&timber.count<=520)
 assert.ok(timber.instanceMatrix.array.every(Number.isFinite))
 for(let i=1;i<170;i++)fx.update(.05,.21+i*.05,[])
 assert.equal(timber.count,0)
 assert.equal(timber.visible,false)
})

test('Offscreen powder stays alive without filling the sprite upload',()=>{
 const scene=new T.Scene(),fx=createFX(scene),camera=new T.PerspectiveCamera(56,1,.06,2500)
 fx.burst('cannon',new T.Vector3(0,4,100),new T.Vector3(0,0,1),1)
 const mist=scene.getObjectByName('Salt spray and gunpowder')
 fx.update(.03,.03,[],camera)
 assert.equal(mist.geometry.instanceCount,0)
 camera.rotation.y=Math.PI
 fx.update(.03,.06,[],camera)
 const count=mist.geometry.instanceCount
 assert.ok(count>0)
 assert.deepEqual(mist.geometry.attributes.origin.data.updateRanges,[{start:0,count:count*14}])
})

test('Every firearm and naval load has a visible wake, with distinct precision, fire and scatter profiles',()=>{
 const guns=Object.values(catalog).filter(w=>w.capacity>0)
 const styles=guns.map(weapon=>flightStyle({weapon}))
 const loads=ammo.map((_,i)=>flightStyle({ammo:i}))
 for(const style of [...styles,...loads]){
  assert.ok(style.width>0&&style.length>0&&style.light>0&&style.fade>0)
 }
 assert.ok(new Set(styles).size>=7)
 assert.ok(new Set(loads).size>=8)
 assert.equal(flightStyle({weapon:catalog.firebird}).pattern,1)
 assert.equal(flightStyle({ammo:3,crewDamage:62}).pattern,1)
 assert.equal(flightStyle({ammo:0,crewDamage:91}).pattern,0)
 assert.equal(flightStyle({ammo:2,crewDamage:29}).pattern,0)
 assert.notEqual(flightStyle({weapon:catalog.eclipse}),flightStyle({weapon:catalog.tempest}))
})

test('Both views retain the final swept segment through impact even for a reused pellet',()=>{
 const a=newGame(),b=newGame(),scenes=[new T.Scene(),new T.Scene()]
 const draw=scenes.map((scene,i)=>createTracers(scene,i?b:a))
 shareSea(a,b)
 const pellet={ammo:2},p=new T.Vector3(2,4,6),q=new T.Vector3(3,4,6)
 a.traceShot(pellet,p,q)
 a.traceShot(pellet,q,q.clone().setX(4),true)
 b.traceShot(pellet,q,p,true)
 p.set(0,0,0)
 for(const [i,scene] of scenes.entries()){
  const mesh=scene.getObjectByName('Projectile wakes'),geo=mesh.geometry
  draw[i](.05)
  assert.equal(geo.instanceCount,2)
  assert.deepEqual([geo.attributes.tail.getX(0),geo.attributes.tip.getX(0)],[2,4])
  assert.deepEqual([geo.attributes.tail.getX(1),geo.attributes.tip.getX(1)],[3,2])
  draw[i](.06);draw[i](.01)
  assert.equal(mesh.visible,false)
 }
})

test('A packed naval volley cannot evict the captain’s shot or grow buffers',()=>{
 const scene=new T.Scene(),g={t:0},draw=createTracers(scene,g)
 const mesh=scene.getObjectByName('Projectile wakes'),geo=mesh.geometry
 const p=new T.Vector3(),q=new T.Vector3(1,0,0)
 g.traceShot({shooter:{hero:true}},p,q,true)
 for(let i=0;i<2500;i++)g.traceShot({ammo:2},q,p,true)
 draw(.01)
 assert.ok(geo.instanceCount<=geo.attributes.tip.count)
 assert.equal(geo.attributes.tip.getX(0),1)
 assert.ok(geo.attributes.tip.data.array.every(Number.isFinite))
})
