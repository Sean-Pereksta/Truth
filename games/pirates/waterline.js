import * as T from '../stonefall/three.module.js'
import {hullProfile} from './ship.js'

// Project small world cells onto hulls, independent of wake quality. Only
// the quarter near a hull samples its inverse matrix. This bounds the shader
// even when several fleets cross the same patch of ocean. A cell may touch
// two ships side by side and two end to end. Use all four colour channels.
const cells=128,span=8,capacity=256
export function dryHolds(){
 const bins=new Uint8Array(cells*cells*4),planes=new Float32Array(5*capacity*4)
 const index=new T.DataTexture(bins,cells,cells,T.RGBAFormat,T.UnsignedByteType)
 const data=new T.DataTexture(planes,5,capacity,T.RGBAFormat,T.FloatType)
 const origin=new T.Vector2(),local=new T.Matrix4()
 const bounds=new T.Vector4()
 const uniforms={holdBounds:{value:bounds},holdCells:{value:index},holdData:{value:data},holdOrigin:{value:origin}}
 function update(fleet,center){
  origin.set(span*(Math.floor(center.x/span)-cells/2),span*(Math.floor(center.z/span)-cells/2))
  bins.fill(0)
  let n=0,left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity
  for(const s of fleet){
   if(s.split||s.sinking>=2||s.view?.userData.detail===0)continue
   const x=s.x-origin.x,z=s.z-origin.y
   const dx=Math.sin(s.a),dz=Math.cos(s.a)
   // Include heel and the lee-side bow wave at every yaw.
   const length=s.length*.5+4,beam=s.beam*.5+4
   const reach=Math.abs(dx)*length+Math.abs(dz)*beam
   const extent=Math.abs(dz)*length+Math.abs(dx)*beam
   if(x+reach<0||x-reach>=cells*span||z+extent<0||z-extent>=cells*span)continue
   if(++n>=capacity)break
   left=Math.min(left,s.x-reach);right=Math.max(right,s.x+reach)
   top=Math.min(top,s.z-extent);bottom=Math.max(bottom,s.z+extent)
   for(let j=Math.max(0,Math.floor((z-extent)/span));j<=Math.min(cells-1,(z+extent)/span);j++){
    for(let i=Math.max(0,Math.floor((x-reach)/span));i<=Math.min(cells-1,(x+reach)/span);i++){
     const a=(i+.5)*span-x,b=(j+.5)*span-z
     if(Math.abs(a*dx+b*dz)>length+span*.71||Math.abs(a*dz-b*dx)>beam+span*.71)continue
     const start=(i+j*cells)*4
     for(let k=start;k<start+4;k++)if(!bins[k]){bins[k]=n;break}
    }
   }
   if(s.view){
    s.view.updateMatrix()
    local.copy(s.view.matrix).invert()
   }else local.makeRotationY(s.a).setPosition(s.x,0,s.z).invert()
   const offset=n*20,m=local.elements
   const [bow,stern]=hullProfile(s)
   planes[offset]=s.length
   planes[offset+1]=s.beam
   planes[offset+2]=bow
   planes[offset+3]=stern
   // Row-major so each coordinate is one dot product on the GPU.
   for(let i=0;i<3;i++)for(let j=0;j<4;j++)planes[offset+4+i*4+j]=m[i+4*j]
   planes[offset+16]=Math.min(1,Math.abs(s.speed||0)*.08)
   planes[offset+17]=Math.max(0,1-(s.sinking||0)*.5)
  }
  // Keep the entire last occupied cell, even when a hull is heeling.
  if(n>0)bounds.set(left-span,top-span,right+span,bottom+span)
  else bounds.set(1,1,-1,-1)
  if(n>0||index.version===0)index.needsUpdate=data.needsUpdate=true
 }
 return {uniforms,update}
}

// Clip just inside the timber line, leaving foam on the outside of the
// hull. Local Y matters in heavy weather and on rolling or listing ships.
export const dryHoldsGLSL=`
 uniform sampler2D holdCells;
 uniform highp sampler2D holdData;
 uniform vec2 holdOrigin;
 uniform vec4 holdBounds;
 float hullFoam(vec3 point,float time){
  if(any(lessThan(point.xz,holdBounds.xy))||any(greaterThan(point.xz,holdBounds.zw)))return 0.;
  vec2 cell=floor((point.xz-holdOrigin)/${span}.);
  if(min(cell.x,cell.y)<0.||max(cell.x,cell.y)>=${cells}.)return 0.;
  vec4 slots=floor(texture2D(holdCells,(cell+.5)/${cells}.)*255.+.5);
  float foam=0.;
  for(int i=0;i<4;i++){
   if(slots.x<.5)break;
   float row=(slots.x+.5)/${capacity}.;
   slots=slots.yzwx;
   vec4 shape=texture2D(holdData,vec2(.1,row));
   vec4 q=vec4(point,1.);
   float x=abs(dot(q,texture2D(holdData,vec2(.3,row))));
   float z=dot(q,texture2D(holdData,vec2(.7,row)));
   float along=abs(z);
   if(x>shape.y*.5+3.||along>shape.x*.5+3.)continue;
   float y=dot(q,texture2D(holdData,vec2(.5,row)));
   vec2 trace=texture2D(holdData,vec2(.9,row)).xy;
   float t=min(1.,along*2./shape.x);
   float taper=z<0.?.955*pow(t,shape.z):shape.w*t*t*t;
   float chine=max(0.,(1.4-y)/(1.4+.29*shape.y));
   float w=.5*shape.y*(1.-taper)*(1.-.72*chine*chine)*trace.y;
   float edge=max(x-w,along-shape.x*.5);
   if(edge<-.044)discard;
   float slap=sin(z*1.96-time*(5.8+trace.x*7.)+y*2.4);
   float surge=1.-smoothstep(.06,.54+trace.x*1.8+.19*slap,abs(edge));
   foam=max(foam,surge*(.68+.3*trace.x+.26*slap));
  }
  return foam;
 }`
