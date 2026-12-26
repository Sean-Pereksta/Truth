import {Group,Mesh,MeshLambertMaterial,CylinderGeometry,TorusGeometry,Vector3,InstancedMesh,Object3D,Color} from '../stonefall/three.module.js'
import {hullHalf,boardingBlock} from './ship.js'
import {castTime,clamp} from './voyage.js'
import {grip} from './crew.js'

// Grapnels fly between moving rails. Their lines become taut before either
// hull is hauled in. Reuse the same hardware for every encounter.
export function rigging(scene){
 const up=new Vector3(0,1,0),dir=new Vector3(),start=new Vector3(),end=new Vector3(),hand=new Vector3()
 const cord=new CylinderGeometry(1,1,1,7)
 const rope=new MeshLambertMaterial({color:0xdcb16b}),iron=new MeshLambertMaterial({color:0x535350})
 const ring=new TorusGeometry(.165,.05,6,12)
 // A single draw covers all active lines, their whipping and loose ends.
 const snag=new InstancedMesh(cord,new MeshLambertMaterial(),1200)
 snag.name='Boarding lines';snag.frustumCulled=false;snag.count=0;snag.visible=false
 scene.add(snag)
 const sample=new Object3D(),tint=new Color(),low=new Vector3(),tail=new Vector3(),joint=new Vector3()
 function length(a,b,r,color){
  if(snag.count>=snag.instanceMatrix.count)return
  span(sample,a,b,r)
  sample.updateMatrix()
  snag.setMatrixAt(snag.count,sample.matrix)
  snag.setColorAt(snag.count++,tint.setHex(color))
 }
 function span(segment,a,b,r){
  segment.position.lerpVectors(a,b,.5)
  segment.scale.set(r,a.distanceTo(b),r)
  segment.quaternion.setFromUnitVectors(up,dir.subVectors(b,a).normalize())
 }
 function grapple(z){
  const wire=new Mesh(cord,rope),hook=new Group()
  const stem=new Mesh(cord,iron)
  stem.scale.set(.085,.84,.085)
  stem.position.y=.42
  hook.add(stem,new Mesh(ring,iron))
  for(let i=0;i<3;i++){
   const fork=new Group(),arm=new Mesh(cord,iron),tip=new Mesh(cord,iron)
   arm.scale.set(.065,.49,.065);arm.rotation.z=1.22;arm.position.set(.22,.75,0)
   tip.scale.set(.047,.34,.047);tip.rotation.z=-.26;tip.position.set(.41,.51,0)
   fork.add(arm,tip);fork.rotation.y=i*2*Math.PI/3;hook.add(fork)
  }
  scene.add(wire,hook)
  return {z,wire,hook}
 }
 const pairs=[[grapple(-.23),grapple(.24)]]
 function rail(s,side,z,out){
  out.set(side*hullHalf(s,z),s.deck+.86,z)
  s.view.localToWorld(out)
 }
 function tow(g,f,b){
  let count=1
  drawPair(g,f,b,pairs[0])
  for(const t of g.tethers||[]){
   const base=g.ships.find(a=>a.id===t.base),ship=g.ships.find(a=>a.id===t.ship)
   if(!base?.view?.parent||!ship?.view?.parent)continue
   const tackle=pairs[count++]??=[grapple(-.23),grapple(.24)]
   drawPair({...t,t:g.t,incoming:true},base,ship,tackle)
  }
  for(let i=count;i<pairs.length;i++)for(const {wire,hook} of pairs[i])wire.visible=hook.visible=false
 }
 function drawPair(g,f,b,tackles){
  for(const {z,wire,hook} of tackles){
   wire.visible=hook.visible=!!b
   if(!b)continue
   const at=z*Math.min(f.length,b.length)
   rail(f,g.side,at,start);rail(b,-g.side,at,end)
   if(g.incoming){hand.copy(start);start.copy(end);end.copy(hand)}
   const progress=clamp((g.t-(g.grappleAt??-1))/castTime)
   const distance=start.distanceTo(end)
   hook.position.lerpVectors(start,end,progress)
   hook.position.y+=4*progress*(1-progress)*Math.min(6,distance*.24)
   hook.quaternion.setFromUnitVectors(up,dir.subVectors(end,start).normalize())
   span(wire,start,hook.position,.075)
  }
 }
 function begin(){snag.count=0;snag.visible=false}
 function swing(s,target,m,z,side,p){
  const source=s?.view?.parent?s:target
  if(!source?.view?.parent)return
  const home=source===s
  // The working block follows the rig even as the receiving ship heels.
  let attached=boardingBlock(source,home?side:-side,z,start)
  if(!attached&&target?.view?.parent)attached=boardingBlock(target,-side,z,start)
  if(!attached)return
  grip(m,hand)
  grip(m,low,1)
  if(p>.76){
   // The lower hand lets go to brace for the landing.
   low.subVectors(hand,start).normalize().multiplyScalar(.181).add(hand)
  }
  length(start,hand,.037,0xe6bb74)
  joint.lerpVectors(hand,start,Math.min(1,.19/start.distanceTo(hand)))
  length(hand,joint,.043,0xdeb476)
  length(hand,low,.035,0xffd783)
  const recoil=.13+.19*Math.sin(p*Math.PI)
  tail.set(0,0,recoil).applyQuaternion(m.quaternion)
  if(m.parent)tail.transformDirection(m.parent.matrixWorld).multiplyScalar(recoil)
  tail.add(low);tail.y-=.511
  joint.lerpVectors(low,tail,.49);joint.y-=.045
  length(low,joint,.037,0xdeac65);length(joint,tail,.038,0xe9c277)
  end.lerpVectors(tail,joint,.312)
  length(tail,end,.057,0x70402a)
  joint.lerpVectors(tail,end,.56);length(tail,joint,.06,0xd0944e)
  snag.visible=snag.count>0
  if(snag.visible)snag.instanceMatrix.needsUpdate=snag.instanceColor.needsUpdate=true
 }
 return {tow,begin,swing}
}
