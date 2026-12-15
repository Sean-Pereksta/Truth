import assert from 'node:assert/strict';
import {Game,HOUSES,BUILD_DEFS} from '../../core.js';
import {updateFarms,RECOVERY_SECONDS} from '../../farms.js';

let checks=0;
const test=(name,fn)=>{fn();checks++;console.log('PASS '+name);};
const make=(options={})=>new Game({landscape:'open',scale:'standard',enemies:3,seed:44277,...options});
const keepFor=(g,team)=>g.buildings.find(b=>b.team===team&&b.type==='keep'&&b.hp>0);
const footman=team=>team.sigil==='bone'?'freefolk_spear':'infantry';
function fill(g,team,count){while(g.teams[team].count<count)g.addUnit(team,footman(g.teams[team]),g.teams[team].home.x+4,g.teams[team].home.y+4);}

// Count each intact settlement once, independently of the production ledger.
function checkCap(g,team,castleSupply){
  const sites=new Set(g.castles.filter(c=>c.team===team&&!c.ruined).map(c=>c.id));
  const villages=new Set();
  let rural=0;
  for(const farm of g.farms){
    if(!sites.has(farm.castleId)||farm.recoveryUntil>g.time)continue;
    if(farm.village){
      if(villages.has(farm.village))continue;
      villages.add(farm.village);
      rural+=[0,5,10,15,20,30][farm.level];
    }else rural+=[0,0,2,4,6,8][farm.level];
  }
  assert.equal(g.teams[team].farmSupply,rural);
  assert.equal(g.teams[team].cap,castleSupply+rural);
  return castleSupply+rural;
}

test('All sixteen selected houses and rival houses start with 280 base capacity plus their hamlets',()=>{
  const seen=new Set();
  for(let house=0;house<HOUSES.length;house++){
    const g=make({house});assert.equal(g.teams[0].sigil,HOUSES[house].sigil);seen.add(g.teams[0].sigil);
    for(const s of g.teams){assert.equal(s.keeps,1);checkCap(g,s.id,280);assert.equal(s.count,70);}
  }
  assert.equal(seen.size,16);
});

test('Owning the entire continent, completing Bannerlands and losing land never change population capacity',()=>{
  const g=make({scale:'continent',enemies:15});
  const opening=g.teams.map(s=>checkCap(g,s.id,280));
  for(const owner of [0,1]){
    for(const tile of g.tiles)tile.owner=owner;g.recount();
    assert.equal(g.teams[owner].tiles,g.tiles.length);assert.ok(g.teams[owner].banners>1000);
    assert.deepEqual(g.teams.map(s=>s.cap),opening,'Even maximum territory cannot add population capacity.');
  }
  for(const tile of g.tiles)tile.owner=-1;g.recount();
  assert.ok(g.teams.every(s=>s.tiles===0&&s.banners===0&&s.cap===opening[s.id]),'No-land houses retain their initial capacity.');
});

test('Ordinary buildings, the Treasury, military upgrades and level-three forts add no population capacity',()=>{
  const g=make({enemies:1}),s=g.teams[0];s.gold=1e12;
  const cap=checkCap(g,0,280);
  for(const type of ['barracks','range','stables','tower','workshop',g.houseContent(0).building])for(let i=0;i<8;i++)g.addBuilding(0,type,30+i*.6,30+i*.4);
  g.recount();assert.equal(s.keeps,1);assert.equal(s.cap,cap);assert.ok(g.buildingStatus(0).count>30);
  for(const type of ['weapons','armor','economy']){assert.equal(g.upgrade(type).ok,true);g.recount();assert.equal(s.cap,cap);s.upgrades[type]=500;}
  assert.equal(g.upgradeTownHall().ok,true);assert.equal(g.upgradeTownHall().ok,true);assert.equal(g.townHallDetails().level,3);
  const tower=g.buildings.find(b=>b.team===0&&b.type==='tower');assert.equal(g.upgradeTower(tower.id).ok,true);assert.equal(g.upgradeTower(tower.id).ok,true);
  g.recount();assert.equal(s.cap,cap,'Neither fort levels nor any maximum-level council upgrade can enlarge the army cap.');
});

