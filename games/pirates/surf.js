import * as T from '../stonefall/three.module.js'
import {floor} from './terrain.js'
import {hasRedoubt} from './headlands.js'
import {height,waveGLSL} from './swell.js'

// One polar contour per island, taken from the actual triangulated beach.
// Store radius in two bytes, and the outward sand normal in two more.
// Linear filtering wraps across the seam. This replaces any per-pixel
// search for a bank, including irregular cliff faces and tiny inlets.
export const samples=256,reefCount=10
const tau=Math.PI*2,profiles=new WeakMap()
export function tideline(p){
 const old=profiles.get(p)
 if(old&&old.r===p.r&&old.region===p.region&&old.id===p.id&&old.redoubt===hasRedoubt(p))return old.bytes
 const r=p.r,bytes=new Uint8Array(samples*4),distances=new Float32Array(samples)
 for(let i=0;i<samples;i++){
  const a=tau*i/samples,c=Math.cos(a),s=Math.sin(a)
  let lo=.66,hi=1.14
  for(let j=0;j<10;j++){
   const mid=.5*(lo+hi)
   if(floor(p,c*r*mid,s*r*mid)>0)lo=mid
   else hi=mid
  }
  distances[i]=(lo+hi)*.5
  const packed=Math.round((distances[i]-.65)*2*65535)
  bytes[4*i]=packed>>8
  bytes[4*i+1]=packed&255
 }
 for(let i=0;i<samples;i++){
  const a=tau*i/samples,c=Math.cos(a),s=Math.sin(a)
  const grad=(distances[(i+2)%samples]-distances[(i+samples-2)%samples])*samples/(4*tau*distances[i])
  const scale=127.5/Math.sqrt(1+grad*grad)
  bytes[4*i+2]=Math.round(127.5+scale*(c+grad*s))
  bytes[4*i+3]=Math.round(127.5+scale*(s-grad*c))
 }
 profiles.set(p,{r:p.r,region:p.region,id:p.id,redoubt:hasRedoubt(p),bytes})
 return bytes
}
export function beachDistance(p,x,z){
 const data=tideline(p),a=Math.atan2(z,x)*samples/tau
 const i=Math.floor(a),f=a-i,j=(i+samples)%samples*4,k=(j+4)%data.length
 const u=data[j]*256+data[j+1],v=data[k]*256+data[k+1]
 return Math.sqrt(x*x+z*z)-p.r*(.65+.5*(u+f*(v-u))/65535)
}

const smooth=(a,b,x)=>{
 const k=Math.min(1,Math.max(0,(x-a)/(b-a)))
 return k*k*(3-2*k)
}
// A wave slows and steepens as the floor shoals. Below the break line
// only a thinner swash reaches the sand. Keep this wave train in sync
// with the mesh for small boats, swimming and ballistic water crossings.
export function surfHeight(h,x,z,d,t,storm){
 if(d>=43)return h
 const strength=1-smooth(19,43,d)
 const along=.042*x-.036*z+.59*Math.sin(.086*x+.052*z+.32*t)
 const phase=d*(.405+.148*(1-smooth(0,21,d)))+1.49*t+along
 const s=Math.sin(phase),c=Math.cos(phase)
 const group=.76+.21*Math.sin(.131*x-.054*z-.71*t+.6*s)+.09*Math.cos(.041*x+.129*z+.49*t)
 const scale=(.32+.36*smooth(-1,9,d))*(.87+.72*storm)*group
 const roller=scale*(s+.35*(s*s-.5)+.22*s*c)
 return h+strength*(roller+.08-.83*h)
}

// Sparse 384 m bins avoid scanning the entire archipelago on every
// muzzle, projectile or keel sample. The visual lookup has one row per
// nearby reef. Never allocate a terrain texture per ship or per frame.
export function surfField(ports,count){
 const bins=new Map(),bytes=new Uint8Array(samples*count*4)
 const key=(i,j)=>i*65536+j
 // A restored voyage and a second helm replace the objects inside
 // the existing ports array. Never retain the title screen's coastline.
 let first,size
 function indexPorts(){
  first=ports[0];size=ports.length
  bins.clear()
  for(const p of ports){
   const extent=p.r*1.14+43
   for(let i=Math.floor((p.x-extent)/384);i<=Math.floor((p.x+extent)/384);i++)
    for(let j=Math.floor((p.z-extent)/384);j<=Math.floor((p.z+extent)/384);j++){
     const id=key(i,j)
     if(!bins.has(id))bins.set(id,[])
     bins.get(id).push(p)
    }
  }
 }
 indexPorts()
 const bank=new T.DataTexture(bytes,samples,count)
 bank.needsUpdate=true
 bank.wrapS=T.RepeatWrapping
 bank.minFilter=bank.magFilter=T.LinearFilter
 const rows=[]
 function update(islands,x,z){
  let n=0
  for(let i=0;i<count;i++){
   const p=islands[i]
   if(!p||(p.x-x)**2+(p.z-z)**2>635**2)break
   n++
   const coast=tideline(p)
   if(rows[i]===coast)continue
   bytes.set(coast,4*i*samples)
   rows[i]=coast
   bank.needsUpdate=true
  }
  return n
 }
 function sample(x,z,t,storm){
  if(first!==ports[0]||size!==ports.length)indexPorts()
  const h=height(x,z,t,storm)
  const local=bins.get(key(Math.floor(x/384),Math.floor(z/384)))
  if(local)for(const p of local){
   const u=x-p.x,v=z-p.z
   if(u*u+v*v>(p.r*1.14+43)**2)continue
   return surfHeight(h,x,z,beachDistance(p,u,v),t,storm)
  }
  return h
 }
 return {bank,update,sample}
}

