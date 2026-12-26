import * as T from '../stonefall/three.module.js'
import {depthAt} from './depth.js'

const {sin,cos,PI,max,min}=Math
// All movement is presentation-only. Independent phase functions keep
// wildlife out of the combat RNG, target index, saves and time step.
function creature(){
 const points=[],tints=[],c=new T.Color()
 function face(tint,...vertices){
  c.setHex(tint)
  for(let i=2;i<vertices.length;i++)for(const p of [vertices[0],vertices[i-1],vertices[i]]){
   points.push(...p);tints.push(c.r,c.g,c.b)
  }
 }
 function loft(sections,n,top,side,belly){
  let previous
  for(const [z,y,w,h] of sections){
   const ring=Array.from({length:n},(_,i)=>[w*sin(i*PI*2/n),y+h*cos(i*PI*2/n),z])
   if(previous)for(let i=0;i<n;i++){
    const j=(i+1)%n,a=cos((i+.5)*PI*2/n)
    face(a>.35?top:a<-.23?belly:side,previous[i],previous[j],ring[j],ring[i])
   }
   previous=ring
  }
 }
 function mesh(name,count,uniform,motion){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  geo.computeVertexNormals()
  geo.setAttribute('phase',new T.InstancedBufferAttribute(Float32Array.from({length:count},(_,i)=>i*2.338),1))
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  mat.onBeforeCompile=shader=>{
   shader.uniforms.clockTime=uniform
   shader.vertexShader='uniform float clockTime;attribute float phase;\n'+shader.vertexShader.replace('#include <begin_vertex>',motion)
  }
  mat.customProgramCacheKey=()=>name
  const batch=new T.InstancedMesh(geo,mat,count)
  batch.name=name;batch.frustumCulled=false;batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return batch
 }
 return {loft,face,mesh}
}
function tern(clock){
 const {face,loft,mesh}=creature()
 loft([[-.41,.05,0,0],[-.36,.086,.07,.07],[-.21,.03,.105,.12],[-.04,0,.131,.119],[.27,.015,.086,.062],[.47,.018,.01,.01]],7,0xcbd5dc,0xfff2d4,0xffffff)
 face(0xef912d,[-.034,.11,-.36],[.034,.11,-.36],[0,.041,-.56],[0,.036,-.35])
 for(const s of [-1,1]){
  face(0xf7f5ee,[0,.02,.25],[s*.1,.03,.24],[s*.19,.07,.53],[0,.04,.47])
  const a=[s*.055,.03,-.18],b=[s*.08,.03,.18],u=[s*.59,.165,-.14],v=[s*.72,.135,.13]
  face(0xfff8df,a,b,v,u)
  face(0xecece8,b,[s*.52,.096,.21],v)
  face(0xdfebf1,u,v,[s*1.01,.05,.19],[s*.94,.08,.044])
  face(0x293a49,[s*.94,.08,.044],[s*1.01,.05,.19],[s*1.29,-.008,.31],[s*1.18,.014,.19])
 }
 return mesh('Terns',24,clock,`
 vec3 transformed=position;
 float glide=smoothstep(.04,.72,sin(clockTime*1.62+phase));
 float stroke=sin(clockTime*12.4+phase)*glide;
 float span=abs(position.x);
 transformed.y+=max(0.,span-.12)*(.61*stroke-.10);
 transformed.x*=1.-.17*stroke*stroke;
 transformed.z+=max(0.,span-.35)*.13*glide*cos(clockTime*12.4+phase);
 `)
}
function dolphin(clock){
 const {face,loft,mesh}=creature()
 const slate=0x39617b,blue=0x59869a
 loft([[-1.53,.012,0,0],[-1.47,.018,.07,.056],[-1.21,.021,.103,.071],[-1.09,.075,.18,.18],
  [-.89,.064,.261,.259],[-.54,.043,.31,.307],[-.15,0,.337,.323],[.23,-.014,.302,.287],[.61,-.026,.23,.224],
  [1,-.05,.14,.157],[1.36,-.018,.064,.089],[1.56,.014,.02,.026],[1.64,.024,0,0]],12,slate,blue,0xe4eee6)
 for(const s of [-1,1]){
  // The horizontal flukes and flippers follow the tail stroke.
  face(slate,[0,.01,1.2],[s*.38,.02,1.43],[s*.51,-.01,1.7],[s*.25,.014,1.62],[0,.044,1.59])
  face(blue,[s*.18,-.12,-.78],[s*.37,-.23,-.59],[s*.61,-.38,-.06],[s*.36,-.27,-.21],[s*.19,-.11,-.27])
  face(slate,[0,.22,-.15],[s*.045,.4,.13],[0,.72,.49],[s*.04,.424,.364],[0,.19,.52])
  face(0x102843,[s*.264,.088,-.92],[s*.269,.132,-.9],[s*.275,.102,-.824],[s*.269,.063,-.88])
 }
 return mesh('Bow riders',3,clock,`
 vec3 transformed=position;
 float stroke=sin(clockTime*6.8+phase-position.z*.88);
 transformed.y+=.19*stroke*smoothstep(.05,1.52,position.z);
 transformed.y+=.06*stroke*max(0.,position.z-1.2);
 `)
}
export function wildlife(scene,u,height){
 const birds=tern(u.clockTime),pod=dolphin(u.clockTime),actor=new T.Object3D()
 scene.add(birds,pod)
 let port=null
 function place(batch,i,x,y,z,yaw,pitch,roll,scale){
  actor.position.set(x,y,z);actor.rotation.set(pitch,yaw,roll,'YXZ')
  actor.scale.setScalar(scale);actor.updateMatrix()
  batch.setMatrixAt(i,actor.matrix)
 }
 return function animate(time,day,weather,coasts,f,quality){
  const p=coasts[0]
  if(!port||port!==p&&p&&f&&Math.hypot(f.x-port.x,f.z-port.z)>600)port=p
  birds.visible=!!port&&day>.24&&weather<.77&&quality>0
  if(birds.visible){
   birds.count=quality<2?10:24
   for(let i=0;i<birds.count;i++){
    const group=i>>2,member=i%4
    const radius=port.r+41+20*group+member*4
    const phi=time*(7.4+group*.21)/radius+group*1.24+member*.061+.09*sin(i)
    const a=phi+sin(i*1.2+time*.2)*.073
    const x=port.x+sin(a)*radius,z=port.z+cos(a)*radius
    const y=10+7*(group%4)+1.9*member+4.6*sin(time*.54+i)+2.1*sin(a*4)
    place(birds,i,x,y,z,a-PI*.5,.23*cos(time*.54+i),-.13+.26*sin(i+time*.67),.83+.27*sin(i*19))
   }
   birds.instanceMatrix.needsUpdate=true
  }
  pod.visible=false
  const track=u.breach.value
  for(const q of track)q.set(1e5,1e5,-1)
  if(!f||f.sinking||quality<1||weather>.53||day<.35||f.speed<3.8)return
  const now=(time+23)%32
  if(now>10)return
  const dir=sin(f.a),cosine=cos(f.a),hand=Math.floor((time+23)/32)%2?1:-1
  let count=0
  for(let i=0;i<3;i++){
   const age=now-i*.53
   if(age<0||age>8.1)continue
   const hop=age%2.7
   if(hop>1.65)continue
   const lateral=hand*(f.beam*.77+6+i*2.8+2*sin(.61*age))
   const along=-f.length*.24+11-age*3.2+i*3.7
   const x=f.x+cosine*lateral+dir*along,z=f.z+cosine*along-dir*lateral
   if(port&&depthAt(port,x,z)<2.5)continue
   const base=height(x,z,time,weather)
   const vy=6.65-9.81*hop,y=base-.87+hop*(6.65-4.905*hop)
   place(pod,count++,x,y,z,f.a-.11*hand*cos(age*.61),Math.atan2(vy,max(6,f.speed+3.2)),.11*hand,.97-i*.086)
   const elapsed=hop-(hop<.88?.14:1.21)
   if(elapsed>0)track[i].set(x+dir*elapsed*(3+f.speed),z+cosine*elapsed*(3+f.speed),elapsed)
  }
  pod.count=count;pod.visible=count>0
  if(count)pod.instanceMatrix.needsUpdate=true
 }
}
