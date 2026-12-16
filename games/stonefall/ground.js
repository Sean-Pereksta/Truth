import * as T from './three.module.js';
import {floors,paintedTile} from './paint.js';

// Stone and joint colours are in sRGB. Smaller local stone, wider joints and
// more exposed earth distinguish the village from dressed sandstone plazas.
const finishes = {
  citadel:   {stone:[201,180,148], soil:[175,143,101], trim:[49,95,96],    scale:1,    dust:.00, moss:.12},
  harbor:    {stone:[166,160,145], soil:[150,131,102], trim:[41,92,113],   scale:.85,  dust:.06, moss:.30},
  gardens:   {stone:[174,177,143], soil:[122,106,70],  trim:[51,107,83],   scale:.95,  dust:.08, moss:.66},
  greenwood: {stone:[164,153,118], soil:[164,120,75],  trim:[43,96,79],    scale:1.1,  dust:.09, moss:.72},
  colosseum: {stone:[197,160,124], soil:[189,141,92],  trim:[136,60,42],   scale:1.09, dust:.16, moss:.00},
  valley:    {stone:[214,177,123], soil:[223,173,103], trim:[45,94,116],   scale:1.3,  dust:.26, moss:.00},
  village:   {stone:[178,153,122], soil:[155,119,76],  trim:[114,68,48],   scale:.66,  dust:.30, moss:.15},
  forge:     {stone:[131,123,121], soil:[86,74,73],    trim:[100,43,30],   scale:1.23, dust:.12, moss:0},
  oracle:    {stone:[161,169,201], soil:[145,138,158], trim:[69,53,122],   scale:1.15, dust:.01, moss:.13},
  bazaar:    {stone:[207,159,110], soil:[212,155,90],  trim:[142,45,69],   scale:.84,  dust:.19, moss:0},
  frost:     {stone:[139,158,176], soil:[228,237,247], trim:[32,84,136],   scale:1.17, dust:.18, moss:0}
};

