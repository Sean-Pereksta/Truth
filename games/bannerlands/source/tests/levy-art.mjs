import assert from 'node:assert/strict';
import fs from 'node:fs';
import {levySheets} from '../../levy-sheets.js';
import {levyKit,levyPose,LevyRenderer,tintLevyPixels} from '../../levy-art.js';
import {folkKit} from '../../folk-art.js';
import {HOUSES} from '../../core.js';
import {regimentsForHouse} from '../../regiments.js';
import {regimentPortraits} from '../../regiment-portraits.js';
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
// Walk the actual recruitment lists. A shared troop can have house variants,
// but two types or champion houses must never collapse to the same rig.
const owners=new Map(),silhouettes=new Set(),portraits=new Set();
function checkKit(type,id=0,sigil){
  const owner=type==='lance_champion'?type+'-'+sigil:type;
  const kit=levyKit({type,id},sigil),sheet=levySheets[kit];
  assert.ok(sheet,owner);
  assert.equal(levyKit({type,id,sigil,hp:0}),kit,'fallen '+owner);
  assert.ok(!owners.has(kit),owner+' shared by '+owners.get(kit));
  owners.set(kit,owner);
  const bounds=sheet.frames.filter((_,j)=>j%6>=2).join(',');
  assert.ok(!silhouettes.has(bounds),'duplicate geometry '+kit);
  silhouettes.add(bounds);
  if(!id)portraits.add(kit);
}
for(const {sigil,specialist} of HOUSES){
  for(const type of [specialist,...regimentsForHouse(sigil)]){
    if(!folkKit(type)&&!['dragon','trebuchet','beacon_engineer'].includes(type))checkKit(type,0,sigil);
  }
}
for(const type of ['infantry','cavalry','archer'])for(let id=0;id<3;id++)checkKit(type,id);
checkKit('engineers');checkKit('siege_escort');
// Retain the old Free Folk kit for fallen units in legacy battlefields.
checkKit('freefolk_berserker');
assert.equal(owners.size,Object.keys(levySheets).length,'Every baked kit has a current or legacy owner');
const {size,columns,rows,slots}=regimentPortraits;
assert.deepEqual(new Set(Object.keys(slots)),portraits);
assert.deepEqual(Object.values(slots).sort((a,b)=>a-b),Array.from({length:portraits.size},(_,i)=>i));
const bytes=fs.readFileSync(new URL('../../assets/portraits/regiments.webp',import.meta.url));
assert.equal(bytes.readUIntLE(24,3)+1,size*columns);
assert.equal(bytes.readUIntLE(27,3)+1,size*rows);
const crew=fs.readFileSync(new URL('../../assets/portraits/train-crew.webp',import.meta.url));
assert.equal(crew.readUIntLE(24,3)+1,64*11);
assert.equal(crew.readUIntLE(27,3)+1,80*16);
const champions=['bear','falcon','sun'].map(sigil=>({sigil}));
const sheets=new LevyRenderer(async src=>{
  const {w:width,h:height}=Object.values(levySheets).find(row=>row.src===src);
  return {width,height};
});
await sheets.prime(champions.map((_,team)=>({type:'lance_champion',team})),champions);
assert.equal(sheets.sheets.size,3);
for(const {sigil} of champions)assert.ok(sheets.sheets.get(levyKit({type:'lance_champion'},sigil))?.img);
const pigment=new Uint8ClampedArray([21,69,182,255, 255,207,120,255, 52,200,177,255, 12,45,172,0]);
tintLevyPixels(pigment,4,1,0xd6286c);
assert.deepEqual([...pigment],[214,40,108,255, 255,207,120,255, 52,200,177,255, 12,45,172,0]);
assert.equal(levyPose({type:'engineers',hp:50,workingUntil:1},{time:.25},false),33);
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
