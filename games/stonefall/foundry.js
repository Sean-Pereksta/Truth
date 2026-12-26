import * as T from './three.module.js';

// The channels sit below the playable floor. The level iron grids carry
// the old ground routes, including the arena objectives and undead shops.
const banks=[-24,-20,-10.6,-7.4,7.4,10.6,20,24];
export function onGrating(x){
  const u=Math.abs(x);
  return u>=7.4&&u<=10.6 || u>=20&&u<=24;
}

export function foundryFloor(size){
  const cuts=[-size/2,...banks,size/2], n=cuts.length;
  const floor=new T.PlaneGeometry(size,size,n-1);
  const {position,uv}=floor.attributes,faces=[];
  for(let i=0;i<n;i++){
    // Keep the uncut map UVs so the compass and contact shadows stay put.
    for(const j of [i,i+n]){
      position.setX(j,cuts[i]);
      uv.setX(j,cuts[i]/size+.5);
    }
    if(i%2===0)faces.push(i,i+n,i+1,i+n,i+n+1,i+1);
  }
  floor.setIndex(faces);
  return floor;
}

// Bake a periodic field once. Hardware filtering supplies the two levels
// of flowing crust detail without per-fragment procedural noise loops.
function slagTexture(random){
  const size=128,data=new Uint8Array(size*size);
  for(let i=0;i<data.length;i++)data[i]=random()*256;
  const texture=new T.DataTexture(data,size,size,T.RedFormat);
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.needsUpdate=true;
  return texture;
}

export function foundry({root,batch,metal,distant,edge,random,low,lamps}){
  const clock={value:0};
  const melt=new T.MeshBasicMaterial({map:slagTexture(random),side:T.DoubleSide});
  melt.name='Foundry channels';
  melt.onBeforeCompile=shader=>{
    shader.uniforms.flowClock=clock;
    shader.fragmentShader='uniform float flowClock;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec2 p=vMapUv;
        float t=flowClock;
        float wave=sin(3.7*p.x+1.32*p.y-t*1.8);
        p.y-=t*.82;
        float crust=texture2D(map,(p*vec2(2.9,1.28)+wave*.21)/128.).r;
        float ripples=texture2D(map,(p*vec2(8.4,4.3)+vec2(t*.35,crust))/128.).r;
        float heat=.68*crust+.32*ripples;
        vec3 color=mix(vec3(.11,.014,.018),vec3(1.52,.105,.008),smoothstep(.14,.48,heat));
        color+=vec3(1.2,.86,.09)*smoothstep(.53,.87,heat);
        diffuseColor.rgb=color;
      `);
  };
  const lava=batch(melt);
  const iron=0x55464a, brass=0xcf864b, dark=0x33252b;
  for(let i=0;i<banks.length;i+=2){
    const a=banks[i],b=banks[i+1],x=(a+b)/2,w=b-a;
    const z=Math.sign(x)*edge;
    lava.face([a,-.92,-z],[b,-.92,-z],[b,-.92,z],[a,-.92,z],0xffffff,w,2*edge,a);
    // Warm the ironwork via the static light volume, with no point lights.
    if(!low)for(let k=1-edge;k<edge;k+=2)lamps.push({x,y:-.48,z:k,k:1.38});
    for(const u of [a,b]){
      metal.box(u,-1,0,.09,1,2*edge,dark);
      metal.box(u,.001,0,.144,.034,2*edge,brass);
      metal.box((u+x)/2,-.135,0,.072,.127,2*edge,iron);
    }
    metal.box(x,-.18,0,.092,.17,2*edge,iron);
    // Straight slats are batched with existing metalwork. No per-bar meshes.
    const pitch=low?.5:.4;
    for(let j=0;j<2*edge/pitch;j++){
      const u=-edge+j*pitch;
      const girder=j%8===0;
      if(girder)metal.box(x,-.28,u,w,.28,.24,brass);
      else metal.face([a,-.004,u+.034],[b,-.004,u+.034],[b,-.004,u-.034],[a,-.004,u-.034],iron,w,.068);
    }
    for(const s of [-1,1]){
      const end=s*edge;
      metal.box(x,-1,end,w,1,.12,iron);
      // Pour from the kiln mouths on the back wall, outside the collision rim.
      if(Math.abs(x)>12)continue;
      const p=(u,y)=>[x+u,y,end-s*.095];
      lava.face(p(-.44,6.3),p(.44,6.3),p(.65,-.92),p(-.65,-.92),0xffffff,1,7.22,x);
      distant.box(x,6.25,end,2,.42,1.2,iron);
      distant.box(x,6.16,end,1.6,.12,1.3,brass);
      for(const d of [-1,1])distant.box(x+d*.79,0,end,.33,6.25,.95,dark);
    }
  }
  const streams=lava.finish(root,false);
  streams.renderOrder=5;

  // Drop hammers beyond the side walls. Both presses share a single
  // moving mesh; their gantries and anvils stay in the skyline batch.
  const press=batch(new T.MeshLambertMaterial({vertexColors:true}));
  for(const s of [-1,1]){
    const x=s*(edge+5);
    distant.box(x,0,0,6,5,9,dark,.86);
    distant.box(x,5,0,5,.32,7,brass);
    for(const side of [-1,1]){
      distant.box(x,0,side*5,2.6,14,1.6,iron);
      distant.box(x,12.6,side*5,3,.32,2,brass);
    }
    distant.box(x,13,0,3.5,1.8,12.5,dark);
    press.box(x,5.32,0,4,2.55,5.6,iron);
    press.box(x,5.57,0,4.08,.38,5.68,brass);
    press.box(x,7.87,0,1.3,6,1.3,dark);
  }
  const hammers=press.finish(root,false);
  hammers.name='Drop hammers';
  return t=>{
    clock.value=t;
    const phase=(t*.34)%1;
    hammers.position.y=phase<.66?3.8*(1-Math.cos(phase*4.76))*.5:
      3.8*Math.max(0,1-((phase-.66)/.15)**2);
  };
}
