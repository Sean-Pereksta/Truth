import {Group,Mesh,MeshLambertMaterial,CylinderGeometry,TorusGeometry,Vector3} from '../stonefall/three.module.js'
import {hullHalf,mastLocations} from './ship.js'
import {castTime,clamp} from './voyage.js'
import {grip} from './crew.js'

// Grapnels fly between moving rails. Their lines become taut before either
// hull is hauled in. Reuse the same hardware for every encounter.
export function rigging(scene){
 const up=new Vector3(0,1,0),dir=new Vector3(),start=new Vector3(),end=new Vector3(),hand=new Vector3()
 const cord=new CylinderGeometry(1,1,1,7)
 const rope=new MeshLambertMaterial({color:0xdcb16b}),iron=new MeshLambertMaterial({color:0x535350})
 const ring=new TorusGeometry(.165,.05,6,12)
 const lines=[]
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
 let used=0
 function begin(){
  for(const line of lines)line.visible=false
  used=0
 }
 function swing(s,m,z){
  if(!lines[used]){
   const line=new Mesh(cord,rope)
   lines.push(line);scene.add(line)
  }
  const line=lines[used++]
  line.visible=true
  grip(m,hand)
  const spar=mastLocations(s).reduce((a,b)=>Math.abs(a*s.length-z)<Math.abs(b*s.length-z)?a:b)
  start.set(0,s.deck+(s.length*.55+6)*.66,spar*s.length)
  s.view.localToWorld(start)
  span(line,start,hand,.045)
 }
 return {tow,begin,swing}
}
