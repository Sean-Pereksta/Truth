import * as T from './three.module.js';

import {paintedTile} from './paint.js';

// Each contact has a painted centre of percussion, off-centre in its tile.
// Store that pivot along with the chip direction and the normalized lifetime.
// A miss, an impact on masonry and a parry each keep their own visual weight.
const pivots=[[291,308],[816,319],[1350,318],[295,791],[819,817],[1347,807]];
export function motif(w,parry,splinters){
  if(splinters)return 0;
  if(parry||w===18||w===6||w===16)return 5;
  if(w===9)return 1;
  if(w===8||w===12)return 2;
  if(w===11||w===13)return 4;
  if([3,7,10,14,15,17].includes(w))return 3;
  return 0;
}
export function flash(parent){
  const {texture,ready}=paintedTile('impacts',-1,1);
  const g=new T.PlaneGeometry();
  const stamp=new T.InstancedBufferAttribute(new Float32Array(48*4),4);
  stamp.setUsage(T.DynamicDrawUsage);
  g.setAttribute('stamp',stamp);
  const m=new T.ShaderMaterial({
    depthWrite:false,transparent:true,toneMapped:false,
    uniforms:{page:{value:texture},loaded:ready},
    vertexShader:`
      attribute vec4 stamp;
      varying vec2 pick,point;
      varying float age;
      varying vec3 ink;
      void main(){
        ink=instanceColor;
        age=stamp.z;
        vec2 cell=floor(stamp.xy);
        vec2 tex=vec2(stamp.w>0.?uv.x:1.-uv.x,uv.y);
        point=tex-fract(stamp.xy);
        vec2 local=point;
        local.x*=stamp.w;
        pick=(cell+mix(vec2(.006),vec2(.994),tex))/vec2(3.,2.);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(local,0.,1.);
      }`,
    fragmentShader:`
      uniform sampler2D page;
      uniform float loaded;
      varying vec2 pick,point;
      varying float age;
      varying vec3 ink;
      void main(){
        // Recover alpha from paint on black, retaining contrast over daylight.
        vec3 pigment=texture2D(page,pick).rgb;
        float power=max(max(pigment.r,pigment.g),pigment.b);
        vec3 light=pigment/max(.10,pow(power,.48));
        float alpha=smoothstep(.005,.115,power)*loaded;
        float hot=exp(-dot(point,point)*390.)*(1.-smoothstep(.12,.57,age));
        float white=smoothstep(.5,1.,min(min(light.r,light.g),light.b));
        vec3 glaze=mix(ink,vec3(1.),white);
        light=mix(light,glaze*max(max(light.r,light.g),light.b),.4);
        gl_FragColor=vec4(light+hot*vec3(1.,.93,.82),
          max(hot,alpha)*(1.-smoothstep(.36,1.,age)));
        #include <colorspace_fragment>
      }`
  });
  const sparks=new T.InstancedMesh(g,m,48);
  sparks.instanceMatrix.setUsage(T.DynamicDrawUsage);
  sparks.frustumCulled=false;sparks.renderOrder=5;sparks.count=0;
  sparks.addStrike=(transform,tint,index,beat,sign)=>{
    const [x,y]=pivots[index];
    stamp.setXYZW(sparks.count,x/512,2-y/512,beat,sign);
    sparks.setMatrixAt(sparks.count,transform);
    sparks.setColorAt(sparks.count++,tint);
    stamp.needsUpdate=true;
  };
  parent.add(sparks);
  return sparks;
}
