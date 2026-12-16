import * as T from './three.module.js';

// Bake a seamless field once. R is cloud mass, G holds sharper folds for the
// edges and rock grain, B is starlight, and A is the moon's surface albedo.
function skyAtlas(r, size, night) {
  const pixels = size * size, data = new Uint8Array(pixels * 4);
  const mass = new Float32Array(pixels), folds = new Float32Array(pixels);
  let sum = 0, gain = 1;
  for (let n = 4; n <= size; n *= 2) {
    const grid = Float32Array.from({length:n*n}, r);
    const step = size/n, mask = n-1;
    for (let y = 0; y < size; y++) {
      const j = Math.floor(y/step), k = (j+1) & mask, fy = (y%step)/step;
      const v = fy*fy*(3-2*fy);
      for (let x = 0; x < size; x++) {
        const i = Math.floor(x/step), h = (i+1) & mask, fx = (x%step)/step;
        const u = fx*fx*(3-2*fx);
        const top = grid[j*n+i]*(1-u) + grid[j*n+h]*u;
        const bottom = grid[k*n+i]*(1-u) + grid[k*n+h]*u;
        const p = y*size+x, value = top*(1-v) + bottom*v;
        mass[p] += gain*value;
        folds[p] += gain*Math.abs(value*2-1);
      }
    }
    sum += gain;
    gain *= .66;
  }
  for (let i = 0; i < pixels; i++) {
    const a = mass[i]/sum, b = folds[i]/sum;
    data[i*4] = a*255;
    data[i*4+1] = b*255;
    // Dark basalt plains embedded in brighter highlands.
    if (night) data[i*4+3] = 184 + 42*b - 77*T.MathUtils.smoothstep(a,.49,.6) + 28*r();
  }
  if (night) {
    for (let i=0; i<480; i++) data[4*Math.floor(r()*pixels)+2] = 44+211*r()**2;
    // Bowl shadows, bright ejecta and worn rims. Stamp at multiple scales in
    // texture space so zooming in and split views can both use normal mipmaps.
    for (let i=0; i<740; i++) {
      const cx = r()*size, cy = r()*size, radius = size*(.002+.068/(1+i*.1));
      const reach = Math.ceil(1.4*radius), wear = .4+.6*r();
      for (let y=-reach; y<=reach; y++) for (let x=-reach; x<=reach; x++) {
        const u = Math.floor(cx)+x, v = Math.floor(cy)+y;
        if (u<0 || u>=size || v<0 || v>=size) continue;
        const index = (v*size+u)*4+3;
        const dx = (u-cx)/radius, dy = (v-cy)/radius;
        const d = Math.sqrt(dx*dx+dy*dy);
        const rim = Math.max(0,1-Math.abs(d-1)*5);
        const bowl = d<1 ? 52*(dx-dy)-32 : 0;
        data[index] = T.MathUtils.clamp(data[index]+wear*(55*rim+bowl),25,255);
      }
    }
  }
  const atlas = new T.DataTexture(data,size,size);
  atlas.wrapS = atlas.wrapT = T.RepeatWrapping;
  atlas.magFilter = T.LinearFilter;
  atlas.minFilter = T.LinearMipmapLinearFilter;
  atlas.generateMipmaps = true;
  atlas.needsUpdate = true;
  return atlas;
}

const skyVertex = `
  varying vec3 ray;
  void main(){
    // Keep the same celestial bearings for every player without moving the
    // mesh between viewport draws. Depth is the far plane in each camera.
    ray = position;
    gl_Position = (projectionMatrix * vec4(mat3(viewMatrix)*ray, 1.0)).xyww;
  }
`;

