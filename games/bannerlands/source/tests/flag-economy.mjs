import assert from 'node:assert/strict';
import {Game} from '../../core.js';
import {flagSite,chooseFlag} from '../../flag-economy.js';

function fixture(config={}){
  const g=new Game({house:2,enemies:3,seed:314159,landscape:'open',scale:'standard',...config});
  g.units=[];g.byId=new Map(g.buildings.map(b=>[b.id,b]));
  for(const s of g.teams){s.count=0;s.gold=0;delete s.dragonId;}
  const f=g.objectives[0];
  const occupy=(team,n=1,type='infantry')=>Array.from({length:n},()=>g.addUnit(team,type,f.x,f.y));
  const run=dt=>{g.time+=dt;g.hash.rebuild(g.units);g.updateObjectives(dt);};
  return {g,f,occupy,run};
}
const leave=units=>units.forEach(u=>u.hp=0);
for(const [number,duration] of [[1,12],[5,7],[10,5],[20,3.5],[50,3.5]]){
  const {g,f,occupy,run}=fixture();
  occupy(0,number);run(duration-.01);
  assert.equal(f.ownerAlliance,null);assert.equal(g.teams[0].gold,0);
  run(.01);assert.equal(f.ownerAlliance,0);assert.equal(g.teams[0].gold,250);
  assert.equal(g.effects.at(-1).gold,250);
  run(9.99);assert.equal(g.teams[0].gold,250);
  run(.01);assert.equal(g.teams[0].gold,270);
}
{
  const {g,f,occupy,run}=fixture();
  const dragon=occupy(0,1,'dragon');assert.ok(dragon[0]);
  run(40);assert.equal(f.capture,0);assert.equal(f.controller,null);assert.equal(g.objectiveScores[0],0);
  const riders=occupy(0,1,'cavalry');run(12);
  assert.ok(f.capture>0&&f.capture<1);const progress=f.capture;
  leave(riders);run(1);assert.ok(f.capture<progress);run(12);assert.equal(f.capture,0);
}
{
  const {g,f,occupy,run}=fixture();
  const defending=occupy(0,5),attacking=occupy(1,5);run(10);
  assert.ok(f.contested);assert.equal(f.capture,0);
  const support=occupy(0,5);run(5);
  assert.ok(f.capture>.3&&f.capture<.4);assert.equal(g.teams[0].gold,0);
  leave(attacking);run(4);assert.equal(f.ownerAlliance,0);
  const raiders=occupy(1,10);run(11);assert.equal(g.teams[0].gold,250);assert.equal(g.teams[0].flagIncome,0);
  leave(defending);leave(support);run(2.49);
  assert.equal(f.ownerAlliance,0);assert.ok(f.neutralize>.9);
  run(.01);assert.equal(f.ownerAlliance,null);assert.equal(g.teams[1].gold,0);
  run(5);assert.equal(f.ownerAlliance,1);assert.equal(g.teams[1].gold,0,'Rapid trades cannot farm gold');
  leave(raiders);run(60);assert.equal(g.teams[1].gold,120);
  occupy(0,10);run(7.5);assert.equal(f.ownerAlliance,0);
  assert.equal(g.teams[0].gold,500,'Sustained uncontested control refills the reward');
}
{
  const {g,f,occupy,run}=fixture({mode:'team-conquest'});
  occupy(0,3);occupy(1,2);run(7);
  assert.equal(f.ownerAlliance,0);assert.equal(g.teams[0].gold,125);assert.equal(g.teams[1].gold,125);
  run(10);assert.equal(g.teams[0].gold,135);assert.equal(g.teams[1].gold,135);
  assert.equal(g.teams[0].flagIncome,1);assert.equal(g.teams[1].flagIncome,1);
}
{
  const {g,f,occupy,run}=fixture({fogOfWar:true});
  const troops=occupy(0);run(12);leave(troops);
  const border={x:f.x+10,y:f.y},tile=g.tileAt(border.x,border.y);
  tile.terrain='forest';tile.feature=null;
  f.perk='watch';g.vision.update(true);
  assert.equal(g.isVisibleTo(0,border),false,'The Watch cannot reveal a distant unit under canopy');
  tile.terrain='grass';g.vision.update(true);
  assert.equal(g.isVisibleTo(0,border),true,'The Watch sees across ten tiles in the open');
  const unseen=g.knownObjectives(1).find(o=>o.id===f.id);
  assert.equal(unseen.ownerAlliance,undefined);assert.equal(unseen.reward,f.reward);
  f.perk='supply';g.vision.update(true);assert.equal(g.isVisibleTo(0,{x:f.x+10,y:f.y}),false);
  const [u]=occupy(0);u.hp=1;run(1);assert.ok(u.hp>1);u.hp=1;u.target=5;run(1);assert.equal(u.hp,1);
  f.perk='forge';const [guard]=occupy(0);assert.ok(guard.forgedArmor);assert.ok(!u.forgedArmor);
  const stables={type:'stables',team:0,x:f.x,y:f.y};const normal=g.trainingRate(stables);
  f.perk='stables';assert.equal(g.trainingRate(stables),normal*1.2);
  f.perk='shrine';g.teams[0].companies=[{morale:50}];run(1);assert.ok(g.teams[0].companies[0].morale>50);
  f.perk='forge';f.contested=true;assert.ok(!occupy(0)[0].forgedArmor);
}
{
  const {g,f}=fixture();const other=g.objectives[1];
  assert.equal(chooseFlag(g,g.teams[0],[other,f],()=>10).id,f.id,'Prefer richer objectives at equal distance');
  assert.equal(flagSite(20,1).stipend,15,'Trading Post adds 5 gold to the regular yield');
  assert.deepEqual([flagSite(3,2).reward,flagSite(4,1).reward,flagSite(4,2).reward,flagSite(4,0).reward],[75,125,200,250]);
}
console.log('PASS Flag capture, dispute, neutralization, shared rewards, perks, fog and rival priorities');
