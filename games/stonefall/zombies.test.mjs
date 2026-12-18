import test from 'node:test';
import assert from 'node:assert/strict';
import {Match} from './match.js';
import {getMap} from './maps.js';
import {zombieAction,shop,undeadKinds} from './zombies.js';
import {canStand,bodyHeight} from './movement.js';

const dt=1/60;
function run(extra={}) {
  return new Match({seed:192,mode:'zombies',count:1,map:getMap('valley'),...extra});
}
function ticks(m,n,inputs={0:{}}) {
  for (let i=0;i<n && !m.over;i++) m.step(dt,inputs);
}
function wave(m,n) {
  m.zstate.wave=n-1;
  m.zstate.pause=.001;
  ticks(m,34);
  return m.zombies[0];
}

test('wave pressure rises earlier while opening rewards and late limits stay bounded',()=>{
  for(const [round,total] of [[1,7],[2,9],[3,11],[4,14],[5,17],[10,32],[15,47],[20,62],[100,87]]){
    const m=run({quality:'high'});
    wave(m,round);
    assert.equal(m.zstate.remaining,total);
    assert.equal(m.horde.queue,total-1);
    if(round===20){
      m.players[0].shield=30;
      ticks(m,60*15);
      assert.equal(m.zombies.length,60);
      assert.ok(m.horde.queue>=2);
    }
  }
  const party=run({count:4,humans:4});
  wave(party,10);
  assert.equal(party.zstate.remaining,Math.round(32*(1+.43*3)));
});

test('the same enemy gains additive health and faster pursuit on both map types',()=>{
  const rounds=[1,2,3,4,5,9,12,18,51,200];
  for(const [id,expected] of [
    ['valley',  [55,57,58,60,62,68,73,83,138,275]],
    ['forsaken',[55,59,64,68,73,90,103,130,275,275]]
  ]){
    for(const [i,n] of rounds.entries()){
      const m=run({map:getMap(id,{mode:'zombies'}),difficulty:'normal'});
      m.random=()=>.1;
      wave(m,n);
      // A forced Climber or Warden can occupy the first spawn slot.
      ticks(m,70);
      const z=m.zombies.find(q=>q.kind==='forgotten');
      assert.ok(z,id+' wave '+n);
      assert.equal(z.maxHp,expected[i]);
      assert.equal(z.hp,z.maxHp);
      assert.equal(z.damage,16);
      if(n<=18)assert.ok(Math.abs(z.pace-1.67*(1+Math.min(.35,(n-1)*.022)))<1e-6);
    }
  }
});

test('spawn intervals compress by wave 12 and Nightmare retains its speed advantage',()=>{
  function gap(round,variant){
    const m=run({variant});
    wave(m,round);
    const start=m.time;
    while(m.zombies.length===1&&m.time-start<2)ticks(m,1);
    assert.equal(m.zombies.length,2);
    return m.time-start;
  }
  const early=gap(1),middle=gap(8),late=gap(12);
  assert.ok(early>1&&middle<.56&&middle>late);
  assert.ok(late>.15&&late<.25);
  assert.ok(Math.abs(late-gap(35))<1e-6);
  assert.ok(gap(8,'nightmare')<middle);
});
// Start one pursuer, put the player on the far side of a wall and let
// normal steering, movement, clearance and attack checks run every tick.
function pursuit(kind,wall={},targetHeight=4) {
  const map=getMap('valley',{mode:'zombies'});
  map.blocks=[{x:0,z:0,w:6,d:6,h:4,base:0,...wall}];
  const m=run({map});
  m.horde.queue=1;
  ticks(m,36);
  const z=m.zombies[0],p=m.players[0];
  Object.assign(z,{kind,boss:['minotaur','pharaoh','hydra','underworld'].includes(kind),
    scale:kind==='crawler'?.36:1,x:.2,y:0,z:7,special:Infinity,anchor:{x:.2,y:0,z:7}});
  Object.assign(p,{x:0,y:targetHeight,z:0,shield:0});
  return {m,z,p};
}
test('every kind of undead scales a bare wall to pursue a rooftop player',()=>{
  for(const kind of undeadKinds) {
    const {m,z,p}=pursuit(kind);
    let frames=0;
    for(let i=0;i<480 && p.hp===p.maxHp;i++) {
      ticks(m,1);
      if(!z.climb)continue;
      frames++;
      assert.ok(canStand(m,z.x,z.y,z.z,bodyHeight(z)),kind);
      assert.ok(Math.abs(z.yaw)<1e-6,kind+' faces the wall');
      assert.ok(!z.wind && !z.rush && !z.strike,kind);
    }
    assert.ok(frames>0 && z.climbs===1 && z.y===4 && z.grounded,kind);
    assert.ok(p.hp<p.maxHp,kind+' resumed pursuit');
  }
});
test('a direct shove can break a climbing crawler’s grip and it can climb again',()=>{
  const {m,p,z}=pursuit('crawler');
  z.hp=z.maxHp=250;
  p.z=2.35;
  p.yaw=Math.PI;
  p.weapon=2;
  for(let i=0;i<360&&z.climbProgress<.71;i++)ticks(m,1);
  assert.ok(z.climb && z.y===4);
  const edge=z.z;
  m.fire(p);
  assert.ok(z.push && !z.climb && !z.climbProgress);
  ticks(m,9);
  assert.ok(z.z>edge && z.y<4);
  for(let i=0;i<480&&!z.climbs;i++)ticks(m,1);
  assert.equal(z.climbs,1);
});
test('crawlers choose the passage underneath a low slab or climb to its roof',()=>{
  for(const targetHeight of [0,4]){
    const {m,p,z}=pursuit('crawler',{base:.85},targetHeight);
    if(!targetHeight)p.z=-6;
    for(let i=0;i<640 && p.hp===p.maxHp;i++)ticks(m,1);
    assert.equal(z.climbs,Number(targetHeight>0));
    assert.equal(z.y,targetHeight);
    assert.ok(p.hp<p.maxHp);
  }
});
test('a crawler reaches the capstone above the Valley of the Kings terraces',()=>{
  const m=run({map:getMap('valley',{mode:'zombies'})});
  m.horde.queue=1;
  ticks(m,36);
  const z=m.zombies[0],p=m.players[0];
  Object.assign(z,{kind:'crawler',scale:.36,passives:{walk:2.64,sprint:2.64},
    x:-3,y:0,z:28,anchor:{x:-3,y:0,z:28}});
  Object.assign(p,{x:8.75,y:6.75,z:-9.5,shield:0});
  for(let i=0;i<2400 && p.hp===p.maxHp;i++)ticks(m,1);
  assert.ok(z.climbs>=2 && z.y===p.y && p.hp<p.maxHp);
});

