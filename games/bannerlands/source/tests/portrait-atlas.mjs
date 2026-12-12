import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {createRequire} from 'node:module';
import {portraitSheets} from '../../portrait-sheets.js';
import {PAINTED_HEROES} from '../../painted-heroes.js';
import {PAINTED_TROOPS} from '../../painted-troops.js';
import {loadPortraitAtlas} from '../../portrait-atlas.js';

const file=name=>new URL('../../'+name,import.meta.url);
let packed=0,raw=0,poses=0;
for(const heroes of [false,true]){
  const defs=heroes?PAINTED_HEROES:PAINTED_TROOPS;
  const ids=new Set();
  for(const page of Object.values(portraitSheets).filter(p=>p.heroes===heroes)){
    const bytes=readFileSync(file(page.src));
    packed+=bytes.length;
    assert.equal(bytes.toString('ascii',12,16),'VP8X');
    assert.equal(bytes.readUIntLE(24,3)+1,page.w);
    assert.equal(bytes.readUIntLE(27,3)+1,page.h);
    for(const [id,frames] of Object.entries(page.records)){
      assert.ok(defs[id]&&!ids.has(id),id);
      ids.add(id);
      raw+=statSync(file(defs[id].file)).size;
      const {rowColumns,rows,columns}=defs[id];
      assert.equal(frames.length,heroes?64:rowColumns?.reduce((a,b)=>a+b)??rows*columns,id);
      for(const [x,y,w,h,ax,ay,s] of frames){
        assert.ok([x,y,w,h].every(Number.isInteger)&&x>0&&y>0&&w>0&&h>0&&x+w<page.w&&y+h<page.h,id);
        assert.ok([ax,ay,s].every(Number.isFinite)&&s>0,id);
        poses++;
      }
    }
  }
  assert.deepEqual(ids,new Set(Object.keys(defs)));
}
assert.ok(packed<raw/4);
console.log('PASS',poses,'frames using',packed,'bytes instead of',raw);
let raster;
try{raster=createRequire(import.meta.url)(process.env.LANDS_CANVAS_MODULE||'@napi-rs/canvas');}
catch{console.log('SKIP portrait pixel test without canvas');process.exit(0);}
let allocations=0;
globalThis.document={createElement(){allocations++;return raster.createCanvas(1,1);}};
globalThis.Image=class extends raster.Image{
  set src(path){super.src=readFileSync(file(path));}
};
for(const heroes of [false,true]){
  allocations=0;
  const table=await loadPortraitAtlas(heroes);
  assert.equal(allocations,0);
  for(const [id,row] of table){
    const frame=row.frames[0],crop=frame.image;
    assert.equal(crop,frame.image);
    const data=crop.getContext('2d').getImageData(0,0,crop.width,crop.height).data;
    assert.ok(data.some((v,i)=>i%4===3&&v>190),id);
  }
  assert.equal(allocations,table.size);
}
console.log('PASS transparent portraits decode, crop on demand and retain their first crop');
