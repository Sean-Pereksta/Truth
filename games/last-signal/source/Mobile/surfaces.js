// Periodic four-channel relief map. Red stores layered value noise, green
// and blue are its slopes, and alpha stores fine grit. Mipmaps average the
// slopes to a flat normal and remove the need for per-fragment random taps.
export function reliefPixels() {
  const size = 256, total = size * size;
  const bytes = new Uint8Array(total * 4);
  const field = new Float32Array(total);
  let seed = 527299;
  function sample() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const noise = Float32Array.from({length: total}, sample);
  const ease = x => x * x * (3 - 2 * x);
  for (let stride = 32, gain = 0.38; stride; stride >>= 1, gain *= 0.65) {
    for (let y = 0; y < size; y++) {
      const j = y - y % stride, next = ((j + stride) & 255) * size;
      const v = ease((y - j) / stride), row = j * size;
      for (let x = 0; x < size; x++) {
        const a = x - x % stride, b = (a + stride) & 255;
        const u = ease((x - a) / stride);
        field[y * size + x] += gain * (
          (noise[row+a] * (1-u) + noise[row+b] * u) * (1-v) +
          (noise[next+a] * (1-u) + noise[next+b] * u) * v);
      }
    }
  }
  const channel = value => Math.round(Math.max(0, Math.min(1, value)) * 255);
  for (let k = 0; k < total; k++) {
    const row = k & ~255;
    const x = field[row + ((k-1) & 255)] - field[row + ((k+1) & 255)];
    const y = field[(k-size) & 65535] - field[(k+size) & 65535];
    bytes[4*k] = channel(0.5 + (field[k] - 0.504) * 1.64);
    bytes[4*k+1] = channel(0.5 + x * 2.6);
    bytes[4*k+2] = channel(0.5 + y * 2.6);
    bytes[4*k+3] = channel(noise[k]);
  }
  return bytes;
}

export const vertexSource = `#version 300 es
layout(location=0) in vec3 vertex;
in vec3 normal;
in vec2 uv;
in vec3 color;
layout(location=4) in mat4 model;
in vec4 tint;
uniform vec3 eye, rightSide, upSide, forwardSide;
uniform vec2 projection;
uniform bool viewModel;
uniform highp int material;
uniform highp float clock;
out vec3 localPoint;
out vec3 world, surfaceNormal, pigment;
out vec2 texcoord;
out vec4 shade;
out float depth;
void main() {
  vec3 p = (model * vec4(vertex, 1.0)).xyz;
  localPoint = vertex;
  // UV holds the displacement of each bow limb at full draw.
  if (material == 12) p += mat3(model) * vec3(0.0, uv * tint.a);
  if (material == 8) {
    float breeze = sin(clock * 1.7 + model[3].x * 0.8 + model[3].z * 0.21 + vertex.y);
    p.xz += vec2(0.084, 0.042) * breeze * uv.x;
  }
  vec3 d = p - eye;
  // Inverse transpose for the non-uniformly scaled planks and rocks.
  vec3 axes = vec3(dot(model[0].xyz, model[0].xyz), dot(model[1].xyz, model[1].xyz), dot(model[2].xyz, model[2].xyz));
  vec3 n = mat3(model) * (normal / max(axes, vec3(0.000001)));
  vec3 view = viewModel ? p : vec3(dot(d, rightSide), dot(d, upSide), dot(d, forwardSide));
  float far = viewModel ? 14.0 : 420.0;
  float near = viewModel ? 0.026 : 0.06;
  gl_Position = vec4(view.xy * projection, view.z * (far + near) / (far - near) - 2.0 * far * near / (far - near), view.z);
  world = p;
  surfaceNormal = normalize(n);
  pigment = color;
  texcoord = uv;
  if (material == 6 || material == 7) {
    vec3 q = vertex * vec3(length(model[0].xyz), length(model[1].xyz), length(model[2].xyz));
    texcoord = abs(normal.y) > 0.7 ? q.xz : vec2(abs(normal.z) > 0.7 ? q.x : q.z, q.y);
  }
  shade = tint;
  if (material == 12) shade.a = 1.0;
  depth = view.z;
}`;

