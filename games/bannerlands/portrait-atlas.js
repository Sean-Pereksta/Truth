// Portraits, planted standards and fallback combat frames share a compact
// atlas. Avoid scanning or allocating a separate canvas for every pose at boot.
import {portraitSheets} from './portrait-sheets.js';
import {PAINTED_HEROES} from './painted-heroes.js';
import {PAINTED_TROOPS} from './painted-troops.js';
import {queueArtwork} from './asset-loader.js';

function frame(image,record){
  const [x,y,width,height,anchorX,anchorY,scale,poleAnchorX,releaseX,releaseHeight]=record;
  if(x<0||y<0||width<=0||height<=0||x+width>image.width||y+height>image.height||
    ![width,height,anchorX,anchorY,scale].every(Number.isFinite))throw Error('Invalid portrait frame');
  let crop;
  return {left:0,top:0,width,height,anchorX,anchorY,scale,poleAnchorX,poleAnchorY:height,releaseX,releaseHeight,
    get image(){
      if(!crop){
        crop=document.createElement('canvas');
        crop.width=width;crop.height=height;
        crop.getContext('2d').drawImage(image,x,y,width,height,0,0,width,height);
      }
      return crop;
    }};
}

export async function loadPortraitAtlas(heroes){
  const definitions=heroes?PAINTED_HEROES:PAINTED_TROOPS,rows=new Map();
  const pages=Object.values(portraitSheets).filter(p=>p.heroes===heroes);
  await Promise.all(pages.map(async page=>{
    const image=await new Promise((resolve,reject)=>{
      const img=new Image();
      img.onload=()=>resolve(img);img.onerror=()=>reject(Error('Missing portrait artwork'));
      queueArtwork(img,page.src);
    });
    if(image.width!==page.w||image.height!==page.h)throw Error('Incompatible portrait sheet dimensions');
    for(const [id,records] of Object.entries(page.records)){
      const def=definitions[id];
      if(!def||rows.has(id)||!records.length)throw Error('Invalid portrait row '+id);
      const frames=records.map(record=>frame(image,record));
      rows.set(id,{...def,frames,painted:true,source:page.src,scale:1,
        width:Math.max(...frames.map(f=>f.width*f.scale)),height:Math.max(...frames.map(f=>f.height*f.scale))});
    }
  }));
  if(rows.size!==Object.keys(definitions).length)throw Error('Incomplete portrait sheets');
  return rows;
}
