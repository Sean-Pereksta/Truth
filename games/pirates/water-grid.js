import * as T from '../stonefall/three.module.js'

const tau=2*Math.PI
// Keep the spokes fixed in world space. A camera turn changes the draw
// range without rotating the triangles beneath a ship or a landing boat.
export function waterGrid(quality){
 const spokes=[104,152,224,288][quality]
 const inner=[50,70,105,132][quality],outer=[44,54,67,82][quality]
 const rings=inner+outer,stride=(2*rings-1)*3
 const points=new Float32Array(3*(rings*spokes+1))
 // Two copies allow one continuous draw even when the field of view
 // straddles the first spoke. Only one copy is ever drawn.
 const indices=new Uint16Array(2*spokes*stride)
 let cursor=0
 for(let j=0;j<spokes;j++){
  const x=Math.cos(j*tau/spokes),z=Math.sin(j*tau/spokes)
  for(let i=0;i<rings;i++){
   const u=i*spokes+j+1,v=i*spokes+(j+1)%spokes+1
   const a=(i+1)/inner,b=(i+1-inner)/outer
   const r=i<inner?a*(22+54*a):76+39*(Math.exp(4.15*b)-1)
   points[3*u]=x*r;points[3*u+2]=z*r
   indices[cursor++]=i?u-spokes:0
   indices[cursor++]=v
   indices[cursor++]=u
   if(i){
    indices[cursor++]=u-spokes
    indices[cursor++]=v-spokes
    indices[cursor++]=v
   }
  }
 }
 indices.set(indices.subarray(0,cursor),cursor)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(points,3))
 geometry.setIndex(new T.BufferAttribute(indices,1))
 geometry.userData={spokes,stride}
 geometry.setDrawRange(0,cursor)
 return geometry
}

const forward=new T.Vector3(),corner=new T.Vector3()
// The projected corner rays bound every point of a perspective frustum
// when its horizontal projection stays in the forward half-plane. Looking
// down through the origin or using an offset grid needs the full circle.
export function frameWater(mesh,camera){
 const g=mesh.geometry,{spokes,stride}=g.userData
 const e=camera.projectionMatrix.elements
 const full=()=>g.setDrawRange(0,spokes*stride)
 if(camera.position.x!==mesh.position.x||camera.position.z!==mesh.position.z)return full()
 forward.set(0,0,-1).applyQuaternion(camera.quaternion)
 let lo=0,hi=0
 for(let i=0;i<4;i++){
  corner.set(((i&1?1:-1)+e[8])/e[0],((i&2?1:-1)+e[9])/e[5],-1).applyQuaternion(camera.quaternion)
  const along=forward.x*corner.x+forward.z*corner.z
  if(along<=.0001)return full()
  const angle=Math.atan2(forward.x*corner.z-forward.z*corner.x,along)
  lo=Math.min(lo,angle);hi=Math.max(hi,angle)
 }
 const center=Math.atan2(forward.z,forward.x)
 const start=Math.floor((center+lo)*spokes/tau)-2
 const end=Math.ceil((center+hi)*spokes/tau)+2
 g.setDrawRange((start+spokes)%spokes*stride,Math.min(spokes,end-start)*stride)
}
