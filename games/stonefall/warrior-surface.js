// These eight strips are shared by the whole rig, including near-field hands.
// Height and finish follow the same marks as the albedo. A worn groove thus
// catches light on its rim and stays dull inside as the arm rotates.
import * as T from './three.module.js';
import {portraits} from './portrait.js';

export const bands=8;
const n=256, span=n*n, tau=2*Math.PI;
const {floor,min,max,abs,sin,cos}=Math;
const wrap=(x,y)=>(x&255)+((y&255)<<8);

export function warriorSurface() {
  let seed=23651;
  const random=()=>(seed=seed*16807%2147483647)/2147483647;
  const grain=Float32Array.from({length:span},random);
  const albedo=new Uint8ClampedArray(span*bands*4), finish=new Uint8ClampedArray(albedo.length);
  const normals=new Uint8ClampedArray(albedo.length), relief=new Float32Array(span);
  const scuffs=new Float32Array(span), pores=new Float32Array(span);

  // Sample a periodic noise lattice so the grain continues around each cuff.
  function noise(x,y,scale) {
    const u=x/scale,v=y/scale,i=floor(u),j=floor(v),mask=(n/scale)-1;
    const a=u-i,b=v-j,dx=a*a*(3-2*a),dy=b*b*(3-2*b);
    const x0=i&mask,x1=(i+1)&mask,y0=(j&mask)*256,y1=((j+1)&mask)*256;
    return (grain[x0+y0]*(1-dx)+grain[x1+y0]*dx)*(1-dy)
      +(grain[x0+y1]*(1-dx)+grain[x1+y1]*dx)*dy-.5;
  }
  // A crease is the boundary between two irregular leather grain cells.
  function crease(x,y) {
    const u=x/8,v=y/8,i=floor(u),j=floor(v);
    let nearest=8,next=8;
    for(let a=i-1;a<=i+1;a++) for(let b=j-1;b<=j+1;b++) {
      const k=(a&31)+((b&31)<<8),dx=u-a-grain[k],dy=v-b-grain[k+64];
      const d=dx*dx+dy*dy;
      if(d<nearest){next=nearest;nearest=d;}
      else if(d<next)next=d;
    }
    return max(0,1-(next-nearest)*6);
  }
  // Interrupted thin scratches and small countersunk pits in the plate.
  for(let j=0;j<480;j++) {
    const x=random()*n,y=random()*n,a=tau*random(),length=3+41*random()**3;
    const strength=.35+.65*random();
    for(let i=0;i<length;i+=.5) {
      const k=wrap(floor(x+i*cos(a)),floor(y+i*sin(a)));
      scuffs[k]=max(scuffs[k],strength*sin(Math.PI*i/length)*(.6+.4*random()));
    }
  }
  for(let j=0;j<1250;j++) {
    const x=random()*n,y=random()*n,size=.65+1.55*random()**4;
    for(let i=-2;i<=2;i++) for(let h=-2;h<=2;h++) {
      const k=wrap(floor(x)+i,floor(y)+h);
      pores[k]=max(pores[k],1-((i+.5-x%1)**2+(h+.5-y%1)**2)/(size*size));
    }
  }

  // Reuse the three common frequencies across materials, then release this
  // scratch storage after baking the shared atlas once at game start.
  const large=new Float32Array(span),medium=new Float32Array(span),small=new Float32Array(span);
  for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
    const i=wrap(x,y);
    large[i]=noise(x,y,32);
    medium[i]=noise(x,y,8);
    small[i]=noise(x,y,2);
  }
  for(let band=0;band<bands;band++) {
    for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
      const i=wrap(x,y),k=(i+band*span)*4;
      const fleck=grain[i]-.5,coarse=large[i],mid=medium[i],fine=small[i];
      const pore=pores[i],scratch=scuffs[i];
      let value,rough,metal=0,h,r=0,g=0,b=0;
      switch(band) {
        case 0: { // Oiled leather with dark cracks, abrasion and worn nap.
          const fold=crease(x+fine*1.3,y+mid*2.1);
          const rub=max(0,coarse+.45*mid)*.48+scratch*.25;
          value=.79+.26*coarse+.26*mid+.14*fleck-.32*fold-.24*pore+rub;
          g=.23*rub; b=.36*rub-.03;
          rough=.61-.25*mid+.22*fold-.41*rub;
          h=.52*mid+.55*coarse+.24*fine+.15*fleck-.49*fold-.41*pore;
          break;
        }
        case 1: { // Hammer marks, polished scuffs, blue-green oxidation.
          const hammer=noise(x+3*mid,y+2*fine,16),stroke=noise(x,y,4);
          const rust=max(0,.04-coarse-.52*mid-.31*fine-.14*fleck);
          const pit=pore*.49+.16*crease(x+mid*5,y+mid*3);
          value=.87+.38*hammer+.22*stroke+.11*fleck-.46*pit+scratch*.48;
          r=-rust*.46; g=-rust*.26; b=rust*.062;
          rough=.36+.09*stroke+.13*fleck+.4*rust+.44*pit-.21*scratch;
          metal=.56-.66*rust-.35*pit;
          h=1.05*hammer+.25*stroke+.092*fleck-.48*pit-.55*scratch-.43*rust;
          break;
        }
        case 2: { // Warp and weft in a repeating broken twill.
          const warp=sin(tau*(x+.37*mid)/4),weft=cos(tau*(y+.44*mid)/4);
          const rib=cos(tau*(abs((x%32)-16)+y+2*coarse)/8);
          const yarn=(warp+weft)*.11+rib*.12;
          value=.79+.29*coarse+.21*mid+yarn+.17*fleck;
          rough=.89+.04*fleck+.09*yarn;
          h=1.62*yarn+.14*fleck+.34*mid;
          break;
        }
        case 3: { // Broken mineral inclusions across granular stone.
          const seam=noise(x+mid*15+fine*6,y+fine*5,32);
          const vein=max(0,1-abs(seam+.09)*29),fault=max(0,1-abs(seam-.19)*46);
          const oxide=max(0,.14+coarse-mid*.5);
          value=.77+.52*coarse+.44*mid+.26*fine+.26*fleck+.36*vein-.35*fault-.33*pore;
          r=.34*oxide; b=-.46*oxide;
          rough=.78+.16*mid+.14*fleck-.18*vein;
          h=1.6*mid+.59*fine+.35*fleck-.76*pore-.76*fault+.22*vein;
          break;
        }
        case 4: { // Skin has a much shallower relief and a warm undertone.
          value=.92+.14*coarse+.12*mid+.06*fleck-.11*pore;
          r=.03+.05*mid; g=-.082*coarse; b=-.10*coarse;
          rough=.57+.13*mid+.047*fleck+.09*pore;
          h=.19*mid+.083*fine+.066*fleck-.14*pore;
          break;
        }
        case 5: { // Grain running along the length of the timber.
          const ring=sin(tau*(x+coarse*16+mid*3+fine*.8)/12.8);
          const line=noise(x,y*.125,2),split=max(0,.62-ring-.6*mid);
          value=.81+.33*coarse+.42*line+.11*fleck-.21*split;
          r=.06*ring; b=-.13*split;
          rough=.62+.16*line+.14*split;
          h=.59*line+.16*fleck-.48*split;
          break;
        }
        case 6: { // Combed fibres in the horsehair and dyed plumes.
          const strand=sin((x+coarse*5+mid*.7)*tau/4);
          const strandTone=grain[(x+floor(coarse*3))&255]-.5;
          value=.8+.16*strand+.41*strandTone+.13*mid+.14*fleck;
          rough=.52+.13*strandTone+.065*fleck;
          h=.26*strand+.21*strandTone+.14*fleck;
          break;
        }
        case 7: { // Polished dark glass and translucent-looking cabochons.
          const flow=cos((x-y+22*coarse+7*mid)*tau/32);
          value=.88+.16*coarse+.095*flow-.17*pore+.16*scratch;
          rough=.23+.08*mid+.15*pore;
          metal=.18;
          h=.38*coarse+.098*flow-.18*pore-.11*scratch;
          break;
        }
      }
      relief[i]=h;
      albedo[k]=255*(value+r); albedo[k+1]=255*(value+g); albedo[k+2]=255*(value+b);
      finish[k+1]=255*rough; finish[k+2]=255*metal;
      albedo[k+3]=finish[k+3]=255;
    }
    for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
      const k=4*(band*span+wrap(x,y));
      const dx=relief[wrap(x-1,y)]-relief[wrap(x+1,y)];
      const dy=relief[wrap(x,y-1)]-relief[wrap(x,y+1)];
      const f=.5/Math.sqrt(1+dx*dx+dy*dy);
      normals[k]=255*(.5+f*dx); normals[k+1]=255*(.5+f*dy);
      normals[k+2]=255*(.5+f); normals[k+3]=255;
    }
  }
  function texture(data) {
    const t=new T.DataTexture(new Uint8Array(data.buffer),n,n*bands);
    t.wrapS=T.RepeatWrapping;
    t.generateMipmaps=true;
    t.magFilter=T.LinearFilter;
    t.minFilter=T.LinearMipmapLinearFilter;
    t.anisotropy=4;
    t.needsUpdate=true;
    return t;
  }
  const spec=texture(finish);
  const surface=new T.MeshStandardMaterial({
    vertexColors:true, map:texture(albedo), normalMap:texture(normals),
    roughnessMap:spec, metalnessMap:spec, roughness:1, metalness:1, side:T.DoubleSide
  });
  surface.normalScale.setScalar(.33);
  // Preserve arena lighting and cast shadows under broad value bands.
  // View-space fill keeps expressions readable against bright backgrounds.
  surface.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eyeDir=normalize(vViewPosition);
      float graze=1.-clamp(dot(normal,eyeDir),0.,1.);
      // Let the large planes of the palm set the shadow boundary. A hard
      // threshold on the pore normal breaks up the web of the thumb.
      float skin=step(.5,vMapUv.y)*step(vMapUv.y,.625);
      vec3 planes=mix(normal,nonPerturbedNormal,.85*skin);
      float keylight=dot(planes,vec3(-.56,.69,.46));
      float lit=smoothstep(-.095-.047*skin,-.012+.063*skin,keylight);
      float halfTone=smoothstep(.5-.024*skin,.57+.03*skin,keylight);
      vec3 base=mix(vColor.rgb,diffuseColor.rgb,.56);
      vec3 paint=base*mix(vec3(.42,.32,.44),vec3(1.16,.88,.71),lit);
      paint+=base*vec3(.53,.48,.42)*halfTone;
      outgoingLight=mix(outgoingLight,paint,.59);
      float outline=smoothstep(.66,.95,graze);
      float edgeLight=smoothstep(.03,.51,normal.y-.22*normal.x);
      outgoingLight*=1.-.52*outline;
      // Strong glints on the plate. A dark dyed cape keeps its identity
      // when its raised hem catches a grazing light during an airborne turn.
      float cloth=step(.25,vMapUv.y)*step(vMapUv.y,.375);
      vec3 sheen=mix(vec3(.72,.64,.67),.12*vec3(.78,.69,.62)+base*.32,cloth);
      outgoingLight+=edgeLight*smoothstep(.57,.82,graze)*sheen;
      float glint=dot(reflect(-eyeDir,normal),vec3(.35,.84,.415));
      outgoingLight+=metalnessFactor*(.25*smoothstep(.36,.43,glint)+1.75*smoothstep(.89,.93,glint))*vec3(1.,.57,.195);
      // Overbright glass vertices mark luminous inlays. Keep their colour
      // in shadow without adding lights or a separate emissive draw.
      float inlay=step(.875,vMapUv.y)*step(1.4,max(vColor.r,max(vColor.g,vColor.b)));
      outgoingLight=max(outgoingLight,.78*inlay*vColor.rgb);
      #include <opaque_fragment>`);
  };
  portraits(surface,'heroes');
  return surface;
}
