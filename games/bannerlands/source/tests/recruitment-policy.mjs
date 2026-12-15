import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,HOUSES,BUILD_DEFS} from '../../core.js';
import {manpowerCost,RECRUIT_RADIUS,refreshRecruitment} from '../../recruitment.js';

function make(sigil='wolf'){
  const g=new Game({scale:'standard',enemies:1,landscape:'open',seed:29,house:HOUSES.findIndex(h=>h.sigil===sigil)});
  const s=g.teams[0],posts=g.buildings.filter(b=>b.team===s.id);
  s.gold=20000;s.manpower=100;
  return {g,s,keep:posts[0],barracks:posts[1],range:posts[2]};
}
const ready=b=>b.spawnTimer=BUILD_DEFS[b.type].interval;

test('company powers cannot bypass Manpower, charge on success only and never charge twice',()=>{
  for(const [sigil,cost] of Object.entries({lion:6,rose:5,bridge:8,beacon:5,bone:10})){
    const {g,s,keep}=make(sigil);
    if(sigil==='beacon')g.addBuilding(0,'workshop',keep.x+3,keep.y);
    const gold=s.gold,n=g.units.length;
    s.manpower=cost-1;
    assert.ok(!g.useHousePower().ok);
    assert.equal(s.gold,gold);assert.equal(g.units.length,n);assert.equal(s.powerReadyAt,0);
    s.manpower=cost;
    assert.ok(g.useHousePower().ok,sigil);assert.equal(s.manpower,0);assert.ok(g.units.length>n);
    s.manpower=cost;assert.ok(!g.useHousePower().ok);assert.equal(s.manpower,cost);
  }
});

test('weighted manual recruitment costs the full company and can use the automatic reserve',()=>{
  const {g,s}=make();
  assert.equal(g.setReserve(25).ok,true);
  for(const [type,cost] of Object.entries({infantry:1,archer:1,freefolk_spear:1,freefolk_archer:1,
    freefolk_slinger:1,shield_bearer:2,gilded_crossbow:2,sharpshooter:2,cavalry:3,storm_rider:4,
    siege:5,giant:6,trebuchet:8,dragon:20}))assert.equal(manpowerCost(type),cost,type);
  assert.equal(g.recruitDetails('cavalry').manpowerCost,18);
  const gold=s.gold,before=s.count;
  s.manpower=17;
  assert.equal(g.recruit('cavalry').ok,false);
  assert.equal(s.gold,gold);assert.equal(s.count,before);assert.equal(s.manpower,17);
  s.manpower=18;
  assert.equal(g.recruit('cavalry').ok,true);
  assert.equal(s.count,before+6);assert.equal(s.manpower,0);assert.equal(s.manpowerReserve,25);
});

test('castle orders cover only the nearest local facilities and survive independent stops',()=>{
  const {g,s,keep,barracks,range}=make();
  const second=g.addBuilding(0,'keep',20,72),local=g.addBuilding(0,'range',20+RECRUIT_RADIUS,72);
  const remote=g.addBuilding(0,'barracks',20+RECRUIT_RADIUS+.01,72);
  assert.equal(g.setRecruitment(second.id,'priority').ok,true);
  assert.equal(local.recruitKeep,second.id);assert.equal(local.recruitPriority,'priority');
  assert.equal(remote.recruitKeep,null);assert.equal(remote.recruitPriority,'normal');
  assert.equal(g.setRecruitment(barracks.id,'stop').ok,true);
  assert.equal(g.setRecruitment(keep.id,'stop').ok,true);
  assert.ok(g.trainingDemand(0)>0);
  const before=s.manpower;
  g.updateBuildings(5);
  for(const b of [keep,barracks,range]){
    assert.equal(g.productionStatus(b).blocked,'stopped');assert.equal(b.spawnTimer,0);
  }
  assert.equal(s.manpower,before);assert.ok(local.spawnTimer>0);
  assert.equal(g.setRecruitment(keep.id,'low').ok,true);
  assert.equal(range.recruitPriority,'low');assert.equal(barracks.recruitPriority,'stop');
  assert.equal(g.setRecruitment(barracks.id,'normal').ok,true);
  assert.equal(barracks.recruitPriority,'low');
  const nearer=g.addBuilding(0,'keep',local.x,local.y+1);
  nearer.hallBonus=true;
  refreshRecruitment(g);
  assert.equal(local.recruitKeep,nearer.id);assert.equal(local.recruitPriority,'normal');assert.equal(local.hallBonus,true);
  nearer.hp=0;refreshRecruitment(g);
  assert.equal(local.recruitKeep,second.id);assert.equal(local.hallBonus,false);
});

