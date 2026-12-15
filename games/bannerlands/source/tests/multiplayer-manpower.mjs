import assert from 'node:assert/strict';
import test from 'node:test';
import {createAuthority} from '../../multiplayer/authority.js';
import {MultiplayerClient} from '../../multiplayer/client.js';
import {PROTOCOL_VERSION} from '../../multiplayer/protocol.js';
import {createRemoteGame,applySnapshot} from '../../multiplayer/snapshot.js';
import {createSnapshotDelta,applySnapshotDelta} from '../../multiplayer/transport-delta.js';
import {FARM_UPGRADES,updateFarms,RECOVERY_SECONDS} from '../../farms.js';
import {settlementTier,settlementQuote,LEVY_COOLDOWN,PROSPERITY_SECONDS} from '../../settlement.js';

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

function connect(host,team){
  const {game,sync}=guest(host,team);
  const orders=[],client=new MultiplayerClient({origin:'http://localhost',now:()=>0});
  Object.assign(client,{game,running:true,session:{team},lobby:{status:'in-progress',matchId:'match'}});
  client.request=async(route,{body})=>{
    assert.equal(route,'/api/command');
    const result=host.command(team,body);
    orders.push({body,result});
    return {result};
  };
  client.attachCommands(game);
  return {game,sync,orders};
}

test('guest wheels send host orders, with one payment and no speculative edits',async()=>{
  const host=match(),world=host.game,{game,sync,orders}=connect(host,1);
  const keep=world.buildings.find(b=>b.team===1&&b.type==='keep');
  const range=world.buildings.find(b=>b.team===1&&b.type==='range');
  const farm=world.farms.find(f=>!f.village&&f.ownerTeam===1),gold=world.teams[1].gold;
  assert.ok(game.setRecruitment(keep.id,'priority').pending);
  assert.ok(game.setRecruitment(range.id,'stop').pending);
  assert.ok(game.setReserve(25).pending);
  assert.ok(game.upgradeFarm(farm.id,'fields').pending);
  assert.ok(game.upgradeFarm(farm.id,'level').pending);
  assert.ok(game.upgradeFarm(farm.id,'level',1).pending);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(orders.length,6);
  for(const {result} of orders.slice(0,-1))assert.ok(result.ok,result.message);
  assert.match(orders.at(-1).result.message,/level changed/);
  assert.equal(host.command(1,orders.at(-2).body).duplicate,true);
  assert.equal(world.teams[1].gold,gold-FARM_UPGRADES.fields.cost-settlementTier(farm,2).cost);
  assert.equal(farm.level,2);
  assert.equal(game.farms[farm.id].level,1);
  assert.equal(game.teams[1].gold,gold);
  assert.equal(game.byId.get(keep.id).recruitPolicy,'normal');
  const delta=sync();
  assert.equal(game.byId.get(keep.id).recruitPolicy,'priority');
  assert.equal(game.byId.get(range.id).recruitKeep,keep.id);
  assert.equal(game.byId.get(range.id).trainingStopped,true);
  assert.equal(game.byId.get(range.id).recruitPriority,'stop');
  assert.equal(game.teams[1].manpowerReserve,25);
  assert.equal(game.trainingDemand(),world.trainingDemand(1));
  for(const name of ['manpowerGross','manpowerDemand','manpowerEfficiency','farmCapacity','connectedFarms','marketIncome','farmSupply','farmStorage','levyReadyAt']){
    assert.ok(Number.isFinite(game.teams[1][name]),name);
    assert.equal(game.teams[1][name],world.teams[1][name]);
  }
  assert.deepEqual(game.farms[farm.id].upgrades,['fields']);
  assert.equal(game.farms[farm.id].level,2);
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
  for(const action of ['level','levies','rebuild']){
    assert.equal(send('upgradeFarm',theirs.id,action).ok,false);
    assert.equal(send('upgradeFarm',mine.id,action,1,{level:1,cost:0}).ok,false);
  }
  for(const key of ['unknown','constructor',null,{}])assert.equal(send('upgradeFarm',mine.id,key).ok,false);
  team.gold=0;
  assert.equal(send('upgradeFarm',mine.id,'market',{cost:0}).ok,false);
  assert.equal(send('upgradeFarm',mine.id,'level').ok,false);
  assert.equal(team.gold,0);
  assert.equal(send('setRecruitment',range.id,'stop').ok,true);
  assert.equal(send('setReserve',50).ok,true);
  const opponent=host.snapshot(0,{projection:host.projection()});
  assert.equal(opponent.teams[1].manpowerReserve,undefined);
  assert.equal(opponent.buildings.find(b=>b.id===range.id).trainingStopped,undefined);
});

