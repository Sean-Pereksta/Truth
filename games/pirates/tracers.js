import * as T from '../stonefall/three.module.js'

// Width in metres, maximum wake length, brightness and seconds of afterglow.
// The two colours grade the cooler edges into a bright, narrow core.
const profile=(rim,core,width,length,light,fade,pattern=0)=>
 ({rim:new T.Color(rim),core:new T.Color(core),width,length,light,fade,pattern})
const lead=profile(0xe19a54,0xfff2ba,.044,3.8,.78,.074)
const pistol=profile(0xdb7134,0xffebb1,.052,2.6,.84,.065)
const scatter=profile(0xe37829,0xffdb89,.029,1.85,.64,.066)
const rifle=profile(0x6aaec8,0xfffcef,.044,10.5,1,.096)
const clip=profile(0xe18729,0xfff8cb,.046,5.4,.92,.074)
const ember=profile(0xff3404,0xffca42,.12,6.9,1.17,.125,1)
const cinder=profile(0xff4104,0xffcf53,.063,2.8,.86,.09,1)
const rotary=profile(0xffda85,0xfffae6,.075,4.6,1.12,.079)
const iron=profile(0x827366,0xfad19c,.19,4.2,.71,.093)
const heavy=profile(0xb46e42,0xffddb0,.3,6.2,.86,.12)
const siege=profile(0xff5614,0xffed9a,.66,9,1,.152,1)
const chain=profile(0x739696,0xe3fffa,.39,4,.84,.105,2)
const bar=profile(0xa89976,0xffeab8,.36,3.3,.85,.092,2)
const grape=profile(0xdb8546,0xffdb92,.06,2.6,.71,.077)
const heated=profile(0xff3006,0xffc443,.38,6.1,1.08,.155,1)
const fuse=profile(0xff7215,0xffda8c,.245,4.8,1,.15,1)
const piercer=profile(0x8ab9cc,0xf3ffff,.164,7.7,1,.114)
const naval=[iron,chain,grape,heated,heavy,fuse,bar,piercer,fuse,grape,fuse]

export function flightStyle(b){
 if(b.siege)return siege
 if(b.crewDamage)return b.ammo===3?ember:b.ammo===2?scatter:rotary
 if(b.ammo!=null)return naval[b.ammo]||iron
 const w=b.weapon||b.shooter?.role
 const spread=w?.pellets>1
 if(w?.burn)return spread?cinder:ember
 if(w?.blast||b.blast)return fuse
 if(spread)return scatter
 if(w?.scope||w?.sniper||w?.penetrate||w?.pierce>=.7)return rifle
 if(w?.clip)return clip
 return w?.type==='pistol'||b.pistol?pistol:lead
}

// Project both ends before widening. A shot coming straight at the eye
// becomes a glint, and a distant shot keeps a narrow, readable core in a scope.
const vertexShader=`
 attribute vec3 tail,tip,rim,core;
 attribute vec3 shape;
 uniform vec2 viewport;
 varying vec3 edgeColor,hotColor;
 varying vec4 local;
 varying vec2 info;
 void main(){
  vec3 a=(viewMatrix*vec4(tail,1.)).xyz;
  vec3 b=(viewMatrix*vec4(tip,1.)).xyz;
  float nearZ=-.095;
  if(max(-a.z,-b.z)<.095){gl_Position=vec4(2.,2.,2.,1.);return;}
  if(a.z>nearZ)a=mix(a,b,(a.z-nearZ)/(a.z-b.z));
  if(b.z>nearZ)b=mix(b,a,(b.z-nearZ)/(b.z-a.z));
  vec4 A=projectionMatrix*vec4(a,1.), B=projectionMatrix*vec4(b,1.);
  vec2 travel=(B.xy/B.w-A.xy/A.w)*viewport*.5;
  float span=length(travel);
  vec2 axis=span>.001?travel/span:vec2(1.,0.);
  vec2 side=vec2(axis.y,-axis.x);
  float r=clamp(shape.x*projectionMatrix[1][1]*viewport.y*.31/B.w,2.25,5.+shape.x*14.);
  vec4 p=mix(A,B,uv.y);
  vec2 q=uv*2.-1.;
  p.xy+=(axis*q.y+side*q.x)*r*2.*p.w/viewport;
  // Cancel perspective interpolation for the screen-space capsule.
  local=vec4(q.x,mix(-span/r-1.,1.,uv.y),span/r,1.)*p.w;
  edgeColor=rim;hotColor=core;
  info=vec2(shape.y*smoothstep(.11,.62,B.w)*(1.-smoothstep(570.,675.,B.w)),shape.z);
  gl_Position=p;
 }`