// The wet strip and the advancing swash share the same clock. Use the
// existing sand texture for the irregular water mark, with no extra mesh
// or texture fetch. All harbours use one terrain material.
const tide={value:new T.Vector2()},reflectedSky={value:new T.Color()}
export function beachLight(t,storm,horizon){
 tide.value.set(t,storm)
 reflectedSky.value.copy(horizon)
}
export function wetSand(material){
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{tide,reflectedSky})
  const varying='varying vec3 beachPoint;\n'
  shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   beachPoint=(modelMatrix*vec4(position,1.)).xyz;`)
  shader.fragmentShader=varying+'uniform vec2 tide;\nuniform vec3 reflectedSky;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    float sheen=0.;
    if(beachPoint.y<1.1){
     vec2 p=beachPoint.xz;
     float t=tide.x;
     float phase=.042*p.x-.036*p.y+.59*sin(.086*p.x+.052*p.y+.32*t)+1.49*t;
     float grain=sampledDiffuseColor.r-.87;
     float line=.47+.27*tide.y+.07*sin(phase-1.5)+.044*sin(.58*p.x+.43*p.y)+.22*grain;
     float wet=1.-smoothstep(line-.08,line+.09,beachPoint.y);
     diffuseColor.rgb*=mix(vec3(1.),vec3(.58,.54,.53),wet);
     float grazing=1.-abs(normalize(cameraPosition-beachPoint).y);
     sheen=wet*grazing*grazing*(.12+.095*sin(phase-.7)+.095*grain);
    }`)
   .replace('#include <opaque_fragment>',`
    outgoingLight=mix(outgoingLight,reflectedSky,sheen);
    #include <opaque_fragment>`)
 }
 return material
}

export const surfGLSL=count=>`
uniform sampler2D tidelines;
varying vec4 roller;
varying vec2 outflow;
float beach(vec2 delta,float radius,float row,out vec2 across){
 float angle=atan(delta.y,delta.x)*.15915494309;
 vec4 bank=texture2D(tidelines,vec2(angle+${.5/samples},(row+.5)/${count}.));
 across=bank.zw*2.-1.;
 return length(delta)-radius*(.65+.5*dot(bank.xy,vec2(256.,1.))/257.);
}
float surf(vec2 p,float d,float t,float storm,float h,vec2 across,inout vec3 slope){
 float strength=(1.-smoothstep(19.,43.,d))*(1.-smoothstep(290.,430.,distance(p,cameraPosition.xz)));
 float along=.042*p.x-.036*p.y+.59*sin(.086*p.x+.052*p.y+.32*t);
 float k=.405+.148*(1.-smoothstep(0.,21.,d));
 float phase=d*k+1.49*t+along;
 float s=sin(phase),c=cos(phase);
 float group=.76+.21*sin(.131*p.x-.054*p.y-.71*t+.6*s)+.09*cos(.041*p.x+.129*p.y+.49*t);
 float scale=(.32+.36*smoothstep(-1.,9.,d))*(.87+.72*storm)*group;
 float lift=scale*(s+.35*(s*s-.5)+.22*s*c);
 float gradient=scale*(c*(1.+.7*s)+.22*(c*c-s*s));
 slope.xz=mix(slope.xz,.17*slope.xz-gradient*(across*k+vec2(.042,-.036)),strength);
 outflow=across*c;
 roller=vec4(s,c,group,strength);
 return mix(h,lift+.08+.17*h,strength);
}
`

