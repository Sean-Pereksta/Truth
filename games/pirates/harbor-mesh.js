import * as T from '../stonefall/three.module.js'

// Area-weighted normals for the large, indexed building and foliage
// batches. Accumulate directly in the upload array, including on the edges
// shared by quads. A collapsed face can legitimately have zero area.
export function* harborNormals(geometry){
 const p=geometry.attributes.position.array,ids=geometry.index?.array
 const n=new Float32Array(p.length)
 const count=ids?ids.length:p.length/3
 for(let i=0;i<count;i+=3){
  const a=(ids?ids[i]:i)*3,b=(ids?ids[i+1]:i+1)*3,c=(ids?ids[i+2]:i+2)*3
  const u=p[a]-p[b],v=p[a+1]-p[b+1],w=p[a+2]-p[b+2]
  const r=p[c]-p[b],s=p[c+1]-p[b+1],t=p[c+2]-p[b+2]
  const x=s*w-t*v,y=t*u-r*w,z=r*v-s*u
  n[a]+=x;n[b]+=x;n[c]+=x
  n[a+1]+=y;n[b+1]+=y;n[c+1]+=y
  n[a+2]+=z;n[b+2]+=z;n[c+2]+=z
  if(i%12288===12285)yield
 }
 let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
 for(let i=0;i<n.length;i+=3){
  x0=Math.min(x0,p[i]);x1=Math.max(x1,p[i])
  y0=Math.min(y0,p[i+1]);y1=Math.max(y1,p[i+1])
  z0=Math.min(z0,p[i+2]);z1=Math.max(z1,p[i+2])
  if(i%12288===12285)yield
  const x=n[i],y=n[i+1],z=n[i+2],len=Math.sqrt(x*x+y*y+z*z)
  if(len>0){n[i]=x/len;n[i+1]=y/len;n[i+2]=z/len}
 }
 geometry.setAttribute('normal',new T.BufferAttribute(n,3))
 const bounds=geometry.boundingBox=new T.Box3(new T.Vector3(x0,y0,z0),new T.Vector3(x1,y1,z1))
 geometry.boundingSphere=bounds.getBoundingSphere(new T.Sphere())
}

// A damaged fort still costs at most two draw calls. Store the pieces
// already built and copy their buffers rather than retessellating every
// cracked block and cannon with each additional impact.
export function joinDamage(chunks){
 let vertices=0,indices=0
 for(const g of chunks){
  vertices+=g.attributes.position.count
  indices+=g.index.count
 }
 if(!indices)return null
 const result=new T.BufferGeometry()
 for(const name of ['position','normal','color','uv']){
  const width=name==='uv'?2:3,values=new Float32Array(vertices*width)
  let offset=0
  for(const g of chunks){
   const a=g.attributes[name].array
   values.set(a,offset)
   offset+=a.length
  }
  result.setAttribute(name,new T.BufferAttribute(values,width))
 }
 const ids=vertices>=65535?new Uint32Array(indices):new Uint16Array(indices)
 let first=0,base=0
 for(const g of chunks){
  const values=g.index.array
  for(let i=0;i<values.length;i++)ids[first++]=values[i]+base
  base+=g.attributes.position.count
 }
 result.setIndex(new T.BufferAttribute(ids,1))
 return result
}
