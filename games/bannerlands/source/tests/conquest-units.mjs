import assert from 'node:assert/strict';
import {Game,HOUSES,UNIT_DEFS,BUILD_DEFS} from '../../core.js';
import {CONQUEST_BUILDINGS,regimentAllowed,regimentForHouse,regimentBuildingForHouse} from '../../regiments.js';
import {placeFormation} from '../../formation-placement.js';

let checks=0;
const test=(name,fn)=>{fn();checks++;console.log('PASS '+name);};
function fixture(sigil='flayed'){
  const g=new Game({landscape:'open',scale:'standard',enemies:2,house:HOUSES.findIndex(h=>h.sigil===sigil),seed:44277});
  g.units=[];g.buildings=[];g.projectiles=[];g.effects=[];g.byId.clear();
  for(const tile of g.tiles){tile.terrain='grass';tile.feature=null;tile.owner=0;}
  for(const s of g.teams){s.count=0;s.cap=1000;s.gold=10000;s.alive=true;s.rally=null;s.aiClock=1e9;}
  g.navigation.invalidate();g.hash.rebuild(g.units);return g;
}
const step=(g,dt)=>{g.time+=dt;g.hash.rebuild(g.units);g.updateUnits(dt);};

test('New regiments and dedicated facilities are exclusive to their requested houses',()=>{
  for(const house of HOUSES){
    const g=fixture(house.sigil),expected=CONQUEST_BUILDINGS[house.sigil];
    for(const type of ['dragon','trebuchet','giant','sharpshooter']){
      assert.equal(regimentAllowed(type,house.sigil),expected?.unit===type);
      assert.equal(g.recruitDetails(type).unlocked,false);
    }
    for(const definition of Object.values(CONQUEST_BUILDINGS)){
      const gold=g.teams[0].gold,built=g.build(definition.type,20.5,20.5);
      assert.equal(built.ok,definition.house===house.sigil);
      assert.equal(g.teams[0].gold,gold-(built.ok?definition.cost:0),'Foreign facilities cannot spend gold.');
    }
    if(!expected)continue;
    assert.equal(regimentForHouse(house.sigil),expected.unit);
    assert.equal(regimentBuildingForHouse(house.sigil),expected.type);
    const b=g.buildings.find(b=>b.type===expected.type);
    assert.equal(g.recruitDetails(expected.unit).unlocked,true);
    if(expected.unit==='dragon'){
      assert.equal(g.recruit('dragon').ok,false,'A paid dragon still requires full incubation.');
      b.spawnTimer=expected.interval;
    }
    assert.equal(g.recruit(expected.unit).ok,true);
    assert.equal(g.units.length,UNIT_DEFS[expected.unit].batch,'Free Folk giants must not receive the mass-infantry batch bonus.');
    b.hp=0;assert.equal(g.recruitDetails(expected.unit).unlocked,false);
  }
});

test('Both player houses queue deployment at their assigned slot and ignore later army moves',()=>{
  for(const house of ['flayed','beacon']){
    const g=fixture(house),engine=g.addUnit(0,'trebuchet',30,30),guard=g.addUnit(0,'infantry',26,30);
    const ids=[engine.id,guard.id];
    g.command(ids,33,30,'move','line');
    const destination={x:engine.order.x,y:engine.order.y};
    assert.equal(g.setTrebuchetDeployment(ids,true,true).ok,true);
    assert.equal(engine.order.setupOnArrival,true);
    g.command(ids,27,30,'move','line');
    assert.equal(guard.order.groupX,27);
    for(let i=0;i<700&&engine.trebuchetState==='packed';i++)step(g,.05);
    assert.equal(engine.trebuchetState,'settingUp');
    assert.ok(Math.hypot(engine.x-destination.x,engine.y-destination.y)<.23);
    const anchor=[engine.x,engine.y];
    guard.x=engine.x;guard.y=engine.y;
    engine.knockVX=7;engine.knockVY=3;engine.knockT=engine.knockDuration=.4;
    g.command(ids,45,42,'move');g.hold(ids);g.retreat(ids);
    for(let i=0;i<200;i++)step(g,.05);
    assert.equal(engine.trebuchetState,'deployed');
    assert.deepEqual([engine.x,engine.y],anchor);
  }
});
test('Take down is available during setup and while setup is queued',()=>{
  const g=fixture('beacon'),u=g.addUnit(0,'trebuchet',30,30);
  g.command([u.id],34,30,'move');
  g.setTrebuchetDeployment([u.id],true,true);
  assert.equal(g.setTrebuchetDeployment([u.id],false).ok,true);
  assert.equal(u.order.setupOnArrival,undefined);
  assert.equal(u.order.mode,'move');
  g.setTrebuchetDeployment([u.id],true);step(g,1);
  assert.equal(g.setTrebuchetDeployment([u.id],false).ok,true);
  step(g,4.9);assert.equal(u.trebuchetState,'takingDown');
  step(g,.1);assert.equal(u.trebuchetState,'packed');
});
test('AI trebuchets still deploy after fifteen stationary seconds',()=>{
  const g=fixture(),u=g.addUnit(1,'trebuchet',30,30);
  g.hold([u.id]);for(let i=0;i<151;i++)step(g,.1);
  assert.equal(u.setupProgress,15);
  g.command([u.id],34,30,'move');step(g,.1);assert.equal(u.setupProgress,0);
});

