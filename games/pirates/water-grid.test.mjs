import {newGame} from './voyage.js'
import {surfField,beachDistance} from './surf.js'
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

test('Elevated views skip only the rings below the lower edge, including rolled and asymmetric cameras',()=>{
 const eye=new PerspectiveCamera(56,1.78,.06,2500)
 for(const quality of [0,1,2,3]){
  const g=waterGrid(quality),mesh=new Mesh(g)
  const {spokes,stride,bands}=g.userData
  for(const b of bands){
   // Each band is an exact suffix of each original sector, even after wrap.
   for(let i=0;i<spokes+spokes/2+6;i++){
    const end=(i%spokes+1)*stride,offset=b.first+i*b.stride
    assert.deepEqual(g.index.array.subarray(offset,offset+b.stride),g.index.array.subarray(end-b.stride,end))
   }
  }
  const seen=new Set()
  for(const peak of [3.15,8.2,16])for(const y of [1,7,17,31,56,180]){
   eye.position.y=y
   for(const pitch of [.3,-.2,-.46,-1,-1.56])for(const roll of [0,.33]){
    if(roll)eye.setViewOffset(1200,720,-161,53,1200,720)
    else eye.clearViewOffset()
    eye.rotation.set(pitch,2.09,roll,'YXZ')
    eye.updateProjectionMatrix()
    frameWater(mesh,eye,peak)
    const {start,count}=g.drawRange
    assert.ok(start+count<=g.index.count)
    const b=bands.findLast(b=>start>=b.first)
    seen.add(b.first)
    if(y<=peak)assert.equal(b.first,0)
    assert.equal((start-b.first)%b.stride,0)
    assert.equal(count%b.stride,0)
    if(!b.radius)continue
    for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
     const ray=new Vector3(i/6,j/6,.5).applyMatrix4(eye.projectionMatrixInverse).applyQuaternion(eye.quaternion)
     if(ray.y>=0)continue
     const r=Math.hypot(ray.x,ray.z)*(y-peak)/-ray.y
     assert.ok(r>b.radius)
    }
   }
  }
  assert.equal(seen.size,bands.length)
 }
})

// Check the rendered triangles as well as the analytic function. Put
// sampled triangle centers at different real coasts and vary the camera
// bearing, distance, weather and phase against the physical water level.
test('High water keeps near-shore crests close to the physical surface between vertices',()=>{
 const ports=newGame().ports,field=surfField(ports,10)
 const g=waterGrid(2),pos=g.attributes.position,indices=g.index.array
 const buckets=[[],[],[]]
 let j=0
 for(let i=0;i<g.drawRange.count;i+=21){
  const a=indices[i],b=indices[i+1],c=indices[i+2]
  const cx=(pos.getX(a)+pos.getX(b)+pos.getX(c))/3
  const cz=(pos.getZ(a)+pos.getZ(b)+pos.getZ(c))/3
  const dist=Math.hypot(cx,cz)
  if(dist>65)continue
  const p=ports[j%ports.length],angle=j*2.39996323
  const dx=Math.cos(angle),dz=Math.sin(angle)
  const radius=p.r-beachDistance(p,p.r*dx,p.r*dz)+.5+j%21
  const x=p.x+radius*dx,z=p.z+radius*dz
  const time=(j%119)*.124,storm=.22+.74*(j%97)/96
  const vertex=k=>field.sample(x+pos.getX(k)-cx,z+pos.getZ(k)-cz,time,storm)
  const rendered=(vertex(a)+vertex(b)+vertex(c))/3
  const error=Math.abs(rendered-field.sample(x,z,time,storm))
  buckets[dist<12?0:dist<36?1:2].push(error)
  j++
 }
 const limits=[.015,.04,.10]
 buckets.forEach((errors,i)=>{
  assert.ok(errors.length>500)
  errors.sort((a,b)=>a-b)
  const p95=errors[Math.floor(.95*errors.length)]
  assert.ok(p95<limits[i],'95th percentile error '+p95+' m at band '+i)
 })
})
