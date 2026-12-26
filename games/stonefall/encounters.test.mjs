import test from 'node:test';
import assert from 'node:assert/strict';
import {Match} from './match.js';
import {getMap} from './maps.js';
import {Replica,pack} from './sync.js';
import {undeadKinds,hordeDebuts,zombieDamage} from './zombies.js';
import {HordeView} from './fallen.js';
import * as T from './three.module.js';

const dt=1/60;
function run(wave=1,seed=0){
  const map=getMap('valley',{mode:'zombies'});
  const m=new Match({map,mode:'zombies',count:1,humans:1,seed});
  m.zstate.wave=wave-1;
  m.zstate.pause=.001;
  ticks(m,33);
  return m;
}
function ticks(m,n){for(let i=0;i<n;i++)m.step(dt,[{}]);}
function stage(kind,wave=1){
  const m=run(wave);
  const z=m.zombies[0],p=m.players[0];
  m.blocks=[];
  m.horde.next=300;
  Object.assign(p,{x:0,z:0,y:0,hp:150,shield:0});
  Object.assign(z,{kind,x:0,y:0,z:-6,action:'',actionUntil:0,special:0,
    target:p,think:10,way:p,grounded:true,yaw:Math.PI});
  return {m,z,p};
}
function strike(m,p,z,damage=1){
  m.hit(p,z,0,false,z.x,z.y+1,z.z,damage);
}

test('milestone bosses rotate deterministically and transfer to guests',()=>{
  for(const [wave,boss,alt] of [[5,'champion'],[10,'minotaur','king'],[15,'pharaoh','queen'],
      [20,'hydra','bone'],[25,'sickle'],[30,'underworld'],[35,'legion'],[40,'dragon'],[50,'death']]){
    for(const seed of [0,0xffff]){
      const m=run(wave,seed),replica=new Replica(run());
      assert.equal(m.zombies[0].kind,seed&&alt?alt:boss);
      assert.ok(m.zstate.bossHp>0&&m.zstate.bossHp===m.zstate.bossMax);
      assert.ok(replica.receive(JSON.parse(JSON.stringify(pack(m)))));
      assert.equal(replica.match.zombies[0].kind,m.zombies[0].kind);
    }
  }
});

test('Twin Reapers share a health bar, enrage once and award one encounter',()=>{
  const m=run(25),p=m.players[0];
  ticks(m,18);
  const [a,b]=m.zombies;
  assert.equal(b.kind,'specter');
  assert.equal(m.zstate.bossMax,a.hp+b.hp);
  strike(m,p,a,9999);ticks(m,1);
  assert.equal(m.zstate.bossHp,b.hp);
  assert.ok(b.enraged);
  assert.equal(p.bosses,0);
  strike(m,p,b,9999);ticks(m,1);
  assert.equal(p.bosses,1);
  assert.equal(m.zstate.bossHp,0);
  assert.ok(m.zstate.hazards.find(f=>f.kind==='victory'));
});

test('chain telegraphs lock their aim, yield to a direct hit, and grant immunity after a pull',()=>{
  for(const counter of ['interrupt','evade','shield','none']){
    const {m,p,z}=stage('hookmaster');
    ticks(m,1);
    assert.ok(m.zstate.hazards.find(f=>f.kind==='hook'));
    if(counter==='interrupt')strike(m,p,z);
    if(counter==='evade')p.x=3;
    if(counter==='shield')p.shield=5;
    ticks(m,51);
    if(counter==='none'){
      assert.ok(p.z< -2&&p.safeUntil>m.time);
    }else assert.equal(p.z,0);
  }
});

test('shield faces forward until its armor breaks, while headshots bypass it',()=>{
  const {m,p,z}=stage('shieldbearer');
  assert.equal(zombieDamage(m,p,z,100),21);
  assert.equal(zombieDamage(m,p,z,100,true),100);
  z.yaw=0;
  assert.equal(zombieDamage(m,p,z,100),100);
  z.yaw=Math.PI;z.hp=10;
  assert.equal(zombieDamage(m,p,z,100),100);
});

test('spider and dragon arc above a walkable floor, then land with synchronized hazards',()=>{
  for(const [kind,wave,field] of [['spider',1,'web'],['dragon',40,'fire'],['death',50,'ring'],['banshee',1,'wail']]){
    const {m,z}=stage(kind,wave);
    const replica=new Replica(run());
    let height=0;
    for(let i=0;i<94;i++){
      ticks(m,1);
      height=Math.max(height,z.y);
      if(i%4===0){
        const frame=JSON.parse(JSON.stringify(pack(m,m.events.splice(0))));
        assert.ok(replica.receive(frame),kind+' @ '+m.time);
      }
    }
    if(kind==='spider'||kind==='dragon')assert.ok(height>1);
    assert.equal(z.y,0);
    assert.ok(replica.match.zstate.hazards.some(f=>f.kind===field));
  }
});

test('a fresh corpse can be raised only once and uses a pooled slot',()=>{
  const {m,p,z}=stage('necromancer');
  m.horde.next=0;
  ticks(m,1);
  const dead=m.zombies[1];
  Object.assign(dead,{x:1,z:-3,y:0,grounded:true});
  strike(m,p,dead,9999);
  z.special=0;
  ticks(m,84);
  assert.ok(m.zombies.some(a=>a.raised&&a.hp));
  assert.equal(m.horde.raises,1);
  const revived=m.zombies.find(a=>a.raised);
  strike(m,p,revived,9999);
  assert.equal(m.horde.corpses.length,0);
});

test('all debut and damaged variants have finite geometry and valid joint matrices',()=>{
  const group=new T.Group(),h=new HordeView(group),seen=new Set();
  for(let w=1;w<=50;w++)for(const args of hordeDebuts(w)){
    seen.add(args[0]);
    for(const part of h.batch(...args)){
      assert.ok(part.geo.attributes.position.array.every(Number.isFinite));
    }
  }
  const list=undeadKinds.map((kind,i)=>({id:i+100,kind,x:1,y:0,z:0,scale:1,hp:10,maxHp:100,yaw:1,speed:2}));
  for(const x of [0,40]){
    h.update(list,[{x,z:0}],2,10,[]);
    for(const mesh of group.children)assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
  }
  assert.ok(undeadKinds.every(k=>seen.has(k)));
});