test('Trebuchets outrange ordinary siege and bombard buildings heavily with a slow reload',()=>{
  const g=fixture('beacon'),engine=g.addUnit(0,'trebuchet',30,30),fort=g.addBuilding(1,'barracks',40,30);
  assert.ok(UNIT_DEFS.trebuchet.range>UNIT_DEFS.siege.range*1.8);
  assert.ok(UNIT_DEFS.trebuchet.rate>UNIT_DEFS.siege.rate*2);
  g.setTrebuchetDeployment([engine.id],true);step(g,10);g.projectiles=[];engine.cooldown=0;g.hash.rebuild(g.units);g.attack(engine,fort);
  const shot=g.projectiles[0];assert.equal(shot.type,'rock');assert.equal(shot.splash,1.7);
  const hp=fort.hp;g.updateProjectiles(shot.duration);assert.ok(hp-fort.hp>=540);
});

test('Catapult and trebuchet earth bursts spawn only where the projectile lands',()=>{
  const g=fixture('beacon'),fort=g.addBuilding(1,'barracks',40,30);
  let catapultLife=0;
  for(const [type,kind] of [['siege','catapult'],['trebuchet','trebuchet']]){
    g.effects=[];
    const engine=g.addUnit(0,type,36,30);
    if(type==='trebuchet'){g.setTrebuchetDeployment([engine.id],true);step(g,10);g.projectiles=[];g.effects=[];}
    g.attack(engine,fort);
    const shot=g.projectiles[0];
    g.updateProjectiles(shot.duration/2);
    assert.equal(g.effects.length,0);
    g.updateProjectiles(shot.duration/2);
    const burst=g.effects.find(effect=>effect.type==='explosion');
    assert.deepEqual([burst.kind,burst.x,burst.y,burst.radius],[kind,fort.x,fort.y,shot.splash]);
    if(kind==='catapult')catapultLife=burst.maxLife;
    else assert.ok(burst.maxLife>catapultLife);
  }
});

test('Bolton trebuchets set up in 10 seconds and take down in 5, with no automatic deployment or fire during transitions',()=>{
  const g=fixture(),engine=g.addUnit(0,'trebuchet',30,30),fort=g.addBuilding(1,'barracks',38,30);
  engine.cooldown=0;
  for(let i=0;i<200;i++)step(g,.1);
  assert.equal(engine.trebuchetState,'packed');
  assert.equal(g.projectiles.length,0);
  g.command([engine.id],34,30,'move');
  assert.equal(g.setTrebuchetDeployment([engine.id],true).ok,true);
  assert.equal(g.setTrebuchetDeployment([engine.id],true).ok,false);
  for(let i=0;i<199;i++)step(g,.05);
  assert.equal(engine.trebuchetState,'settingUp');
  assert.equal(g.projectiles.length,0);
  step(g,.05);
  assert.equal(engine.trebuchetState,'deployed');
  assert.equal(g.projectiles[0].target,fort.id);
  assert.equal(g.setTrebuchetDeployment([engine.id],false).ok,true);
  engine.cooldown=0;
  for(let i=0;i<99;i++)step(g,.05);
  assert.equal(engine.trebuchetState,'takingDown');
  assert.equal(g.projectiles.length,1);
  assert.equal(g.command([engine.id],34,30,'move').ok,false);
  step(g,.05);
  assert.equal(engine.trebuchetState,'packed');
  assert.deepEqual([engine.x,engine.y],[30,30],'Ignored movement orders are never resumed.');
  g.command([engine.id],34,30,'move');
  step(g,.05);
  assert.ok(engine.x>30);
});

