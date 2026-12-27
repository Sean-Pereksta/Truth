import * as T from '../stonefall/three.module.js'
import {firingLine,watchPoses,crewCamera} from './crew.js'
import {fleetHulls} from './fleet-hulls.js'
import {renderGunRoom} from './reserve.js'
import {watchDraw} from './watch-draw.js'
import {batteryBatch,frameBattery} from './gunview.js'
import {roleAt} from './soldiers.js'
import {hullHalf,updateShip} from './ship.js'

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

// A magnified view only needs extra geometry inside its sight line.
// The hull radius, off-centre shoulder, sight sway and the complete path
// of a bullet already in flight remain in the conservative envelope.
export function sightCone(origin,yaw,aspect,zoom,range,rounds){
 const x=-Math.sin(yaw),z=-Math.cos(yaw)
 const width=Math.min(1,Math.max(.075,.53*aspect/Math.max(1,zoom)+.045))
 const flights=[]
 for(const b of rounds||[]){
  if(!b.shooter?.hero||!b.weapon?.scope)continue
  const speed=Math.hypot(b.vx,b.vz)
  if(speed>0)flights.push({x:b.x,z:b.z,u:b.vx/speed,v:b.vz/speed,d:b.life*speed})
 }
 return (s,d,r=s.length*.56+6)=>{
  const dx=s.x-origin.x,dz=s.z-origin.z
  if(d<=range+r&&dx*x+dz*z>=-r&&Math.abs(dx*z-dz*x)<=r+width*d)return true
  for(const f of flights){
   const u=s.x-f.x,v=s.z-f.z
   const a=u*f.u+v*f.v
   if(a>=-r&&a<=f.d+r&&Math.abs(u*f.v-v*f.u)<=r+f.d*.04)return true
  }
  return false
 }
}

const frustum=new T.Frustum(),projection=new T.Matrix4(),bounds=new T.Sphere()
// Use this frame's final camera, including zoom, launch and boarding views.
// Keep nearby decks, falling masts and wrecks conservative. The temporary
// visibility changes must never leak into targeting or the next viewport.
export function drawFleet(renderer,scene,camera,visible,horizon,time,wind){
 camera.updateMatrixWorld()
 frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
 const hidden=[],rows=[]
 const watch=horizon.watch,combine=watch&&scene.matrixWorldAutoUpdate
 try{
  for(const {s,root,batch,distant,pending,gunRoom} of visible){
   if(root.userData.detail!==2&&!s.sinking){
    bounds.center.copy(root.position)
    bounds.radius=s.length*1.2+10
    if(!frustum.intersectsSphere(bounds)){
     if(root.visible){root.visible=false;hidden.push(root)}
     continue
    }
   }
   if(pending!=null){
    updateShip(root,s,time,wind)
    root.userData.detailTick=pending
   }
   if(visible.length>8&&!s.sinking)horizon.hulls?.collect(root,frustum)
   if(root.userData.detail===2)frameBattery(root,camera,renderer.domElement?.height)
   if(root.userData.detail===1)renderGunRoom(root,s,time,gunRoom?camera.position:null)
   if(visible.length>8&&root.userData.detail===1)horizon.batteries?.draw(root,hidden,frustum)
   if(distant){
    horizon.draw(root,s,time,null,frustum)
    // The far-deck pass already includes the gun crews at their mounts.
    for(const u of s.gunWatch||[])if(u.actor?.visible){
     u.actor.visible=false;hidden.push(u.actor)
    }
   }
   if(batch){
    const watch=root.userData.watchNode
    const crew=watchPoses(s,rows)
    horizon.draw(root,s,time,crew,frustum)
    if(watch?.visible){watch.visible=false;hidden.push(watch)}
    // Gunners share the gun mount group, outside the weather-deck watch.
    for(const u of s.gunWatch||[])if(u.actor?.visible){
     horizon.gunner?.(root,s,time,u,frustum);u.actor.visible=false;hidden.push(u.actor)
    }
   }
  }
  horizon.finish()
  horizon.hulls?.draw(hidden)
  crewCamera(camera,frustum,hidden,renderer.domElement?.height,combine?watch.collect:null)
  // Assemble the watch between Three's matrix update and its render list.
  // The matrices must be evaluated exactly once even in split screen.
  if(combine){
   scene.updateMatrixWorld()
   if(visible.length>8)horizon.colours?.prepare(visible,frustum,hidden)
   scene.matrixWorldAutoUpdate=false
  }
  watch?.prepare(hidden)
  renderer.render(scene,camera)
 }finally{
  if(combine)scene.matrixWorldAutoUpdate=true
  horizon.hulls?.finish()
  horizon.colours?.finish()
  watch?.finish()
  crewCamera(null)
  for(const node of hidden)node.visible=true
 }
}

