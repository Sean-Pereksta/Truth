import {Group,Mesh,MeshLambertMaterial,CylinderGeometry,TorusGeometry,Vector3} from '../stonefall/three.module.js'
import {hullHalf,mastLocations} from './ship.js'
import {castTime,clamp} from './voyage.js'
import {grip,pose,watchTargets} from './crew.js'

// Grapnels fly between moving rails. Their lines become taut before either
// hull is hauled in. Reuse the same hardware for every encounter.
export function rigging(scene){
 const up=new Vector3(0,1,0),dir=new Vector3(),start=new Vector3(),end=new Vector3(),hand=new Vector3()
 const cord=new CylinderGeometry(1,1,1,7)
 const rope=new MeshLambertMaterial({color:0xdcb16b}),iron=new MeshLambertMaterial({color:0x535350})
 const fraying=new MeshLambertMaterial({color:0xff6d34,emissive:0x70250e})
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
  return {z,wire,hook,loose:new Vector3(),snap:-1}
 }
 const tackles=[grapple(-.23),grapple(.24)]
 function rail(s,side,z,out){
  out.set(side*hullHalf(s,z),s.deck+.86,z)
  s.view.localToWorld(out)
 }
 function chop(b,side,z,phase,actors,crew,time){
  // Use a living sailor at the hook, including a defender already mustered.
  const x=-side*hullHalf(b,z)
  let cutter,reach=2.5
  const offer=m=>{
   if(!m?.visible)return
   const p=m.position,d=Math.hypot(x-p.x,z-p.z)
   if(d>=reach||Math.abs(p.y-b.deck)>.3)return
   cutter=m;reach=d
  }
  for(const u of actors)if(u.host===b&&u.foe&&u.hp>0&&!u.level&&!u.specialist)offer(crew.get(u))
  if(!cutter)for(const u of watchTargets(b))if(!u.level&&!u.specialist&&!u.reloading)offer(u.actor)
  if(!cutter)return
  cutter.rotation.y=Math.atan2(cutter.position.x-x,cutter.position.z-z)
  pose(cutter,time,0,'overhead',phase)
 }
 function tow(g,f,b,actors=[],crew){
  const job=g.cutters
  for(const [i,tackle] of tackles.entries()){
   const {z,wire,hook,loose}=tackle
   const lost=(b?job:tackle.job)?.cut>i
   if(!b||lost){
    // Even after the last rope lets go, draw its end whipping back aboard.
    if(lost&&hook.visible){tackle.snap=g.t;loose.copy(hook.position)}
    hook.visible=false
    const t=(g.t-tackle.snap)/.42
    wire.visible=t>=0&&t<1
    if(wire.visible){
     rail(f,g.side,z*Math.min(f.length,tackle.length),start)
     end.lerpVectors(loose,start,t)
     end.y+=Math.sin(t*Math.PI)*.75-t*.52
     span(wire,start,end,.068)
    }
    continue
   }
   tackle.snap=-1;tackle.job=job;tackle.length=b.length
   hook.visible=wire.visible=true
   const at=z*Math.min(f.length,b.length),post=job?(i?.181:-.139)*b.length:at
   const left=job?.next-g.t,threat=job&&!job.stopped&&i===job.cut&&left<1.5
   wire.material=threat?fraying:rope
   if(threat&&left<.46)chop(b,g.side,post,clamp((.46-left)/.93),actors,crew,g.t)
   rail(f,g.side,at,start);rail(b,-g.side,post,end)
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
