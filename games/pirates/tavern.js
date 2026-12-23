import * as T from '../stonefall/three.module.js'
import {makePirate,pose} from './crew.js'

// Separate interior and camera, sharing the sea renderer. The room keeps
// its own clock while the solo voyage is paused at the counter.
export function taproom(renderer){
 const scene=new T.Scene(),eye=new T.PerspectiveCamera(56,1,.05,45)
 scene.background=new T.Color(0x291612)
 scene.fog=new T.FogExp2(0x4b2514,.038)
 scene.add(new T.HemisphereLight(0xffdbb5,0xa25d41,1.35))
 const oak=0x744225,iron=0x292425,beam=0x412116,brass=0xb77b35
 const box=new T.BoxGeometry(),round=new T.CylinderGeometry(.5,.5,1,12)
 const batches=new Map(),piece=new T.Object3D()
 function place(color,x,y,z,w,h,d,shape=box,a=0){
  const key=[color,shape.id].join('-')
  if(!batches.has(key))batches.set(key,{shape,color,matrices:[]})
  piece.position.set(x,y,z);piece.scale.set(w,h,d);piece.rotation.set(0,0,a)
  piece.updateMatrix();batches.get(key).matrices.push(piece.matrix.clone())
 }
 const tub=(color,x,y,z,r,h)=>place(color,x,y,z,r,h,r,round)
 function cask(x,z){
  tub(oak,x,.61,z,.86,1.2)
  for(const y of [.09,.35,.91,1.15])tub(iron,x,y,z,.9,.065)
  tub(0x99613a,x,1.22,z,.78,.03)
 }
 function bottle(x,y,z,i){
  const color=[0x305341,0x8f4b1e,0x225150][i%3]
  tub(color,x,y+.13,z,.13,.26);tub(color,x,y+.30,z,.067,.14)
  tub(0xe3b97d,x,y+.12,z,.135,.09);tub(brass,x,y+.38,z,.063,.03)
 }
 for(let i=0;i<34;i++){
  place([0x875333,0x925b36,0x75472e][i%3],0,-.064,-6+i*.4,16,.12,.392)
  place(i%2?0x884928:oak,-7.88+i*.48,2.35,-6.22,.466,4.7,.18)
 }
 place(beam,0,4.69,0,16,.24,13)
 for(let side of [-1,1]){
  place(oak,side*8,2.33,0,.16,4.7,13)
  for(let z=-6;z<7;z+=3){
   place(beam,side*7.77,2.3,z,.37,4.6,.35)
   place(beam,0,4.38,z,16,.32,.31)
   place(beam,side*6.91,3.84,z,.24,2.26,.29,box,-side*.83)
  }
  for(const x of [side*3.7,side*7.12])place(beam,x,2.3,-6,.34,4.6,.42)
  const pane=side*5.46
  place(0x86c6db,pane,2.41,-6,2.6,2.28,.17)
  for(let n=-2;n<=2;n++)place(beam,pane+n*.62,2.41,-5.86,.069,2.39,.12)
  for(let n=-1;n<=1;n++)place(beam,pane,2.41+n*1.14,-5.85,2.71,.1,.15)
  place(oak,pane,1.2,-5.77,2.9,.18,.38)
  cask(side*6.84,-4.81);cask(side*6.4,-3.91)
  for(let z of [-1.58,2.42]){
   const x=side*4.24
   tub(beam,x,.46,z,.43,.92);tub(0x94522d,x,.94,z,2.22,.13)
   for(const dx of [-1.33,1.33]){
    tub(beam,x+dx,.23,z,.28,.46);tub(oak,x+dx,.51,z,.56,.1)
    tub(brass,x+dx*.49,1.14,z,.18,.25)
   }
   bottle(x-.21,1,z+.25,2)
   tub(0xffdfa6,x+.3,1.14,z,.09,.28)
   tub(0xffb74d,x+.3,1.33,z,.058,.12)
   place(0xd7ba88,x-.19,1.02,z-.34,.48,.02,.31)
  }
 }
 for(let i=0;i<4;i++){
  const y=1+i*.7
  place(beam,0,y,-5.84,6.9,.09,.51)
  for(let n=0;n<20;n++)if((n+i)%4)bottle(n*.33-3.1,y+.045,-5.72,n+i)
 }
 place(beam,0,.57,-3.98,7.33,1.14,.74)
 for(let i=0;i<18;i++)place(oak,i*.396-3.36,.55,-3.57,.38,1,.11)
 place(0xaa6737,0,1.16,-3.98,7.62,.15,1.06)
 for(let i=0;i<6;i++)bottle(-2.9+i*1.12,1.24,-4,i)
 for(let x of [-3,3]){
  place(iron,x,3.99,-.6,.036,1.09,.036)
  tub(brass,x,3.41,-.6,.52,.12);tub(0xffc060,x,3.13,-.6,.34,.46);tub(brass,x,2.86,-.6,.43,.1)
 }
 for(const {shape,color,matrices} of batches.values()){
  const glow=color===0xffc060||color===0x86c6db||color===0xffb74d
  const mesh=new T.InstancedMesh(shape,glow?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color}),matrices.length)
  matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));scene.add(mesh)
 }
 const lamps=[-3,3].map(x=>{
  const light=new T.PointLight(0xffac55,21,10);light.position.set(x,2.83,-.6);scene.add(light);return light
 })
 const patrons=[0xa35633,0x31595f,0xa53228,0x283655,0x446742,0x653044].map((color,i)=>{
  const m=makePirate(color,false,i)
  scene.add(m);return m
 })
 return time=>{
  const aspect=renderer.domElement.width/renderer.domElement.height
  eye.aspect=aspect;eye.fov=aspect<1?71:53;eye.updateProjectionMatrix()
  eye.position.set(Math.sin(time*.18)*.12,1.72,5.73);eye.lookAt(0,1.54,-3.8)
  lamps.forEach((light,i)=>light.intensity=29+Math.sin(time*6+i)+.7*Math.sin(time*13-i))
  patrons.forEach((m,i)=>{
   const side=i%2?1:-1,t=time*(i===0?.52:.39)+i*2.3
   if(!i)m.position.set(1.84*Math.sin(t),0,-4.93)
   else if(i<=2)m.position.set(side*2.18,0,Math.sin(t)*2.86+.26)
   else if(i<5)m.position.set(side*4.35,0,-.09)
   else m.position.set(-2.96,0,-2.86)
   m.rotation.y=i===0?Math.PI+Math.cos(t)*.5:i<=2?Math.PI*(.5+.5*Math.tanh(6*Math.cos(t))):i===5?0:-side*.7
   pose(m,time+i,i<3?Math.abs(Math.cos(t))*.86:0)
  })
  renderer.render(scene,eye)
 }
}