// The camera can turn freely while the light projection stays locked to
// world space. Only opaque scenery casts into this cache. Characters use
// dynamic contact shadows so a moving player never leaves a ghost behind.
export const depthVertex = `#version 300 es
layout(location=0) in vec3 vertex;
layout(location=4) in mat4 model;
uniform mat4 lightSpace;
void main() {
  gl_Position = lightSpace * (model * vec4(vertex, 1.0));
}`;
export const depthFragment = `#version 300 es
precision highp float;
void main() { }
`;

export function sunMatrix(x, y, z, sun, radius, resolution) {
  const [sx, sy, sz] = sun;
  const len = Math.hypot(sx, sz);
  const right = len > 0.00001 ? [sz/len, 0, -sx/len] : [1,0,0];
  const up = [sy * right[2], sz * right[0] - sx * right[2], -sy * right[0]];
  const step = 2 * radius / resolution;
  function offset(axis) {
    const projection = axis[0]*x + axis[1]*y + axis[2]*z;
    return -Math.round(projection / step) * step / radius;
  }
  return new Float32Array([
    right[0]/radius, up[0]/radius, -sx/94, 0,
    right[1]/radius, up[1]/radius, -sy/94, 0,
    right[2]/radius, up[2]/radius, -sz/94, 0,
    offset(right), offset(up), (sx*x + sy*y + sz*z)/94, 1
  ]);
}

