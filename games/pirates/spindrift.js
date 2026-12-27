// A pool of impacts in one draw. The inner jet, outward crown and foam
// ring are independent surfaces, so they read at water level and overhead.
import * as T from '../stonefall/three.module.js'
import {sprayGLSL} from './surf.js'
import {swell,waveGLSL} from './swell.js'

const vertexShader=coast=>waveGLSL+(coast?sprayGLSL:'')+`
 attribute vec4 splash, flight;
 uniform float clockTime,amplitude;
 varying vec4 color,plume;
 varying vec2 sheet;
 #include <fog_pars_vertex>
 void main(){
  vec2 centre=splash.xy;
  float radius=splash.z;
  float t=splash.w;
  float kind=position.z,angle=position.x*6.2831853,h=position.y;
  // The foam circle outlives its two jets. Stop solving those surfaces
  // as soon as their fade has reached zero.
  if((kind<.5 && t>=1.18)||(kind>.5 && kind<1.5 && t>=.81)){
   gl_Position=vec4(0.,0.,2.,1.);
   return;
  }
  vec2 spoke=vec2(cos(angle),sin(angle));
  float seed=flight.z;
  float flutes=.46*sin(9.*angle+seed)+.35*sin(17.*angle+1.73*seed)+.24*cos(5.*angle-1.12*seed);
  float crease=.57+.43*sin(3.*angle+seed*.53);
  vec2 drift=flight.xy*min(.93,t);
  float power=flight.w;
  float jet=0.,alpha=1.,r=0.;
  vec2 point;
  if(kind<1.5){
   bool core=kind<.5;
   float age=t/(core?1.18:.81);
   float rush=1.-exp(-age*12.);
   float height=rush*max(0.,1.-age*age*1.15);
   float lip=.81+.31*flutes+.135*crease;
   if(core){
    r=.07+.31*(1.-h)+(.16+.49*age)*rush+.21*flutes;
    r*=1.-h*.49+.37*h*h;
    r+=.16*sin(h*7.+seed+angle*6.+2.5*t);
    jet=power*5.28*height*lip;
    point=centre+radius*(spoke*r+drift*(.28+h*1.34));
   }else{
    r=.12+.97*rush+age*2.39+.63*flutes*h;
    r*=.47+.53*pow(h,1.35);
    jet=power*2.01*height*lip;
    point=centre+radius*(spoke*r+drift*(.24+h*.69));
   }
   alpha=smoothstep(0.,.05,age)*(1.-smoothstep(.53,1.,age));
   float shade=clamp(.45+.23*flutes+.31*spoke.x+.16*crease,0.,1.);
   vec3 crest=mix(vec3(.31,.69,.93),vec3(1.02,1.17,1.3),shade);
   vec3 foot=mix(vec3(.014,.213,.34),vec3(.081,.46,.59),shade);
   color=vec4(mix(foot,crest,smoothstep(.02,.61,h)),alpha);
   sheet=vec2(angle*1.718+.13*flutes+seed+.067*crease,h*2.63-1.66*age);
  }else{
   // A fast expanding lip followed by a slower fading boil.
   r=(.56+5.29*sqrt(max(.0,t))+.26*flutes+.37*crease)*h;
   point=centre+radius*(spoke*r+.44*drift);
   sheet=point*.91+spoke*.024;
   color=vec4(.79,1.02,1.14,(1.-smoothstep(.22,2.6,t))*.86);
  }
  float water=waveY(point,clockTime,amplitude);
  ${coast?'vec3 slope=vec3(0.);water=sprayWave(point,clockTime,water,slope);':''}
  float y=water+(kind>1.5?.13:(jet*radius*h-.059));
  plume=vec4(h,t,kind,flutes);
  vec4 mvPosition=viewMatrix*vec4(point.x,y,point.y,1.);
  color.a*=smoothstep(.37,1.7,-mvPosition.z);
  gl_Position=projectionMatrix*mvPosition;
  #include <fog_vertex>
 }
`
const fragmentShader=`
 varying vec4 color,plume;
 varying vec2 sheet;
 uniform sampler2D noiseMap;
 uniform float brightness;
 #include <fog_pars_fragment>
 void main(){
  if(color.a<.018)discard;
  float h=plume.x,t=plume.y;
  vec3 light=color.rgb;
  float alpha=color.a;
  vec2 p=sheet;
  float a=texture2D(noiseMap,p*.67).r;
  float b=texture2D(noiseMap,p*1.67+vec2(t*.79,0.)).r;
  float grain=.71*a+.29*b;
  if(plume.z>1.5){
   float e=h+.212*(grain-.5)+plume.w*.025;
   float ring=1.-smoothstep(.004,.044+.017*t,abs(e-.86));
   float ripple=(1.-smoothstep(.007,.047,abs(e-.622)))*smoothstep(.42,.63,a);
   float froth=(1.-smoothstep(.25,.79,h))*smoothstep(.35,.64,grain);
   float gust=smoothstep(.28,.56,grain+.12*plume.w);
   alpha*=max(froth,max(ring*gust,ripple))+.08*(1.-smoothstep(.46,.93,h));
   light=mix(vec3(.08,.45,.61),light,clamp(.35+grain+.49*ring,0.,1.));
  }else{
   float f=texture2D(noiseMap,p*vec2(3.7,3.26)+t).r;
   float shred=smoothstep(.15,.89,h)*.224+.221*t;
   float holes=smoothstep(.132,.396,grain+.39*(f-.47)-shred+.021*plume.w);
   float fleck=smoothstep(.468,.662,.68*a+.32*f);
   float veil=(plume.z<.5?.59:.44);
   alpha*=holes*veil*(.55+fleck*.56)*(1.-smoothstep(.64,1.,h));
   light=mix(light,vec3(1.13,1.32,1.46),fleck*.61);
  }
  if(alpha<.018)discard;
  gl_FragColor=vec4(light*brightness,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
 }
`

