import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../../core.js';
import {FARM_UPGRADES,RAID_GOLD,RAID_SECONDS,RECOVERY_SECONDS,updateFarms} from '../../farms.js';
import {LEVY_COOLDOWN,settlementTier} from '../../settlement.js';
import {castleHarvest,manageDistricts,sendForagers} from '../../farm-strategy.js';

function scenario(fogOfWar=false,difficulty='warlord'){
  const g=new Game({landscape:'open',scale:'standard',seed:44277,enemies:1,difficulty,fogOfWar});
  const s=g.teams[1],plan=g.aiPlanFor(s),army=g.group(s.id);
  g.time=100;
  return {g,s,plan,army};
}

// A single village just outside the capital's sight. The rival holds its
// castle. These small fixtures isolate scouting and raid decisions.
function border(fog=false){
  const q=scenario(fog),{g,s,plan}=q;
  const k=g.castles.find(k=>k.team===0);
  const x=s.home.x-20,y=s.home.y-10;
  g.farms=[[4,0],[-2,4],[-2,-4]].map(([dx,dy],id)=>({
    id,x:x+dx,y:y+dy,cx:x,cy:y,village:1,villageName:'Brookmill',name:'Croft',castleId:k.id,
    radius:2.75,upgrades:[],contested:false,recoveryUntil:0,claimant:null,capture:0
  }));
  for(const t of g.tiles)if(Math.hypot(t.x-x,t.y-y)<8)t.terrain='grass';
  g.navigation.invalidate();
  g.recount();g.vision.update(true);
  assert.equal(g.farms[0].ownerTeam,0);
  Object.assign(plan,{phase:'advance',targetTeam:0});
  return {...q,k,x,y};
}

test('Frontier party claims a contiguous lane to a castle farm with a single route search',()=>{
  for(const fog of [false,true]){
    const {g,s,plan,army}=scenario(fog);
    plan.nextForage=Infinity;
    const start=g.navigation.stats.routeSearches;
    for(let i=0;i<60&&!s.connectedFarms;i++){
      g.vision.update(true);
      sendForagers(g,s,plan,army,new Set(),[],false);
      const lane=plan.lane;
      assert.ok(lane);
      const t=g.tiles[lane.step];
      assert.ok(g.canCapture(t,s.id));
      for(const id of lane.ids){
        const u=g.byId.get(id);
        assert.equal(g.aiTaskOf(u),'forage');
        u.x=t.x+.5;u.y=t.y+.5;
      }
      g.time+=3;g.capture(3);g.recount();
    }
    assert.ok(s.connectedFarms>0);
    assert.ok(g.navigation.stats.routeSearches-start<=1);
  }
});

test('Raiders coordinate with an assault, exploit a village once and respect the full recovery window',()=>{
  const {g,s,plan,army,x,y}=border(),garrison=army.slice(0,10),column=army.slice(10,40);
  const committed=new Set(column.map(u=>u.id));
  sendForagers(g,s,plan,army,committed,garrison,false);
  const party=plan.foraging;
  assert.equal(party.id,0);
  for(const id of party.ids){
    const u=g.byId.get(id);
    assert.ok(!column.includes(u)&&!garrison.includes(u));
    Object.assign(u,{x,y});
  }
  const gold=s.gold;
  g.hash.rebuild(g.units);updateFarms(g,RAID_SECONDS);g.time++;
  assert.equal(g.farms[0].ownerTeam,0);assert.equal(s.gold,gold+RAID_GOLD);
  sendForagers(g,s,plan,army,new Set(),garrison,false);
  assert.equal(plan.foraging,null);
  g.time+=RECOVERY_SECONDS-10;sendForagers(g,s,plan,army,new Set(),garrison,false);
  assert.equal(plan.foraging,null);assert.equal(s.gold,gold+RAID_GOLD);
  g.time+=11;updateFarms(g,.2);
  sendForagers(g,s,plan,army,new Set(),garrison,false);
  assert.equal(plan.foraging.id,0);
});

