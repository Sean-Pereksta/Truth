import * as T from '../stonefall/three.module.js'
import {firingLine,watchTargets,crewCamera} from './crew.js'
import {roleAt} from './soldiers.js'
import {hullHalf} from './ship.js'

// Independent radii keep a large convoy from demoting the nearest vessels.
// Hysteresis keeps the watch, sails and gun meshes stable at the boundary.
export function detailAt(distance,ship,q,attended,previous){
 if(attended)return 2
 const limit=Math.max(q.shipDetail,ship.length*3,q.crewRange)+(previous?24:0)
 return distance<=limit?1:0
}
export function crewRadius(q){
 return Math.max(375,q.crewRange+220)
}

const frustum=new T.Frustum(),projection=new T.Matrix4(),bounds=new T.Sphere()
// Use this frame's final camera, including zoom, launch and boarding views.
// Keep nearby decks, falling masts and wrecks conservative. The temporary
// visibility changes must never leak into targeting or the next viewport.
export function drawFleet(renderer,scene,camera,visible,horizon,time){
 camera.updateMatrixWorld()
 frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
 const hidden=[]
 try{
  for(const {s,root,batch,distant} of visible){
   if(root.userData.detail!==2&&!s.sinking){
    bounds.center.copy(root.position)
    bounds.radius=s.length*1.2+10
    if(!frustum.intersectsSphere(bounds)){
     if(root.visible){root.visible=false;hidden.push(root)}
     continue
    }
   }
   if(distant)horizon.draw(root,s,time)
   if(batch){
    const watch=root.userData.watchNode
    horizon.draw(root,s,time,watchTargets(s))
    watch.visible=false
    hidden.push(watch)
   }
  }
  horizon.finish()
  crewCamera(camera)
  renderer.render(scene,camera)
 }finally{
  crewCamera(null)
  for(const node of hidden)node.visible=true
 }
}

// Beyond individual combat range draw the actual surviving ranks in two
// shared batches, including raised muskets, belts and hats in faction colors.
function silhouettes(rifle){
 const vertices=[],colors=[]
 function block(x,y,z,w,h,d,col,pitch=0){
  const mesh=new T.BoxGeometry(w,h,d).toNonIndexed()
  mesh.rotateX(pitch).translate(x,y,z)
  const c=new T.Color(col)
  vertices.push(...mesh.attributes.position.array)
  for(let i=0;i<mesh.attributes.position.count;i++)colors.push(c.r,c.g,c.b)
  mesh.dispose()
 }
 block(0,.43,0,.43,.86,.31,0x443f48)
 block(0,1.07,0,.62,.71,.39,0xffffff)
 block(0,.84,0,.66,.14,.42,0xe1ba77)
 block(0,1.63,0,.42,.42,.4,0xffedd0)
 block(0,1.89,0,.57,.19,.52,rifle?0x2a2132:0xf8e7be)
 if(rifle){
  block(.22,1.35,-.47,.14,.16,1.71,0x3c2c22,.14)
  block(-.17,1.21,-.27,.21,.21,.65,0xfafafa,.37)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.computeVertexNormals()
 return geo
}
export function distantWatch(scene){
 const helper=new T.Object3D(),color=new T.Color()
 const material=new T.MeshLambertMaterial({vertexColors:true})
 const groups=[false,true].map(rifle=>{
  const mesh=new T.InstancedMesh(silhouettes(rifle),material,4096)
  mesh.name=rifle?'Distant musketeers':'Distant sailors'
  mesh.frustumCulled=false;mesh.count=0
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh);return mesh
 })
 function draw(root,s,time,watch){
  if(s.split||s.sinking>2)return
  root.updateMatrix()
  function place(armed,x,z,side,index,tint,y=s.deck+.03,yaw=-side*Math.PI/2){
   const mesh=groups[+armed],i=mesh.count
   if(i>=mesh.instanceMatrix.count)return
   helper.position.set(x,y,z)
   helper.rotation.set(.075*Math.sin(time*2.7+index),yaw,0,'YXZ')
   helper.updateMatrix();helper.matrix.premultiply(root.matrix)
   mesh.setMatrixAt(i,helper.matrix)
   mesh.setColorAt(i,color.set(tint).lerp(white,.22))
   ++mesh.count
  }
  if(watch){
   for(const u of watch)if(!u.level&&!u.mount)
    place(!!(u.specialist||u.musket),u.x,u.z,0,u.index,u.role?.coat||s.color,u.y,u.actor.rotation.y)
   return
  }
  const n=Math.min(s.crew,Math.ceil(s.length*.21))
  for(let i=0;i<n;i++){
   const side=i%2?-1:1,z=(i/n-.48)*s.length*.68
   place(false,side*hullHalf(s,z)*.57,z,side,i,s.color)
  }
  if(s.detachedMarks||!s.musketeers)return
  const line=firingLine(s)
  for(let i=0;i<Math.min(s.musketeers,line.length);i++){
   const side=s.watchSide||(i%2?1:-1)
   place(true,line[i].x*side,line[i].z,side,i,roleAt(s,'musketeers',i)?.coat||s.color)
  }
 }
 const white=new T.Color(0xffffff)
 // Shore ranks share the same mesh batches. World transforms stay in
 // actor data, so shots, orders and AI still see each soldier.
 function infantry(a,t){
  const rifle=!!(a.specialist||a.musket||a.team==='musketeers')
  const group=groups[+rifle],index=group.count
  if(index>=group.instanceMatrix.count)return false
  helper.position.set(a.host.x+a.x,a.y+.04*(a.move||0)*Math.sin(t*10+(a.variant||0)),a.host.z+a.z)
  helper.rotation.set(a.stun?.3:a.action==='fire'?-.1:0,a.a||0,0,'YXZ')
  helper.updateMatrix()
  group.setMatrixAt(index,helper.matrix)
  group.setColorAt(index,color.set(a.color??a.host.color).lerp(white,.19))
  group.count++
  return true
 }
 return {draw,infantry,begin(){for(const group of groups)group.count=0},finish(){
  for(const group of groups)if(group.count){
   group.instanceMatrix.needsUpdate=true
   group.instanceColor.needsUpdate=true
  }
 }}
}
