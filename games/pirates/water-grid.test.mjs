import {waterGrid,frameWater} from './water-grid.js'
import {PerspectiveCamera,Vector3,Mesh} from '../stonefall/three.module.js'
import assert from 'node:assert/strict'
import test from 'node:test'
test('Only draw ocean sectors that can reach the screen, including zoom, phone, title and vertical views',()=>{
 const eye=new PerspectiveCamera(56,1,.06,2500)
 for(const quality of [0,1,2,3]){
  const g=waterGrid(quality),mesh=new Mesh(g)
  const {spokes,stride}=g.userData
  assert.ok(g.attributes.position.count<65535)
  assert.ok(g.index.array.every(i=>i<g.attributes.position.count))
  for(const aspect of [.52,1,1.83,3]){
   eye.aspect=aspect
   for(const pitch of [0,-.32,-.82,-1.11,-Math.PI*.5,.26]){
    for(const yaw of [0,.1,.7,Math.PI/2,1.97,3.11,4.72,-.3]){
     if(yaw===.7)eye.setViewOffset(1000,1000/aspect,-180,10,1000,1000/aspect)
     else eye.clearViewOffset()
     eye.rotation.set(pitch,yaw,.08,'YXZ')
     eye.updateProjectionMatrix()
     frameWater(mesh,eye)
     const {start,count}=g.drawRange
     assert.ok(start>=0&&count<=spokes*stride&&start+count<=g.index.count)
     if(aspect<2&&pitch===0&&yaw===0)assert.ok(count<spokes*stride*.35)
     for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
      const ray=new Vector3(i*.2,j*.2,.5).applyMatrix4(eye.projectionMatrixInverse).applyQuaternion(eye.quaternion)
      const sector=Math.floor(Math.atan2(ray.z,ray.x)*spokes/(Math.PI*2))
      const local=(sector-start/stride+spokes*2)%spokes
      assert.ok(local<count/stride)
     }
    }
   }
  }
  mesh.position.z=100
  frameWater(mesh,eye)
  assert.equal(g.drawRange.count,spokes*stride)
 }
})