test('closed stations and forbidden walls cannot be scaled by the horde',()=>{
  for(const kind of ['forgotten','crawler'])for(const wall of [{noClimb:true},{station:0}]){
    const {m,z}=pursuit(kind,wall);
    ticks(m,420);
    assert.equal(z.climbs,0);
    assert.equal(z.y,0);
    assert.ok(!z.climb);
  }
});

function hit(m,p,q,damage=9999) {
  m.hit(p,q,p.weapon,false,q.x,q.y,q.z,damage);
}
function buy(m,p,type) {
  const i=type==='chest'?m.zstate.chest:m.map.stations.findIndex(s=>s.type===type);
  const {x,y,z}=m.map.stations[i];
  Object.assign(p,{x,y,z});
  zombieAction(m,p,{},dt);
  zombieAction(m,p,{use:true},dt);
  return i;
}

test('the host reuses a bounded horde independent of its human roster',()=>{
  for (const [quality,cap] of [['low',15],['medium',25],['high',40],['ultra',40]]) {
    // Hold all four players still so a bot kill cannot change the pool count.
    const m=run({quality,count:4,humans:4});
    const idle=[{},{},{},{}];
    m.horde.queue=cap+5;
    for (let i=0;i<cap+3;i++) {m.horde.next=0;ticks(m,1,idle);}
    assert.equal(m.zombies.length,cap);
    assert.equal(m.players.length,4);
    assert.ok(m.zombies.every(z=>z.team===1 && z.id>=100 && z.id<100+cap));
    const first=m.zombies[0];
    hit(m,m.players[0],first);
    assert.equal(m.players[0].obols,595);
    assert.equal(m.players[0].kills,1);
    ticks(m,75,idle);
    assert.ok(m.zombies.includes(first) && first.hp>0);
    assert.equal(new Set(m.zombies.map(z=>z.id)).size,cap);
    assert.equal(m.zstate.remaining,cap+4);
  }
});

test('solo receives one emergency rescue and the next fall ends the run',()=>{
  const m=run(),p=m.players[0];
  ticks(m,92);
  hit(m,m.zombies[0],p);
  assert.equal(p.downed,25);
  ticks(m,60,{0:{forward:1,use:true}});
  assert.ok(!p.hp && p.downed>23 && p.help>0 && p.speed>0);
  ticks(m,122);
  assert.ok(p.hp && p.shield && !p.downed);
  assert.equal(p.emergency,0);
  p.shield=0;
  hit(m,m.zombies[0],p);
  ticks(m,1);
  assert.equal(m.winner,1);
});

test('a cooperative revival takes sustained contact and credits only one teammate',()=>{
  const m=run({count:2,humans:2});
  const [p,q]=m.players;
  ticks(m,33,{0:{},1:{}});
  Object.assign(q,{x:0,y:0,z:0,shield:0});
  Object.assign(p,{x:1,y:0,z:0});
  hit(m,m.zombies[0],q);
  ticks(m,50,{0:{use:true},1:{}});
  assert.ok(p.reviveProgress>0 && !q.hp);
  ticks(m,1,{0:{},1:{}});
  assert.equal(p.reviveProgress,0);
  ticks(m,151,{0:{use:true},1:{}});
  assert.equal(p.revives,1);
  assert.equal(p.obols,750);
  assert.ok(q.hp && q.shield && !q.downed);
});