test('Unseen defenses, harvests and farm owners never inform the rival until scouted',()=>{
  const {g,s,plan,army,x,y,k}=border(true);
  assert.equal(castleHarvest(g,s,k.id),0);
  sendForagers(g,s,plan,army,new Set(),[],false);
  assert.equal(plan.foraging,undefined);
  const scout=army[3];Object.assign(scout,{x,y});
  g.time+=10;g.vision.update(true);
  assert.ok(castleHarvest(g,s,k.id)>0);
  sendForagers(g,s,plan,army,new Set([scout.id]),[],false);
  assert.equal(plan.foraging.id,0);
  Object.assign(scout,s.home);g.time++;g.vision.update(true);
  assert.ok(!g.isVisibleTo(s.id,g.farms[0]));
  for(const f of g.farms)f.recoveryUntil=g.time+RECOVERY_SECONDS;
  sendForagers(g,s,plan,army,new Set(),[],false);
  assert.equal(plan.foraging.id,0,'Hidden damage is unknown to the raiders.');
  Object.assign(scout,{x,y});g.time++;g.vision.update(true);
  sendForagers(g,s,plan,army,new Set(),[],false);
  assert.equal(plan.foraging,null);
});

test('Farm alarms dispatch local relief without recalling the army or stripping the garrison',()=>{
  const {g,s,plan,army}=scenario();
  const near=g.farms.find(f=>f.ownerTeam===s.id&&!f.village);
  g.addUnit(0,'infantry',near.x,near.y);
  g.hash.rebuild(g.units);updateFarms(g,.5);
  assert.ok(near.contested);
  const garrison=army.slice(0,10),column=army.slice(10,38);
  const committed=new Set(column.map(u=>u.id));
  plan.phase='advance';
  sendForagers(g,s,plan,army,committed,garrison,false);
  assert.equal(plan.relief.id,near.id);
  assert.ok(plan.relief.ids.every(id=>!garrison.includes(g.byId.get(id))&&!column.includes(g.byId.get(id))));
  g.time+=1;sendForagers(g,s,plan,army,new Set(),garrison,true);
  assert.equal(plan.relief,null);
});

test('A Warlord funds working fields and releases reserved recruits to a threatened district',()=>{
  const {g,s,plan,army}=scenario(),owned=g.buildings.filter(b=>b.team===s.id);
  const keep=owned.find(b=>b.type==='keep');
  for(const tile of g.tiles)if(tile.owner===-1&&g.isWalkable(tile.x+.5,tile.y+.5))tile.owner=s.id;
  s.gold=1000;s.manpower=5;
  g.recount();
  manageDistricts(g,s,plan,owned,army,false,0);
  assert.ok(s.manpowerReserve>0);
  const f=g.farms.find(f=>f.ownerTeam===s.id&&f.upgrades.includes('fields'));
  assert.ok(f&&!f.cut);assert.equal(s.gold,1000-FARM_UPGRADES.fields.cost);
  manageDistricts(g,s,plan,owned,army,true,0);
  assert.equal(s.manpowerReserve,0);assert.equal(keep.recruitPolicy,'priority');
  g.time++;manageDistricts(g,s,plan,owned,army,false,0);
  assert.equal(keep.recruitPolicy,'normal');assert.ok(s.manpowerReserve>0);
});

function district(village=true){
  const state=scenario(),{g,s}=state;
  const owned=g.buildings.filter(b=>b.team===s.id);
  const site=g.farms.find(f=>f.ownerTeam===s.id&&!!f.village===village);
  const fields=village?g.farms.filter(f=>f.village===site.village):[site];
  g.farms=fields.map((f,id)=>({...f,id,village:village?1:undefined}));
  for(const tile of g.tiles)if(tile.owner<0&&g.isWalkable(tile.x+.5,tile.y+.5))tile.owner=s.id;
  g.recount();
  assert.ok(!g.farms[0].cut);
  s.gold=10000;
  const invest=(danger=false,budget=0)=>manageDistricts(g,s,state.plan,owned,state.army,danger,budget);
  return {...state,owned,f:g.farms[0],invest};
}

test('Villages and lone farms can reach level five after both improvement slots are full',()=>{
  for(const village of [true,false]){
    const {g,s,f,invest}=district(village);
    for(const kind of ['watch','palisade'])assert.ok(g.upgradeFarm(f.id,kind,s.id).ok);
    for(let level=2;level<=5;level++){
      const gold=s.gold;
      invest();
      assert.equal(f.level,level);
      assert.equal(gold-s.gold,settlementTier(f).cost);
      g.time+=21;
    }
    const bank=s.gold;
    invest();assert.equal(s.gold,bank);
    assert.equal(f.level,5);
  }
});

