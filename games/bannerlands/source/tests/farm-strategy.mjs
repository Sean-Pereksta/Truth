import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../../core.js';
import {FARM_UPGRADES,RAID_GOLD,RAID_SECONDS,updateFarms} from '../../farms.js';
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
  g.time+=50;sendForagers(g,s,plan,army,new Set(),garrison,false);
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
  for(const f of g.farms)f.recoveryUntil=g.time+60;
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