const skyFragment = `
  varying vec3 ray;
  uniform sampler2D atlas, panorama;
  uniform float painted;
  uniform vec2 skyline;
  uniform vec3 source, zenith, midSky, air, halo, disc, bright, shade;
  uniform float time, cover, storm, dust, mist, flash;
  void main(){
    vec3 dir = normalize(ray);
    float h = max(dir.y,0.0);
    float radius = length(dir-source);
    float aureole = exp2(-radius*5.5);
    vec3 sky = mix(midSky,zenith,smoothstep(.18,1.,h));
    sky = mix(sky,air,exp2(-h*7.0));

    #ifdef NIGHT_SKY
      vec2 stars = dir.xz/(1.0+h)*1.97;
      float starlight = texture2D(atlas, stars).b;
      sky += vec3(.76,.83,1.)*starlight*smoothstep(.12,.48,h);
      vec3 east = normalize(cross(source, vec3(0.,1.,0.)));
      vec3 up = cross(east,source);
      vec2 xy = vec2(dot(dir,east),dot(dir,up))/.082;
      float rock = texture2D(atlas,.5+.46*xy).a;
      float limb = sqrt(max(0.,1.-dot(xy,xy)));
      float earthshine = .68+.39*limb-.16*xy.x+.09*xy.y;
      sky += halo*(.39*aureole+.48*exp2(-abs(radius-.082)*31.));
      sky = mix(sky,disc*rock*earthshine,1.-smoothstep(.080,.084,radius));
    #else
      sky += halo*(.52*aureole+1.4*exp2(-radius*32.));
      sky = mix(sky,disc,1.-smoothstep(.021,.024,radius));
    #endif

    // Intersect the ray with a wind-swept bank of clouds. The small offset
    // toward the light estimates how much cloud is sheltering each point.
    vec2 p = dir.xz/(h+.17);
    vec2 wind = vec2(.0018,.00055)*time*(1.+storm);
    vec2 uv = p*.19+wind;
    vec2 folds = texture2D(atlas, uv*3.71-wind*.67).rg;
    uv += .066*(folds-.45);
    vec2 layer = texture2D(atlas,uv).rg;
    float mass = layer.r+.38*(folds.r-.5)+.11*(layer.g-.4);
    float shelter = texture2D(atlas,uv+.045*source.xz).r;
    float light = clamp(.78+(mass-shelter)*3.2-2.*(mass-cover),0.,1.);
    float opacity = smoothstep(cover-.055,cover+.115,mass);
    vec3 cloud = mix(shade,bright,light);
    cloud += halo*aureole*(.06+.45*(1.-opacity));
    #ifndef LOW_SKY
      // A second, higher layer stretches into wisps across clear patches.
      vec2 cirrus = texture2D(atlas,p*vec2(.114,.47)+wind*.43+.4).rg;
      float veil = smoothstep(.51,.77,cirrus.r+.13*(folds.g-.4));
      sky = mix(sky,bright,veil*.32);
    #endif
    opacity *= mix(.11+.87*smoothstep(.08,.38,radius),1.,storm);
    sky = mix(sky,cloud,opacity*smoothstep(.02,.22,h));
    // Two hemispheres share the panorama. Mirroring keeps both joins
    // continuous. Fade to the procedural dome before the zenith, where
    // longitude becomes singular. Cloud light still drifts over the hills.
    float longitude=atan(dir.x,-dir.z)*.31830989;
    float elevation=asin(clamp(dir.y,-1.,1.));
    vec2 coord=vec2(longitude+skyline.x,skyline.y+elevation*.98);
    vec3 coast=texture2D(panorama,coord).rgb;
    #ifdef DUSK
      coast=mix(coast*vec3(1.26,.61,.48),vec3(.48,.106,.048),.24);
    #endif
    float blend=painted*(1.-smoothstep(.53,.86,h));
    #ifdef NIGHT_SKY
      blend*=smoothstep(.09,.26,radius);
    #endif
    sky=mix(sky,coast*(.92+.14*light),blend);
    sky += vec3(.45,.6,.95)*flash*(.24+.55*opacity);
    sky = mix(sky,air,clamp((mist*.86+dust*.61)*(1.-.62*h),0.,.96));
    gl_FragColor = vec4(sky,1.);
    #include <colorspace_fragment>
  }
`;