test('Bolton trebuchets stay put through mixed movement orders and can fire at a designated target in range',()=>{
  const g=fixture(),engine=g.addUnit(0,'trebuchet',30,30),troop=g.addUnit(0,'infantry',30.35,30);
  const fort=g.addBuilding(1,'barracks',40,30),distant=g.addBuilding(1,'barracks',52,30);
  g.setTrebuchetDeployment([engine.id],true);
  for(let i=0;i<200;i++)step(g,.05);
  const ids=[engine.id,troop.id];
  g.command(ids,35,30,'move','line',{x:1,y:0});assert.equal(troop.order.mode,'move');
  assert.equal(g.advance(ids,'line',{}, {x:35,y:30}).count,1);
  assert.equal(placeFormation(g,ids,{x:35,y:30},UNIT_DEFS).count,1);
  assert.equal(g.expand(ids).ok,true);
  assert.equal(g.attackNearest(ids).count,1);
  assert.equal(g.attackTarget([engine.id],distant.id).ok,false);
  assert.equal(g.attackTarget(ids,fort.id).count,2);
  assert.equal(engine.order.targetId,fort.id);
  g.retreat(ids);assert.equal(troop.order.retreat,true);
  g.idle(ids);
  for(let i=0;i<10;i++)step(g,.05);
  assert.equal(engine.order.mode,'hold');
  assert.deepEqual([engine.x,engine.y],[30,30],'Crowds and mixed orders cannot move a deployed engine.');
});

test('Giants have high health and splash nearby enemies without harming allies',()=>{
  const g=fixture('bone'),giant=g.addUnit(0,'giant',30,30),target=g.addUnit(1,'infantry',31,30),near=g.addUnit(1,'infantry',31.8,30),far=g.addUnit(1,'infantry',34,30),friendly=g.addUnit(0,'infantry',31,30.8),ally=g.addUnit(2,'infantry',31,29.2);
  g.teams[2].alliance=g.teams[0].alliance;
  g.hash.rebuild(g.units);assert.ok(giant.maxHp>UNIT_DEFS.infantry.hp*8);
  const start=[target.hp,near.hp,far.hp,friendly.hp,ally.hp];g.attack(giant,target);
  assert.ok(target.hp<start[0]);assert.ok(near.hp<start[1]);assert.equal(far.hp,start[2]);assert.equal(friendly.hp,start[3]);assert.equal(ally.hp,start[4]);
  assert.ok(start[1]-near.hp<start[0]-target.hp,'The main blow is stronger than its surrounding splash.');
  assert.ok(target.knockVX>0&&near.knockVX>0);assert.equal(far.knockT,0);assert.equal(friendly.knockT,0);assert.equal(ally.knockT,0);
});

test('Giant swings visibly shove surviving main and splash victims away and break cavalry charges',()=>{
  const g=fixture('bone'),giant=g.addUnit(0,'giant',30,30),target=g.addUnit(1,'infantry',31,30),splash=g.addUnit(1,'cavalry',31,30.9),dead=g.addUnit(1,'archer',31,29.5),fort=g.addBuilding(1,'barracks',31,29.2);
  g.teams[1].sigil='lion';
  for(const foe of [target,splash]){foe.hp=foe.maxHp=1000;g.hold([foe.id]);foe.cooldown=1e9;}dead.hp=1;
  splash.charging=true;splash.momentum=1;splash.chargeDir={x:-1,y:0};
  g.hash.rebuild(g.units);g.attack(giant,target);
  assert.ok(target.knockVX>0);assert.ok(splash.knockVX>0&&splash.knockVY>0);assert.equal(splash.charging,false);assert.ok(dead.hp<=0);assert.equal(dead.knockT,0);assert.equal(fort.knockT,undefined);
  const start={x:target.x,y:target.y};giant.x=20;giant.y=20;giant.cooldown=1e9;
  for(let i=0;i<30;i++)step(g,.02);
  assert.ok(target.x-start.x>.75,'The main club hit visibly moves an infantry victim.');
  assert.ok(splash.x>31.2&&splash.y>31,'Splash shoves survivors radially away from the giant.');
});

