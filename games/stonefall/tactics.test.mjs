import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,getMap} from './maps.js';
import {Match} from './match.js';
import {siegeOrder} from './tactics.js';

const dt=1/60;
function match(teams,restriction=-1){
  return new Match({map:getMap('greenwood'),mode:'siege',seed:208,count:teams.length,
    restriction,bots:teams.map(team=>({team}))});
}

test('even a full garrison of recruit bots drops onto the sanctum floor',()=>{
  for(const id of Object.keys(ARENAS)){
    const m=new Match({map:getMap(id),mode:'siege',count:12,difficulty:'recruit',seed:63,
      bots:[{team:0},...Array(11).fill({team:1})]});
    const guards=m.players.slice(1),landed=new Set();
    assert.ok(guards.every(p=>p.y>0),id);
    for(let i=0;i<180&&landed.size<guards.length;i++){
      m.step(dt);
      for(const p of guards)if(p.y===0)landed.add(p.id);
    }
    assert.equal(landed.size,guards.length,id);
  }
});

test('assault pairs take different heights and trade who covers the next crossing',()=>{
  const m=match([1,0,0,0,0]),[,a,b,c,d]=m.players;
  const [west,,east,highWest,,highEast]=m.map.siegeRoutes;
  for(const [p,lane] of [[a,west],[b,highWest],[c,east],[d,highEast]]){
    Object.assign(p,lane.path[0]);
    siegeOrder(m,p,m.skill,null);
    assert.equal(p.brain.order.lane,lane);
  }
  assert.deepEqual([a.brain.hold,b.brain.hold],[false,true]);
  m.time=3.2;
  Object.assign(a,west.path[1]);
  for(const p of [a,b])siegeOrder(m,p,m.skill,null);
  assert.deepEqual([a.brain.hold,b.brain.hold],[true,false]);
  m.crystals[0].hp=0;
  m.crystals[0].disabled=true;
  for(const p of [a,b]){
    siegeOrder(m,p,m.skill,null);
    assert.ok(p.brain.order.crystal.hp);
  }
});

function sentry(){
  const m=match([0,1]),[q,p]=m.players;
  const {guard,watch}=m.map.siegeRoutes[1];
  Object.assign(q,watch,{shield:0});
  Object.assign(p,guard,{yaw:Math.atan2(guard.x-watch.x,guard.z-watch.z),pitch:0});
  p.brain.think=0;
  assert.ok(m.visible(p,q));
  return {m,p,q};
}

test('sentries duck behind a firing sill during the cooldown',()=>{
  const {m,p,q}=sentry();
  assert.ok(!m.visible({...p,crouch:true},q));
  p.cooldown=.8;
  assert.ok(m.bot(p,dt).crouch);
  m.time+=1;
  p.cooldown=0;
  assert.ok(!m.bot(p,dt).crouch);
});

test('pinning fire uses a brief past sighting, never a hidden position or a sound',()=>{
  const {m,p,q}=sentry();
  m.bot(p,dt);
  const memory=p.brain.memory;
  assert.ok(memory.seen);
  q.hidden=true;
  q.x+=20;
  m.time=.6;
  Object.assign(p.brain,{wait:0,think:0,errorX:0,errorY:0});
  const input=m.bot(p,dt);
  assert.equal(p.brain.target,-1);
  assert.equal(p.brain.volley,memory);
  assert.equal(input.fire,true);
  assert.equal(input.yaw,p.yaw);
  for(const at of [0,2]){
    m.time=2.2;
    Object.assign(p.brain,{think:0,wait:0,memory:{...memory,at,seen:!at}});
    assert.equal(m.bot(p,dt).fire,false);
    assert.equal(p.brain.volley,null);
  }
});

test('a crystal alarm draws a reserve while the opposite flank stays screened',()=>{
  const m=match([0,1,1,1]),[,reserve,west,east]=m.players;
  const positions=()=>[reserve,west,east].map(p=>siegeOrder(m,p,m.skill,null));
  const [home,post]=positions();
  m.crystals[2].lastHit=m.time;
  const [response,left,right]=positions();
  assert.deepEqual(left,post);
  for(const p of [response,right])assert.ok(Math.hypot(p.x-15,p.z+19)<4);
  assert.notDeepEqual(response,right);
  m.time+=6;
  assert.deepEqual(positions()[0],home);
});

test('unopposed attackers use real movement and attacks to finish all three sites',()=>{
  for(const restriction of [-1,2]){
    const m=match([1,0,0,0,0],restriction);
    m.players[0].hidden=true;
    for(let i=0;i<60*150&&!m.state.intermission;i++){
      m.step(dt);
      m.events.length=0;
    }
    assert.deepEqual(m.scores,[1,0],'restriction '+restriction);
    assert.ok(m.crystals.every(c=>!c.hp));
    assert.ok(m.players.some(p=>p.climbs&&p.shots));
    assert.equal(m.players.reduce((n,p)=>n+p.captures,0),3);
    for(let i=0;i<60*6;i++)m.step(dt);
    assert.equal(m.state.round,2);
    // The same Gold bots now leave the upper room and cover the fort.
    for(const p of m.players.slice(1)){
      assert.ok(p.brain.deployed);
      assert.ok(p.brain.order);
      assert.equal(p.team,0);
    }
    assert.ok(m.crystals.every(c=>c.hp===c.maxHp));
  }
});

test('Crimson sentries become the assault team and can win the series',()=>{
  const m=match([0,1,1,1,1]);
  for(let i=0;i<60*5;i++)m.step(dt);
  const sentries=m.players.slice(1);
  assert.ok(sentries.every(p=>p.brain.deployed));
  m.remaining=.001;
  for(let i=0;i<60*4;i++)m.step(dt);
  assert.equal(m.state.round,2);
  assert.deepEqual(m.scores,[0,1]);
  assert.ok(sentries.every(p=>p.team===1&&p.z>0&&!p.brain.deployed));
  m.players[0].hidden=true;
  for(let i=0;i<60*150&&!m.over;i++){
    m.step(dt);
    m.events.length=0;
  }
  assert.deepEqual(m.scores,[0,2]);
  assert.equal(m.winner,1);
  assert.equal(sentries.reduce((n,p)=>n+p.captures,0),3);
});
