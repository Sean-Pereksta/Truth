import assert from 'node:assert/strict';
import {Game,HOUSES,UNIT_DEFS,BUILD_DEFS,houseRoster,houseBuildings} from '../../core.js';
import {FREE_FOLK,REGIMENT_SCHEMA,houseCanBuild,houseCanRecruit} from '../../regiments.js';
import {SIEGE_TRAIN} from '../../siege.js';

const bone=HOUSES.findIndex(h=>h.sigil==='bone');
const campaign=(options={})=>new Game({house:bone,enemies:1,landscape:'open',scale:'standard',seed:44277,...options});
const roster=['freefolk_spear','freefolk_slinger','freefolk_archer','giant'];
const structures=['spear_camp','range','tower','warband_camp','giant_camp'];
const counts=units=>Object.fromEntries(Object.entries(Object.groupBy(units,u=>u.type)).map(([type,list])=>[type,list.length]));

assert.deepEqual(houseRoster('bone'),roster);
assert.deepEqual(houseBuildings('bone'),structures);
assert.deepEqual(FREE_FOLK,roster);
assert.ok(UNIT_DEFS.freefolk_spear.speed>UNIT_DEFS.infantry.speed);
assert.ok(UNIT_DEFS.freefolk_spear.hp<UNIT_DEFS.infantry.hp);
assert.ok(UNIT_DEFS.freefolk_spear.damage<UNIT_DEFS.infantry.damage);
assert.ok(UNIT_DEFS.freefolk_spear.spearWeapon&&!UNIT_DEFS.freefolk_spear.shieldType);
assert.ok(UNIT_DEFS.freefolk_archer.range>UNIT_DEFS.freefolk_slinger.range);
assert.ok(UNIT_DEFS.freefolk_slinger.speed>UNIT_DEFS.archer.speed);
assert.ok(UNIT_DEFS.freefolk_archer.speed>UNIT_DEFS.archer.speed);
for(const {sigil} of HOUSES){
  if(sigil==='bone')continue;
  for(const type of roster)assert.equal(houseCanRecruit(type,sigil),false);
  assert.equal(houseCanBuild('spear_camp',sigil),false);
  assert.ok(!houseBuildings(sigil).includes('spear_camp'));
  assert.ok(houseBuildings(sigil).length>structures.length);
  assert.ok(houseRoster(sigil).every(type=>!roster.includes(type)));
}
console.log('PASS Free Folk own a compact, lightly armed, faster roster.');

{
  const g=campaign(),s=g.teams[0];
  assert.deepEqual(counts(g.group(0)),{hero:1,freefolk_spear:38,freefolk_slinger:16,freefolk_archer:15});
  const posts=g.buildings.filter(b=>b.team===0);
  assert.deepEqual(posts.map(b=>b.type),['keep','warband_camp','range','spear_camp']);
  assert.deepEqual(posts.map(b=>g.productionStatus(b).unit),[...roster.slice(0,3),'freefolk_spear']);
  s.gold=10000;s.manpower=100;
  for(const type of ['infantry','cavalry','archer','siege','lance_champion','freefolk_berserker',...Object.keys(SIEGE_TRAIN)]){
    assert.equal(g.recruit(type).ok,false,type);
    assert.equal(houseCanRecruit(type,'bone'),false,type);
    assert.equal(g.spawnBatch(posts[0],type,1),0,type);
  }
  for(const type of ['barracks','stables','workshop']){
    assert.equal(houseCanBuild(type,'bone'),false);
    assert.equal(g.build(type,posts[0].x,posts[0].y).ok,false);
  }
  assert.equal(s.gold,10000);assert.equal(s.manpower,100);
  for(const type of roster.slice(0,3)){
    const before=g.units.length,manpower=s.manpower,n=UNIT_DEFS[type].batch+2;
    assert.equal(g.recruit(type).ok,true,type);
    assert.deepEqual(counts(g.units.slice(before)),{[type]:n});
    assert.equal(s.manpower,manpower-n);
    assert.equal(g.recruitDetails(type,1).unlocked,false);
  }
  const before=g.units.length;
  posts[0].cityLevel=5;
  for(const b of posts)b.spawnTimer=BUILD_DEFS[b.type].interval;
  g.updateBuildings(.01);
  assert.deepEqual(counts(g.units.slice(before)),{freefolk_spear:7,freefolk_slinger:6,freefolk_archer:6});
  const limit=g.units.length;
  assert.equal(g.useHousePower([],0).ok,true);
  assert.deepEqual(counts(g.units.slice(limit)),{freefolk_spear:20});
  posts[1].hp=0;posts[0].cityLevel=2;
  assert.equal(g.recruit('freefolk_slinger').ok,false);
  assert.equal(g.recruitDetails('freefolk_spear').unlocked,true);
  assert.equal(g.recruitDetails('freefolk_archer').unlocked,true);
}
console.log('PASS Starting forces, paid recruits, upgrades, Wild Muster and facility loss respect the roster.');

