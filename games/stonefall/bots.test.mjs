import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Routes,SKILL,PERSONALITIES,botConfig,botKit,bot} from './bots.js';
import {validKit,slotWeapon,WEAPONS,presetCode} from './loadouts.js';
import {Match} from './match.js';
import {walk,resetMotion} from './movement.js';
import {getMap,ARENAS} from './maps.js';

const dt=1/60;
function fighter(id,x,z,difficulty='normal') {
  const p={id,x,y:0,z,hp:100,team:id,yaw:0,pitch:0,role:0,cooldown:0,
    passives:{walk:5,sprint:7},vx:0,vz:0,vy:0,speed:0,difficulty,
    brain:{think:0,shift:0,wait:0,target:-1}};
  resetMotion(p);
  return p;
}
function scene(map={size:48,zone:{x:0,z:0},blocks:[],spawns:[{x:0,z:10}]}) {
  const blocks=map.blocks.map(b=>({...b,x0:b.x-b.w/2,x1:b.x+b.w/2,z0:b.z-b.d/2,z1:b.z+b.d/2}));
  const players=[fighter(0,0,-8),fighter(1,0,0)];
  return {players,blocks,map,edge:map.size/2,time:0,mode:'team',routes:new Routes(blocks,map),
    actors:()=>players,actor:id=>players[id],random:()=>.6,isEnemy:(p,q)=>p.team!==q.team,
    stats:()=>({speed:31,range:36,cooldown:.41}),visible:()=>true,goal:()=>null};
}
test('six difficulties and per-slot presets',()=>{
  assert.deepEqual(Object.values(SKILL).map(v=>v.reaction*1000),[900,700,500,375,260,190]);
  const roster=p=>Array.from({length:8},(_,i)=>botConfig(p,'normal',i,1-i%2));
  assert.deepEqual(roster('balanced').map(b=>b.personality),PERSONALITIES);
  assert.equal(new Set(roster('mixed').map(b=>b.difficulty)).size,6);
  assert.equal(roster('legend').filter(b=>b.difficulty==='legendary').length,1);
  assert.ok(roster('elite').every(b=>b.team===0 || SKILL[b.difficulty].reaction<=.26));
});
test('bot variants cover all equipment without replacing player selections',()=>{
  const roster=Array.from({length:14},(_,i)=>botKit(i));
  assert.ok(roster.every(validKit));
  const ids=roster.flatMap(kit=>[0,1,2].map(slot=>slotWeapon(kit,slot)));
  assert.deepEqual(new Set(ids),new Set(WEAPONS.keys()));
  const settings={map:getMap(),count:9,humans:2,kits:[presetCode(4),presetCode(2)],seed:262};
  const m=new Match(settings);
  assert.deepEqual(m.players.slice(0,2).map(p=>p.kit),settings.kits);
  assert.deepEqual(m.players.slice(2,9).map(p=>p.kit),roster.slice(0,7));
  assert.deepEqual(new Match({...settings,seed:263}).players.slice(2,9).map(p=>p.kit),roster.slice(7));
  assert.ok(new Match({...settings,mode:'gun'}).players.every(p=>!p.kit && !p.weapon));
});
test('bot choices respond to movement, current frost, separation and mode restrictions',()=>{
  const m=scene(), [q,p]=m.players;
  function choice(index,d) {
    p.kit=botKit(index);p.brain.think=0;
    q.z=-d;
    const slot=bot.call(m,p,dt).weapon;
    return slot===undefined ? undefined : slotWeapon(p.kit,slot);
  }
  assert.equal(choice(0,2),8);
  assert.equal(choice(0,8),6);
  q.sprint=true;
  assert.equal(choice(0,8),7);
  assert.equal(choice(1,8),9);
  q.chill=1;
  assert.equal(choice(1,8),10);
  q.maxHp=q.hp=150;
  assert.equal(choice(3,2),11);
  assert.equal(choice(4,2),14);
  assert.equal(choice(4,11),12);
  q.burn=1;
  assert.equal(choice(4,11),16);
  q.burn=0;
  q.hp=55;
  assert.equal(choice(4,11),16);
  assert.equal(choice(5,2),17);
  assert.equal(choice(5,8),15);
  assert.equal(choice(5,14),13);
  assert.equal(choice(6,3.9),18);
  m.restriction=0;
  assert.equal(choice(1,8),9);
  m.mode='gun';
  assert.equal(choice(1,8),undefined);
});
test('skilled bot completes a timed Storm Sling release with the shared cooldown',()=>{
  const map={size:48,zone:{x:0,z:0},blocks:[],spawns:[{x:0,z:-8},{x:0,z:8}]};
  const m=new Match({map,count:2,difficulty:'legendary',restriction:1,seed:125,kits:[0,botKit(0)]});
  m.random=()=>.5;
  const [q,p]=m.players;
  q.shield=0;
  let held=0;
  for(let i=0;i<120 && !p.shots;i++) {
    m.step(dt);
    held=Math.max(held,p.charge);
  }
  assert.equal(p.weapon,7);
  assert.ok(held>=.48 && held<=.64);
  assert.equal(p.shots,1);
  assert.ok(p.perfect>0);
  assert.equal(p.cooldown,m.stats(p).cooldown);
});
test('a sighting expires and the bot cannot track changes behind a wall',()=>{
  const m=scene(),[q,p]=m.players;
  bot.call(m,p,dt);
  assert.equal(p.brain.target,q.id);
  m.visible=()=>false;
  q.x=13; q.y=3;
  for(let i=0;i<60;i++) {m.time+=dt;assert.ok(!bot.call(m,p,dt).fire);}
  assert.equal(p.brain.target,-1);
  assert.deepEqual(p.brain.memory,{x:0,y:0,z:-8,at:0,seen:true});
  for(let i=0;i<180;i++){m.time+=dt;bot.call(m,p,dt);}
  assert.equal(p.brain.memory,null);
});
test('noise from behind gives an approximate ground location and no lock',()=>{
  const m=scene(),[q,p]=m.players;
  q.z=6; q.y=4;
  bot.call(m,p,dt);
  assert.equal(p.brain.target,-1);
  assert.ok(!p.brain.memory);
  q.noise=.8;
  p.brain.think=0;
  bot.call(m,p,dt);
  assert.equal(p.brain.target,-1);
  assert.equal(p.brain.memory.seen,false);
  assert.equal(p.brain.memory.y,0);
  assert.notEqual(p.brain.memory.x,q.x);
});
test('the first shot waits for the configured reaction time',()=>{
  for(const [rank,skill] of Object.entries(SKILL)) {
    const m=scene(), p=m.players[1];
    p.difficulty=rank;
    while(m.time<1.5 && !bot.call(m,p,dt).fire) m.time+=dt;
    assert.ok(Math.abs(m.time-skill.reaction)<2*dt,rank);
  }
});
test('allied bot prioritizes a safe nearby revival',()=>{
  const m=scene(),[ally,p]=m.players;
  m.mode='zombies';
  Object.assign(ally,{team:p.team,hp:0,downed:24,z:-1.5});
  for(let i=0;i<155;i++) {
    m.time+=dt;
    const input=bot.call(m,p,dt);
    assert.equal(input.use,true);
    assert.ok(!input.fire);
  }
});
test('routes distinguish overhead cover, crawl space and an opened gate',()=>{
  const a={x:0,y:0,z:3},b={x:0,y:0,z:-3};
  const gate={x0:-2,x1:2,z0:-.25,z1:.25,base:.95,h:3,station:0};
  const r=new Routes([gate]);
  assert.equal(r.clear(a,b),false);
  assert.equal(r.next(a,b,'crawl'),b);
  assert.notEqual(r.next(a,b),b);
  gate.disabled=true;
  assert.equal(r.next(a,b),b);
  gate.disabled=false;
  gate.base=2.4;
  assert.equal(r.clear(a,b),true);
});
for(const id of Object.keys(ARENAS))for(const difficulty of id==='bazaar'?['normal','recruit']:['normal']){
  test(id+' parkour checkpoints reachable on '+difficulty+' with normal controls and stamina',()=>{
    const m=scene(getMap(id)),p=m.players[1];
    m.mode='race';p.difficulty=difficulty;
    Object.assign(p,m.map.spawns[4]);
    let index=0;
    m.goal=()=>m.map.checkpoints[index];
    while(m.time<120 && m.goal()) {
      m.time+=dt;
      const q=m.goal(), input=bot.call(m,p,dt);
      walk.call(m,p,input,dt);
      if(Math.hypot(p.x-q.x,p.z-q.z)<1.75 && Math.abs(p.y-q.y)<.65) index++;
    }
    assert.equal(index,m.map.checkpoints.length);
    assert.ok(p.climbs>0);
  });
}