export const fragmentSource = `#version 300 es
precision highp float;
in vec3 localPoint;
in vec3 world, surfaceNormal, pigment;
in vec2 texcoord;
in vec4 shade;
in float depth;
uniform sampler2D paint, ground, soil, pavers, relief;
uniform highp sampler2DShadow shadows;
uniform mat4 lightSpace;
uniform vec3 fog, sun, waterColor, eye, rightSide, upSide, forwardSide;
uniform vec2 fogRange;
uniform vec4 nearestFire;
uniform float light, clock, rain, shadowTexel;
uniform highp int material, biome, detail;
uniform bool viewModel;
out vec4 outColor;
float hash(vec2 v) {
  vec3 seed = fract(vec3(v.xyx) * vec3(0.1031, 0.1030, 0.0973));
  seed += dot(seed, seed.yzx + 33.33);
  return fract((seed.x + seed.y) * seed.z);
}

float directVisibility(vec3 normal) {
  if (shadowTexel == 0.0 || viewModel || material == 9) return 1.0;
  float grazing = 1.0 - max(0.0, dot(normal, sun));
  vec4 p = lightSpace * vec4(world + normal * (0.028 + grazing * 0.076), 1.0);
  float edge = max(abs(p.x), abs(p.y));
  if (edge >= 1.0 || abs(p.z) > 0.99) return 1.0;
  vec3 st = p.xyz * 0.5 + 0.5;
  st.z -= 0.00025;
  float visible;
  if (detail >= 2) {
    vec3 o = vec3(0.83*shadowTexel, 0.36*shadowTexel, 0.0);
    visible = 0.25 * (texture(shadows, st + o) + texture(shadows, st - o)
      + texture(shadows, st + vec3(-o.y,o.x,0.0)) + texture(shadows, st + vec3(o.y,-o.x,0.0)));
  } else visible = texture(shadows, st);
  return mix(visible, 1.0, smoothstep(0.72, 1.0, edge));
}

// Orient texture relief in the tangent plane of the actual mesh.
vec3 roughen(vec3 n, vec2 slopes, float strength) {
  vec3 t = normalize(abs(n.y) > 0.75 ? vec3(n.y,-n.x,0.0) : vec3(n.z,0.0,-n.x));
  return normalize(n + strength * (t * slopes.x + cross(t, n) * slopes.y));
}

void main() {
  vec3 n = normalize(surfaceNormal);
  float sunlit = directVisibility(n);
  vec3 v = normalize(viewModel ? -world : eye - world);
  vec3 l = viewModel ? vec3(dot(sun,rightSide), dot(sun,upSide), dot(sun,forwardSide)) : sun;
  vec3 c = pigment * shade.rgb;
  float alpha = shade.a;
  float spec = 0.0;
  float detailFade = 1.0 - smoothstep(11.0, 47.0, depth);
  float edgeLight = 0.0;
  if (material == 1) {
    vec2 g = world.xz;
    vec4 macro = texture(relief, g * 0.017);
    vec4 bed = texture(relief, g * 0.116 + macro.gb * 0.008);
    vec4 fine = texture(relief, g * 0.54);
    float slope = 1.0 - smoothstep(0.47, 0.92, n.y);
    float track = smoothstep(0.05, 0.94, texcoord.x + (bed.r - 0.5) * 0.35);
    vec2 uv = g + 0.13 * (macro.gb - 0.5);
    vec3 base = texture(ground, uv / 4.6).rgb;
    vec3 trail = texture(soil, uv / 3.65).rgb;
    vec3 plaza = texture(pavers, g / 4.0).rgb;
    vec3 field = mix(base, trail, track) * pigment;
    float veins = bed.r * 0.52 + macro.r * 0.48;
    float shore = 1.0 - smoothstep(-0.02, 0.53, world.y + (bed.r - 0.5) * 0.13);
    if (biome == 4 || biome == 3) {
      // Pale shell sand on the beach, tea-colored mud in the reed beds.
      bool coast = biome == 4;
      float sand = coast ? 1.0 - smoothstep(0.59, 1.87, world.y + (veins - 0.5) * 1.35) : shore;
      vec3 banks = coast ? mix(vec3(0.75, 0.55, 0.34), vec3(1.0,0.91,0.72), veins)
                        : mix(vec3(0.21,0.16,0.105), vec3(0.49,0.395,0.24), veins);
      banks *= 0.78 + base.g * 0.40;
      field = mix(field * vec3(0.87,1.05,0.97), banks, sand);
      field *= 1.0 - shore * 0.23;
      spec = shore * 0.23;
    } else if (biome == 1) {
      field *= vec3(1.10,1.03,0.99) * (0.85 + 0.29*veins);
    } else if (biome == 2) {
      field = mix(field, vec3(0.80,0.90,0.99), (1.0-track)*0.35);
      spec = 0.09 + 0.20 * smoothstep(0.88,1.0,fine.a);
    } else {
      vec3 meadow = mix(vec3(0.65,0.89,0.58), vec3(1.15,1.14,0.72), smoothstep(0.28,0.72,veins));
      field *= mix(meadow, vec3(1.0), track);
    }
    vec2 cliffUV = vec2(g.x + g.y*0.62, world.y*2.1 + bed.r*0.31);
    vec3 cliff = texture(soil,cliffUV*0.144).rgb * vec3(0.74,0.73,0.76);
    field = mix(field, cliff, slope*0.88);
    float stone = 1.0 - smoothstep(21.22,21.85,length(g) + (bed.r-0.5)*0.42);
    c = mix(field, plaza * vec3(0.96,0.94,0.89), stone);
    c *= (0.80 + 0.4*veins) * (1.0 + detailFade*(0.28*(fine.r-0.5) + 0.18*(fine.a-0.5)));
    n = roughen(n, bed.gb - 0.5 + (fine.gb-0.5)*0.72, detailFade * (biome == 2 ? 0.29 : 0.55));
    spec += 0.17 * rain;
  } else if (material == 3) {
    vec2 g = world.xz;
    vec4 swell = texture(relief, g * vec2(0.062,0.107) + clock * vec2(0.007,-0.011));
    vec4 chop = texture(relief, g.yx * vec2(0.091,0.20) + clock * vec2(0.013,0.005));
    float waves = sin(dot(g,vec2(1.92,3.41)) + swell.r*4.0 - clock*1.6);
    vec2 gradient = (swell.gb + chop.bg - 1.0) * (0.23 + rain*0.16) + waves*vec2(0.025,0.057);
    n = normalize(vec3(gradient.x,1.0,gradient.y));
    float shallow = 1.0 - smoothstep(0.0,0.72,texcoord.x);
    float fresnel = pow(1.0 - max(0.0,dot(n,v)), 3.0);
    vec3 reflection = reflect(-v,n);
    float sparkle = max(0.0,dot(reflection,sun));
    float foam = 1.0 - smoothstep(0.02,0.14,texcoord.x + (swell.r-0.5)*0.21 + waves*0.03);
    vec3 tint = waterColor * (0.67 + 0.45 * shallow + 0.25*(swell.r-0.5));
    c = mix(tint * (0.42 + light*0.66) * mix(0.64,1.0,sunlit), fog + vec3(0.02,0.055,0.09), fresnel*0.88);
    c += vec3(1.00,0.87,0.66) * (pow(sparkle,80.0)*0.25 + pow(sparkle,520.0)*1.2) * sunlit * light;
    c = mix(c,vec3(0.89,0.95,0.91) * (0.36+light*0.64),foam * (0.19+0.6*chop.r));
    alpha *= clamp(0.63+0.26*texcoord.x+0.23*fresnel,0.55,0.97);
  } else if (material == 5) {
    float folds = 0.63 + 0.37 * sin(world.x * 0.83 + world.z * 0.62 + world.y * 0.78 - clock * 2.2);
    c = pigment * vec3(0.88,0.91,1.0);
    alpha *= texcoord.x * folds;
  } else if (material == 6 || material == 7) {
    bool rock = material == 7;
    vec2 tile = texcoord * (rock ? vec2(1.42,2.78) : vec2(0.37,4.15));
    tile.x += mod(floor(tile.y),2.0) * 0.5;
    vec2 cell = fract(tile);
    float age = hash(floor(tile));
    vec2 grainUV = texcoord * (rock ? vec2(0.57) : vec2(0.14,1.64));
    vec4 grain = texture(relief, grainUV);
    vec2 edge = min(cell, 1.0-cell) * (rock ? vec2(0.7,0.36) : vec2(2.7,0.24));
    float seam = min(edge.x, edge.y);
    float mortar = 1.0 - smoothstep(0.002,rock ? 0.024 : 0.012,seam);
    float rings = rock ? grain.a : sin(113.0*texcoord.y+grain.r*9.0+age*31.0)*0.5+0.5;
    c *= mix(0.91,(0.59+0.27*age+0.42*grain.r+0.12*rings)*(1.0-0.60*mortar),detailFade);
    vec2 bevel = (step(vec2(0.5),cell)-0.5) * (1.0 - smoothstep(vec2(0.006),vec2(0.034),edge));
    n = roughen(n, (grain.gb-0.5)*(rock?1.0:0.42)+bevel, detailFade*0.78);
    spec = 0.045 + rain*0.11;
  } else if (material == 9) {
    alpha *= 1.0 - smoothstep(0.0,1.0,dot(texcoord,texcoord));
  } else if (material == 10) {
    c = shade.rgb * (0.80 + 0.24 * max(0.0,dot(n,l)));
  } else if (material == 11 || material == 13) {
    // Fractured rock strata wrap around the vertical faces.
    vec2 plane = localPoint.xz + vec2(0.51,0.7)*localPoint.y;
    vec4 chips = texture(relief, plane * 0.41);
    vec4 ledge = texture(relief, vec2(plane.x+plane.y, localPoint.y*4.0) * 0.20);
    vec3 atlas = material == 11 ? texture(paint,texcoord).rgb : vec3(1.0);
    if (material == 13) {
      vec4 fleck = texture(relief,plane*1.85);
      float split = smoothstep(0.52,0.58,ledge.r+0.13*(chips.r-0.5));
      atlas *= 0.83 + 0.30*fleck.r + 0.095*split;
      if (biome == 1) atlas *= 0.93 + 0.11*sin(58.0*localPoint.y+2.5*chips.r);
    }
    float rock = 0.67 + 0.39*ledge.r + 0.26*chips.r;
    float cap = smoothstep(0.45,0.98,n.y + (ledge.r-0.5)*0.48);
    vec3 crust = biome == 2 ? vec3(0.84,0.93,1.0) : vec3(0.24,0.32,0.13);
    c = mix(c * atlas * rock, crust, (biome==2 ? 0.65 : biome==3 ? 0.39 : biome==0 ? 0.23 : 0.0)*cap);
    n = roughen(n, chips.gb+ledge.bg-1.0, detailFade*0.47);
    spec = rain * 0.14;
  } else if (material == 0 || material == 2 || material == 12 || material == 8) {
    if (material == 2) c *= texture(paint, texcoord).rgb;
    vec2 plane = localPoint.xy + localPoint.z * vec2(0.71,0.53);
    bool bow = material == 12;
    vec4 grain = texture(relief, plane*(bow ? vec2(3.8,0.56) : viewModel ? vec2(2.3) : vec2(0.54)));
    float textureFade = detailFade * (material == 8 ? 0.55 : 1.0);
    c *= 1.0 + (grain.r-0.5) * textureFade * (bow ? 0.52 : 0.31);
    n = roughen(n,grain.gb-0.5, textureFade * (bow?0.33:0.19));
    spec = bow ? 0.19 : viewModel ? 0.105 : 0.025;
    edgeLight = (bow ? 0.19 : viewModel ? 0.11 : 0.04);
  }
  if (material < 3 || material == 6 || material == 7 || material == 8 || material >= 11) {
    float facing = max(0.0,dot(n,l));
    vec3 ambient = mix(vec3(0.24,0.33,0.52),vec3(0.51,0.56,0.65),light) * (0.79 + 0.21 * n.y);
    vec3 beam = mix(vec3(0.30,0.44,0.68),vec3(1.0,0.87,0.68),light);
    vec3 incident = beam * (0.34 + light*0.46) * sunlit * (1.0 - rain*0.48);
    vec3 lighting = ambient + incident * (0.095 + 0.905*facing);
    if (viewModel) lighting += vec3(0.12,0.11,0.10) + 0.12 * abs(n.z);
    vec3 fireDelta = nearestFire.xyz - (viewModel ? eye : world);
    float fireDistance = length(fireDelta);
    lighting += vec3(1.0,0.47,0.15) * nearestFire.w * max(0.0,1.0-fireDistance*0.09)
      * (0.36+0.75*max(0.0,dot(n,fireDelta/max(fireDistance,0.01))));
    float highlight = pow(max(0.0,dot(n,normalize(l+v))),32.0);
    float rim = 1.0 - clamp(abs(dot(n,v)),0.0,1.0);
    c = c * lighting + incident * (spec * highlight + rim*rim*rim*edgeLight);
    // Soft shoulder keeps the grain on sunlit metal and snow.
    float peak = max(c.r,max(c.g,c.b));
    if (peak > 0.78) c *= (0.78 + 0.22*(1.0-exp(-4.545*(peak-0.78))))/peak;
  }
  float distanceFog = viewModel ? 0.0 : smoothstep(fogRange.x,fogRange.y,depth);
  float haze = viewModel ? 0.0 : smoothstep(6.0,128.0,depth)*0.39;
  vec3 mist = fog + vec3(0.14,0.085,0.027) * light * pow(max(0.0,dot(-v,l)),6.0);
  outColor = vec4(mix(c,mist,mix(haze,1.0,distanceFog)),alpha);
}`;

