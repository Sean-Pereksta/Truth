import {drawFeedback} from './impact.js'
import {makeMarks} from './marks.js'
import * as T from '../stonefall/three.module.js'

// One instanced draw for soft smoke, flash, sparks and the ball's wake.
const vertexShader=`
attribute vec3 center,drift;
attribute vec4 shape;
varying vec2 st;
varying vec3 params;
void main(){
  st=uv;
  vec4 p=viewMatrix*vec4(center,1.);
  float z=-p.z;
  float kind=shape.x;
  params=vec3(kind,shape.y,shape.w);
  if(kind<1.5){
    // End the strip exactly at the projectile. Project its full 3D travel
    // instead of drawing a fixed-length streak when aimed at the camera.
    vec3 ray=mat3(viewMatrix)*drift;
    if(ray.z<0.)ray*=clamp((z-.14)/max(-ray.z,.001),0.,1.);
    vec2 tangent=ray.xy+ray.z*p.xy/max(z,.01);
    float span=length(tangent);
    vec2 normal=vec2(-tangent.y,tangent.x)/max(.0001,span);
    p.xyz-=ray*(1.-uv.y);
    p.xy+=normal*position.x*max(shape.z,z*.0023);
    params.y*=smoothstep(.01,.1,span);
  }else{
    float a=shape.w;
    p.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*shape.z;
  }
  params.y*=smoothstep(.08,.54,z)*(1.-smoothstep(140.,300.,z));
  if(kind>1.5)params.y*=mix(.32,1.,smoothstep(1.,4.,z));
  gl_Position=projectionMatrix*p;
}
`
const fragmentShader=`
varying vec2 st;
varying vec3 params;
float randomValue(vec2 q){
  vec3 p=fract(q.xyx*vec3(.1031,.103,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
float turbulence(vec2 p){
  vec2 a=floor(p),b=fract(p);
  b=b*b*(3.-2.*b);
  return mix(mix(randomValue(a),randomValue(a+vec2(1,0)),b.x),
             mix(randomValue(a+vec2(0,1)),randomValue(a+1.),b.x),b.y);
}
void main(){
  vec2 p=st*2.-1.;
  float k=params.x,alpha=params.y;
  vec3 rgb;
  if(k<1.5){
    alpha*=(1.-smoothstep(.08,1.,abs(p.x)))*st.y;
    rgb=k<.5?vec3(1.,.72,.37):mix(vec3(1.,.16,.01),vec3(1.,.84,.31),st.y);
  }else{
    float r=length(p);
    if(r>=1.)discard;
    if(k<2.5){
      // Warm orange ignition around a short, much brighter white core.
      alpha*=pow(1.-r,2.6);
      rgb=mix(vec3(1.,.115,.003),vec3(1.,.91,.48),1.-smoothstep(.04,.41,r));
    }else{
      vec2 q=p*2.5+params.z;
      float n=.55*turbulence(q)+.3*turbulence(q*2.31)+.15*turbulence(q*5.04);
      alpha*=(1.-smoothstep(.08,.94,r+.42*(.5-n)))*(.29+n);
      rgb=mix(vec3(.22,.19,.17),vec3(.87,.83,.74),n+.13*p.y);
    }
  }
  if(alpha<.002)discard;
  gl_FragColor=vec4(rgb,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb*=alpha;
  if(k<2.5)gl_FragColor.a=0.;
}
`

