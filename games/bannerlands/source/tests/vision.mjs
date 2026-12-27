import assert from 'node:assert/strict';
import {Game} from '../../core.js';
import {forestDepth} from '../../lands.js';
import {snapshotWorld} from '../../multiplayer/snapshot.js';
import {WarVision} from '../../vision.js';

let cases=0;
const test=(name,fn)=>{fn();cases++;console.log('PASS '+name);};
function fixture(config={}){
  const g=new Game({fogOfWar:true,landscape:'open',scale:'standard',enemies:3,seed:44277,...config});
  g.units=[];g.buildings=[];g.castles=[];g.byId.clear();g.projectiles=[];g.effects=[];
  for(const t of g.tiles){t.terrain='grass';t.feature=null;t.owner=-1;t.claim=-1;t.capture=0;}
  for(const s of g.teams){s.alive=true;s.count=0;s.cap=1000;s.aiClock=1e9;s.gold=10000;}
  g.navigation.invalidate();g.hash.rebuild(g.units);g.vision=new WarVision(g);return g;
}
const refresh=g=>{g.hash.rebuild(g.units);g.vision.update(true);};

test('Woodland ambushes work against a player or a bot and firing reveals only a location',()=>{
  for(const team of [0,1]){
    const g=fixture(),shooter=g.addUnit(team,'archer',24.5,20.5),victim=g.addUnit(1-team,'archer',21.5,20.5);
    assert.equal(g.isHuman(1),false);
    refresh(g);
    assert.ok(g.isVisibleTo(victim.team,shooter));
    const tile=g.tileAt(shooter.x,shooter.y);
    tile.terrain='forest';refresh(g);
    assert.equal(forestDepth(g,tile),1);
    assert.ok(g.isVisibleTo(victim.team,shooter),'Sparse trees still allow a three-tile sighting');
    victim.x=20.5;refresh(g);assert.ok(!g.isVisibleTo(victim.team,shooter));
    victim.x=21.5;
    for(let y=19;y<=21;y++)for(let x=23;x<=26;x++)g.tileAt(x,y).terrain='forest';
    refresh(g);
    assert.equal(forestDepth(g,tile),2);
    assert.ok(g.isVisibleTo(team,victim));assert.ok(!g.isVisibleTo(victim.team,shooter));
    assert.ok(!g.knownUnits(victim.team).includes(shooter));
    assert.equal(g.findTarget(victim),null);
    assert.equal(g.attackTarget([victim.id],shooter.id).ok,false);
    assert.ok(!snapshotWorld(g,victim.team,{initial:true}).units.some(u=>u.id===shooter.id));
    g.attack(shooter,victim);assert.equal(g.projectiles.length,1);g.time=.25;g.vision.update();
    assert.ok(g.isVisibleTo(victim.team,shooter));assert.ok(!g.isVisibleTo(2,shooter));
    assert.equal(g.attackTarget([victim.id],shooter.id).ok,true);
    shooter.x=25.5;g.time=.5;g.vision.update();
    assert.ok(g.isVisibleTo(victim.team,tile));assert.ok(!g.isVisibleTo(victim.team,shooter));
    g.updateUnits(.01);assert.equal(victim.target,null);
    g.time=2;g.vision.update();assert.ok(!g.isVisibleTo(victim.team,tile));
    victim.x=23.5;victim.y=20.5;refresh(g);assert.ok(g.isVisibleTo(victim.team,shooter));
  }
});

test('Fog is optional and disabled games retain complete combat and structure knowledge',()=>{
  const g=fixture({fogOfWar:false}),u=g.addUnit(1,'infantry',70.5,70.5),b=g.addBuilding(1,'keep',75.5,75.5);
  assert.equal(g.isVisibleTo(0,u),true);assert.ok(g.knownUnits(0).includes(u));assert.ok(g.knownBuildings(0).includes(b));assert.equal(g.vision.gridFor(0),null);
});

