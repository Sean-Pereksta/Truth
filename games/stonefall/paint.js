import * as T from './three.module.js';

// Keep the procedural relief and ambient shade. Only the colour layer is
// streamed. An unavailable sheet leaves the original surface fully usable.
export const floors={
  // [sheet, cell, width and depth of one repeat in world metres, gain]
  harbor:['planking',-1,6.7,4.8,1.04],
  greenwood:['wilds',0,5.23,5.81,.73],
  citadel:['pavement',-1,6.6,6.1,.69],
  gardens:['wilds',0,4.5,4.83,.76],valley:['wilds',1,6.85,6.25,.76],
  forge:['wilds',2,5.1,4.6,.92],frost:['wilds',3,5.21,4.76,.84],
  colosseum:['courts',0,6.23,5.75,.86],village:['courts',1,4.51,4.43,.93],
  oracle:['courts',2,5.15,5.15,.75],bazaar:['courts',3,4.24,4.24,.77]
};

export function paintedTile(page,cell=-1,aniso=4){
  const texture=new T.Texture(),ready={value:0};
  texture.name=page;
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=aniso;
  texture.wrapS=texture.wrapT=cell<0?T.RepeatWrapping:T.MirroredRepeatWrapping;
  let live=true;
  texture.addEventListener('dispose',()=>{live=false;});
  if(typeof document!=='undefined'&&document.createElementNS){
    // Isolate a tile before the GPU creates its mip chain. Otherwise the
    // snowy and volcanic parts of the atlas bleed into each other at range.
    new T.ImageLoader().load(new URL(page+'.webp',import.meta.url).href,image=>{
      if(!live)return;
      if(cell<0)texture.image=image;
      else{
        const tile=document.createElement('canvas');
        const w=tile.width=image.width>>1,h=tile.height=image.height>>1;
        const ctx=tile.getContext('2d');
        if(!ctx)return;
        ctx.drawImage(image,(cell%2)*w+3,(cell>>1)*h+3,w-6,h-6,0,0,w,h);
        texture.image=tile;
      }
      texture.needsUpdate=true;
      ready.value=1;
    });
  }
  return {texture,ready};
}

// All batches of like material in this world share one page. The original
// vertex colours still set the local hue and occlusion at the wall foot.
export function coat(material,kind,bank,aniso){
  const wood=kind==='wood',block=kind==='masonry';
  if(!wood&&!block&&kind!=='stone')return;
  const page=wood?'planking':'limestone';
  if(!bank.has(page))bank.set(page,paintedTile(page,-1,aniso));
  const {texture,ready}=bank.get(page);
  const frequency=wood?new T.Vector2(.374,.525):block?new T.Vector2(.84,.81):new T.Vector2(.117,.125);
  material.underpainting=texture; // Released with the other shared maps in buildWorld.
  material.customProgramCacheKey=()=>kind+'-paint-v1';
  material.onBeforeCompile=shader=>{
    shader.uniforms.wallPaint={value:texture};
    shader.uniforms.coatReady=ready;
    shader.uniforms.coatScale={value:frequency};
    shader.fragmentShader=`
      uniform sampler2D wallPaint;
      uniform float coatReady;
      uniform vec2 coatScale;
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 detail=texture2D(map,vMapUv).rgb;
      vec2 uvBrush=vMapUv*coatScale;
      ${wood?'uvBrush.y+=.25;':''}
      vec3 brush=texture2D(wallPaint,uvBrush).rgb;
      float lightness=dot(brush,vec3(.333,.45,.217));
      ${wood?`
        vec3 pigment=mix(brush*vec3(2.3,8.,14.),vec3(lightness*6.25),.71);
        pigment=vec3(.051)+pigment*(.9+.46*detail);
      `:`
        vec3 pigment=mix(brush*vec3(.88,1.18,1.43),vec3(lightness),.45)*(.73+.38*detail);
      `}
      diffuseColor.rgb*=mix(detail,pigment,coatReady*${wood?'.91':block?'.94':'.73'});
    `);
  };
}
