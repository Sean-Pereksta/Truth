import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {Match} from './match.js';
import {WEAPONS,change,slotItems,weaponSlot} from './loadouts.js';
import {pack,Replica} from './sync.js';
import {rebound,settle,RADIUS,SPENT_CAP,FADE} from './rebound.js';
import {Ordnance} from './ordnance.js';

const ranged=[...slotItems[0],...slotItems[1]];
function duel(weapon=0,blocks=[]){
  const slot=weaponSlot(weapon);
  const kit=change(change(0,slot,'variant',slotItems[slot].indexOf(weapon)),slot,'start',slot);
  const map={size:40,blocks,spawns:[{x:0,z:4},{x:0,z:1}],zone:{x:0,z:0}};
  const m=new Match({map,mode:'ffa',count:2,humans:2,kits:[kit],seed:63});
  m.players.forEach((p,i)=>Object.assign(p,map.spawns[i],{shield:0,yaw:i?Math.PI:0,pitch:-.145}));
  m.events.length=0;
  return m;
}

test('each cast retains its identity, rebounds away from the victim and cannot deal damage again',()=>{
  for(const weapon of ranged){
    if(weapon===29)continue; // Returns in flight, tested separately.

    const m=duel(weapon),[p,q]=m.players;
    m.fire(p,weapon===15);
    const ids=m.projectiles.map(b=>b.id);
    for(const shot of m.projectiles)assert.equal(m.advance(shot,.14),false);
    m.projectiles.length=0;
    assert.deepEqual(m.spent.map(b=>b.id),ids);
    for(const b of m.spent){
      assert.equal(b.weapon,weapon);
      assert.ok(b.vy>0&&b.vz>0&&b.z>q.z,WEAPONS[weapon].name);
    }
    const hits=p.hits,events=m.events.length;
    assert.equal(hits,ids.length);
    if(weapon===22)p.x=8; // Avoid automatic pickup while measuring bounce.
    const y=m.spent[0].y;
    settle(m,.06);
    assert.ok(m.spent[0].y>y);
    let floorBounce=false;
    for(let i=0;i<62;i++){
      const vy=m.spent[0].vy;
      settle(m,1/60);
      const b=m.spent[0];
      assert.ok(b.y>=RADIUS);
      if(b.vy>0&&vy<0)floorBounce=true;
    }
    assert.ok(floorBounce);
    assert.ok(m.spent.every(b=>b.left<FADE));
    settle(m,.1);
    assert.deepEqual([m.spent.length,p.hits,m.events.length],[0,hits,events]);
  }
});

test('solid cover bounces spent pieces, and capacity drops the oldest item first',()=>{
  const m=duel(0,[{x:0,z:2.5,w:6,d:.04,h:4}]),[p,q]=m.players;
  m.fire(p);
  assert.equal(m.advance(m.projectiles.pop(),.1),false);
  assert.equal(q.hp,150);
  assert.ok(m.spent[0].vz>0);
  for(let i=2;i<=SPENT_CAP+7;i++)rebound(m,{id:i,x:0,y:1,z:2.98,vx:0,vy:0,vz:17,owner:0,weapon:0},p);
  assert.equal(m.spent.length,SPENT_CAP);
  assert.equal(m.spent[0].id,8);
  assert.ok(m.spent.every(b=>b.vz<0));
  settle(m,.17);
  assert.ok(m.spent.every(b=>b.vz>0&&b.z>2.52));
});

test('network frames cannot duplicate a live cast as debris or change the item class',()=>{
  const m=duel(),guest=duel(),replica=new Replica(guest);
  m.fire(m.players[0]);
  const live=pack(m);
  assert.ok(replica.receive(live));
  m.advance(m.projectiles.pop(),.14);
  const duplicate=pack(m);
  duplicate.projectiles=live.projectiles;
  assert.ok(!replica.receive(duplicate));
  for(const [i,value] of [[2,2],[2,18],[6,-1],[6,1200],[1,4]]){
    const f=pack(m);
    f.spent[0][i]=value;
    assert.ok(!replica.receive(f));
  }
  assert.ok(replica.receive(pack(m)));
  assert.equal(guest.projectiles.length,0);
  assert.equal(guest.spent[0].id,live.projectiles[0][0]);
  settle(m,2);
  assert.ok(replica.receive(pack(m)));
  assert.equal(guest.spent.length,0);
});

