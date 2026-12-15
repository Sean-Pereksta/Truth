import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,BUILD_DEFS} from '../../core.js';
import {LAND_MAPS} from '../../lands.js';
import {updateFarms,trainingFactor,farmVillages,villageOwner,stockEfficiency,RAID_GOLD,FARM_UPGRADES} from '../../farms.js';
import {settleAppearance} from '../../fortifications.js';
import {snapshotWorld,applySnapshot,createRemoteGame} from '../../multiplayer/snapshot.js';
import {createSnapshotDelta,applySnapshotDelta} from '../../multiplayer/transport-delta.js';

const make=(extra={})=>new Game({scale:'standard',enemies:1,landscape:'open',seed:29,...extra});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
const occupy=(g,f,team=1,type='infantry')=>{
 const u=g.addUnit(team,type,f.x,f.y);
 g.hash.rebuild(g.units);
 return u;
};
function advance(g,dt){g.time+=dt;updateFarms(g,dt);}
function realm(extra={}){
 const g=make(extra),s=g.teams[0],k=g.buildings[0];
 const v=farmVillages(g).find(v=>v.farms[0].ownerTeam===0);
 const f=g.farms.find(f=>!f.village&&f.ownerTeam===0);
 return {g,s,k,v,f};
}
function link(g,team=0){
 for(const t of g.tiles)if(g.isWalkable(t.x+.5,t.y+.5))t.owner=team;
 g.recount();
}

test('every landscape gives each starting house a clear farm and makes ruined castles worth restoring',()=>{
 for(const map of LAND_MAPS){
  const g=make({landscape:map.id,enemies:15});
  assert.equal(g.farms.length,40,map.id);
  assert.ok(farmVillages(g).length>=4);
  for(const s of g.teams){
   const f=g.farms.find(f=>f.ownerTeam===s.id);
   assert.ok(distance(f,s.home)<19,map.id+' opening distance '+distance(f,s.home));
   assert.ok(g.navigation.route(s.home,f,'infantry').reachable,map.id+' blocked farm');
  }
  for(const c of g.castles)assert.ok(g.farms.some(f=>f.castleId===c.id));
  for(const f of g.farms){
   assert.ok(g.isWalkable(f.x,f.y));assert.ok(!g.buildingGround('barracks',f.x,f.y));
   assert.ok(g.objectives.every(o=>distance(o,f)>=8));
   assert.ok(g.castles.every(o=>distance(o,f)>=10));
  }
 }
});
test('farm landmarks survive private seat permutations, with balanced opening rates on all scales',()=>{
 for(const scale of ['standard','epic','continent']){
  const a=make({scale,multiplayer:true});
  const b=new Game(a.config,{homePermutation:[1,0]});
  const landmarks=g=>g.farms.map(({id,name,x,y,village,cx,cy})=>[id,name,x,y,village,cx,cy]);
  assert.deepEqual(landmarks(a),landmarks(b));
  assert.equal(a.farms.length,{standard:40,epic:72,continent:126}[scale]);
  for(const enemies of [1,3,7,15]){
   const g=enemies===1?a:make({scale,enemies});
   const rates=g.teams.map(s=>s.manpowerGross);
   assert.ok(Math.max(...rates)-Math.min(...rates)<=.5,scale+' opening '+rates);
   assert.ok(Math.max(...rates)<12);
  }
 }
});