test('lost allies rejoin only when the next wave starts',()=>{
  const m=run({count:2,humans:2}),[p,q]=m.players;
  m.horde.next=90;
  p.downed=25;p.hp=0;
  ticks(m,1501,{0:{},1:{}});
  assert.ok(!p.hp && !p.downed);
  m.horde.queue=0;
  ticks(m,1);
  assert.equal(m.zstate.pause,8);
  ticks(m,481);
  assert.equal(m.zstate.wave,2);
  assert.ok(p.hp && q.hp);
  assert.equal(p.waves,1);
});

test('gate purchases change collision and purchases are edge-triggered',()=>{
  const m=run(),p=m.players[0];
  const gate=buy(m,p,'gate');
  assert.equal(p.obols,0);
  assert.ok(m.zstate.open.includes(gate));
  assert.ok(m.blocks.find(b=>b.station===gate).disabled);
  buy(m,p,'district');
  assert.ok(!m.zstate.open.includes(1));
  p.obols=30000;
  buy(m,p,'chest');
  assert.ok(p.relic);
  zombieAction(m,p,{use:true},dt);
  assert.equal(p.obols,30000-shop.chest[1]);
  const wall=buy(m,p,'barricade');
  assert.ok(!m.blocks.find(b=>b.station===wall).disabled);
  buy(m,p,'upgrade');
  assert.equal(p.upgrade,1);
  for (let i=0;i<5;i++) {m.time=i*3;buy(m,p,'blessing');}
  assert.deepEqual(p.blessings,['Hermes','Athena','Apollo','Zeus']);
  assert.equal(p.maxHp,150);
  assert.ok(p.passives.walk>p.hordeTraits.walk);
});

test('damage credits assists and magic never recursively triggers itself',()=>{
  const m=run({count:2}),[p,q]=m.players;
  ticks(m,38,{0:{},1:{}});
  const z=m.zombies[0];
  hit(m,p,z,20);
  q.relic='Thunderstone';
  hit(m,q,z,21);
  assert.equal(m.horde.effects.length,1);
  ticks(m,1);
  assert.equal(z.hp,0);
  assert.equal(m.horde.effects.length,0);
  assert.equal(p.obols,545);
  assert.equal(q.obols,595);
});

test('boss order, wave 15 extraction and last stand victory',()=>{
  for (const [n,kind] of [[10,'minotaur'],[15,'pharaoh'],[20,'hydra'],[30,'underworld']]) {
    const m=run();
    const z=wave(m,n);
    assert.equal(z.kind,kind);
    assert.ok(z.boss && m.zstate.bossHp===z.hp);
  }
  for (const variant of ['survival','last']) {
    const m=run({variant}),p=m.players[0];
    const z=wave(m,15);
    m.horde.queue=0;
    hit(m,p,z);
    ticks(m,1);
    assert.equal(p.bosses,1);
    if (variant==='survival') {
      assert.ok(!m.over && m.horde.extract);
      Object.assign(p,m.map.zone);
      ticks(m,1,{0:{use:true}});
    }
    assert.equal(m.winner,0);
  }
});

test('the hydra cannot die before both temple seals are broken',()=>{
  const m=run(),p=m.players[0],z=wave(m,20);
  m.horde.queue=0;
  hit(m,p,z);
  assert.equal(z.hp,Math.ceil(z.maxHp*2/3));
  Object.assign(p,m.map.zone);
  z.special=Infinity;
  ticks(m,302);
  hit(m,p,z);
  assert.equal(z.hp,Math.ceil(z.maxHp/3));
  ticks(m,303);
  hit(m,p,z);
  assert.equal(z.hp,0);
  assert.equal(m.zstate.flood,0);
});

test('Expedition requires the district, fountain, altar and wave 10',()=>{
  const m=run({variant:'expedition'}),p=m.players[0];
  p.obols=4000;
  m.horde.next=90;
  for (const key of ['gate','district','fountain']) {buy(m,p,key);ticks(m,1);}
  Object.assign(p,m.map.zone);
  ticks(m,721);
  assert.equal(m.horde.stage,4);
  assert.ok(!m.over);
  hit(m,p,wave(m,10));
  m.horde.queue=0;
  ticks(m,1);
  assert.equal(m.winner,0);
});

test('temple damage can end Siege and Nightmare limits recovery',()=>{
  const m=run({variant:'siege'});
  ticks(m,34);
  m.zstate.temple=1;
  Object.assign(m.zombies[0],m.map.zone);
  ticks(m,130);
  assert.equal(m.zstate.temple,0);
  assert.equal(m.winner,1);
  const n=run({variant:'nightmare'});
  assert.ok(n.players[0].passives.regenRate<m.players[0].passives.regenRate);
});
