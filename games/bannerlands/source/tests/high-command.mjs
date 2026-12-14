import assert from 'node:assert/strict';
import {Game} from '../../core.js';
import {WarVision} from '../../vision.js';

function scenario(difficulty='warlord',fogOfWar=false){
  const g=new Game({scale:'standard',landscape:'open',seed:44277,enemies:2,difficulty,fogOfWar});
  g.units=[];g.buildings=[];g.farms=[];g.objectives=[];g.castles=[];g.byId.clear();
  for(const tile of g.tiles)if(tile.x&&tile.y&&tile.x<g.W-1&&tile.y<g.H-1){
    tile.terrain='grass';tile.feature=null;tile.owner=-1;
  }
  g.navigation.invalidate();g.vision=new WarVision(g);g.time=100;
  const s=g.teams[1],near=g.teams[0],far=g.teams[2];
  s.home={x:15.5,y:30.5};s.strategy='mass';s.gold=0;s.powerReadyAt=1e8;
  near.home={x:43.5,y:30.5};far.home={x:67.5,y:30.5};
  const buildings=g.teams.map(t=>g.addBuilding(t.id,'keep',t.home.x,t.home.y));
  const pool=Array.from({length:55},(_,i)=>g.addUnit(1,i<40?'infantry':i<51?'cavalry':'siege',
    s.home.x+(i%8)*.3,s.home.y+Math.floor(i/8)*.3));
  const plan=g.aiPlanFor(s);
  Object.assign(plan,{nextAttackAt:0,economyAt:1e8,frontierAt:1e8});
  function refresh(){g.hash.rebuild(g.units);g.recount();g.vision.update(true);g.rivalAssessments?.clear();}
  refresh();
  return {g,s,plan,pool,near:buildings[0],far:buildings[2],refresh};
}

{
  const standard=scenario('standard'),hard=scenario('veteran'),top=scenario();
  const choose=(f,n)=>f.g.aiStrikePlan(f.s,f.plan,f.pool.slice(0,n));
  assert.equal(choose(standard,32),null);
  assert.equal(choose(hard,32).target,hard.near);
  assert.equal(choose(hard,26),null);
  assert.equal(choose(top,26).target,top.near);
  top.g.mode.flagPriority=true;
  assert.equal(choose(top,26),null);
  console.log('PASS Higher difficulties exploit undefended openings earlier while respecting flag victory');
}
{
  const {g,s,plan,pool,near,far,refresh}=scenario();
  for(let i=0;i<75;i++)g.addUnit(0,'infantry',near.x+10.5,near.y+i%4*.25);
  refresh();
  const strike=g.aiStrikePlan(s,plan,pool);
  assert.equal(strike.target,far);
  const wave=g.aiStrikeCompany(s,plan,pool,far,strike);
  assert.ok(wave.some(u=>u.type==='siege'));
  assert.ok(wave.some(u=>u.type==='infantry'));
  assert.ok(wave.length<pool.length);
  console.log('PASS Commanders avoid nearby reserves on an observed front and bring artillery');
}
{
  const {g,s,plan,pool,near,refresh}=scenario('veteran',true);
  assert.equal(g.aiStrikePlan(s,plan,pool).target,undefined);
  pool[0].x=near.x-3;refresh();
  assert.equal(g.aiStrikePlan(s,plan,pool).target,near);
  pool[0].x=s.home.x;g.time+=55;refresh();
  assert.equal(g.aiStrikePlan(s,plan,pool).target,undefined);
  assert.equal(plan.uncertainTarget.id,near.id);
  console.log('PASS Fog conceals undiscovered fronts and stale sightings require scouting');
}
{
  const {g,s,plan,pool,refresh}=scenario();
  const guns=[0,1].map(i=>g.addUnit(0,'siege',s.home.x+13,s.home.y+i));
  refresh();g.ai(s);
  assert.equal(plan.phase,'defend');
  assert.ok(pool.some(u=>u.type==='cavalry'&&u.order?.aiTarget===guns[0].id));
  assert.ok(pool.some(u=>u.type==='infantry'&&u.order?.aiTask==='defend'));
  console.log('PASS Riders intercept visible artillery while infantry screen the keep');
}
{
  const {g,s,plan,pool,refresh}=scenario();
  const workshop=g.addBuilding(0,'workshop',43,35);
  for(let i=0;i<90;i++)g.addBuilding(0,'siege_camp',43+i%4,40);
  refresh();const report=g.aiCampaignAssessment(s,plan);
  assert.equal(report.rivals.flatMap(r=>r.targets).length,3);
  const before=g.navigation.stats.fieldBuilds;
  for(let i=0;i<60;i++)g.aiStrikePlan(s,plan,pool);
  assert.equal(g.navigation.stats.fieldBuilds,before);
  assert.equal(g.aiCampaignAssessment(s,plan),report);
  plan.phase='advance';plan.targetId=1;plan.targetTeam=0;
  for(let i=0;i<50;i++)g.addUnit(1,'infantry',s.home.x+2,s.home.y+2);
  g.aiPressureFront(s,plan,g.group(1),new Set(),[]);
  assert.equal(plan.secondary.targetId,workshop.id);
  console.log('PASS Repeated choices reuse the survey and side attacks target real production');
}
