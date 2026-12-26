import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera} from '../stonefall/three.module.js'
import {makePirate} from './crew.js'
import {spawn} from './voyage.js'
import {frameBattery,renderOrdnance} from './gunview.js'
import {deckGuns} from './mounts.js'

test('The reduced depth pass follows real weighted joints and always returns the shared outfit to the color range',()=>{
 for(const v of [0,1,2,3,4,5]){
  const build=()=>makePirate(0x94462a,v%2===0,v).children[0]
  const mesh=build(),peer=build(),g=mesh.geometry
  assert.equal(g,peer.geometry)
  const count=g.drawRange.count
  assert.ok(count>0&&count<g.index.count)
  mesh.onBeforeShadow()
  assert.equal(g.drawRange.start,count)
  assert.equal(g.drawRange.count+count,g.index.count)
  assert.ok(g.drawRange.count<count*.5)
  const color=new Set(g.index.array.subarray(0,count))
  const shadow=new Set(g.index.array.subarray(count))
  const bone=new Set()
  for(const i of shadow){
   assert.ok(color.has(i))
   bone.add(g.attributes.skinIndex.getX(i))
  }
  for(const j of [0,1,2,3,4,5,6,7,8,9,10,11,12,13,16,20,21])assert.ok(bone.has(j),'Missing joint '+j)
  mesh.onAfterShadow()
  assert.deepEqual(peer.geometry.drawRange,{start:0,count})
 }
})

test('Deck gun casts retain transforms, colors and recoil through zoom, hull roll, a mixed battery and a busy helm',()=>{
 const g={ships:[],ports:[],serial:0,t:1},root=new Group()
 root.position.set(401,1,-515);root.rotation.set(.15,2,.06,'YXZ')
 const s=spawn(g,10,401,-515),guns=deckGuns(s)
 assert.ok(guns.length>=6)
 const camera=new PerspectiveCamera(56,16/9,.1,1000)
 guns[0].fired=.95;guns[1].damage=1
 renderOrdnance(root,s,1,2)
 const group=root.getObjectByName('Upper battery')
 const [bed,tube]=group.children
 const weighted=(mesh,i)=>{
  const a=Array.from(mesh.instanceMatrix.array.slice(i*16,i*16+16))
  if(mesh.instanceColor)a.push(...mesh.instanceColor.array.slice(i*3,i*3+3))
  return a.join('/')
 }
 const all=()=>group.children.flatMap(o=>o.isInstancedMesh&&o.visible?Array.from({length:o.count},(_,i)=>weighted(o,i)):[]).sort()
 const expected=all()
 const budget=()=>group.children.reduce((sum,o)=>sum+(o.visible&&o.isInstancedMesh?o.geometry.index.count*o.count:0),0)
 const high=budget()
 const at=(offset,zoom=56)=>{
  camera.fov=zoom
  root.localToWorld(camera.position.set(guns[0].x,s.deck+1.36,guns[0].z+offset))
  frameBattery(root,camera)
  assert.deepEqual(all(),expected)
 }
 at(129)
 assert.ok(budget()<high*.32)
 at(0)
 assert.equal(bed.visible,false)
 assert.ok(budget()<high&&budget()>high*.32)
 at(0,4)
 assert.ok(bed.visible&&tube.visible&&budget()===high)
 at(0,56)
 renderOrdnance(root,s,1,2,true)
 assert.deepEqual(all(),expected)
 assert.ok(budget()<high*.1)
 renderOrdnance(root,s,1,2,false)
 at(0,4)
 assert.equal(budget(),high)
})
