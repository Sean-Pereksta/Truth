import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../../core.js';
import {isSailing,riverSpeed} from '../../river-crossing.js';

function river(horizontal=false,feature='bridge'){
  const g=new Game({house:11,scale:'standard',enemies:1,humanTeams:[0,1],landscape:'open',fogOfWar:false});
  g.units=[];g.buildings=[];g.standards=[];g.objectives=[];g.castles=[];g.farms=[];g.byId.clear();
  for(const team of g.teams){team.count=0;team.companies=[];}
  for(const t of g.tiles){
    const bank=horizontal?t.y:t.x,side=horizontal?t.x:t.y,water=bank>=49&&bank<=51;
    t.terrain=water||t.x===0||t.y===0||t.x===g.W-1||t.y===g.H-1?'water':'grass';
    t.feature=water&&side===43?feature:null;t.owner=-1;
  }
  g.navigation.invalidate();
  return g;
}
function tick(g,n){
  const dt=.05;
  for(let i=0;i<n;i++){
    g.time+=dt;g.navigation.beginUpdate();g.hash.rebuild(g.units);
    g.updateUnits(dt);g.updateProjectiles(dt);g.updateHouseEffects(dt);
  }
}

test('Water orders launch only Rangers, from their own bank on each side',()=>{
  const g=river();
  const a=g.addUnit(0,'river_ranger',42.5,50.5),b=g.addUnit(0,'river_ranger',59.5,50.5);
  const s=g.addUnit(0,'infantry',42,55);
  assert.equal(riverSpeed(g,a),1);
  assert.equal(riverSpeed(g,{...a,x:48}),1.25);
  assert.equal(riverSpeed(g,{...a,x:1.5}),1);
  assert.equal(g.command([a.id,b.id,s.id],50.5,50.5,'move').count,2);
  assert(!s.canoe);assert.equal(a.canoe.from.x,48.5);assert.equal(b.canoe.from.x,52.5);
  tick(g,100);
  assert.equal(a.canoe.phase,'building');assert.equal(b.canoe.phase,'building');
  tick(g,180);assert(isSailing(a)&&isSailing(b));
  a.knockT=1;a.knockVX=80;a.knockVY=80;tick(g,2);
  assert.equal(a.knockT,0);assert.equal(a.y,50.5);
  tick(g,40);assert(a.x>52&&b.x<49&&!a.canoe&&!b.canoe);
});

test('Ten seconds on the bank, cancel on land and defer new orders afloat',()=>{
  const g=river(true,'ford'),a=g.addUnit(0,'river_ranger',50.5,52.5);
  g.command([a.id],50,50,'move');tick(g,199);
  assert.equal(a.canoe.phase,'building');
  tick(g,1);assert(isSailing(a));
  g.command([a.id],51,45,'move');tick(g,180);
  assert(!a.canoe&&a.y<46);
  g.command([a.id],50,50,'move');tick(g,2);g.hold([a.id]);tick(g,1);assert(!a.canoe);
  g.command([a.id],50,50,'move');tick(g,70);assert.equal(a.canoe.phase,'building');
  g.command([a.id],50,40,'move');tick(g,1);assert(!a.canoe);
});

test('Bridges and fords use land orders, map edges and blocked banks reject launches',()=>{
  for(const kind of ['bridge','ford']){
    const g=river(false,kind),a=g.addUnit(0,'river_ranger',47,43.5);
    g.command([a.id],50.5,43.5,'move');tick(g,60);
    assert(!a.canoe&&a.x>49);
    assert.equal(g.command([a.id],0,50,'move').ok,false);
    g.fortObstacles=new Map();
    for(let y=46;y<=54;y++)g.fortObstacles.set(y*g.W+52,{type:'wall',team:1});
    g.navigation.invalidate();
    assert.equal(g.command([a.id],50,50,'move').ok,false);
    assert(!a.canoe);
  }
});

test('A new fort cancels construction or turns a boat back before landing',()=>{
  for(const steps of [100,210]){
    const g=river(),a=g.addUnit(0,'river_ranger',48.5,50.5);
    g.command([a.id],50,50,'move');tick(g,steps);
    assert.equal(isSailing(a),steps>200);
    g.fortObstacles=new Map([[50*g.W+52,{type:'wall',team:1}]]);
    g.navigation.invalidate();tick(g,80);
    assert(!a.canoe&&a.x<49&&g.isWalkable(a.x,a.y));
  }
});

test('A 36-Ranger selection launches in waves without changing terrain or stranding units',()=>{
  const g=river(),units=Array.from({length:36},(_,i)=>g.addUnit(0,'river_ranger',42+i%6,48+Math.floor(i/6)));
  assert.equal(g.command(units.map(u=>u.id),50,50,'move').count,units.length);
  tick(g,1400);
  assert(units.every(u=>u.x>52&&!u.canoe&&g.isWalkable(u.x,u.y)));
  assert(!g.isWalkable(50,50));
});
