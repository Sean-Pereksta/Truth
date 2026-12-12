import assert from 'node:assert/strict';
import {Game,BUILD_DEFS} from '../../core.js';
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