test('members of a village share levels, supply and a single kingdom levy cooldown across guest deltas',()=>{
  const host=match(false),g=host.game,s=g.teams[1];
  for(const t of g.tiles)if(g.isWalkable(t.x+.5,t.y+.5))t.owner=1;
  s.gold=10000;
  g.recount();
  const settlement=g.farms.find(f=>f.ownerTeam===1&&f.village&&!f.cut&&!f.excess);
  const district=g.farms.filter(f=>f.village===settlement.village);
  assert.equal(district.length,3);
  const {game,sync}=guest(host,1),view=guest(host,0);
  const first=game.farms[settlement.id],base=settlementTier(first);
  const originalSupply=s.farmSupply,originalStorage=s.farmStorage;
  let seq=0;
  const send=(field,action)=>host.command(1,{seq:++seq,v:PROTOCOL_VERSION,type:'upgradeFarm',args:[field.id,action,1,field.level]});
  assert.equal(send(first,'levies').ok,false);
  for(let level=2;level<=5;level++){
    const field=game.farms[district[level%3].id],before=s.gold;
    const quote=settlementQuote(game,field,1,'level');
    assert.ok(quote.available);
    assert.ok(send(field,'level').ok);
    const delta=sync();
    assert.equal(delta.entities.farms.update.filter(patch=>patch.values.level===level).length,3);
    assert.equal(s.gold,before-quote.cost);
    assert.ok(district.every(f=>game.farms[f.id].level===level));
    assert.equal(game.teams[1].farmSupply,originalSupply+settlementTier(first).supply-base.supply);
    assert.equal(game.teams[1].farmStorage,originalStorage+settlementTier(first).storage-base.storage);
    assert.equal(game.teams[1].cap,s.cap);
    assert.equal(game.teams[1].manpowerCap,s.manpowerCap);
  }
  assert.equal(first.yieldRate,20);
  assert.equal(send(first,'level').ok,false);
  const before=s.gold,stored=s.manpower,tier=settlementTier(first);
  assert.ok(send(first,'levies').ok);
  assert.equal(send(district[1],'levies').ok,false);
  sync();
  assert.equal(game.teams[1].manpower,stored+tier.levy);
  assert.equal(game.teams[1].gold,before-tier.levyCost);
  assert.equal(game.teams[1].levyReadyAt,g.time+LEVY_COOLDOWN);
  assert.ok(!settlementQuote(game,first,1,'levies').available);
  g.time+=PROSPERITY_SECONDS;
  g.recount();sync();view.sync();
  assert.equal(first.prosperous,true);
  assert.equal(first.prosperitySince,0);
  assert.ok(settlementQuote(game,first,1,'levies').available);
  const rival=view.game.farms[first.id];
  assert.equal(rival.level,5);assert.equal(rival.prosperous,true);
  assert.equal(rival.prosperitySince,undefined);
  for(const key of ['levyReadyAt','farmSupply','farmStorage'])assert.equal(view.game.teams[1][key],undefined);
  assert.equal(sync().entities.farms,undefined,'stable settlements stay out of the delta');
});

