import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {Match} from './match.js';
import {WEAPONS,change,slotItems,weaponSlot} from './loadouts.js';
import {pack,Replica} from './sync.js';
import {encode,expand} from './wire.js';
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
    if([22,29,30].includes(weapon))continue; // Permanent drops and returns are tested separately.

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
    for(let i=0;i<44;i++)m.step(tick,[hold,{guard:kind==='late'}]);
    assert.equal(p.shots,0);
    if(kind==='interrupted')m.hit(q,p,0,false,0,1,4);
    m.step(tick,[{},{guard:kind==='late'}]);
    assert.equal(p.shots,kind==='interrupted'?0:1);
    assert.equal(q.hp,150);
    for(let i=0;i<12;i++)m.step(tick,[{},{guard:kind==='late'||kind==='perfect'&&i>=7}]);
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
      if(id===26){
        assert.ok(p.windup>0);
        for(let i=0;i<11;i++)m.step(1/60,[{},{}]);
      }
      assert.equal(m.projectiles.length,1);
      assert.ok(m.projectiles[0].damage>WEAPONS[id].damage);
    }
    assert.ok(peer.receive(pack(m,m.events)));
    assert.equal(peer.match.players[0].weapon,id);
    assert.equal(peer.match.players[0].axes,p.axes);
    for(let i=0;i<135;i++)m.step(1/60,[{},{}]);
    assert.equal(p.axes,id===22?0:2);
    assert.equal(p.javelin,id===26?0:1);
    assert.equal(m.drops.length,id===22?2:id===26?1:0);
    assert.ok(peer.receive(pack(m)));
    assert.equal(peer.match.drops.length,m.drops.length);
    for(const b of m.drops.slice()){
      p.x=b.x;p.z=b.z;
      m.step(1/60,[{},{}]);
    }
    assert.equal(p.axes,2);
    assert.equal(p.javelin,1);
    assert.equal(m.drops.length,0);
    assert.ok(q.hp<150);
  }
});

const drive=(m,n,input={})=>{for(let i=0;i<n;i++)m.step(1/60,[input,{}]);};
const draw={fire:true,charge:true};

test('crossbow reload pauses offhand, resumes with modifiers and cannot be skipped',()=>{
  const m=duel(25),p=m.players[0];
  p.ability='haste';p.active=4;
  drive(m,1,{fire:true});
  assert.equal(p.shots,1);
  drive(m,25);
  const progress=p.reload;
  assert.ok(Math.abs(progress-25/60/(1.65*.75))<.001);
  drive(m,115,{weapon:0});
  drive(m,1,{weapon:1,fire:true});
  assert.ok(Math.abs(p.reload-progress)<.02);
  drive(m,35,{weapon:1,fire:true});
  assert.equal(p.shots,1);
  drive(m,16,{weapon:1,fire:true});
  assert.equal(p.shots,2);
});

test('bow and throwing weapons wait for release, guard cancels, hits interrupt committed throws',()=>{
  for(const id of [22,24,26]){
    const m=duel(id),[p,q]=m.players;
    drive(m,175,draw);
    assert.ok(p.charge>2.8);assert.equal(p.shots,0);
    drive(m,1,{guard:true,...draw});
    drive(m,60);
    assert.equal(p.shots,0);assert.equal(p.charge,0);
    drive(m,49,draw);
    drive(m,1);
    if(id===24){
      assert.equal(Math.round(m.projectiles[0].damage),95);
      assert.ok(p.perfect);
    }else{
      assert.ok(p.windup>0);
      m.hit(q,p,0,false,0,1,4);
      drive(m,16);
      assert.deepEqual([p.shots,p.javelin,p.axes],[0,1,2]);
    }
  }
});

test('an axe survives debris eviction, is owner-only and cannot be picked up through cover',()=>{
  const m=duel(22,[{kind:'cargo',x:0,z:2.5,w:3,d:.12,h:3}]),[p,q]=m.players;
  p.z=5;
  drive(m,1,{fire:true});
  drive(m,300);
  assert.equal(p.axes,1);
  const b=m.drops[0];
  assert.ok(b.rest&&b.stuck);
  for(let i=0;i<SPENT_CAP+5;i++)rebound(m,{id:i+12,x:3,y:1,z:2,vx:0,vy:0,vz:4,owner:0,weapon:0});
  Object.assign(q,{x:b.x,z:3.1,axes:0});
  Object.assign(p,{x:b.x,z:1.85});
  drive(m,4);
  assert.deepEqual([p.axes,q.axes,m.drops.length],[1,0,1]);
  Object.assign(q,{x:8});p.z=3.1;
  drive(m,4);
  assert.deepEqual([p.axes,q.axes,m.drops.length],[2,0,0]);
  assert.equal(m.events.filter(e=>e.type==='pickup').length,1);
});

