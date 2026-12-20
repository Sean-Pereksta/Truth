import * as T from './three.module.js';
import {CELL,EDGE,HEIGHTS,BALLROOM,floorOf} from './forsaken.js';

const storey=HEIGHTS[1]-HEIGHTS[0];
const clamp=x=>Math.max(0,Math.min(1,x));

// Fixed stone can shade a corridor. Leave dynamic doors out of the bake
// so the opened gates never keep a black silhouette.
function solidCells(map){
  const walls=HEIGHTS.map(()=>new Uint8Array(225));
  for(const b of map.blocks){
    if(b.kind!=='ashlar')continue;
    const row=Math.round(7+b.z/CELL),left=Math.round((EDGE+b.x-b.w/2)/CELL);
    walls[b.floor].fill(1,row*15+left,row*15+left+Math.round(b.w/CELL));
  }
  return walls;
}

function blocked(cells,x,z){
  const c=Math.floor((x+EDGE)/CELL),r=Math.floor((z+EDGE)/CELL);
  return c>=0&&c<15&&r>=0&&r<15&&cells[r*15+c];
}

function visible(cells,x,z,u,v){
  const steps=Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-z))/.42);
  for(let i=1;i<steps;i++){
    if(blocked(cells,x+(u-x)*i/steps,z+(v-z)*i/steps))return false;
  }
  return true;
}

// One RGB indirect light field with ambient occlusion in alpha. Each slab
// owns a separate slice range. Clamping to a storey keeps an upstairs
// torch from shining through the ceiling, even at the ladder wells.
export function bakeKeepLight(map,sources,low){
  const samples=low?4:8,n=15*samples,h=2*samples,step=CELL/samples;
  const walls=solidCells(map),plane=n*n;
  const data=new Uint8ClampedArray(plane*h*HEIGHTS.length*4);
  const tone=new T.Color();
  for(let f=0;f<HEIGHTS.length;f++){
    const cells=walls[f];
    const local=sources.filter(p=>floorOf(p.y)===f&&p.y>=HEIGHTS[f]-1).map(p=>{
      const color=tone.set(p.color??(p.f===1?0x5acbff:0xff8138));
      return {...p,red:color.r,green:color.g,blue:color.b};
    });
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const x=(i+.5)*step-EDGE,z=(j+.5)*step-EDGE;
      // Empty voxels inside stone contribute no light at the edges.
      if(blocked(cells,x,z))continue;
      const base=(i+n*j+plane*h*f)*4;
      const a=(i%samples+.5)*step,b=(j%samples+.5)*step;
      const shadow=(blocked(cells,x-CELL,z)?Math.exp(-a*2.7):0)
        +(blocked(cells,x+CELL,z)?Math.exp((a-CELL)*2.7):0)
        +(blocked(cells,x,z-CELL)?Math.exp(-b*2.7):0)
        +(blocked(cells,x,z+CELL)?Math.exp((b-CELL)*2.7):0);
      for(let k=0;k<h;k++){
        const y=(k+.5)*storey/h;
        const corner=Math.exp(-2.8*y)+(f===BALLROOM?0:Math.exp(-2.2*Math.abs(6.5-y)));
        data[base+4*plane*k+3]=255*(1-.39*shadow-.26*corner);
      }
      for(const p of local){
        const d=(x-p.x)**2+(z-p.z)**2;
        if(d>=25||!visible(cells,x,z,p.x,p.z))continue;
        for(let k=0;k<h;k++){
          const dist=d+(HEIGHTS[f]+(k+.5)*storey/h-p.y)**2;
          if(dist>=25)continue;
          const light=(p.rack?90:245)*(1-dist/25)**2/(1+.32*dist);
          const offset=base+4*plane*k;
          data[offset]+=p.red*light;
          data[offset+1]+=p.green*light;
          data[offset+2]+=p.blue*light;
        }
      }
    }
  }
  const field=new T.Data3DTexture(new Uint8Array(data.buffer),n,n,h*HEIGHTS.length);
  field.name='Citadel indirect light';
  field.minFilter=field.magFilter=T.LinearFilter;
  field.needsUpdate=true;
  return {field,walls,h};
}

