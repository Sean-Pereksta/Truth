import {test} from 'node:test';
import assert from 'node:assert/strict';
import {getMap} from './maps.js';
import {Match} from './match.js';
import {flagOrder} from './flag-tactics.js';

const dt=1/60;
const game=(options={})=>new Match({mode:'relic',map:getMap('citadel'),humans:0,count:8,seed:32,...options});
function place(p,z) {
  Object.assign(p,{x:0,y:0,z,yaw:0,pitch:0,shield:0});
  p.brain.think=0;
}

test('one home guard recruits a second line under pressure and releases it when safe',()=>{
  const m=game(),team=m.players.filter(p=>!p.team);
  team.forEach((p,i)=>place(p,22-i*10));
  function jobs() {
    for(const p of team)flagOrder(m,p,null);
    return team.map(p=>p.brain.flagRole);
  }
  assert.deepEqual(jobs(),['guard','raid','raid','raid']);
  team[0].brain.memory={x:2,z:19,at:m.time,seen:true};
  assert.deepEqual(jobs(),['guard','screen','raid','raid']);
  m.time+=2;
  assert.deepEqual(jobs(),['guard','raid','raid','raid']);
  m.remaining=20;
  m.scores=[2,1];
  assert.deepEqual(jobs(),['guard','screen','raid','raid']);
});

test('both relics taken splits the team into a runner, escort, pursuer and cutoff',()=>{
  const m=game(),team=m.players.filter(p=>!p.team),thief=m.players[1];
  team.forEach((p,i)=>place(p,[22,10,-10,-20][i]));
  place(thief,19);
  m.state.carriers=[thief.id,team[3].id];
  const goals=team.map((p,i)=>flagOrder(m,p,i===0?thief:null));
  assert.deepEqual(team.map(p=>p.brain.flagRole),['pursue','intercept','escort','return']);
  assert.equal(goals[0].z,thief.z);
  assert.ok(goals[1].z<thief.z && goals[1].z>m.map.zone.z);
  assert.ok(goals[2].z>team[3].z && Math.abs(goals[2].x)>1);
  assert.equal(goals[3],m.state.bases[0]);
  // A lost carrier's new position cannot leak into the team's prediction.
  thief.x=16;
  m.time+=.4;
  const guess=flagOrder(m,team[0],null);
  assert.equal(guess.x,0);
  assert.ok(guess.z<19);
});

test('bots escort a human and immediately take over a raid after a lost relic',()=>{
  const m=game({humans:1,count:4}),[human,,bot]=m.players;
  place(human,-18);
  place(bot,-10);
  m.state.carriers[1]=human.id;
  flagOrder(m,bot,null);
  assert.equal(bot.brain.flagRole,'escort');
  assert.equal(human.brain.flagRole,undefined);
  m.state.carriers[1]=-1;
  human.hp=0;
  assert.equal(flagOrder(m,bot,null),m.state.bases[1]);
  assert.equal(bot.brain.flagRole,'raid');
});

test('a raider can abandon an exposed central crossing and finish the flank',()=>{
  const m=game({count:2}),p=m.players[0];
  place(p,24);
  assert.equal(flagOrder(m,p,null),m.state.bases[1]);
  p.brain.memory={...m.map.zone,at:0,seen:true};
  const side=flagOrder(m,p,null);
  assert.ok(Math.abs(side.x)>6);
  Object.assign(p,side);
  assert.equal(flagOrder(m,p,null),m.state.bases[1]);
});

test('a visible thief outranks a closer decoy but cannot be targeted while hidden',()=>{
  const m=game({count:4}),p=m.players[0];
  m.players.forEach((a,i)=>place(a,[0,-4,5,-8][i]));
  m.state.carriers[0]=3;
  m.bot(p,dt);
  assert.equal(p.brain.target,3);
  m.players[3].hidden=true;
  p.brain.think=0;
  m.bot(p,dt);
  assert.equal(p.brain.target,1);
});

test('4v4 bots steal and deliver a relic through ordinary movement and scoring',()=>{
  const m=game({limit:1}),jobs=new Set();
  // Local slot zero takes explicit inputs even in a bot-only simulation.
  for(let i=0;i<60*90 && !m.over;i++) {
    m.step(dt,[m.bot(m.players[0],dt)]);
    m.events.length=0;
    for(const p of m.players)jobs.add(p.brain.flagRole);
  }
  for(const job of ['guard','raid','return','escort','pursue','intercept'])assert.ok(jobs.has(job),job);
  assert.ok(m.over);
  assert.equal(m.scores[m.winner],1);
  assert.ok(m.players.some(p=>p.captures===1 && p.team===m.winner));
});