function sheets(){
 const pos=[],index=[]
 for(const [kind,rings,slices] of [[0,5,36],[1,4,40],[2,7,36]]){
  for(let j=0;j<=rings;j++)for(let i=0;i<=slices;i++){
   const here=pos.length/3,up=here+slices+1
   pos.push(i/slices,j/rings,kind)
   if(i<slices&&j<rings)index.push(here,up,up+1,here,up+1,here+1)
  }
 }
 const geometry=new T.InstancedBufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geometry.setIndex(index)
 return geometry
}
export function spindrift(scene,g,noiseMap,coast){
 const geometry=sheets(),max=64
 const data=new Float32Array(max*8)
 const buffer=new T.InstancedInterleavedBuffer(data,8).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('splash',new T.InterleavedBufferAttribute(buffer,4,0))
 geometry.setAttribute('flight',new T.InterleavedBufferAttribute(buffer,4,4))
 const mat=new T.ShaderMaterial({vertexShader:vertexShader(coast),fragmentShader,uniforms:{
  ...coast,
  ...T.UniformsUtils.clone(T.UniformsLib.fog),noiseMap:{value:noiseMap},clockTime:{value:0},
  amplitude:{value:1},brightness:{value:1}
 },transparent:true,depthWrite:false,fog:true,side:T.DoubleSide,forceSinglePass:true})
 const mesh=new T.Mesh(geometry,mat)
 mesh.renderOrder=5;mesh.visible=false;mesh.frustumCulled=false
 mesh.name='Wave crests and shot wakes'
 scene.add(mesh)
 const hits=Array.from({length:max},()=>({age:Infinity}))
 let serial=0
 function strike(p,v,r,plume){
  const limit=(g.graphics?.particles??100)<55?26:max
  let take=0,priority=-1
  for(let i=0;i<limit;i++){
   const a=hits[i]
   if(a.age>2.6){take=i;break}
   const score=(a.age+.27)/a.r
   if(score>priority){priority=score;take=i}
  }
  const a=hits[take]
  if(a.age<.47&&a.r>r*1.6)return
  a.x=p.x;a.z=p.z;a.age=0;a.r=r
  const spread=v.shot?1.49-.71*(v.steep||0):.11
  a.dx=v.x*spread;a.dz=v.z*spread
  a.seed=(serial++*2.39963)%79
  // Includes crest, expanding foam, drift, and the highest point of
  // a heavy ball's spray. Update ages even outside this frame's view.
  a.extent=3.4+r*(Math.max(10.2,8*plume)+1.66*Math.hypot(a.dx,a.dz))
  a.strength=plume
  a.rate=1/Math.sqrt(Math.max(.22,r))
 }
 const bounds=new T.Sphere()
 function update(dt,t,frustum){
  let n=0
  for(const a of hits){
   if(a.age>2.6)continue
   a.age+=dt*a.rate
   if(frustum){
    bounds.center.set(a.x,0,a.z)
    bounds.radius=a.extent
    if(!frustum.intersectsSphere(bounds))continue
   }
   data[n++]=a.x;data[n++]=a.z;data[n++]=a.r;data[n++]=a.age
   data[n++]=a.dx;data[n++]=a.dz;data[n++]=a.seed;data[n++]=a.strength
  }
  mesh.visible=n>0
  geometry.instanceCount=n/8
  if(!n)return
  buffer.clearUpdateRanges()
  buffer.addUpdateRange(0,n)
  buffer.needsUpdate=true
  mat.uniforms.clockTime.value=t
  mat.uniforms.amplitude.value=swell(g.weather||0)
  mat.uniforms.brightness.value=.13+.83*T.MathUtils.smoothstep(Math.sin(((g.day??.5)-.25)*Math.PI*2),-.18,.28)
 }
 return {strike,update}
}
