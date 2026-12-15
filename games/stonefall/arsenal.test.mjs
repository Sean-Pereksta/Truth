import test from 'node:test';
import assert from 'node:assert/strict';
import {Match} from './match.js';
import {change,slotWeapon,restoreLoadouts,validKit,WEAPONS,attachments} from './loadouts.js';
import {restoreCareer,recordMatch,buildFor} from './career.js';
import {arenas,levels} from './setup.js';

function kitFor(w,kit=0){
  const slot=w%3;
  return change(change(kit,slot,'variant',Math.floor(w/3)),slot,'start',slot);
}
function arena(w,blocks=[]){
  const spawns=[{x:0,z:4},{x:0,z:2},{x:-1,z:2},{x:1.2,z:2}];
  const m=new Match({map:{id:'citadel',size:48,blocks,spawns,zone:{x:0,z:0}},
    mode:'team',count:4,humans:4,seed:44,kits:[kitFor(w)]});
  m.players.forEach((p,i)=>Object.assign(p,spawns[i],{shield:0,yaw:0,pitch:-.15}));
  m.events.length=0;
  return m;
}

test('extended variants save, restore, swap and restore the exact original bits',()=>{
  for(const {code} of restoreLoadouts().loadouts){
    let next=code;
    for(const w of [9,10,8]){
      const s=w%3;
      next=change(next,s,'variant',Math.floor(w/3));
      assert.deepEqual(attachments(next,w),attachments(code,s));
    }
    assert.ok(validKit(next));
    const saved=restoreLoadouts(JSON.parse(JSON.stringify({loadouts:[{name:'Eclipse',code:next}]})));
    assert.equal(saved.loadouts[0].code,next);
    assert.deepEqual([0,1,2].map(s=>slotWeapon(next,s)),[9,10,8]);
    for(let s=0;s<3;s++)next=change(next,s,'variant',Math.floor(slotWeapon(code,s)/3));
    assert.equal(next,code);
  }
});

test('an existing six-item career preserves scores and records new mastery',()=>{
  const loadouts=restoreLoadouts();
  loadouts.loadouts[0].code=kitFor(10);
  const old=[2,14,7,19,42,50];
  const p={...loadouts,...restoreCareer({mastery:old,weaponKills:old},Object.keys(arenas),Object.keys(levels))};
  assert.deepEqual(p.mastery,old.concat(Array(WEAPONS.length-old.length).fill(0)));
  const kills=Array(WEAPONS.length).fill(0);kills[10]=50;
  recordMatch(p,{map:{id:'citadel'},mode:'team',difficulty:'normal'},{kills:50,weaponKills:kills},false);
  assert.equal(buildFor(p).mastery,5);
  assert.equal(p.weaponKills[10],50);
  assert.deepEqual(p.weaponKills.slice(0,6),old);
});

test('Sun Disc only refunds the latest perfect cast on a successful hit',()=>{
  for(const flag of ['perfect','ordinary','blocked','stale']){
    const m=arena(6),[p,q]=m.players;
    m.fire(p,flag!=='ordinary');
    const shot=m.projectiles[0];
    if(flag==='blocked')q.shield=1;
    if(flag==='stale')m.fire(p,true);
    m.advance(shot,.09);
    assert.equal(p.cooldown,WEAPONS[6].cooldown*(flag==='perfect'?.5:1));
    assert.equal(q.hp===q.maxHp,flag==='blocked');
  }
});

test('Storm Sling applies its perfect bonus once and uses the manual camera direction',()=>{
  const m=arena(7),p=m.players[0];
  p.yaw=.27;p.pitch=.06;
  m.fire(p,true);
  const s=m.projectiles[0];
  assert.equal(s.damage,46*1.4);
  assert.equal(s.vx,-Math.sin(p.yaw)*(64*Math.cos(p.pitch)));
  assert.equal(s.vy,64*Math.sin(p.pitch));
});

test('Dawn Maul shockwave requires an unblocked hit and only reaches the nearest visible enemy',()=>{
  for(const testCase of ['open','wall','guard','shield']){
    const blocks=testCase==='wall'?[{x:.6,z:2.1,d:1.45,w:.17,h:3}]:[];
    const m=arena(8,blocks),[p,q,ally,foe]=m.players;
    if(testCase==='guard'){q.guard=.2;q.yaw=Math.PI;}
    if(testCase==='shield')foe.shield=1;
    m.fire(p);
    assert.equal(ally.hp,150);
    assert.equal(q.hp,testCase==='guard'?150:71);
    assert.equal(foe.hp,testCase==='open'?110:150);
    assert.equal(p.hits,testCase==='guard'?0:1);
  }
});

test('Frost Orb chills on impact, then expires and clears on a respawn',()=>{
  const m=arena(9),[p,q]=m.players;
  m.fire(p);m.advance(m.projectiles[0],.1);
  assert.equal(q.chill,1.1);
  m.action(q,{},.1);
  assert.equal(q.moveScale,.68);
  for(let i=0;i<65;i++)m.action(q,{},1/60);
  assert.equal(q.moveScale,1);
  q.chill=1;m.spawn(q);
  assert.equal(q.chill,0);
});

test('Twin Comets count both projectiles but share one cooldown and a single cast sound',()=>{
  const m=arena(10),[p,q]=m.players;
  m.fire(p);
  const [a,b]=m.projectiles;
  assert.equal(p.shots,2);
  assert.equal(m.events.filter(e=>e.type==='shot').length,1);
  assert.equal(a.vx,-b.vx);
  assert.notEqual(a.id,b.id);
  assert.equal(p.cooldown,WEAPONS[10].cooldown);
  for(const shot of [a,b])m.advance(shot,.1);
  assert.equal(q.hp,90);
  assert.equal(p.hits,2);
  m.fire(p,true);
  assert.ok(Math.abs(m.projectiles[2].vx)<Math.abs(a.vx));
});