test('Giant knockback respects defensive resistance, buildings, terrain and exact-overlap positions',()=>{
  const g=fixture('bone'),giant=g.addUnit(0,'giant',31.5,40),victim=g.addUnit(1,'infantry',32.5,40);
  victim.hp=victim.maxHp=1000;victim.cooldown=1e9;g.hold([victim.id]);g.hash.rebuild(g.units);
  g.attack(giant,victim);const ordinary=Math.hypot(victim.knockVX,victim.knockVY);victim.resolveUntil=100;g.attack(giant,victim);assert.ok(Math.hypot(victim.knockVX,victim.knockVY)<ordinary*.7);
  for(let y=0;y<g.H;y++)g.tiles[y*g.W+33].terrain='water';g.navigation.invalidate();giant.x=20;giant.y=20;giant.cooldown=1e9;
  for(let i=0;i<35;i++){step(g,.02);assert.ok(victim.x<33);assert.ok(g.isWalkable(victim.x,victim.y));}
  const fort=g.addBuilding(1,'barracks',20.5,20);g.attack(giant,fort);assert.equal(fort.knockT,undefined,'Buildings are never displaced.');
  const overlap=g.addUnit(1,'infantry',giant.x,giant.y);overlap.hp=1000;g.hash.rebuild(g.units);g.attack(giant,overlap);assert.ok(Number.isFinite(overlap.knockVX)&&Number.isFinite(overlap.knockVY));assert.ok(Math.hypot(overlap.knockVX,overlap.knockVY)>0);
  const shield=g.addUnit(1,'shield_bearer',giant.x+1,giant.y);shield.hp=shield.maxHp=1000;shield.facingX=-1;shield.facingY=0;shield.shieldGuard='guard';g.hash.rebuild(g.units);g.attack(giant,shield);const front=Math.hypot(shield.knockVX,shield.knockVY);shield.facingX=1;g.attack(giant,shield);assert.ok(Math.hypot(shield.knockVX,shield.knockVY)>front*1.7,'A frontal greatshield resists the shove, but its rear does not.');
});

test('A giant attacking a building shoves nearby enemy defenders while the structure stays fixed',()=>{
  const g=fixture('bone'),giant=g.addUnit(0,'giant',29,30),fort=g.addBuilding(1,'barracks',30,30),defender=g.addUnit(1,'infantry',30,30.8),friendly=g.addUnit(0,'infantry',30,29.8);
  defender.hp=defender.maxHp=1000;g.hash.rebuild(g.units);g.attack(giant,fort);
  assert.equal(fort.x,30);assert.equal(fort.y,30);assert.equal(fort.knockT,undefined);assert.ok(defender.knockVX>0&&defender.knockVY>0);assert.equal(friendly.knockT,0);
});

test('Giant Camps muster only one giant per very long production interval and respect supply',()=>{
  const g=fixture('bone'),camp=g.addBuilding(0,'giant_camp',20,20),definition=BUILD_DEFS.giant_camp;
  g.teams[0].farmCount=g.teams[0].connectedFarms=0;
  assert.equal(definition.interval,130);assert.equal(definition.batch,1);
  const delay=definition.interval/g.trainingRate(camp);assert.ok(delay>130);
  g.updateBuildings(delay-.01);assert.equal(g.units.length,0);
  g.updateBuildings(.02);assert.equal(g.units.length,1);assert.equal(g.units[0].type,'giant');
  g.teams[0].cap=1;g.updateBuildings(260);assert.equal(g.units.length,1);
  g.teams[0].cap=2;g.updateBuildings(.01);assert.equal(g.units.length,2);
  assert.equal(camp.spawnTimer,0);
});

test('Paid giants cannot bypass the slow camp muster and share its automatic training cycle',()=>{
  const g=fixture('bone'),camp=g.addBuilding(0,'giant_camp',20,20);
  g.teams[0].farmCount=g.teams[0].connectedFarms=0;
  g.updateBuildings(100);assert.equal(g.units.length,0);
  assert.equal(g.recruit('giant').ok,true);assert.equal(g.units.length,1);assert.equal(camp.spawnTimer,0);
  const gold=g.teams[0].gold;assert.equal(g.recruit('giant').ok,false);assert.equal(g.teams[0].gold,gold);assert.equal(g.recruitDetails('giant').remaining,130);
  g.updateBuildings(129.99);assert.equal(g.units.length,1);assert.equal(g.recruit('giant').ok,false);
  g.updateBuildings(.02);assert.equal(g.units.length,1,'The paid cooldown ends before automatic training without farms.');
  g.updateBuildings(g.productionStatus(camp).remaining+.01);assert.equal(g.units.length,2);assert.equal(g.recruit('giant').ok,false,'An automatic giant also restarts the camp cooldown.');
  const second=g.addBuilding(0,'giant_camp',28,20);assert.equal(g.recruit('giant').ok,true);assert.equal(g.units.length,3);
  assert.equal(second.musterCooldown,130);assert.equal(g.recruit('giant').ok,false,'Each camp keeps its own single-giant muster cadence.');
});

