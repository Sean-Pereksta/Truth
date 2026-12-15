import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,UNIT_DEFS} from '../../core.js';
import {createAuthority} from '../../multiplayer/authority.js';
import {PROTOCOL_VERSION} from '../../multiplayer/protocol.js';
import {createRemoteGame,applySnapshot} from '../../multiplayer/snapshot.js';
import {createSnapshotDelta,applySnapshotDelta} from '../../multiplayer/transport-delta.js';

const close=(v,expected)=>assert.ok(Math.abs(v-expected)<1e-6,`${v} expected ${expected}`);
function field(){
  const g=new Game({enemies:1,humanTeams:[0,1],scale:'standard',landscape:'open'});
  g.units=[];g.buildings=[];g.byId.clear();g.standards=[];g.farms=[];g.objectives=[];
  for(const s of g.teams){s.count=0;s.companies=[];s.sigil='bridge';}
  for(const t of g.tiles){t.terrain='grass';t.feature=null;t.owner=-1;}
  g.navigation.invalidate();
  return g;
}
function step(g,n=1){
  for(let i=0;i<n;i++){
    g.time+=.05;g.navigation.beginUpdate();g.hash.rebuild(g.units);
    g.updateUnits(.05);g.updateProjectiles(.05);g.updateHouseEffects(.05);
  }
}
function troop(g,team,type,x,y=30){
  const u=g.addUnit(team,type,x,y);u.facingX=team? -1:1;u.facingY=0;
  u.cooldown=1e3;g.hash.rebuild(g.units);return u;
}

test('Sprint starts on release, lasts three seconds and only renews on a throw after 60 seconds',()=>{
  const g=field(),u=troop(g,0,'saltwind_axethrower',20),v=troop(g,1,'infantry',22);
  const other=troop(g,0,u.type,20,35);
  g.time=2;u.shockUntil=3;g.attack(u,v);assert.equal(u.saltwindSprintUntil,undefined);
  g.time=3;g.attack(u,v);
  assert.equal(g.projectiles[0].type,'axe');assert.equal(u.saltwindSprintUntil,6);
  assert.equal(g.specialistSpeed(other),1);assert.equal(g.specialistSpeed(u),1.5);
  g.command([u.id],10,30,'move');step(g,10);
  assert.ok(20-u.x>1.08,'sprint clears the usual movement cap');
  g.time=5.1;g.attack(u,v);assert.equal(u.saltwindSprintUntil,6);
  g.time=6;assert.equal(g.specialistSpeed(u),1);
  g.time=62.9;g.attack(u,v);assert.equal(u.saltwindSprintReadyAt,63);
  g.time=63;assert.equal(g.specialistSpeed(u),1);g.attack(u,v);
  assert.equal(u.saltwindSprintUntil,66);assert.equal(u.saltwindSprintReadyAt,123);
});

test('Maulers apply the infantry bonus exactly once per victim, including a mixed cleave',()=>{
  const g=field(),bear=troop(g,0,'bear_mauler',20),a=troop(g,1,'infantry',20.75);
  const b=troop(g,1,'infantry',21.35),bow=troop(g,1,'archer',20.75,30.5);
  bear.maulSwings=2;g.attack(bear,a);
  close(a.maxHp-a.hp,40.5);close(b.maxHp-b.hp,16.2);close(bow.maxHp-bow.hp,12);
  const hp=bow.hp;g.attack(bear,bow);close(hp-bow.hp,30);
});

test('Piercing damage is per body, knocks the first three back and keeps triple structural damage',()=>{
  const g=field(),engineer=troop(g,0,'beacon_engineer',20);
  const foes=['infantry','archer','infantry','archer'].map((t,i)=>troop(g,1,t,23+i));
  g.attack(engineer,foes[2]);g.updateProjectiles(2);
  [111,51.8,54.39,0].forEach((amt,i)=>close(foes[i].maxHp-foes[i].hp,amt));
  assert.ok(foes.slice(0,3).every(u=>u.knockVX>0&&u.knockT>0));
  assert.equal(foes[3].knockT,0);step(g,3);assert.ok(foes[0].x>23.25);
  const target=g.addBuilding(1,'barracks',24,40);
  const second=troop(g,0,'beacon_engineer',20,40);
  g.attack(second,target);g.updateProjectiles(2);
  close(target.maxHp-target.hp,222);assert.equal(target.knockT,undefined);
});

test('The infantry preference survives closest-target pruning for both formation breakers',()=>{
  for(const type of ['beacon_engineer','bear_mauler']){
    const g=field(),u=troop(g,0,type,20);
    const range=UNIT_DEFS[type].range;
    troop(g,1,'archer',20+range*.79);
    const enemy=troop(g,1,'infantry',20+range*.97);
    u.order={mode:'attack',x:26,y:30};
    assert.equal(g.findTarget(u),enemy);
  }
});

test('Host accepts a nonzero seat crossing and replicates visible boat work but no private route or opposing cooldown',()=>{
  const host=createAuthority({enemies:1,scale:'standard',landscape:'open',fogOfWar:false},{humanTeams:[0,1],privateHomePermutation:[0,1]});
  const g=host.game;
  for(const t of g.tiles)if(t.y>25&&t.y<65&&t.x>38&&t.x<60){
    t.terrain=t.x>=49&&t.x<=51?'water':'grass';t.feature=null;
  }
  g.navigation.invalidate();
  const r=troop(g,1,'river_ranger',48.5,45.5),a=troop(g,1,'saltwind_axethrower',42,44);
  a.saltwindSprintUntil=3;a.saltwindSprintReadyAt=60;
  const send=(team,seq)=>host.command(team,{type:'command',seq,v:PROTOCOL_VERSION,args:[[r.id],50.5,45.5,'move','line']});
  assert.equal(send(0,1).ok,false);assert.equal(send(1,1).ok,true);
  const start=host.snapshot(1,{initial:true,sequence:1}),guest=createRemoteGame(start);
  assert.equal(guest.byId.get(r.id).canoe.phase,'approach');
  assert.equal(guest.byId.get(a.id).saltwindSprintReadyAt,60);
  step(g,5);
  const next=host.snapshot(1,{sequence:2});
  applySnapshot(guest,applySnapshotDelta(start,createSnapshotDelta(start,next,1,2)));
  assert.equal(guest.byId.get(r.id).canoe.phase,'building');
  const enemy=createRemoteGame(host.snapshot(0,{initial:true,sequence:3}));
  assert.deepEqual(Object.keys(enemy.byId.get(r.id).canoe).sort(),['phase','progress']);
  assert.equal(enemy.byId.get(a.id).saltwindSprintUntil,3);
  assert.equal(enemy.byId.get(a.id).saltwindSprintReadyAt,undefined);
});
