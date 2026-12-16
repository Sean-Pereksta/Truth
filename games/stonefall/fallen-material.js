// A single atlas keeps each instanced joint to one draw, even when a joint
// includes flesh, metal, cloth and glowing inlays. Albedo is stored in linear RGB.
import * as T from './three.module.js';
import {Part} from './figures.js';
import {portraits} from './portrait.js';

export const [FLESH,METAL,BONE,SCALE,CLOTH,WRAP,HIDE,LIGHT]=[0,1,2,3,4,5,6,7];
const size=128, width=4*size, height=2*size;
const {sin,cos,abs,max,min,floor}=Math;
const byte=n=>min(255,max(0,Math.round(n*255)));
const fract=n=>n-floor(n);

export class Remains extends Part {
  constructor(){super(false);}
  // Mirror the V axis after each four segments of a long coil. This preserves
  // scale density around the body without a material split or a normal seam.
  coil(col,points,radii,sides){
    const first=this.uv.length;
    this.tube(col,points,radii,sides);
    for(let j=0;j<points.length;j++)for(let k=0;k<=sides;k++){
      const v=1-abs((j%8)/4-1);
      this.uv[first+2*(j*(sides+1)+k)+1]=((col[1]>>2)+.035+.93*v)/2;
    }
  }
  vertex(pos,[color,tile],u,v,ao=1){
    this.p.push(...pos);
    this.c.push(color.r*ao,color.g*ao,color.b*ao);
    this.uv.push(((tile&3)+.035+.93*u)/4,((tile>>2)+.035+.93*v)/2);
    return this.p.length/3-1;
  }
}

