import test from 'node:test';
import assert from 'node:assert/strict';
import {Match} from './match.js';
import {getMap} from './maps.js';
import {restoreSetup,gameSettings} from './setup.js';
import {Controls} from './input.js';
import {Seats} from './pads.js';
import {pack,Replica} from './sync.js';
import {crownRadius,inLava} from './caldera.js';

const dt=1/60;
function arena(teams=false){
  const s=gameSettings(restoreSetup({mode:'lava',count:teams?4:2,lavaTeams:teams,restriction:1}));
  assert.equal(s.restriction,-1);
  const m=new Match({...s,seed:321,map:getMap(s.map,s),kits:[1,1],restriction:1,
    builds:[{ability:'wind',perk:'swift',armor:4}]});
  for(const [i,p] of m.players.entries())Object.assign(p,{x:0,y:9,z:2-2*i,yaw:0,pitch:0,shield:0});
  return m;
}
function tick(m,n,input={},defence={}){
  for(let i=0;i<n;i++)m.step(dt,[input,defence,{},{}]);
}
const near=(n,target)=>assert.ok(Math.abs(n-target)<.001,n+' should be '+target);

test('all seats use the same two tools, even when a custom kit or restriction is requested',()=>{
  const m=arena(true);
  assert.equal(m.restriction,-1);
  for(const p of m.players){
    assert.equal(p.kit,0);assert.equal(p.weapon,0);assert.equal(m.stats(p).damage,0);
    assert.equal(p.perk,'');assert.equal(p.ability,'');
  }
  tick(m,1,{weapon:1,kit:1,build:{ability:'wind',perk:'swift'},ability:true});
  const p=m.players[0];
  assert.equal(p.weapon,2);assert.equal(m.stats(p).damage,0);
  assert.equal(p.kit,0);assert.equal(p.active,0);assert.equal(p.perk,'');
  const c={enabled:true,lava:true,weapon:0,tapped:new Set(),action(){},look:{yaw:0,pitch:0}};
  for(const id of [2,0,2,0]){Controls.prototype.swap.call(c);assert.equal(c.weapon,id);}
  const pad={index:0,axes:[0,0,0,0],buttons:Array.from({length:20},()=>({pressed:false}))};
  const seats=new Seats([0],false,{sensitivity:1},c,()=>{});
  assert.equal(seats.bind([pad]),'');
  const toggle=pad.buttons[seats.seats[0].layout.buttons.switch];
  for(const id of [2,0]){
    toggle.pressed=false;seats.read(dt,true,[pad]);
    toggle.pressed=true;assert.equal(seats.read(dt,true,[pad])[0].weapon,id);
  }
});

test('the rock follows its flight direction and a club sweeps farther, with zero damage on host and guest',()=>{
  for(const [weapon,heavy,push] of [[0,false,.85],[2,false,2.3],[2,true,3.2]]){
    const m=arena(),[p,q]=m.players;
    m.time=30;
    tick(m,heavy?36:1,{weapon,fire:true,charge:heavy});
    if(!weapon){assert.equal(m.projectiles[0].damage,0);p.x=3;}
    tick(m,25);
    near(q.x,0);near(q.z,-push);
    assert.equal(q.hp,q.maxHp);assert.equal(p.hits,1);
    const f=pack(m,m.events),guest=arena(),replica=new Replica(guest);
    assert.ok(replica.receive(f));assert.equal(guest.players[0].ability,'');
    const e=guest.events.find(e=>e.type==='hit');
    assert.equal(e.damage,0);assert.equal(e.hp,q.maxHp);assert.equal(e.headshot,false);
    f.players[0][7]=1;
    assert.equal(new Replica(arena()).receive(f),false);
  }
});

test('opening protection, guard, teams and stone walls can stop a shove',()=>{
  const m=arena(true),[p,q,ally]=m.players;
  m.hit(p,q,2,false,0,10,0);assert.equal(q.push,null);
  m.time=23;
  m.hit(p,ally,2,false,0,10,0);assert.equal(ally.push,null);
  q.guard=.2;q.yaw=Math.PI;
  m.hit(p,q,2,false,0,10,0);assert.equal(q.push,null);
  assert.equal(q.hp,q.maxHp);
  Object.assign(p,{x:5,y:7.2,z:8});
  Object.assign(q,{x:5,y:7.2,z:5.5});
  m.hit(p,q,2,false,5,8,5.5);tick(m,12);
  assert.ok(q.z>=5.37&&q.z<5.5);assert.equal(q.hp,q.maxHp);
});

test('a real knock-off earns the club a lava elimination after swapping back to stone',()=>{
  const m=arena(),[p,q]=m.players;
  m.time=119;
  Object.assign(p,{x:3,z:-2.4});
  Object.assign(q,{x:3,z:-4.4});
  tick(m,1,{weapon:2,fire:true});tick(m,19);
  assert.equal(q.hp,q.maxHp);assert.ok(q.z< -5.4);
  tick(m,250,{weapon:0});
  assert.equal(p.weapon,0);assert.equal(p.kills,1);assert.equal(p.weaponKills[2],1);
  assert.equal(q.hp,0);assert.equal(q.respawn,0);
  const kill=m.events.find(e=>e.type==='kill');
  assert.ok(kill.lava);assert.equal(kill.by,p.id);assert.equal(kill.weapon,2);
  assert.equal(m.winner,p.id);
});

test('heat cools off dry ground and a jump stops burns without granting another full grace window',()=>{
  const m=arena(),[p,q]=m.players;
  m.time=128;p.z=0;q.x=3;
  tick(m,42);const hp=q.hp;
  assert.ok(hp<q.maxHp);
  q.x=1;
  tick(m,20);assert.equal(q.hp,hp);
  q.x=3;
  tick(m,12);assert.ok(q.hp<hp);
  q.x=1;
  tick(m,125);assert.equal(q.heat,0);
});

test('the summit floods from its rim toward the centre on every clock',()=>{
  for(const duration of [105,150,210]){
    const m=arena(),[p,q]=m.players;
    m.duration=duration;m.time=128*duration/150;
    near(crownRadius(m),1.9175);
    assert.ok(inLava(m,{x:5.87,y:9,z:0}));
    p.x=p.z=0;q.x=3;
    assert.equal(inLava(m,p),false);assert.equal(inLava(m,q),true);
    tick(m,25);
    assert.equal(q.hp,q.maxHp);
    tick(m,30);
    assert.ok(q.hp<q.maxHp);assert.equal(p.hp,p.maxHp);
  }
});