function random(seed) {
  return () => (seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296;
}
const clamp = x => Math.min(1,Math.max(0,x));
const lerp = (a,b,t) => a+(b-a)*t;

// Periodic value noise. Interpolate even the last texel back into the first
// lattice column so the same field works for layered stone grain and relief.
function noiseField(n,r) {
  const data = new Float32Array(n*n);
  for(let step=1, weight=.27;step<=n/8;step*=2,weight*=1.09) {
    const count=n/step, lattice=new Float32Array(count*count);
    for(let i=0;i<lattice.length;i++) lattice[i]=(r()-.5)*weight;
    for(let y=0;y<n;y++) {
      const a=Math.floor(y/step)*count, b=(a+count)%lattice.length;
      const t=(y%step)/step, v=t*t*(3-2*t);
      for(let x=0;x<n;x++) {
        const l=Math.floor(x/step), h=(l+1)%count;
        const s=(x%step)/step, u=s*s*(3-2*s);
        data[y*n+x]+=lerp(lerp(lattice[a+l],lattice[a+h],u),lerp(lattice[b+l],lattice[b+h],u),v);
      }
    }
  }
  return data;
}

function texture(data,n,anisotropy) {
  const tex=new T.DataTexture(new Uint8Array(data.buffer),n,n);
  tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;
  tex.anisotropy=anisotropy;
  tex.needsUpdate=true;
  return tex;
}

// RG = tangent-space slope. Keep a tileable dry aggregate in B and gritty
// soil in A. The broad layer controls where each of the two materials shows.
function aggregate(field,n,aniso) {
  const r=random(1501), detail=new Uint8ClampedArray(n*n*4);
  const height=new Float32Array(n*n);
  for(let i=0;i<field.length;i++) {
    const f=field[i], grain=r()-.5, pits=clamp((-f-.24)*5);
    const pore=clamp((r()-.945+pits*.055)*18);
    const shard=clamp((r()-.94)*21);
    height[i]=f*.48+grain*.09-pore*.39+shard*.24;
    detail[i*4+2]=128+f*66+grain*31-pits*20-pore*68+shard*41;
    detail[i*4+3]=124+f*34+grain*52-pore*32+shard*75;
  }
  for(let i=0;i<height.length;i++) {
    const row=i-i%n;
    detail[i*4]=128+148*(height[row+(i+n-1)%n]-height[row+(i+1)%n]);
    detail[i*4+1]=128+148*(height[(i+height.length-n)%height.length]-height[(i+n)%height.length]);
  }
  const tex=texture(detail,n,aniso);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  return tex;
}

// Accumulate the strongest nearby occluder instead of multiplying shadows
// from adjacent pieces of masonry. Gates and other moving objects stay clear.
function shadeMap(map,n,bakeSun,sunset) {
  const shade=new Float32Array(n*n), density=n/map.size;
  const dx=-19/(sunset?12:31), dz=23/(sunset?12:31);
  for(const {x,z,w,d,h,base=0,station,destructible} of map.blocks) {
    if(station!=null||destructible) continue;
    const x0=n/2+(x-w/2)*density, x1=x0+w*density;
    const y0=n/2-(z+d/2)*density, y1=y0+d*density;
    const extent=(base ? 1.4 : 1.03)*density;
    const power=base ? .22 : .54;
    for(let j=Math.max(0,Math.floor(y0-extent));j<Math.min(n,y1+extent);j++) {
      const dy=Math.max(0,y0-j-.5,j+.5-y1);
      for(let i=Math.max(0,Math.floor(x0-extent));i<Math.min(n,x1+extent);i++) {
        const dx=Math.max(0,x0-i-.5,i+.5-x1);
        const f=clamp(1-Math.sqrt(dx*dx+dy*dy)/extent);
        shade[j*n+i]=Math.max(shade[j*n+i],power*f*f);
      }
    }
    if(!bakeSun) continue;
    for(let j=Math.max(0,Math.floor(y0-dz*density*h));j<Math.min(n,y1-dz*density*base);j++) {
      const start=x0+dx*Math.min(h*density,(y1-j)/dz);
      const end=x1+dx*Math.max(base*density,(y0-j)/dz);
      for(let i=Math.max(0,Math.floor(start));i<Math.min(n,end);i++) {
        shade[j*n+i]=Math.max(shade[j*n+i],.235);
      }
    }
  }
  return shade;
}

const ivory=[234,208,155], copper=[163,90,51], gold=[222,158,70], slate=[66,60,54];

// Set the compass rose in rings of individual pieces of cut stone. The two
// halves of each point use differently coloured tesserae like a real inlay.
function mosaic(radius,angle,trim,id) {
  const spoke=angle*16, side=spoke-Math.round(spoke);
  const reach=Math.round(spoke)%2 ? 2.01 : 3.06;
  if(radius>3.65 || radius>3.11 && radius<3.19 || radius<.2) return gold;
  if(radius>3.54 || radius>3.04 && radius<3.23 || radius<.49 && radius>.40) return slate;
  if(radius>3.23) {
    const key=angle*48;
    const diamond=Math.abs(key-Math.round(key))*2+Math.abs(radius-3.39)*6.3;
    return diamond<.82 ? (Math.round(key)%2 ? ivory : gold) : trim;
  }
  if(radius<.40) return copper;
  // A crescent, six-arm ice crystal, interwoven petals and toothed wheel.
  if(id==='oracle'){
    const x=radius*Math.cos(angle*2*Math.PI), z=radius*Math.sin(angle*2*Math.PI);
    if((x+.23)**2+z*z<4.75 && (x-.57)**2+(z-.44)**2>3.86)return ivory;
    return Math.abs(radius-2.75)<.05 || (radius>2.37 && Math.abs(side)<.095) ? gold : trim;
  }
  if(id==='frost'){
    const a=(angle*6-Math.round(angle*6))*Math.PI/3;
    const x=radius*Math.cos(a),z=radius*Math.abs(Math.sin(a));
    return z<.11 || Math.abs(x-z-1.39)<.14 && z<.76 || Math.abs(x-z-2)<.14 && z<.49 ? ivory : trim;
  }
  if(id==='bazaar'){
    const petal=radius-1.97, t=Math.cos(angle*16*Math.PI);
    return Math.abs(petal-.87*t)<.14 ? gold : Math.abs(petal+.87*t)<.14 ? ivory : trim;
  }
  if(id==='forge'){
    const tooth=radius<2.42 || Math.abs(side)<.26;
    return tooth && (radius>1.96 || Math.abs(side)<.12) ? copper : radius<.9 ? gold : slate;
  }
  if(Math.abs(side)<.48*(reach-radius)/(reach-.43)) return side<0 ? gold : ivory;
  return radius<1.02 ? copper : trim;
}

// Collect loose stone in small pockets of debris. Bake the domed surface and
// the darker rim below it so the gravel catches the light without new meshes.
function gravel(n,metres,shade,color,height,r) {
  for(let group=0;group<2300;group++) {
    const cx=Math.floor(r()*n), cy=Math.floor(r()*n), k=cy*n+cx;
    if(r()>.045+shade[k]+color[k*4+3]/400) continue;
    const pieces=2+r()*10;
    for(let p=0;p<pieces;p++) {
      const x=cx+(r()-.5)*.72/metres, y=cy+(r()-.5)*.52/metres;
      const radius=(.024+r()**3*.068)/metres;
      if(radius<.65) continue;
      const angle=r()*Math.PI, ratio=1+r()*.74, tint=.63+r()*.71;
      const c=Math.cos(angle)/radius, s=Math.sin(angle)/radius, reach=1.42*radius;
      for(let j=Math.max(0,Math.floor(y-reach));j<Math.min(n,y+reach);j++) {
        for(let i=Math.max(0,Math.floor(x-reach));i<Math.min(n,x+reach);i++) {
          const u=(i-x)*c+(j-y)*s, v=((j-y)*c-(i-x)*s)*ratio;
          const d=u*u+v*v, h=j*n+i;
          if(d>2) continue;
          const cap=clamp((1-d)*2.2), f=lerp(.61+.39*clamp(d-1),tint,cap);
          for(let a=0;a<3;a++) color[h*4+a]*=f;
          height[h]+=.48*radius*metres*Math.sqrt(clamp(1-d));
        }
      }
    }
  }
}

// This is the unique world-sized layer. DataTexture starts in the lower
// left, and a plane rotated about X maps increasing V to decreasing world Z.
function paving(map,options,n,field,length,low,aniso) {
  const {stone,soil,trim,scale,dust,moss}=finishes[map.id] || finishes.citadel;
  const rain=options.weather==='rain'||options.weather==='storm';
  const sand=options.weather==='sand';
  const damp=rain ? .94 : map.id==='harbor' ? .34 : options.weather==='fog' ? .2 : 0;
  const shade=shadeMap(map,n,low,options.timeOfDay==='sunset');
  const color=new Uint8ClampedArray(n*n*4), normals=new Uint8ClampedArray(n*n*4);
  const height=new Float32Array(n*n);
  const r=random(73+Math.floor(100*scale)), metres=map.size/n, mask=length-1;
  const dock=map.id==='harbor',forest=map.id==='greenwood';
  const boards=Array.from({length:192},(_,i)=>Math.sin(i*41.31)*.113);
  // Stagger and skew the courses. Each slab has its own mineral colour,
  // edge damage, cross-fracture slope and occasional branching fissure.
  const rows=[];
  for(let y=0;y<map.size/scale+5;y++) {
    const row={offset:r()*1.6,width:1.05+r()*.62,slabs:[]};
    for(let x=0;x<map.size/scale+6;x++) {
      row.slabs.push({shift:r()*.38, tint:r()-.5, warm:r()-.5,
        chip:r()**3, crack:r()<.23 ? r()*.56+.22 : -2, slope:r()-.5});
    }
    rows.push(row);
  }
  for(let j=0;j<n;j++) {
    const z=(n/2-j-.5)*metres;
    // Two woodland trails fork below the cabins and loop round to the
    // side gates. The road through the main arch joins a cobbled courtyard.
    const fork=forest?24-20*clamp((z-9)/26)+1.2*Math.sin(.22*z):0;
    const bend=forest?1.4*Math.sin(.19*(z+12)):0;
    for(let i=0;i<n;i++) {
      const k=j*n+i, off=k*4, x=(i+.5-n/2)*metres;
      const f=field[(j&mask)*length+(i&mask)];
      const g=field[((i+3*j)&mask)*length+((j-2*i)&mask)];
      const soilNoise=field[((j+91)&mask)*length+((i+83)&mask)];
      const grit=r()-.5;
      if(forest && (z>-12||z<-32||Math.abs(x)>24) && x*x+z*z>14.1){
        const lateral=Math.abs(x), side=Math.abs(lateral-fork);
        const path=Math.min(Math.abs(x-bend)*.76,side,Math.abs(z+22),Math.abs(z-18)*1.23);
        const turf=clamp((path-1.25+f*2.6+soilNoise*2.1+g*.6)*.87);
        const moss=clamp(.46+f*1.9+soilNoise+.38*g);
        const litter=clamp((grit-.36+g*.19+soilNoise*.11)*8)*turf;
        const shadow=clamp(.18-soilNoise*.55+.23*g+.14*f)*turf;
        const tone=(1-shade[k])*(1-shadow*.36)*(1+g*.22+grit*.21+f*.25);
        color[off]=tone*(lerp(soil[0],74+57*moss,turf)+78*litter);
        color[off+1]=tone*(lerp(soil[1],97+47*moss,turf)+16*litter);
        color[off+2]=tone*lerp(soil[2],54+22*moss,turf);
        color[off+3]=255*(1-turf);
        height[k]=f*.024+g*.012+grit*.009+.02*litter+turf*.036;
        normals[off+2]=255*turf*(1-shade[k]);
        normals[off+3]=255*clamp(.84+f*.18+grit*.15-damp*.3);
        continue;
      }
      if(dock&&x*x+z*z>14.1){
        // Stagger broad cut planks. Each course has its own tone, bowed
        // grain, chamfered seams, and paired hand-forged nail heads.
        const line=(32+z)*2.5,course=Math.floor(line),v=line-course;
        const u=(x+34+course%3*1.6)/4.8,run=u-Math.floor(u);
        const end=Math.min(run,1-run)*4.8;
        const dist=Math.min(.4*Math.min(v,1-v),end);
        const bevel=clamp((.054-dist)/.054);
        const seam=clamp(.48+(.013-dist+g*.01)/metres);
        const nail=Math.hypot(end-.102,.4*(Math.abs(v-.5)-.267));
        const rivet=clamp(.5+(.029-nail)/metres);
        const knot=Math.sin(5*u+course)*.04+.045*f;
        const grain=Math.sin((v+knot+soilNoise*.085)*43);
        const pigment=.92+boards[course]+boards[(course*13+Math.floor(u))%192]*.57;
        const pool=clamp(damp*(.68+soilNoise*1.95+f*.34));
        const tone=(pigment+f*.26+grain*.042+grit*.097+.19*bevel)*(1-shade[k])*(1-.89*seam)*(1-pool*.25);
        color[off]=lerp(159*tone,76,rivet);
        color[off+1]=lerp((92+10*g)*tone,63,rivet);
        color[off+2]=lerp((63+14*f)*tone,61,rivet);
        color[off+3]=0;
        height[k]=.011*boards[course]+.004*f+.0025*grain-.014*seam-.009*bevel+.018*rivet;
        normals[off+2]=255*(1-shade[k]);
        normals[off+3]=255*clamp(.66+f*.19+seam*.2-.54*pool);
        continue;
      }
      const rowY=(map.size/2+z+.045*f+.013*g)/scale+2;
      const row=rows[Math.floor(rowY)], v=rowY%1;
      const col=((map.size/2+x+.054*soilNoise+.018*g)/scale+row.offset)/row.width+2;
      let cell=Math.floor(col);
      if(col-cell<row.slabs[cell].shift) cell--;
      const slab=row.slabs[cell];
      const u=col-cell-slab.shift;
      const du=Math.min(u,1+row.slabs[cell+1].shift-slab.shift-u)*row.width;
      const dv=Math.min(v,1-v);
      const rough=.022+slab.chip*.052;
      let edge=Math.min(du,dv,(du+dv-rough)*.71)*scale+rough*g+.012*grit;
      let miner=1+slab.tint*.23+f*.21+g*.10+grit*.078;
      let surface=stone, warm=slab.warm*14;
      const distSq=x*x+z*z, inlay=distSq<3.75*3.75;
      if(inlay) {
        const radius=Math.sqrt(distSq)+.014*f;
        const angle=Math.atan2(x,z)/(2*Math.PI)+.5;
        const band=radius*8, pieces=8*Math.max(1,Math.floor(band*.78));
        const arc=angle*pieces+.5*(Math.floor(band)%2);
        edge=Math.min(Math.abs(band-Math.round(band)),Math.abs(arc-Math.round(arc)))*.21+.018*g;
        const chip=field[(Math.floor(band)*length)+(Math.floor(arc*3)&mask)];
        miner=1+f*.19+grit*.1+chip*.38;
        warm=0;
        surface=mosaic(radius,angle,trim,map.id);
      } else {
        // Paired stone borders guide players around the outer circuit.
        // Bake them into the paving so they wear and shade with it.
        const axis=Math.max(Math.abs(x),Math.abs(z)),depth=map.size*.5-axis;
        const offset=Math.min(Math.abs(depth-.94),Math.abs(depth-9.5));
        if(offset<.34) {
          const unit=Math.min(Math.abs(x),Math.abs(z))/.88;
          const diamond=Math.abs(unit-Math.round(unit))*2+offset*4.2;
          surface=offset>.29 ? slate : offset>.22 ? ivory : diamond<.68 ? gold : trim;
          edge=Math.min(edge,Math.abs(offset-.22)+.02*f);
          warm=0;
        }
      }
      const fault=u-slab.crack-slab.slope*(v-.5)+.19*g+.12*f;
      const crack=Math.min(Math.abs(fault),v>.58 ? Math.abs(fault+.54*(v-.58)) : 1)*scale;
      const joint=clamp(.5+(.014-edge)/metres);
      const split=clamp(.5+(.004-crack)/metres);
      const bevel=clamp((.071-edge)/.063);
      const fracture=Math.max(joint,split*.83);
      const wear=soilNoise*.56+g*.17+shade[k]*.68+dust+(sand?.23:0);
      const coverage=clamp((wear-.25)*3.8+bevel*.44)*(inlay?.36:1);
      const wet=clamp(damp*(.65+soilNoise*2.1-g*.25+bevel*.32));
      const lichen=clamp(moss*(.18+shade[k]*2.8+f*2+bevel*1.9)-.24);
      const pebble=coverage*clamp((grit-.4)*12);
      const dark=(1-shade[k])*(1-wet*.23)*(1-fracture*(.45-coverage*.29)-bevel*.12);
      miner+=bevel*(1-joint)*.19;
      const dirt=1+f*.28+grit*.2+pebble*.16;
      const stain=.74+g*.46+grit*.17;
      color[off]=dark*lerp(lerp(surface[0]*miner+warm,soil[0]*dirt,coverage),111*stain,lichen);
      color[off+1]=dark*lerp(lerp(surface[1]*miner,soil[1]*dirt,coverage),124*stain,lichen);
      color[off+2]=dark*lerp(lerp(surface[2]*miner-warm,soil[2]*dirt,coverage),63*stain,lichen);
      color[off+3]=255*coverage;
      height[k]=f*.012+g*.006+pebble*.022
        +((inlay ? .006 : slab.tint*.023)-.026*fracture-.012*bevel)*(1-coverage*.72);
      normals[off+2]=inlay||surface!==stone||forest?0:255*(1-shade[k]);
      normals[off+3]=255*clamp(.77+f*.18+coverage*.16+lichen*.12-wet*.61);
    }
  }
  gravel(n,metres,shade,color,height,r);
  // Central differences in metres keep the same bevel at each quality level.
  for(let i=0;i<height.length;i++) {
    const x=height[i%n ? i-1 : i]-height[(i+1)%n ? i+1 : i];
    const y=(height[i-n]??height[i])-(height[i+n]??height[i]);
    const z=2*metres, unit=127/Math.sqrt(x*x+y*y+z*z);
    normals[i*4]=128+x*unit;
    normals[i*4+1]=128+y*unit;
    // B stores contact shade and a zero mask on the mosaic and inlays.
    // The missing normal component is reconstructed in the fragment shader.
  }
  const mapColor=texture(color,n,aniso);
  mapColor.colorSpace=T.SRGBColorSpace;
  return {map:mapColor,normalMap:texture(normals,n,aniso)};
}

export function groundMaterial(map,quality='high',options={}) {
  const low=quality==='low', n=({low:768,medium:1024,high:1536,ultra:2048})[quality] || 1024;
  const length=low ? 256 : 512, aniso=low ? 2 : 8;
  const field=noiseField(length,random(915));
  const maps=paving(map,options,n,field,length,low,aniso);
  const detail=aggregate(field,length,aniso);
  const material=low ? new T.MeshLambertMaterial(maps) : new T.MeshStandardMaterial(maps);
  const [page,cell,sx,sy,gain]=floors[map.id]||floors.citadel;
  const {texture:tile,ready}=paintedTile(page,cell,aniso);
  const scale=new T.Vector2(map.size/sx,map.size/sy);
  const dock=map.id==='harbor',forge=map.id==='forge';
  const organic=['gardens','valley','frost','forge','village','colosseum','greenwood'].includes(map.id);
  material.name='Dressed stone and compass mosaic';
  material.customProgramCacheKey=()=>map.id+'-paving-'+quality+'-'+options.weather;
  material.addEventListener('dispose',()=>{detail.dispose();tile.dispose();});
  material.onBeforeCompile=shader=>{
    shader.uniforms.aggregateMap={value:detail};
    shader.uniforms.terrainPage={value:tile};
    shader.uniforms.terrainReady=ready;
    shader.uniforms.terrainScale={value:scale};
    shader.uniforms.terrainGain={value:gain};
    shader.fragmentShader=`
      uniform sampler2D aggregateMap,terrainPage;
      uniform float terrainReady,terrainGain;
      uniform vec2 terrainScale;
    `+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec4 stone=texture2D(map,vMapUv);
        vec4 relief=texture2D(normalMap,vNormalMapUv);
        vec4 mineral=texture2D(aggregateMap,vMapUv*35.0);
        float grain=mix(mineral.b,mineral.a,stone.a);
        vec2 uvStone=(vMapUv-.5)*terrainScale;
        ${dock?`
          // Stagger the nails, keeping the rows aligned with deck normals.
          uvStone.y-=32./4.8;
          uvStone.x+=floor(uvStone.y)*.351;
        `:organic?`
          uvStone+=.046*sin(uvStone.yx*3.17+uvStone.xy*1.04);
        `:''}
        vec3 tile=texture2D(terrainPage,uvStone).rgb;
        vec3 oldFloor=stone.rgb*(.54+.92*grain);
        float usePaint=terrainReady*smoothstep(.035,.38,relief.b);
        float stain=relief.b*relief.b*(.79+.42*grain);
        float wetness=.66+.34*smoothstep(.12,.66,relief.a);
        ${dock?'tile=mix(tile,vec3(dot(tile,vec3(.4,.4,.2))),.27)*vec3(.88,1.15,1.32);':''}
        vec3 handPaint=tile*(terrainGain*stain*wetness);
        diffuseColor.rgb*=mix(oldFloor,handPaint,usePaint*${dock?'.93':map.id==='greenwood'?'.32':'.865'});
        ${forge?'totalEmissiveRadiance+=tile*usePaint*1.1*smoothstep(.28,.59,tile.r-tile.g);':''}
      `)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor = roughness * relief.a;')
      .replace('#include <normal_fragment_maps>',`
        vec2 slopes=(relief.xy*2.-1.)*(1.-.68*usePaint);
        vec3 mapN=vec3(slopes,sqrt(max(.04,1.-dot(slopes,slopes))));
        mapN.xy += (mineral.rg*2.0-1.0)*relief.a*(1.-.69*usePaint);
        normal=normalize(tbn * mapN);
      `);
  };
  return material;
}
