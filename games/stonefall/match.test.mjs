// Run with node --test match.test.mjs. No browser or external assets needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, WEAPONS } from './match.js';
import {SPEAR, change, presetCode, slotWeapon, startSlot, weaponStats, traits} from './loadouts.js';
import { getMap } from './maps.js';

const dt=1/60;
function session(mode='team', blocks=[], kits=[]) {
  const map={size:48,blocks,spawns:[{x:0,z:5},{x:18,z:18},{x:0,z:-5},{x:18,z:-18}],zone:{x:0,z:0}};
  const game=new Match({mode,map,count:4,seed:262,kits});
  game.players.forEach((p,i)=>Object.assign(p,map.spawns[[0,2,1,3][i]],{shield:0,yaw:i%2 ? Math.PI : 0}));
  game.events.length=0;
  return game;
}
function play(game,ticks=1,input={},others={}) {
  const all=[input,others[1] || {},others[2] || {},others[3] || {}];
  for (let i=0;i<ticks;i++) game.step(dt,all);
}

test('movement, facing, jump arc, collision and boundaries',()=>{
  const m=session('team',[{x:0,z:0,w:3,d:1,h:3.5}]);
  const [p]=m.players;
  play(m,18,{forward:1,sprint:true,jump:true});
  assert.ok(p.y>.87 && p.y<.89);
  assert.ok(p.z<4 && p.speed>6);
  play(m,50,{forward:1,sprint:true,jump:true});
  assert.equal(p.y,0,'hold does not repeat jump');
  assert.ok(Math.abs(p.z-.88)<1e-6);
  play(m,400,{right:1});
  assert.equal(p.x,23.62);
  play(m,60,{yaw:Math.PI/2,forward:1});
  assert.ok(p.x<20);
});

test('swept shots stop at thin cover before reaching a fighter',()=>{
  const m=session('team',[{x:0,z:.55,w:3,d:.01,h:2}]);
  assert.equal(m.visible(m.players[0],m.players[1]),false);
  play(m,25,{weapon:1,fire:true});
  assert.equal(m.players[1].hp,150);
  assert.equal(m.projectiles.length,0);
  const impact=m.events.find(e=>e.type==='impact');
  assert.ok(impact.z>.55 && impact.z<.65);
  assert.equal(m.events.filter(e=>e.type==='shot').length,1);
});

test('a teammate in front takes no damage, opponent can recover after cover',()=>{
  const m=session();
  const [p,q,ally]=m.players;
  Object.assign(ally,{x:0,z:2});
  play(m,24,{fire:true});
  assert.equal(q.hp,150-WEAPONS[0].damage);
  assert.equal(ally.hp,150);
  const h=m.events.find(e=>e.type==='hit');
  assert.equal(h.by,p.id);
  assert.equal(h.target,q.id);
  assert.equal(h.headshot,false);
  play(m,200);
  assert.equal(q.hp,150-WEAPONS[0].damage);
  play(m,180);
  assert.equal(q.hp,150);
});

test('touch, focus and obsolete input flags all preserve exact manual direction',()=>{
  const yaw=.09,pitch=-.015;
  for (const request of [{}, {touch:true,assist:true}, {aim:true,assist:true}]) {
    const m=session('ffa');
    play(m,1,{yaw,pitch,fire:true,...request});
    const shot=m.projectiles[0];
    assert.equal(shot.vx,-Math.sin(yaw)*(WEAPONS[0].speed*Math.cos(pitch)));
    assert.equal(shot.vy,Math.sin(pitch)*WEAPONS[0].speed-10*dt);
    assert.equal(shot.vz,-Math.cos(yaw)*(WEAPONS[0].speed*Math.cos(pitch)));
    play(m,23);
    assert.equal(m.players[1].hp,150);
    assert.equal(m.players[0].yaw,yaw);
    assert.equal(m.players[0].pitch,pitch);
  }
});

test('touch shots do not track a crossing target and accurate shots still count',()=>{
  const m=session('ffa');
  const [p,q]=m.players;
  q.vx=5;
  play(m,24,{fire:true,assist:true},{1:{right:-1}});
  assert.ok(q.x>1.8 && q.hp===150);
  const next=session('ffa');
  next.players[1].z=2;
  play(next,10,{fire:true,assist:true});
  assert.ok(next.events.some(e=>e.type==='hit' && e.headshot));
  assert.equal(p.yaw,0);
});

