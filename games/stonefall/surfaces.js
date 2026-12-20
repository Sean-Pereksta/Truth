import * as T from './three.module.js';
import {coat} from './paint.js';

const clamp=x=>Math.min(1,Math.max(0,x));
const frac=x=>x-Math.floor(x);
const smooth=x=>x*x*(3-2*x);
const tau=Math.PI*2;
function hash(x,y,seed){
  let n=Math.imul(x,61543)^Math.imul(y,89283)^seed;
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return ((n^(n>>>16))>>>0)/4294967296;
}

// Rows share lattice values at both ends. All texture derivatives wrap too.
function field(n,sx,sy,seed){
  const grid=new Float32Array(sx*sy),out=new Float32Array(n*n);
  for(let j=0;j<sy;j++)for(let i=0;i<sx;i++)grid[j*sx+i]=2*hash(i,j,seed)-1;
  for(let y=0;y<n;y++){
    const v=y*sy/n,j=Math.floor(v),k=j*sx,l=(j+1)%sy*sx,t=smooth(v-j);
    for(let x=0;x<n;x++){
      const u=x*sx/n,i=Math.floor(u),m=(i+1)%sx,s=smooth(u-i);
      const a=grid[i+k]+(grid[m+k]-grid[i+k])*s;
      const b=grid[i+l]+(grid[m+l]-grid[i+l])*s;
      out[x+n*y]=a+(b-a)*t;
    }
  }
  return out;
}
function tiled(bytes,n,scale,color){
  const t=new T.DataTexture(new Uint8Array(bytes.buffer),n,n,T.RGBAFormat);
  if(color)t.colorSpace=T.SRGBColorSpace;
  t.magFilter=T.LinearFilter;
  t.minFilter=T.LinearMipmapLinearFilter;
  t.generateMipmaps=true;
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.repeat.set(scale,scale);
  t.anisotropy=4;
  t.needsUpdate=true;
  return t;
}

