import {PerspectiveCamera,Scene,Vector3} from '../stonefall/three.module.js'
import {cloudBanks} from './cloudbanks.js'
import test from 'node:test'
import assert from 'node:assert/strict'

test('One horizon draw keeps the visible edges of every cloud, including the wrapped arc and off-axis title view',()=>{
 const scene=new Scene(),show=cloudBanks(scene),eye=new PerspectiveCamera(56,16/9,.06,2500)
 const g=scene.children[0].geometry,pos=g.attributes.position,p=new Vector3()
 let total=0,wrapped=0
 for(let i=0;i<43;i++){
  const t=87*i
  eye.aspect=[.53,1,16/9,2.4][i%4]
  eye.fov=[12,56,78][i%3]
  eye.rotation.set(.7*Math.cos(i*.35),i*.81,0,'YXZ')
  eye.position.set(i*43,25,-i*7)
  if(i%5===0)eye.setViewOffset(1600,900,-300,0,1600,900)
  else eye.clearViewOffset()
  eye.updateProjectionMatrix()
  show(eye,t,1,.1,.16)
  const {start,count}=g.drawRange
  assert.ok(start%3===0&&count%3===0&&count<=pos.count)
  if(start+count>pos.count)wrapped++
  total+=count
  for(let j=0;j<pos.count;j+=5){
   p.fromBufferAttribute(pos,j).applyMatrix4(scene.children[0].matrix).project(eye)
   if(Math.abs(p.x)>1||Math.abs(p.y)>1||Math.abs(p.z)>1)continue
   const k=j<start?j+pos.count:j
   assert.ok(k>=start&&k<start+count)
   assert.equal(g.index.getX(k),j)
  }
 }
 assert.ok(wrapped)
 assert.ok(total/(43*pos.count)<.55)
})