test('legacy touch input cannot widen a melee strike',()=>{
  for (const assist of [false,true]) {
    const m=session();
    m.players[1].z=3;
    play(m,1,{weapon:2,yaw:.88,fire:true,assist});
    play(m,12);
    assert.equal(m.players[1].hp,150);
  }
});

test('each preset starts and switches through its own three equipped slots',()=>{
  for(let i=0;i<6;i++){
    const kit=presetCode(i);
    const m=session('team',[],[kit,presetCode((i+1)%6)]);
    const [p,q]=m.players;
    assert.equal(p.kit,kit);
    assert.equal(p.weapon,slotWeapon(kit,startSlot(kit)));
    assert.equal(q.kit,presetCode((i+1)%6));
    for(let slot=0;slot<3;slot++){
      play(m,1,{weapon:slot});
      assert.equal(p.weapon,slotWeapon(kit,slot));
    }
    play(m,1,{weapon:5});
    assert.equal(p.weapon,slotWeapon(kit,2),'raw item IDs cannot bypass the loadout');
  }
});

test('guest loadouts lock on the first step, then apply only on spawn',()=>{
  const m=session();
  const guest=m.players[1], first=presetCode(1), next=presetCode(2), latest=presetCode(3);
  play(m,1,{}, {1:{kit:first}});
  assert.equal(guest.kit,first);
  assert.equal(guest.weapon,slotWeapon(first,startSlot(first)));
  play(m,2,{}, {1:{kit:next,weapon:2}});
  assert.equal(guest.kit,first);
  assert.equal(guest.nextKit,next);
  assert.equal(guest.weapon,slotWeapon(first,2));
  guest.hp=0; guest.respawn=dt;
  play(m,1,{}, {1:{kit:latest,weapon:2}});
  assert.equal(guest.kit,latest);
  assert.equal(guest.weapon,slotWeapon(latest,startSlot(latest)));
  assert.equal(m.events.at(-1).weapon,guest.weapon);
  play(m,1,{}, {1:{weapon:1}});
  assert.equal(guest.weapon,slotWeapon(latest,1));
  guest.hp=0; guest.respawn=dt;
  play(m,1);
  assert.equal(guest.weapon,slotWeapon(latest,startSlot(latest)));
});

test('only valid host-derived stats affect play, and gun game ignores loadouts',()=>{
  for(const bad of [-1,NaN,Infinity,1.5,'3',{},Number.MAX_SAFE_INTEGER]) {
    const m=session('team',[],[bad]);
    play(m,1,{kit:bad,damage:500,speed:999,passives:{walk:100},fire:true});
    assert.equal(m.players[0].kit,0);
    assert.equal(m.players[0].nextKit,0);
    assert.equal(m.projectiles[0].damage,WEAPONS[0].damage);
    assert.equal(m.projectiles[0].vz,-WEAPONS[0].speed);
  }
  const m=session('gun',[],[presetCode(2)]);
  play(m,1,{kit:presetCode(1),weapon:2,fire:true});
  const p=m.players[0];
  assert.equal(p.kit,0);
  assert.equal(p.nextKit,0);
  assert.equal(p.weapon,0);
  assert.deepEqual(p.passives,traits(0));
  assert.equal(m.projectiles[0].damage,WEAPONS[0].damage);
});

test('attachment effects apply to all slots and persist on a launched projectile',()=>{
  for(let i=0;i<6;i++) for(let slot=0;slot<3;slot++){
    const kit=presetCode(i), m=session('ffa',[],[kit]);
    const [p,q]=m.players;
    const weapon=slotWeapon(kit,slot), w=weaponStats(kit,weapon);
    const pitch=w.speed ? -.023 : 0;
    if (!w.speed) q.z=3.5;
    play(m,1,{fire:true,weapon:slot,pitch});
    assert.equal(p.cooldown,w.cooldown);
    if(w.speed){
      const shot=m.projectiles[0];
      assert.equal(shot.damage,w.damage);
      assert.equal(shot.vz,-w.speed*Math.cos(pitch));
      // Change both slot and equipped modifiers before impact.
      p.nextKit=presetCode((i+1)%6);
      m.equip(p);
      play(m,32,{weapon:(slot+1)%3});
    }else play(m,12);
    assert.equal(q.hp,Math.max(0,150-Math.round(w.damage)));
  }
});