const fragmentShader=`
 varying vec3 edgeColor,hotColor;
 varying vec4 local;
 varying vec2 info;
 uniform float clock;
 void main(){
  vec3 v=local.xyz/local.w;
  float u=clamp(1.+v.y/max(.01,v.z),0.,1.);
  float head=length(v.xy);
  float weave=0.,heat=1.;
  if(info.y>1.5)weave=.51*sin(clock*29.+v.y*.71);
  else if(info.y>.5){
   float flicker=sin(v.y*2.+clock*36.)*cos(v.y*4.1+clock*14.);
   weave=.36*flicker*(1.-u);
   heat=.9+.23*flicker;
  }
  float d=abs(v.x-weave);
  if(info.y>1.5)d=min(d,abs(v.x+weave))*1.6;
  float line=(1.-smoothstep(.015,.44,d))*smoothstep(0.,.88,u);
  float veil=exp(-2.1*d*d)*u*(1.-smoothstep(.68,1.,abs(v.x)));
  float pin=exp(-4.*head*head);
  if(v.y>0.||v.y < -v.z){line=0.;veil=0.;}
  float halo=exp(-1.48*head*head)*(1.-smoothstep(.68,1.,head));
  float light=info.x*heat;
  float brightness=light*(.83*line+pin);
  vec3 color=edgeColor*light*(.43*veil+.79*halo)+hotColor*brightness;
  float shade=light*(.34*veil+.48*line+.36*halo);
  if(shade<.003)discard;
  gl_FragColor=vec4(color,min(.93,shade));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb*=min(1.,shade*2.2);
 }`

// The simulation reports swept segments, including the last one. Never infer a
// hit from the next render frame. Several physics ticks may run before a draw.
export function createTracers(scene,g){
 const reserve=128,capacity=896
 const pool=Array.from({length:capacity},()=>({start:new T.Vector3(),end:new T.Vector3()}))
 const active=new WeakMap()
 let captain=0,other=0
 function trace(b,from,to,stopped=false){
  let entry=active.get(b)
  if(!entry){
   // Leave space for the captain even in a full broadside of canister.
   const own=b.shooter?.hero||b.manual
   entry=pool[own?captain++%reserve:reserve+other++%(capacity-reserve)]
   if(entry.shot)active.delete(entry.shot)
   entry.shot=b;entry.style=flightStyle(b);entry.start.copy(from);entry.passed=false
   if(!stopped)active.set(b,entry)
  }
  if(!entry.passed&&b.ammo!=null&&!b.crewDamage&&b.ammo!==9&&b.ammo!==2&&g.flyby?.(b,from,to))entry.passed=true
  entry.end.copy(to);entry.age=0;entry.time=g.t
  if(stopped){active.delete(b);entry.shot=null}
  // Shore units resolve distant engagements without spawning physical balls.
  entry.speed=b.visualSpeed||0
  const distance=entry.start.distanceTo(entry.end)
  if(!entry.speed&&distance>entry.style.length)
   entry.start.lerp(entry.end,1-entry.style.length/distance)
 }
 Object.defineProperty(g,'traceShot',{value:trace,configurable:true})
 const geo=new T.InstancedBufferGeometry(),plane=new T.PlaneGeometry(1,1)
 geo.setIndex(plane.index)
 for(const key of ['position','uv'])geo.setAttribute(key,plane.attributes[key])
 const data=new Float32Array(capacity*15)
 const stream=new T.InstancedInterleavedBuffer(data,15).setUsage(T.DynamicDrawUsage)
 for(const [name,n,i] of [['tail',3,0],['tip',3,3],['rim',3,6],['core',3,9],['shape',3,12]])
  geo.setAttribute(name,new T.InterleavedBufferAttribute(stream,n,i))
 const viewport=new T.Vector2(1,1)
 const uniforms={clock:{value:0},viewport:{value:viewport}}
 const mesh=new T.Mesh(geo,new T.ShaderMaterial({
  uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor
 }))
 mesh.name='Projectile wakes';mesh.renderOrder=8;mesh.frustumCulled=false;mesh.visible=false
 mesh.onBeforeRender=renderer=>renderer.getDrawingBufferSize(viewport)
 scene.add(mesh)
 const a=new T.Vector3(),z=new T.Vector3()
 return dt=>{
  let used=0
  uniforms.clock.value=(g.t||0)%500
  for(const entry of pool){
   const style=entry.style
   if(!style)continue
   a.copy(entry.start);z.copy(entry.end)
   let age=entry.age
   if(entry.speed){
    const d=a.distanceTo(z)||.001
    const progress=Math.min(1,(age+Math.max(dt,.016))*entry.speed/d)
    z.lerpVectors(entry.start,entry.end,progress)
    a.lerpVectors(entry.start,entry.end,Math.max(0,progress-style.length/d))
    age=Math.max(0,age-d/entry.speed)
   }
   if(age>=style.fade||g.t-entry.time>(entry.speed?6:2)||g.t<entry.time){
    if(entry.shot)active.delete(entry.shot)
    entry.style=entry.shot=null
    continue
   }
   entry.age+=dt
   const i=15*used++
   a.toArray(data,i);z.toArray(data,i+3)
   style.rim.toArray(data,i+6);style.core.toArray(data,i+9)
   data[i+12]=style.width;data[i+13]=style.light*(1-age/style.fade)**2
   data[i+14]=style.pattern
  }
  mesh.visible=used>0;geo.instanceCount=used
  if(used)stream.needsUpdate=true
 }
}
