import assert from 'node:assert/strict';
import {Game,BUILD_DEFS} from '../../core.js';
import {trainingFactor} from '../../farms.js';
import {fortPlan,FORTS,fortSpeed,PRESETS} from '../../fortifications.js';
import {executePlayerCommand} from '../../multiplayer/authority.js';
import {snapshotWorld,createRemoteGame} from '../../multiplayer/snapshot.js';

function settlement(fog=false){
 const g=new Game({humanTeams:[0,1],landscape:'open',enemies:1,scale:'standard',fogOfWar:fog,seed:44277});
 const k=g.buildings.find(b=>b.team===0&&b.type==='keep'),s=g.teams[0];
 for(const u of g.units)g.byId.delete(u.id);
 g.units=[];g.hash.rebuild([]);g.recount();s.gold=10000;
 const order=(action,extra={})=>g.fortify({action,keepId:k.id,...extra});
 const parts=()=>g.buildings.filter(b=>b.hp>0&&b.fort===k.id);
 const run=seconds=>{for(let i=0;i<Math.round(seconds*30);i++)g.update(1/30);};
 const build=()=>{assert.ok(order('perimeter').ok);run(12.2);};
 return {g,k,s,parts,order,run,build};
}
{
 const {g,k,s,parts,order,run}=settlement();
 const plan=fortPlan(g,k,{action:'perimeter'});
 assert.equal(plan.sites.length,24);
 assert.equal(plan.sites.filter(p=>FORTS[p.type].gate).length,4);
 assert.equal(plan.sites.filter(p=>FORTS[p.type].tower).length,4);
 const before=s.gold,slots=g.buildingStatus(0).count;
 assert.ok(order('perimeter').ok);
 assert.equal(s.gold,before-plan.cost);
 assert.equal(g.buildingStatus(0).count,slots);
 assert.ok(parts().every(b=>b.progress===0));
 run(13);
 assert.ok(parts().every(b=>b.hp===b.maxHp&&b.progress===1));
 assert.equal(order('repair').ok,false);
 assert.ok(order('invest').ok);
 assert.equal(k.stage,2);
 assert.ok(order('upgrade').ok);run(18);
 assert.ok(parts().some(b=>b.type==='great_gatehouse'));
 while(k.stage<4)assert.ok(order('invest').ok);
 assert.equal(order('invest').ok,false);
 console.log('PASS Fort quote, construction, independent slots, upgrades and four development stages');
}
{
 const {g,k,s,order,parts}=settlement();
 const corner=(dx,dy)=>({x:k.x+dx,y:k.y+dy});
 const loop=[corner(-3,-3),corner(3,-3),corner(3,3),corner(-3,3),corner(-3,-3)];
 assert.match(order('custom',{points:loop}).message,/seal/);
 assert.equal(parts().length,0);
 assert.equal(order('place',{kind:'gatehouse',points:[corner(1,0)]}).ok,false);
 assert.equal(order('custom',{points:[{x:NaN,y:4}]}).ok,false);
 assert.equal(order('place',{kind:'constructor',points:[corner(-3,0)]}).ok,false);
 assert.equal(order('place',{kind:'moat',points:[corner(4,0)]}).ok,false);
 assert.equal(s.gold,10000);
 assert.ok(order('custom',{points:[corner(-3,-3),corner(-3,3)]}).ok);
 assert.equal(parts().length,7);
 assert.equal(g.build('palisade',k.x+3,k.y,0).ok,false);
 for(const kind of Object.keys(FORTS))assert.equal(BUILD_DEFS[kind],FORTS[kind]);
 console.log('PASS Manual walls connect cells, preserve access and validate terrain, ownership and prices');
}
{
 const {g,k,parts,order,run,build}=settlement();
 build();
 const gate=parts().find(b=>b.type==='gatehouse'&&b.y===k.y&&b.x>k.x);
 const attacker=g.addUnit(1,'infantry',k.x+8,k.y);attacker.hp=attacker.maxHp=10000;
 const reachable=()=>g.navigation.route(attacker,k).reachable;
 assert.ok(reachable());assert.ok(order('close').ok);assert.equal(reachable(),false);
 g.attackTarget([attacker.id],k.id);run(5);
 assert.ok(gate.hp<gate.maxHp);assert.equal(k.hp,k.maxHp);
 g.damage(gate,1e6,{team:1});run(.1);
 assert.equal(k.breaches.length,1);assert.ok(reachable());assert.ok(fortSpeed(g,gate)<1);
 run(7);assert.ok(attacker.x<gate.x);assert.ok(k.hp<k.maxHp);
 run(6);assert.equal(fortSpeed(g,gate),1);
 assert.ok(order('repair').ok);run(11);
 assert.equal(k.breaches.length,0);
 assert.ok(parts().some(b=>b.x===gate.x&&b.y===gate.y&&b.progress===1));
 console.log('PASS Closed entrances intercept attacks, breaches open routes and rubble slows movement until recovery');
}
{
 const {g,k,parts,order,run,build}=settlement();
 build();
 const archer=g.addUnit(0,'archer',k.x+1.3,k.y-1.5),first=parts().find(b=>b.type==='fort_watchtower'),second=parts().find(b=>b.type==='palisade'&&b.y===first.y);
 const guard=sectionId=>order('man',{sectionId,ids:[archer.id]});
 assert.ok(guard(first.id).ok);
 run(10);
 assert.equal(archer.onWall,first.id);
 const range=g.unitRange(archer);
 assert.ok(guard(second.id).ok);run(7);
 assert.equal(archer.onWall,second.id);
 assert.ok(order('withdraw').ok);run(.2);
 assert.equal(archer.onWall,undefined);assert.ok(g.unitRange(archer)<range);
 assert.ok(g.navigation.isClearPoint(archer.x,archer.y));
 console.log('PASS Stair access, battlement guard, transfer and withdrawal');
}
{
 const {g,k,parts,order,run,build}=settlement(true);
 build();
 const gates=()=>parts().filter(p=>FORTS[p.type].gate);
 for(const preset of PRESETS)assert.ok(order('appoint',{preset}).ok);
 assert.ok(order('appoint',{preset:'Defensive'}).ok);
 const raider=g.addUnit(1,'infantry',k.x+8,k.y);
 raider.hp=raider.maxHp=1e4;
 g.addUnit(0,'archer',k.x-1,k.y+1);g.hash.rebuild(g.units);g.vision.update(true);
 // A defender must see the raid before the castellan closes the gates.
 assert.equal(g.isVisibleTo(0,raider),false);
 run(2.2);assert.ok(!k.threatened);
 g.addUnit(0,'cavalry',raider.x-1.8,raider.y);g.hash.rebuild(g.units);g.vision.update(true);
 run(2.2);assert.ok(k.threatened);assert.ok(gates().every(b=>!b.open));
 assert.ok(order('open').ok);run(5);assert.ok(gates().every(b=>b.open));
 const before=g.teams[1].gold;
 assert.equal(executePlayerCommand(g,1,'fortify',[{keepId:k.id,action:'invest'}]).ok,false);
 assert.equal(g.teams[1].gold,before);
 const guest=createRemoteGame(snapshotWorld(g,0,{initial:true}));
 assert.equal(guest.byId.get(k.id).castellan,'Defensive');
 assert.equal(guest.byId.get(gates()[0].id).open,true);
 assert.equal(guest.byId.get(k.id).stage,k.stage);
 console.log('PASS Visible-threat response, manual override, command authority and reconnect');
}
{
 const {g,k,s,parts,order}=settlement(),other=g.teams[1];
 const base={income:s.income,cap:s.cap,hp:k.maxHp},barracks=g.buildings.find(b=>b.type==='barracks');
 // Compare local district boosts independently of the kingdom's changing farm network.
 const localRate=b=>g.trainingRate(b)/trainingFactor(s);
 const initialRate=localRate(barracks),specialist=g.houseContent(0).unit;
 const site=g.castles.find(c=>c.ruined);
 const estate=5*new Set(g.farms.filter(f=>f.castleId===site.id&&f.village).map(f=>f.village)).size;
 g.captureCastle(site,0);
 const remote=g.byId.get(site.buildingId),income=s.income;
 assert.equal(g.castleDetails(k.id,1),null);
 const initialGold=other.gold;
 assert.equal(executePlayerCommand(g,1,'fortify',[{keepId:k.id,action:'developCity'}]).ok,false);
 assert.equal(other.gold,initialGold);
 s.gold=g.castleDetails(k.id).city.cost-1;
 assert.equal(order('developCity').ok,false);assert.equal(k.cityLevel,1);
 s.gold=10000;
 for(let level=2;level<=5;level++){
  const q=g.castleDetails(k.id).city,gold=s.gold;
  assert.ok(q.available);
  assert.ok(executePlayerCommand(g,0,'fortify',[{keepId:k.id,action:'developCity'}]).ok);
  assert.equal(s.gold,gold-q.cost);assert.equal(k.cityLevel,level);
  assert.equal(k.maxHp,base.hp);assert.equal(k.defenseLevel,1);assert.equal(parts().length,0);
  assert.equal(remote.cityLevel,1);assert.equal(remote.defenseLevel,1);
  assert.equal(g.recruitDetails(specialist,0).unlocked,level>=4);
  assert.equal(s.cap,base.cap+60+estate+15*(level-1));assert.ok(s.income>income);
  assert.ok(localRate(barracks)>initialRate);assert.equal(localRate(remote),initialRate);
 }
 assert.equal(s.income,income+5.5);
 const gold=s.gold;
 assert.equal(order('developCity').ok,false);assert.equal(s.gold,gold);
 s.manpower=100;
 assert.ok(g.recruit(specialist,0).ok);
 const before=g.units.length;
 k.spawnTimer=18;g.updateBuildings(.05);
 assert.equal(g.units.length,before+7);
 assert.equal(g.units.slice(before).filter(u=>u.type===specialist).length,2);
 const guest=createRemoteGame(snapshotWorld(g,0,{initial:true}));
 assert.deepEqual(guest.castleDetails(k.id),g.castleDetails(k.id));
 assert.equal(guest.teams[0].cap,s.cap);
 assert.equal(guest.teams[0].farmSupply,s.farmSupply);
 assert.equal(guest.trainingRate(guest.byId.get(barracks.id)),g.trainingRate(barracks));
 g.damage(k,1e6,{team:1});
 assert.equal(s.cityIncome,0);assert.equal(s.cap,280+estate);assert.equal(localRate(barracks),initialRate);
 assert.equal(g.recruitDetails(specialist,0).unlocked,false);
 console.log('PASS City upgrades affect one castle, nearby recruitment, supply, house troops, reconnect and loss');
}
{
 const {g,k,s,parts,order,run}=settlement(true);
 const tower=g.addBuilding(0,'tower',k.x+1.5,k.y+1.5),outside=g.addBuilding(0,'tower',k.x+10,k.y+1.5);
 const old=g.towerDetails(tower.id);
 k.hp=k.maxHp*.6;tower.hp=tower.maxHp*.5;
 for(let level=2;level<=5;level++){
  const price=g.castleDetails(k.id).defenses.cost,gold=s.gold;
  assert.ok(order('developDefenses').ok);
  assert.equal(s.gold,gold-price);
  assert.equal(k.defenseLevel,level);assert.equal(k.cityLevel,1);
  assert.equal(k.hp/k.maxHp,.6);assert.equal(tower.hp/tower.maxHp,.5);
  assert.ok(tower.maxHp>old.maxHp);assert.equal(outside.maxHp,old.maxHp);
 }
 const gold=s.gold;
 assert.equal(order('developDefenses').ok,false);assert.equal(s.gold,gold);
 assert.ok(g.upgradeTownHall(0).ok);assert.equal(k.maxHp,7380);
 assert.ok(g.upgradeTower(tower.id).ok);assert.equal(tower.maxHp,3280);
 assert.ok(g.towerDetails(tower.id).damage>old.damage);assert.ok(g.towerDetails(tower.id).range>old.range);
 const walls=parts().filter(p=>p.type==='reinforced_wall');
 assert.equal(walls.length,16);
 assert.equal(parts().filter(p=>p.type==='great_gatehouse').length,4);
 assert.equal(parts().filter(p=>p.type==='guard_tower').length,4);
 run(22);
 assert.ok(parts().every(p=>p.hp===p.maxHp));
 const watch=parts().find(b=>b.type==='guard_tower');
 const invader=g.addUnit(1,'infantry',watch.x+1,watch.y+1);
 g.hash.rebuild(g.units);g.vision.update(true);
 watch.cooldown=0;g.updateBuildings(.01);
 assert.ok(g.projectiles.some(p=>p.sourceType==='guard_tower'&&p.target===invader.id));
 const unmanned=watch.cooldown;
 watch.cooldown=0;watch.manned=1;g.updateBuildings(.01);
 assert.equal(watch.cooldown*2,unmanned);
 invader.hp=0;
 const wall=walls[0];
 g.damage(wall,100,{team:1,projectileType:'rock'});
 assert.equal(wall.maxHp-wall.hp,80);
 g.damage(walls[1],1e6,{team:1});
 const quote=g.castleDetails(k.id).repair,before=s.gold;
 assert.ok(quote.available);assert.ok(order('restoreCastle').ok);
 assert.equal(s.gold,before-quote.cost);assert.equal(order('restoreCastle').ok,false);
 assert.equal(k.breaches.length,0);assert.equal(k.repairing,true);
 const guest=createRemoteGame(snapshotWorld(g,0,{initial:true}));
 assert.deepEqual(guest.castleDetails(k.id),g.castleDetails(k.id));
 run(25);assert.equal(wall.hp,wall.maxHp);assert.equal(parts().length,24);
 assert.ok(k.hp>k.maxHp*.6);assert.ok(parts().every(p=>p.defenseLevel===5));
 console.log('PASS Castle defenses build a ring, reinforce towers and gates, reduce siege damage and repair breaches');
}
{
 const g=new Game({seed:44277,scale:'standard',landscape:'open',enemies:1}),rival=g.teams[1];
 const home=g.buildings.find(b=>b.type==='keep'&&b.team===1),site=g.castles.find(c=>c.ruined);
 g.captureCastle(site,1);
 const frontier=g.byId.get(site.buildingId);
 rival.gold=10000;rival.aiClock=100;rival.aiPlan={style:'objective',economyReserve:200};
 g.time=30;
 g.update(1/30);
 assert.equal(home.cityLevel,2);assert.equal(home.defenseLevel,1);
 assert.equal(frontier.defenseLevel,2);assert.equal(frontier.cityLevel,1);
 assert.ok(rival.gold>rival.aiPlan.economyReserve);
 console.log('PASS Rival prioritizes development at home and stronger defenses at a frontier castle');
}
{
 const {g,k,order,build}=settlement();
 build();
 assert.ok(order('close').ok);
 const target={x:k.x+12,y:k.y};
 const enemy={x:target.x,y:target.y,team:1},ally={x:k.x-1.9,y:k.y,team:0};
 const closed=g.navigation.forTeam(1),friendly=g.navigation.forTeam(0);
 assert.ok(g.navigation.route(ally,target).reachable);
 assert.equal(g.navigation.route(enemy,k).reachable,false);
 assert.equal(closed.clearSegment(k,target,.15),false);
 assert.equal(friendly.clearSegment(k,target,.15),true);
 assert.equal(friendly.clearSegment(k,{x:k.x+4,y:k.y+4},.15),false);
 g.upgradeTownHall(0);g.upgradeTownHall(0);
 const lead=g.addUnit(0,'infantry',ally.x,ally.y);
 g.command([lead.id],target.x,target.y,'move','spread');
 const march=seconds=>{
  for(let i=0;i<20*seconds;i++){
   g.time+=.05;g.hash.rebuild(g.units);g.updateUnits(.05);
  }
 };
 march(12);
 assert.ok(lead.x>k.x+6,'A direct route through the keep steers around its footprint.');
 const posts=g.buildings.filter(b=>b.team===0&&!b.fort);
 for(const post of posts)g.spawnBatch(post,'infantry',13);
 const recruits=g.group(0).filter(u=>u!==lead);
 assert.equal(recruits.length,39);
 assert.ok(recruits.every(u=>friendly.isClearPoint(u.x,u.y,u.radius)),'Recruits never spawn inside the new walls.');
 g.command(recruits.map(u=>u.id),target.x,target.y,'move','line');
 march(15);
 assert.ok(recruits.every(u=>u.x>k.x+4),'Recruits can leave a crowded, fortified courtyard.');
 assert.equal(g.navigation.route(enemy,k).reachable,false);
 assert.ok(order('open').ok);
 assert.ok(g.navigation.route(enemy,k).reachable);
 console.log('PASS Allied passage through barred gates, hostile exclusion and head-on keep avoidance');
}
