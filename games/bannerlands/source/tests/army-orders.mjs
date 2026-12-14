import assert from 'node:assert/strict';
import {Game} from '../../core.js';
import {isPassableTile} from '../../lands.js';

let checks=0;
const test=(name,fn)=>{fn();checks++;console.log('PASS '+name);};
function fixture(armySize=320){
  const g=new Game({landscape:'open',scale:'standard',enemies:1,house:0,fogOfWar:false,seed:628410});
  g.units=[];g.buildings=[];g.byId.clear();g.projectiles=[];g.effects=[];g.fireZones=[];g.objectives=[];g.castles=[];
  for(const t of g.tiles){
    t.terrain=t.x===0||t.y===0||t.x===g.W-1||t.y===g.H-1?'water':'grass';
    t.feature=null;t.featureAxis=null;t.owner=0;t.claim=-1;t.capture=0;
    if(t.x>=55&&t.x<=61&&t.y>0&&t.y<g.H-1){t.terrain='water';if(t.y>=39&&t.y<52){t.feature='bridge';t.featureAxis='x';}}
  }
  g.navigation.invalidate();
  for(const team of g.teams){team.count=0;team.aiClock=1e9;team.heroTimer=0;team.alive=true;team.gold=0;}
  for(let team=0;team<2;team++){const keep=g.addBuilding(team,'keep',team?103.5:7.5,team?88.5:7.5);keep.spawnTimer=-1e9;keep.cooldown=1e9;}
  const troops=Array.from({length:armySize},(_,i)=>g.addUnit(0,i%19===0?'siege':i%7===0?'cavalry':i%5===0?'archer':'infantry',34.5+i%20*.5,41.5+Math.floor(i/20)*.5));
  g.hash.rebuild(g.units);
  return {g,troops,ids:troops.map(u=>u.id)};
}
function advance(g,frames,until=()=>false){
  for(let frame=0;frame<frames;frame++){
    g.update(1/30);
    assert.equal(g.winner,null,'Movement remains inside a live battle.');
    assert.ok(g.units.every(u=>g.isWalkable(u.x,u.y)),'Every troop stays on land or the bridge deck.');
    if(until())break;
  }
}
function assertGoal(troops,x,y){
  for(const u of troops){assert.equal(u.order.groupX,x);assert.equal(u.order.groupY,y);assert.ok(['move','idle'].includes(u.order.mode));}
}

test('A large move beside a friendly castle leaves no ground destination inside the keep',()=>{
  const {g,troops,ids}=fixture(500);
  const keep=g.buildings.find(b=>b.team===0&&b.type==='keep');
  g.command(ids,keep.x+1,keep.y,'move');
  for(const u of troops){
    const distance=Math.hypot(keep.x-u.order.x,keep.y-u.order.y);
    assert.ok(distance>=g.buildingRadius(keep)+u.radius);
    assert.equal(u.order.mode,'move');
    assert.ok(g.navigation.isClearPoint(u.order.x,u.order.y,u.radius));
  }
});

test('Repeated Move commands replace Hold for all 320 troops and the newest destination starts advancing',()=>{
  const {g,troops,ids}=fixture();g.hold(ids);
  const oldOrders=troops.map(u=>u.order),before=troops.map(u=>({x:u.x,y:u.y}));
  for(const [x,y] of [[25.5,60.5],[85.5,65.5],[73.5,45.5]])g.command(ids,x,y,'move');
  assertGoal(troops,73.5,45.5);
  troops.forEach((u,i)=>{assert.notEqual(u.order,oldOrders[i]);assert.equal(u.target,null);});
  advance(g,90);
  troops.forEach((u,i)=>{
    assert.ok(Math.hypot(u.x-before[i].x,u.y-before[i].y)>.3,`Troop ${i} begins obeying the newest order.`);
    assert.ok(u.x>before[i].x+.2,`Troop ${i} advances toward the bridge.`);
  });
  assertGoal(troops,73.5,45.5);assert.equal(g.units.length,320);
});

test('All 320 mixed troops cross a bridge, then obey a new Move back across the river',()=>{
  const {g,troops,ids}=fixture();g.command(ids,73.5,45.5,'move');
  advance(g,2100,()=>troops.every(u=>u.x>62.5));
  assert.ok(troops.every(u=>u.x>62.5),'No soldier remains frozen on the near bank.');
  assertGoal(troops,73.5,45.5);
  const before=troops.map(u=>({x:u.x,y:u.y}));
  g.command(ids,30.5,45.5,'move');assertGoal(troops,30.5,45.5);
  advance(g,150);
  troops.forEach((u,i)=>assert.ok(u.x<before[i].x-.2,`Troop ${i} reverses toward the new destination.`));
  advance(g,2400,()=>troops.every(u=>u.x<54));
  assert.ok(troops.every(u=>u.x<54),'The entire force obeys the return order and crosses back.');
  assertGoal(troops,30.5,45.5);assert.equal(g.units.length,320);
});

test('Infantry keep shoulder room while closing into melee range',()=>{
  const {g}=fixture(0);
  const infantry=Array.from({length:32},(_,i)=>g.addUnit(0,'infantry',26-Math.floor(i/8)*.43,40+(i%8-3.5)*.43));
  const defenders=Array.from({length:10},(_,i)=>g.addUnit(1,'infantry',32,40+(i-4.5)*.43));
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  g.hold(defenders.map(u=>u.id));
  for(const u of [...infantry,...defenders])u.cooldown=1e9;
  g.command(infantry.map(u=>u.id),37,40,'attack','line');
  advance(g,360);
  assert.ok(infantry.filter(u=>defenders.some(foe=>distance(u,foe)<=g.unitRange(u)+.07)).length>=26);
  assert.ok(infantry.filter(u=>infantry.some(ally=>ally!==u&&distance(u,ally)<.35)).length<=3,'Melee pressure should not pack most friendly troops shoulder to shoulder.');
});

test('Expansion matches a full frontier scan with allies, fog and map edges',()=>{
  const g=new Game({mode:'team-conquest',scale:'standard',landscape:'riverlands',enemies:3,fogOfWar:true,seed:881});
  for(const tile of g.tiles)tile.owner=tile.x%7===0?1:tile.y%9===0?0:tile.x%5===2?3:-1;
  g.vision.update(true);
  for(const team of [0,2,1,3])for(const owners of [null,g.vision.ownersFor(team)]){
    const expected=[];
    for(const [i,t] of g.tiles.entries())if(isPassableTile(t)&&(owners?owners[i]:t.owner)!==team&&g.canPlanCapture(t,team,owners))expected.push(i);
    assert.deepEqual(g.expansionFrontier(team,owners).map(p=>p.index),expected);
  }
  const u=g.group(0).find(unit=>unit.type==='infantry');
  g.expand([u.id]);assert.ok(Number.isInteger(u.order.expandTile));
  g.expansionFrontier=()=>assert.fail('A valid assignment needs no frontier scan');
  g.expansionPlanAt=0;g.updateExpansionOrders();
});

console.log(`${checks} large-army movement checks passed.`);