test('custom range modifiers affect both travel lifetime and melee reach',()=>{
  const short=change(change(0,0,'charm',2),2,'charm',2);
  const long=change(change(0,0,'charm',3),2,'charm',3);
  for(const kit of [short,long]){
    const m=session('ffa',[],[kit]);
    const [p,q]=m.players;
    play(m,1,{weapon:0,fire:true});
    const s=m.projectiles[0];
    const w=weaponStats(kit,0);
    assert.ok(Math.abs(s.left-(w.range/w.speed-dt))<1e-10);
    s.left=dt*.25;
    const before=s.z;
    assert.equal(m.advance(s,dt),false);
    assert.ok(Math.abs(s.z-(before+s.vz*dt*.25))<1e-10);
    p.cooldown=0;
    q.z=p.z-2.6;
    play(m,1,{weapon:2,fire:true});
    play(m,12);
    assert.equal(q.hp<150,kit===long);
  }
});

test('movement and health recovery use the equipped passive',()=>{
  for(let i=0;i<6;i++) {
    const kit=presetCode(i), m=session('team',[],[kit]), p=m.players[0];
    const t=traits(kit);
    play(m,20,{forward:1});
    assert.ok(Math.abs(p.speed-t.walk*1.2)<1e-6);
    play(m,20,{forward:1,sprint:true});
    assert.ok(Math.abs(p.speed-t.sprint*1.2)<1e-6);
    p.hp=20;
    p.lastHit=m.time-t.regenDelay+.05;
    play(m,2);
    assert.equal(p.hp,20);
    p.lastHit=m.time-t.regenDelay-.01;
    play(m,30);
    assert.ok(Math.abs((p.hp-20+p.regen)-t.regenRate*.5)<1e-6);
  }
});

test('spawn protection, scoring, streak, respawn and shield break on fire',()=>{
  const m=session();
  const [p,q]=m.players;
  q.shield=1;
  play(m,23,{fire:true});
  assert.equal(q.hp,150);
  play(m,40);
  play(m,124,{fire:true});
  assert.equal(q.hp,0);
  assert.equal(q.deaths,1);
  assert.equal(p.streak,1);
  assert.equal(p.kills,1);
  assert.equal(q.streak,0);
  assert.deepEqual(m.scores,[1,0]);
  assert.ok(m.events.some(e=>e.type==='kill' && e.target===1 && e.streak===1));
  play(m,168);
  assert.equal(q.hp,150);
  assert.ok(q.shield>0);
  play(m,1,{},{1:{fire:true}});
  assert.equal(q.shield,0);
});

test('club only registers within reach and never across a barrier',()=>{
  const wall={x:0,z:4,w:2,d:.5,h:1.2};
  for (const blocked of [true,false]) {
    const m=session('ffa',blocked ? [wall] : []);
    const [p,q]=m.players;
    play(m,1,{weapon:2,fire:true});
    assert.equal(q.hp,150);
    play(m,12);
    q.z=3;
    play(m,35,{weapon:2,fire:true});
    assert.equal(q.hp,blocked ? 150 : 150-WEAPONS[2].damage);
    assert.equal(p.weapon,2);
  }
});

test('Vanguard can sprint through a missed swing and catch a retreating opponent in two hits',()=>{
  const m=session('ffa',[],[presetCode(0),0]);
  const [p,q]=m.players;
  q.z=0;
  assert.equal(q.hp,150);
  const chase={forward:1,sprint:true,fire:true,weapon:2};
  const retreat={1:{forward:-1,yaw:Math.PI}};
  play(m,20,chase,retreat);
  assert.ok(p.sprint && p.stamina<100 && p.shots>0);
  assert.equal(q.hp,150);
  play(m,110,chase,retreat);
  assert.equal(p.kills,1);
  assert.deepEqual(m.events.filter(e=>e.type==='hit').map(e=>e.damage),[75,75]);
});