test('missed javelin becomes collectible after range expiry, lost drops relocate and a new life clears old items',()=>{
  const m=duel(26),p=m.players[0];
  p.pitch=1.3;
  drive(m,50,draw);drive(m,520);
  assert.equal(m.drops.length,1);
  assert.ok(m.drops[0].rest);
  assert.equal(p.javelin,0);
  assert.notEqual(p.weapon,26);
  m.drops[0].x=m.edge+20;
  drive(m,2);
  assert.ok(Math.abs(m.drops[0].x)<m.edge);
  assert.equal(p.javelin,0);
  m.spawn(p);
  assert.equal(m.drops.length,0);
  assert.equal(p.javelin,1);
});

test('a wall between thrower and returning boomerang forces physical retrieval',()=>{
  const m=duel(29),[p,q]=m.players;
  q.x=10;p.pitch=0;
  drive(m,1,{fire:true});drive(m,38);
  assert.ok(m.projectiles[0]?.returning);
  assert.equal(p.boomerang,0);
  m.blocks.push({x0:-3,x1:3,z0:-3,z1:-2,h:4,base:0});
  drive(m,95);
  assert.equal(m.drops[0]?.weapon,29);
  assert.equal(p.boomerang,0);
  p.x=m.drops[0].x;p.z=m.drops[0].z;
  drive(m,4);
  assert.equal(p.boomerang,1);
});

test('a shield stops the chain and retracting hooks deal no damage',()=>{
  const m=duel(30),[p,q]=m.players;
  q.weapon=27;
  drive(m,1,{fire:true});
  for(let i=0;i<24;i++)m.step(1/60,[{},{guard:true}]);
  assert.equal(q.z,1);
  assert.equal(q.hp,150);
  assert.equal(p.hook,1);
  assert.ok(m.events.some(e=>e.type==='impact'&&e.material==='shield'));
});

test('every weapon commits from input, deals damage at contact and replicates its state',()=>{
  for(const [id,w] of WEAPONS.entries()){
    const m=duel(id),[p,q]=m.players,peer=new Replica(duel(id));
    q.z=w.speed?1:2.45;
    if([22,24].includes(id))drive(m,50,draw);
    drive(m,1,[22,24].includes(id)?{}:{fire:true});
    if(!w.speed)assert.equal(q.hp,150,w.name+' waits for contact');
    for(let i=0;i<45;i++){
      m.step(1/60,[{},{}]);
      if(i%4===0){
        assert.ok(peer.receive(pack(m,m.events)),w.name+' snapshot '+i);
        m.events.length=0;
        const remote=peer.match.players[0];
        assert.equal(remote.weapon,p.weapon,w.name);
        assert.equal(remote.strikeStyle,p.strikeStyle,w.name);
        assert.ok(Math.abs(remote.reload-p.reload)<.001,w.name);
      }
    }
    assert.equal(p.shots,id===10?2:1,w.name+' emits one attack');
    assert.ok(q.hp<150,w.name+' contact');
  }
});

test('gear, impacts, drops and pickups survive delta frames and reject duplicate items',()=>{
  const m=duel(22),peer=new Replica(duel(22)),[p]=m.players;
  const base=pack(m);
  assert.ok(peer.receive(base));
  p.axes=1;
  const item={id:15,weapon:22,owner:0,x:0,y:.065,z:-4,vx:0,vy:-2,vz:0,rest:true,stuck:true,age:1};
  m.drops.push(item);
  const surface={type:'impact',by:0,weapon:22,x:0,y:.065,z:-4,material:'wood'};
  const sent=pack(m,[surface]), copy=expand(encode(sent,base),base);
  assert.deepEqual(copy,{...sent,base:base.seq});
  assert.ok(!peer.receive({...copy,drops:[...copy.drops,...copy.drops]}));
  assert.ok(peer.receive(copy));
  assert.equal(peer.match.players[0].axes,1);
  assert.equal(peer.match.drops[0].vy,-2);
  assert.equal(peer.match.events.at(-1).material,'wood');
  p.z=-4;
  settle(m,1/60);
  assert.ok(peer.receive(expand(encode(pack(m,m.events),base),base)));
  assert.equal(peer.match.drops.length,0);
  assert.equal(peer.match.players[0].axes,2);
  assert.equal(peer.match.events.at(-1).type,'pickup');
});

test('embedded arrows follow the shield until the defender switches away',()=>{
  const m=duel(24),[p,q]=m.players;
  q.weapon=27;
  drive(m,50,draw);
  for(let i=0;i<8;i++)m.step(1/60,[{},{guard:true}]);
  assert.equal(q.hp,150);
  const b=m.spent[0];
  assert.equal(b.shield,q.id);
  const x=b.x;
  q.x+=1;
  drive(m,1);
  assert.ok(Math.abs(b.x-x-1)<.001);
  q.weapon=1;drive(m,1);
  assert.equal(m.spent.length,0);
});
