import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,BUILD_DEFS} from '../../core.js';
import {LAND_MAPS} from '../../lands.js';
import {updateFarms,trainingFactor,farmVillages,villageOwner,sendForagers} from '../../farms.js';
import {settleAppearance} from '../../fortifications.js';
import {snapshotWorld,applySnapshot,createRemoteGame} from '../../multiplayer/snapshot.js';
import {createSnapshotDelta,applySnapshotDelta} from '../../multiplayer/transport-delta.js';

const make=(extra={})=>new Game({scale:'standard',enemies:1,landscape:'open',seed:29,...extra});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function capture(g,f,team=0){
 const soldier=g.addUnit(team,'infantry',f.x,f.y);
 g.hash.rebuild(g.units);
 for(let tick=0;tick<30;tick++)updateFarms(g,.2);
 assert.equal(f.ownerAlliance,g.teams[team].alliance);
 return soldier;
}

test('every landscape gives each starting house a clear, reachable farm and room to compete',()=>{
 for(const map of LAND_MAPS){
  const g=make({landscape:map.id,enemies:15});
  assert.equal(g.farms.length,40,map.id);
  assert.ok(farmVillages(g).length>=4);
  for(const s of g.teams){
   const f=[...g.farms].sort((a,b)=>distance(a,s.home)-distance(b,s.home))[0];
   assert.ok(distance(f,s.home)<19,map.id+' opening distance '+distance(f,s.home));
   assert.ok(g.navigation.route(s.home,f,'infantry').reachable,map.id+' blocked farm');
  }
  for(const f of g.farms){
   assert.ok(g.isWalkable(f.x,f.y));assert.ok(!g.buildingGround('barracks',f.x,f.y));
   assert.ok(g.objectives.every(o=>distance(o,f)>=8));
   assert.ok(g.castles.every(o=>distance(o,f)>=10));
  }
 }
});
test('farm locations are stable across private seat permutations and map scales',()=>{
 for(const scale of ['standard','epic','continent']){
  const a=make({scale,multiplayer:true});
  const b=new Game(a.config,{homePermutation:[1,0]});
  assert.deepEqual(a.farms,b.farms);
  assert.equal(a.farms.length,{standard:40,epic:72,continent:126}[scale]);
 }
});
test('farms need six seconds on the ground, pay allies and stop during a fight',()=>{
 const g=make({mode:'team-conquest',house:2,enemies:3}),s=g.teams[0],site=g.farms[0],keep=g.buildings[0];
 const flier=g.addUnit(0,'dragon',site.x,site.y);g.hash.rebuild(g.units);updateFarms(g,7);
 assert.equal(site.ownerAlliance,null);flier.hp=0;
 assert.equal(s.manpowerRate,.22);assert.equal(trainingFactor(s),.70);
 const a=g.addUnit(0,'infantry',site.x,site.y);
 g.hash.rebuild(g.units);updateFarms(g,5.99);assert.equal(site.ownerAlliance,null);
 updateFarms(g,.01);assert.equal(site.ownerAlliance,s.alliance);assert.equal(s.manpowerRate,.40);
 assert.equal(g.teams[1].manpowerRate,.40);assert.ok(g.trainingRate(keep)>.75);
 const b=g.addUnit(2,'infantry',site.x,site.y);g.hash.rebuild(g.units);
 updateFarms(g,10);assert.ok(site.contested);assert.equal(s.manpowerRate,.22);assert.equal(site.capture,0);
 a.hp=0;updateFarms(g,6);assert.equal(site.ownerAlliance,g.teams[2].alliance);assert.equal(g.teams[2].manpowerRate,.40);
 b.hp=0;updateFarms(g,15);assert.equal(g.teams[2].manpowerRate,.40);
 g.teams[2].alive=g.teams[3].alive=false;updateFarms(g,.2);assert.equal(site.ownerAlliance,null);
});
test('castle income, city investment, farm loss and reserve limits',()=>{
 const g=make(),s=g.teams[0],keep=g.buildings[0];s.gold=5000;
 assert.equal(s.cap,280);assert.equal(s.manpowerCap,360);
 assert.ok(g.fortify({action:'developCity',keepId:keep.id}).ok);assert.equal(s.manpowerRate,.27);
 assert.equal(s.cap,295);assert.equal(s.manpowerCap,395);
 g.captureCastle(g.castles.find(c=>c.ruined),0);assert.equal(s.manpowerRate,.49);
 assert.equal(s.cap,355);assert.equal(s.manpowerCap,495);
 const site=g.farms[0],u=capture(g,site);assert.equal(s.manpowerRate,.67);
 s.manpower=494.999;g.update(.05);assert.equal(s.manpower,495);
 u.hp=0;capture(g,site,1);assert.equal(s.manpowerRate,.49);assert.equal(s.manpower,495);
 s.manpower=0;g.paused=true;g.update(.05);assert.equal(s.manpower,0);
});
test('each paid castle level adds storage once and losing an upgraded keep clamps banked recruits',()=>{
 const g=make(),s=g.teams[0],home=g.buildings[0];
 s.gold=20000;
 assert.ok(g.upgradeTownHall().ok);assert.equal(s.manpowerCap,380);
 assert.ok(g.fortify({action:'developDefenses',keepId:home.id}).ok);assert.equal(s.manpowerCap,400);
 assert.ok(g.captureCastle(g.castles.find(c=>c.ruined),0));
 const second=g.buildings.find(b=>b.team===0&&b.type==='keep'&&b!==home);
 assert.equal(s.manpowerCap,500);
 assert.ok(g.fortify({action:'developCity',keepId:second.id}).ok);
 assert.ok(g.fortify({action:'developDefenses',keepId:second.id}).ok);
 g.recount();g.recount();assert.equal(s.castleUpgrades,4);
 assert.equal(s.manpowerCap,555);assert.equal(s.manpower,30);
 s.manpower=s.manpowerCap;home.hp=0;g.ruinCastle(home);
 assert.equal(s.cap,295);assert.equal(s.castleUpgrades,2);
 assert.equal(s.manpowerCap,415);assert.equal(s.manpower,415);
 assert.equal(g.teams[1].manpowerCap,360);
});
test('a village shares storage with allies and keeps it during a raid until a field changes hands',()=>{
 const g=make({mode:'team-conquest',enemies:3}),v=farmVillages(g)[0],s=g.teams[0],ally=g.teams[1];
 const guards=v.farms.map((f,i)=>capture(g,f,i%2));
 for(const team of [s,ally]){
  assert.equal(team.manpowerCap,420);team.manpower=417;
 }
 assert.equal(g.teams[2].manpowerCap,360);
 const first=v.farms[0];
 g.addUnit(2,'infantry',first.x,first.y);g.hash.rebuild(g.units);updateFarms(g,8);
 assert.equal(s.villageCount,0);assert.equal(s.heldVillages,1);
 assert.equal(s.manpowerCap,420);assert.equal(s.manpower,417);
 guards[0].hp=0;updateFarms(g,5.99);assert.equal(s.manpowerCap,420);
 updateFarms(g,.01);
 for(const team of [s,ally]){
  assert.equal(team.heldVillages,0);assert.equal(team.manpowerCap,360);
  assert.equal(team.manpower,360);assert.ok(team.manpowerCap>team.cap);
 }
});
test('paid and passive recruitment charge once, wait at zero and resume fairly',()=>{
 const g=make(),s=g.teams[0],a=g.buildings[1],b=g.buildings[0],before=s.gold;
 s.manpower=0;assert.equal(g.recruit('infantry').ok,false);assert.equal(s.gold,before);
 a.spawnTimer=BUILD_DEFS[a.type].interval;g.updateBuildings(.05);
 assert.equal(g.productionStatus(a).blocked,'manpower');
 b.spawnTimer=18;g.time++;s.manpower=3;g.updateBuildings(.05);assert.equal(s.manpower,3);
 g.time++;s.manpower=4;g.updateBuildings(.05);assert.equal(a.spawnTimer,0);assert.equal(s.manpower,0);
 s.manpower=1;s.cap=s.count+1;g.updateBuildings(.05);assert.equal(b.spawnTimer,0);assert.equal(s.manpower,0);
 s.cap=280;s.manpower=20;const d=g.recruitDetails('archer');assert.ok(g.recruit('archer').ok);
 assert.equal(s.manpower,20-d.batch);assert.equal(s.gold,before-d.cost);
});
test('farms materially change sustained production, without changing starting armies',()=>{
 const a=make(),b=make();assert.equal(a.teams[0].count,b.teams[0].count);
 for(const site of farmVillages(b)[0].farms)capture(b,site).hp=0;
 b.recount();
 for(const g of [a,b]){
   const s=g.teams[0];s.manpower=0;
   for(let i=0;i<180;i++){g.time++;s.manpower+=s.manpowerRate;g.updateBuildings(1);}
 }
 assert.ok(b.teams[0].count-a.teams[0].count>=30);
});
test('a siege holds the same appearance across several upgrades, then grows once after peace',()=>{
 const g=make(),k=g.buildings[0];g.teams[0].gold=5000;
 const old=k.appearance;
 for(let i=0;i<3;i++)assert.ok(g.fortify({action:'developCity',keepId:k.id}).ok);
 assert.equal(k.cityLevel,4);k.threatened=true;
 for(g.time=0;g.time<=100;g.time++){settleAppearance(g,k);assert.equal(k.appearance,old);}
 k.threatened=false;g.time=117;settleAppearance(g,k);assert.equal(k.appearance,old);
 g.time=119;settleAppearance(g,k);assert.deepEqual(k.appearance,{stage:4,city:4,defense:1,at:119});
 const model=k.appearance;k.stage=4;k.cityLevel=5;g.time=132;settleAppearance(g,k);assert.equal(k.appearance,model);
});
test('farm control, manpower and stable architecture survive network deltas without leaking hidden opponents',()=>{
 const g=make({fogOfWar:true}),f=g.farms.find(f=>!g.isVisibleTo(0,f));
 assert.ok(!g.isVisibleTo(0,f));capture(g,f,1);
 const a=snapshotWorld(g,0,{sequence:1,initial:true}),remote=createRemoteGame(a);
 assert.equal(remote.teams[1].manpower,undefined);assert.equal(remote.farms[f.id].ownerAlliance,undefined);
 assert.equal(remote.teams[1].manpowerCap,undefined);assert.equal(remote.teams[1].castleUpgrades,undefined);
 assert.equal(remote.teams[0].manpowerCap,360);
 assert.ok(remote.farms[f.id].unseen);
 assert.equal(farmVillages(remote).length,farmVillages(g).length);
 const site=g.farms[0];capture(g,site);g.teams[0].manpower=11;
 g.teams[0].gold=1000;assert.ok(g.upgradeTownHall().ok);
 const b=snapshotWorld(g,0,{sequence:2}),delta=createSnapshotDelta(a,b,1,2);
 applySnapshot(remote,applySnapshotDelta(a,delta));
 assert.equal(remote.teams[0].manpower,11);assert.equal(remote.teams[0].manpowerRate,.40);
 assert.equal(remote.teams[0].manpowerCap,380);assert.equal(remote.teams[0].castleUpgrades,1);
 assert.equal(remote.farms[0].ownerAlliance,0);assert.equal(remote.farms[f.id].ownerAlliance,undefined);
 assert.deepEqual(remote.buildings[0].appearance,g.buildings[0].appearance);
});
test('a full village pays a bonus until any field is contested, including on guests',()=>{
 const g=make(),v=farmVillages(g)[0],s=g.teams[0];
 assert.ok(!g.buildingGround('tower',v.x,v.y));
 for(const f of v.farms)capture(g,f);
 assert.equal(s.manpowerRate,1);assert.equal(s.villageCount,1);
 assert.equal(villageOwner(g,v),0);
 const before=snapshotWorld(g,0,{sequence:1,initial:true}),remote=createRemoteGame(before),cluster=farmVillages(remote)[0];
 assert.equal(villageOwner(remote,cluster,0),0);
 const f=v.farms[1];g.addUnit(1,'infantry',f.x,f.y);g.hash.rebuild(g.units);updateFarms(g,.2);
 assert.equal(villageOwner(g,v),null);assert.equal(s.villageCount,0);assert.equal(s.manpowerRate,.58);
 const next=snapshotWorld(g,0,{sequence:2});
 applySnapshot(remote,applySnapshotDelta(before,createSnapshotDelta(before,next,1,2)));
 assert.equal(villageOwner(remote,cluster,0),null);assert.equal(remote.teams[0].villageCount,0);
 assert.equal(remote.teams[0].manpowerCap,420);assert.equal(remote.teams[0].heldVillages,1);
});
test('Warlord routes a successful party through a village without recalling the main army',()=>{
 const g=make({difficulty:'warlord'}),s=g.teams[1],v=farmVillages(g)[0],army=g.group(1);
 const ids=army.filter(u=>u.type==='infantry').slice(0,5).map(u=>u.id),site=v.farms[0];
 for(const id of ids)Object.assign(g.byId.get(id),{x:site.x,y:site.y,order:{mode:'idle',aiTask:'forage'}});
 site.ownerAlliance=s.alliance;g.recount();
 const plan={foraging:{id:site.id,ids,stops:0,until:g.time+30}},committed=new Set();
 sendForagers(g,s,plan,army,committed,[],false);
 assert.notEqual(plan.foraging.id,site.id);assert.equal(g.farms[plan.foraging.id].village,v.id);
 assert.deepEqual([...committed],ids);
});
