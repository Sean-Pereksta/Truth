import test from 'node:test';
import assert from 'node:assert/strict';
import {Match,WEAPONS} from './match.js';
import {getMap} from './maps.js';
import {SPEAR,change,slotItems,weaponSlot} from './loadouts.js';
import {pack,Replica} from './sync.js';

function duel(weapon,blocks=[],mode='ffa'){
  const slot=weaponSlot(weapon);
  const kit=change(change(0,slot,'variant',slotItems[slot].indexOf(weapon)),slot,'start',slot);
  const map={size:36,blocks,spawns:[{x:0,z:4},{x:0,z:2},{x:12,z:12}],zone:{x:0,z:0}};
  const m=new Match({map,mode,count:3,humans:3,kits:[kit],seed:42});
  m.players.forEach((p,i)=>Object.assign(p,map.spawns[i],{shield:0,yaw:i?Math.PI:0,pitch:-.15}));
  if(mode==='gun')m.players[0].weapon=weapon;
  m.events.length=0;
  return m;
}
function ticks(m,n,dt=1/60){
  for(let i=0;i<n;i++)m.step(dt,[{},{},{}]);
}
function cast(m){
  m.fire(m.players[0]);
  assert.equal(m.advance(m.projectiles.pop(),.1),false);
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);

test('all direct melee attacks ease to different distances without changing walking speed',()=>{
  const distances=[];
  for(const id of slotItems[2]){
    const m=duel(id),[p,q]=m.players;
    m.fire(p);
    ticks(m,1);
    const first=2-q.z;
    ticks(m,1);
    assert.ok(first>0 && 2-q.z>first && 2-q.z<first*2);
    ticks(m,7);
    near(2-q.z,WEAPONS[id].push);
    assert.deepEqual([q.push,q.speed,q.stamina,p.hits],[null,0,id===5?88:100,1]);
    distances.push(WEAPONS[id].push);
    const long=duel(id);
    long.fire(long.players[0]);
    ticks(long,1,.25);
    near(long.players[1].z,q.z);
  }
  assert.equal(new Set(distances).size,slotItems[2].length);
  assert.equal(Math.max(...distances),WEAPONS[23].push);
});

test('a shove travels away from the attacker, stops at thin cover and resets on spawn',()=>{
  const m=duel(SPEAR,[{x:0,z:1.36,w:8,d:.02,h:3}]),[p,q]=m.players;
  m.fire(p);ticks(m,10);
  near(q.z,1.75);
  const open=duel(2),[by,target]=open.players;
  target.x=1;
  open.fire(by);ticks(open,2);
  assert.ok(target.x>1);
  near(2-target.z,2*(target.x-1));
  open.spawn(target);
  assert.equal(target.push,null);
});

test('shields, parries and secondary shockwaves do not push or drain stamina',()=>{
  for(const protection of ['shield','guard']){
    const m=duel(5),[p,q]=m.players;
    q[protection]=1;
    m.fire(p);ticks(m,10);
    assert.deepEqual([q.hp,q.stamina,q.z,p.hits],[150,100,2,0]);
  }
  const m=duel(8),[p,q,other]=m.players;
  Object.assign(other,{x:1.25,z:2});
  m.fire(p);ticks(m,10);
  assert.ok(q.z<2);
  assert.deepEqual([other.hp,other.x,other.z,p.hits],[110,1.25,2,1]);
});

test('a guest observes the host shove without replaying the impulse',()=>{
  const host=duel(SPEAR),guest=duel(SPEAR),replica=new Replica(guest);
  assert.ok(replica.receive(pack(host)));
  host.fire(host.players[0]);
  for(let i=0;i<3;i++){
    ticks(host,4);
    assert.ok(replica.receive(pack(host)));
    replica.advance(.1);
    assert.ok(Math.abs(host.players[1].z-guest.players[1].z)<.001);
  }
  near(guest.players[1].z,2-WEAPONS[SPEAR].push);
  assert.equal(guest.players[1].push,null);
});