test('Shared territory scan respects all 16 observers, owner knowledge, event order and lapsed sight',()=>{
  const g=fixture({enemies:15}),all=g.teams.map(s=>g.addUnit(s.id,'infantry',28.5,30.5));
  const first=30*g.W+28,second=first+1,remote=65*g.W+70;
  g.tiles[first].owner=1;g.tiles[second].owner=2;g.tiles[remote].owner=15;
  refresh(g);
  for(const u of all){
    const d=g.vision.dataFor(u.team);
    assert.equal(d.owners[remote],u.team===15?15:-1);
    assert.equal(d.current[remote],0);
    assert.equal(d.owners[first],1);assert.equal(d.owners[second],2);
  }
  g.tiles[first].owner=15;g.tiles[second].owner=3;
  all[0].x=50.5;g.time++;refresh(g);
  for(const u of all){
    const d=g.vision.dataFor(u.team);
    assert.equal(d.owners[first],u.team?15:1);
    assert.equal(d.territoryCounts[15],u.team===15?2:u.team?1:0);
    assert.deepEqual(d.campaignEvents.map(e=>e.team),u.team?[15,3]:[]);
  }
});

test('Each sighting is recorded once and diverges independently when an observer leaves',()=>{
  const g=fixture({enemies:15});
  const spotters=g.teams.slice(0,15).map(s=>g.addUnit(s.id,'cavalry',28.5,30.5));
  const target=g.addUnit(15,'archer',29.5,30.5),tower=g.addBuilding(15,'tower',30.5,30.5);
  refresh(g);
  const intel=g.vision.dataFor(0),report=intel.units.get(target.id),fort=intel.buildings.get(tower.id);
  assert.ok(Object.isFrozen(report)&&Object.isFrozen(fort));
  for(const scout of spotters){
    assert.equal(g.vision.dataFor(scout.team).units.get(target.id),report);
    assert.equal(g.vision.dataFor(scout.team).buildings.get(tower.id),fort);
  }
  assert.ok(!g.vision.dataFor(15).units.has(target.id));
  spotters[0].x=75;target.x+=1;tower.hp-=150;g.time++;refresh(g);
  assert.equal(intel.units.get(target.id).x,29.5);
  assert.equal(intel.buildings.get(tower.id).hp,tower.maxHp);
  assert.equal(g.vision.dataFor(1).units.get(target.id).x,target.x);
  assert.equal(g.vision.dataFor(1).buildings.get(tower.id).hp,tower.hp);
  assert.ok(!g.knownUnits(0).includes(target));
});

test('Factions only see enemies inside their own sight and cavalry scouts see farther',()=>{
  const g=fixture(),foot=g.addUnit(0,'infantry',20.5,20.5),enemy=g.addUnit(1,'infantry',27.5,20.5);refresh(g);
  assert.equal(g.isVisibleTo(0,enemy),false);assert.equal(g.isVisibleTo(1,foot),false);assert.equal(g.knownUnits(0).some(u=>u.id===enemy.id),false);
  const scout=g.addUnit(0,'cavalry',20.5,20.5);refresh(g);assert.equal(g.isVisibleTo(0,enemy),true);assert.equal(g.isVisibleTo(1,scout),false);
  scout.hp=0;refresh(g);assert.equal(g.isVisibleTo(0,enemy),false,'Dead scouts provide no vision.');
});

test('Allied houses share sight without sharing it with opposing alliances',()=>{
  const g=fixture({mode:'team-conquest'}),ally=g.addUnit(1,'cavalry',45.5,40.5),enemy=g.addUnit(2,'infantry',52.5,40.5);refresh(g);
  assert.equal(g.isVisibleTo(0,enemy),true);assert.equal(g.isVisibleTo(3,ally),false);assert.equal(g.vision.gridFor(0),g.vision.gridFor(1));assert.notEqual(g.vision.gridFor(0),g.vision.gridFor(2));
});