test('a stopped post saves training progress and does not drain the shared reserve',()=>{
  const {g,s,keep,barracks}=make();
  const demand=g.trainingDemand(0);
  barracks.spawnTimer=9;
  g.setRecruitment(barracks.id,'stop');
  assert.ok(g.trainingDemand(0)<demand);
  g.updateBuildings(2);assert.equal(barracks.spawnTimer,9);
  g.setRecruitment(keep.id,'stop');assert.equal(g.trainingDemand(0),0);
  g.setRecruitment(keep.id,'normal');g.setRecruitment(barracks.id,'normal');
  g.updateBuildings(1);assert.ok(barracks.spawnTimer>9);
  assert.ok(g.setReserve(27).ok);
  ready(barracks);s.manpower=30;
  g.updateBuildings(.05);
  assert.equal(g.productionStatus(barracks).blocked,'reserve');
  assert.equal(s.manpower,30);
  s.manpower=31;g.updateBuildings(.05);assert.equal(s.manpower,27);assert.equal(barracks.spawnTimer,0);
  assert.ok(g.setReserve(0).ok);
  ready(barracks);g.updateBuildings(.05);assert.equal(s.manpower,23);
});

test('a priority district receives resources first, then the oldest ready company in each tier',()=>{
  const {g,s,keep,barracks}=make();
  const second=g.addBuilding(0,'keep',48,48),stables=g.addBuilding(0,'stables',48,50);
  g.setRecruitment(second.id,'priority');
  s.manpower=0;ready(barracks);g.updateBuildings(.05);
  g.time++;ready(keep);ready(stables);s.manpower=4;g.updateBuildings(.05);
  assert.equal(s.manpower,4);assert.equal(g.productionStatus(stables).manpowerCost,9);
  s.manpower=12;g.updateBuildings(.05);
  assert.equal(s.manpower,3);assert.equal(stables.spawnTimer,0);
  assert.ok(keep.spawnTimer>0);assert.ok(barracks.spawnTimer>0);
  s.manpower=4;g.updateBuildings(.05);
  assert.equal(s.manpower,0);assert.equal(barracks.spawnTimer,0);assert.ok(keep.spawnTimer>0);
});

test('mixed city batches charge only the troops that fit, in spawn order',()=>{
  const {g,s,keep}=make('stag');
  keep.cityLevel=5;
  for(const [supply,cost] of [[1,1],[4,4],[5,5],[6,9],[7,13]]){
    s.cap=s.count+supply;
    ready(keep);s.manpower=cost-1;
    assert.equal(g.trainingCost(keep),cost);
    g.updateBuildings(.01);assert.equal(s.manpower,cost-1);
    s.manpower=cost;g.updateBuildings(.01);
    assert.equal(s.manpower,0);assert.equal(s.count,s.cap);assert.equal(keep.spawnTimer,0);
  }
});

test('an incubated dragon waits for the reserve and only one spire is charged',()=>{
  const {g,s,keep}=make('dragon');
  const a=g.addBuilding(0,'dragonspire',keep.x,keep.y+3),b=g.addBuilding(0,'dragonspire',keep.x,keep.y+5);
  ready(a);ready(b);s.manpower=44;
  g.setReserve(25);g.updateBuildings(.01);
  assert.equal(g.productionStatus(a).blocked,'reserve');assert.equal(s.manpower,44);
  s.manpower=45;g.updateBuildings(.01);
  assert.equal(s.manpower,25);assert.equal(g.group(0).filter(u=>u.type==='dragon').length,1);
  assert.equal(g.productionStatus(b).blocked,'unique');
});

test('recruitment rules reject invalid values, foreign posts and non-producers',()=>{
  const {g,s,keep,barracks}=make();
  const tower=g.addBuilding(0,'tower',48,48);
  assert.equal(g.setRecruitment(tower.id,'stop').ok,false);
  assert.equal(g.setRecruitment(keep.id,'priority',1).ok,false);
  assert.equal(g.setRecruitment(barracks.id,'low').ok,false);
  assert.equal(g.setRecruitment(keep.id,'unknown').ok,false);
  assert.equal(g.setRecruitment(-1,'stop').ok,false);
  g.setReserve(50);
  for(const amount of [-1,1.1,null,NaN,Infinity,'25',s.manpowerCap+1])assert.equal(g.setReserve(amount).ok,false);
  assert.equal(s.manpowerReserve,50);
  s.manpowerCap=42;refreshRecruitment(g);
  assert.equal(s.manpowerReserve,42);
});