test('Tully sharpshooters shoot beyond archer range but reload much more slowly',()=>{
  const g=fixture('fish'),shooter=g.addUnit(0,'sharpshooter',30,30),target=g.addUnit(1,'infantry',35.8,30);
  shooter.cooldown=0;shooter.seek=0;g.hold([shooter.id]);g.hold([target.id]);target.cooldown=100;
  assert.ok(UNIT_DEFS.sharpshooter.range>UNIT_DEFS.archer.range*1.6);
  assert.ok(UNIT_DEFS.sharpshooter.rate>UNIT_DEFS.archer.rate*2);
  step(g,.2);assert.equal(g.projectiles.length,1);assert.equal(g.projectiles[0].sourceType,'sharpshooter');
  for(let i=0;i<30;i++)step(g,.1);assert.equal(g.projectiles.length,1);
  for(let i=0;i<24;i++)step(g,.1);assert.equal(g.projectiles.length,2);
});

test('Dragonspires incubate for 120 seconds, wait for 50 supply, and share one living dragon',()=>{
  const g=fixture('dragon'),team=g.teams[0],other=g.teams[1];
  team.manpower=40; // This fixture advances training without economic ticks.
  const a=g.addBuilding(0,'dragonspire',24,30),b=g.addBuilding(0,'dragonspire',40,31);
  const archer=g.addUnit(0,'archer',20,20);
  team.cap=50;const gold=team.gold;
  assert.equal(g.recruitDetails('dragon').cost,0);
  assert.equal(g.recruitDetails('dragon').manpowerCost,20);
  assert.equal(g.recruitDetails('dragon').supplyRequired,50);
  assert.equal(g.recruitDetails('shield_bearer').unlocked,false);
  g.updateBuildings(119.9);
  assert.equal(g.units.filter(u=>u.type==='dragon').length,0);
  assert.equal(g.recruit('dragon').ok,false);
  assert.equal(g.spawnBatch(a,'dragon',2),0);
  g.updateBuildings(40);
  assert.deepEqual(g.productionStatus(a),{unit:'dragon',remaining:0,ready:true,blocked:'supply'});
  assert.equal(b.spawnTimer,120);
  g.damage(archer,1e6,{team:other.id});
  g.updateBuildings(.04);
  const dragon=g.byId.get(team.dragonId);
  assert.equal(dragon.type,'dragon');assert.equal(dragon.hp,5400*.85);
  assert.equal(team.manpower,20);
  assert.equal(team.count,50);assert.equal(team.gold,gold);
  assert.equal(g.units.filter(u=>u.type==='dragon'&&u.hp>0).length,1);
  assert.deepEqual(g.productionStatus(b),{unit:'dragon',remaining:120,ready:false,blocked:'unique'});
  const late=g.addBuilding(0,'dragonspire',44,34);g.updateBuildings(240);
  for(const spire of [a,b,late])assert.equal(spire.spawnTimer,0);
  assert.equal(g.recruit('dragon').ok,false);assert.equal(gold,team.gold);
  g.recount();assert.equal(team.count,50,'The periodic census counts dragon supply.');
  g.damage(dragon,1e6,{team:other.id});assert.equal(team.count,0);
  g.updateBuildings(119.99);assert.equal(g.recruit('dragon').ok,false);
  g.updateBuildings(.01);
  assert.ok(g.byId.get(team.dragonId)?.hp>0);assert.notEqual(team.dragonId,dragon.id);
  assert.equal(team.manpower,0);
  assert.equal(team.count,50);assert.equal(gold,team.gold);
});

test('Production timers use effective training rates, stay ready at cap, and reset after spawning',()=>{
  const g=fixture('lion'),team=g.teams[0],hall=g.addBuilding(0,'gilded_guard_hall',30,34);
  const delay=BUILD_DEFS[hall.type].interval/g.trainingRate(hall);
  assert.ok(Math.abs(g.productionStatus(hall).remaining-delay)<1e-8);
  team.cap=team.count;
  g.updateBuildings(delay+20);
  assert.deepEqual(g.productionStatus(hall),{unit:'shield_bearer',remaining:0,ready:true,blocked:'supply'});
  team.cap++;g.updateBuildings(.02);assert.equal(team.count,1);
  assert.ok(Math.abs(g.productionStatus(hall).remaining-delay)<1e-8);
  assert.equal(g.productionStatus(g.addBuilding(0,'tower',22,23)),null);
});

