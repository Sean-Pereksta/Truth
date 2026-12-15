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
  tunnel.run(1,{crouch:true}); // Crouch before walking to avoid buffering a slide.
  tunnel.run(30,{forward:1,crouch:true});
  tunnel.run(30,{forward:1});
  assert.ok(tunnel.p.z<0 && tunnel.p.crouch && !tunnel.p.slide);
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
  // A 5.5 m gap can now be cleared without touching the edge.
  const {p,run}=trial(ledge(3,{z0:6.2,z1:13}),ledge(3));
  p.z=12.2;
  p.y=3;
  // Launch at the edge instead of relying on a particular running speed.
  for(let i=0;i<60 && p.z>6.1;i++) run(1,{forward:1,sprint:true});
  assert.ok(p.grounded && p.z<=6.1);
  run(1,{jump:true,forward:1});
  run(28,{forward:1});
  assert.ok(p.speed>8.3);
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

test('warriors reach 6 m/s walking and 8.4 m/s sprinting without speeding up the horde',()=>{
  for(const isZombie of [false,true]) {
    const {p,run}=trial();
    p.isZombie=isZombie;
    const scale=isZombie ? 1 : 1.2;
    run(20,{forward:1});
    assert.ok(Math.abs(p.speed-5*scale)<1e-6);
    run(20,{forward:1,sprint:true});
    assert.ok(Math.abs(p.speed-7*scale)<1e-6);
  }
});

test('faster sprints take ten ticks to reach full speed or stop and still respect analog input',()=>{
  const {p,run}=trial();
  run(9,{forward:1,sprint:true});
  assert.ok(p.speed<8.4);
  run(1,{forward:1,sprint:true});
  assert.ok(Math.abs(p.speed-8.4)<1e-6);
  run(9);
  assert.ok(p.speed>0);
  run(1);
  assert.equal(p.speed,0);
  run(10,{right:.5});
  assert.ok(Math.abs(p.vx-3)<1e-6);
  run(15,{forward:1,right:1,sprint:true});
  assert.ok(Math.abs(p.speed-8.4)<1e-6);
});

test('a moving crouch tap slides from walking or sprinting, coasts and loses speed',()=>{
  const distance=sprint=>{
    const {p,run}=trial();
    run(20,{forward:1,sprint});
    const {z,speed,stamina}=p;
    run(1,{crouch:true});
    assert.equal(p.stamina,stamina-15);
    assert.ok(p.slide && p.crouch && bodyHeight(p)===1.18 && p.speed>speed);
    for(let i=1;i<39;i++) {
      const before=p.speed;
      run(1,{yaw:Math.PI});
      assert.ok(p.slide && p.speed<before && p.vz<0 && p.x===0);
    }
    const d=z-p.z;
    run(1);
    assert.ok(!p.slide && !p.crouch && p.slideCooldown>0);
    return d;
  };
  const walk=distance(false), sprint=distance(true);
  assert.ok(walk>5.7 && walk<5.8 && sprint>6.8 && sprint<7);
});

test('side slides steer gradually, respond to slows and stop at walls',()=>{
  const {p,run}=trial();
  run(15,{right:1});
  run(1,{crouch:true,forward:1});
  assert.ok(p.slide && p.vx>10 && p.vz<0 && p.vz>-.5);
  run(15,{forward:1});
  assert.ok(p.vx>5 && p.vz< -2);
  const before=p.speed;
  p.moveScale=.68;
  run(1);
  assert.ok(p.speed<before*.68 && p.speed>before*.6);
  const wall=trial(ledge(4,{z0:-2.04,z1:-2}));
  wall.run(12,{forward:1});
  wall.run(1,{crouch:true});
  assert.ok(wall.p.slide);
  wall.run(12,{forward:1});
  assert.ok(!wall.p.slide && wall.p.slideCooldown && wall.p.speed===0);
  assert.equal(wall.p.z,-2+.38);
});

test('a slide fits under low cover and stays crouched until the exit',()=>{
  const {p,run}=trial(ledge(3,{base:1.2,z0:-7,z1:-2}));
  run(15,{forward:1});
  run(1,{crouch:true});
  run(43,{forward:1});
  assert.ok(!p.slide && p.crouch && p.z< -5 && p.z> -7);
  run(65,{forward:1});
  assert.ok(!p.crouch && p.z< -7.38);
});

test('a stationary hold crouches, a simultaneous directional tap is buffered and cannot chain',()=>{
  const {p,run}=trial();
  run(1,{crouch:true});
  run(12,{forward:1,crouch:true});
  assert.ok(p.crouch && !p.slide && p.stamina===100);
  run(12);
  run(1,{right:1,crouch:true});
  run(4,{right:1});
  assert.ok(p.slide && p.vx>7);
  run(45,{right:1});
  run(1,{right:1,crouch:true});
  assert.ok(!p.slide && p.slideCooldown>0);
  run(45,{right:1,crouch:true});
  assert.ok(!p.slide && !p.slideCooldown);
  run(4,{right:1});
  run(1,{right:1,crouch:true});
  assert.ok(p.slide);
  resetMotion(p);
  assert.ok(!p.slide && !p.slideCooldown);
});

test('Dune Silk recovers sooner outside fixed competitions',()=>{
  for(const mode of ['team','gun','race','zombies']) {
    const {m,p,run}=trial();
    m.mode=mode;
    p.armor=4;
    run(12,{forward:1});
    run(1,{crouch:true});
    assert.equal(p.slideCooldown,mode==='team'||mode==='zombies' ? 1.05 : 1.45);
  }
});

test('Flow bypasses stamina limits only while active, including at exhaustion',()=>{
  const useFlow=p=>Object.assign(p,{ability:'flow',active:1,stamina:0,rest:.8,winded:true});
  const {p,run}=trial();
  useFlow(p);
  run(18,{forward:1,sprint:true});
  assert.ok(p.sprint && p.stamina===0);
  run(1,{crouch:true});
  assert.ok(p.slide && p.stamina===0);
  const gap=trial();
  useFlow(gap.p);
  gap.run(1,{jump:true});
  assert.ok(gap.p.vy>0);
  const wall=trial(ledge(2.1,{handhold:true}));
  useFlow(wall.p);
  wall.run(1,{forward:1,jump:true});
  assert.ok(wall.p.climb);
  const tired=trial();
  useFlow(tired.p);
  tired.p.active=0;
  tired.run(18,{forward:1,sprint:true});
  assert.ok(!tired.p.sprint);
  tired.run(1,{crouch:true,jump:true});
  assert.ok(!tired.p.slide && tired.p.grounded);
});