test('neutral swings cycle only on real attacks and reset on respawn',()=>{
  const m=session('team',[],[presetCode(0)]),p=m.players[0];
  const neutral={fire:true,weapon:2};
  play(m,1,neutral);
  const first=m.events.at(-1);
  assert.equal(first.type,'shot');
  assert.equal(first.swing,0);
  assert.equal(first.swingMs,Math.round(m.stats(p).cooldown*960));
  play(m,3,{...neutral,aim:true});
  assert.equal(p.swing,0);
  play(m,75,neutral);
  assert.deepEqual(m.events.filter(e=>e.type==='shot').map(e=>e.swing),[0,1,2,0]);
  m.spawn(p);
  play(m,1,neutral);
  assert.equal(p.swing,0);
});

test('direction and focus select a swing on each swinging melee model without changing damage',()=>{
  for(let variant=0;variant<6;variant++)for(const [right,aim,swing] of [[-1,false,0],[1,false,1],[-1,true,2]]){
    const m=session('ffa',[],[change(0,2,'variant',variant)]),[p,q]=m.players;
    q.z=3;
    play(m,1,{weapon:2,fire:true,right,aim,charge:aim});
    const event=m.events.find(e=>e.type==='shot');
    assert.equal(event.swing,swing);
    assert.equal(event.weapon,2+3*variant);
    assert.equal(p.cooldown,m.stats(p).cooldown);
    assert.equal(q.hp,150);
    play(m,12);
    assert.equal(q.hp,150-m.stats(p).damage);
  }
});

test('Spear reaches past clubs, hits only down the sightline and recovers after a miss',()=>{
  const kit=change(0,2,'variant',6);
  const spear=WEAPONS[SPEAR];
  for(const club of [2,5])for(const key of ['range','damage','cooldown'])
    assert.ok(spear[key]>WEAPONS[club][key]);
  for(const [x,d,pitch,blocked,hit] of [
    [0,4,0,false,true],[.36,3,0,false,true],[.5,2,0,false,false],
    [0,2,1,false,false],[0,4.2,0,false,false],[0,3,0,true,false]
  ]) {
    const m=session('ffa',blocked?[{x:0,z:4,w:3,d:.1,h:3}]:[],[kit]);
    const [p,q]=m.players;
    Object.assign(q,{x,z:5-d});
    play(m,1,{weapon:2,fire:true,aim:true,right:1,pitch});
    assert.equal(p.weapon,SPEAR);
    assert.equal(p.cooldown,spear.cooldown);
    assert.equal(q.hp,150);
    assert.equal(m.projectiles.length,0);
    const shot=m.events.find(e=>e.type==='shot');
    assert.equal(shot.swing,0);
    assert.equal(shot.swingMs,Math.round(spear.cooldown*960));
    play(m,20);
    assert.equal(q.hp,hit?150-spear.damage:150);
    play(m,34,{fire:true,right:-1});
    assert.equal(p.shots,1);
    play(m,2,{fire:true,right:-1});
    assert.equal(p.shots,2);
    assert.ok(m.events.filter(e=>e.type==='shot').every(e=>e.swing===0));
  }
});
test('Spear stops at one target, respects guards at full reach and uses melee armor',()=>{
  const kit=change(0,2,'variant',6);
  for(const guard of [0,.2]){
    const m=session('ffa',[],[kit]),[p,far,near]=m.players;
    Object.assign(near,{z:1.3,x:0,guard,armor:7,yaw:Math.PI});
    Object.assign(far,{z:.95,x:0});
    m.equip(p,2);
    m.fire(p);
    assert.equal(far.hp,150);
    assert.equal(near.hp,guard?150:150-Math.round(WEAPONS[SPEAR].damage*.88));
    assert.equal(p.stun>0,!!guard);
  }
});

test('ranged attacks still interrupt sprint and require sustained body hits',()=>{
  for(const [slot,hits] of [[0,5],[1,4]]) {
    const m=session('ffa',[],[0,0]);
    const [p,q]=m.players;
    play(m,1,{forward:1,sprint:true,fire:true,weapon:slot});
    assert.equal(p.sprint,false);
    for(let i=0;i<200 && q.hp;i++)play(m,1,{fire:true});
    assert.equal(p.kills,1);
    const landed=m.events.filter(e=>e.type==='hit');
    assert.equal(landed.length,hits);
    assert.ok(landed.every(e=>!e.headshot));
  }
});

