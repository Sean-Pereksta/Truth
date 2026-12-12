import assert from 'node:assert/strict';
import {Game} from '../../core.js';
import {updateSieges} from '../../siege.js';

function scenario(style,foes=2){
  const g=new Game({humanTeams:[0,1,2],landscape:'open',enemies:foes,scale:'standard',difficulty:'veteran',seed:4828});
  for(const u of g.units)g.byId.delete(u.id);
  g.units=[];g.hash.rebuild([]);g.recount();
  for(const b of g.buildings)b.spawnTimer=-1e6;
  const strongholds=g.buildings.filter(b=>b.type==='keep'&&b.team!==foes);
  const fort=(k,action)=>assert.ok(g.fortify({keepId:k.id,action},k.team).ok);
  for(const k of strongholds){
    g.teams[k.team].gold=10000;
    fort(k,'perimeter');
  }
  const run=seconds=>{for(let t=0;t<seconds*30;t++)g.update(1/30);};
  run(15);
  for(const k of strongholds)fort(k,'close');
  const s=g.teams[foes];
  s.strategy=style;s.aiClock=1e5;s.gold=1300;
  g.aiPlanFor(s);
  g.humanTeams.delete(s.id);
  const columns=strongholds.map(k=>{
    const dir=k.x<g.W/2?1:-1;
    const soldiers=[];
    for(let i=0;i<16;i++){
      const u=g.addUnit(s.id,i<4?'siege':'infantry',k.x+dir*(8+Math.floor(i/6)*.55),k.y+(i%6-2.5)*.55);
      g.idle([u.id]);Object.assign(u.order,{aiTarget:k.id,aiTask:'assault'});
      soldiers.push(u);
    }
    return {k,soldiers,dir};
  });
  g.time=55;g.hash.rebuild(g.units);
  return {g,s,columns,run};
}
{
  const {g,s,columns,run}=scenario('siege');
  const before=s.gold;
  updateSieges(g,.5);
  assert.equal(s.gold,before-2*65);
  assert.equal(g.buildings.filter(b=>b.type==='siege_camp').length,2);
  for(const {k,soldiers} of columns){
    assert.ok(soldiers.every(u=>u.order.aiTarget===k.id&&u.order.siegeKeep===k.id&&u.order.aiTask==='assault'));
    assert.ok(soldiers.every(u=>u.order.siegeAction===(u.type==='siege'?'bombard':'lay')));
    assert.ok(soldiers.every(u=>g.byId.get(u.order.siegeObjective).type==='gatehouse'));
  }
  run(19);
  for(const {k,soldiers} of columns){
    assert.ok(k.breaches?.length,'A real bombardment must destroy a section');
    assert.ok(soldiers.some(u=>u.hp>0&&u.order.siegeObjective===k.id),'Follow the breach');
    assert.ok(k.hp<k.maxHp,'Follow-up assault damages the keep');
    assert.ok(soldiers.some(u=>u.hp>0&&u.order.siegeObjective===k.id&&u.order.aiTask==='assault'),'Keep wave membership after a breach');
  }
  console.log('PASS Two paid camps, two independent bombardments, both gates breached and both keeps under assault');
}
{
  const {g,s,columns:[{k,soldiers}]}=scenario('raider',1);
  updateSieges(g,.5);
  assert.ok(soldiers.every(u=>u.order.siegeAction==='assault'));
  assert.ok(!g.buildings.some(b=>b.type==='siege_camp'));
  for(const u of soldiers)u.hp=u.maxHp*.32;
  g.time+=6;updateSieges(g,.5);
  assert.ok(soldiers.every(u=>u.order.retreat&&!u.order.siegeKeep));
  assert.equal(s.gold,1300);assert.equal(k.team,0);
  console.log('PASS A raiding house strikes immediately, abandons an untenable siege and preserves its treasury');
}
{
  const {g,s,columns:[{k,soldiers}]}=scenario('defensive',1);
  g.config.fogOfWar=true;g.vision.update(true);
  assert.equal(g.isVisibleTo(s.id,k),false);
  updateSieges(g,.5);
  assert.ok(!soldiers.some(u=>u.order.siegeAction));
  assert.equal(s.gold,1300);
  console.log('PASS An unseen keep cannot start an operation or trigger spending');
}
{
  const {g,s,columns:[{k,soldiers,dir}],run}=scenario('siege',1);
  // An outmatched but supported column pins a garrison while stones land.
  for(let i=0;i<12;i++){
    const guard=g.addUnit(k.team,'infantry',k.x+dir,k.y+(i%4-1.5)*.5);
    g.idle([guard.id]);
  }
  g.hash.rebuild(g.units);
  updateSieges(g,.5);
  g.time+=6;updateSieges(g,.5);
  assert.ok(soldiers.some(u=>u.order.siegeAction==='blockade'));
  assert.ok(soldiers.some(u=>u.order.siegeAction==='bombard'));
  updateSieges(g,.5);
  assert.ok(k.blockaded&&k.supply<100);
  for(let i=0;i<4;i++){g.time+=5;updateSieges(g,.5);}
  assert.ok(soldiers.every(u=>u.order.siegeAction==='assault'));
  console.log('PASS A siege column pins the garrison, cuts supplies, keeps artillery firing and commits before stalling');
}
{
  const {g,columns:[{k,soldiers,dir}],run}=scenario('defensive',1);
  const ctl=action=>g.fortify({keepId:k.id,action,preset:'Defensive'},k.team);
  assert.ok(ctl('appoint').ok);
  const archer=g.addUnit(k.team,'archer',k.x+dir,k.y);
  const reserved=g.addUnit(k.team,'archer',k.x+dir,k.y+1);
  g.idle([archer.id,reserved.id]);
  reserved.order.siegeKeep=g.buildings.find(b=>b.type==='keep'&&b.team!==k.team).id;
  g.hash.rebuild(g.units);
  k.nextWatch=0;
  run(.1);
  assert.ok(g.byId.get(archer.order.postId),'A free archer receives a post');
  assert.ok((g.byId.get(archer.order.postId).x-k.x)*dir>0,'The post faces the approaching enemy');
  assert.equal(reserved.order.postId,undefined,'A reserved archer stays on the field');
  const gate=g.buildings.find(b=>b.fort===k.id&&b.type==='gatehouse'&&(b.x-k.x)*dir>0);
  g.damage(gate,1e6,{team:soldiers[0].team});
  for(const u of soldiers)u.hp=0;
  const treasury=g.teams[k.team].gold;
  run(5);
  const rebuilt=g.buildings.find(b=>b.fort===k.id&&b.hp>0&&b.type==='gatehouse'&&b.x===gate.x&&b.y===gate.y);
  assert.ok(rebuilt&&rebuilt.id!==gate.id,'Repairs replace a breached gate');
  assert.equal(k.breaches.length,0);
  assert.ok(g.teams[k.team].gold<treasury+g.teams[k.team].income*5,'Repairs cost gold');
  run(11);
  assert.equal(rebuilt.progress,1);
  console.log('PASS A Castellan staffs the threatened face, respects committed units and pays to rebuild the gate after relief');
}
