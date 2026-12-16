import * as T from './three.module.js';

// Bake the playable district into half-metre cells. The red channel is
// skylight access, green is brazier light. Each split view samples the same
// volume in world space. Gates and props can move, so omit them from the bake.
const height=24;
export function bakeLight(blocks,fires,size=64){
  // Extend four metres beyond each wall for outlying lamps and edge samples.
  const width=(size+8)*2,layer=width*width;
  const solids=new Uint8Array(layer*height);
  const bytes=new Uint8Array(layer*height*2);
  const cell=x=>Math.max(0,Math.min(width,Math.round(width*.5+2*x)));
  for(const b of blocks){
    if(b.disabled||b.station!=null||b.destructible)continue;
    const x0=cell(b.x-b.w*.5),x1=cell(b.x+b.w*.5);
    const z0=cell(b.z-b.d*.5),z1=cell(b.z+b.d*.5);
    for(let y=Math.max(0,Math.floor(2*(b.base||0)));y<Math.min(height,2*b.h);y++)
      for(let z=z0;z<z1;z++)solids.fill(1,z*width+y*layer+x0,z*width+y*layer+x1);
  }
  for(let y=0;y<height;y++)for(let z=0;z<width;z++)for(let x=0;x<width;x++){
    const k=x+z*width+y*layer;
    let shadow=0;
    if(x>=4&&x<width-4&&z>=4&&z<width-4&&y<height-4){
      for(let d=1;d<=4;d++){
        const w=d*width,u=k+d*layer;
        shadow+=((solids[k-d]+solids[k+d]+solids[k-w]+solids[k+w])*.67+
          solids[u]*1.8+(solids[u-d]+solids[u+d]+solids[u-w]+solids[u+w])*.84)/(d+1);
      }
    }
    bytes[k*2]=Math.max(75,255-shadow*18);
  }
  for(const fire of fires){
    const cx=width/2+2*fire.x,cz=width/2+2*fire.z,cy=2*fire.y+.62,r=6*(fire.k||1);
    for(let y=Math.max(0,Math.floor(cy-r));y<Math.min(height,cy+r);y++)
      for(let z=Math.max(0,Math.floor(cz-r));z<Math.min(width,cz+r);z++)
        for(let x=Math.max(0,Math.floor(cx-r));x<Math.min(width,cx+r);x++){
          const d=((x+.5-cx)**2+(z+.5-cz)**2+(y+.5-cy)**2)/(r*r);
          if(d>=1)continue;
          const k=(x+z*width+y*layer)*2+1;
          bytes[k]=Math.min(255,bytes[k]+255*(1-d)**2/(1+6*d));
        }
  }
  const t=new T.Data3DTexture(bytes,width,width,height);
  t.format=T.RGFormat;
  t.minFilter=t.magFilter=T.LinearFilter;
  t.needsUpdate=true;
  return t;
}

export function bounceLight(root,blocks,fires,night,cursed,clock,size){
  const texture=bakeLight(blocks,fires,size);
  const tint=new T.Color(cursed?0x57caff:0xff832e).multiplyScalar(night?1.75:.58);
  const seen=new Set();
  root.traverse(o=>{
    const mat=o.material;
    if(!o.isMesh||!mat?.isMeshStandardMaterial||seen.has(mat))return;
    seen.add(mat);
    const decorate=mat.onBeforeCompile,cache=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>cache+'+lightvolume';
    mat.onBeforeCompile=function(shader,renderer){
      decorate.call(this,shader,renderer);
      shader.uniforms.bounceField={value:texture};
      shader.uniforms.roomScale={value:new T.Vector3(2/texture.image.width,2/texture.image.height,2/height)};
      shader.uniforms.flameTint={value:tint};
      shader.uniforms.flickerClock=clock;
      shader.vertexShader='varying vec3 vDistrict;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        vDistrict=(modelMatrix*vec4(transformed,1.)).xyz;
        #include <project_vertex>`);
      shader.fragmentShader=`
        uniform highp sampler3D bounceField;
        uniform vec3 roomScale;
        uniform vec3 flameTint;
        uniform float flickerClock;
        varying vec3 vDistrict;
      `+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 pRoom=vDistrict+.49*inverseTransformDirection(normal,viewMatrix);
        vec3 uvRoom=pRoom.xzy*roomScale+vec3(.5,.5,0.);
        vec2 localLight=texture(bounceField,uvRoom).rg;
        float pulse=.94+.08*sin(flickerClock*9.6+pRoom.x)+.056*sin(15.*flickerClock+pRoom.z);
        outgoingLight*=mix(.24,1.,localLight.x);
        outgoingLight+=flameTint*(.12+.88*diffuseColor.rgb)*pulse*localLight.y;
        #include <opaque_fragment>`);
    };
  });
  return ()=>texture.dispose();
}