test('castle ownership alone transfers farms, preserving improvements and existing raid recovery',()=>{
 const {g,v,s}=realm(),site=g.castles.find(c=>c.id===v.farms[0].castleId);
 const newKeep=g.castles.find(c=>c.ruined);
 const neutral=g.farms.find(f=>f.castleId===newKeep.id);
 occupy(g,neutral,0);advance(g,120);assert.equal(neutral.ownerTeam,null);
 assert.ok(g.captureCastle(newKeep,0));assert.equal(neutral.ownerTeam,0);
 assert.ok(g.upgradeFarm(v.farms[1].id,'market',0).ok);
 occupy(g,v);advance(g,12);
 assert.equal(villageOwner(g,v,0,false),0);
 const cap=s.manpowerCap;s.manpower=cap;
 g.damage(g.byId.get(site.buildingId),1e6,{team:1});
 assert.equal(villageOwner(g,v),null);assert.ok(s.manpowerCap<cap);assert.equal(s.manpower,s.manpowerCap);
 assert.ok(g.captureCastle(site,1));
 for(const f of v.farms){
   assert.equal(f.ownerTeam,1);assert.equal(f.ownerAlliance,1);assert.deepEqual(f.upgrades,['market']);
   assert.equal(f.yieldRate,0);assert.equal(f.recoveryUntil,g.time+60);
 }
 advance(g,60);assert.equal(villageOwner(g,v),1);assert.ok(v.farms[0].yieldRate>0);
});
test('one village pays at most 50 gold from the victim, once per recovery, including simultaneous raids',()=>{
 assert.equal(RAID_GOLD,50);
 const {g,v,s}=realm({enemies:2}),foe=g.teams[1],cap=s.manpowerCap;
 const before=foe.gold,defender=s.gold;
 const flyer=occupy(g,v,2,'dragon');advance(g,15);flyer.hp=0;
 assert.equal(s.gold,defender);assert.ok(!v.farms[0].contested);
 const guard=occupy(g,v.farms[2],0);
 for(const f of v.farms)occupy(g,f);
 advance(g,18);assert.equal(s.gold,defender);
 assert.ok(v.farms.every(f=>f.contested&&f.capture===0&&f.yieldRate===0));
 guard.hp=0;advance(g,11.99);assert.equal(s.gold,defender);
 advance(g,.01);assert.equal(foe.gold,before+50);assert.equal(s.gold,defender-50);
 assert.ok(v.farms.every(f=>f.recoveryUntil===g.time+60&&!f.contested&&f.ownerTeam===0));
 assert.equal(s.manpowerCap,cap);assert.equal(villageOwner(g,v),null);
 advance(g,59.99);assert.equal(foe.gold,before+50);assert.equal(v.farms[1].yieldRate,0);
 advance(g,.01);assert.ok(v.farms[1].yieldRate>0);assert.equal(v.farms[1].capture,0);
 s.gold=17.75;advance(g,11);assert.equal(s.gold,17.75);advance(g,1);
 assert.equal(s.gold,.75);assert.equal(foe.gold,before+67);
 advance(g,60);advance(g,12);assert.equal(foe.gold,before+67);assert.equal(s.gold,.75);
});
test('single farms deny production without stealing gold and interrupted raids must start over',()=>{
 const {g,s,f}=realm(),money=s.gold;
 const attacker=occupy(g,f,1,'cavalry');
 advance(g,11);assert.ok(f.contested&&f.capture>.9);
 attacker.x+=9;g.hash.rebuild(g.units);advance(g,1);assert.equal(f.capture,0);assert.ok(f.yieldRate>0);
 attacker.x-=9;g.hash.rebuild(g.units);advance(g,2);assert.equal(f.recoveryUntil,0);
 advance(g,10);assert.equal(s.gold,money);assert.equal(f.yieldRate,0);assert.equal(f.ownerTeam,0);
 advance(g,60);assert.ok(f.yieldRate>0);
});