test('ally sees village income and storage, while spending rights follow the governing castle',()=>{
  const host=createAuthority({mode:'team-conquest',enemies:3,scale:'standard',seed:29,landscape:'open',fogOfWar:true},
    {humanTeams:[0,1,2],privateHomePermutation:[0,1,2,3]});
  const g=host.game,owner=g.teams[1],ally=g.teams[0];
  const field=g.farms.find(f=>f.ownerTeam===owner.id&&f.village&&!g.isVisibleTo(2,f));
  const castle=g.castles.find(c=>c.id===field.castleId);
  assert.ok(g.captureCastle(g.castles.find(c=>c.ruined),owner.id));
  for(const t of g.tiles)if(g.isWalkable(t.x+.5,t.y+.5))t.owner=owner.id;
  g.recount();
  const allied=guest(host,0),intruder=guest(host,2);
  const member=allied.game.farms[field.id],enemy=intruder.game.farms[field.id];
  const supply=ally.cap,storage=ally.farmStorage;
  const buy=(team,seq)=>host.command(team,{seq,v:PROTOCOL_VERSION,type:'upgradeFarm',args:[field.id,'level',team]});
  assert.ok(!buy(ally.id,1).ok);
  assert.ok(buy(owner.id,1).ok);
  allied.sync();intruder.sync();
  assert.equal(member.level,2);assert.equal(member.prosperitySince,0);
  assert.equal(allied.game.teams[owner.id].farmSupply,owner.farmSupply);
  assert.equal(allied.game.teams[ally.id].farmStorage,storage+15);
  assert.equal(allied.game.teams[ally.id].cap,supply);
  assert.equal(enemy.level,undefined);assert.equal(enemy.prosperitySince,undefined);
  g.damage(g.byId.get(castle.buildingId),1e6,{team:2});
  assert.ok(g.captureCastle(castle,2));
  host.step(); // Publish the new keep in the next authority revision.
  allied.sync();intruder.sync();
  assert.equal(enemy.level,2);assert.equal(enemy.ownerTeam,2);
  assert.equal(member.prosperitySince,undefined);
  assert.ok(!buy(owner.id,2).ok);
  assert.ok(buy(2,1).ok);
  intruder.sync();assert.equal(enemy.level,3);
});

test('a village raid replicates one transfer without exposing the unseen castle or stale data',()=>{
  const host=match(),g=host.game,site=g.farms.find(f=>f.village&&f.ownerTeam===1&&!g.isVisibleTo(0,f));
  assert.ok(site);
  assert.ok(g.upgradeFarm(site.id,'market',1).ok);
  assert.ok(g.upgradeFarm(site.id,'level',1).ok);
  const raidSeconds=settlementTier(site).raid;
  const {game,sync}=guest(host,0),owner=guest(host,1),field=game.farms[site.id];
  const hidden=()=>{
    assert.ok(field.unseen);
    for(const name of ['ownerTeam','ownerAlliance','upgrades','castleId','cut','excess','yieldRate','recoveryUntil','recoveryBoosted','level','prosperous','prosperitySince'])assert.equal(field[name],undefined,name);
    assert.equal(game.teams[1].manpowerGross,undefined);
  };
  hidden();
  const scout=g.addUnit(0,'infantry',site.x,site.y);
  g.vision.update(true);host.step();sync();
  assert.equal(field.ownerTeam,1);
  assert.equal(field.level,2);
  assert.equal(field.prosperitySince,undefined);
  assert.deepEqual(field.upgrades,['market']);
  assert.equal(field.castleId,undefined);
  assert.equal(field.yieldRate,undefined);
  const money=g.teams.map(s=>s.gold);
  updateFarms(g,raidSeconds);
  const loot=g.teams[0].gold-money[0];
  assert.ok(loot>0);
  assert.equal(g.teams[1].gold,money[1]-loot);
  const recovery=g.time+RECOVERY_SECONDS;
  updateFarms(g,raidSeconds);
  assert.equal(g.teams[0].gold,money[0]+loot);
  host.step();sync();owner.sync();
  assert.equal(field.recoveryUntil,recovery);
  assert.equal(field.level,1);assert.deepEqual(field.upgrades,[]);
  assert.equal(game.teams[0].gold,g.teams[0].gold);
  assert.equal(owner.game.teams[1].gold,g.teams[1].gold);
  for(const f of owner.game.farms.filter(f=>f.village===site.village)){
    assert.equal(f.ownerTeam,1);
    assert.equal(f.level,1);
    assert.deepEqual(f.upgrades,[]);
    assert.equal(f.prosperous,false);
    assert.equal(f.recoveryUntil,recovery);
    assert.equal(f.yieldRate,0);
  }
  scout.x=g.teams[0].home.x;scout.y=g.teams[0].home.y;
  g.vision.update(true);host.step();sync();
  hidden();
});