function lightMaterial(mat,field,h,joints){
  const previous=mat.onBeforeCompile,cache=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>cache+'-keep-lit'+(joints?'-cut':'');
  mat.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer);
    shader.uniforms.keepField={value:field};
    shader.uniforms.keepBounds={value:new T.Vector4(1/(2*EDGE),HEIGHTS[0],1/storey,.5/h)};
    shader.vertexShader='varying vec3 vKeepPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      vKeepPoint=(modelMatrix*vec4(transformed,1.)).xyz;
      #include <project_vertex>`);
    shader.fragmentShader=`
      uniform highp sampler3D keepField;
      uniform vec4 keepBounds;
      varying vec3 vKeepPoint;
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 worldN=inverseTransformDirection(normal,viewMatrix);
      // Bias the sample into the air, away from the solid side of a wall.
      vec3 probe=vKeepPoint+worldN*float(${(CELL*2/h*.76).toFixed(4)});
      float level=(probe.y-keepBounds.y)*keepBounds.z;
      vec2 uvKeep=probe.xz*keepBounds.x+.5;
      float sideKeep=max(abs(uvKeep.x-.5),abs(uvKeep.y-.5));
      float blendKeep=(1.-smoothstep(.482,.5,sideKeep))*smoothstep(-.09,0.,level)
                    *(1.-smoothstep(3.68,3.98,level));
      float floorKeep=floor(level);
      float liftKeep=clamp(fract(level),keepBounds.w,1.-keepBounds.w);
      vec4 room=texture(keepField,vec3(uvKeep,(floorKeep+liftKeep)*.25));
      vec3 indirect=room.rgb*(vec3(.048)+diffuseColor.rgb*1.12);
      vec3 contact=outgoingLight*mix(.49,1.,room.a)+indirect;
      outgoingLight=mix(outgoingLight,contact,blendKeep);
      #include <opaque_fragment>`);
    if(joints){
      // Antialias the mortar and bevel in world units. Noise comes from
      // the same grain that drives the roughness, so chips stay attached.
      shader.vertexShader='attribute vec4 jointMM; varying vec4 vEdges;\n'+shader.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n vEdges=jointMM;');
      shader.fragmentShader='varying vec4 vEdges;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 nearest=min(vEdges.xy,vEdges.zw);
        float seam=min(nearest.x,nearest.y);
        float pixel=max(1.,fwidth(seam));
        float wear=clamp((.72-sampledDiffuseColor.g)*28.,-4.,10.);
        float chipped=seam-wear;
        float join=smoothstep(5.-pixel*.5,8.+pixel*.5,chipped);
        float rim=smoothstep(7.,15.,chipped)*(1.-smoothstep(16.,32.,chipped));
        float top=min(vEdges.w,vEdges.x)<min(vEdges.y,vEdges.z)?1.25:.68;
        float shade=mix(.24,1.,join)*mix(1.,top,rim);
        outgoingLight*=mix(1.,shade,1.-smoothstep(14.,64.,pixel));
        #include <opaque_fragment>`);
    }
  };
}

// Apply the same fine mineral grain to self-lit glass and enamel. Project
// from the world so adjacent facets meet without stretched texture seams.
function glaze(material,grain){
  material.customProgramCacheKey=()=>'keep-glaze';
  material.onBeforeCompile=shader=>{
    shader.uniforms.keepGrain={value:grain};
    shader.vertexShader='varying vec2 vGlaze;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      vec3 ptGlaze=(modelMatrix*vec4(transformed,1.)).xyz;
      vGlaze=vec2(ptGlaze.x+.89*ptGlaze.z,ptGlaze.y-.4*ptGlaze.z);
      #include <project_vertex>`);
    shader.fragmentShader='varying vec2 vGlaze; uniform sampler2D keepGrain;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        float mineral=texture2D(keepGrain,vGlaze*.53).g;
        outgoingLight*=.56+.53*mineral;
        #include <opaque_fragment>`);
  };
}

export function keepLighting(root,map,sources,lights,low){
  const {field,walls,h}=bakeKeepLight(map,sources,low);
  const materials=new Map(),glass=new Set();
  let grain;
  root.traverse(o=>{
    const m=o.material;
    if(m?.name==='stone')grain=m.map;
    if(m?.isMeshBasicMaterial&&m.vertexColors&&!m.map&&!m.transparent)glass.add(m);
    if(m&&(m.isMeshStandardMaterial||m.isMeshPhongMaterial||m.isMeshLambertMaterial))materials.set(m,!!o.geometry.getAttribute('jointMM'));
  });
  for(const [m,joints] of materials)lightMaterial(m,field,h,joints);
  for(const m of glass)glaze(m,grain);
  const candidates=[];
  return {
    frame({x,y,z},clock){
      candidates.length=0;
      const f=floorOf(y),outside=Math.max(Math.abs(x),Math.abs(z))>EDGE;
      for(const p of sources){
        const d=(x-p.x)**2+(y-p.y)**2+(z-p.z)**2;
        if(d>=100||(!outside&&(f!==floorOf(p.y)||!visible(walls[f],x,z,p.x,p.z))))continue;
        p.d=d;candidates.push(p);
      }
      candidates.sort((a,b)=>a.d-b.d);
      // Fade near a tie instead of popping a full-strength highlight as
      // two lights exchange places. The indirect field stays constant.
      const limit=candidates[lights.length]?.d??100;
      lights.forEach((l,i)=>{
        const p=candidates[i];
        if(!p){l.intensity=0;return;}
        l.position.set(p.x,p.y+.3,p.z);l.updateMatrixWorld();
        l.color.set(p.color??(p.f===1?0x53dcff:0xff822e));
        const power=p.rack?2.7:p.color?11:12+1.4*Math.sin(clock*8+p.x)+.8*Math.sin(clock*15+p.z);
        l.intensity=power*clamp((limit-p.d)/7)*(1-p.d/100);
      });
    },
    dispose(){field.dispose();}
  };
}
