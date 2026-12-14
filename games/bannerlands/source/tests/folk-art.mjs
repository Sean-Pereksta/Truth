import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {folkFrame,folkKit} from '../../folk-art.js';
import {LevyRenderer,levyKit,drawFolkPortrait} from '../../levy-art.js';
import {DirectionalPalette} from '../../directional-palette.js';
import {projectileDrawPose} from '../../projectile-flight.js';
import {UNIT_DEFS} from '../../core.js';

const types=['freefolk_spear','freefolk_slinger','freefolk_archer'];
const portraits=new Set();
for(const type of types){
  assert.equal(UNIT_DEFS[type].house,'bone');
  assert.ok(folkKit(type));
  assert.equal(levyKit({type}),type);
  const keys=new Set();
  for(const pose of [0,3,6,17,26,31,32,33,34,48]){
    const f=folkFrame(type,pose,4);
    const key=createHash('sha1').update(f.data).digest('hex');
    if(!pose)portraits.add(key);
    keys.add(key);
  }
  assert.ok(keys.size>=8,'distinct stance, attacks, movement and fall for '+type);
  for(let pose=0;pose<55;pose++)for(let heading=0;heading<32;heading+=pose>=31?2:1){
    const {data,w,h,ax,ay}=folkFrame(type,pose,heading,1+heading%3);
    assert.ok(w>8&&h>8&&data.length===4*w*h);
    assert.ok(Number.isInteger(ax)&&Number.isInteger(ay));
    assert.ok(data.includes(255),'opaque body');
  }
}
assert.equal(portraits.size,types.length);
const shot={type:UNIT_DEFS.freefolk_slinger.projectile,sx:0,tx:3,sy:1,ty:1,duration:1};
assert.equal(shot.type,'sling');
assert.equal(projectileDrawPose(shot).height,29);
assert.ok(projectileDrawPose({...shot,t:.5}).height<projectileDrawPose({...shot,type:'arrow',t:.5}).height);
assert.equal(projectileDrawPose({...shot,t:1}).height,10);

// Exercise the real staging, packing and reuse code. No browser or external
// art is required for these rigs. One cold mass turn must stay bounded.
let writes=0,draws=0;
const ctx={save(){},restore(){},clearRect(){},putImageData(){writes++;},drawImage(){draws++;}};
globalThis.document={createElement:()=>({getContext:()=>ctx,width:300,height:150})};
globalThis.ImageData=class{constructor(data,width,height){Object.assign(this,{data,width,height});}};
const game={time:1},house={sigil:'bone',color:'#ded2b4'};
const units=types.flatMap(type=>Array.from({length:64},(_,id)=>({type,id,hp:100,team:0})));
const artist=new LevyRenderer(()=>assert.fail('unexpected download'),new DirectionalPalette());
await artist.prime(units,[house]);
const draw=(u,step)=>artist.draw({directionalDisplayScale:2,lowDetail:true},ctx,u,game,house.color,
  {x:0,y:0},{x:1,y:0},true,0,u.id*.26,0,0,{step,action:step>>1,row:step>>2},house.sigil);
artist.begin(ctx,game,{},true);
for(const u of units)assert.ok(draw(u,u.id&31));
assert.equal(draws,units.length);
assert.ok(artist.pending.length<=3+4*types.length);
artist.begin(ctx,game,{},true);
assert.equal(artist.pending.length,0);
const before=writes;
for(let i=0;i<1000;i++)assert.ok(draw(units[0],0));
assert.equal(writes,before);
for(const type of types){
  const target=document.createElement('canvas');
  drawFolkPortrait(target,type,house);
  const cached=writes;
  drawFolkPortrait(target,type,house);
  assert.equal(writes,cached);
}
console.log('Verified 3 Free Folk rigs, heading and pose bounds, sling trajectory, shared atlas and portrait caches.');
