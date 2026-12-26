import test from 'node:test';
import assert from 'node:assert/strict';
import {Match} from './match.js';
import {getMap} from './maps.js';
import {ascend} from './caldera.js';

const dt=1/60;
function arena(count=2,limit=55){
  const m=new Match({mode:'lava',map:getMap('caldera'),seed:1001,count,humans:1,
    duration:150,difficulty:'normal',limit});
  m.time=100;
  for(const p of m.players)Object.assign(p,{x:0,z:0,y:9,grounded:true,shield:0});
  return m;
}
test('even a target at club range is ignored for the scaled opening',()=>{
  const m=arena(),[p,q]=m.players;
  m.duration=210;m.time=27;
  q.x=1.6;p.yaw=-Math.PI/2;
  assert.equal(ascend(m,p,dt).fire,false);
  m.time=28;
  assert.equal(ascend(m,p,dt).fire,true);
});
test('a lava bot switches from stones to club range and turns inward when pushed to the rim',()=>{
  const m=arena(),[p,q]=m.players;
  Object.assign(p,{x:-2,z:2,yaw:-Math.PI/2});
  Object.assign(q,{x:4.35,z:2});
  const far=ascend(m,p,dt);
  assert.equal(far.weapon,0);
  assert.ok(far.fire);
  p.x=2.65;
  const close=ascend(m,p,dt);
  assert.equal(p.brain.lavaPlan,'press');
  assert.equal(close.weapon,2);
  assert.ok(close.fire);
  p.x=4.35;q.x=2.65;p.yaw=Math.PI/2;
  const retreat=ascend(m,p,dt);
  assert.equal(p.brain.lavaPlan,'recover');
  assert.ok(retreat.forward>.9);
});
test('a defended stair prompts a side climb when stamina permits',()=>{
  const m=arena(),[p,q]=m.players;
  m.time=46;
  Object.assign(p,{x:4,y:3.6,z:18,yaw:0,stamina:10});
  Object.assign(q,{x:0,y:5.4,z:14.8});
  const tired=ascend(m,p,dt);
  assert.equal(p.brain.lavaPlan,'stairs');
  assert.ok(tired.right<0);
  p.stamina=60;
  const detour=ascend(m,p,dt);
  assert.equal(p.brain.lavaPlan,'mantle');
  assert.ok(detour.forward>.85&&!detour.fire);
  for(let i=0;i<90;i++)m.walk(p,ascend(m,p,dt),dt);
  assert.ok(p.y>=5.4&&p.climbs>0);
});
test('a teammate is never the target and the bot retargets when a vulnerable rival falls',()=>{
  const m=arena(4,155),[p,q,ally,r]=m.players;
  p.x=2.4;ally.x=3.2;q.x=.8;r.x=4.15;
  ascend(m,p,dt);
  assert.equal(p.brain.target,r.id);
  r.hp=0;m.time+=.5;
  ascend(m,p,dt);
  assert.equal(p.brain.target,q.id);
});
test('a dry position becomes unsafe as the summit shrinks',()=>{
  const m=arena(),[p,q]=m.players;
  p.x=2.4;q.x=4;p.yaw=-Math.PI/2;
  ascend(m,p,dt);
  assert.equal(p.brain.lavaPlan,'press');
  m.time=130;
  const escape=ascend(m,p,dt);
  assert.equal(p.brain.lavaPlan,'recover');
  assert.ok(escape.forward<-.9);
});
test('a bot can knock an idle opponent into the flood and earn the elimination',()=>{
  const m=arena(),[q,p]=m.players;
  m.time=130;
  q.x=1.68;p.yaw=-Math.PI/2;
  for(let i=0;i<20;i++)m.step(dt,[{}]);
  assert.ok(q.x>3&&q.hp===q.maxHp);
  assert.ok(m.events.some(e=>e.type==='hit'&&e.weapon===2&&e.by===p.id));
  for(let i=0;i<360&&!m.over;i++)m.step(dt,[{}]);
  assert.ok(m.over&&m.winner===p.id&&p.kills===1);
  assert.ok(m.events.some(e=>e.type==='kill'&&e.lava&&e.target===q.id&&e.by===p.id));
});
