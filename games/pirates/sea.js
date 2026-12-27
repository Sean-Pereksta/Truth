import * as T from '../stonefall/three.module.js';
import {hullProfile} from './ship.js';
import {dryHolds,dryHoldsGLSL} from './waterline.js';
import {wildlife} from './wildlife.js';
import {cloudBanks} from './cloudbanks.js';
import {depthGLSL} from './depth.js';
import {waterGrid,frameWater} from './water-grid.js'

import {waves,swell} from './swell.js'
import {surfField,surfGLSL,beachLight,sprayGLSL,reefCount,shoreSpray} from './surf.js'

// Periodic noise with two slope channels, a cloud field and a foam mask.
// Built once, mipmapped, then advected independently at different scales.
function weatherMap() {
  const N = 256, size = N*N, image = new Uint8Array(size*4);
  const heightMap = new Float32Array(size), cloud = new Float32Array(size);
  let seed = 68889;
  for (let scale = 4; scale <= 128; scale *= 2) {
    const grid = new Float32Array(scale*scale);
    for (let i = 0; i < grid.length; i++) {
      seed = (Math.imul(1664525,seed) + 1013904223) >>> 0;
      grid[i] = seed / 4294967296 - .5;
    }
    const noise = (x,y) => grid[(x & (scale-1)) + (y & (scale-1))*scale];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x*scale/N, v = y*scale/N, a = Math.floor(u), b = Math.floor(v);
      let t = u-a, s = v-b;
      t *= t*(3-2*t);
      s *= s*(3-2*s);
      const n = (noise(a,b)*(1-t) + noise(a+1,b)*t)*(1-s)
              + (noise(a,b+1)*(1-t) + noise(a+1,b+1)*t)*s;
      cloud[y*N+x] += n*Math.pow(4/scale,.86);
      heightMap[y*N+x] += n*Math.pow(4/scale,.62);
    }
  }
  const h = (x,y) => heightMap[(x & 255) + (y & 255)*256];
  const pack = n => Math.max(0, Math.min(255, 128+255*n));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y*N+x;
    image[4*i] = pack((h(x+1,y)-h(x-1,y))*2.3);
    image[4*i+1] = pack((h(x,y+1)-h(x,y-1))*2.3);
    image[4*i+2] = pack(cloud[i]*1.08);
    image[4*i+3] = pack(.43 - Math.abs(h(x,y))*2.9);
  }
  const map = new T.DataTexture(image,N,N);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

// Seamless caustic filaments, coral heads, rippled sand and breaking foam.
// The nearest two cells are found once on the CPU, never in the pixel shader.
function seabedMap() {
  const N=384, cells=12, image=new Uint8ClampedArray(N*N*4);
  let seed=4713;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const centres=Array.from({length:cells*cells},()=>[.08+.84*random(),.08+.84*random(),random()]);
  const {sin,cos,floor,sqrt,PI}=Math;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const u=i/N, v=j/N, a=u*2*PI, b=v*2*PI;
    const x=cells*u+.31*sin(2*b+a)+.097*cos(5*b-3*a)+.05*sin(7*b+5*a);
    const y=cells*v+.41*cos(2*a-b)+.12*sin(5*a+3*b)+.074*cos(8*a-6*b);
    let first=10,second=10,shine=0;
    for(let iy=floor(y)-1;iy<=floor(y)+1;iy++)for(let ix=floor(x)-1;ix<=floor(x)+1;ix++){
      const c=centres[(iy+cells)%cells*cells+(ix+cells)%cells];
      const dx=x-ix-c[0],dy=y-iy-c[1],d=dx*dx+dy*dy;
      if(d<first){
        second=first; first=d;
        shine=.51+.37*c[2]+.56*dx-.38*dy;
      }else if(d<second)second=d;
    }
    const edge=sqrt(second)-sqrt(first), k=(i+j*N)*4;
    const ripple=14*a+3*b+1.75*sin(b*2+a)+.76*cos(5*b-4*a)+.32*sin(6*a+10*b);
    image[k]=255/(1+265*edge*edge);
    image[k+1]=255*(shine-1.11*first+random()*.13);
    image[k+2]=171+56*sin(ripple)+18*sin(2*ripple+.7)+39*(random()-.5);
    image[k+3]=255/(1+50*edge*edge);
  }
  const tex=new T.DataTexture(new Uint8Array(image.buffer),N,N);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=tex.needsUpdate=true;
  return tex;
}



const shared = `
uniform vec3 lightDir, lightTint, horizon, zenith;
uniform float clockTime, dayLight, storm, mist, flash;
uniform sampler2D field;

vec3 skyColor(vec3 d) {
  float facing = max(0.0,dot(d,lightDir));
  float y = max(d.y,0.0);
  vec3 sky = mix(horizon,zenith,1.0-exp(-y*5.7));
  sky += lightTint*(0.14*pow(facing,8.0)+0.46*pow(facing,55.0))*(1.0-storm*.85);
  return sky;
}
`;

