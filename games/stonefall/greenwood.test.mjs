import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {Match} from './match.js';
import {ARENAS,getMap} from './maps.js';
import {gameSettings,modes,restoreSetup,validGame} from './setup.js';
import {canStand,blockTime} from './movement.js';
import {objectiveLabel} from './objectives.js';
import {CRYSTAL_HP,attackerTeam,batter,fortify} from './siege.js';
import {Replica,pack} from './sync.js';
import {ArenaEffects} from './arenaFx.js';

const dt=1/60;
function game(options={}){
  return new Match({map:getMap('greenwood'),mode:'siege',count:2,humans:2,seed:28,...options});
}
const strike=(m,c,damage=CRYSTAL_HP)=>batter(m,m.players[attackerTeam(m)],c,damage,c.x,1.3,c.z+.73);
function advance(m,ticks){
  for(let i=0;i<ticks;i++)m.step(dt,[{},{}]);
}

test('Greenwood adds 50–75% more playable area and keeps every non-crystal ruleset',()=>{
  const map=getMap('greenwood');
  for(const id in ARENAS)if(id!==map.id){
    const ratio=(map.size/getMap(id).size)**2;
    assert.ok(ratio>=1.5&&ratio<=1.75);
  }
  for(const mode in modes){
    const setup=restoreSetup({mode,map:map.id,count:2});
    const settings={...gameSettings(setup),seed:4};
    assert.ok(validGame(settings));
    const m=new Match({...settings,map:getMap(settings.map,settings)});
    assert.equal(!!m.crystals,mode==='siege');
    assert.equal(m.blocks.some(b=>b.kind==='crystal'),mode==='siege');
    m.step(dt);
    assert.ok(!m.over);
    assert.equal(m.map.id,mode==='lava'?'caldera':map.id);
  }
  const coOp=game({mode:'zombies',variant:'siege'});
  assert.equal(coOp.gates.length,2);
  assert.ok(!coOp.crystals);
  const fortified=fortify(map,{mode:'siege'});
  assert.equal(fortify(fortified,{mode:'siege'}),fortified);
  assert.equal(fortified.blocks.filter(b=>b.kind==='crystal').length,3);
  assert.ok(!map.blocks.some(b=>b.destructible));
});

test('all three sites are shielded from spawn, stop shots and open individually',()=>{
  const m=game(),[a,b]=m.players;
  assert.equal(m.limit,2);
  assert.deepEqual(m.scores,[0,0]);
  assert.match(objectiveLabel(m,a),/Destroy crystals/);
  assert.match(objectiveLabel(m,b),/Defend crystals/);
  assert.ok(a.z>0 && b.z<0);
  assert.equal(m.gates,undefined);
  for(const c of m.crystals){
    assert.ok(!canStand(m,c.x,0,c.z));
    for(const s of m.map.spawns.slice(0,8)){
      assert.ok(m.blocks.some(w=>w.kind!=='crystal'&&
        blockTime(w,s.x,1.57,s.z,c.x-s.x,0,c.z-s.z)<1));
    }
  }
  Object.assign(a,m.map.zone);
  advance(m,31*60);
  assert.deepEqual(m.scores,[0,0]);
  let left=3;
  for(const i of [2,0,1]){
    const c=m.crystals[i];
    assert.equal(c.hp,CRYSTAL_HP);
    assert.equal(batter(m,b,c,9999,c.x,1,c.z),false);
    assert.ok(strike(m,c,CRYSTAL_HP-1));
    assert.equal(c.hp,1);
    assert.equal(c.lastHit,m.time);
    assert.equal(m.over,false);
    assert.ok(strike(m,c));
    assert.equal(strike(m,c),false);
    assert.ok(c.disabled&&canStand(m,c.x,0,c.z));
    left--;
    assert.deepEqual(m.scores,[Number(!left),0]);
    assert.ok(objectiveLabel(m,a).includes(left+' left'));
    assert.equal(a.captures,3-left);
    assert.equal(m.over,false);
    assert.notEqual(m.goal(a),c);
  }
  assert.equal(m.state.intermission,3);
  assert.equal(m.winner,-1);
  assert.equal(a.kills,0);
});