let materials;
export function fallenMaterial(far) {
  if(materials)return far?materials.far:materials.near;
  const pigment=new Uint8Array(width*height*4), relief=new Uint8Array(pigment.length);
  const response=new Uint8Array(pigment.length), elevation=new Float32Array(size*size);
  let seed=541;
  const noise=Float32Array.from({length:size*size},()=>(seed=seed*16807%2147483647)/2147483647);
  const get=(x,y)=>noise[(x&127)+size*(y&127)];
  function sample(x,y){
    const i=floor(x),j=floor(y),u=x-i,v=y-j;
    return (get(i,j)*(1-u)+get(i+1,j)*u)*(1-v)+(get(i,j+1)*(1-u)+get(i+1,j+1)*u)*v;
  }
  for(let tile=0;tile<8;tile++){
    const offset=(tile&3)*size+(tile>>2)*size*width;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=4*(offset+y*width+x),grain=get(x,y)-.5;
      const fine=sample(x/3,y/3)-.5;
      const cloud=sample(x/17,y/17)*.66+sample(x/7,y/7)*.34-.5;
      let light=.81+cloud*.48+fine*.23+grain*.17;
      let r=1,g=1,b=1,rough=.75+grain*.11,metal=0,h=.23*fine+.15*grain;
      if(tile===FLESH){
        const vein=max(0,1-abs(cloud+.085*fine)*26);
        const bruise=max(0,-cloud*2.5);
        light-=.26*vein;
        g-=bruise*.78;b-=bruise*.56;
        h+=cloud*.6-vein*.26;rough-=bruise*.25;
      }else if(tile===METAL){
        const oxide=max(0,-(cloud+.18*fine+.107)*2.8);
        const nick=max(0,.14-sample((x+y*.76)/13,y-.46*x))*1.8;
        const groove=abs(fract(y/16)-.5)<.051?.11:0;
        light+=nick-groove+grain*.11;
        r-=oxide;g+=oxide*.16;b+=oxide*.37;
        rough=.34+grain*.22+.41*oxide;metal=.72-.55*oxide;
        h+=.17*cloud-nick*2-groove*2;
      }else if(tile===BONE){
        const crack=max(0,1-abs(sample(x/6+cloud*2,y/26)-.47)*32);
        light+=.06+.23*cloud-.25*crack;
        b-=max(0,-cloud);h+=.16*cloud-.20*crack;
      }else if(tile===SCALE){
        // Staggered, overlapping scutes, with a lip and a dark recessed border.
        const row=y/8+.14*sin(x*.47)+.05*grain, u=fract(x/9+floor(row)*.5)-.5;
        const v=fract(row)-.5;
        const cap=max(0,1-3.9*u*u-3.85*v*v);
        h+=cap*1.28;light+=cap*.26-(cap<.04?.29:0)+.26*cloud;rough=.62-.21*cap;
        b+=v*.41;r+=cloud*.58;
      }else if(tile===CLOTH||tile===WRAP){
        const weft=.095*(cos(2.1*x)+sin(2.06*y)+sin((x+y)*1.04));
        light+=weft;h+=weft;rough=.94;
        if(tile===WRAP){
          const overlap=fract(y/22+x/91+cloud*.19);
          light+=.11-.42*max(0,1-overlap*5);
          h+=overlap*.83;
        }
      }else if(tile===HIDE){
        const crease=max(0,1-abs(sample(x/7+cloud*3,y/9)-.5)*12);
        light-=crease*.20;h+=cloud*.56-crease*.47;rough=.59+.4*cloud;
      }else if(tile===LIGHT){
        light=1;h=0;rough=.22;
      }
      pigment[i]=byte(r*light);pigment[i+1]=byte(g*light);pigment[i+2]=byte(b*light);
      response[i+1]=byte(rough);response[i+2]=byte(metal);
      response[i+3]=pigment[i+3]=255;
      elevation[x+y*size]=h;
    }
    // Differentiate within each tile so adjacent surfaces don't share normals.
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=4*(offset+y*width+x);
      const dx=elevation[max(0,x-1)+y*size]-elevation[min(size-1,x+1)+y*size];
      const dy=elevation[x+max(0,y-1)*size]-elevation[x+min(size-1,y+1)*size];
      const inv=1/Math.sqrt(dx*dx+dy*dy+1);
      relief[i]=byte(.5+.5*dx*inv);relief[i+1]=byte(.5+.5*dy*inv);
      relief[i+2]=byte(.5+.5*inv);relief[i+3]=255;
    }
  }
  const texture=data=>{
    const t=new T.DataTexture(data,width,height);
    t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
    t.needsUpdate=true;
    return t;
  };
  const spec=texture(response);
  const base={map:texture(pigment),vertexColors:true,side:T.DoubleSide};
  materials={
    near:new T.MeshStandardMaterial({...base,normalMap:texture(relief),
      roughnessMap:spec,metalnessMap:spec,roughness:1,metalness:1}),
    far:new T.MeshLambertMaterial(base)
  };
  // The last tile carries per-creature eye and inlay color, including in shade.
  for(const material of Object.values(materials)){
    material.onBeforeCompile=shader=>{
      if(material===materials.near){
        shader.vertexShader='attribute vec3 hinge; attribute vec3 snarl;\n'+shader.vertexShader
          .replace('#include <begin_vertex>',`
            #include <begin_vertex>
            if(hinge.x>0.){
              vec2 local=transformed.yz-hinge.xy;
              local.x-=hinge.z*snarl.z;
              float s=sin(snarl.x),c=cos(snarl.x);
              transformed.yz=hinge.xy+mat2(c,s,-s,c)*local;
              transformed.x+=local.x*snarl.y;
            }`);
        shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
          float edge=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          float sky=dot(normal,vec3(-.51,.76,.38));
          vec3 paint=mix(vColor.rgb,diffuseColor.rgb,.58);
          outgoingLight=mix(outgoingLight,paint*mix(vec3(.32,.39,.61),vec3(.97,1.11,1.35),smoothstep(-.14,-.03,sky)),.47);
          outgoingLight+=edge*edge*(.016+.39*smoothstep(.13,.45,normal.y))*vec3(.15,.72,1.);
          outgoingLight+=metalnessFactor*vec3(1.,.57,.24)*smoothstep(.66,.74,sky);
          #include <opaque_fragment>`);
      }
      shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
        'totalEmissiveRadiance += step(.75, vMapUv.x) * step(.5, vMapUv.y) * diffuseColor.rgb;');
    };
  }
  portraits(materials.near,'hollow');
  materials.near.defaultAttributeValues={portrait:[0,0,0],snarl:[0,0,0],hinge:[0,0,0]};
  return far?materials.far:materials.near;
}