test('Second and third castles raise base capacity to exactly 340 and 400, plus their settlements',()=>{
  const g=make(),ruins=g.castles.filter(c=>c.ruined);checkCap(g,0,280);
  assert.equal(g.captureCastle(ruins[0],0),true);assert.equal(g.teams[0].keeps,2);checkCap(g,0,340);
  assert.equal(g.captureCastle(ruins[1],0),true);assert.equal(g.teams[0].keeps,3);const cap=checkCap(g,0,400);
  assert.equal(g.captureCastle(ruins[1],0),false);g.recount();assert.equal(g.teams[0].cap,cap,'An already-held castle cannot award capacity twice.');
  for(const tile of g.tiles)tile.owner=0;g.recount();assert.equal(g.teams[0].cap,cap,'Land surrounding restored castles does not add a second capacity bonus.');
});

test('Losing each additional castle immediately removes its 60 supply and its estate while preserving excess troops',()=>{
  const g=make(),ruins=g.castles.filter(c=>c.ruined);g.captureCastle(ruins[0],0);g.captureCastle(ruins[1],0);
  const cap=checkCap(g,0,400);fill(g,0,cap);
  const survivors=g.group(0).map(u=>u.id);g.damage(g.byId.get(ruins[1].buildingId),1e6,{team:1});
  checkCap(g,0,340);assert.equal(g.teams[0].count,cap);assert.deepEqual(g.group(0).map(u=>u.id),survivors);
  g.damage(g.byId.get(ruins[0].buildingId),1e6,{team:1});checkCap(g,0,280);assert.equal(g.teams[0].count,cap);assert.equal(g.teams[0].alive,true);
  g.teams[0].gold=10000;assert.equal(g.recruit('infantry').ok,false);const home=keepFor(g,0);home.spawnTimer=BUILD_DEFS.keep.interval;g.updateBuildings(.01);
  assert.equal(g.teams[0].count,cap,'Training must wait until an over-cap surviving army has enough room.');
});

test('Player and rival armies follow the same castle and estate capacity rules regardless of land ownership',()=>{
  const g=make(),ruins=g.castles.filter(c=>c.ruined);g.captureCastle(ruins[0],0);g.captureCastle(ruins[1],1);
  checkCap(g,0,340);checkCap(g,1,340);
  for(const tile of g.tiles)tile.owner=0;g.recount();checkCap(g,0,340);checkCap(g,1,340);
  g.damage(g.byId.get(ruins[1].buildingId),1e6,{team:0});checkCap(g,1,280);checkCap(g,0,340);
  g.damage(g.byId.get(ruins[0].buildingId),1e6,{team:1});checkCap(g,0,280);checkCap(g,1,280);
});

test('A living king without any castle keeps the initial 280 capacity and receives no phantom castle bonus',()=>{
  const g=make({mode:'defend-king'});
  for(const s of g.teams){const king=g.kingFor(s.id);assert.ok(king?.hp>0);g.damage(keepFor(g,s.id),1e6,{team:(s.id+1)%g.teams.length});assert.equal(s.alive,true);}
  g.recount();for(const s of g.teams){assert.equal(s.keeps,0);assert.equal(s.cap,280);assert.ok(g.kingFor(s.id)?.hp>0);}
  for(const tile of g.tiles)tile.owner=0;g.recount();assert.ok(g.teams.every(s=>s.cap===280));
});

