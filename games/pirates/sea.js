import * as T from '../stonefall/three.module.js';
import {hullProfile} from './ship.js';

// Metres and seconds. Buoyancy and the ocean vertex shader share the same swell.
const waves = [
  [.064, .14, -.94, .48],
  [.204, -.055, 1.47, .275],
  [.063, .443, -2.01, .145],
  [-.53, .157, -2.38, .081],
];
const swell = weather => .68 + weather * 2.05;
function height(x, z, time, weather) {
  let y = 0;
  for (let i = 0; i < waves.length; i++) {
    const w = waves[i];
    const s = Math.sin(x*w[0] + z*w[1] + time*w[2]);
    y += w[3]*(s + .19*(s*s - .5));
  }
  return y*swell(weather);
}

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

// One continuous mesh, with triangles concentrated around the observer.
function domeGrid(low) {
  const spokes = low ? 144 : 224, rings = low ? 88 : 136;
  const vertices = [0,0,0], triangles = [];
  for (let i = 1; i <= rings; i++) {
    const r = 13*(Math.exp(5.25*i/rings)-1);
    for (let j = 0; j < spokes; j++) {
      const a = j/spokes*Math.PI*2;
      vertices.push(r*Math.cos(a),0,r*Math.sin(a));
      const u = 1+(i-1)*spokes+j, v = 1+(i-1)*spokes+(j+1)%spokes;
      if (i === 1) triangles.push(0,v,u);
      else triangles.push(u-spokes,v,u,u-spokes,v-spokes,v);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(triangles);
  return geometry;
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
  float alpha = smoothstep(.55,.75,cover);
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

const wakeCount = 7, reefCount = 10;
const waveVector = i => 'vec4(' + waves.map(w => w[i]).join(',') + ')';
const surfaceVertex = `
uniform float clockTime, amplitude;
uniform vec3 reefs[${reefCount}];
uniform vec4 keels[${wakeCount}];
uniform vec3 dimensions[${wakeCount}];
varying vec3 world, slope;
varying vec4 coast;
void main() {
  vec2 p = (modelMatrix*vec4(position,1.)).xz;
  vec4 kx = ${waveVector(0)}, kz = ${waveVector(1)}, weights = ${waveVector(3)};
  vec4 phase = p.x*kx + p.y*kz + clockTime*${waveVector(2)};
  vec4 s = sin(phase);
  vec4 deriv = weights*amplitude*cos(phase)*(1.+.38*s);
  float h = dot(s+.19*(s*s-.5),weights)*amplitude;
  world = vec3(p.x,h,p.y);
  slope = vec3(-dot(deriv,kx),1.,-dot(deriv,kz));
  float shore = 3000.;
  for(int i=0; i<${reefCount}; ++i) {
    shore = min(shore,distance(p,reefs[i].xy)-reefs[i].z);
  }
  float trail = 0., wash = 0., shade = 0.;
  for(int j=0; j<${wakeCount}; ++j) {
    vec4 keel = keels[j];
    vec2 q = p-keel.xy;
    float z = dot(q,keel.zw);
    float x = abs(dot(q,vec2(keel.w,-keel.z)));
    float len = dimensions[j].x, beam = dimensions[j].y;
    float speed = dimensions[j].z;
    float aft = z+.48*len;
    float edge = beam*(.48-.23*pow(min(1.,abs(z*2./len)),3.));
    float hull = max(x-edge,abs(z)-len*.46);
    shade = max(shade,1.-smoothstep(-1.,beam*.64,hull));
    float spray = 1.-smoothstep(.1,1.2+speed*1.35,abs(hull));
    wash = max(wash,spray*(.12+.68*speed));
    float bow = 1.-smoothstep(.15,2.+max(aft,0.)*.032,abs(x-beam*.21-aft*.26));
    float prop = 1.-smoothstep(0.,beam*.83+max(z,0.)*.09,x);
    trail = max(trail,(bow*.85+prop*smoothstep(.27,.55,z/len))*speed
         *smoothstep(0.,4.,aft)*(1.-smoothstep(.35,3.8,aft/len)));
  }
  coast = vec4(shore,trail,wash,shade);
  gl_Position = projectionMatrix*viewMatrix*vec4(world,1.);
}`;

const surfaceShader = shared + `
uniform vec3 deep, shelf, foamColor;
uniform float amplitude;
uniform vec4 keels[${wakeCount}];
uniform vec3 dimensions[${wakeCount}];
uniform float intact[2];
uniform mat4 hullLocal[2];
uniform vec2 profiles[2];
varying vec3 world, slope;
varying vec4 coast;
void main() {
  vec3 viewRay = cameraPosition-world;
  float range = length(viewRay);
  // Keep the bilge dry. Flood levels inside are advanced by damage control.
  if (coast.w > .05) {
    for(int i=0; i<2; ++i) {
      vec3 local = (hullLocal[i]*vec4(world,1.)).xyz;
      float z = local.z*2./dimensions[i].x;
      float x = abs(local.x);
      float chine = max(0.,(1.4-local.y)/(1.4+dimensions[i].y*.29));
      float taper = z<0. ? .955*pow(-z,profiles[i].x) : profiles[i].y*z*z*z;
      if (abs(z)<.986 && x<dimensions[i].y*intact[i]*(1.-taper)*(1.-.72*chine*chine)) discard;
    }
  }
  vec3 v = normalize(viewRay);
  vec2 p = world.xz, t = vec2(clockTime*.015,clockTime*.032);
  mat2 spin = mat2(.8,.6,-.6,.8);
  vec4 a = texture2D(field,p*.023+t*.28);
  vec4 b = texture2D(field,spin*p*.057-t*.74);
  vec4 c = texture2D(field,p*.146+t);
  float fade = 1.-smoothstep(28.,210.,range);
  vec2 micro = (a.rg-.5)*.22+((b.rg-.5)*spin)*.16+(c.rg-.5)*.14*fade;
  vec3 n = normalize(slope + vec3(micro.x,0.,micro.y)*(.76+storm*.65));
  vec3 r = reflect(-v,n);
  float sun = max(dot(r,lightDir),0.);
  float glide = pow(1.-max(0.,dot(v,n)),4.);
  float shallow = 1.-smoothstep(0.,72.,coast.x+13.*(a.b-.5));
  float peak = world.y/amplitude;
  vec3 body = mix(deep,shelf,shallow);
  body *= .86+.33*a.b+.13*b.b+.52*peak;
  // Sunlit pools and sand ripples beneath shallow water. The reef itself
  // stays fixed as waves refract the thin caustic pattern above it.
  if(shallow>.006){
    vec2 bottom=p+.27*micro+.09*n.xz;
    float shoal=texture2D(field,bottom*.012).b;
    float reef=smoothstep(.58,.83,shoal+.095*b.b);
    float caustic=pow(max(0.,1.-abs(a.b+b.b-1.)*6.),4.);
    float ripples=sin(6.*bottom.x+bottom.y+shoal*12.);
    float visible=shallow*(1.-glide)*dayLight*(1.-storm*.88);
    body=mix(body,body*vec3(.18,.47,.5),reef*visible);
    body+=vec3(.33,.47,.24)*visible*(.15+.035*ripples+.42*caustic)*(1.-reef);
  }
  body += shelf*(.13+.13*dot(n,lightDir))*smoothstep(-.25,.78,peak);
  body *= 1.-coast.w*.76;
  vec3 reflection = skyColor(vec3(r.x,abs(r.y),r.z));
  // Short-range reflection of hull and canvas, distorted by the same ripples
  // as the sky. A pair of oriented proxies avoids a second scene render.
  if (range<150. && r.y>.0) {
    for(int i=0; i<2; ++i) {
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
  vec3 col = mix(body,reflection,(.07+.72*glide)*(1.-coast.w*.65));
  float glitter = .17*pow(sun,28.)+1.25*pow(sun,172.)+3.6*pow(sun,780.);
  col += lightTint*glitter*(1.-storm*.84)*(1.-coast.w);

  // Rolling breakers follow the sandbar, while the V wake trails the hull.
  float sandbar=coast.x+4.6*(a.b-.5)+1.8*(b.b-.5);
  float wave = sin(sandbar*.79+clockTime*1.9);
  float surf = (1.-smoothstep(-2.,13.,sandbar))*(.62+.51*wave);
  float whitecap = smoothstep(.54,.96,peak+.08*storm+.15*(a.b-.5))*(.32+.51*storm);
  float froth = max(whitecap,max(surf,coast.y*.78+coast.z));
  float lace = a.a*.34 + b.a*.38 + c.a*.28;
  float foam = smoothstep(.69,1.09,froth*(.63+.58*c.a)+lace*.65);
  col = mix(col,foamColor*(.76+.3*b.b),foam*.92);
  float f = 1.-exp(-mist*mist*range*range);
  col = mix(col,horizon,f);
  gl_FragColor = vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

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
  const uniforms = {
    field:value(weatherMap()), clockTime:value(0), amplitude:value(1), dayLight:value(1),
    storm:value(0), flash:value(0), mist:value(fog.density),
    lightDir:value(new T.Vector3()), lightTint:value(new T.Color()), horizon:value(fog.color),
    zenith:value(new T.Color()), deep:value(new T.Color()), shelf:value(new T.Color()),
    foamColor:value(new T.Color()),
    reefs:value(Array.from({length:reefCount},()=>new T.Vector3(1e5,1e5,0))),
    keels:value(Array.from({length:wakeCount},()=>new T.Vector4(1e5,1e5,0,1))),
    dimensions:value(Array.from({length:wakeCount},()=>new T.Vector3(1,1,0))),
    intact:value([0,0]), hullLocal:value([new T.Matrix4(),new T.Matrix4()]),
    profiles:value([new T.Vector2(3.7,.22),new T.Vector2(3.7,.22)])
  };
  const water = new T.Mesh(domeGrid(low),new T.ShaderMaterial({
    uniforms,vertexShader:surfaceVertex,fragmentShader:surfaceShader,side:T.DoubleSide
  }));
  water.frustumCulled = false;
  water.renderOrder = 4;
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
  const rain = makeRain(uniforms);
  scene.add(sky,water,rain);

  const nearest = Array(wakeCount).fill(null);
  const distances = new Float64Array(wakeCount);
  let coasts = [], nextSort = -Infinity, lastX = 1e5, lastZ = 1e5;
  function update(camera,time,weather,day,ships) {
    const {x,z} = camera.position;
    water.position.set(x,0,z);
    rain.visible = weather>.54;
    const u = uniforms, tau = Math.PI*2, smooth = T.MathUtils.smoothstep;
    const phase = (day-.25)*tau, altitude = Math.sin(phase);
    const light = smooth(altitude,-.18,.28), gold = 1.-smooth(Math.abs(altitude),.08,.86);
    const dusk = gold*smooth(altitude,-.24,.03);
    const bolt = time%21;
    const flash = smooth(weather,.76,1.)*(Math.max(0,1.-Math.abs(bolt-10.)*9.)+
      Math.max(0,1.-Math.abs(bolt-10.31)*13.)*.64);
    const dir = u.lightDir.value.set(Math.cos(phase)*.79,altitude*.68,-.67).normalize();
    if(altitude<0)dir.negate();
    u.storm.value = weather;
    u.flash.value = flash;
    u.amplitude.value = swell(weather);
    u.clockTime.value = time;
    u.dayLight.value = light;
    u.mist.value = fog.density = .00162 + weather*weather*.00415;
    fog.color.copy(color(0x1e3654)).lerp(color(0xb6edfa),light)
      .lerp(color(0xffb281),dusk*.92).lerp(color(0x687c91),weather*.84);
    fog.color.addScalar(flash*.6);
    u.zenith.value.copy(color(0x040f2c)).lerp(color(0x046cbb),light)
      .lerp(color(0x4e527e),dusk*.75).multiplyScalar(1.-weather*.74);
    const waters=[0x0fcab7,0x309aa0,0x49b39a,0x53c7d7,0x2dbdac,0x468e98,0x25d2c4,0x537f97];
    const coast=coasts[0];
    const reach=coast?1.-smooth(Math.hypot(x-coast.x,z-coast.z)-coast.r,55,320):0;
    u.deep.value.copy(color(0x03162f)).lerp(color(0x00516b),light)
      .lerp(color(0x154762),dusk*.6).multiplyScalar(1.-weather*.65);
    u.shelf.value.copy(color(0x08304d)).lerp(color(0x0fcab7),light)
      .lerp(color(waters[coast?.region]||waters[0]),reach*light)
      .multiplyScalar(1.-weather*.63);
    u.foamColor.value.copy(color(0x477597)).lerp(color(0xe2fcfb),light)
      .lerp(color(0xffcfa0),dusk*.47).multiplyScalar(1.-weather*.41);
    u.lightTint.value.copy(color(0x7ca8d2)).lerp(color(0xfff8da),light)
      .lerp(color(0xff904d),dusk*.92).multiplyScalar(1.-weather*.53);
    sun.color.copy(u.lightTint.value);
    sun.intensity = (.67+light*1.62)*(1.-weather*.67)+flash*3;
    sun.target.position.set(ships[0]?.x??x,6,ships[0]?.z??z);
    sun.position.copy(sun.target.position).addScaledVector(dir,185);
    ambient.color.copy(color(0x8aaadd)).lerp(color(0xe0f5ff),light);
    ambient.groundColor.copy(color(0x435677)).lerp(color(0xd5bb94),light);
    ambient.intensity = .71 + light*.91 + flash*2;
    fill.intensity = .15 + light*.39;
    if (time>=nextSort || time<nextSort-2 || Math.abs(x-lastX)+Math.abs(z-lastZ)>70) {
      const d2 = p => (p.x-x)**2+(p.z-z)**2;
      coasts = [...islands].sort((a,b)=>d2(a)-d2(b));
      u.reefs.value.forEach((v,i)=>{
        const port = coasts[i];
        if(port)v.set(port.x,port.z,port.r);
        else v.set(1e5,1e5,0);
      });
      nextSort = time+1;
      lastX = x; lastZ = z;
    }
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
    for(let i=0;i<wakeCount;i++){
      const s = nearest[i];
      if(!s){
        u.keels.value[i].set(1e5,1e5,0,1);
        if(i<2)u.intact.value[i]=0;
        continue;
      }
      u.keels.value[i].set(s.x,s.z,Math.sin(s.a),Math.cos(s.a));
      u.dimensions.value[i].set(s.length,s.beam,Math.min(1,Math.abs(s.speed||0)/8));
      if(i<2){
        u.profiles.value[i].set(...hullProfile(s));
        u.intact.value[i]=.49*Math.max(0,1.-(s.sinking||0)*.5);
        const inverse = u.hullLocal.value[i];
        if(s.view){
          s.view.updateMatrix();
          inverse.copy(s.view.matrix).invert();
        }else inverse.makeRotationY(s.a).setPosition(s.x,0,s.z).invert();
      }
    }
  }
  return {update,height};
}