test('isolated supplies earn a quarter and a broken connection has twenty seconds of grace',()=>{
 const {g,f,s,k}=realm();
 assert.equal(s.manpower,20);assert.equal(trainingFactor(s),.7);assert.ok(f.cut);
 const base=s.manpowerGross;
 link(g);assert.equal(f.cut,false);assert.equal(f.cutAt,null);assert.ok(s.manpowerGross>base);
 const linked=s.manpowerGross,revision=g.supplyRevision;
 g.recount();assert.equal(g.supplyRevision,revision);
 const t=g.tileAt(k.x,k.y);t.owner=1;
 g.time=12;g.recount();assert.equal(f.cutAt,12);assert.equal(f.cut,false);assert.equal(s.manpowerGross,linked);
 g.time=31.99;g.recount();assert.equal(f.cut,false);
 g.time=32;g.recount();assert.equal(f.cut,true);assert.equal(s.manpowerGross,base);
 t.owner=0;g.recount();assert.equal(f.cut,false);assert.equal(f.cutAt,null);assert.equal(s.manpowerGross,linked);
});
test('allies share fields, territory links and village storage but only the governing house can upgrade',()=>{
 const {g,v,s}=realm({mode:'team-conquest',enemies:3}),ally=g.teams[1];
 link(g,1);
 assert.equal(s.farmCount,ally.farmCount);assert.ok(s.connectedFarms>=3);
 assert.equal(s.heldVillages,ally.heldVillages);assert.equal(s.manpowerCap,360+60*s.heldVillages);
 assert.equal(g.upgradeFarm(v.farms[0].id,'fields',1).ok,false);
 const gross=s.manpowerGross;
 assert.ok(g.upgradeFarm(v.farms[2].id,'fields',0).ok);
 assert.equal(s.manpowerGross,gross+4);assert.equal(s.manpowerGross,ally.manpowerGross);
 occupy(g,v,1);advance(g,15);assert.equal(v.farms[0].contested,false);
});
test('each city level serves three additional farms, raises generation and storage, and reduces overflow',()=>{
 const {g,s,k}=realm({scale:'continent'});
 link(g);s.gold=30000;
 assert.equal(s.farmCapacity,6);assert.equal(s.cap,280);const start=s.manpowerCap;
 assert.ok(g.farms.some(f=>f.excess&&f.ownerTeam===0));
 for(let i=1;i<=4;i++){
   const before=s.manpowerGross;
   assert.ok(g.fortify({action:'developCity',keepId:k.id}).ok);
   assert.equal(s.farmCapacity,6+3*i);assert.ok(s.manpowerGross>=before+1);
   assert.equal(s.manpowerCap,start+35*i);
 }
 assert.ok(!g.farms.some(f=>f.excess&&f.ownerTeam===0));
 assert.ok(g.upgradeTownHall().ok);assert.ok(g.fortify({action:'developDefenses',keepId:k.id}).ok);
 assert.equal(s.manpowerCap,start+180);
 assert.equal(s.manpowerGross,8+g.farms.filter(f=>f.ownerTeam===0).length*2+s.heldVillages*4);
});
test('stockpiles slow at 40, 80 and 150 and city and castle relief stops at ten points',()=>{
 const {g,s}=realm();
 for(const [amount,factor] of [[0,1],[39.9,1],[40,.65],[80,.35],[150,.15]]){
  s.manpower=amount;g.recount();close(s.manpowerRate*60,s.manpowerGross*factor);
 }
 g.captureCastle(g.castles.find(c=>c.ruined),0);
 close(stockEfficiency(s),.17);
 s.gold=5000;g.fortify({action:'developCity',keepId:g.buildings[0].id});close(stockEfficiency(s),.175);
 close(stockEfficiency({manpower:200,keeps:20,citySupply:1500}),.25);
 s.manpower=s.manpowerCap-.0001;g.update(.05);assert.equal(s.manpower,s.manpowerCap);
 s.manpower=0;g.paused=true;g.update(.05);assert.equal(s.manpower,0);
});
test('improvements are shared, cost gold once, and suspend their effects while burnt',()=>{
 const {g,s,v,k}=realm();link(g);s.gold=4000;
 const before=s.income,rate=g.trainingRate(k);
 assert.ok(g.upgradeFarm(v.farms[0].id,'market').ok);close(s.income,before+1.5);
 assert.equal(g.upgradeFarm(v.farms[2].id,'market').ok,false);
 assert.ok(g.upgradeFarm(v.farms[1].id,'hall').ok);close(g.trainingRate(k),rate*1.2);
 assert.ok(!g.upgradeFarm(v.farms[0].id,'fields').ok);
 assert.equal(s.gold,4000-FARM_UPGRADES.market.cost-FARM_UPGRADES.hall.cost);
 occupy(g,v);advance(g,12);close(s.income,before);close(g.trainingRate(k),rate);
 assert.equal(g.upgradeFarm(v.farms[0].id,'watch').ok,false);
 advance(g,60);close(s.income,before+1.5);close(g.trainingRate(k),rate*1.2);
});
test('watchtowers reveal raiders and fire until burned, and palisades require eighteen seconds',()=>{
 const {g,v}=realm({fogOfWar:true});
 const f=v.farms[0];assert.ok(g.upgradeFarm(f.id,'watch').ok);assert.ok(g.upgradeFarm(f.id,'palisade').ok);
 const target=occupy(g,v);g.vision.update(true);
 assert.ok(g.isVisibleTo(0,target));advance(g,12);
 assert.ok(g.projectiles.some(p=>p.target===target.id&&p.sourceType==='village_watch'));
 assert.ok(f.contested&&f.recoveryUntil===0);
 advance(g,6);assert.equal(f.recoveryUntil,g.time+60);
 g.vision.update(true);assert.ok(!g.isVisibleTo(0,target));
 const shots=g.projectiles.length;advance(g,10);assert.equal(g.projectiles.length,shots);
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
test('quiet farm and manpower updates survive deltas while hidden enemy finances stay private',()=>{
 const {g,s,k,f}=realm({fogOfWar:true}),enemy=g.farms.find(f=>f.ownerTeam===1&&!g.isVisibleTo(0,f));
 const a=snapshotWorld(g,0,{sequence:1,initial:true}),remote=createRemoteGame(a);
 assert.equal(remote.teams[1].manpower,undefined);assert.equal(remote.teams[1].manpowerCap,undefined);
 assert.equal(remote.teams[1].castleUpgrades,undefined);assert.ok(remote.farms[enemy.id].unseen);
 assert.equal(farmVillages(remote).length,farmVillages(g).length);
 s.manpower=11;s.gold=1000;assert.ok(g.upgradeTownHall().ok);
 const b=snapshotWorld(g,0,{sequence:2});
 applySnapshot(remote,applySnapshotDelta(a,createSnapshotDelta(a,b,1,2)));
 assert.equal(remote.teams[0].manpower,11);assert.equal(remote.teams[0].manpowerRate,s.manpowerRate);
 assert.equal(remote.teams[0].manpowerCap,s.manpowerCap);assert.equal(remote.teams[0].castleUpgrades,1);
 assert.equal(remote.farms[f.id].ownerAlliance,0);assert.equal(remote.farms[enemy.id].ownerAlliance,undefined);
 assert.deepEqual(remote.buildings[0].appearance,k.appearance);
});