test('Paid recruitment and automatic training obey the total cap for players, rivals and larger Free Folk companies',()=>{
  for(const house of [0,HOUSES.findIndex(h=>h.sigil==='bone')]){
    const g=make({house,enemies:1});
    const caps=g.teams.map(s=>checkCap(g,s.id,280));
    for(const s of g.teams){
      s.gold=100000;const type=footman(s),details=g.recruitDetails(type,s.id);fill(g,s.id,caps[s.id]-details.batch);
      assert.equal(g.recruit(type,s.id).ok,true);assert.equal(s.count,caps[s.id]);assert.equal(s.cap,caps[s.id]);
      const gold=s.gold;assert.equal(g.recruit(type,s.id).ok,false);assert.equal(s.gold,gold);
    }
    for(const b of g.buildings)if(BUILD_DEFS[b.type].unit)b.spawnTimer=BUILD_DEFS[b.type].interval;
    g.updateBuildings(.01);assert.deepEqual(g.teams.map(s=>s.count),caps);
    const victim=g.group(0).find(u=>u.type===footman(g.teams[0]));g.damage(victim,1e6,{team:1});assert.equal(g.teams[0].count,caps[0]-1);
    g.updateBuildings(.01);assert.equal(g.teams[0].count,caps[0],'A training batch must truncate to the single remaining place.');
    assert.equal(g.teams[1].count,caps[1]);assert.deepEqual(g.teams.map(s=>s.cap),caps);
  }
});

test('Village fields share levels and standalone farms develop independently for the owning house',()=>{
  const g=make({mode:'team-conquest'}),s=g.teams[0];
  const fields=g.farms.filter(f=>f.ownerTeam===0&&f.village);
  const farms=g.farms.filter(f=>f.ownerTeam===0&&!f.village);
  assert.equal(fields.length,3);assert.ok(farms.length>=2);
  const base=checkCap(g,0,280)-5,ally=checkCap(g,1,280);
  s.gold=5000;
  for(let level=2;level<=5;level++){
    assert.ok(g.upgradeFarm(fields[level%3].id,'level',0).ok);
    assert.ok(fields.every(f=>f.level===level));
    assert.equal(checkCap(g,0,280),base+[0,5,10,15,20,30][level]+2*(level-2));
    assert.ok(g.upgradeFarm(farms[0].id,'level',0).ok);
    assert.equal(farms[0].level,level);assert.equal(farms[1].level,1);
    assert.equal(checkCap(g,0,280),base+[0,5,10,15,20,30][level]+2*(level-1));
    assert.equal(checkCap(g,1,280),ally,'Allied storage sharing must not duplicate army slots.');
  }
  g.recount();g.recount();assert.equal(s.cap,base+38);
});

test('Only a completed raid removes supply and pauses recruitment until the army has room again',()=>{
  const g=make(),s=g.teams[0],v=g.farms.find(f=>f.ownerTeam===0&&f.village);
  const farm=g.farms.find(f=>f.ownerTeam===0&&!f.village);
  s.gold=5000;
  for(const site of [v,farm])for(let i=1;i<5;i++)assert.ok(g.upgradeFarm(site.id,'level').ok);
  const cap=checkCap(g,0,280),home=keepFor(g,0);
  fill(g,0,cap);
  const survivors=g.group(0).map(u=>u.id);
  const raiders=[v,farm].map(f=>g.addUnit(1,'infantry',f.x,f.y));
  g.hash.rebuild(g.units);
  const tick=dt=>{g.time+=dt;updateFarms(g,dt);};
  tick(19);assert.ok(v.contested&&farm.contested);assert.equal(s.cap,cap);
  tick(1);assert.equal(checkCap(g,0,280),cap-8);
  tick(6);assert.equal(checkCap(g,0,280),cap-38);
  home.spawnTimer=BUILD_DEFS.keep.interval;
  s.manpower=100;
  assert.equal(g.recruit('infantry').ok,false);g.updateBuildings(.01);
  assert.deepEqual(g.group(0).map(u=>u.id),survivors);
  for(const u of raiders)u.hp=0;
  tick(RECOVERY_SECONDS-1);assert.equal(s.cap,cap-38);
  tick(1);assert.equal(checkCap(g,0,280),cap-33,'Only the level 1 village supply returns.');
  g.updateBuildings(.01);assert.equal(s.count,cap);
  for(const u of g.group(0).filter(u=>u.type==='infantry').slice(0,34))g.damage(u,1e6,{team:1});
  assert.equal(s.count,s.cap-1);
  g.updateBuildings(.01);assert.equal(s.count,s.cap);
});

console.log(`${checks} population capacity checks passed.`);