test('every rendered cast keeps its mesh and fades independently, with no streak attached after contact',()=>{
  const fx=new Ordnance(new T.Group(),new T.Texture()),me={id:0};
  const cam=new T.PerspectiveCamera();
  const projectiles=ranged.map((weapon,i)=>({id:i+1,owner:0,x:0,y:1,z:-3,weapon,vx:0,vy:0,vz:-35}));
  fx.update({projectiles,spent:[]},me,cam,.1);
  const atlas=new Set();
  for(const w of ranged){
    const form=fx.forms[w];
    assert.equal(form.count,1);
    assert.ok(form.geometry.attributes.position.count>40);
    assert.equal(form.geometry.attributes.fade.getX(0),1);
    assert.ok(form.instanceMatrix.array.every(Number.isFinite));
    atlas.add(form.material.uniforms.grain.value);
  }
  assert.equal(atlas.size,1);
  assert.equal(fx.trails.count,ranged.length);
  fx.update({projectiles:[],spent:projectiles.map(b=>({...b,left:FADE/2}))},me,cam,.7);
  assert.equal(fx.trails.count,0);
  for(const w of ranged)assert.equal(fx.forms[w].geometry.attributes.fade.getX(0),.5);
  fx.update({projectiles:[],spent:[]},me,cam,2);
  assert.ok(fx.batches.every(b=>!b.visible));
});

test('a boomerang hits on both passes and a chain pulls without crossing cover',()=>{
  for(const id of [29,30]){
    const m=duel(id),[p,q]=m.players;
    p.pitch=-.045;
    q.z=-4;
    m.fire(p);
    for(let i=0;i<82;i++)m.step(1/60,[{},{}]);
    assert.equal(m.projectiles.length,0);
    assert.equal(p.hits,id===29?2:1);
    if(id===30)assert.ok(q.z>0);
    const wall=duel(id,[{x:0,z:2.5,w:6,d:.04,h:4}]);
    wall.fire(wall.players[0]);
    for(let i=0;i<82;i++)wall.step(1/60,[{},{}]);
    assert.equal(wall.players[1].hp,150);
    assert.equal(wall.projectiles.length,0);
  }
});

test('attack windup commits on release, can be interrupted and breaks a late guard',()=>{
  const hold={fire:true,charge:true},tick=1/60;
  for(const kind of ['late','perfect','interrupted']){
    const m=duel(20),[p,q]=m.players;
    q.z=1.5;
    for(let i=0;i<44;i++)m.step(tick,[hold,{guard:kind==='late'||i===43}]);
    assert.equal(p.shots,0);
    if(kind==='interrupted')m.hit(q,p,0,false,0,1,4);
    m.step(tick,[{},{}]);
    assert.equal(p.shots,kind==='interrupted'?0:1);
    assert.equal(q.hp<150,kind==='late');
    if(kind==='late')assert.ok(m.events.some(e=>e.broken));
    if(kind==='perfect')assert.ok(p.stun&&m.events.some(e=>e.parry));
    assert.ok(new Replica(duel(20)).receive(pack(m,m.events)));
  }
});

test('javelin throw, bow draw, paired axes and new kit bits all replicate',()=>{
  for(const id of [26,24,22]){
    const m=duel(id),[p,q]=m.players,peer=new Replica(duel(id));
    if(id===22){
      m.fire(p);m.fire(p);m.fire(p);
      assert.equal(m.projectiles.length,2);assert.equal(p.axes,0);
    }else{
      for(let i=0;i<48;i++)m.step(1/60,[{fire:true,charge:true},{}]);
      m.step(1/60,[{},{}]);
      assert.equal(m.projectiles.length,1);
      assert.ok(m.projectiles[0].damage>WEAPONS[id].damage);
    }
    assert.ok(peer.receive(pack(m,m.events)));
    assert.equal(peer.match.players[0].weapon,id);
    assert.equal(peer.match.players[0].axes,p.axes);
    for(let i=0;i<135;i++)m.step(1/60,[{},{}]);
    assert.equal(p.axes,2);
    assert.ok(peer.receive(pack(m)));
    assert.ok(q.hp<150);
  }
});
