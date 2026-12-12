import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {impactCell,impactFrames,impactRows,validImpactSheet,drawImpact} from '../../battle-effects.js';
import {Renderer} from '../../render.js';
import {DirectionalPalette} from '../../directional-palette.js';

const webp=readFileSync(new URL('../../assets/world/impacts.webp',import.meta.url));
assert.equal(webp.toString('ascii',12,16),'VP8X');
const sheet={width:webp.readUIntLE(24,3)+1,height:webp.readUIntLE(27,3)+1};
assert.ok(validImpactSheet(sheet));
assert.ok(!validImpactSheet({...sheet,width:sheet.width-1}));
const calls=[],rotations=[];
let depth=0;
const c={
  save(){depth++;},restore(){depth--;},translate(){},scale(){},
  rotate(a){rotations.push(a);},
  drawImage(image,left,top,w,h,x,y,dw,dh){
    assert.equal(image,sheet);
    assert.ok(left>=0&&top>=0&&left+w<=sheet.width&&top+h<=sheet.height);
    assert.ok([x,y,dw,dh].every(Number.isFinite)&&dw>0&&dh>0);
    calls.push([left,top]);
  }
};
function check(key,event,tile){
  const f=Object.freeze({x:2,y:4,life:1,maxLife:2,team:0,...event});
  const before=calls.length;
  const row=Object.keys(impactRows).indexOf(key);
  assert.ok(drawImpact(c,sheet,f,{x:1,y:1},tile));
  assert.equal(depth,0);
  assert.equal(calls.length,before+1);
  assert.deepEqual(calls.at(-1),[Math.floor(impactFrames/2)*impactCell,row*impactCell]);
}
for(const type of ['hit','blockImpact','hammerImpact','braceImpact','dust'])check(type,{type});
check('chargeImpact',{type:'chargeImpact',dx:1,dy:1});
assert.deepEqual(rotations,[Math.PI/2]);
for(const [key,tile] of [['turf',{}],['ford',{feature:'ford'}],['stone',{terrain:'hill'}],['forest',{terrain:'forest'}]]){
  for(const kind of ['trebuchet','catapult'])check(key,{type:'explosion',kind,radius:1.6},tile);
}
check('fire',{type:'explosion',strength:1.25});
check('sweep',{type:'explosion',strength:.45});
for(const kind of ['guard','pierce','cleave','finish','fury','heal','loot','poison','snare','shock','cripple']){
  check(kind,{type:'specialHit',kind});
}
assert.equal(new Set(calls.map(([,row])=>row)).size,Object.keys(impactRows).length);
assert.equal(drawImpact(c,sheet,{type:'capture'},{}),false);
assert.equal(drawImpact(c,sheet,{type:'hit',life:0},{}),true);
console.log('PASS All impact rows, terrain variants, lifetimes, directional charge and one draw per burst.');

for(const low of [false,true]){
  calls.length=0;
  const effects=Array.from({length:220},(_,i)=>({type:'hit',x:i*3,y:0,life:1,maxLife:1}));
  const world={effects,config:{fogOfWar:true},isVisibleTo:(_,p)=>p.x>=9};
  Renderer.prototype.effects.call({impactAtlas:sheet},c,world,low);
  assert.equal(calls.length,low?24:48);
  world.isVisibleTo=()=>false;
  calls.length=0;
  Renderer.prototype.effects.call({impactAtlas:sheet},c,world,low);
  assert.equal(calls.length,0);
}
console.log('PASS Full and reduced effect budgets and hidden contacts.');

// Force more than a full cache, including eviction of a partly filled shelf.
// A stale shelf would overwrite active cells after the page changed heights.
globalThis.document={createElement:()=>({getContext:()=>({clearRect(){}})})};
const palette=new DirectionalPalette();
const small=palette.allocate(22,26);small.last=++palette.clock;
const cells=new Map([['blue',1]]);small.entries.push([cells,'blue']);
for(let i=0;i<16;i++){
  const page=palette.allocate(720,720);page.last=++palette.clock;
  page.x+=722;page.line=720;
}
assert.ok(!cells.has('blue'));
assert.equal(palette.pages.length,16);
assert.notEqual(palette.allocate(22,26),small);
assert.equal(palette.pages.length,16);
console.log('PASS Height-specific pose shelves evict safely within the existing memory limit.');