test('one HP on a single crystal wins the three-minute round and a second win ends the series early',()=>{
  const m=game({duration:1}),[a,b,c]=m.crystals;
  assert.equal(m.remaining,180);
  assert.equal(CRYSTAL_HP,1400);
  strike(m,a);strike(m,b);strike(m,c,CRYSTAL_HP-1);
  advance(m,60*180-1);
  assert.ok(m.remaining>0&&!m.state.intermission);
  advance(m,1);
  assert.equal(m.remaining,0);
  assert.deepEqual(m.scores,[0,1]);
  assert.ok(!m.over);
  assert.equal(strike(m,c),false);
  assert.ok(new Replica(game()).receive(pack(m)));
  advance(m,180);
  assert.equal(m.state.round,2);
  assert.equal(m.remaining,180);
  assert.equal(batter(m,m.players[0],a,100,0,0,0),false);
  for(const site of m.crystals)strike(m,site);
  assert.ok(m.over);
  assert.equal(m.winner,1);
  assert.deepEqual(m.scores,[0,2]);
  advance(m,181);
  assert.equal(m.state.round,2);
  assert.ok(new Replica(game()).receive(pack(m)));
});

test('a tied series swaps twice, resets damage, changes respawn times and awards a single 2–1 win',()=>{
  const m=game(),[gold,red]=m.players;
  const guest=game(),peer=new Replica(guest);
  assert.ok(peer.receive(pack(m)));
  for(let round=1;round<=3;round++){
    const [attack,defend]=round===2?[red,gold]:[gold,red];
    assert.equal(m.state.round,round);
    assert.equal(m.remaining,180);
    assert.equal(attack.y,0);
    assert.ok(attack.z>30&&defend.y===5.4&&defend.z<-26);
    assert.ok(m.crystals.every(c=>c.hp===1400&&!c.disabled&&c.lastHit<0&&!canStand(m,c.x,0,c.z)));
    assert.match(objectiveLabel(m,attack),/Destroy crystals/);
    assert.match(objectiveLabel(m,defend),/Defend crystals/);
    attack.shield=defend.shield=0;
    m.hit(attack,defend,0,false,0,1,0,999);
    m.hit(defend,attack,0,false,0,1,0,999);
    assert.equal(attack.respawn,2.8);
    assert.equal(defend.respawn,6);
    advance(m,360);
    assert.ok(attack.hp&&attack.z>30&&defend.hp&&defend.y===5.4);
    m.fire(attack);
    assert.ok(m.projectiles.length);
    for(const c of m.crystals)strike(m,c);
    assert.equal(m.projectiles.length,0);
    assert.equal(m.spent.length,0);
    if(round===3)break;
    const frozen=m.remaining;
    advance(m,179);
    assert.equal(m.remaining,frozen);
    assert.equal(m.state.round,round);
    advance(m,1);
    // Drop every intermission update, including the spawn events.
    assert.ok(peer.receive(pack(m)));
    assert.deepEqual(guest.scores,m.scores);
    assert.equal(guest.state.round,round+1);
    assert.equal(guest.remaining,180);
    assert.ok(guest.crystals.every(c=>c.hp===1400&&!c.disabled));
    assert.equal(guest.players[attack.id].y,5.4);
  }
  assert.ok(m.over&&m.winner===0);
  assert.deepEqual(m.scores,[2,1]);
  assert.ok(peer.receive(pack(m)));
  assert.ok(guest.over&&guest.winner===0);
  assert.equal(gold.captures,6);
  assert.equal(red.captures,3);
});

test('only Crystal Siege overrides the saved time and round target',()=>{
  const custom=restoreSetup({map:'greenwood',mode:'siege',duration:900,limit:8});
  const settings={...gameSettings(custom),seed:11};
  assert.ok(validGame(settings));
  assert.equal(settings.duration,180);
  assert.equal(settings.limit,2);
  assert.ok(!validGame({...settings,duration:300}));
  assert.ok(!validGame({...settings,limit:1}));
  assert.equal(gameSettings({...custom,map:'harbor'}).duration,900);
  assert.equal(gameSettings({...custom,mode:'team'}).duration,900);
});

test('direct shots, discs and close hits share crystal health, walls and friendly fire rules',()=>{
  const m=game(),[p,q]=m.players,c=m.crystals[2];
  for(const weapon of [0,6,2,18]){
    Object.assign(p,{x:c.x,y:0,z:c.z+2,weapon,yaw:0,pitch:0});
    const before=c.hp;
    m.fire(p);
    if(m.projectiles.length)m.advance(m.projectiles.pop(),.12);
    assert.ok(c.hp<before);
  }
  const hp=c.hp;
  Object.assign(q,{x:c.x,y:0,z:c.z-2,weapon:0,yaw:Math.PI,pitch:0});
  m.fire(q);m.advance(m.projectiles.pop(),.12);
  assert.equal(c.hp,hp);
  Object.assign(p,{x:c.x,y:0,z:-8,weapon:1,yaw:0,pitch:0});
  m.fire(p);m.advance(m.projectiles.pop(),.3);
  assert.equal(c.hp,hp);
});

