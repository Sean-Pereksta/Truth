import test from 'node:test';
import assert from 'node:assert/strict';
import {Match} from './match.js';
import {ARENAS,getMap} from './maps.js';
import {batter,barrier,defend,fortify,progress} from './siege.js';
import {blockTime,canStand,floorAt,resetMotion} from './movement.js';
import {pack,Replica} from './sync.js';

const dt=1/60;
const siege=(id='harbor',mode='siege',count=2)=>new Match({
  mode,variant:'siege',map:getMap(id),seed:76,count,humans:2,
  bots:[{team:1},{team:mode==='siege'&&count===2?0:1},{team:0},{team:0},{team:0}]
});
function hold(m,p,n,keys={use:true}){
  for(let i=0;i<n;i++){
    m.time+=dt;
    p.prompt='';
    defend(m,p,keys,dt);
  }
}
const across=b=>blockTime(b,0,1,3,0,0,4,.38);

test('every Siege garrison slot faces a drop, with separate defender and attacker return timers',()=>{
  for(const id in ARENAS){
    const m=siege(id),[guard,attacker]=m.players;
    assert.ok(guard.y>3&&attacker.y===0,id);
    for(const spot of m.garrison){
      assert.ok(canStand(m,spot.x,spot.y,spot.z),id);
      assert.equal(floorAt(m,spot.x,spot.z,spot.y),spot.y,id);
      Object.assign(guard,spot,{vx:0,vy:0,vz:0,speed:0});
      resetMotion(guard);
      for(let i=0;i<110&&guard.y>0;i++)m.walk(guard,{forward:1},dt);
      assert.equal(guard.y,0,id);
      assert.ok(Math.hypot(guard.x,guard.z-(m.crystals?-27:0))<5.6,id);
    }
    guard.shield=attacker.shield=0;
    m.hit(attacker,guard,0,false,0,1,0,999);
    m.hit(guard,attacker,0,false,0,1,0,999);
    assert.equal(guard.respawn,6);
    assert.equal(attacker.respawn,2.8);
    const peer=new Replica(siege(id));
    assert.ok(peer.receive(pack(m)),id);
    assert.equal(peer.match.players[0].respawn,6);
    for(let i=0;i<179;i++)m.step(dt,[{},{}]);
    assert.ok(!guard.hp&&attacker.hp&&attacker.y===0,id);
    for(let i=179;i<359;i++)m.step(dt,[{},{}]);
    assert.ok(!guard.hp,id);
    m.step(dt,[{},{}]);
    assert.ok(guard.hp&&guard.y>3,id);
    assert.ok(peer.receive(pack(m)),id);
    assert.equal(peer.match.players[0].y,guard.y,id);
  }
});

test('fortification is isolated and preserves the original station indices',()=>{
  const map=getMap('harbor');
  assert.equal(fortify(map,{mode:'team'}),map);
  assert.equal(fortify(map,{mode:'zombies',variant:'survival'}),map);
  const fort=fortify(map,{mode:'siege'});
  assert.equal(fortify(fort,{mode:'siege'}),fort);
  assert.deepEqual(fort.stations.map(s=>s.type),map.stations.map(s=>s.type));
  assert.ok(!map.blocks.some(b=>b.fort));
  for(const [i,s] of fort.stations.entries())if(['upgrade','chest','blessing','revive'].includes(s.type)){
    assert.ok(Math.abs(s.x)<4&&Math.abs(s.z)<3.2);
    assert.notDeepEqual(map.stations[i],s);
  }
});

test('raising an inner wall requires continuous work by a defender in reach',()=>{
  const m=siege(),[p,q]=m.players,g=m.gates[1];
  Object.assign(p,g.work);
  Object.assign(q,g.work);
  assert.equal(across(g.wall),Infinity);
  assert.ok(across(g.door)<1);
  hold(m,q,90);assert.ok(g.wall.disabled);
  hold(m,p,67);assert.ok(p.buildTime>.8);
  hold(m,p,1,{use:true,fire:true});assert.equal(p.buildTime,0);
  hold(m,p,45);p.lastHit=m.time;
  hold(m,p,1);assert.equal(p.buildTime,0);
  hold(m,p,80);assert.equal(g.wall.hp,0);
  hold(m,p,1);assert.equal(g.wall.hp,g.wall.maxHp);
  assert.ok(across(g.wall)<across(g.door));
  assert.equal(batter(m,p,g.door,9999,0,1,5),false);
  assert.equal(barrier(g),g.door);
  Object.assign(q,g.approach,{yaw:0,pitch:0,weapon:5});
  m.fire(q);
  assert.equal(g.door.hp,g.door.maxHp-135);
  assert.equal(g.wall.hp,g.wall.maxHp);
  batter(m,q,g.door,9999,0,1,5);
  assert.equal(barrier(g),g.wall);
  assert.equal(across(g.door),Infinity);
  m.fire(q);
  assert.equal(g.wall.hp,g.wall.maxHp-135);
  batter(m,q,g.wall,9999,0,1,4.3);
  assert.equal(barrier(g),null);
  hold(m,p,100);assert.match(p.prompt,/Under attack/);
  q.z=5;
  hold(m,p,370);assert.match(p.prompt,/Clear doorway/);
  assert.equal(across(g.door),Infinity);
  q.z=6.2;
  hold(m,p,81);assert.equal(g.door.hp,g.door.maxHp);
  assert.ok(across(g.door)<1);
});

