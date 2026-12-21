import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from '../stonefall/three.module.js'
import {makePirate,pose,grip} from './crew.js'
import {cuts,cutlassPose,cutStart,cutEnd} from './cutlass.js'

test('The visible cutlass follows every damaging stroke with one boot planted',()=>{
  for(const ambient of [false,true]){
    const sailor=makePirate(0x217db8,!ambient,2,ambient)
    const body=sailor.children[0]
    const {position,skinIndex}=body.geometry.attributes
    let tip
    const soles=[]
    for(let j=0;j<position.count;j++){
      const bone=skinIndex.getX(j)
      if(bone===13&&(tip===undefined||position.getY(j)<position.getY(tip)))tip=j
      if((bone===10||bone===12)&&position.getY(j)<.01)soles.push(j)
    }
    const p=new Vector3()
    const vertex=j=>body.applyBoneTransform(j,p.fromBufferAttribute(position,j))
    for(const {name} of cuts)for(let step=0;step<=24;step++){
      const f=cutStart+(cutEnd-cutStart)*step/24
      pose(sailor,.5,0,name,f)
      sailor.updateMatrixWorld(true)
      const path=cutlassPose(name,f)
      assert.ok(grip(sailor,p).distanceTo(new Vector3(...path.slice(0,3)))<1e-5,name)
      assert.ok(vertex(tip).distanceTo(new Vector3(...path.slice(3)))<.002,name)
      const low=Math.min(...soles.map(j=>vertex(j).y))
      assert.ok(Math.abs(low)<.01,name)
    }
  }
})

test('Rope swings bring both hands to the line and leave no weapon visible',()=>{
  const sailor=makePirate(0x217db8,true)
  const bones=sailor.children[0].skeleton.bones
  const styles=new Set()
  for(const style of [0,1,2]){
    pose(sailor,.5,0,'swing',.5,0,style)
    sailor.updateMatrixWorld(true)
    const upper=grip(sailor,new Vector3()),lower=bones[8].getWorldPosition(new Vector3())
    assert.ok(upper.y>lower.y&&lower.y>1.65)
    assert.ok(upper.distanceTo(lower)<.19)
    assert.ok(bones.slice(13).every(b=>b.scale.x<.001))
    styles.add(bones[9].rotation.x)
  }
  assert.equal(styles.size,3)
})

test('Crew share geometry without sharing poses and ranks have distinct outfits',()=>{
  const uniform=grade=>makePirate(0x217db8,false,2,true,false,grade)
  const a=uniform(1),b=uniform(1)
  assert.ok(a.children.length===1&&a.children[0].isSkinnedMesh)
  assert.equal(a.children[0].geometry,b.children[0].geometry)
  assert.notEqual(a.children[0].skeleton,b.children[0].skeleton)
  const counts=[1,2,3].map(grade=>uniform(grade).children[0].geometry.attributes.position.count)
  assert.equal(new Set(counts).size,3)
})