test('one recovery boost halves the remaining time for the whole settlement and survives reconnect',async()=>{
  for(const village of [false,true]){
    const host=match(false),world=host.game,s=world.teams[1];
    s.gold=10000;
    const first=world.farms.find(f=>f.ownerTeam===1&&!!f.village===village);
    const fields=village?world.farms.filter(f=>f.village===first.village):[first];
    const raider=world.addUnit(0,'infantry',first.x,first.y);
    world.hash.rebuild(world.units);
    updateFarms(world,settlementTier(first).raid);
    assert.equal(first.recoveryUntil,world.time+180);
    raider.hp=0;
    const {game,sync,orders}=connect(host,1),observer=guest(host,0);
    const plot=game.farms[first.id],gold=s.gold;
    const initial=settlementQuote(game,plot,1,'rebuild');
    assert.ok(initial.available&&initial.cost>0);
    if(!village){
      world.time+=60;
      sync();
    }
    const quote=settlementQuote(game,plot,1,'rebuild');
    if(!village)assert.ok(quote.cost<initial.cost);
    const expected=world.time+(plot.recoveryUntil-world.time)/2;
    assert.ok(game.upgradeFarm(fields.at(-1).id,'rebuild').pending);
    assert.ok(game.upgradeFarm(first.id,'rebuild').pending);
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(orders.length,2);
    assert.ok(orders[0].result.ok,orders[0].result.message);
    assert.equal(host.command(1,orders[0].body).duplicate,true);
    assert.equal(orders[1].result.ok,false);
    assert.equal(game.teams[1].gold,gold);
    assert.equal(s.gold,gold-quote.cost);
    sync();observer.sync();
    for(const client of [game,observer.game,guest(host,1).game])for(const f of fields){
      const view=client.farms[f.id];
      assert.equal(view.recoveryBoosted,true);
      assert.equal(view.recoveryUntil,expected);
      assert.equal(view.yieldRate,0);
    }
    assert.ok(!settlementQuote(game,plot,1,'rebuild').available);
    assert.equal(sync().entities.farms,undefined);
    world.time=expected;
    updateFarms(world,.2);
    sync();
    assert.equal(plot.recoveryUntil,0);
    assert.equal(plot.recoveryBoosted,false);
    assert.ok(plot.yieldRate>0);
  }
});

test('guest rejects malformed economic state before applying a snapshot',()=>{
  const host=match(),initial=host.snapshot(0,{initial:true}),view=createRemoteGame(initial);
  const bad=structuredClone(initial);
  bad.teams[0].manpowerEfficiency=1.25;
  assert.throws(()=>applySnapshot(view,bad),/efficiency/);
  for(const [key,value] of [['farmSupply',-1],['farmStorage',1.5],['levyReadyAt',-5]]){
    bad.teams[0]={...initial.teams[0],[key]:value};
    assert.throws(()=>applySnapshot(view,bad),/capacity|cooldown/);
  }
  bad.teams=initial.teams;
  bad.farms[0].upgrades=['fields','constructor'];
  assert.throws(()=>applySnapshot(view,bad),/improvements/);
  for(const [key,value] of [['level',0],['level',6],['level',2.5],['prosperous',1],['prosperitySince',-3],['recoveryBoosted','yes']]){
    bad.farms[0]={...initial.farms[0],[key]:value};
    assert.throws(()=>applySnapshot(view,bad),/farm level|prosperity|recovery/);
  }
  bad.farms=initial.farms;
  bad.buildings[0].recruitPolicy='bogus';
  assert.throws(()=>applySnapshot(view,bad),/policy/);
  assert.equal(view.buildings[0].recruitPolicy,initial.buildings[0].recruitPolicy);
});
