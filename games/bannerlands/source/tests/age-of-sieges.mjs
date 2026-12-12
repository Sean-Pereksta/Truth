import assert from 'node:assert/strict';
import {Game,HOUSES} from '../../core.js';
import {createAuthority} from '../../multiplayer/authority.js';
import {PROTOCOL_VERSION} from '../../multiplayer/protocol.js';
import {applySnapshot,createRemoteGame} from '../../multiplayer/snapshot.js';
import {createSnapshotDelta,applySnapshotDelta} from '../../multiplayer/transport-delta.js';
import {SIEGE_TRAIN,updateSieges} from '../../siege.js';

const config={landscape:'open',scale:'standard',houses:[0,1],seed:4828,enemies:1};
const match=createAuthority(config,{humanTeams:[0,1],privateHomePermutation:[0,1]});
const g=match.game;
const seq=[0,0],send=(team,type,...args)=>match.command(team,{v:PROTOCOL_VERSION,type,args,seq:++seq[team]});
const good=result=>{assert.equal(result.ok,true,result.message);return result;};
const denied=result=>assert.equal(result.ok,false,result.message);
const [k0,k1]=[0,1].map(i=>g.buildings.find(b=>b.type==='keep'&&b.team===i));
const defenders=g.group(1).filter(u=>u.type==='infantry').slice(0,20).map(u=>u.id);
const troops=g.group(0).filter(u=>u.type==='infantry').slice(0,12);
const ids=troops.map(u=>u.id);
const seconds=n=>{for(let j=0;j<n*30;j++)match.step();};
for(const s of g.teams)s.gold=12000;
denied(send(0,'fortify',{keepId:k1.id,action:'invest'}));
denied(send(1,'bannerCommand',ids,'create',{name:'Wrong house'}));
denied(send(0,'siegeCommand',defenders,'withdraw',null));
denied(send(0,'siegeCommand',ids,'lay',k1.id));
denied(send(1,'fortify',{keepId:k1.id,action:'custom',kind:'palisade',points:[{x:NaN,y:1}]}));
denied(send(0,'build','siege_camp',k0.x,k0.y));
denied(send(0,'build','palisade',k0.x,k0.y));
good(send(0,'bannerCommand',ids,'create',{name:'Cinder Watch',symbol:2,color:3,auto:true}));
good(send(0,'bannerCommand',ids,'hold',{}));
good(send(1,'fortify',{keepId:k1.id,action:'perimeter',kind:'palisade'}));
good(send(1,'fortify',{keepId:k1.id,action:'invest'}));
good(send(1,'fortify',{keepId:k1.id,action:'appoint',preset:'Defensive'}));
seconds(16);
const sections=g.buildings.filter(b=>b.fort===k1.id);
assert.ok(sections.length>=12);
const gate=sections.find(b=>b.type==='gatehouse');
assert.ok(gate);
good(send(1,'fortify',{keepId:k1.id,action:'close'}));
good(send(1,'fortify',{keepId:k1.id,action:'man',ids:defenders}));
const baseline=match.snapshot(0,{initial:true});
const gameView=createRemoteGame(baseline);
assert.equal(gameView.teams[0].companies[0].name,'Cinder Watch');
const defendersView=createRemoteGame(match.snapshot(1,{initial:true}));
assert.equal(defendersView.teams[0].companies,undefined);
assert.equal(gameView.byId.get(k1.id).castellan,undefined);
assert.equal(defendersView.byId.get(k1.id).castellan,'Defensive');
assert.equal(gameView.byId.get(gate.id).open,false);
assert.equal(defendersView.byId.get(defenders[0]).order.defendId,k1.id);
console.log('PASS Owned orders, guest privacy, muster, gate, garrison and Castellan');
const dx=k1.x<g.W/2?1:-1;
troops.forEach((u,i)=>{u.x=k1.x+dx*(7+i%3);u.y=k1.y+Math.floor(i/3)-1.5;});
g.hash.rebuild(g.units);
const oldGold=g.teams[0].gold;
good(send(0,'siegeCommand',ids,'lay',k1.id));
assert.equal(g.teams[0].gold,oldGold-65);
assert.ok(g.buildings.some(b=>b.type==='siege_camp'));
good(send(0,'siegeCommand',ids,'blockade',k1.id));
updateSieges(g,.5);
assert.ok(k1.blockaded&&k1.supply<100);
denied(send(0,'siegeCommand',ids,'bombard',k1.id,gate.id));
const trebuchet=g.addUnit(0,'trebuchet',gate.x+dx*6,gate.y);
good(send(0,'siegeCommand',[trebuchet.id],'bombard',k1.id,gate.id));
assert.equal(trebuchet.trebuchetState,'settingUp');
assert.equal(trebuchet.trebuchetRemaining,10);
match.step();
const next=match.snapshot(0);
const delta=createSnapshotDelta(baseline,next,baseline.sequence,next.sequence);
applySnapshot(gameView,applySnapshotDelta(baseline,delta));
const restored=createRemoteGame(match.snapshot(0,{initial:true}));
for(const visible of [gameView,restored]){
  assert.equal(visible.byId.get(troops[0].id).order.siegeKeep,k1.id);
  assert.equal(visible.byId.get(trebuchet.id).order.siegeObjective,gate.id);
  assert.equal(visible.byId.get(trebuchet.id).trebuchetState,'settingUp');
  assert.equal(visible.teams[0].companies[0].name,'Cinder Watch');
}
const rival=match.snapshot(1),foe=rival.units.find(u=>u.id===troops[0].id);
assert.equal(foe.order.siegeKeep,undefined);
assert.equal(foe.stamina,undefined);
assert.equal(rival.buildings.find(b=>b.id===k1.id).blockaded,true);
good(send(0,'hold',[ids[0]]));
assert.equal(troops[0].order.siegeKeep,undefined);
good(send(0,'siegeCommand',ids,'withdraw',k1.id));
good(send(0,'siegeCommand',[trebuchet.id],'withdraw',k1.id));
assert.equal(trebuchet.trebuchetState,'takingDown');
updateSieges(g,.5);
assert.equal(k1.blockaded,false);
console.log('PASS Forward camp, blockade, counterorders, deployment, delta and reconnect');
const ram=g.addUnit(0,'ram',gate.x+dx,gate.y);
good(send(0,'siegeCommand',[ram.id],'assault',k1.id,gate.id));
assert.ok(ram.order.siegeObjective);
g.damage(gate,gate.hp+100,{team:0,type:'ram',sourceId:ram.id});
seconds(1);
assert.ok(k1.breaches.some(b=>b.x===gate.x&&b.y===gate.y));
assert.ok(!g.fortObstacles?.has(Math.floor(gate.y)*g.W+Math.floor(gate.x)));
assert.equal(match.snapshot(1).buildings.some(b=>b.id===gate.id),false);
assert.equal(ram.order.siegeObjective,k1.id);
console.log('PASS Destroyed gate becomes navigable and the assault moves to the keep');
for(const house of [0,HOUSES.findIndex(h=>h.sigil==='sun')]){
  const campaign=new Game({...config,house,houses:[house,1]});
  const team=campaign.teams[0];team.gold=10000;
  const facility=team.sigil==='sun'?'sunbow_corral':'workshop';
  for(const type of Object.keys(SIEGE_TRAIN))denied(campaign.recruit(type));
  campaign.addBuilding(0,facility,team.home.x+2.5,team.home.y+2.5);
  for(const type of Object.keys(SIEGE_TRAIN)){
    good(campaign.recruit(type));
    assert.equal(campaign.units.filter(u=>u.team===0&&u.type===type).length,SIEGE_TRAIN[type][2]);
  }
}
const blind=createAuthority({...config,fogOfWar:true},{humanTeams:[0,1]}),enemy=blind.game.buildings.find(b=>b.team===1&&b.type==='keep');
denied(blind.command(0,{v:PROTOCOL_VERSION,seq:1,type:'siegeCommand',args:[[blind.game.group(0)[0].id],'lay',enemy.id]}));
console.log('PASS All seven crew types require the correct facility, hidden castles reject orders');