test('Watchtowers reveal a broad frontier and each tower level expands its sight',()=>{
  const g=fixture(),tower=g.addBuilding(0,'tower',20.5,20.5),enemy=g.addUnit(1,'infantry',34.5,20.5);refresh(g);
  assert.equal(g.vision.sightRadius(tower),12);assert.equal(g.isVisibleTo(0,enemy),false);
  tower.level=2;refresh(g);assert.equal(g.vision.sightRadius(tower),15);assert.equal(g.isVisibleTo(0,enemy),true);
  enemy.x=37.5;tower.level=3;refresh(g);assert.equal(g.vision.sightRadius(tower),18);assert.equal(g.isVisibleTo(0,enemy),true);
  tower.hp=0;refresh(g);assert.equal(g.isVisibleTo(0,enemy),false);
});

test('Unseen new buildings and castle sites are unknown until scouting reaches them',()=>{
  const g=fixture(),scout=g.addUnit(0,'cavalry',20.5,20.5),enemy=g.addBuilding(1,'keep',50.5,45.5),ruin=g.createCastleSite({x:60.5,y:45.5});refresh(g);
  assert.equal(g.knownBuildings(0).some(b=>b.id===enemy.id),false);assert.equal(g.knownCastleSites(0).some(s=>s.id===ruin.id),false);
  scout.x=55.5;scout.y=45.5;refresh(g);assert.ok(g.knownBuildings(0).some(b=>b.id===enemy.id));assert.ok(g.knownCastleSites(0).some(s=>s.id===ruin.id));
});

test('Last-seen buildings freeze health, level and ownership until the location is revisited',()=>{
  const g=fixture(),scout=g.addUnit(0,'cavalry',30.5,30.5),enemy=g.addBuilding(1,'tower',35.5,30.5);enemy.hp=800;refresh(g);
  assert.equal(g.knownBuildings(0).find(b=>b.id===enemy.id),enemy);scout.x=10.5;scout.y=10.5;g.time=1;refresh(g);
  enemy.hp=200;enemy.level=3;enemy.team=2;g.time=2;refresh(g);
  const memory=g.knownBuildings(0).find(b=>b.id===enemy.id);assert.equal(memory.remembered,true);assert.equal(memory.hp,800);assert.equal(memory.level,1);assert.equal(memory.team,1);assert.equal(memory.lastSeen,0);assert.ok(Object.isFrozen(memory));
  scout.x=30.5;scout.y=30.5;refresh(g);const current=g.knownBuildings(0).find(b=>b.id===enemy.id);assert.equal(current,enemy);assert.equal(current.team,2);assert.equal(current.level,3);
});

test('A building destroyed out of sight remains a ghost until rescout confirms its absence',()=>{
  const g=fixture(),scout=g.addUnit(0,'cavalry',30.5,30.5),enemy=g.addBuilding(1,'tower',35.5,30.5);refresh(g);
  scout.x=10.5;scout.y=10.5;g.time=1;refresh(g);enemy.hp=0;g.buildings=g.buildings.filter(b=>b.hp>0);g.byId.delete(enemy.id);g.time=2;refresh(g);
  assert.equal(g.knownBuildings(0).find(b=>b.id===enemy.id).hp,enemy.maxHp,'Hidden destruction cannot update the remembered picture.');
  scout.x=30.5;scout.y=30.5;refresh(g);assert.equal(g.knownBuildings(0).some(b=>b.id===enemy.id),false);
});

test('Castle capture state and territorial ownership remain deliberately stale outside sight',()=>{
  const g=fixture(),scout=g.addUnit(0,'cavalry',30.5,30.5),site=g.createCastleSite({x:35.5,y:30.5}),tile=g.tileAt(35.5,31.5);tile.owner=1;refresh(g);
  scout.x=10.5;scout.y=10.5;g.time=1;refresh(g);site.team=2;site.ruined=false;site.progress[1]=30;tile.owner=2;g.time=2;refresh(g);
  const memory=g.knownCastleSites(0).find(s=>s.id===site.id);assert.equal(memory.ruined,true);assert.equal(memory.team,-1);assert.equal(memory.progress[1],0);assert.equal(g.vision.ownersFor(0)[tile.y*g.W+tile.x],1);
  scout.x=30.5;scout.y=30.5;refresh(g);assert.equal(g.knownCastleSites(0).find(s=>s.id===site.id).team,2);assert.equal(g.vision.ownersFor(0)[tile.y*g.W+tile.x],2);
});