{
  const g=campaign(),s=g.teams[0],keep=g.buildings[0],camp=g.buildings.find(b=>b.type==='spear_camp');
  const d=BUILD_DEFS.spear_camp,original=s.gold;
  assert.equal(g.recruitmentOrigin(0,'freefolk_spear'),camp);
  assert.ok(g.buildingGround(camp.type,camp.x,camp.y));
  for(const b of g.buildings)if(b!==camp)assert.ok(Math.hypot(camp.x-b.x,camp.y-b.y)>=camp.radius+b.radius+.45);
  assert.ok(g.units.every(u=>Math.hypot(camp.x-u.x,camp.y-u.y)>camp.radius+u.radius));
  const x=s.home.x-2,y=s.home.y-2;
  assert.equal(g.build('spear_camp',x,y,1).ok,false);
  assert.equal(g.build('spear_camp',x,y).ok,true);
  assert.equal(s.gold,original-d.cost);
  const second=g.buildings.at(-1);
  assert.equal(second.type,'spear_camp');
  s.rally=second.rally={x:x-2,y:y-2};
  assert.equal(g.recruitmentOrigin(0,'freefolk_spear'),second);
  const before=g.units.length;
  second.spawnTimer=d.interval;
  s.manpower=d.batch-1;
  g.updateBuildings(.01);
  assert.equal(g.productionStatus(second).blocked,'manpower');
  assert.equal(g.units.length,before);
  s.manpower=d.batch;
  g.updateBuildings(.01);
  assert.equal(s.manpower,0);
  assert.deepEqual(counts(g.units.slice(before)),{freefolk_spear:4});
  assert.ok(g.units.slice(before).every(u=>u.order.groupX===s.rally.x&&u.order.groupY===s.rally.y));
  second.hp=0;
  assert.equal(g.recruitmentOrigin(0,'freefolk_spear'),camp);
  camp.hp=0;
  assert.equal(g.recruitmentOrigin(0,'freefolk_spear'),keep);
  assert.equal(g.productionStatus(keep).unit,'freefolk_spear');
}
console.log('PASS Repeatable Spear Camps train only spearmen, consume Manpower, honor rallies and fall back to the stronghold.');

{
  const g=campaign({mode:'defend-king'}),before=g.units.length;
  g.awardObjective({name:'Frost Hollow'},g.teams[0].alliance);
  assert.deepEqual(counts(g.units.slice(before)),{freefolk_spear:6,freefolk_slinger:3,freefolk_archer:3});
}
console.log('PASS Royal relief columns contain only Free Folk.');

{
  const g=campaign();
  for(const tile of g.tiles)if(tile.x>=38&&tile.x<=47&&tile.y>=37&&tile.y<=44)Object.assign(tile,{terrain:'grass',feature:null,height:0});
  for(const [type,projectile] of [['freefolk_slinger','sling'],['freefolk_archer','arrow']]){
    const hunter=g.addUnit(0,type,40,40),target=g.addUnit(1,'archer',42,40);
    Object.assign(hunter,{facingX:1,facingY:0});
    const before=target.hp;
    g.attack(hunter,target);
    assert.equal(g.projectiles[0]?.type,projectile);
    assert.equal(g.projectiles[0].splash,0);
    g.updateProjectiles(1);
    assert.ok(target.hp<before);
  }
  g.tileAt(42,40).terrain='forest';
  assert.equal(g.combatTerrain.coverMultiplier({x:42,y:40},'sling'),.75);
}
console.log('PASS Hunters fire single-target stones or arrows and woodland cover applies.');

{
  const g=campaign({houses:[0,bone]}),s=g.teams[1],plan=g.aiPlanFor(s);
  const start=g.units.length;
  const original=g.buildings.find(b=>b.type==='spear_camp');
  for(let i=0;i<8;i++){
    if(i===1)original.hp=0;
    s.gold=2500;s.manpower=50;
    g.time+=10;plan.economyAt=0;
    g.aiEconomy(s,plan,g.group(s.id),false);
    assert.ok(plan.production.options.every(o=>structures.includes(o.type)));
    assert.equal(plan.production.ratios.cavalry+plan.production.ratios.siege,0);
  }
  assert.ok(g.units.length>start);
  assert.ok(g.buildings.some(b=>b.team===1&&b.type==='spear_camp'&&b.hp>0&&b!==original));
  assert.ok(g.units.slice(start).every(u=>roster.includes(u.type)));
  assert.ok(g.buildings.filter(b=>b.team===1&&b.type!=='keep').every(b=>structures.includes(b.type)));
}
console.log('PASS Rival spending, construction and reinforcements obey the same restrictions.');

{
  const g=campaign(),rider=g.addUnit(0,'cavalry',30,30),post=g.addBuilding(0,'barracks',26,26);
  const legacy={...rider,type:'freefolk_berserker',hp:97,maxHp:194};
  g.units.push(legacy);rider.hp*=.25;post.hp*=.5;g.regimentSchemaVersion=3;
  g.migrateLegacyRegiments();
  assert.equal(g.regimentSchemaVersion,REGIMENT_SCHEMA);
  assert.equal(rider.type,'freefolk_slinger');assert.equal(rider.hp/rider.maxHp,.25);
  assert.equal(legacy.type,'freefolk_spear');assert.equal(legacy.hp/legacy.maxHp,.5);
  assert.equal(post.type,'spear_camp');assert.equal(post.hp/post.maxHp,.5);
}
console.log('PASS Older Free Folk forces convert without healing or losing their units.');

{
  const g=campaign(),raider=g.addUnit(0,'freefolk_slinger',30,30);
  const target=g.addUnit(1,'archer',31,30);
  target.facingX=1;target.facingY=0;
  const shot={team:0,type:raider.type,impactKind:'weapon',projectileType:'sling',originX:30,originY:30};
  assert.equal(g.facingDamageMultiplier(target,shot),1.15);
  assert.equal(g.facingDamageMultiplier(target,{...shot,travelX:0,travelY:1}),1.15);
  assert.equal(g.facingDamageMultiplier(target,{...shot,travelX:-1,travelY:0}),1);
  assert.equal(g.facingDamageMultiplier(target,{...shot,secondary:true}),1);
  assert.equal(g.facingDamageMultiplier(target,{...shot,type:'archer'}),1);
  raider.order={mode:'attack'};
  const base=g.houseMovementMultiplier(raider);
  raider.order.mode='move';
  assert.equal(g.houseMovementMultiplier(raider),base*1.12);
}
console.log('PASS Raiders run on move orders and use the incoming angle for flank attacks.');