test('real casts pass through the four cabin windows and fort slots but stop at the sills',()=>{
  const m=game(),[p,q]=m.players;
  const rows=[];
  for(const sign of [-1,1]){
    for(const z of [0,18])rows.push([sign*13.6,5.4,z-1,z-4]);
    rows.push([sign*6,0,-14,-10]);
  }
  for(const [x,y,z,to] of rows){
    Object.assign(p,{x,y,z,weapon:1,pitch:0,yaw:z>to?0:Math.PI,crouch:false});
    Object.assign(q,{x,y,z:to,shield:0,hp:150});
    assert.ok(m.visible(p,q));
    m.fire(p);m.advance(m.projectiles.pop(),.1);
    assert.ok(q.hp<150);
    const hp=q.hp;
    p.crouch=true;
    m.fire(p);m.advance(m.projectiles.pop(),.1);
    assert.equal(q.hp,hp);
  }
});

test('complete snapshots repair dropped crystal updates and reject inconsistent data atomically',()=>{
  const host=game(),guest=game(),peer=new Replica(guest);
  assert.ok(peer.receive(pack(host)));
  host.step(dt);
  strike(host,host.crystals[0]);
  const missed=pack(host);
  host.step(dt);
  strike(host,host.crystals[2],72);
  for(const mutate of [f=>delete f.crystals,f=>f.crystals.pop(),
      f=>f.crystals[0][0]=.5,f=>f.crystals[2][0]=-1,f=>f.crystals[2][0]=CRYSTAL_HP+1,
      f=>f.crystals[1][1]=NaN,f=>f.crystals[1][1]=999999,f=>f.scores[1]=1,
      f=>f.crystals.forEach(c=>c[0]=0),f=>f.state.round=4,f=>f.remaining=181]){
    const f=pack(host);
    mutate(f);
    assert.equal(peer.receive(f),false);
    assert.equal(guest.crystals[0].hp,CRYSTAL_HP);
  }
  assert.ok(peer.receive(pack(host,host.events)));
  assert.equal(peer.receive(missed),false);
  assert.ok(guest.crystals[0].disabled);
  assert.ok(canStand(guest,guest.crystals[0].x,0,guest.crystals[0].z));
  assert.equal(guest.crystals[2].hp,CRYSTAL_HP-72);
  assert.ok(Math.abs(guest.crystals[2].lastHit-host.time)<.001);
  assert.equal(guest.players[0].captures,1);
  strike(host,host.crystals[1]);strike(host,host.crystals[2]);
  assert.ok(peer.receive(pack(host)));
  assert.ok(!guest.over&&guest.state.intermission===3);
  assert.deepEqual(guest.scores,[1,0]);
});

test('crystal batches, markers and fragments follow damage, sides and mode changes',()=>{
  const old=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}})})};
  try{
    const m=game(),fx=new ArenaEffects(new T.Group());
    fx.update(m,1);
    const {gems,tiers,shells}=fx.models;
    assert.equal(gems.count,21);
    assert.equal(tiers.count,15);
    for(const v of gems.instanceMatrix.array)assert.ok(Number.isFinite(v));
    assert.ok(shells.every(mesh=>!mesh.visible));
    const shell=shells[1];
    let count=0;
    for(let stage=1;stage<=5;stage++){
      strike(m,m.crystals[1],stage===1?1:CRYSTAL_HP/5);
      m.time+=.4;
      fx.update(m,m.time);
      assert.ok(shell.visible);
      assert.ok(shell.geometry.drawRange.count>count);
      count=shell.geometry.drawRange.count;
      assert.equal(shell.position.z,m.crystals[1].z);
      assert.ok(!shells[0].visible&&!shells[2].visible);
    }
    assert.equal(count,shell.geometry.attributes.position.count);
    for(const v of shell.geometry.attributes.position.array)assert.ok(Number.isFinite(v));
    strike(m,m.crystals[1]);
    fx.update(m,2);
    assert.ok(!shell.visible);
    for(const p of m.players){
      fx.objectives(m,p,2);
      assert.deepEqual(fx.goals.map(g=>g.group.visible),[true,false,true]);
    }
    assert.equal(gems.count,14);
    assert.ok(fx.sparks.count>30);
    fx.update(game({mode:'team'}),3);
    assert.ok(!gems.visible&&!tiers.visible);
  }finally{
    if(old===undefined)delete globalThis.document;
    else globalThis.document=old;
  }
});