test('Troops cannot acquire or fire at hidden targets and drop enemies that leave sight',()=>{
  const g=fixture(),siege=g.addUnit(0,'trebuchet',20.5,20.5),enemy=g.addUnit(1,'infantry',29.5,20.5);g.hold([siege.id]);siege.trebuchetState='deployed';siege.cooldown=0;refresh(g);
  assert.equal(g.findTarget(siege),null);g.attack(siege,enemy);assert.equal(g.projectiles.length,0);
  const scout=g.addUnit(0,'cavalry',24.5,20.5);refresh(g);assert.equal(g.findTarget(siege),enemy);g.attack(siege,enemy);assert.equal(g.projectiles.length,1);
  siege.target=enemy;scout.hp=0;g.time=1;refresh(g);g.updateUnits(.01);assert.equal(siege.target,null);assert.equal(g.projectiles.length,1,'Already launched attacks may finish, but no new hidden shot is launched.');
});

test('Nearest-enemy commands use visible armies and remembered structures without tracking hidden motion',()=>{
  const g=fixture(),horse=g.addUnit(0,'cavalry',20.5,20.5),enemy=g.addUnit(1,'infantry',60.5,20.5),b=g.addBuilding(1,'barracks',28.5,20.5);refresh(g);
  horse.x=10.5;g.time=1;refresh(g);const remembered=g.knownBuildings(0).find(e=>e.id===b.id);assert.ok(remembered.remembered);
  const result=g.attackNearest([horse.id]);assert.equal(result.ok,true);assert.equal(horse.order.groupX,b.x);assert.equal(horse.target,null);
  const empty=fixture(),u=empty.addUnit(0,'cavalry',20.5,20.5);empty.addUnit(1,'infantry',60.5,20.5);refresh(empty);assert.equal(empty.attackNearest([u.id]).ok,false);
  assert.equal(enemy.x,60.5);
});

test('Visibility refresh is bounded and preserves explored terrain after scouts leave',()=>{
  const g=fixture(),scout=g.addUnit(0,'cavalry',30.5,30.5);refresh(g);const index=30*g.W+30,revision=g.vision.revision;
  scout.x=60.5;g.time=.1;g.vision.update();assert.equal(g.vision.revision,revision);g.time=.21;g.vision.update();assert.equal(g.vision.revision,revision+1);assert.equal(g.vision.gridFor(0)[index],0);assert.equal(g.vision.exploredFor(0)[index],1);
});

test('Firestorm cannot find or rank hidden enemy groups beyond the selected army sight',()=>{
  const g=fixture({house:2}),soldier=g.addUnit(0,'infantry',30.5,30.5),enemy=g.addUnit(1,'infantry',37.5,30.5);refresh(g);
  const status=g.powerStatus(0);assert.equal(status.name,'Firestorm');assert.equal(g.useHousePower([soldier.id]).ok,false);assert.equal(g.fireZones.length,0);assert.equal(g.teams[0].powerReadyAt,0);
  const scout=g.addUnit(0,'cavalry',32.5,30.5);refresh(g);assert.equal(g.isVisibleTo(0,enemy),true);assert.equal(g.useHousePower([soldier.id]).ok,true);assert.equal(g.fireZones.length,1);assert.equal(g.fireZones[0].x,enemy.x);assert.equal(g.fireZones[0].y,enemy.y);
  assert.ok(scout.hp>0);
});

console.log(`${cases} vision and intelligence checks passed.`);