// Beyond individual combat range draw the actual surviving ranks in two
// shared batches, including raised muskets, belts and hats in faction colors.
function silhouettes(rifle,seated=false){
 const vertices=[],colors=[],index=[]
 // Keep a flat normal per face, but share the two corners common to
 // both triangles. Trim the hidden ends of sleeves, belts and joints.
 function form(x,y,z,h,a,b,aspect,tint,angle=0,n=5,top=true,bottom=true){
  const shape=new T.CylinderGeometry(a,b,h,n,1,true)
  shape.scale(1,1,aspect).rotateX(angle).translate(x,y,z)
  const c=new T.Color(tint),p=shape.attributes.position
  function point(i){
   vertices.push(p.getX(i),p.getY(i),p.getZ(i))
   colors.push(c.r,c.g,c.b)
  }
  for(let i=0;i<n;i++){
   const start=vertices.length/3
   point(i);point(i+n+1);point(i+n+2);point(i+1)
   index.push(start,start+1,start+3,start+1,start+2,start+3)
  }
  function end(first,step){
   const start=vertices.length/3
   for(let i=0;i<n;i++)point(first+step*i)
   for(let i=2;i<n;i++)index.push(start,start+i-1,start+i)
  }
  if(top)end(0,1)
  if(bottom)end(2*n,-1)
  shape.dispose()
 }
 const offset=seated?-.44:0
 for(const side of [-1,1]){
  if(!seated)form(side*.13,.38,side*.044,.76,.141,.081,.95,0x423641,.094*side,4,false)
  form(side*.257,1.16+offset,-.088,.42,.103,.08,1,0xe4c79d,rifle?1.37:.81,4,true,false)
 }
 form(0,1.1+offset,0,.62,.306,.22,.67,0xffffff)
 form(0,.86+offset,0,.13,.258,.25,.79,0xd28f50,0,5,true,false)
 form(0,1.56+offset,-.035,.335,.174,.138,1,0xffd0a0,0,5,false,false)
 form(0,1.762+offset,0,.164,.166,.285,.96,rifle?0x27192b:0xffe9bc)
 if(rifle)form(.158,1.297+offset,-.55,1.48,.046,.087,1,0x43261c,Math.PI*.52,4)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setIndex(index)
 geo.computeVertexNormals()
 return geo
}
export function distantWatch(scene){
 const batteries=batteryBatch(scene)
 const helper=new T.Object3D(),color=new T.Color(),white=new T.Color(0xffffff)
 const material=new T.MeshLambertMaterial({vertexColors:true})
 const groups=Array.from({length:4},(_,index)=>{
  const rifle=!!(index&1),seated=index>1
  const mesh=new T.InstancedMesh(silhouettes(rifle,seated),material,seated?1024:4096)
  mesh.name=seated?(rifle?'Distant boat rifles':'Distant rowers'):rifle?'Distant musketeers':'Distant sailors'
  mesh.frustumCulled=false;mesh.count=0
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.setColorAt(0,white)
  mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  scene.add(mesh);return mesh
 })
 // A mast can be visible while the deck is off screen. Allow for the
 // longest weapon, and keep the physical post in the simulation.
 const body=new T.Sphere(new T.Vector3(),2.55)
 function inView(view,matrix,x,y,z){
  if(!view)return true
  body.center.set(x,y,z).applyMatrix4(matrix)
  return view.intersectsSphere(body)
 }
 function gunner(root,s,time,u,view){
  if(s.split||s.sinking>2)return
  const mesh=groups[0],i=mesh.count
  if(i>=mesh.instanceMatrix.count||!inView(view,root.matrix,u.x,u.y,u.z))return
  helper.position.set(u.x,u.y,u.z)
  helper.rotation.set(-.12,u.actor.rotation.y,0,'YXZ')
  helper.updateMatrix();helper.matrix.premultiply(root.matrix)
  mesh.setMatrixAt(i,helper.matrix);mesh.setColorAt(i,color.set(s.color).lerp(white,.22))
  mesh.count++
 }
 function draw(root,s,time,watch,view){
  if(s.split||s.sinking>2)return
  root.updateMatrix()
  function place(armed,x,z,side,index,tint,y=s.deck+.03,yaw=-side*Math.PI/2,lean=0){
   const mesh=groups[+armed],i=mesh.count
   if(i>=mesh.instanceMatrix.count||!inView(view,root.matrix,x,y,z))return
   helper.position.set(x,y,z)
   helper.rotation.set(lean+.075*Math.sin(time*2.7+index),yaw,0,'YXZ')
   helper.updateMatrix();helper.matrix.premultiply(root.matrix)
   mesh.setMatrixAt(i,helper.matrix)
   mesh.setColorAt(i,color.set(tint).lerp(white,.22))
   ++mesh.count
  }
  if(watch){
   for(const u of watch)if(!u.level)
    place(!!(u.specialist||u.musket),u.x,u.z,0,u.index,u.role?.coat||s.color,u.y,u.actor.rotation.y,u.lean)
   return
  }
  for(const u of s.gunWatch||[])if(u.actor.visible)place(false,u.x,u.z,0,u.index,s.color,u.y,u.actor.rotation.y)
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
 function seat(parent,b,u){
  const group=groups[u.armed?3:2],index=group.count
  if(index>=group.instanceMatrix.count)return false
  helper.position.set(u.x,0,u.z)
  helper.rotation.set(u.lean-.046,u.armed?-u.side*1.05:u.side*.05,0,'YXZ')
  helper.updateMatrix();helper.matrix.premultiply(parent.matrixWorld)
  group.setMatrixAt(index,helper.matrix)
  group.setColorAt(index,color.set(b.color??0x226570).lerp(white,.31))
  group.count++
  return true
 }
 return {draw,gunner,infantry,seat,batteries,hulls:fleetHulls(scene),watch:watchDraw(scene),begin(){batteries.begin();for(const group of groups)group.count=0},finish(){
  batteries.finish()
  for(const group of groups){
   group.visible=group.count>0
   if(!group.visible)continue
   for(const attr of [group.instanceMatrix,group.instanceColor]){
    attr.clearUpdateRanges?.()
    attr.addUpdateRange?.(0,group.count*attr.itemSize)
    attr.needsUpdate=true
   }
  }
 }}
}
