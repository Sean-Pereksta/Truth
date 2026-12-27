import * as T from '../stonefall/three.module.js'

const tau=2*Math.PI
// Keep the spokes fixed in world space. A camera turn changes the draw
// range without rotating the triangles beneath a ship or a landing boat.
export function waterGrid(quality){
 // Balance radial and tangential spacing near the player. Overlapping
 // subpixel triangles run the whole reef shader in many 2x2 pixel quads.
 // High keeps ~2.1 m steps at 76 m and sub-metre sampling at arm's reach.
 const spokes=[96,136,176,240][quality]
 const inner=[39,50,61,96][quality],outer=[36,45,55,76][quality]
 const rings=inner+outer,stride=(2*rings-1)*3
 const points=new Float32Array(3*(rings*spokes+1))
 // Three views of the same vertices. High cameras can omit whole
 // inside rings. A forward-facing view never spans more than half a
 // turn plus the edge padding, so duplicate just that much at the seam.
 const width=spokes+spokes/2+6
 const bands=[0,Math.floor(inner*.30),Math.floor(inner*.55)].map(skip=>{
  const a=skip/inner
  return {radius:a*(22+54*a),stride:stride-(skip?6*skip-3:0),first:0}
 })
 const indices=new Uint16Array(width*bands.reduce((n,b)=>n+b.stride,0))
 let cursor=0
 for(let j=0;j<spokes;j++){
  const x=Math.cos(j*tau/spokes),z=Math.sin(j*tau/spokes)
  for(let i=0;i<rings;i++){
   const u=i*spokes+j+1,v=i*spokes+(j+1)%spokes+1
   const a=(i+1)/inner,b=(i+1-inner)/outer
   const r=i<inner?a*(22+54*a):76+27*(Math.exp(4.51*b)-1)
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
 for(const band of bands){
  if(band.stride!==stride){
   band.first=cursor
   for(let j=1;j<=spokes;j++){
    const end=j*stride
    indices.copyWithin(cursor,end-band.stride,end)
    cursor+=band.stride
   }
  }
  indices.copyWithin(cursor,band.first,band.first+(width-spokes)*band.stride)
  cursor+=(width-spokes)*band.stride
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(points,3))
 geometry.setIndex(new T.BufferAttribute(indices,1))
 geometry.userData={spokes,stride,bands}
 geometry.setDrawRange(0,spokes*stride)
 return geometry
}

const forward=new T.Vector3(),corner=new T.Vector3()
// The projected corner rays bound every point of a perspective frustum
// when its horizontal projection stays in the forward half-plane. Looking
// down through the origin or using an offset grid needs the full circle.
export function frameWater(mesh,camera,peak=16){
 const g=mesh.geometry,{spokes,stride,bands}=g.userData
 const e=camera.projectionMatrix.elements
 const full=()=>g.setDrawRange(0,spokes*stride)
 if(camera.position.x!==mesh.position.x||camera.position.z!==mesh.position.z)return full()
 forward.set(0,0,-1).applyQuaternion(camera.quaternion)
 const height=camera.position.y-peak
 let lo=0,hi=0,nearest=Infinity
 for(let i=0;i<4;i++){
  corner.set(((i&1?1:-1)+e[8])/e[0],((i&2?1:-1)+e[9])/e[5],-1).applyQuaternion(camera.quaternion)
  const along=forward.x*corner.x+forward.z*corner.z
  if(along<=.0001)return full()
  // Below the maximum crest, each ray must have travelled at least
  // this far horizontally. The minimum slope ratio is at a corner.
  if(corner.y<0)nearest=Math.min(nearest,height*along/-corner.y)
  const angle=Math.atan2(forward.x*corner.z-forward.z*corner.x,along)
  lo=Math.min(lo,angle);hi=Math.max(hi,angle)
 }
 const center=Math.atan2(forward.z,forward.x)
 const start=Math.floor((center+lo)*spokes/tau)-2
 const end=Math.ceil((center+hi)*spokes/tau)+2
 let band=bands[0]
 if(height>0)for(const b of bands)if(b.radius<nearest-.1)band=b
 g.setDrawRange(band.first+(start+spokes)%spokes*band.stride,(end-start)*band.stride)
}
