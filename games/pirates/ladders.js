import * as T from '../stonefall/three.module.js'
import {hullHalf} from './ship.js'

// Live in the receiving ship's space, even when the empty launch has
// already slipped away. Each ladder is a single instanced draw.
function makeLadder(target,lane){
 const height=target.deck,z=lane.z,side=lane.side,x=lane.x
 const size=Math.ceil((height+1.5)/.35)
 const mesh=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,7),
  new T.MeshStandardMaterial({roughness:.79}),size*3+20)
 mesh.name='Boarding ladder'
 mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true
 const piece=new T.Object3D(),up=new T.Vector3(0,1,0),delta=new T.Vector3(),paint=new T.Color()
 function span(a,b,r,color){
  piece.position.lerpVectors(a,b,.5)
  delta.subVectors(b,a)
  piece.scale.set(r,delta.length(),r)
  piece.quaternion.setFromUnitVectors(up,delta.normalize())
  piece.updateMatrix();mesh.setMatrixAt(mesh.count,piece.matrix)
  mesh.setColorAt(mesh.count++,paint.set(color))
 }
 mesh.count=0
 const p=(y,d,r=0)=>new T.Vector3(x-side*r,y,z+d)
 const lip=side*x-hullHalf(target,z)+.13
 for(const d of [-.32,.32]){
  span(p(-.43,d),p(height+1.12,d),.038,0xc28b4d)
  span(p(height+1.12,d),p(height+1.08,d,lip),.046,0xc99154)
  span(p(height+1.08,d,lip),p(height+.58,d,lip),.052,0x3c3540)
  span(p(height+.58,d,lip),p(height+.64,d,lip-.19),.046,0x352f3b)
  span(p(height+.98,d),p(height+1.13,d),.072,0x4b3028)
  span(p(height+1.1,d,.031),p(height+1.1,d,.13),.068,0x966035)
 }
 for(let k=0;k<size;k++){
  const y=height+.68-.35*k
  span(p(y,-.401),p(y,.401),.056,k%2?0xe8ac66:0xd79345)
  for(const d of [-.32,.32])span(p(y-.077,d),p(y+.067,d),.071,0x69402b)
 }
 return mesh
}

export function boardingLadders(){
 const current=new Map()
 return (hero,actors,boats)=>{
  for(const record of current.values())record.used=false
  function show(s,lane){
   if(!lane||!s?.view?.parent||s.split||lane.fixed&&s.view.userData.detail===2)return
   const key=s.id+'-'+lane.side+'-'+lane.z.toFixed(3)
   let record=current.get(key)
   if(!record||record.parent!==s.view){
    const mesh=makeLadder(s,lane)
    s.view.add(mesh)
    current.set(key,record={mesh,parent:s.view})
   }
   record.used=true
  }
  if(hero)show(hero.target,hero.lane)
  for(const b of boats||[])if(b.along)for(const lane of b.ladders||[])show(b.along,lane)
  for(const u of actors)if(u.entry?.from.lane)show(u.host,u.entry.from.lane)
  for(const [key,{mesh,used}] of current)if(!used){
   if(mesh.parent?.parent){
    mesh.removeFromParent();mesh.dispose()
    mesh.geometry.dispose();mesh.material.dispose()
   }
   current.delete(key)
  }
 }
}
