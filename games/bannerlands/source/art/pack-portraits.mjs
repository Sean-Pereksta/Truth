// Move the expensive transparent-gutter scan and crop out of the loading screen.
// The original PNGs are retained as the editable sources and renderer reference.
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {Renderer} from '../../render.js';
import {PAINTED_TROOPS} from '../../painted-troops.js';
import {PAINTED_HEROES} from '../../painted-heroes.js';
const raster=createRequire(import.meta.url)(process.env.LANDS_CANVAS_MODULE||'@napi-rs/canvas');
const base=fileURLToPath(new URL('../../',import.meta.url));
globalThis.Image=raster.Image;
globalThis.document={createElement:()=>raster.createCanvas(1,1)};
const renderer=new Renderer(raster.createCanvas(1,1));
const target=path.join(base,'assets','portraits');
mkdirSync(target,{recursive:true});
const manifest={};
for(const group of ['heroes','troops']){
  const heroes=group==='heroes',defs=heroes?PAINTED_HEROES:PAINTED_TROOPS;
  const paths=Object.fromEntries(Object.entries(defs).map(([id,d])=>[id,path.join(base,d.file)]));
  // Decode only four source PNGs at once to bound temporary pixel storage.
  const ids=Object.keys(defs);
  for(let first=0;first<ids.length;first+=4){
    const batch=ids.slice(first,first+4);
    if(heroes)await renderer.loadPaintedHeroes(paths,batch);
    else await renderer.loadPaintedTroops(paths,batch);
    const rows=heroes?renderer.heroRows:renderer.paintedRows;
    const page=group+'-'+Math.floor(first/4);
    const all=[],records={};
    for(const id of batch){
      const row=rows.get(id);
      records[id]=row.frames.map(({image,width,height,anchorX,anchorY,poleAnchorX,scale,releaseX,releaseHeight})=>{
        const frame=[0,0,width,height,anchorX,anchorY,scale,poleAnchorX,releaseX,releaseHeight];
        while(frame.at(-1)==null)frame.pop();
        all.push({image,frame});
        return frame;
      });
    }
    let x=1,y=1,line=0,w=0;
    for(const {frame} of all.sort((a,b)=>b.frame[3]-a.frame[3])){
      if(x+frame[2]+1>2048){x=1;y+=line+2;line=0;}
      frame[0]=x;frame[1]=y;x+=frame[2]+2;w=Math.max(w,x);line=Math.max(line,frame[3]);
    }
    const atlas=raster.createCanvas(w,y+line+1),ctx=atlas.getContext('2d');
    for(const {image,frame} of all)ctx.drawImage(image,frame[0],frame[1]);
    const bytes=atlas.toBuffer('image/webp',93);
    writeFileSync(path.join(target,page+'.webp'),bytes);
    manifest[page]={src:'assets/portraits/'+page+'.webp',heroes,w,h:atlas.height,records};
    console.log(page,w,atlas.height,bytes.length);
  }
}
const json=JSON.stringify(manifest,(_,v)=>typeof v==='number'?+v.toFixed(5):v).replaceAll('],[' ,'],\n[');
writeFileSync(path.join(base,'portrait-sheets.js'),'// Baked by source/art/pack-portraits.mjs\nexport const portraitSheets='+json+';\n');