test('Ember Seed lowers the initial hit and burns three times without extra hits or parries',()=>{
  const m=duel(12),[p,q]=m.players;
  Object.assign(p,{hp:80,lastHit:m.time,ability:'siphon',active:5});
  cast(m);
  assert.deepEqual([q.hp,q.burn,p.hp],[126,1.5,84]);
  ticks(m,29);
  assert.equal(q.hp,126);
  q.guard=.2;
  ticks(m,1);
  assert.deepEqual([q.hp,p.stun],[123,0]);
  ticks(m,60);
  assert.deepEqual([q.hp,q.burn,p.hits,p.hp],[117,0,1,84]);
  assert.equal(m.events.filter(e=>e.type==='hit').length,1);
  ticks(m,30);
  assert.equal(q.hp,117);
});

test('repeated hits refresh a single burn without postponing the next tick',()=>{
  const m=duel(12),[p,q]=m.players;
  cast(m);ticks(m,28);cast(m);
  assert.equal(q.burn,1.5);
  ticks(m,2);
  assert.equal(q.hp,99);
  ticks(m,1,1.5);
  assert.deepEqual([q.hp,p.hits,q.burn],[93,2,0]);
});

test('burn kills credit the caster after switching and expire at a Gun Game promotion',()=>{
  const m=duel(12),[p,q]=m.players;
  q.hp=32;
  cast(m);m.equip(p,1);ticks(m,90);
  assert.deepEqual([q.hp,p.kills,p.weaponKills[12],p.hits,q.burn],[0,1,1,1,0]);
  assert.equal(m.events.find(e=>e.type==='kill').weapon,12);
  const gun=duel(12,[],'gun'),[owner,first,second]=gun.players;
  first.hp=27;second.hp=24;
  cast(gun);
  gun.hit(owner,second,12,false,second.x,1,second.z);
  ticks(gun,40);
  assert.deepEqual([first.hp,first.burn,owner.weapon,owner.kills],[3,0,13,1]);
});

test('a blocked Ember Seed never ignites and no burn carries into a new life',()=>{
  for(const protection of ['shield','guard']){
    const m=duel(12),q=m.players[1];
    q[protection]=1;
    cast(m);
    assert.deepEqual([q.hp,q.burn],[150,0]);
  }
  const m=duel(12),q=m.players[1];
  cast(m);m.spawn(q);q.shield=0;ticks(m,92);
  assert.deepEqual([q.hp,q.burn],[150,0]);
});

function horde(){
  const map=getMap('valley',{mode:'zombies'});
  map.blocks=[];
  const m=new Match({map,mode:'zombies',count:1,seed:192});
  m.horde.queue=1;ticks(m,36);
  const p=m.players[0],z=m.zombies[0];
  Object.assign(p,{x:0,y:0,z:4,yaw:0,pitch:-.15,shield:0});
  Object.assign(z,{x:0,y:0,z:2,stun:3,hp:200,maxHp:200});
  return {m,p,z};
}

test('undead take direct knockback even while stationary and magic cannot repeat it',()=>{
  const {m,p,z}=horde();
  p.weapon=SPEAR;
  m.fire(p);ticks(m,10);
  near(z.z,2-WEAPONS[SPEAR].push);
  m.horde.magic=true;
  m.hit(p,z,SPEAR,false,z.x,1,z.z,5);
  m.horde.magic=false;
  assert.equal(z.push,null);
});

test('burn does not trigger zombie relics on every tick or bypass Hydra seals',()=>{
  const {m,p,z}=horde();
  Object.assign(p,{weapon:12,hp:70,lastHit:m.time,relic:"Sun God's Wrath"});
  cast(m);ticks(m,90);
  assert.deepEqual([z.hp,z.burn,p.hp,p.hits],[167,0,75,1]);
  Object.assign(z,{kind:'hydra',hp:160,maxHp:200});
  cast(m);ticks(m,90);
  assert.equal(z.hp,Math.ceil(200*2/3));
});

test('rapid hits have reduced force and cannot erase a stronger ongoing launch',()=>{
  const m=duel(5),[p,q]=m.players;
  const hit=id=>m.hit(p,q,id,false,q.x,q.y+1,q.z,1);
  p.strikeStyle='heavy';p.sprint=true;
  hit(5);
  const initial=q.push;
  near(-initial.z,1.2*1.85);
  assert.ok(q.vy>0&&!q.grounded);
  hit(0);
  assert.equal(q.push,initial);
  ticks(m,12);
  assert.ok(q.grounded);
  hit(0);
  assert.ok(-q.push.z<.30&&-q.push.z>.15);
  ticks(m,28);
  hit(0);
  near(-q.push.z,.30);
});
