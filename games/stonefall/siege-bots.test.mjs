import test from 'node:test';
import assert from 'node:assert/strict';
import {Match} from './match.js';
import {getMap} from './maps.js';
import {botKit} from './bots.js';
import {batter} from './siege.js';
import {siegeOrder,templeOrder} from './tactics.js';

function game(id='citadel',count=2,options={}){
  return new Match({map:getMap(id),mode:'siege',count,humans:0,seed:28,...options});
}
const inRoom=(m,p)=>Math.hypot(p.x-m.map.zone.x,p.z-m.map.zone.z)<m.zoneRadius;
const dt=1/60;
function tick(m){
  // Player zero normally supplies controller input, even at humans=0.
  const first=m.players[0];
  m.step(dt,{0:first.hp?m.bot(first,dt):{}});
  m.events.length=0;
}

test('temple assault can abandon a strong gate, then immediately exploit a breach',()=>{
  const m=game(),[p]=m.players,[north,south]=m.gates;
  Object.assign(p,{x:12,y:0,z:2});
  assert.equal(templeOrder(m,p),south.approach);
  assert.equal(p.brain.breach,south.door);
  m.time=4;
  north.door.hp=80;
  assert.equal(templeOrder(m,p),north.approach);
  assert.equal(p.brain.breach,north.door);
  batter(m,p,south.door,9999,0,1,5);
  assert.ok(inRoom(m,templeOrder(m,p)));
  assert.equal(p.brain.breach,null);
  assert.equal(p.brain.volley,null);
});

test('repair jobs are exclusive, pass to surviving guards, and yield to a contested capture',()=>{
  const m=game('citadel',6),[north,south]=m.gates;
  const a=m.players[1],b=m.players[5];
  m.time=4;
  Object.assign(a,north.work);
  Object.assign(b,north.work);
  south.wall.hp=south.wall.maxHp;
  south.wall.disabled=false;
  assert.equal(templeOrder(m,a),north.work);
  assert.equal(a.brain.build,north);
  templeOrder(m,b);
  assert.equal(b.brain.build,null);
  a.hp=0;
  assert.equal(templeOrder(m,b),north.work);
  assert.equal(b.brain.build,north);
  m.zoneContested=true;
  assert.ok(inRoom(m,templeOrder(m,b)));
  assert.equal(b.brain.build,null);
});

test('crystal attackers split between canopy and ground, then reassign before respawning',()=>{
  const m=game('greenwood',4),[p,,mate]=m.players,[west,,east]=m.crystals;
  for(const a of [p,mate]){
    Object.assign(a,{x:-26,y:0,z:34});
    siegeOrder(m,a,m.skill);
    assert.equal(a.brain.order.crystal,west);
  }
  assert.notEqual(p.brain.order.lane,mate.brain.order.lane);
  m.time=5;
  Object.assign(p,{x:0,y:0,z:25});
  batter(m,p,east,east.maxHp-50,east.x,1,east.z);
  siegeOrder(m,p,m.skill);
  assert.equal(p.brain.order.crystal,east);
  Object.assign(p,{x:east.x,y:0,z:east.z+2});
  siegeOrder(m,p,m.skill);
  assert.equal(p.brain.volley,east);
  batter(m,p,east,50,east.x,1,east.z);
  siegeOrder(m,p,m.skill);
  assert.notEqual(p.brain.order.crystal,east);
  assert.notEqual(p.brain.volley,east);
});

test('a lone crystal defender responds to a different site without learning the attacker position',()=>{
  const m=game('greenwood'),[p,guard]=m.players;
  siegeOrder(m,guard,m.skill);
  const next=m.crystals.find(c=>c!==guard.brain.order.crystal);
  m.time=4;
  batter(m,p,next,450,next.x,1,next.z);
  const goal=siegeOrder(m,guard,m.skill);
  assert.equal(guard.brain.order.crystal,next);
  assert.equal(goal,guard.brain.order.lane.path.at(-1));
  assert.equal(guard.brain.volley,null);
  assert.equal(guard.brain.memory,undefined);
});

test('simulated ranged-only raiders damage a gate through normal attacks',()=>{
  const m=game('citadel',2,{restriction:1}),[p,guard]=m.players;
  Object.assign(p,{x:0,y:0,z:10,yaw:0});
  Object.assign(guard,{hp:0,respawn:30});
  const door=m.gates[1].door;
  for(let i=0;i<240;i++)tick(m);
  assert.ok(door.hp<door.maxHp);
  assert.ok(p.shots);
});

test('a melee-locked raider collects its thrown javelin before resuming the breach',()=>{
  const m=game('citadel',2,{restriction:2,kits:[botKit(11)]}),[p,guard]=m.players;
  assert.equal(p.weapon,26);
  Object.assign(p,{x:0,y:0,z:10,yaw:0,javelin:0});
  Object.assign(guard,{hp:0,respawn:30});
  m.drops.push({owner:p.id,weapon:26,x:0,y:.06,z:14,rest:true,age:1});
  for(let i=0;i<300;i++)tick(m);
  assert.equal(m.drops.length,0);
  assert.equal(p.javelin,1);
  const door=m.gates[1].door;
  assert.ok(door.hp<door.maxHp);
});

test('real squads attack both temple gates, construct walls and inflict crystal damage',()=>{
  const temple=game('citadel',8),forest=game('greenwood',8);
  const built=new Set(),hit=new Set();
  for(let i=0;i<60*20;i++){
    tick(temple);
    tick(forest);
    for(const g of temple.gates){
      if(g.wall.hp)built.add(g);
      if(g.door.hp<g.door.maxHp)hit.add(g);
    }
  }
  assert.equal(built.size,2);
  assert.equal(hit.size,2);
  assert.ok(forest.crystals.some(c=>c.hp<c.maxHp));
});
