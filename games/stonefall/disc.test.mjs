import test from 'node:test';
import assert from 'node:assert/strict';
import {Match,WEAPONS} from './match.js';
import {change} from './loadouts.js';

// Contact is one metre from the origin, including projectile radius.
const wall={x:0,z:-1.114,w:8,d:.1,h:4};
const disc=change(0,0,'variant',2);
function arena(blocks=[wall],kit=disc) {
  const map={size:24,blocks,spawns:[{x:0,z:0},{x:8,z:8}],zone:{x:0,z:0}};
  const m=new Match({map,count:2,humans:2,kits:[kit],seed:33});
  m.players.forEach((p,i)=>Object.assign(p,map.spawns[i],{shield:0,yaw:0,pitch:0}));
  m.events.length=0;
  return m;
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);

test('a Sun Disc glances off a wall and sweeps the leftover tick with the same range and gravity',()=>{
  const m=arena(),p=m.players[0];
  p.yaw=-Math.PI/4;
  m.fire(p);
  const [s]=m.projectiles,{vx,vy,vz,y,left,damage}=s;
  assert.ok(m.advance(s,.1));
  assert.equal(s.vx,vx);
  assert.equal(s.vz,-vz);
  close(s.x,vx*.1);
  close(s.z,-2-vz*.1);
  close(s.y,y+vy*.1-.05);
  close(s.vy,vy-1);
  close(s.left,left-.1);
  assert.equal(s.damage,damage/4);
  assert.equal(m.events.filter(e=>e.type==='impact').length,1);
});

test('arena boundaries reflect once, and a second wall or the cast range ends the flight',()=>{
  const m=arena([]),p=m.players[0];
  Object.assign(p,{x:11,yaw:-Math.PI/2});
  m.fire(p);
  const [s]=m.projectiles;
  s.left=.07;
  assert.equal(m.advance(s,.2),false);
  close(s.x,13-.07*WEAPONS[6].speed);
  close(s.left,0);
  assert.ok(s.vx<0);

  const room=arena([wall,{...wall,z:-wall.z}]);
  room.fire(room.players[0]);
  const [b]=room.projectiles;
  assert.equal(room.advance(b,.12),false);
  close(b.z,1);
  assert.equal(room.events.filter(e=>e.type==='impact').length,2);
  assert.equal(b.damage,WEAPONS[6].damage/4);
});

test('a return can hit within the same tick at quarter cast power without a head bonus',()=>{
  for(const variant of ['ordinary','perfect','ward','armor','shield']) {
    const timed=variant==='perfect';
    const m=arena([wall],timed?change(disc,0,'rune',1):disc);
    const [p,q]=m.players;
    Object.assign(q,{x:0,z:1.2});
    if(variant==='ward')Object.assign(q,{active:1,ability:'ward'});
    if(variant==='armor')Object.assign(q,{hp:70,armor:11});
    if(variant==='shield')q.shield=1;
    const before=q.hp;
    m.fire(p,timed);
    const [s]=m.projectiles,{damage}=s;
    assert.equal(m.advance(s,.1),false);
    const factor={ward:.6,armor:.85,shield:0}[variant]??1;
    assert.equal(before-q.hp,Math.round(damage*.25*factor),variant);
    const hit=m.events.find(e=>e.type==='hit');
    if(variant==='shield') assert.ok(!hit);
    else {
      assert.ok(hit.y>1.9*.79);
      assert.equal(hit.headshot,false);
      assert.equal(p.hits,1);
    }
    if(timed)close(p.cooldown,m.stats(p).cooldown/2);
  }
});

test('direct hits retain their normal bonus and shields never reflect the disc',()=>{
  for(const shield of [0,1]) {
    const m=arena([{...wall,z:-3.114}]),[p,q]=m.players;
    Object.assign(q,{x:0,z:-1.2,shield});
    m.fire(p);
    const [s]=m.projectiles;
    assert.equal(m.advance(s,.1),false);
    assert.ok(!s.bounced);
    assert.equal(q.maxHp-q.hp,shield?0:Math.round(s.damage*1.5));
  }
});

test('floors, platform tops, ceilings and ordinary stones do not ricochet',()=>{
  const slab=[{x:0,z:0,w:8,d:8,base:2.7,h:3}];
  for(const [blocks,y,pitch,kit] of [[[],0,-.8,disc],[slab,3,-.8,disc],[slab,0,.8,disc],[[wall],0,0,0]]) {
    const m=arena(blocks,kit),p=m.players[0];
    Object.assign(p,{y,pitch});
    m.fire(p);
    const [s]=m.projectiles;
    assert.equal(m.advance(s,.1),false);
    assert.ok(!s.bounced);
    assert.equal(m.events.filter(e=>e.type==='impact').length,1);
  }
});
