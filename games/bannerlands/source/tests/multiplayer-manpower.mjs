import assert from 'node:assert/strict';
import test from 'node:test';
import {createAuthority} from '../../multiplayer/authority.js';
import {MultiplayerClient} from '../../multiplayer/client.js';
import {PROTOCOL_VERSION} from '../../multiplayer/protocol.js';
import {createRemoteGame,applySnapshot} from '../../multiplayer/snapshot.js';
import {createSnapshotDelta,applySnapshotDelta} from '../../multiplayer/transport-delta.js';
import {FARM_UPGRADES,updateFarms,RAID_SECONDS,RECOVERY_SECONDS} from '../../farms.js';

function match(fogOfWar=true){
  return createAuthority({enemies:1,scale:'standard',seed:29,landscape:'open',fogOfWar},
    {humanTeams:[0,1],privateHomePermutation:[0,1]});
}
function guest(authority,team){
  const snapshot=options=>authority.snapshot(team,{...options,projection:authority.projection()});
  let baseline=snapshot({initial:true,sequence:1});
  const game=createRemoteGame(baseline);
  function sync(){
    const next=snapshot({sequence:baseline.sequence+1});
    const delta=createSnapshotDelta(baseline,next,baseline.sequence,next.sequence);
    baseline=applySnapshotDelta(baseline,delta);
    applySnapshot(game,baseline);
    return delta;
  }
  return {game,sync};
}

test('guest wheels send host orders, with one payment and no speculative edits',async()=>{
  const host=match(),world=host.game,{game,sync}=guest(host,1);
  const keep=world.buildings.find(b=>b.team===1&&b.type==='keep');
  const range=world.buildings.find(b=>b.team===1&&b.type==='range');
  const farm=world.farms.find(f=>f.ownerTeam===1),gold=world.teams[1].gold;
  const orders=[],client=new MultiplayerClient({origin:'http://localhost',now:()=>0});
  Object.assign(client,{game,running:true,session:{team:1},lobby:{status:'in-progress',matchId:'match'}});
  client.request=async(route,{body})=>{
    assert.equal(route,'/api/command');
    const result=host.command(1,body);
    orders.push({body,result});
    return {result};
  };
  client.attachCommands(game);
  assert.ok(game.setRecruitment(keep.id,'priority').pending);
  assert.ok(game.setRecruitment(range.id,'stop').pending);
  assert.ok(game.setReserve(25).pending);
  assert.ok(game.upgradeFarm(farm.id,'fields').pending);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(orders.length,4);
  for(const {result} of orders)assert.ok(result.ok,result.message);
  assert.equal(host.command(1,orders.at(-1).body).duplicate,true);
  assert.equal(world.teams[1].gold,gold-FARM_UPGRADES.fields.cost);
  assert.equal(game.teams[1].gold,gold);
  assert.equal(game.byId.get(keep.id).recruitPolicy,'normal');
  const delta=sync();
  assert.equal(game.byId.get(keep.id).recruitPolicy,'priority');
  assert.equal(game.byId.get(range.id).recruitKeep,keep.id);
  assert.equal(game.byId.get(range.id).trainingStopped,true);
  assert.equal(game.byId.get(range.id).recruitPriority,'stop');
  assert.equal(game.teams[1].manpowerReserve,25);
  assert.equal(game.trainingDemand(),world.trainingDemand(1));
  for(const name of ['manpowerGross','manpowerDemand','manpowerEfficiency','farmCapacity','connectedFarms','marketIncome']){
    assert.ok(Number.isFinite(game.teams[1][name]),name);
    assert.equal(game.teams[1][name],world.teams[1][name]);
  }
  assert.deepEqual(game.farms[farm.id].upgrades,['fields']);
  assert.equal(game.farms[farm.id].castleId,keep.castleId);
  assert.ok(delta.entities.farms.update.length>0);
  assert.equal(sync().entities.farms,undefined,'quiet fields send no changes');
});