export function createMusketFX(scene){
  const capacity=112,maxParticles=360
  const balls=new T.InstancedMesh(new T.SphereGeometry(.033,8,6),
    new T.MeshPhongMaterial({color:0x302d29,specular:0xf5c676,shininess:14}),capacity)
  balls.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const matrix=new T.Matrix4()
  const plane=new T.PlaneGeometry(1,1),geo=new T.InstancedBufferGeometry()
  geo.setIndex(plane.index)
  geo.setAttribute('position',plane.attributes.position)
  geo.setAttribute('uv',plane.attributes.uv)
  const data=new Float32Array((maxParticles+2*capacity)*10)
  const stream=new T.InstancedInterleavedBuffer(data,10).setUsage(T.DynamicDrawUsage)
  for(const [key,len,offset] of [['center',3,0],['drift',3,3],['shape',4,6]])
    geo.setAttribute(key,new T.InterleavedBufferAttribute(stream,len,offset))
  const mist=new T.Mesh(geo,new T.ShaderMaterial({
    vertexShader,fragmentShader,transparent:true,depthWrite:false,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor
  }))
  mist.renderOrder=7
  balls.name='Musket balls'
  mist.name='Black powder and sparks'
  balls.frustumCulled=mist.frustumCulled=false
  balls.visible=mist.visible=false
  // Keep the light count stable so repeated volleys do not recompile materials.
  const flash=new T.PointLight(0xff9d45,0,5.4)
  scene.add(balls,mist,flash)
  const particles=Array.from({length:maxParticles},()=>({life:0}))
  let cursor=0,n=0
  function write(x,y,z,vx,vy,vz,kind,alpha,width,angle=0){
    let i=10*n++
    data[i++]=x;data[i++]=y;data[i++]=z
    data[i++]=vx;data[i++]=vy;data[i++]=vz
    data[i++]=kind;data[i++]=alpha;data[i++]=width;data[i]=angle
  }
  const rand=Math.random,noise=()=>2*rand()-1
  function ignite(m){
    const norm=Math.hypot(m.vx,m.vy,m.vz)||1
    const x=m.vx/norm,y=m.vy/norm,z=m.vz/norm
    flash.position.set(m.x+x*.24,m.y+y*.24,m.z+z*.24)
    flash.intensity=7+2.4*(m.bore||2)
    for(let k=0;k<20;k++){
      const p=particles[cursor++%maxParticles]
      const cloud=k<7,spark=k>=11
      const v=cloud?1.1+rand()*3.3:spark?4+rand()*6:1.5
      const spread=cloud?.75:spark?2.9:.31
      const d=cloud?.16+rand()*.5:spark?.08:(k-7)*.16
      p.x=m.x+x*d;p.y=m.y+y*d;p.z=m.z+z*d
      p.vx=x*v+noise()*spread;p.vy=y*v+noise()*spread+(cloud?.42:.12);p.vz=z*v+noise()*spread
      p.kind=cloud?3:spark?1:2
      p.age=0;p.life=cloud?.72+rand()*.95:spark?.12+rand()*.23:.065+rand()*.059
      p.size=cloud?.68+rand()*.56+.075*(m.bore||2):spark?.023:k===7?1.58:.68-(k-8)*.16
      p.spin=noise()*1.6;p.angle=rand()*6.28
    }
  }
  const drawMarks=makeMarks(scene)
  return (g,dt,camera,hero)=>{
    drawMarks(g)
    drawFeedback(g,camera,hero)
    dt=Math.max(0,Math.min(dt,.15))
    let count=0
    n=0
    for(const b of g.rounds||[]){
      if(count===capacity)break
      if(b.life<=0)continue
      balls.setMatrixAt(count++,matrix.makeTranslation(b.x,b.y,b.z))
      const inv=1/(Math.hypot(b.vx,b.vy,b.vz)||1)
      const t=Math.min(.024,inv*2.85)
      if(b.weapon?.burn)write(b.x,b.y,b.z,b.vx*t,b.vy*t,b.vz*t,1,1,.12)
      else write(b.x,b.y,b.z,b.vx*t,b.vy*t,b.vz*t,0,.43,.041)
      write(b.x+.022,b.y+.021,b.z+.009,0,0,0,2,.93,.093)
    }
    balls.visible=count>0;balls.count=count
    if(count)balls.instanceMatrix.needsUpdate=true
    flash.intensity*=Math.exp(-dt*32)
    if(g.powder?.length){
      const queue=g.powder
      for(let i=Math.max(0,queue.length-12);i<queue.length;i++)ignite(queue[i])
      queue.length=0
    }
    for(const p of particles){
      if(p.age>=p.life||!p.life)continue
      const f=p.age/p.life,cloud=p.kind===3,spark=p.kind===1
      const alpha=cloud?.29*(.39+.61*Math.min(1,f*6))*(1-f):spark?1.4*(1-f):1.83*(1-f)*(1-f)
      const size=p.size*(cloud?.47+1.81*Math.sqrt(f):1-f*.42)
      const t=spark?.019:0
      write(p.x,p.y,p.z,p.vx*t,p.vy*t,p.vz*t,p.kind,alpha,size,p.angle+p.spin*f)
      p.age+=dt
      const drag=Math.exp(-dt*(cloud?4:1.65))
      p.vx*=drag;p.vz*=drag;p.vy=p.vy*drag+(cloud?2.45:-9.8)*dt
      p.x+=(p.vx+(cloud?.42:0))*dt;p.y+=p.vy*dt;p.z+=p.vz*dt
    }
    geo.instanceCount=n;mist.visible=n>0
    if(n)stream.needsUpdate=true
  }
}
