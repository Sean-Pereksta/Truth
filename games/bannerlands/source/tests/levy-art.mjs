import assert from 'node:assert/strict';
import fs from 'node:fs';
import {levySheets} from '../../levy-sheets.js';
import {levyKit,levyPose} from '../../levy-art.js';
import {directionalSheets} from '../../directional-sheets.js';
for(const [id,s] of Object.entries(levySheets)){
  const bytes=fs.readFileSync(new URL('../../'+s.src,import.meta.url));
  assert.equal(bytes.toString('ascii',12,16),'VP8X');
  assert.equal(bytes.readUIntLE(24,3)+1,s.w,id);
  assert.equal(bytes.readUIntLE(27,3)+1,s.h,id);
  assert.equal(s.frames.length,55*8*6);
  for(let k=0;k<s.frames.length;k+=6){
    const [x,y,w,h,ax,ay]=s.frames.slice(k,k+6);
    assert.ok(w>10&&h>10&&x>=1&&y>=1&&x+w<s.w&&y+h<s.h,id+' frame '+k);
    assert.ok(Number.isInteger(ax)&&Number.isInteger(ay));
  }
}
// All houses use the same kit for a given troop type. Different types
// must not point to identical sheets or recolors of the same poses.
const owners=new Map(), silhouettes=new Map();
for(const id of Object.keys(directionalSheets)){
  if(/^(hero-|siege|dragon$|beacon_engineer|trebuchet)/.test(id))continue;
  const type=id.split('-')[0];
  for(let i=0;i<3;i++){
    const kit=levyKit({type,id:i}),sheet=levySheets[kit];
    assert.ok(sheet,type);
    if(owners.has(kit)){
      assert.equal(owners.get(kit),type,'Two unit types share '+kit);
      continue;
    }
    owners.set(kit,type);
    // The baker derives the bounds from the projected body geometry.
    // Discard the packing coordinates before comparing complete pose sets.
    const bounds=sheet.frames.filter((_,j)=>j%6>=2).join(',');
    // Identical extents are expected for coat variants of a single breed.
    const previous=silhouettes.get(bounds);
    if(previous)assert.equal(owners.get(previous),type,kit+' duplicates '+previous);
    silhouettes.set(bounds,kit);
  }
}
assert.equal(owners.size,Object.keys(levySheets).length,'Every baked kit has an in-game owner');
for(const type of ['infantry','cavalry','archer']){
  const styles=new Set(),attacks=new Set(),deaths=new Set();
  for(let id=0;id<3;id++){
    const u={id,hp:100,type,attackVisual:{at:2,action:'fire',elapsed:0}};
    styles.add(levyKit(u));
    const pose=levyPose(u,{time:2},false);attacks.add(pose);
    assert.equal((pose-31)%5,2,'release and contact align');
    deaths.add(levyPose({...u,hp:0,bornAt:2},{time:2.1},false));
  }
  assert.equal(styles.size,3);assert.equal(attacks.size,3);assert.equal(deaths.size,3);
}
const u={id:4,hp:50,type:'infantry',order:{bannerOrder:'charge'}},g={time:2};
assert.deepEqual(Array.from({length:8},(_,k)=>levyPose(u,g,true,0,k*Math.PI/4+.01)),[23,24,25,26,27,28,29,30]);
assert.equal(levyPose({...u,hitVisual:{at:1.9,blocked:true}},g,false),5);
assert.equal(levyPose({...u,hitVisual:{at:1.9}},g,false),6);
assert.equal(levyPose({...u,stamina:15},g,false),8);
assert.equal(levyPose({...u,spearState:'braced'},g,false),4);
assert.equal(levyPose({...u,reloading:true,reload:{stage:'seat'}},g,false),13);
console.log('Verified '+Object.keys(levySheets).length+' packed 8-direction kits, stance, reactions, attacks, gait and death variants.');