const skyShader = shared + `
varying vec3 ray;
float stars(vec2 p) {
  vec2 cell = floor(p);
  float s = fract(sin(dot(cell,vec2(12.721,73.397)))*4773.495);
  return step(.983,s)*(1.0-smoothstep(.03,.25,length(fract(p)-.5)));
}
void main() {
  vec3 d = normalize(ray);
  float sun = max(0.0,dot(d,lightDir));
  vec3 col = skyColor(d);
  col += lightTint*(3.4*smoothstep(.9998,.99992,sun) + .78*pow(sun,600.0));
  col += vec3(.75,.87,1.)*stars(d.xz/(1.05+d.y)*310.)*(1.-dayLight)*smoothstep(.03,.3,d.y);

  // A lower, wind-driven bank and a higher broken layer with a sunlit rim.
  vec2 uv = d.xz/(.08+max(.0,d.y))*.093;
  uv.x += clockTime*(.002+.005*storm);
  vec2 curl = texture2D(field,uv*.78).rg - .5;
  uv += curl*.024;
  float high = texture2D(field,uv*.5+vec2(0.,clockTime*.001)).b;
  float n = texture2D(field,uv).b*.73 + texture2D(field,uv*3.8+clockTime*.003).b*.27;
  float cover = n+storm*.39;
  float alpha = smoothstep(.61,.82,cover)*(.24+.76*storm);
  float lit = texture2D(field,uv+lightDir.xz*.033).b;
  float edge = clamp(.4+(n-lit)*1.25 + (.6-n)*1.9,0.,1.);
  vec3 shade = mix(vec3(.006,.016,.044),vec3(.31,.47,.63),dayLight);
  vec3 cloud = mix(shade,horizon*1.22+lightTint*.54,edge);
  cloud += lightTint*pow(sun,16.)*(1.-alpha)*.95;
  cloud *= 1.-storm*.78;
  cloud += vec3(.72,.83,1.)*flash;
  col = mix(col,horizon+lightTint*.08,smoothstep(.58,.9,high)*.27);
  col = mix(col,cloud,alpha);
  col = mix(horizon,col,smoothstep(.003,.087,d.y));
  gl_FragColor = vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const wakeCount = 7;
const dropsPerShip = low => low ? 96 : 196;
const waveVector = i => 'vec4(' + waves.map(w => w[i]).join(',') + ')';
const waveField = `
uniform float clockTime, amplitude;
uniform vec4 keels[${wakeCount}];
uniform vec3 dimensions[${wakeCount}];
uniform vec2 profiles[${wakeCount}];
float waveAt(vec2 p,float t,out vec3 gradient) {
  vec4 kx = ${waveVector(0)}, kz = ${waveVector(1)}, weights = ${waveVector(3)};
  vec4 phase = p.x*kx + p.y*kz + t*${waveVector(2)};
  vec4 s = sin(phase);
  vec4 deriv = weights*amplitude*cos(phase)*(1.+.38*s);
  gradient = vec3(-dot(deriv,kx),1.,-dot(deriv,kz));
  return dot(s+.19*(s*s-.5),weights)*amplitude;
}
float halfBreadth(float z,vec2 profile,float beam){
  float taper=z<0.?.955*pow(min(1.,-z),profile.x):profile.y*z*z*z;
  float chine=1.4/(1.4+.29*beam);
  return .5*beam*(1.-min(1.,taper))*(1.-.72*chine*chine);
}
`;
const surfaceVertex = waveField + depthGLSL + surfGLSL(reefCount) + `
uniform float storm;
uniform int banked, wakeLength, reefLength, localReefs;
uniform vec4 reefs[${reefCount}];
uniform float bend[${wakeCount}];
varying vec3 world, slope;
varying vec4 coast;
varying vec2 sounding;
void main() {
  vec2 p = (modelMatrix*vec4(position,1.)).xz;
  float h = waveAt(p,clockTime,slope);
  float shore = 3000.;
  roller=vec4(0.);
  outflow=vec2(0.);
  sounding=vec2(95.,0.);
  int count=dot(position.xz,position.xz)<32400.?localReefs:reefLength;
  for(int i=0; i<${reefCount}; ++i) {
    if(i>=count)break;
    vec2 delta=p-reefs[i].xy;
    float radius=reefs[i].z;
    float reach=radius+215.;
    if(dot(delta,delta)>reach*reach)continue;
    float d=length(delta)-radius;
    if(i<banked && d<43.+.14*radius && d>-.55*radius){
      vec2 outward;
      d=beach(delta,radius,float(i),outward);
      if(d<43.)h=surf(p,d,clockTime,storm,h,outward,slope);
    }
    shore=min(shore,d);
    float depth=waterDepth(delta,radius,reefs[i].w);
    if(depth<sounding.x)sounding=vec2(depth,float(i));
  }
  world=vec3(p.x,h,p.y);
  float trail = 0., wash = 0., shade = 0.;
  for(int j=0; j<${wakeCount}; ++j) {
    if(j>=wakeLength)break;
    vec4 keel = keels[j];
    vec2 q = p-keel.xy;
    float len = dimensions[j].x, beam = dimensions[j].y;
    if(dot(q,q)>len*len*16.)continue;
    float z = dot(q,keel.zw);
    float crossWake=dot(q,vec2(keel.w,-keel.z));
    float x=abs(crossWake);
    float speed = min(1.,dimensions[j].z*.08);
    float aft = z+.5*len;
    float edge = halfBreadth(z*2./len,profiles[j],beam);
    float hull = max(x-edge,abs(z)-len*.49);
    shade = max(shade,1.-smoothstep(-1.,beam*.64,hull));
    float spray = 1.-smoothstep(.1,1.25+speed*1.25,abs(hull));
    float strike=.5+.5*sin(z*.91-clockTime*(4.2+speed*5.)+h*1.4);
    float pressure=(1.-smoothstep(.02,.41,aft/len))*speed;
    wash = max(wash,spray*(.15+.38*speed+.33*pressure+.17*strike));
    world.y+=spray*(.08*amplitude+.48*pressure+.19*speed)*(.55+strike);
    float tail=max(z-.44*len,0.);
    float span=abs(crossWake-bend[j]*tail*min(tail/len,1.));
    float arm=span-beam*.17-aft*(.174+.105*speed);
    float bow = 1.-smoothstep(.15,2.2+max(aft,0.)*.044,abs(arm));
    float bowLift=speed*bow*smoothstep(0.,5.,aft)*(1.-smoothstep(.12,1.2,aft/len));
    world.y+=bowLift*.32;
    slope.xz+=vec2(keel.w,-keel.z)*sign(dot(q,vec2(keel.w,-keel.z)))*
              (.15*bowLift*sign(arm)+spray*(.08+.16*strike)*(.4+pressure));
    float prop = 1.-smoothstep(0.,beam*.83+max(z,0.)*.09,span);
    trail = max(trail,(bow*.94+prop*smoothstep(.27,.55,z/len))*speed
         *smoothstep(0.,4.,aft)*(1.-smoothstep(.35,3.8,aft/len)));
  }
  coast = vec4(shore,trail,wash,shade);
  gl_Position = projectionMatrix*viewMatrix*vec4(world,1.);
}`;

const surfaceShader = shared + depthGLSL + `
uniform vec3 deep, shelf, foamColor;
uniform vec4 reefs[${reefCount}];
uniform sampler2D seabed, coralBed;
uniform vec3 breach[3];
uniform float reefReady, waterDetail;
uniform float amplitude;
uniform vec4 keels[${wakeCount}];
uniform vec3 dimensions[${wakeCount}];
uniform float intact[2];
${dryHoldsGLSL}
uniform vec2 profiles[${wakeCount}];
varying vec3 world, slope;
varying vec4 coast;
varying vec2 sounding;
varying vec4 roller;
varying vec2 outflow;
void main() {
  vec3 viewRay = cameraPosition-world;
  float range = length(viewRay);
  float contact=hullFoam(world,clockTime);
  vec3 v = normalize(viewRay);
  vec2 p = world.xz, t = vec2(clockTime*.015,clockTime*.032);
  mat2 spin = mat2(.8,.6,-.6,.8);
  vec4 a = texture2D(field,p*.023+t*.28);
  vec4 b = texture2D(field,spin*p*.057-t*.74);
  vec4 c = texture2D(field,p*.146+t+(b.rg-.5)*.021);
  float fade = 1.-smoothstep(28.,210.,range);
  vec2 micro = (a.rg-.5)*.22+((b.rg-.5)*spin)*.16+(c.rg-.5)*.14*fade;
  float agitation=max(coast.z,contact);
  // Wind-swept facets are anchored in world coordinates. They perturb
  // shading only, keeping the swell identical to the hull and shot model.
  vec2 grid=mat2(.14,.04,-.047,.22)*(p+vec2(1.1,-.6)*clockTime);
  vec2 cell=floor(grid);
  float corner=step(1.,dot(fract(grid),vec2(1.)));
  vec3 facet=texture2D(field,(cell+vec2(.5+corner*4.,.5))*vec2(.0367,.0521)).rgb-.5;
  float faceted=1.-smoothstep(120.,360.,range);
  vec2 ripple=mix(micro,facet.rg*.24,faceted*.34);
  vec2 chop = vec2(0.);
  if(range<110.&&waterDetail>0.){
    vec2 sheet=mat2(.085,.041,-.071,.32)*p;
    vec4 wind=texture2D(field,sheet+t*1.65+.047*b.rg);
    chop=(wind.rg-.5)*vec2(.076,.134)*(1.-smoothstep(40.,110.,range));
    ripple+=chop;
  }
  vec3 n = normalize(slope + vec3(ripple.x,0.,ripple.y)*(.88+storm*.83+agitation));
  vec3 r = reflect(-v,n);
  float sun = max(dot(r,lightDir),0.);
  float glide = pow(clamp(1.-dot(v,n),0.,1.),4.5);
  // Most of the grid interpolates soundings. Resolve the nearest reef again
  // in the shallows so camera motion cannot move the visible shoal.
  float depth=sounding.x;
  if(depth<28. && range>28. && range<280. && waterDetail>0.){
    vec4 reef=reefs[int(clamp(floor(sounding.y+.5),0.,${reefCount-1}.))];
    float exact=waterDepth(p-reef.xy,reef.z,reef.w);
    depth=mix(depth,exact,smoothstep(28.,48.,range)*(1.-smoothstep(18.,28.,depth))*(1.-smoothstep(190.,280.,range)));
  }
  float peak = world.y/amplitude;
  float shelfLight=exp(-.098*depth);
  // Cloud shadows and moving light streaks cut across the long swell.
  vec4 shadow=texture2D(field,p*.0027+t*.029);
  float shaft=smoothstep(.31,.72,shadow.b+.25*(a.b-.5));
  vec3 body=mix(deep,shelf*vec3(.22,.97,.85),shelfLight);
  body+=shelf*vec3(.012,.054,.22)*exp(-.022*depth);
  body*=.64+.23*a.b+.26*b.b+.42*peak+facet.b*.38*faceted+.34*shaft;
  body+=shelf*vec3(.018,.105,.17)*smoothstep(.04,.33,a.b-.35+facet.g*.43)*faceted;
  // Refract the eye ray onto the floor. Red light dies out first, leaving
  // pale sand, clear turquoise, jade, then the blue of the deeper water.
  float clearWater=waterDetail>0.?241.:116.;
  if(depth<30. && range<clearWater){
    vec3 down=refract(-v,n,.749);
    float path=max(.15,depth+world.y*.68)/max(.51,-down.y);
    vec2 bottom=p+down.xz*path;
    vec4 channel=texture2D(field,bottom*.011);
    vec4 mottling=texture2D(field,spin*bottom*.066);
    vec2 bend=.082*(channel.rg-.5)+.036*(mottling.rg-.5);
    vec4 bed=texture2D(seabed,spin*bottom*.114+bend*.35);
    vec4 heads=texture2D(seabed,bottom*.047+bend);
    float coral=smoothstep(.55,.69,channel.b*.68+mottling.b*.32+.11*(heads.g-.4));
    float shoal=1.-smoothstep(1.65,3.2,depth);
    coral=max(coral,shoal*smoothstep(.38,.68,mottling.b+.12*heads.g));
    float relief=(.13+.7*heads.g+.27*bed.g)*(.64+.54*mottling.b);
    vec3 rock=mix(vec3(.038,.12,.078),vec3(.46,.27,.12),heads.g)*relief;
    vec3 sand=vec3(1.,.86,.56)*(.58+.38*bed.b+.25*channel.b);
    vec3 floorColor=mix(sand,rock,coral);
    if(reefReady>.5 && depth<15. && range<173.){
      vec2 uv=bottom*.052+(channel.rg-.5)*.054+.021*bed.rb;
      vec3 painted=texture2D(coralBed,uv).rgb;
      float shelves=smoothstep(.22,.62,.57*channel.b+.43*mottling.b+.19*heads.g);
      float cover=clamp(.2*shoal+.27*coral+shelves,0.,1.);
      float visible=1.-smoothstep(7.,15.,depth);
      floorColor=mix(floorColor,painted*vec3(1.36,1.2,1.09),visible*cover*(1.-smoothstep(112.,173.,range)));
    }
    floorColor=mix(floorColor,sand,.89*roller.w*(1.-smoothstep(.0,5.,coast.x)));
    vec2 focus=bottom*.082+.038*(a.rg+b.rg-1.);
    float caustic=texture2D(seabed,focus+t*.61).r;
    float lens=texture2D(seabed,spin*focus*1.37-t*.48).r;
    float sunlit=.69+.38*max(lightDir.y,0.);
    float sunlight=dayLight*(1.-storm*.78);
    floorColor*=.06*vec3(.32,.66,1.)+lightTint*sunlight*sunlit*
                (.73+.48*caustic+.33*lens+1.58*caustic*lens)*(.73+.38*shaft);
    vec3 transmittance=exp(-vec3(.34,.12,.175)*path*(1.+.68*storm));
    body=mix(body,floorColor,transmittance*(1.-smoothstep(19.,30.,depth))*(1.-smoothstep(clearWater*.72,clearWater,range)));
    // Distant darting schools just below the ripples. Floored cells
    // stagger the fins so adjacent fish never pulse in lockstep.
    if(waterDetail>1. && range<78. && depth>1.25){
      vec2 school=(p+down.xz*1.2)*spin-vec2(.98*clockTime,.6*sin(.72*clockTime));
      float shoalMask=smoothstep(.65,.81,texture2D(field,school*.034).b);
      vec2 fish=school*vec2(.51,.71);
      vec2 lane=floor(fish);
      vec2 q=fract(fish)-.5;
      vec4 traits=texture2D(field,lane*.173);
      q+=(traits.rg-.5)*.53;
      q.y+=q.x*(.82*traits.b-.41);
      q*=1.+.76*traits.g;
      shoalMask*=smoothstep(.27,.46,traits.a+.35*traits.b);
      q.y+=.18*q.x*sin(13.*clockTime+lane.x*16.4+lane.y*5.);
      float bodyMask=1.-smoothstep(.19,.27,length(q*vec2(1.,3.8)));
      float tail=(1.-smoothstep(.05,.08,abs(q.x+.246)))*step(abs(q.y),max(0.,-.14-.97*q.x)*.61);
      body=mix(body,deep*vec3(.7,1.04,.93)+.07*step(.06,q.x)*traits.b,shoalMask*max(tail,bodyMask)*.59*(1.-smoothstep(41.,78.,range)));
    }
  }
  body += shelf*(.06+.09*max(dot(n,lightDir),0.))*smoothstep(-.25,.78,peak)*(.44+.56*shelfLight);
  body *= 1.-coast.w*.7;
  vec3 reflection = skyColor(vec3(r.x,abs(r.y),r.z));
  // Short-range reflection of hull and canvas, distorted by the same ripples
  // as the sky. A pair of oriented proxies avoids a second scene render.
  if (range<150. && r.y>.0 && intact[0]+intact[1]>0.) {
    for(int i=0; i<2; ++i) {
      if(intact[i]==0.)continue;
      vec2 keel = keels[i].zw;
      vec2 across = vec2(keel.y,-keel.x);
      vec2 q = world.xz-keels[i].xy;
      vec2 local = vec2(dot(q,across),dot(q,keel));
      vec2 aim = vec2(dot(r.xz,across),dot(r.xz,keel));
      vec2 halfSize = dimensions[i].yx*vec2(.45,.43);
      vec2 inv = sign(aim)/max(abs(aim),vec2(.0001));
      vec2 nearSide = -local*inv-halfSize*abs(inv);
      vec2 farSide = -local*inv+halfSize*abs(inv);
      float enter = max(nearSide.x,nearSide.y);
      float span = min(farSide.x,farSide.y)-enter;
      if(enter>0. && span>0.){
        float h = enter*r.y/dimensions[i].x;
        float strength = (1.-smoothstep(.19,.7,h))*(1.-smoothstep(80.,150.,range))*smoothstep(.0,halfSize.x*1.3,span)*intact[i]*2.;
        vec3 canvas = mix(deep*.15,foamColor*.54,smoothstep(.17,.3,h));
        reflection = mix(reflection,canvas,strength*.85);
        body *= 1.-strength*.37;
      }
    }
  }
  vec3 col = mix(body,reflection,(.012+.45*glide)*(1.-coast.w*.65));
  float glitter = .115*pow(sun,28.)+.85*pow(sun,172.)+3.8*pow(sun,780.);
  float sliver=smoothstep(.29,.64,peak+dot(chop,vec2(2.,6.))+.24*(a.b-.5));
  float rim=smoothstep(.47,.77,b.a)*smoothstep(.48,.81,c.b+.33*facet.g);
  glitter+=sliver*rim*dayLight*(.11+.8*pow(sun,8.))*(1.-smoothstep(87.,205.,range));
  col+=vec3(.01,.046,.064)*sliver*(.3+.75*dayLight)*(1.-coast.w);
  col += lightTint*glitter*(1.-storm*.84)*(1.-coast.w);

  // The foamy edge moves with the wave face. The white crest tears
  // into patches, followed by a widening, translucent fan of backwash.
  float coastWeight=roller.w;
  float bar=(1.-smoothstep(1.45,3.3,depth))*smoothstep(.13,.61,peak);
  float surf=bar*.63;
  float curl=0., runup=0., fan=0.;
  if(coastWeight>.001){
    vec2 train=roller.xy/max(.38,length(roller.xy));
    float waterline=coast.x*.155+world.y;
    float ragged=.24*(a.b-.5)+.36*(b.b-.5)+.22*(c.b-.5);
    float phase=train.x+.21*train.y+ragged;
    float edge=1.-smoothstep(.015,.3,waterline+ragged*.7);
    float crest=smoothstep(.58,.95,phase)*smoothstep(-1.,4.,coast.x);
    float apron=smoothstep(.18,.96,train.x-.36*train.y+ragged);
    float breaks=(1.-smoothstep(10.,27.,coast.x))*(.18+.9*smoothstep(.47,.95,roller.z+.23*(a.b-.5)));
    curl=crest*breaks*coastWeight;
    fan=apron*breaks*coastWeight;
    runup=edge*coastWeight;
    float veil=(1.-smoothstep(.07,1.05,waterline))*(.42+.24*train.x+.66*ragged);
    float face=smoothstep(.05,.79,train.x+.58*train.y)*(1.-crest);
    vec3 green=shelf*vec3(.44,1.18,1.01)+foamColor*.091;
    col=mix(col,green,coastWeight*(.17+.4*face)*breaks);
    col+=foamColor*coastWeight*.093*face;
    col*=1.-.15*breaks*coastWeight*smoothstep(.38,.95,-train.y);
    surf=mix(surf,max(edge*.88,veil),coastWeight);
    surf=max(surf,max(.82*curl,.48*fan));
  }
  // White water peels off the moving windward face. A little light
  // scatters through the tips before they topple into threads of foam.
  float pitch=dot(slope.xz,vec2(.41,.91))/amplitude;
  float lip=peak+.13*storm+.6*pitch+.24*(a.b-.5)+.17*(b.b-.5)+.09*facet.b;
  float breaking=smoothstep(.39,.8,lip);
  // A narrow windward lip leaves ragged streaks in its lee. Derive the
  // wind shear from existing samples rather than another ocean texture.
  float shoulder=smoothstep(-.081,.081,pitch+.049*(a.g-.5));
  float whitecap=breaking*(.47+.29*storm+.23*b.a+.16*c.b)*(.48+.57*shoulder);
  float fray=smoothstep(.4,.64,lip)*(1.-smoothstep(.62,.8,lip));
  whitecap+=fray*smoothstep(.51,.83,a.b+.31*(c.a-.5))*.36;
  col+=shelf*vec3(.084,.146,.17)*(1.-coastWeight)*smoothstep(.21,.63,peak+.87*pitch);
  if(range<165. && waterDetail>0.)for(int i=0;i<3;i++){
    if(breach[i].z<0.)continue;
    float u=breach[i].z, d=distance(p,breach[i].xy);
    float ring=abs(d-3.3*u+.21*(a.b-.5));
    whitecap=max(whitecap,(1.-smoothstep(.02,.44,ring))*(1.-smoothstep(.14,.6,u)));
  }
  whitecap*=1.-.84*coastWeight;
  float froth=max(whitecap,max(surf,max(contact,min(1.15,coast.y*.91+coast.z*.93))));
  float lace=a.a*.33+b.a*.39+c.a*.28;
  if(froth>.09) {
    vec2 drift=vec2(.031,-.023)*clockTime-.158*outflow*coastWeight;
    vec2 gust=vec2(dot(p,vec2(.91,-.41)),dot(p,vec2(.41,.91)))*vec2(.082,.203);
    vec2 warp=.077*a.rg+.033*b.rg;
    vec2 seaFoam=gust-vec2(.012,.174)*clockTime+warp;
    vec2 wash=p*.135+drift+warp;
    // Blend samples in the short transition, never entire world coordinates.
    vec4 fizz=texture2D(seabed,coastWeight>.995?wash:seaFoam);
    if(coastWeight>.005 && coastWeight<=.995)
      fizz=mix(fizz,texture2D(seabed,wash),coastWeight);
    float cells=fizz.a;
    float drag=smoothstep(.13,.54,coast.y+.48*contact+.5*coast.z);
    col=mix(col,foamColor*.67,drag*(.16+.33*fizz.r)*(.48+.72*b.b));
    float film=froth*(.52+.33*c.a+.46*cells)+lace*.53;
    film+=.17*(cells-.5)*(1.-coastWeight)*smoothstep(.18,.69,whitecap);
    float foam=smoothstep(.52,1.16,film)*smoothstep(.09,.41,froth);
    float fizzEdge=smoothstep(.26,.85,cells+.56*(b.b-.5));
    float streak=max(runup*.55,curl*.69)+fan*(.11+.31*fizzEdge);
    foam=max(foam,smoothstep(.2,.95,streak+.28*fizzEdge*coastWeight));
    col=mix(col,foamColor*(.73+.29*b.b+.105*cells),foam*.94);
  }
  float f = 1.-exp(-mist*mist*range*range);
  col = mix(col,horizon,f);
  gl_FragColor = vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Reconstruct each droplet's launch point a fraction of a second ago, then
// throw it outward along a ballistic arc. The moving bow outruns the spray.
// One draw for the nearest ships, with no particle simulation on the CPU.
function makeSpray(uniforms,low){
  const count=dropsPerShip(low);
  const quad=new T.PlaneGeometry(1,1), geometry=new T.InstancedBufferGeometry();
  geometry.setIndex(quad.index);
  geometry.setAttribute('position',quad.attributes.position);
  const seeds=new Float32Array(wakeCount*count*4);
  let n=3277;
  const rng=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<count*wakeCount;i++)seeds.set([Math.floor(i/count),rng(),rng(),rng()],i*4);
  geometry.setAttribute('drop',new T.InstancedBufferAttribute(seeds,4));
  const mat=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:waveField+sprayGLSL+`
      attribute vec4 drop;
      varying vec2 coord;
      varying float alpha, haze;
      void main() {
        int i=int(drop.x);
        vec4 keel=keels[i];
        vec3 ship=dimensions[i];
        float speed=ship.z, force=min(1.,speed*.072);
        float life=.52+.42*drop.w;
        float age=fract(clockTime/life+drop.z);
        float t=age*life;
        float side=drop.y>.5?1.:-1.;
        float along=abs(2.*drop.y-1.);
        float z=ship.x*(-.487+.73*along*along*along);
        float x=halfBreadth(2.*z/ship.x,profiles[i],ship.y);
        vec2 outward=vec2(keel.w,-keel.z)*side;
        vec2 launch=keel.xy+(z+t*speed)*keel.zw+outward*(x+.12);
        vec3 slope;
        float h=waveAt(launch,clockTime-t,slope);
        h=sprayWave(launch,clockTime-t,h,slope);
        float slap=smoothstep(-.35,.59,h/amplitude+dot(slope.xz,outward));
        float bow=1.-smoothstep(-.48,-.13,z/ship.x);
        float drive=(.38+.62*bow)*(.63*force+.35*slap*amplitude);
        float rise=drive*(4.21+2.86*drop.w);
        float speedOut=drive*(3.71+2.84*drop.z);
        vec2 p=launch+t*(outward*speedOut-keel.zw*speed*.23);
        vec3 pos=vec3(p.x,h+drive*.41+t*(rise-4.905*t),p.y);
        vec4 mv=viewMatrix*vec4(pos,1.);
        vec3 motion=vec3(outward.x*speedOut,rise-9.81*t,outward.y*speedOut);
        vec2 axis=normalize((mat3(viewMatrix)*motion).xy+vec2(.0001));
        haze=step(.74,drop.z);
        coord=position.xy*2.;
        vec2 size=mix(vec2(.12,.34),vec2(1.03,1.27)*(1.+age),haze)*(.62+.86*drive);
        mv.xy+=mat2(axis.y,-axis.x,axis.x,axis.y)*(position.xy*size);
        float fade=smoothstep(0.,.075,age)*(1.-smoothstep(.36,1.,age));
        alpha=fade*smoothstep(.12,.55,drive)*(.56+.46*slap)*(1.-smoothstep(94.,181.,-mv.z));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform vec3 foamColor;
      uniform sampler2D field;
      varying vec2 coord;
      varying float alpha, haze;
      void main(){
        float falloff=1.-dot(coord,coord);
        float mask=falloff;
        if(haze>.5)mask=max(0.,falloff)*(.25+.56*texture2D(field,coord*.16).a);
        if(mask*alpha<.01)discard;
        gl_FragColor=vec4(foamColor*1.13,mask*alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const spray=new T.Mesh(geometry,mat);
  spray.name='Bow spray';
  spray.frustumCulled=false;
  spray.renderOrder=5;
  return spray;
}

function makeRain(uniforms) {
  const geometry = new T.BufferGeometry(), arr = [];
  for(let i=0;i<1700;i++){
    const x = Math.random(), z = Math.random(), y = .01+.98*Math.random();
    arr.push(x,y,z,x,-y,z);
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(arr,3));
  const mat = new T.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false,
    vertexShader:`
      uniform float clockTime;
      varying float opacity;
      void main(){
        vec3 p = vec3(position.x,abs(position.y),position.z);
        p = (fract(p+clockTime*vec3(.185,-1.25,.022))-.5)*vec3(42.,28.,42.);
        opacity = (1.-smoothstep(11.,20.,length(p)))*smoothstep(-1.,.1,p.y+cameraPosition.y);
        if(position.y<0.) p += vec3(.12,-.55,.03);
        gl_Position = projectionMatrix*viewMatrix*vec4(p+cameraPosition,1.);
      }`,
    fragmentShader:`
      varying float opacity;
      uniform float storm;
      void main(){
        gl_FragColor=vec4(.58,.79,.95,.37*opacity*smoothstep(.54,1.,storm));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const lines = new T.LineSegments(geometry, mat);
  lines.frustumCulled = false;
  return lines;
}

export function createSea(scene,renderer,islands) {
  const low = renderer.capabilities?.isWebGL2===false || globalThis.matchMedia?.('(pointer: coarse)').matches;
  const colors = {};
  const color = n => colors[n] ??= new T.Color(n);
  const fog = scene.fog = new T.FogExp2(0xa8e5ff,.00172);
  const sun = new T.DirectionalLight(0xfff0ce,2);
  const ambient = new T.HemisphereLight(0xcceeff,0xe8ac8e,1.3);
  const fill = new T.DirectionalLight(0xa7deff,.42);
  fill.position.set(-.6,.32,.85);
  sun.castShadow = true;
  sun.shadow.mapSize.set(low ? 1024 : 2048,low ? 1024 : 2048);
  Object.assign(sun.shadow.camera,{near:1,far:380,left:-74,right:74,top:74,bottom:-74});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = .037;
  sun.shadow.bias = -.00024;
  scene.add(sun,sun.target,ambient,fill);
  const value = x => ({value:x});
  const reef=typeof document!=='undefined'&&document.createElementNS?
    new T.TextureLoader().load('reef.webp',()=>{uniforms.reefReady.value=1}):new T.Texture()
  reef.wrapS=reef.wrapT=T.RepeatWrapping
  reef.colorSpace=T.SRGBColorSpace
  const holds=dryHolds(),surf=surfField(islands,reefCount);
  const uniforms = {
    ...holds.uniforms,intact:value([0,0]),
    tidelines:value(surf.bank),banked:value(0),localReefs:value(0),reefLength:value(0),wakeLength:value(0),
    waterDetail:value(low?1:2),coralBed:value(reef),reefReady:value(0),
    breach:value(Array.from({length:3},()=>new T.Vector3(1e5,1e5,-1))),
    field:value(weatherMap()), seabed:value(seabedMap()), clockTime:value(0), amplitude:value(1), dayLight:value(1),
    storm:value(0), flash:value(0), mist:value(fog.density),
    lightDir:value(new T.Vector3()), lightTint:value(new T.Color()), horizon:value(fog.color),
    zenith:value(new T.Color()), deep:value(new T.Color()), shelf:value(new T.Color()),
    foamColor:value(new T.Color()),
    reefs:value(Array.from({length:reefCount},()=>new T.Vector4(1e5,1e5,0,-1))),
    keels:value(Array.from({length:wakeCount},()=>new T.Vector4(1e5,1e5,0,1))),
    dimensions:value(Array.from({length:wakeCount},()=>new T.Vector3(1,1,0))),
    bend:value(new Float32Array(wakeCount)),
    profiles:value(Array.from({length:wakeCount},()=>new T.Vector2(3.7,.22)))
  };
  const water = new T.Mesh(waterGrid(low?1:2),new T.ShaderMaterial({
    uniforms,vertexShader:surfaceVertex,fragmentShader:surfaceShader,side:T.DoubleSide
  }));
  water.name='Open water'
  water.frustumCulled = false;
  water.renderOrder = 4;
  const breakers=shoreSpray(scene,uniforms);
  const clouds=cloudBanks(scene);
  const animals=wildlife(scene,uniforms,surf.sample);
  const sky = new T.Mesh(new T.SphereGeometry(1,32,20),new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray = position.xyz;
        gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*ray,1.)).xyww;
      }`,
    fragmentShader:skyShader
  }));
  sky.frustumCulled = false;
  sky.renderOrder = 5;
  const rain = makeRain(uniforms), spray=makeSpray(uniforms,low);
  scene.add(sky,water,rain,spray);

  const wakes=new WeakMap();
  const nearest = Array(wakeCount).fill(null);
  const distances = new Float64Array(wakeCount);
  let coasts = [], firstPort, nextSort = -Infinity, lastX = 1e5, lastZ = 1e5;
  function update(camera,time,weather,day,ships,focus,flagship,allowFlash=true) {
    // At the helm of a citadel the distant chase camera can be hundreds
    // of metres astern. Resolve wakes and reefs around the hull.
    const {x,z} = focus||camera.position;
    water.position.set(x,0,z);
    rain.visible = weather>.54;
    const u = uniforms, tau = Math.PI*2, smooth = T.MathUtils.smoothstep;
    const phase = (day-.25)*tau, altitude = Math.sin(phase);
    const light = smooth(altitude,-.18,.28), gold = 1.-smooth(Math.abs(altitude),.08,.86);
    const dusk = gold*smooth(altitude,-.24,.03);
    clouds(camera,time,light,dusk,weather);
    const bolt = time%21;
    const flash = (allowFlash?1:0)*smooth(weather,.76,1.)*(Math.max(0,1.-Math.abs(bolt-10.)*9.)+
      Math.max(0,1.-Math.abs(bolt-10.31)*13.)*.64);
    const dir = u.lightDir.value.set(Math.cos(phase)*.98,altitude*.82,.43).normalize();
    if(altitude<0)dir.negate();
    u.storm.value = weather;
    u.flash.value = flash;
    u.amplitude.value = swell(weather);
    u.clockTime.value = time;
    u.dayLight.value = light;
    // Cap optical depth to the player's own deck, using the same falloff
    // on the sea and the hull. First-person storm visibility is unchanged.
    const haze = .00118 + weather*weather*.00415;
    const range = focus?Math.hypot(camera.position.x-x,camera.position.z-z,camera.position.y-focus.deck):0;
    u.mist.value = fog.density = Math.min(haze,(.42+.38*weather)/Math.max(1,range));
    fog.color.copy(color(0x1e3654)).lerp(color(0x97c3ee),light)
      .lerp(color(0xffb281),dusk*.92).lerp(color(0x687c91),weather*.84);
    fog.color.addScalar(flash*.6);
    beachLight(time,weather,fog.color);
    u.zenith.value.copy(color(0x040f2c)).lerp(color(0x1267c0),light)
      .lerp(color(0x4e527e),dusk*.75).multiplyScalar(1.-weather*.74);
    if (time>=nextSort || time<nextSort-2 || Math.abs(x-lastX)+Math.abs(z-lastZ)>70 ||
        firstPort!==islands[0] || coasts.length!==islands.length) {
      firstPort=islands[0]
      const d2 = p => (p.x-x)**2+(p.z-z)**2;
      coasts = [...islands].sort((a,b)=>d2(a)-d2(b));
      u.banked.value=surf.update(coasts,x,z)
      u.reefLength.value=Math.min(reefCount,coasts.length)
      // Most vertices lie inside 180 m of the grid origin. Include
      // each shelf's full depth reach and 70 m between list refreshes.
      u.localReefs.value=0
      u.reefs.value.forEach((v,i)=>{
        const port = coasts[i];
        if(port){
          v.set(port.x,port.z,port.r,port.id??-1);
          if(d2(port)<=(port.r+215+180+70)**2)u.localReefs.value=i+1
        }
        else v.set(1e5,1e5,0,-1);
      });
      nextSort = time+1;
      lastX = x; lastZ = z;
    }
    const waters=[0x0ddbc4,0x309aa0,0x49b39a,0x53c7d7,0x2dbdac,0x468e98,0x25d2c4,0x537f97];
    const coast=coasts[0];
    const reach=coast?1.-smooth(Math.hypot(x-coast.x,z-coast.z)-coast.r,55,320):0;
    u.deep.value.copy(color(0x020a1c)).lerp(color(0x003866),light)
      .lerp(color(0x092b4c),dusk*.6).multiplyScalar(1.-weather*.65);
    u.shelf.value.copy(color(0x08304d)).lerp(color(0x0ddbc4),light)
      .lerp(color(waters[coast?.region]||waters[0]),reach*light)
      .multiplyScalar(1.-weather*.63);
    u.foamColor.value.copy(color(0x477597)).lerp(color(0xe2fcfb),light)
      .lerp(color(0xffcfa0),dusk*.47).multiplyScalar(1.-weather*.41);
    u.lightTint.value.copy(color(0x7ca8d2)).lerp(color(0xffdfa9),light)
      .lerp(color(0xff904d),dusk*.92).multiplyScalar(1.-weather*.53);
    sun.color.copy(u.lightTint.value);
    sun.intensity = (.8+light*2.76)*(1.-weather*.67)+flash*3;
    sun.target.position.set(ships[0]?.x??x,6,ships[0]?.z??z);
    sun.position.copy(sun.target.position).addScaledVector(dir,185);
    ambient.color.copy(color(0x8aaadd)).lerp(color(0xc1dbff),light);
    ambient.groundColor.copy(color(0x435677)).lerp(color(0xd09a78),light);
    ambient.intensity = .57 + light*.76 + flash*2;
    fill.intensity = .15 + light*.46;
    holds.update(ships,flagship||focus||camera.position);
    // Bounded trailing wakes remain constant in GPU cost for very large fleets.
    distances.fill(Infinity); nearest.fill(null);
    for(const ship of ships) {
      const d2 = (ship.x-x)**2+(ship.z-z)**2;
      if(d2>360000 || d2>=distances[wakeCount-1])continue;
      let n = wakeCount-1;
      while(n>0 && d2<distances[n-1]) {
        distances[n] = distances[n-1]; nearest[n] = nearest[n-1]; n--;
      }
      distances[n] = d2; nearest[n] = ship;
    }
    // Wave table and the breaking train each peak below 3.15 m. Allow
    // for all seven wakes lifting a single vertex at once.
    let sprays=0,peak=3.15;
    for(let i=0;i<wakeCount;i++){
      const s = nearest[i];
      if(i<2)u.intact.value[i]=s?.49*Math.max(0,1-(s.sinking||0)*.5):0;
      if(!s){
        u.keels.value[i].set(1e5,1e5,0,1);
        u.dimensions.value[i].set(1,1,0);
        continue;
      }
      u.keels.value[i].set(s.x,s.z,Math.sin(s.a),Math.cos(s.a));
      if(distances[i]<240*240)sprays=i+1;
      u.dimensions.value[i].set(s.length,s.beam,Math.abs(s.speed||0)*Math.max(0,1.-(s.sinking||0)*.5));
      peak+=.13*u.amplitude.value+1.36*Math.min(1,u.dimensions.value[i].z*.08)
      u.profiles.value[i].set(...hullProfile(s));
      const track=wakes.get(s)||{bearing:s.a,at:time}
      const elapsed=Math.max(0,time-track.at)
      const turn=Math.atan2(Math.sin(s.a-track.bearing),Math.cos(s.a-track.bearing))
      track.bearing+=turn*(1-Math.exp(-elapsed*.58));track.at=time
      wakes.set(s,track)
      u.bend.value[i]=T.MathUtils.clamp(-turn,-.53,.53)
    }
    u.wakeLength.value=nearest[wakeCount-1]?wakeCount:nearest.indexOf(null)
    frameWater(water,camera,peak)
    animals(time,light,weather,coasts,flagship||ships[0],quality)
    spray.geometry.instanceCount=sprays*dropsPerShip(low);
    spray.visible=sprays>0;
    breakers(camera,quality,renderer.domElement?.height);
  }
  let quality=low?1:2;
  function detail(next){
    if(next===quality)return;
    water.geometry.dispose();
    water.geometry=waterGrid(next);
    quality=next;uniforms.waterDetail.value=next;
    spray.material.visible=quality>0;
    rain.material.visible=quality>0;
    sun.shadow.radius=quality===3?2:1;
  }
  const {tidelines,banked,reefs,storm}=uniforms
  return {update,height:surf.sample,detail,coast:{tidelines,banked,reefs,storm}};
}