// Closed, fractal ridgelines with independent spurs descending into each
// valley. Duplicate the final column only for continuous UV interpolation.
function ranges(r, {low,quality,map}) {
  const samples = 2048, count = low||quality==='medium' ? 512 : quality==='ultra' ? samples : 1024;
  const rows = low ? 3 : quality==='medium' ? 5 : quality==='ultra' ? 8 : 6;
  const columns = count+1, bands = 3;
  const points = new Float32Array(bands*columns*(rows+1)*3);
  const coords = new Float32Array(points.length/3*2);
  const indices = new Uint16Array(bands*count*rows*6);
  let at = 0, next = 0;
  function profile() {
    // Subsample one common silhouette on every preset, including split view.
    const values = new Float32Array(samples);
    for (let i=0; i<samples; i+=samples/8) values[i] = (2*r()-1)*.3;
    for (let step=samples/16, amplitude=.2; step>=1; step/=2, amplitude*=.65) {
      for (let i=step; i<samples; i+=step*2) {
        const mid = (values[i-step]+values[(i+step)%samples])*.5;
        values[i] = mid+(2*r()-1)*amplitude;
      }
    }
    return values;
  }
  for (let band=0; band<bands; band++) {
    const peaks = profile(), spurs = profile(), cliff = map.id==='valley';
    const base = [68,101,149][band], crest = [12,23,40][band];
    for (let row=0; row<=rows; row++) for (let i=0; i<=count; i++) {
      const k = i%count*samples/count, angle = Math.PI*2*k/samples, t = row/rows;
      const x = Math.cos(angle), z = Math.sin(angle);
      const fold = spurs[k], summit = peaks[k];
      const ridge = cliff ? Math.min(.21,summit)+.11*T.MathUtils.smoothstep(summit,.02,.12) : summit;
      const height = crest*(1+ridge)*(map.id==='frost' ? 1.73 : map.id==='forge' ? 1.38 : 1);
      const radius = base*(1+.09*fold-(.17+fold*.16)*t);
      const rise=map.id==='forge'||map.id==='frost'?.092:cliff?.39:.23;
      const y = rise*height*(1-t)*(1+t*fold)-4*t;
      points[3*at] = x*radius;
      points[3*at+1] = y;
      points[3*at+2] = z*radius;
      coords[2*at] = i/count*20;
      coords[2*at+1] = y*.055;
      if (i<count && row<rows) {
        const b = at+columns;
        indices.set([at,b,at+1,at+1,b,b+1],next);
        next+=6;
      }
      at++;
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(points,3));
  geometry.setAttribute('uv',new T.BufferAttribute(coords,2));
  geometry.setIndex(new T.BufferAttribute(indices,1));
  geometry.computeVertexNormals();
  // The UV seam is shared spatially, so its normals should agree too.
  const normals = geometry.attributes.normal, left = new T.Vector3(), right = new T.Vector3();
  for (let i=0; i<normals.count; i+=columns) {
    left.fromBufferAttribute(normals,i).add(right.fromBufferAttribute(normals,i+count)).normalize();
    left.toArray(normals.array,3*i);
    left.toArray(normals.array,3*(i+count));
  }
  return geometry;
}

const ridgeVertex = `
  varying vec2 strata;
  varying vec3 slope;
  varying float distanceToEye;
  void main() {
    strata = uv;
    slope = normal;
    distanceToEye = length(position-cameraPosition);
    gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;

const ridgeFragment = `
  varying vec2 strata;
  varying vec3 slope;
  varying float distanceToEye;
  uniform sampler2D atlas;
  uniform vec3 air, midSky, source, rock, shadow;
  uniform float mist, storm, dust, flash;
  void main() {
    vec2 grain = texture2D(atlas,strata*vec2(1.2,.42)).rg;
    float beds = texture2D(atlas,strata*vec2(.35,3.8)+grain*.17).g;
    vec3 n = normalize(slope);
    float light = clamp(dot(n,source)+.36*(grain.g-.48),0.,1.);
    vec3 cliff = mix(shadow,rock,light);
    cliff *= .27+.62*grain.r+.41*beds+.32*grain.g+.23*n.y-.15*n.x;
    #ifdef FROST_RANGE
      float drift = strata.y + .78*grain.r + .51*beds + .54*n.y;
      cliff = mix(cliff,mix(air,rock,.24+.67*light),smoothstep(1.53,1.8,drift));
    #endif
    float depth = distanceToEye*(.0044+.006*storm+.022*mist+.009*dust);
    float foot = exp(-max(strata.y,0.)*1.65);
    float haze = clamp(1.-exp(-depth)+.28*foot,0.,.98);
    vec3 horizon = mix(air,midSky,.42*(1.-foot)*(1.-max(dust,mist)));
    gl_FragColor = vec4(mix(cliff,horizon,haze)+vec3(.12,.15,.22)*flash,1.);
    #include <colorspace_fragment>
  }
`;

export function skyDome(root,r,options) {
  const {port,low,night,dusk,cursed,weather,key,map} = options;
  const storm = weather==='rain' || weather==='storm', mist = weather==='fog';
  // The coast is painted into the panorama. Inland ridges would pierce
  // the animated sea when seen from an upper deck or from a reflection.
  const terrain = port ? null : ranges(r,options);
  const atlas = skyAtlas(r,low?256:512,night);
  const source = key.position.clone().normalize();
  const mood = cursed ? 0 : night ? 1 : storm ? 2 : dusk ? 3 : 4;
  const tone = (...palette)=>({value:new T.Color(palette[mood])});
  const green = port || map.id==='gardens' || map.id==='village' || map.id==='greenwood';
  const moon=map.id==='oracle',forge=map.id==='forge',frost=map.id==='frost';
  // Each skyline has its own horizon and compass alignment. The base of
  // the terraces sits just below the perimeter, even near a starting corner.
  const [art,bearing,horizon]=cursed?['umbra',.49,.134]:storm?['squall',.49,.134]:({
    forge:['hephaestus',.322,.057],frost:['boreas',.305,.079],
    valley:['khepri',-.126,.035],bazaar:['khepri',.218,.053],
    gardens:['elysium',-.083,.097],village:['elysium',.163,.123],greenwood:['elysium',.318,.074]
  })[map.id]||['olympus',.49,.134];
  const uniforms = {
    panorama:{value:null},painted:{value:0},
    skyline:{value:new T.Vector2(bearing,horizon)},
    atlas:{value:atlas}, source:{value:source}, time:{value:0},
    cover:{value:storm ? .39 : forge ? .452 : night ? .52 : .536}, storm:{value:storm?1:0},
    mist:{value:mist?1:0}, dust:{value:weather==='sand'?1:0}, flash:{value:0},
    air:{value:root.parent.fog.color},
    zenith:tone(0x090816,0x050922,0x2e475e,0x152e55,forge?0x503044:moon?0x2d2971:port?0x11517e:0x173f72),
    midSky:tone(0x6d1837,0x20345d,0x7795ae,0xce6661,forge?0xd27a56:moon?0x8582d3:port?0x52add0:0x548fc3),
    halo:tone(0xe74923,0x669bea,0x677786,0xff8838,0xffe9ba),
    disc:tone(0xffad65,0xe8f6ff,0xdceafa,0xffe885,0xffffee),
    bright:tone(0x9f373b,0x4e648d,0xb7c4cf,0xffbe85,forge?0xffca88:0xfffceb),
    shade:tone(0x1d1028,0x12172e,0x405264,0x774762,forge?0x513843:0x8297b1),
    rock:tone(0xc45844,0x667dac,0x7b8683,0xd38356,frost?0xf5fcff:moon?0xada1cd:forge?0xa45e42:green?0x9b9578:0xe1ab7a),
    shadow:tone(0x201025,0x0e142a,0x32495a,0x432d45,frost?0x335677:moon?0x413760:forge?0x42273a:green?0x324b50:0x674b4b)
  };
  if(terrain){
    const mountain = new T.Mesh(terrain,new T.ShaderMaterial({
      uniforms,vertexShader:ridgeVertex,fragmentShader:ridgeFragment,
      defines:{FROST_RANGE:frost},
      side:T.DoubleSide,toneMapped:false
    }));
    mountain.renderOrder=12;
    root.add(mountain);
    options.tileScenery?.(mountain,256);
  }
  const sky = new T.Mesh(new T.SphereGeometry(1,24,12),new T.ShaderMaterial({
    uniforms,vertexShader:skyVertex,fragmentShader:skyFragment,
    defines:{NIGHT_SKY:night,LOW_SKY:low,DUSK:dusk},
    side:T.BackSide,depthWrite:false,toneMapped:false
  }));
  sky.frustumCulled = false;
  sky.renderOrder = 20;
  if(typeof document!=='undefined'&&document.createElementNS){
    const tex=new T.TextureLoader().load(new URL('./'+art+'.webp',import.meta.url).href,()=>{
      uniforms.painted.value=night&&!cursed?.15:1;
    });
    tex.colorSpace=T.SRGBColorSpace;
    tex.wrapS=T.MirroredRepeatWrapping;
    uniforms.panorama.value=tex;
  }
  sky.material.addEventListener('dispose',()=>{
    atlas.dispose();
    uniforms.panorama.value?.dispose();
  });
  root.add(sky);
  const update=(time,match)=>{
    uniforms.time.value = time;
    uniforms.dust.value = weather==='sand' || match?.zstate?.boss==='The Fallen Pharaoh' ? 1 : 0;
    uniforms.flash.value = (storm||cursed) && Math.cos(.46*time+1)>.997 ? Math.max(0,Math.cos(33*time)) : 0;
  };
  // The sea shares this panorama and its compass bearing. The sky owns
  // the texture, including when a different arena replaces this one.
  const {panorama,skyline,painted,flash}=uniforms;
  update.coast={panorama,skyline,painted,flash};
  return update;
}