// An AI siege train must start at its workshop and travel to the field.
{
  const world=new Game({...config,fogOfWar:false,humanTeams:[0]});
  const target=world.buildings.find(b=>b.team===0&&b.type==='keep'),enemy=world.teams[1];
  world.teams[0].gold=3000;
  good(world.fortify({keepId:target.id,action:'perimeter',kind:'palisade'},0));
  for(const b of world.buildings)if(b.fort===target.id){b.progress=1;b.open=false;}
  enemy.gold=1000;
  world.addBuilding(1,'workshop',enemy.home.x+2,enemy.home.y+2);
  const dir=target.x<world.W/2?1:-1;
  for(const u of world.group(0)){u.x=world.W/2;u.y=world.H/2;}
  const invaders=world.group(1).filter(u=>u.type==='infantry').slice(0,15);
  for(const [i,u]of invaders.entries()){u.x=target.x+dir*(8+i%3);u.y=target.y+Math.floor(i/3)-2;}
  world.hash.rebuild(world.units);
  world.time=55;
  updateSieges(world,.5);
  const reinforcements=world.group(1).find(u=>u.type==='ram');
  assert.ok(reinforcements&&enemy.gold<=810);
  assert.ok(Math.hypot(reinforcements.x-target.x,reinforcements.y-target.y)>14);
  assert.equal(reinforcements.order.trainDestination,target.id);
  assert.equal(reinforcements.order.mode,'move');
  console.log('PASS Rival pays for a ram at home and dispatches it toward the besieged gate');
}