test('the host rejects foreign orders, spoofed prices and malformed recruitment settings',()=>{
  const host=match(false),g=host.game,team=g.teams[1];
  const keep=g.buildings.find(b=>b.team===0&&b.type==='keep'),range=g.buildings.find(b=>b.team===1&&b.type==='range');
  const theirs=g.farms.find(f=>f.ownerTeam===0),mine=g.farms.find(f=>f.ownerTeam===1);
  let seq=0;
  const send=(type,...args)=>host.command(1,{seq:++seq,v:PROTOCOL_VERSION,type,args});
  for(const amount of [-1,1.5,1001,'50',null])assert.equal(send('setReserve',amount).ok,false);
  assert.equal(send('setRecruitment',keep.id,'stop',0).ok,false);
  assert.equal(send('setRecruitment',range.id,'priority').ok,false);
  assert.equal(send('setRecruitment',range.id,'unknown').ok,false);
  assert.equal(send('upgradeFarm',theirs.id,'watch',0).ok,false);
  for(const key of ['unknown','constructor',null,{}])assert.equal(send('upgradeFarm',mine.id,key).ok,false);
  team.gold=0;
  assert.equal(send('upgradeFarm',mine.id,'market',{cost:0}).ok,false);
  assert.equal(team.gold,0);
  assert.equal(send('setRecruitment',range.id,'stop').ok,true);
  assert.equal(send('setReserve',50).ok,true);
  const opponent=host.snapshot(0,{projection:host.projection()});
  assert.equal(opponent.teams[1].manpowerReserve,undefined);
  assert.equal(opponent.buildings.find(b=>b.id===range.id).trainingStopped,undefined);
});

test('a village raid replicates one transfer without exposing the unseen castle or stale data',()=>{
  const host=match(),g=host.game,site=g.farms.find(f=>f.village&&f.ownerTeam===1&&!g.isVisibleTo(0,f));
  assert.ok(site);
  assert.ok(g.upgradeFarm(site.id,'market',1).ok);
  const {game,sync}=guest(host,0),owner=guest(host,1),field=game.farms[site.id];
  const hidden=()=>{
    assert.ok(field.unseen);
    for(const name of ['ownerTeam','ownerAlliance','upgrades','castleId','cut','excess','yieldRate','recoveryUntil'])assert.equal(field[name],undefined,name);
    assert.equal(game.teams[1].manpowerGross,undefined);
  };
  hidden();
  const scout=g.addUnit(0,'infantry',site.x,site.y);
  g.vision.update(true);host.step();sync();
  assert.equal(field.ownerTeam,1);
  assert.deepEqual(field.upgrades,['market']);
  assert.equal(field.castleId,undefined);
  assert.equal(field.yieldRate,undefined);
  const money=g.teams.map(s=>s.gold);
  updateFarms(g,RAID_SECONDS);
  const loot=g.teams[0].gold-money[0];
  assert.ok(loot>0);
  assert.equal(g.teams[1].gold,money[1]-loot);
  const recovery=g.time+RECOVERY_SECONDS;
  updateFarms(g,RAID_SECONDS);
  assert.equal(g.teams[0].gold,money[0]+loot);
  host.step();sync();owner.sync();
  assert.equal(field.recoveryUntil,recovery);
  assert.equal(game.teams[0].gold,g.teams[0].gold);
  assert.equal(owner.game.teams[1].gold,g.teams[1].gold);
  for(const f of owner.game.farms.filter(f=>f.village===site.village)){
    assert.equal(f.ownerTeam,1);
    assert.equal(f.recoveryUntil,recovery);
    assert.equal(f.yieldRate,0);
  }
  scout.x=g.teams[0].home.x;scout.y=g.teams[0].home.y;
  g.vision.update(true);host.step();sync();
  hidden();
});

test('guest rejects malformed economic state before applying a snapshot',()=>{
  const host=match(),initial=host.snapshot(0,{initial:true}),view=createRemoteGame(initial);
  const bad=structuredClone(initial);
  bad.teams[0].manpowerEfficiency=1.25;
  assert.throws(()=>applySnapshot(view,bad),/efficiency/);
  bad.teams=initial.teams;
  bad.farms[0].upgrades=['fields','constructor'];
  assert.throws(()=>applySnapshot(view,bad),/improvements/);
  bad.farms=initial.farms;
  bad.buildings[0].recruitPolicy='bogus';
  assert.throws(()=>applySnapshot(view,bad),/policy/);
  assert.equal(view.buildings[0].recruitPolicy,initial.buildings[0].recruitPolicy);
});