test('Zombies charges only on completion and blocks simultaneous duplicate purchases',()=>{
  const m=siege('gardens','zombies'),g=m.gates[0],[p,q]=m.players;
  for(const actor of [p,q])Object.assign(actor,g.work,{obols:74});
  hold(m,p,90);assert.match(p.prompt,/Need 75/);
  p.obols=q.obols=110;
  hold(m,p,80);hold(m,q,80);
  assert.equal(p.obols,110);
  hold(m,p,1);hold(m,q,1);
  assert.deepEqual([g.wall.hp,p.obols,q.obols],[235,35,110]);
  const z={isZombie:true,id:100,team:1,weapon:2};
  batter(m,z,g.door,65,0,1,-5);
  hold(m,p,90);assert.equal(g.door.hp,295);
  hold(m,p,95);assert.equal(g.door.hp,360);assert.equal(p.obols,5);
});

test('all four temple guard posts have a real firing line through the masonry',()=>{
  for(const id of Object.keys(ARENAS)){
    const m=siege(id,id==='greenwood'?'zombies':'siege'),[p,q]=m.players;
    // In co-op, use the other test fighter as the hostile target.
    if(m.zstate)q.team=1;
    for(const sign of [-1,1])for(const side of [-1,1]){
      Object.assign(p,{x:side*3.07,z:sign*4.86,y:0,pitch:-.032,weapon:0,shield:0});
      Object.assign(q,{x:0,z:sign*6.14,y:0,hp:150,shield:0});
      p.yaw=Math.atan2(p.x-q.x,p.z-q.z);
      assert.ok(m.visible(p,q),id);
      m.fire(p);
      assert.equal(m.advance(m.projectiles.pop(),.15),false);
      assert.ok(q.hp<150,id);
      assert.ok(m.blocks.some(b=>b.kind==='sill'&&blockTime(b,p.x,.5,p.z,0,0,2*sign,.38)<1),id);
    }
  }
});

test('bots and the horde must break two distinct layers before entering the keep',()=>{
  for(const mode of ['siege','zombies']){
    const m=siege('harbor',mode,mode==='siege'?5:2),[a,b]=m.players;
    Object.assign(a,m.gates[0].work);Object.assign(b,m.gates[1].work);
    let entry=false,door=false,wall=false;
    for(let i=0;i<60*55&&!entry;i++){
      m.step(dt,[{use:i<90},{use:i<90}]);
      if(i===90){
        assert.ok(m.gates.every(g=>g.wall.hp===g.wall.maxHp));
        Object.assign(a,{x:3.62,z:.8});Object.assign(b,{x:-3.62,z:-1});
      }
      if(i<90)continue;
      for(const g of m.gates){
        if(g.door.hp)assert.equal(g.wall.hp,g.wall.maxHp);
        else if(g.wall.hp===g.wall.maxHp)door=true;
        else if(g.wall.hp)wall=true;
      }
      entry=(m.zstate?m.zombies:m.players.slice(2)).some(p=>Math.abs(p.x)<4.6&&Math.abs(p.z)<4.13);
      m.events.length=0;
    }
    assert.ok(entry&&door&&wall&&m.gates.some(g=>!barrier(g)),mode);
  }
});

test('guests see construction and cancellation without blocking an unfinished entrance',()=>{
  const m=siege(),guest=siege(),peer=new Replica(guest);
  const p=m.players[0],gate=m.gates[1],wall=guest.gates[1].wall;
  Object.assign(p,gate.work);
  hold(m,p,40);
  assert.ok(peer.receive(pack(m)));
  assert.ok(Math.abs(progress(guest,wall)-40/81)<.001);
  assert.equal(across(wall),Infinity);
  for(const invalid of [-2,1001,Infinity,5.5]){
    const frame=pack(m);
    frame.gates[1][3]=invalid;
    assert.ok(!peer.receive(frame));
    assert.equal(across(wall),Infinity);
  }
  hold(m,p,1,{});
  assert.ok(peer.receive(pack(m)));
  assert.equal(progress(guest,wall),0);
  assert.equal(across(wall),Infinity);
  hold(m,p,81);
  assert.ok(peer.receive(pack(m)));
  assert.equal(progress(guest,wall),0);
  assert.ok(across(wall)<1);
});

test('network gate snapshots validate health and update the same collision objects',()=>{
  const m=siege(),guest=siege(),peer=new Replica(guest),g=m.gates[1],b=guest.gates[1];
  const [p,q]=m.players;
  Object.assign(p,g.work);
  hold(m,p,81);
  batter(m,q,g.door,9999,0,1,5);
  assert.ok(peer.receive(pack(m)));
  assert.equal(barrier(b),b.wall);
  assert.equal(across(b.door),Infinity);
  assert.ok(across(b.wall)<1);
  for(const value of [-1,NaN,g.wall.maxHp+1,.1]){
    const frame=pack(m);
    frame.gates[1][1]=value;
    assert.ok(!peer.receive(frame));
    assert.equal(barrier(b),b.wall);
  }
  batter(m,q,g.wall,9999,0,1,4.3);
  assert.ok(peer.receive(pack(m)));
  assert.equal(barrier(b),null);
  assert.equal(across(b.wall),Infinity);
});
