import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {heroFrames} from '../../hero-poses.js';
import {directionalSheets} from '../../directional-sheets.js';
import {atlasPose,atlasPoses,directionalAnchor} from '../../directional-art.js';
import {Game,HOUSES} from '../../core.js';
import {snapshotWorld,createRemoteGame} from '../../multiplayer/snapshot.js';

const sheets=new Set();
assert.equal(new Set(heroFrames).size,56);
for(const {sigil} of HOUSES){
  const model=directionalSheets['hero-'+sigil],cols=atlasPoses(model.kit,true);
  const data=readFileSync(new URL('../../'+model.src,import.meta.url));
  assert.equal(data.readUIntLE(24,3)+1,model.w*cols.length);
  assert.equal(data.readUIntLE(27,3)+1,model.h*8);
  sheets.add(createHash('sha256').update(data).digest('hex'));
  assert.equal(cols.length,heroFrames.length);
  for(let row=0;row<8;row++)for(let col=0;col<cols.length;col++){
    const a=directionalAnchor(model,row,col);
    assert.ok(a&&a.x>=0&&a.x<model.w&&a.y>=0&&a.y<model.h,sigil+' '+cols[col]);
  }
}
assert.equal(sheets.size,16);
const game=new Game({enemies:1,scale:'standard',landscape:'open',seed:19235,humanTeams:[0,1]});
game.time=100;
const hero=game.heroFor(0);
assert.ok(game.bannerCommand([hero.id],'regroup',{}).ok);
assert.equal(hero.heroCommandAt,100);
const remote=createRemoteGame(snapshotWorld(game,0,{initial:true}));
assert.equal(remote.byId.get(hero.id).heroCommandAt,hero.heroCommandAt);
assert.equal(atlasPose(remote.byId.get(hero.id),remote,false),'carryRally');
const u={team:0,type:'hero',id:4,hp:800,maxHp:800,heroMode:'signature'};
const pose=(props,extra={})=>atlasPose({...u,...props},{time:100,...extra},false);
for(const carrying of [false,true]){
  const p={heroMode:carrying?'carrying':'signature'};
  assert.equal(pose({...p,heroCommandAt:99.73}),carrying?'carryCommand':'command');
  assert.equal(pose(p,{winner:0}),carrying?'carryVictory':'victory');
  assert.equal(pose({...p,stamina:18}),carrying?'carryTired':'tired');
  assert.equal(pose({...p,shieldGuard:'guard'}),carrying?'carryGuard':'guard');
  assert.equal(pose({...p,hp:0,bornAt:99.8}),carrying?'carryFall':'fall');
  assert.equal(pose({...p,hp:0,bornAt:99.6}),carrying?'carryDown':'down');
  assert.equal(pose({...p,hp:0,bornAt:99.2}),'down','Dropped standard becomes a separate entity');
}
const handling=(kind,progress)=>pose({standardAction:{kind,phase:'handling',duration:1,progress}});
assert.deepEqual([.1,.4,.9].map(f=>handling('plant',f)),['raise','kneel','plant']);
assert.deepEqual([.1,.6,.9].map(f=>handling('pickup',f)),['plant','kneel','raise']);
assert.equal(handling('reforge',.4),'kneel');
assert.equal(pose({standardAction:{kind:'reforge',phase:'handling',duration:1,progress:.4}},{time:100.5}),'forge');
assert.equal(pose({hitVisual:{at:99.91,blocked:true}}),'block');
assert.equal(pose({attackVisual:{at:100,cycle:1}}),'strike');
assert.equal(pose({id:5,attackVisual:{at:100,cycle:1}}),'sweepStrike');
assert.equal(pose({id:5,attackVisual:{at:100,cycle:1}},{teams:[{sigil:'falcon'}]}),'strike');
console.log('PASS 16 distinct hero models, 7,168 registered cells, command replication, defenses, gestures and standard transfers');