test('A charged Dragonspire gets the first 50 supply freed alongside a waiting infantry company',()=>{
  const g=fixture('dragon'),team=g.teams[0],barracks=g.addBuilding(0,'barracks',30,30);
  team.manpower=21;
  const spire=g.addBuilding(0,'dragonspire',33,34);
  team.cap=0;g.updateBuildings(120);assert.equal(g.productionStatus(spire).ready,true);
  assert.equal(g.productionStatus(barracks).ready,true);
  team.cap=50;g.updateBuildings(.05);
  assert.equal(g.units.length,1);assert.equal(g.units[0].type,'dragon');
  assert.equal(team.count,50);assert.equal(g.productionStatus(barracks).blocked,'supply');
  assert.equal(team.manpower,1);
  team.cap=1;assert.equal(g.recruit('infantry').ok,false);
  g.damage(g.units[0],1e6,{team:1});assert.equal(team.count,0);
  g.updateBuildings(.05);assert.equal(team.count,1);
  assert.equal(g.units.filter(u=>u.hp>0)[0].type,'infantry');
  assert.equal(team.manpower,0);
});

test('Losing a king clears dragon supply, Dragonspire production and the defeated house’s burn damage',()=>{
  const g=new Game({mode:'defend-king',house:HOUSES.findIndex(h=>h.sigil==='dragon'),seed:44277});
  const king=g.kingFor(0),dragon=g.addUnit(0,'dragon',king.x,king.y),team=g.teams[0];
  const spire=g.addBuilding(0,'dragonspire',king.x+1,king.y+1);
  assert.ok(dragon.hp>0);assert.ok(team.count>=50);
  const enemy=g.addUnit(1,'giant',king.x+2,king.y);
  g.dragonBurns=new Map([[enemy.id,{team:0,dps:28,until:5}]]);
  g.addFireZone(0,enemy.x,enemy.y,1.65,5,28);
  g.damage(king,1e6,{team:1});
  assert.equal(team.alive,false);assert.equal(team.count,0);assert.equal(team.dragonId,undefined);
  assert.equal(dragon.hp,0);assert.equal(g.productionStatus(spire),null);
  assert.equal(g.dragonBurns.size,0);assert.equal(g.fireZones.length,0);assert.equal(g.recruit('dragon').ok,false);
  assert.equal(g.spawnBatch(spire,'dragon',1),0);assert.equal(g.addUnit(0,'dragon',king.x,king.y),null);
});

test('Dragon breath hits its target, cone and splash rim; surviving enemies continue burning after moving',()=>{
  const g=fixture('dragon');
  for(const tile of g.tiles)tile.height=0;
  const dragon=g.addUnit(0,'dragon',30,30),victim=g.addUnit(1,'giant',35,30);
  const cone=g.addUnit(1,'giant',33,30.45),rim=g.addUnit(1,'giant',35.8,30);
  const behind=g.addUnit(1,'giant',28,30),outside=g.addUnit(1,'giant',32,33);
  const friend=g.addUnit(0,'giant',34,30),fort=g.addBuilding(1,'barracks',34,30.1);
  const hp=victim.hp;
  dragon.facingX=1;dragon.facingY=0;g.hash.rebuild(g.units);
  g.attack(dragon,victim);
  assert.equal(dragon.attackVisual.action,'dragonBreath');assert.equal(g.projectiles.length,0);
  assert.equal(dragon.attackVisual.distance,5);
  assert.ok(victim.hp<hp&&cone.hp<hp&&rim.hp<hp&&fort.hp<fort.maxHp);
  assert.equal(friend.hp,hp);assert.equal(behind.hp,hp);assert.equal(outside.hp,hp);
  assert.equal(g.fireZones.length,1);assert.equal(g.fireZones[0].life,5);
  cone.x=15;cone.y=15;g.hash.rebuild(g.units);
  const after=cone.hp,afterVictim=victim.hp;
  g.time+=1;g.updateHouseEffects(1);
  assert.ok(cone.hp<after,'Ignited enemies burn when they leave the scorch mark.');
  assert.ok(Math.abs((after-cone.hp)-(afterVictim-victim.hp))<1e-6,'Ground and attached fire cannot double-tick.');
  g.time+=6;const finalHP=cone.hp;g.updateHouseEffects(6);
  assert.equal(cone.hp,finalHP);assert.equal(friend.hp,hp);
});

