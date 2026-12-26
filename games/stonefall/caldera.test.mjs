import test from 'node:test';
import assert from 'node:assert/strict';
import {getMap} from './maps.js';
import {Match} from './match.js';
import {chooseMode,chooseArena,gameSettings,playable,restoreSetup,selectOperation,validGame} from './setup.js';
import {BRIDGE_FALL,inLava,lavaHeight,lavaLabel,spectate,ascend} from './caldera.js';
import {canStand,floorAt} from './movement.js';
import {pack,Replica} from './sync.js';
import {expand,encode} from './wire.js';
import {predict,flightLead} from './forecast.js';
import {mutate,unlocked} from './outbreak.js';

const dt=1/60;
function make(mode='lava',count=8,options={}){
  const p=restoreSetup({mode,count,companions:3,...options});
  const s={...gameSettings(p),seed:1001};
  assert.ok(validGame(s));
  return new Match({...s,map:getMap(s.map,s)});
}
test('operation, arena and server validation use the same rotation',()=>{
  const p=restoreSetup({map:'frost'});
  chooseMode(p,'lava');
  chooseArena(p,'harbor');
  assert.deepEqual(Object.keys(playable(p)),['caldera']);
  assert.equal(gameSettings(p).map,'caldera');
  assert.equal(validGame({...gameSettings(p),seed:1,map:'citadel'}),false);
  chooseMode(p,'team');
  assert.equal(gameSettings(p).map,'frost');
  chooseMode(p,'infected');
  assert.equal(gameSettings(p).map,'greenwood');
  chooseMode(p,'zombies');
  chooseArena(p,'valley');
  selectOperation(p,'expedition');
  assert.equal(p.zombieMap,'forsaken');
  chooseArena(p,'harbor');
  selectOperation(p,'siege');
  assert.equal(p.zombieMap,'forsaken');
  assert.ok(!validGame({...gameSettings(p),seed:1,map:'harbor'}));
});
test('every staircase reaches the actual crown under walking physics, without jumping',()=>{
  const m=make(),p=m.players[0];
  for(const spawn of m.map.spawns)assert.ok(canStand(m,spawn.x,0,spawn.z));
  for(const yaw of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
    Object.assign(p,{x:Math.sin(yaw)*30,z:Math.cos(yaw)*30,y:0,yaw,vy:0,vx:0,vz:0});
    for(let i=0;i<280;i++)m.walk(p,{forward:1},dt);
    assert.equal(p.y,9);
  }
});
test('spawn roads are dry but stepping off a side reaches real lava before the flood',()=>{
  const m=make(),p=m.players[0];
  for(const s of m.map.spawns){
    assert.equal(floorAt(m,s.x,s.z),s.y);
    assert.equal(inLava(m,s),false);
  }
  Object.assign(p,{x:9,y:0,z:29,yaw:0});
  for(let i=0;i<45;i++)m.walk(p,{forward:1},dt);
  assert.equal(p.y,m.map.bed);
  assert.ok(inLava(m,p));
  assert.match(lavaLabel(m,p),/BURNING/);
  const replica=new Replica(make());
  assert.ok(replica.receive(pack(m,[])));
  assert.equal(replica.match.players[0].y,p.y);
});
test('ambient settings hide ash and vapor while the bridge warning and collapse remain visible',async()=>{
  const {Scene}=await import('./three.module.js');
  const {buildWorld}=await import('./world.js');
  const scene=new Scene(),world=buildWorld(scene,getMap('caldera'),'medium');
  const seams=scene.getObjectByName('Bridge warning'),slabs=scene.getObjectByName('Bridge slabs');
  const particles=[];
  scene.traverse(o=>{if(o.isPoints)particles.push(o);});
  assert.ok(particles.length);
  world.update(0,{time:40,duration:150});
  assert.ok(particles.every(o=>o.visible)&&!seams.visible&&slabs.visible);
  world.update(1,{time:BRIDGE_FALL-3,duration:150},2,false);
  assert.ok(particles.every(o=>!o.visible)&&seams.visible&&slabs.visible);
  world.update(2,{time:BRIDGE_FALL+1,duration:150},2,false);
  assert.ok(!seams.visible&&!slabs.visible);
  world.dispose();
  assert.equal(scene.children.length,0);
});
test('both flank jumps and a full bridge crossing work in each orientation',()=>{
  for(const s of [-1,1])for(const t of [-1,1])for(const turn of [false,true]){
    const m=make(),p=m.players[0],x=s*(turn?30:18),z=t*(turn?18:30);
    Object.assign(p,{x,z,y:0,yaw:Math.atan2(x,z),role:5});
    let cross=false;
    for(let i=0;i<480;i++){
      const input=ascend(m,p,dt);
      if(p.brain.lavaPlan==='cross')cross=true;
      m.walk(p,input,dt);m.time+=dt;
      assert.ok(!inLava(m,p));
    }
    assert.ok(cross&&p.climbs>=2);
    assert.ok(Math.min(Math.abs(p.x),Math.abs(p.z))<5.5&&p.y>=3.6);
  }
});
test('the eight side bridges telegraph and fall on the same host and guest tick on all clocks',()=>{
  for(const duration of [105,150,210]){
    const m=make('lava',2),guest=make('lava',2),replica=new Replica(guest);
    m.duration=guest.duration=duration;
    const [p,q]=m.players;
    Object.assign(p,{x:10,y:3.6,z:18});
    Object.assign(q,{x:0,y:9,z:0});
    m.time=(BRIDGE_FALL-2)*duration/150;
    assert.match(lavaLabel(m,p),/BRIDGES FALL/);
    assert.ok(replica.receive(pack(m,[])));
    assert.equal(floorAt(guest,p.x,p.z),3.6);
    m.time=BRIDGE_FALL*duration/150;
    m.step(dt,[{},{}]);
    assert.ok(replica.receive(pack(m,[])));
    for(const board of [m,guest]){
      assert.equal(board.blocks.filter(b=>b.kind==='bridge'&&b.disabled).length,8);
      assert.equal(floorAt(board,10,18),m.map.bed);
      assert.equal(floorAt(board,18,18),3.6);
      assert.equal(floorAt(board,0,0),9);
    }
    for(let i=0;i<45;i++)m.step(dt,[{},{}]);
    assert.equal(p.y,m.map.bed);
    assert.ok(inLava(m,p));
    assert.ok(!m.map.blocks.some(b=>b.disabled));
  }
});
test('flood gives escape time, credits the shove and leaves only survivors in play',()=>{
  const m=make('lava',4,{lavaTeams:true,lavaDamage:85});
  const [p,q,r,s]=m.players;
  m.time=22;
  assert.ok(lavaHeight(m)>0);
  Object.assign(p,{x:0,y:9,z:0});
  Object.assign(r,{x:2,y:9,z:0});
  Object.assign(q,{lastHit:21,attacker:0});
  for(let i=0;i<25;i++)m.step(dt,[{},{},{},{}]);
  assert.equal(q.hp,150);
  for(let i=0;i<160;i++)m.step(dt,[{},{},{},{}]);
  assert.ok(m.over);assert.equal(m.winner,p.team);
  assert.equal(p.kills,1);assert.equal(q.respawn,0);assert.equal(s.hp,0);
  assert.ok(spectate(m,q).hp);
  const guest=make('lava',4,{lavaTeams:true,lavaDamage:85});
  assert.ok(new Replica(guest).receive(pack(m,m.events)));
  assert.equal(guest.events.filter(e=>e.lava).length,2);
});
test('eight automated fighters climb, survive the opening, and finish in one flood',()=>{
  const m=make();let high=0;
  for(let i=0;i<9100&&!m.over;i++){
    m.step(dt,[ascend(m,m.players[0],dt)]);
    if(i===1170)assert.ok(m.players.every(p=>p.hp===150));
    for(const p of m.players)high=Math.max(high,p.y);
  }
  assert.ok(m.over&&m.time>20&&m.time<=151);
  assert.ok(high>=9);
});
test('infected selections, status and the last survivor clock synchronize',()=>{
  const m=make('infected'),g=make('infected');
  const p=m.players[7];p.strain=2;p.speed=0;
  mutate(m,p,{},dt);assert.equal(p.veiled,true);
  p.strain=4;mutate(m,p,{ability:true},dt);
  assert.ok(m.projectiles[0].venom);
  for(let i=1;i<7;i++)m.players[i].team=1;
  m.step(dt,m.players.map(()=>({})));
  assert.equal(unlocked(m),6);assert.ok(m.remaining<=35);
  assert.ok(new Replica(g).receive(pack(m,m.events)));
  assert.equal(g.players[7].strain,4);assert.ok(g.players[7].abilityTime>0);
});
test('a lost motion packet cannot break the next player or horde delta',()=>{
  for(const mode of ['lava','infected','zombies']){
    const m=make(mode),remote=new Replica(make(mode));
    const base=pack(m,m.events.splice(0));
    assert.ok(remote.receive(base));
    for(let i=0;i<12;i++){
      for(let j=0;j<5;j++)m.step(dt);
      const f=pack(m,m.events.splice(0)),patch=encode(f,base);
      assert.equal(patch.base,base.seq);
      if(i%2===0)continue;
      const packet=expand(JSON.parse(JSON.stringify(patch)),base);
      assert.deepEqual(JSON.parse(JSON.stringify(packet.players)),JSON.parse(JSON.stringify(f.players)));
      assert.deepEqual(packet.extra,JSON.parse(JSON.stringify(f.extra)));
      assert.ok(remote.receive(packet));
      assert.equal(expand(patch,{...base,seq:0}),null);
    }
    assert.equal(encode({...base,seq:base.seq+15},base).base,undefined);
  }
});
test('local prediction never moves the authoritative body or passes through a wall',()=>{
  const match=make(),me=match.players[0],r={match,me,lastFrame:0};
  Object.assign(me,{x:5,z:25.51,y:0,yaw:0,grounded:true});
  const f=pack(match);
  for(let i=0;i<12;i++)predict(r,{forward:1},dt,100);
  assert.ok(r.ghost.z>=25.38&&r.ghost.z<25.51);
  assert.equal(me.z,25.51);
  match.time=.24;
  assert.equal(flightLead(match,me,{ack:f.seq}),.08);
  assert.equal(flightLead(match,me,{ack:999999}),0);
  predict(r,{},dt,500);assert.equal(r.ghost,null);
});