// Shared by bow droplets and cannon splashes. A ring can straddle a
// crest, so evaluate at each moving point rather than shifting the whole
// effect by one water height. Skip the texture entirely out at sea.
export const sprayGLSL=surfGLSL(reefCount)+`
uniform int banked;
uniform vec4 reefs[${reefCount}];
uniform float storm;
float sprayWave(vec2 p,float t,float h,inout vec3 slope){
 for(int i=0;i<${reefCount};i++){
  if(i>=banked)break;
  float radius=reefs[i].z;
  vec2 v=p-reefs[i].xy;
  float reach=radius*1.14+43.;
  float r2=dot(v,v);
  if(r2>reach*reach || r2<radius*radius*.2025)continue;
  vec2 outward;
  float d=beach(v,radius,float(i),outward);
  if(d<43.)return surf(p,d,t,storm,h,outward,slope);
 }
 return h;
}
`

// Tiny drops in the wind above a breaking wave. Fixed seeds keep the
// launch positions anchored to the coast as the camera moves. Solve the
// launch height at the start of each short flight and let gravity pull
// the spray back down. The CPU only picks the closest visible bank.
export function shoreSpray(scene,uniforms){
 const n=2048,geometry=new T.BufferGeometry()
 const pos=new Float32Array(3*n),seed=new Float32Array(4*n)
 let state=37281
 const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
 for(let i=0;i<n;i++){
  const a=i*.61803398875%1
  pos.set([Math.cos(tau*a),Math.sin(tau*a),1+random()*16],3*i)
  seed.set([a,random(),random(),random()],4*i)
 }
 geometry.setAttribute('position',new T.BufferAttribute(pos,3))
 geometry.setAttribute('seed',new T.BufferAttribute(seed,4))
 const bank={value:new T.Vector4()},pixels={value:0}
 const mat=new T.ShaderMaterial({
  uniforms:{...uniforms,bank,pixels},transparent:true,depthWrite:false,
  vertexShader:waveGLSL+surfGLSL(reefCount)+`
   attribute vec4 seed;
   uniform vec4 bank;
   uniform float pixels,clockTime,amplitude,storm;
   varying float opacity;
   void main(){
    vec4 profile=texture2D(tidelines,vec2(seed.x+${.5/samples},bank.w));
    float r=bank.z*(.65+.5*dot(profile.xy,vec2(256.,1.))/257.);
    vec2 p=bank.xy+position.xy*(r+position.z);
    float dist=distance(cameraPosition.xz,p);
    gl_PointSize=1.;
    gl_Position=vec4(0.,0.,2.,1.);
    if(dist>87.)return;
    vec2 normalXZ=profile.zw*2.-1.;
    float life=.56+.28*seed.w;
    float t=mod(clockTime+seed.y,life),start=clockTime-t;
    vec3 slope=vec3(0.);
    float h=surf(p,position.z,start,storm,waveY(p,start,amplitude),normalXZ,slope);
    float lip=smoothstep(.61,.94,roller.x+.16*roller.y);
    float power=lip*smoothstep(.47,.94,roller.z)*(1.-smoothstep(7.,19.,position.z));
    if(power<.09)return;
    vec2 drift=normalXZ*(-2.-1.6*power)+vec2(.87,-.42)*(.7+storm);
    float lift=1.48+.94*seed.z+power*(.87+1.56*storm);
    vec3 world=vec3(p.x,h+.082+t*(lift-4.905*t),p.y);
    world.xz+=t*drift;
    vec4 mv=viewMatrix*vec4(world,1.);
    float mist=step(.68,seed.w);
    float age=t/life;
    float width=mix(.041+.081*power,.5+age*1.14,mist);
    gl_PointSize=clamp(pixels*projectionMatrix[1][1]*width/max(.1,-mv.z),1.,46.);
    gl_Position=projectionMatrix*mv;
    opacity=power*(.66+.32*storm)*(1.-.72*mist)*smoothstep(0.,.16,age)
     *(1.-smoothstep(.24,.93,age))*(1.-smoothstep(32.,87.,dist))*smoothstep(.8,4.,-mv.z);
   }`,
  fragmentShader:`
   uniform vec3 foamColor;
   varying float opacity;
   void main(){
    vec2 q=gl_PointCoord*2.-1.;
    float a=max(0.,1.-dot(q,q));
    gl_FragColor=vec4(foamColor*1.12,a*a*opacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 const drops=new T.Points(geometry,mat)
 drops.renderOrder=5;drops.frustumCulled=false;drops.visible=false
 drops.name='Breaking surf'
 scene.add(drops)
 return (camera,quality,height=720)=>{
  drops.visible=false
  if(!quality||camera.position.y>86)return
  const {x,z}=camera.position
  for(let i=0;i<uniforms.banked.value;i++){
   const p=uniforms.reefs.value[i]
   if((x-p.x)**2+(z-p.y)**2>(p.z*1.14+104)**2)continue
   bank.value.set(p.x,p.y,p.z,(i+.5)/reefCount)
   pixels.value=height*.5
   geometry.setDrawRange(0,[0,512,1536,n][quality])
   drops.visible=true
   return
  }
 }
}
