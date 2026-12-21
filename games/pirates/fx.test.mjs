import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../stonefall/three.module.js'
import {createFX} from './fx.js'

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
