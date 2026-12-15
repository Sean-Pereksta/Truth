import {test} from 'node:test';
import assert from 'node:assert/strict';
import {walk,move,resetMotion,bodyHeight,eye,blockTime,canStand} from './movement.js';

const ledge=(h,extra={})=>({x0:-2,x1:2,z0:-4,z1:0,h,...extra});
function trial(...blocks) {
  const m={blocks,edge:24};
  const p={x:0,y:0,z:.65,vx:0,vy:0,vz:0,yaw:0,pitch:0,passives:{walk:5,sprint:7}};
  resetMotion(p);
  function run(n,input={}) {
    for(let i=0;i<n;i++) {
      walk.call(m,p,input,1/60);
      assert.ok(canStand(m,p.x,p.y,p.z,bodyHeight(p)), 'body clear every tick');
    }
  }
  return {p,m,run};
}

test('swept segments stop on an elevated floor from either side and pass below',()=>{
  const deck=ledge(3,{base:2.5});
  assert.equal(blockTime(deck,0,1,6,0,0,-12),Infinity);
  assert.equal(blockTime(deck,0,1,-1,0,3,0),.5);
  assert.equal(blockTime(deck,0,4,-1,0,-4,0),.25);
  assert.equal(blockTime(deck,0,2.7,6,0,0,-12),.5);
  deck.disabled=true;
  assert.equal(blockTime(deck,0,1,-1,0,3,0),Infinity);
});

test('stairs can be run up and down, high-speed pushes never cross a thin wall',()=>{
  const {p,m,run}=trial(...Array.from({length:9},(_,i)=>ledge(.3*(i+1),{z1:-.62*i,z0:-.62*(i+1)})));
  run(51,{forward:1,sprint:true});
  assert.ok(Math.abs(p.y-2.7)<1e-5 && p.grounded);
  run(90,{forward:-1});
  assert.equal(p.y,0);
  m.blocks.push(ledge(8,{z1:-7,z0:-7.03}));
  move.call(m,p,0,-22);
  assert.ok(p.z>=-7+.38);
});

test('vault, mantle, designated grab and ladder have separate costs and durations',()=>{
  for (const [h,extra,kind,cost] of [[.85,{},'vault',6],[1.5,{},'mantle',12],
      [2.1,{handhold:true},'grab',20],[5.2,{ladder:'south'},'ladder',20]]) {
    const {p,run}=trial(ledge(h,extra));
    run(1,{forward:1,jump:true});
    assert.equal(p.climb.kind,kind);
    assert.equal(p.stamina,100-cost);
    const ticks=Math.ceil(60*p.climb.duration);
    run(ticks,{forward:1});
    assert.equal(p.y,h);
    assert.equal(p.climbs,1);
    assert.ok(p.grounded && p.z<0);
    run(70,{forward:1});
    run(80);
    assert.equal(p.y,0);
    resetMotion(p);
    assert.equal(p.climbs,1);
    assert.ok(p.distance>4);
  }
});

test('takeoff height limits hold in midair and a ledge grab can be released',()=>{
  for(const b of [ledge(1.55),ledge(2.2,{handhold:true}),ledge(2.5,{ladder:'north'})]) {
    const {p,run}=trial(b);
    p.z=2.1;
    run(60,{forward:1,jump:true});
    assert.equal(p.y,0);
    assert.equal(p.z,.38);
    assert.equal(p.climbs,0);
  }
  const {p,run}=trial(ledge(1.4));
  p.z=2.1;
  run(1,{forward:1,jump:true});
  run(26,{forward:1});
  assert.ok(p.climb);
  run(25);
  assert.ok(p.climb && p.y<1.4);
  run(35,{forward:-1});
  assert.equal(p.y,0);
  assert.equal(p.climbs,0);
});

test('roof stops jumping, blocks unsafe mantles and forces crouch until clear',()=>{
  const {p,run}=trial(ledge(3,{base:2.25}));
  p.z=-2;
  run(6,{jump:true});
  assert.ok(p.y<=.35001);
  const blocked=trial(ledge(1.2),ledge(3,{base:2.9}));
  blocked.run(55,{forward:1,jump:true});
  assert.equal(blocked.p.z,.38);
  const tunnel=trial(ledge(5,{base:1.25}));
  tunnel.run(20,{forward:1});
  assert.equal(tunnel.p.z,.38);
  tunnel.run(30,{forward:1,crouch:true});
  tunnel.run(30,{forward:1});
  assert.ok(tunnel.p.z<0 && tunnel.p.crouch);
  tunnel.run(70,{forward:1});
  assert.ok(!tunnel.p.crouch);
});

test('stamina, sprint slide, quiet movement, timed landing and downed crawl',()=>{
  const {p,run}=trial();
  run(60,{forward:1,sprint:true});
  assert.ok(Math.abs(p.stamina-94)<1e-5 && p.noise>0);
  run(1,{forward:1,crouch:true});
  assert.ok(p.slide>0 && Math.abs(p.stamina-79)<1e-5);
  run(65,{forward:1,crouch:true});
  assert.ok(p.noise===0 && p.stamina>79);
  p.downed=25;
  run(10,{forward:1,sprint:true,jump:true});
  assert.ok(p.speed<1.36 && p.grounded && eye(p)===.5);
  const fall=duck=>{
    const a=trial();
    a.p.y=4;
    a.run(34);
    a.run(5,{crouch:duck});
    return a.p.landing;
  };
  assert.ok(fall(true)<fall(false));
});

test('climbers pursue roof occupants, crawlers fit below low covers',()=>{
  const {p,run}=trial(ledge(6));
  p.kind='climber';
  run(120,{forward:1});
  assert.equal(p.y,6);
  const a=trial(ledge(1.5,{base:.75}));
  a.p.kind='crawler';
  a.run(20,{forward:1,crouch:true});
  assert.ok(a.p.z<0);
});

test('a sprint jump carries momentum and can catch the edge of a wide gap',()=>{
  const {p,run}=trial(ledge(3,{z0:5.5,z1:13}),ledge(3));
  p.z=11;
  p.y=3;
  run(51,{forward:1,sprint:true});
  run(1,{jump:true,forward:1});
  run(28,{forward:1});
  assert.ok(p.speed>6.95);
  run(36,{forward:1});
  assert.equal(p.y,3);
  assert.equal(p.climbs,1);
});

test('exhaustion preserves walking and recovers into a sustained sprint',()=>{
  const {p,run}=trial();
  p.stamina=.2;
  const input={forward:1,sprint:true};
  run(70,input);
  assert.ok(!p.sprint && p.stamina>1 && p.speed>4.99);
  run(50,input);
  assert.ok(p.sprint && p.stamina>8 && p.speed>6.99);
});