const types={
  masonry:[512,.26,.91,1.35], stone:[256,.63,.83,1.1],
  wood:[512,.58,.74,1.16], cloth:[128,.91,.94,.69],
  foliage:[128,1,.92,.55], bronze:[128,1.75,.44,.73], bark:[512,.375,.98,1.7]
};
function carve(kind,low,keep){
  const [size,scale,,depth]=types[kind];
  const n=low&&size>=256?size/2:keep&&!low?Math.min(512,size*2):size;
  const pigment=new Uint8ClampedArray(n*n*4),relief=new Float32Array(n*n);
  const wood=kind==='wood',wall=kind==='masonry';
  const a=field(n,4,7,784),b=field(n,wood?9:18,wood?55:18,623),
    c=field(n,wood?22:64,wood?196:56,936),d=field(n,wood?44:n/2,n/2,148);
  for(let j=0;j<n;j++) for(let i=0;i<n;i++){
    const x=i/n,y=j/n,k=i+n*j,idx=4*k;
    const r=hash(i,j,689)-.5;
    const large=a[k],mid=b[k],fine=c[k],grain=d[k];
    let value=215,h=0,red=0,blue=0,green=0,finish=1;
    if(wall||kind==='stone'){
      // Stagger slightly unequal courses. Chip the bevels first and cut
      // branching fractures across the mineral strata, behind the lichen.
      const u=x*4+.018*mid+.012*fine+.008*grain;
      const v=y*8+.017*large+.029*fine+.011*grain;
      const row=Math.floor(v)&7,shift=hash(row,3,49),col=Math.floor(u+shift)&3;
      const bx=frac(u+shift),by=frac(v),id=hash(col,row,217);
      const edgeX=Math.min(bx,1-bx)*2,edgeY=Math.min(by,1-by);
      const dist=Math.min(edgeX,edgeY)-.12*clamp(1-(edgeX+edgeY)*4)**2;
      const bevel=wall?smooth(clamp((dist-.007)*14)):1;
      const seam=wall?clamp((.026-dist)*54):0;
      const fossil=clamp((Math.abs(fine*.74+grain*.47+r*.58)-.66)*3.6);
      const vein=Math.abs(Math.sin((v*.7+u+large*.48+mid*.081+fine*.031)*tau));
      const fissure=clamp(1-Math.abs(mid+.22*large+.14*fine+.062*grain)*26)*clamp(large*3-1);
      const sediment=clamp((.13-vein)*8)*clamp(.39+mid);
      const ochre=clamp(large*.7+fine*.27+.25);
      const patina=(wall?1:.45)*clamp((-large-.55*mid-.39*fine-grain*.22-.55)*2.2);
      value=222+(wall?(id-.5)*36:0)+large*11+mid*13+fine*14+grain*17+r*29
        -fossil*43-fissure*93-sediment*24-62*(1-bevel)-53*seam-patina*37;
      h=bevel*.93-seam*.28+mid*.21+fine*.15+grain*.13+r*.12-fossil*.35-fissure*.52-sediment*.085;
      red=9+ochre*13-patina*27;
      green=3+ochre*2;
      blue=-8-ochre*19-patina*9+(wall?(id-.5)*19:0);
      if(keep&&!wall){
        // Cut flags have their own edges. Veins, pores and pitting share
        // coordinates across albedo, relief and the packed roughness mask.
        const strata=Math.sin(tau*(9*y+3*x+large*.59+mid*.19+fine*.042));
        const calcite=clamp((.14-Math.abs(strata)) * 7)*clamp(mid*.9+.37);
        const pores=clamp((.29-grain*.53-r*.56+fine*.26-.68)*4);
        value+=18*calcite-41*pores+7*strata+large*13;
        h+=.04*strata-.23*pores-.13*calcite;
        red*=.44;blue*=.43;
        finish=.73+.12*large+.09*mid+.08*grain+.33*pores+.19*fissure;
      }
    } else if(kind==='bark'){
      // Irregular vertical fissures in the living trunks. The moss sits in
      // shaded hollows, with a bright raised edge on each strip of bark.
      const groove=Math.sin(tau*(x*16+large*.6+mid*.21+fine*.046));
      const split=clamp((groove+.21*mid+.1*grain-.68)*4);
      const lip=clamp(1-Math.abs(groove-.57)*6);
      const moss=clamp((-large+.33*mid+.23*fine+grain*.28-.32)*2.4);
      value=198+large*19+mid*25+fine*19+grain*11+r*38-split*92+lip*29;
      red=7-83*moss;green=19+55*moss;blue=17-15*moss;
      h=.22*large+.14*mid+.06*fine+.1*grain-.34*split+.12*lip+r*.06;
    } else if(wood){
      const row=Math.floor(y*7),panel=hash(row,1,834),v=frac(y*7);
      const ku=(frac(x+panel)-.5)*6,kv=(v-.31-panel*.33)*2;
      const knot=ku*ku+kv*kv,bend=kv*Math.exp(-5*knot);
      const growth=(y*94+large*.62+mid*.14+fine*.12+grain*.045+bend*5);
      const stria=Math.sin(growth*tau),ring=Math.sin((growth*2+large*.8)*tau);
      const crack=clamp((-mid-.22*fine-.57)*4)*clamp((.18-Math.abs(stria))*7);
      const joint=clamp(1-36*Math.min(v,1-v)),core=clamp(1-knot*25);
      value=212+large*21+fine*17+grain*10+mid*16+stria*17+ring*7+r*27
        +(panel-.5)*30-122*joint-88*core-70*crack;
      if(keep){
        // Plank seams are modeled. Keep grain and knots across the board.
        value+=122*joint+13*mid;
        finish=.75+.074*stria+.09*large+.16*core+.17*crack;
      }
      red=12;blue=-19-13*core;
      h=.15*stria+.063*ring+.15*fine-(keep?0:.84)*joint-.25*core-.46*crack+grain*.085+r*.07;
    } else if(kind==='cloth'){
      const weft=Math.cos(x*32*tau)*Math.sin(y*32*tau);
      const nap=Math.sin(y*2*tau+mid*.53);
      value=221+19*weft+17*large+mid*15+fine*7+r*38+nap*8;
      h=.36*weft+fine*.23+r*.07;
      red=8;blue=-7;
      if(keep)finish=.91+.075*weft;
    } else if(kind==='bronze'){
      const oxide=clamp((mid+.7*large+.48*fine+.16*grain-.5)*2.6);
      value=222+21*large+14*grain+fine*15+r*35;
      h=fine*.13+grain*.077+r*.12-oxide*.2;
      red=9-oxide*157;green=-oxide*46;blue=oxide*46;
      if(keep){
        const rub=clamp(large*.77-mid*.26+.39);
        const score=clamp(1-Math.abs(Math.sin(tau*(x*3+y*39+large*.15)))*13)*rub;
        value+=rub*24-48*score;
        red=8-oxide*87;blue=oxide*33;
        h-=score*.21;
        finish=.71+oxide*.25-rub*.31+grain*.08;
      }
    } else {
      const rib=1-Math.abs(2*y-1),veins=Math.sin((x*14-Math.abs(y-.5)*6+mid*.19)*tau);
      value=189+rib*41+large*22+mid*18+grain*10+veins*13+r*29;
      green=14;blue=-9;h=veins*.17+rib+fine*.1;
    }
    pigment[idx]=value+red; pigment[idx+1]=value+green;
    pigment[idx+2]=value+blue; pigment[idx+3]=255*clamp(finish);
    relief[k]=h;
  }
  const map=tiled(pigment,n,scale,true);
  if(low)return {map};
  const normal=new Uint8ClampedArray(n*n*4);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const k=j*n+i;
    const x=depth*(relief[j*n+(i+n-1)%n]-relief[j*n+(i+1)%n]);
    const y=depth*(relief[(j+n-1)%n*n+i]-relief[(j+1)%n*n+i]);
    const len=127/Math.sqrt(x*x+y*y+1);
    normal[k*4]=128+x*len; normal[k*4+1]=128+y*len;
    normal[k*4+2]=128+len; normal[k*4+3]=255;
  }
  return {map,normalMap:tiled(normal,n,scale,false)};
}

