import {BufferGeometry, Float32BufferAttribute, Mesh, MeshLambertMaterial, Matrix4, Quaternion, Vector3} from '../stonefall/three.module.js'
import {clearLine} from './traversal.js'

// Lift just the rigid weapon out of the uniform. The grip, barrel length,
// blade, bands and bayonet are the ones that were actually in the hand.
const weapons=new Map()
const finish=new MeshLambertMaterial({vertexColors:true})
finish.userData.shared=true
const up=new Vector3(0,1,0)
function extract(body,id,role){
 const key=id+':'+(role?.id||'')
 if(weapons.has(key))return weapons.get(key)
 const src=body.geometry,{skinIndex,position,color}=src.attributes
 const xyz=[],rgb=[],indices=[],map=new Map(),p=new Vector3()
 for(const i of src.index.array.subarray(0,src.userData.colorCount||src.index.count)){
  if(skinIndex.getX(i)!==id)continue
  if(!map.has(i)){
   p.fromBufferAttribute(position,i).applyMatrix4(body.skeleton.boneInverses[id])
   map.set(i,xyz.length/3)
   xyz.push(p.x,p.y,p.z)
   rgb.push(color.getX(i),color.getY(i),color.getZ(i))
  }
  indices.push(map.get(i))
 }
 if(!indices.length)return
 const geo=new BufferGeometry()
 geo.setAttribute('position',new Float32BufferAttribute(xyz,3))
 geo.setAttribute('color',new Float32BufferAttribute(rgb,3))
 geo.setIndex(indices)
 geo.computeVertexNormals()
 geo.computeBoundingBox()
 geo.userData.shared=true
 weapons.set(key,geo)
 return geo
}

// Socket transform in sailor space, independent of the position of the
// deck. This works even if a shot already hid the rendered watch slot.
function socket(bone,body){
 const m=new Matrix4()
 for(let b=bone;b&&b!==body;b=b.parent){b.updateMatrix();m.premultiply(b.matrix)}
 return m
}

export function dropGear(actor,body,rest,u){
 const source=actor?.children?.[0],bones=source?.skeleton?.bones
 if(!bones||u.hero||u.host.r)return
 const id=[16,13,15,14].find(i=>bones[i]?.scale.x>.01)
 if(!id)return
 const geo=extract(source,id,u.role)
 if(!geo)return
 const mesh=new Mesh(geo,finish),from=new Vector3(),turn=new Quaternion()
 mesh.name='Dropped '+({13:'blade',14:'hammer',15:'flintlock',16:'musket'})[id]
 mesh.receiveShadow=true
 mesh.userData.dropped=true
 socket(bones[id],source).decompose(from,turn,mesh.scale)
 const size=body.scale.x,start=actor.rotation.y
 from.multiplyScalar(size).applyAxisAngle(up,start).add(u)
 const spin=new Quaternion().setFromAxisAngle(up,start).multiply(turn)
 const bb=geo.boundingBox
 const length=(id===16?bb.max.z-bb.min.z:bb.max.y-bb.min.y)*mesh.scale.z*size
 // Settle the long axis parallel to a free strip of deck. Keep both ends
 // of a pike or long gun out of the adjacent hatch, mast and sea.
 const radius=length*.5
 const along=(id===16?bb.max.z+bb.min.z:bb.max.y+bb.min.y)*mesh.scale.z*size*.5
 const roll=id===16?1:-1
 const flat=new Quaternion().setFromAxisAngle(new Vector3(0,0,1),roll*Math.PI*.5)
 if(id!==16)flat.multiply(new Quaternion().setFromAxisAngle(new Vector3(1,0,0),Math.PI*.5))
 const side=(from.x-u.x)*Math.cos(rest.a)-(from.z-u.z)*Math.sin(rest.a)<0?-1:1
 let end,yaw
 for(const offset of [.69*side,-.66*side,.45*side,-.45*side]){
  const x=rest.x+Math.cos(rest.a)*offset,z=rest.z-Math.sin(rest.a)*offset
  yaw=rest.a+offset*.42
  const at=d=>({x:x+d*Math.sin(yaw),z:z+d*Math.cos(yaw)})
  if(clearLine(u.host,u.level||0,at(-radius),at(radius),0,.095)){
   end=at(-along)
   break
  }
 }
 if(!end)return
 const stop=new Quaternion().setFromAxisAngle(up,yaw).multiply(flat)
 const tip=new Vector3()
 let low=0
 const p=geo.attributes.position
 for(let i=0;i<p.count;i++)low=Math.min(low,tip.fromBufferAttribute(p,i).multiply(mesh.scale).applyQuaternion(stop).y)
 const target=new Vector3(end.x,rest.y-low*size+.004,end.z)
 const duration=Math.sqrt(Math.max(.05,from.y-target.y)/4.9)
 const inv=new Quaternion()
 body.add(mesh)
 return {
  mesh,
  tick(t){
   const k=Math.min(1,t/duration),b=Math.min(1,Math.max(0,(t-duration)/.192))
   const f=k*.94+b*.06
   // Counter the body's turn so the prop continues on its own trajectory.
   inv.copy(body.quaternion).invert()
   mesh.position.lerpVectors(from,target,f)
   mesh.position.y=from.y+(target.y-from.y)*k*k+.163*b*(1-b)
   mesh.position.sub(body.position).applyQuaternion(inv).divideScalar(size)
   mesh.quaternion.slerpQuaternions(spin,stop,1-(1-k)**2).premultiply(inv)
  }
 }
}