test('gun game locks equipment and needs a kill with each item in order',()=>{
  const m=session('gun');
  const [p,q]=m.players;
  for (let index=0;index<WEAPONS.length;index++) {
    Object.assign(q,{hp:150,x:0,z:3,shield:0,respawn:0});
    Object.assign(p,{x:0,z:5,vx:0,vz:0});
    assert.equal(p.weapon,index);
    for (let i=0; i<400 && p.kills===index; i++) {
      // A stationary target gets pushed out of dagger and hammer reach.
      play(m,1,{weapon:2,fire:true,forward:WEAPONS[index].speed||p.z-q.z<1.45?0:1});
    }
    assert.equal(p.kills,index+1);
    assert.equal(m.over,index===WEAPONS.length-1);
  }
  const kills=m.events.filter(e=>e.type==='kill');
  assert.deepEqual(kills.map(e=>e.weapon),WEAPONS.map((_,i)=>i));
  assert.ok(kills[0].headshot);
  assert.equal(m.winner,0);
  const time=m.time;
  play(m,30,{forward:1});
  assert.equal(m.time,time);
});

test('hill points accrue once per second to the uncontested occupants only',()=>{
  const m=session('hill');
  const [p,q,ally]=m.players;
  p.z=1;
  Object.assign(ally,{x:2,z:1});
  play(m,60);
  assert.equal(m.zoneTeam,0);
  assert.deepEqual(m.scores,[1,0]);
  q.z=-1;
  play(m,150);
  assert.equal(m.zoneContested,true);
  assert.equal(m.zoneTeam,-1);
  assert.deepEqual(m.scores,[1,0]);
  p.z=ally.z=5;
  m.scores[1]=m.limit-1;
  play(m,60);
  assert.equal(m.winner,1);
  assert.equal(m.over,true);
});

test('timer tiebreaks count deaths in FFA, exact ties are draws',()=>{
  const m=session('ffa');
  m.players[1].kills=m.players[3].kills=4;
  m.players[1].deaths=1;
  m.time=m.duration-dt;
  play(m);
  assert.equal(m.over,true);
  assert.equal(m.winner,3);
  const equal=session();
  equal.time=equal.duration-dt;
  play(equal);
  assert.equal(equal.over,true);
  assert.equal(equal.winner,-1);
});

for (const [mapId,mode] of [['citadel','team'],['harbor','ffa'],['citadel','gun'],['harbor','hill']]) {
  test(mapId+' / '+mode+' runs to completion with an idle human and seven bots',()=>{
    const map=getMap(mapId), m=new Match({mode,map,seed:125,count:8});
    let firstKill=Infinity;
    for (let i=0;i<18001 && !m.over;i++) {
      m.step(dt);
      if (m.events.some(e=>e.type==='kill')) firstKill=Math.min(firstKill,m.time);
      m.events.length=0;
      if (i%60===0) for (const p of m.players) {
        assert.ok(Math.abs(p.x)<m.edge && Math.abs(p.z)<m.edge && Number.isFinite(p.yaw));
        assert.ok(!m.blocks.some(b=>!b.disabled&&p.y<b.h-.001&&p.y+(p.crouch||p.slide?1.18:1.9)>b.base+.001&&Math.abs(p.x-b.x)<b.w/2+.379 && Math.abs(p.z-b.z)<b.d/2+.379));
      }
    }
    assert.ok(m.over);
    assert.ok(firstKill<25);
    assert.equal(m.players[0].kills,0);
    assert.equal(m.players.reduce((n,p)=>n+p.kills-p.deaths,0),0);
    assert.equal(m.teamMode ? m.scores[m.winner] : m.players[m.winner].kills,m.limit);
  });
}

test('every spawn opens onto a clear lane in both arenas',()=>{
  for(const id of ['harbor','citadel']) {
    const m=new Match({map:getMap(id),count:8,seed:77});
    for(const at of m.map.spawns) {
      const yaw=m.entrance(at);
      const ahead={x:at.x-10*Math.sin(yaw),z:at.z-10*Math.cos(yaw)};
      assert.ok(m.routes.clear(at,ahead) && Math.max(Math.abs(ahead.x),Math.abs(ahead.z))<m.edge-.38);
    }
  }
});