// Reuse CPU pixels across map switches. Each world owns its GPU handles.
const pixels=new Map();
export function materialFactory(quality,wet=false,keep=false){
  const low=quality==='low',textures=new Map(),bank=new Map();
  return function surface(kind='stone'){
    if(!textures.has(kind)){
      const key=kind+Number(low)+(keep?'-keep':'');
      if(!pixels.has(key))pixels.set(key,carve(kind,low,keep));
      const copies={};
      for(const [channel,tex] of Object.entries(pixels.get(key))){
        copies[channel]=tex.clone();
        copies[channel].anisotropy=low?2:quality==='ultra'?8:4;
      }
      textures.set(kind,copies);
    }
    const params={vertexColors:true,side:T.DoubleSide,...textures.get(kind)};
    const damp=wet&&['masonry','stone','wood'].includes(kind);
    // Keep the relief and directional highlights on Medium. Painted stone
    // and cloth need no second lighting lookup in the environment atlas.
    const simple=quality==='medium'&&kind!=='bronze';
    const material=low?new T.MeshLambertMaterial(params):simple?new T.MeshPhongMaterial({
      ...params,specular:damp?0x5e5862:0x282729,shininess:damp?23:12
    }):new T.MeshStandardMaterial({
      ...params,metalness:kind==='bronze'?.76:.0,
      roughness:damp?.43:types[kind][2],envMapIntensity:kind==='bronze'?1.4:.58
    });
    if(damp)material.color.set(0xdde3e7);
    material.name=kind;
    if(!keep||kind==='masonry')coat(material,kind,bank,low?2:quality==='ultra'?8:4);
    else if(material.isMeshStandardMaterial){
      // Read the finish from the same filtered texel as the diffuse colour.
      // All these surfaces are opaque, so alpha is available at no extra cost.
      if(kind==='bronze'){
        material.metalness=.63;material.roughness=.56;
      }
      if(kind==='stone')material.normalScale.setScalar(.72);
      material.customProgramCacheKey=()=>kind+'-keep-finish';
      material.onBeforeCompile=shader=>{
        shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          roughnessFactor=clamp(roughnessFactor*sampledDiffuseColor.a,.21,.98);
          diffuseColor.a=1.;
        `);
      };
    }
    return material;
  };
}