test('A rich village earns a savings target without touching military commitments',()=>{
  const {g,s,f,invest}=district();
  for(const kind of ['watch','fields','level','level','level'])assert.ok(g.upgradeFarm(f.id,kind,s.id).ok);
  const price=settlementTier(f,5).cost;
  s.gold=price+100;
  invest(false,price);assert.equal(f.level,4);assert.equal(s.gold,price+100);
  const reserve=invest();
  assert.equal(reserve,price+180);assert.equal(f.level,4);
  g.time+=8;s.gold=reserve;invest();
  assert.equal(f.level,5);assert.equal(s.gold,180);
});

test('A levy is called only for an emergency at an eligible linked village and respects the shared clock',()=>{
  const {g,s,f,invest}=district();
  for(let n=1;n<5;n++)assert.ok(g.upgradeFarm(f.id,'level',s.id).ok);
  const tier=settlementTier(f),gold=s.gold;
  s.manpower=1;invest(true,gold);
  assert.equal(s.gold,gold);
  f.contested=true;invest(true);assert.equal(s.gold,gold);
  f.contested=false;invest(true);
  assert.equal(s.manpower,1+tier.levy);assert.equal(gold-s.gold,tier.levyCost);
  s.manpower=0;g.time+=LEVY_COOLDOWN-1;invest(true);assert.equal(s.manpower,0);
  g.time++;invest(true);assert.equal(s.manpower,tier.levy);
});

test('A valuable, recently burned village is rebuilt once when the army needs Manpower',()=>{
  const {g,s,f,invest}=district();
  g.addUnit(0,'cavalry',f.cx,f.cy);g.hash.rebuild(g.units);updateFarms(g,RAID_SECONDS);
  assert.equal(f.recoveryUntil,g.time+RECOVERY_SECONDS);
  s.manpower=0;
  const money=s.gold;
  invest(false,money);assert.equal(s.gold,money);
  invest();assert.equal(f.recoveryUntil,g.time+RECOVERY_SECONDS/2);
  assert.ok(f.recoveryBoosted);assert.ok(s.gold<money);
  const spent=s.gold;g.time+=24;invest();
  assert.equal(s.gold,spent);assert.equal(f.recoveryUntil,g.time+RECOVERY_SECONDS/2-24);
});

test('Raiders withdraw from a village when the siege can bring the estate home intact',()=>{
  for(const fog of [false,true]){
    const {g,s,plan,army,x,y,k}=border(fog);
    const keep=g.byId.get(k.buildingId),column=army.slice(0,15);
    Object.assign(plan,{targetCastleId:k.id,targetId:keep.id,cohort:column.map(u=>u.id)});
    for(const u of g.group(0))if(u.type!=='hero')u.hp=0;
    Object.assign(column[0],{x,y});
    for(const u of column.slice(1))Object.assign(u,{x:keep.x+3,y:keep.y});
    g.hash.rebuild(g.units);g.vision.update(true);
    sendForagers(g,s,plan,army,new Set(plan.cohort),[],false);
    assert.equal(plan.foraging.id,0);
    keep.hp=keep.maxHp*.2;g.time+=3;g.vision.update(true);
    sendForagers(g,s,plan,army,new Set(plan.cohort),[],false);
    assert.equal(plan.foraging,null);
    g.time+=30;sendForagers(g,s,plan,army,new Set(plan.cohort),[],false);
    assert.equal(plan.foraging,null);
  }
});

test('Harder rivals value a developed estate above a closer field on both attack and defense',()=>{
  for(const defense of [false,true]){
    const {g,s,army,plan}=scenario(false,'veteran');
    const k=g.castles.find(c=>c.team===(defense?s.id:0));
    g.farms=[10,19].map((offset,id)=>({x:s.home.x-offset,y:s.home.y-3,id,name:'Mill',castleId:k.id,
      radius:2.75,upgrades:[],level:id?5:1,capture:0,contested:false,recoveryUntil:0}));
    for(const f of g.farms)g.tileAt(f.x,f.y).terrain='grass';
    g.navigation.invalidate();g.recount();
    if(defense){
      for(const f of g.farms)g.addUnit(0,'infantry',f.x,f.y);
      g.hash.rebuild(g.units);updateFarms(g,2);
    }
    Object.assign(plan,{phase:'advance',targetTeam:0});
    sendForagers(g,s,plan,army,new Set(),[],false);
    assert.equal((defense?plan.relief:plan.foraging).id,1);
  }
});