export const skyVertex = `#version 300 es
out vec2 clip;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0;
  gl_Position = vec4(p, 0.999, 1.0);
  clip = p;
}`;

export const skyFragment = `#version 300 es
precision highp float;
in vec2 clip;
uniform sampler2D sky, relief;
uniform bool painted;
uniform vec3 rightSide, upSide, forwardSide, fog, sun, skyTint;
uniform vec2 projection;
uniform float light, rain, clock;
uniform highp int biome;
out vec4 outColor;
void main() {
  vec3 ray = normalize(forwardSide + rightSide * clip.x / projection.x + upSide * clip.y / projection.y);
  float azimuth = atan(ray.x,ray.z) / 6.283185;
  float front = max(0.0,dot(ray,sun));
  float dusk = (1.0-smoothstep(0.12,0.64,sun.y)) * light;
  float h = smoothstep(-0.07,0.76,ray.y);
  vec3 blue = mix(vec3(0.022,0.049,0.126),vec3(0.23,0.48,0.77)*skyTint,light);
  vec3 horizon = fog + vec3(0.15,0.13,0.09)*light + vec3(0.32,0.11,0.028)*dusk*front;
  vec3 c = mix(horizon,blue,h);
  vec2 uv = vec2(azimuth,clamp(1.0-(1.570796-asin(ray.y))/2.042035,0.01,0.99));
  vec3 paintedSky = textureLod(sky,uv,0.0).rgb * mix(vec3(0.14,0.22,0.41),skyTint,light);
  float seam = smoothstep(0.0,0.027,abs(azimuth));
  // Mask the disc baked into the old panorama. The disc below follows the sun.
  seam *= 1.0 - smoothstep(0.84,0.99,paintedSky.b)*smoothstep(0.79,0.95,paintedSky.r);
  if (painted) c = mix(c,paintedSky,0.32*seam*smoothstep(0.02,0.45,ray.y));
  vec2 f = ray.xz / max(ray.y+0.17,0.10);
  vec2 flow = vec2(clock*0.00065,clock*0.00022);
  vec4 high = textureLod(relief,f*0.103+flow,0.7);
  float wisps = textureLod(relief,f*0.246+flow*1.6,0.6).r;
  float vapor = (high.r + wisps*0.38) * 0.725;
  float cloud = smoothstep(0.46-0.16*rain,0.76,vapor) * smoothstep(0.025,0.39,ray.y);
  vec3 lining = mix(vec3(0.14,0.19,0.31),vec3(1.0,0.94,0.84) - (vapor-0.54)*0.75,light);
  c = mix(c,lining,cloud*(0.76+0.13*front));
  c = mix(c,fog,rain*0.45);
  c += mix(vec3(0.46,0.61,0.94),vec3(1.0,0.76,0.41),light)
    * (pow(front,16.0)*0.14 + pow(front,120.0)*0.27 + pow(front,2500.0)*0.68
    + smoothstep(0.99945,0.99960,front)) * (1.0-0.62*cloud) * (1.0-rain*0.81);
  if (light < 0.45) {
    vec3 q = ray * 157.0;
    vec3 cell = floor(q);
    float star = fract(sin(dot(cell,vec3(7.351,18.71,21.81)))*654.33);
    float pin = 1.0-smoothstep(0.03,0.23,length(fract(q)-0.5));
    c += step(0.979,star) * pin * (1.0-cloud) * (1.0-rain) * smoothstep(0.0,0.29,ray.y)*(1.0-light*2.2);
  }
  // Distant ranges use a closed circle of samples so the skyline has no seam.
  if (ray.y < 0.31) {
    vec2 bearing = normalize(ray.xz);
    float peaks = textureLod(relief,bearing*0.19,0.0).r;
    float ridges = textureLod(relief,bearing*0.71,0.0).r;
    float crest = 0.047 + peaks*0.14 + ridges*0.065;
    if (biome == 1) crest = mix(crest, floor(crest*29.0)/29.0, 0.66);
    if (biome == 2) crest *= 1.29;
    if (biome == 4) crest = max(0.006,(crest-0.14)*0.94);
    if (biome == 3) crest *= 0.55;
    float slope = (textureLod(relief,bearing*0.19+vec2(0.01,0.0),0.0).r-peaks);
    vec3 far = fog * (0.83+0.10*ridges + 0.21*slope) + vec3(0.005,0.022,0.048);
    if (biome == 2) far += vec3(0.24,0.23,0.20)*light*smoothstep(0.178,0.24,ray.y+0.08*(ridges-0.5));
    c = mix(c,far,1.0-smoothstep(crest-0.002,crest+0.002,ray.y));
    float foothill = min(crest*0.86,0.036 + ridges*0.098);
    if (biome == 4) foothill *= 0.75;
    vec3 ridge = fog * vec3(0.75,0.82,0.86) * (0.87+peaks*0.22+0.14*slope);
    c = mix(c,ridge,1.0-smoothstep(foothill-0.002,foothill+0.002,ray.y));
    c = mix(fog,c,smoothstep(-0.036,0.045,ray.y));
  }
  outColor=vec4(c,1.0);
}`;