test('Dragonfire alerts nearby expanders without repeating an army range scan for every burning soldier',()=>{
  const g=fixture('dragon'),dragon=g.addUnit(0,'dragon',30,30);
  const front=Array.from({length:64},(_,i)=>g.addUnit(1,'infantry',34.65+i%8*.1,29.65+Math.floor(i/8)*.1));
  const rear=Array.from({length:400},(_,i)=>g.addUnit(1,'infantry',70+i%20*.5,30+Math.floor(i/20)*.5));
  const shooter=g.addUnit(1,'sharpshooter',44,30),foot=g.addUnit(1,'infantry',44,30);
  const force=[...front,...rear,shooter,foot];
  assert.ok(g.expand(force.map(u=>u.id)).ok);
  const orders=force.map(u=>u.order),range=g.aggroRange.bind(g);
  let queries=0;
  g.aggroRange=u=>{queries++;return range(u);};
  dragon.attackVisual={at:0};g.hash.rebuild(g.units);g.breatheFire(dragon,front[36],10);
  assert.equal(g.dragonBurns.size,front.length);
  assert.ok(front.every(u=>u.order.defending));
  assert.ok(!shooter.order.defending&&!foot.order.defending,'The initial hit rallies around the visible attacker.');
  assert.ok(queries<=2*force.length,'The entire cone should share one scan.');
  queries=0;g.time+=1/30;g.updateHouseEffects(1/30);
  assert.ok(queries<=2*force.length,'All lingering fire should share one scan per tick.');
  assert.ok(shooter.order.defending&&!foot.order.defending,'Local burns use each responder’s own range around the victim.');
  assert.ok(rear.every(u=>!u.order.defending));
  rear[0].x=41;g.hash.rebuild(g.units);g.time+=1/30;g.updateHouseEffects(1/30);
  assert.ok(rear[0].order.defending,'A new arrival must be eligible on the next tick.');
  assert.ok(force.every((u,i)=>u.order===orders[i]));
});

test('Dragonfire scatters both flanks, interrupts a charge and leaves held slots intact',()=>{
  const g=fixture('dragon'),dragon=g.addUnit(0,'dragon',30,30);
  const left=g.addUnit(1,'infantry',34,29.4),right=g.addUnit(1,'infantry',34,30.6);
  const horse=g.addUnit(1,'cavalry',33,30),target=g.addUnit(1,'archer',35,30);
  g.hold([left.id,right.id,dragon.id]);
  const slot=left.order;left.order.facingX=-1;left.order.facingY=0;
  horse.charging=true;horse.momentum=1;
  dragon.facingX=1;dragon.facingY=0;g.hash.rebuild(g.units);
  g.attack(dragon,target);
  assert.equal(horse.charging,false);
  for(const u of [left,right,horse,target]){
    assert.ok(u.dragonPanicUntil>g.time+1&&u.hp>0);
    assert.ok(g.dragonBurns.has(u.id));
  }
  const hp=dragon.hp;g.attack(target,dragon);
  assert.equal(dragon.hp,hp,'A fleeing archer must not attack.');
  for(let i=0;i<20;i++){step(g,1/30);g.updateHouseEffects(1/30);}
  assert.ok(left.y<29.05&&right.y>30.95);
  assert.equal(left.order,slot);
  assert.equal(slot.mode,'hold');
  assert.ok(target.hp>0&&Math.hypot(target.x-35,target.y-30)>.5);
  for(let i=0;i<36;i++){step(g,1/30);g.updateHouseEffects(1/30);}
  assert.ok(target.hp<=0,'Escaping the impact point does not erase the rest of the original hit.');
});

test('Survivors recover, follow their latest command, and never panic twice from the same fire',()=>{
  const g=fixture('dragon'),dragon=g.addUnit(0,'dragon',30,30),guard=g.addUnit(1,'shield_bearer',35,30);
  g.hold([guard.id,dragon.id]);dragon.cooldown=30;dragon.attackVisual={at:0};
  g.hash.rebuild(g.units);g.breatheFire(dragon,guard,8);
  const first=guard.dragonPanicUntil;
  for(let i=0;i<12;i++){step(g,1/30);g.updateHouseEffects(1/30);}
  assert.equal(guard.shieldGuard,'disrupted');
  g.command([guard.id],43,30,'move');const latest=guard.order;
  g.breatheFire(dragon,guard,8);
  assert.equal(guard.dragonPanicUntil,first);
  for(let i=0;i<96;i++){step(g,1/30);g.updateHouseEffects(1/30);}
  assert.equal(guard.order,latest);assert.equal(guard.order.mode,'move');
  assert.ok(guard.dragonPanicUntil<g.time&&guard.hp>0&&guard.vx>.5);
  assert.ok(g.dragonBurns.get(guard.id).until>g.time);
});

