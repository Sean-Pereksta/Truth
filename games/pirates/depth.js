import {coastalShape} from './headlands.js'
// World units are metres. Keep reef breaks and the deep-water entrance
// south of each quay identical in the material and the keel soundings.
export const depthGLSL=`
float cove(float u,float center,float size){
 float a=(u-center)/size;
 float edge=max(0.,1.-a*a);
 return edge*edge;
}
float shoreline(vec2 dir,float id){
 if(dir.y<0.||abs(dir.x)<.23)return 0.;
 float u=dir.x;
 if(id==0.)return .073*cove(u,.59,.28)+.069*cove(u,-.59,.28);
 if(id==3.)return -.066*cove(u,.68,.32)-.067*cove(u,-.66,.29);
 if(id==5.)return .061*(cove(u,.69,.17)+cove(u,.43,.14)+cove(u,-.67,.22));
 if(id==6.)return .029*cos(18.*u);
 return 0.;
}
float waterDepth(vec2 delta, float radius,float id){
 float r=length(delta);
 vec2 dir=delta/max(1.,r);
 float u=dir.x, v=dir.y, D=r-radius+radius*shoreline(dir,id);
 float w=sin(5.*u+3.*v+.06*radius)+.55*sin(.12*delta.x-.08*delta.y);
 float fall=max(0.,D-28.);
 float base=.5+max(0.,D+4.*w)*.172+.002*fall*fall;
 float shoal=(1.-smoothstep(2.,16.,abs(D-27.-7.*w)))*smoothstep(-.4,.32,sin(4.*u-3.*v+radius*.17));
 float fairway=smoothstep(.55,.83,v)*(1.-smoothstep(22.,44.,abs(delta.x)));
 float depth=mix(base,.85+.8*(1.+u),shoal);
 if(id==6.){
  float ring=1.-smoothstep(4.,14.,abs(D-38.-5.*w));
  float cuts=smoothstep(.025,.123,abs(u+.56))*smoothstep(.02,.112,abs(u-.69));
  depth=mix(depth,min(depth,1.41+.32*w),ring*cuts);
 }
 return clamp(max(depth,9.*fairway),.3,95.);
}
`
const smooth=(lo,hi,x)=>{
 const a=Math.max(0,Math.min(1,(x-lo)/(hi-lo)))
 return a*a*(3-2*a)
}
export function depthAt(p,x,z){
 const dx=x-p.x,dz=z-p.z,r=Math.hypot(dx,dz)
 if(r>p.r+215)return 95
 const u=dx/Math.max(1,r),v=dz/Math.max(1,r)
 const D=r-p.r+p.r*coastalShape(p.id,u,v)
 const w=Math.sin(5*u+3*v+.06*p.r)+.55*Math.sin(.12*dx-.08*dz)
 const base=.5+Math.max(0,D+4*w)*.172+.002*Math.max(0,D-28)**2
 const shoal=(1-smooth(2,16,Math.abs(D-27-7*w)))*smooth(-.4,.32,Math.sin(4*u-3*v+p.r*.17))
 const fairway=smooth(.55,.83,v)*(1-smooth(22,44,Math.abs(dx)))
 let depth=base+(.85+.8*(1+u)-base)*shoal
 if(p.id===6){
  const ring=1-smooth(4,14,Math.abs(D-38-5*w))
  const cuts=smooth(.025,.123,Math.abs(u+.56))*smooth(.02,.112,Math.abs(u-.69))
  depth+=(Math.min(depth,1.41+.32*w)-depth)*ring*cuts
 }
 return Math.min(95,Math.max(.3,depth,9*fairway))
}
export function draft(s){
 // The broad, flat keels of citadels still fit a 9 m dredged approach.
 return Math.min(8.5,.95+.16*(s.beam-6)+.52*(s.rows-1))+s.flood*1.5
}

// Sound the keel from stem to transom. On a channel approach the fairway
// ends at the beach: the sea shader is occluded by land beyond that point.
function sounding(p,x,z){
 const dx=x-p.x,dz=z-p.z,d2=dx*dx+dz*dz
 if(d2<1.17*p.r*p.r){
  const d=Math.max(1,Math.sqrt(d2))
  if(d<p.r*(1-coastalShape(p.id,dx/d,dz/d)))return 0
 }
 return depthAt(p,x,z)
}
export function soundKeel(ports,s,detail=true){
 const sin=Math.sin(s.a),cos=Math.cos(s.a)
 let depth=95,port=null,along=0,across=0
 for(const p of ports){
  const reach=p.r+(detail?216:54)+s.length*.5
  if((s.x-p.x)**2+(s.z-p.z)**2>reach*reach)continue
  // Longer keels get extra stations so a narrow shoal can't lie between
  // the central, bow and stern samples. Also test the turn of the bilge.
  const n=Math.ceil(.45*s.length/10)
  for(let i=-n;i<=n;i++){
   const z=.45*s.length*i/n
   const half=Math.abs(i)<n?s.beam*.29:0
   for(let j=half?-1:0;j<=(half?1:0);j++){
    const x=j*half
    const d=sounding(p,s.x+z*sin+x*cos,s.z+z*cos-x*sin)
    if(d<depth){depth=d;port=p;along=z;across=x}
   }
  }
 }
 return {depth,port,along,across}
}

// Return the direction into deeper water, even on a shoal detached from
// the island. A gradient alone is ambiguous at the crest of a reef.
export function escapeDirection(p,x,z){
 let nx=sounding(p,x+1,z)-sounding(p,x-1,z)
 let nz=sounding(p,x,z+1)-sounding(p,x,z-1)
 if(nx*nx+nz*nz<.001){nx=x-p.x;nz=z-p.z}
 const d=Math.hypot(nx,nz)
 return d?{x:nx/d,z:nz/d}:{x:0,z:1}
}
