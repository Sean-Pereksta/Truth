import assert from 'node:assert/strict';
import {Game,BUILD_DEFS} from '../../core.js';
import {executePlayerCommand} from '../../multiplayer/authority.js';
import {snapshotWorld,createRemoteGame} from '../../multiplayer/snapshot.js';

for(const sigil of ['bridge','beacon']){
 const g=new Game({humanTeams:[0,1],landscape:'open',enemies:1,scale:'standard',fogOfWar:false,seed:44277});
 const s=g.teams[0],cost=BUILD_DEFS.barricade.cost;
 s.sigil=sigil;s.gold=1000;s.manpower=100;
 const k=g.buildings.find(b=>b.team===0&&b.type==='keep');
 g.addBuilding(0,'workshop',k.x+3,k.y);
 assert.equal(g.recruitDetails('engineers').label,'Field Engineers');
 assert.ok(g.recruit('engineers').ok);
 const crew=g.units.find(u=>u.team===0&&u.type==='engineers');
 const place=(x,team=0)=>executePlayerCommand(g,team,'build',['barricade',x,30.5]);
 s.gold=2*cost;
 assert.equal(place(30.5).ok,false);
 crew.x=30.5;crew.y=29.5;
 assert.equal(place(30.5,1).ok,false);
 s.sigil='wolf';assert.equal(place(30.5).ok,false);s.sigil=sigil;
 assert.equal(s.gold,2*cost);
 assert.ok(place(30.5).ok);
 assert.equal(place(30.5).ok,false);assert.equal(s.gold,cost);
 assert.ok(place(31.5).ok);assert.equal(s.gold,0);assert.equal(place(32.5).ok,false);
 const i=30*g.W+30,b=g.fortObstacles.get(i);
 assert.equal(b.type,'barricade');
 assert.equal(createRemoteGame(snapshotWorld(g,0,{initial:true})).byId.get(b.id).hp,b.maxHp);
 g.time+=100;g.update(1/30);assert.ok(b.hp>0);
 assert.equal(g.navigation.forTeam(1).walkable[i],0);
 const enemy=g.addUnit(1,'infantry',30.5,31.2);
 assert.ok(g.attackTarget([enemy.id],b.id).ok);
 for(let n=0;n<1200&&b.hp>0;n++)g.update(1/30);
 assert.ok(b.hp<=0);assert.equal(g.navigation.forTeam(1).walkable[i],1);
 console.log('PASS '+sigil+' field engineers, authority, cost, persistence and breach');
}