test('Only the remaining dragon scorch ignites new arrivals and wall crews stay on station',()=>{
  const g=fixture('dragon'),dragon=g.addUnit(0,'dragon',30,30),tower=g.addBuilding(1,'tower',35,30);
  const post=g.addUnit(1,'infantry',34,30),engine=g.addUnit(1,'trebuchet',34.7,30.4);
  post.onWall=tower.id;engine.trebuchetState='deployed';
  g.hash.rebuild(g.units);dragon.attackVisual={at:0};
  g.breatheFire(dragon,tower,10);
  for(const u of [tower,post,engine]){
    assert.ok(g.dragonBurns.has(u.id));assert.equal(u.dragonPanicUntil,undefined);
  }
  const late=g.addUnit(1,'infantry',35,31),ally=g.addUnit(0,'infantry',35,29.5);
  const normal=g.addUnit(1,'infantry',42,34);
  g.addFireZone(0,42,34,1,4,9);
  g.hash.rebuild(g.units);g.time+=.25;g.updateHouseEffects(.25);
  assert.equal(g.dragonBurns.get(late.id).until,5);
  assert.equal(late.hp,late.maxHp-7,'No stacking with the original dragon zone.');
  assert.equal(ally.hp,ally.maxHp);
  assert.ok(normal.hp<normal.maxHp&&!g.dragonBurns.has(normal.id));
  late.x=38;g.hash.rebuild(g.units);g.time+=.25;g.updateHouseEffects(.25);
  assert.equal(late.hp,late.maxHp-14);
  g.eliminate(0);assert.ok(!(late.dragonPanicUntil>g.time));assert.equal(g.dragonBurns.size,0);
});

test('A fire panic cannot cross a river, and its heat surge conserves the original damage',()=>{
  const g=fixture('dragon'),dragon=g.addUnit(0,'dragon',30,30),guard=g.addUnit(1,'lance_champion',35,30);
  for(const tile of g.tiles)if(tile.y===31||tile.y===29)tile.terrain='water';
  g.navigation.invalidate();
  g.hold([guard.id,dragon.id]);dragon.cooldown=30;dragon.attackVisual={at:0};
  g.hash.rebuild(g.units);g.breatheFire(dragon,guard,150);
  for(let i=0;i<60;i++){
    step(g,1/30);g.updateHouseEffects(1/30);
    assert.ok(g.navigation.isClearPoint(guard.x,guard.y,guard.radius));
    assert.equal(Math.floor(guard.y),30);
  }
  assert.ok(Math.abs(guard.maxHp-guard.hp-150-56)<.001);
});

test('A dragon heat surge keeps the initial protection and triggers one guard reaction',()=>{
  const g=fixture('dragon'),dragon=g.addUnit(0,'dragon',30,30),victim=g.addUnit(1,'lance_champion',35,30);
  const warden=g.addUnit(1,'bridge_warden',36.72,30);
  g.hold([warden.id]);g.hash.rebuild(g.units);dragon.attackVisual={at:0};
  const raw=190,initial=g.stats.specialistProcs||0;
  g.breatheFire(dragon,victim,raw);
  assert.equal(g.stats.specialistProcs,initial+1);
  for(let i=0;i<60;i++){g.time+=1/30;g.updateHouseEffects(1/30);}
  assert.equal(g.stats.specialistProcs,initial+1);
  assert.ok(Math.abs(victim.maxHp-victim.hp-raw*.85-56)<.001);
});

test('Old Targaryen guards become swordsmen and their foundries start fresh Dragonspire incubations',()=>{
  const g=fixture('dragon'),guard=g.addUnit(0,'shield_bearer',30,30),spire=g.addBuilding(0,'dragonspire',31,27);
  guard.hp=guard.maxHp/2;g.command([guard.id],34,30,'move');
  const oldOrder=guard.order;
  spire.type='dragonshield_foundry';spire.maxHp=1150;spire.hp=575;spire.spawnTimer=31;
  g.migrateLegacyRegiments();g.migrateLegacyRegiments();
  assert.equal(guard.type,'infantry');assert.equal(guard.hp,guard.maxHp/2);assert.equal(guard.order,oldOrder);
  assert.equal(spire.type,'dragonspire');assert.equal(spire.hp,1200);assert.equal(spire.spawnTimer,0);
  assert.equal(g.productionStatus(spire).remaining,120);
});

console.log(`${checks} conquest regiment checks passed.`);
