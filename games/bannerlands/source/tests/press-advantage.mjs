import assert from 'node:assert/strict';
import {Game} from '../../core.js';
import {updateSieges} from '../../siege.js';

function front(fogOfWar=false,number=12){
  const game=new Game({enemies:1,landscape:'open',scale:'standard',seed:44277,fogOfWar});
  const bot=game.teams[1],plan=game.aiPlanFor(bot);
  for(const u of game.units)game.byId.delete(u.id);
  game.units=[];game.farms=[];game.objectives=[];
  for(const b of game.buildings){b.spawnTimer=-1e6;if(b.type!=='keep')b.hp=0;}
  const keep=game.buildings.find(b=>b.type==='keep'&&b.team===0);
  const site=game.castles.find(c=>c.id===keep.castleId);
  game.castles=game.castles.filter(c=>!c.ruined);
  // Keep the match running after the fortress falls, so its capture matters.
  const spare=game.addBuilding(0,'keep',48.5,48.5);spare.spawnTimer=-1e6;
  game.time=120;bot.gold=0;bot.powerReadyAt=1e8;bot.aiClock=0;
  const force=[];
  for(let i=0;i<number;i++){
    const u=game.addUnit(bot.id,i<3?'siege':'infantry',keep.x+3+i%4*.55,keep.y-1+Math.floor(i/4)*.55);
    force.push(u);
  }
  function refresh(){game.hash.rebuild(game.units);game.vision.update(true);}
  refresh();game.recount();
  Object.assign(plan,{phase:'advance',stage:'strike',attackKind:'assault',targetId:keep.id,
    targetTeam:0,targetCastleId:site.id,cohort:force.map(u=>u.id),initialSize:48,
    startedAt:10,timeout:100,economyAt:1e8,frontierAt:1e8});
  game.aiIssue(force,keep,'attack','assault',{aiTarget:keep.id});
  return {game,bot,plan,keep,site,force,refresh};
}

for(const fog of [false,true]){
  const {game,bot,plan,keep,site,force}=front(fog);
  game.ai(bot);
  assert.equal(plan.phase,'advance','A quarter-strength wave can finish an exposed castle after its normal timeout.');
  for(let i=0;i<100*20&&site.team!==bot.id;i++)game.update(.05);
  assert.ok(keep.hp<=0,'The survivors actually destroy the keep.');
  assert.equal(site.team,bot.id,'The force stays for the full restoration countdown.');
  assert.equal(game.tileAt(site.x,site.y).owner,bot.id,'The surrounding land changes hands.');
  game.ai(bot);
  assert.ok(force.some(u=>u.hp>0&&u.order.aiTask==='frontier'),'Survivors expand from the captured province.');
  console.log('PASS Successful assault, restoration and expansion with fog '+fog);
}
{
  const {game,bot,plan,force,refresh}=front();
  for(const [i,u] of force.entries()){
    u.x=32+i%4;u.y=32+Math.floor(i/4);u.lastCombat=game.time-2;
  }
  refresh();game.ai(bot);
  assert.equal(plan.phase,'advance');
  game.time+=15;
  for(const u of force){u.x-=5;u.y-=5;}
  refresh();game.ai(bot);
  assert.equal(plan.phase,'advance','A field victory between home and the target buys time to move forward.');
  game.time+=28;game.ai(bot);
  assert.equal(plan.phase,'regroup','An immobilized wave cannot extend its orders forever.');
  console.log('PASS Midfield victors march while making progress');
}
{
  const {game,bot,plan,keep,force,refresh}=front();
  for(let i=0;i<25;i++)game.addUnit(0,'infantry',keep.x+1,keep.y+1);
  refresh();game.ai(bot);
  assert.equal(plan.phase,'regroup');
  assert.ok(force.every(u=>u.order.aiTask==='muster'));
  console.log('PASS Superior defenders still break a depleted assault');
}
{
  const {game,bot,plan,keep,force,refresh}=front();
  const range=game.addBuilding(0,'range',keep.x+2,keep.y);
  Object.assign(plan,{attackKind:'raid',targetId:range.id,targetCastleId:null});
  game.aiIssue(force,range,'attack','raid',{aiTarget:range.id});range.hp=0;
  refresh();game.ai(bot);
  assert.equal(plan.targetId,keep.id);
  assert.ok(force.every(u=>u.order.aiTask==='assault'));
  console.log('PASS Victorious raiders pivot to the exposed keep');
}
{
  const {game,bot,plan,force,refresh}=front();
  for(let i=0;i<14;i++)game.addUnit(bot.id,'infantry',bot.home.x+1,bot.home.y+1);
  for(let i=0;i<5;i++)game.addUnit(0,'infantry',bot.home.x+3,bot.home.y+1);
  refresh();game.ai(bot);
  assert.equal(plan.phase,'advance');
  assert.ok(force.every(u=>u.order.aiTask==='assault'));
  assert.ok(game.group(bot.id).some(u=>u.order.aiTask==='defend'));
  console.log('PASS Home garrison handles a diversion without cancelling the attack');
}
{
  const {game,bot,keep,force,refresh}=front(false,18);
  updateSieges(game,.5);
  for(const u of force.slice(5))u.hp=0;
  keep.hp-=200;
  refresh();game.time+=6;updateSieges(game,.5);
  assert.ok(force.slice(0,5).every(u=>u.order.siegeKeep===keep.id&&!u.order.retreat));
  console.log('PASS The tactical siege planner keeps five survivors on a winning front');
}
