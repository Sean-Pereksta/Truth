import assert from 'node:assert/strict';
import {Game, UNIT_DEFS} from '../../core.js';
import {formationCenter,placeFormation} from '../../formation-placement.js';
import {levyPose} from '../../levy-art.js';

function field(){
  const g=new Game({landscape:'open',house:2,enemies:1,seed:781});
  g.units=[];g.buildings=[];g.byId.clear();g.effects=[];g.projectiles=[];
  for(const t of g.tiles)Object.assign(t,{terrain:'grass',feature:null,height:0,owner:-1});
  for(const t of g.teams)Object.assign(t,{count:0,cap:1000,aiClock:1e9,alive:true});
  g.navigation.invalidate();return g;
}
function planted(g,team,type,x,y=30){
  const u=g.addUnit(team,type,x,y),facingX=team?-1:1;
  g.hold([u.id]);
  Object.assign(u,{cooldown:1e6,facingX,facingY:0});
  Object.assign(u.order,{facingX,facingY:0});
  return u;
}
function shot(type,targetType='archer'){
  const g=field(),u=planted(g,1,type,33),target=planted(g,0,targetType,30);
  target.maxHp=target.hp=1000;
  g.hash.rebuild(g.units);
  g.attack(u,target);
  if(UNIT_DEFS[type].crossbow)g.updateCrossbowAim(u,.13);
  assert.equal(g.projectiles.length,1,type);
  return {g,u,target};
}
function step(g,dt){
  g.time+=dt;g.hash.rebuild(g.units);g.updateUnits(dt);g.updateProjectiles(dt);
}
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,actual+' != '+expected);
for(const type of ['gilded_crossbow','vale_sentinel','tollhouse_crossbow','sharpshooter']){
  const {g,target}=shot(type);
  assert.equal(target.boltRecoil,undefined,'No push before impact');
  g.projectiles.push({...g.projectiles[0]});
  g.updateProjectiles(1);
  assert.ok(target.boltRecoil.x<0);assert.equal(target.knockT,0);
  assert.ok(g.effects.some(e=>e.type==='boltImpact'));
  for(const dt of [.02,.05,.02,.03,.06])step(g,dt);
  close(target.x,30-.145);close(target.y,30);
  assert.equal(target.order.mode,'hold');
  assert.ok(!target.boltRecoil,'Volley must not stack or linger');
}
{
  const {g,target}=shot('archer');
  g.updateProjectiles(1);assert.equal(target.boltRecoil,undefined);
  const hit=shot('gilded_crossbow','dragon');
  hit.g.updateProjectiles(1);
  assert.equal(hit.target.boltRecoil,undefined);
  close(1000-hit.target.hp,UNIT_DEFS.gilded_crossbow.damage*1.1);
  const guarded=shot('tollhouse_crossbow','shield_bearer');
  guarded.target.shieldGuard='guard';guarded.g.updateProjectiles(1);
  assert.ok(Math.abs(guarded.target.boltRecoil.x)<.04);
  const falling=shot('vale_sentinel');
  falling.target.knockT=.25;falling.target.knockVX=3;falling.g.updateProjectiles(1);
  assert.equal(falling.target.boltRecoil,undefined);
  assert.equal(falling.target.knockVX,3);
}
{
  const {g,u,target}=shot('vale_sentinel','infantry');
  g.teams[0].upgrades.armor=25;
  const bolt={projectileType:'bolt',crossbow:true},arrow={projectileType:'arrow'};
  close(g.armorFactor(target,bolt),1.5/1.225);
  close(g.armorFactor(target,arrow),1.5/1.45);
  target.forgedArmor=true;close(g.armorFactor(target,{}),.94);
  const friend=planted(g,1,'infantry',31.5);
  g.hash.rebuild(g.units);
  const misses=()=>Array.from({length:100},()=>g.rangedMiss(u,target,UNIT_DEFS[u.type])).filter(Boolean).length;
  const obstructed=misses();assert.ok(obstructed>20&&obstructed<30);
  friend.y+=.4;assert.equal(misses(),0,'Open lanes give accurate stationary fire');
  friend.y-=.4;u.type='archer';assert.equal(misses(),0,'Arrows clear friendly ranks');
  u.vx=1;assert.ok(misses()>0,'Moving reduces accuracy');
}
function charge({wall=true,flank=false,ally=true}={}){
  const g=field(),guard=planted(g,0,'shield_bearer',30);
  const helper=ally?planted(g,0,'infantry',30,30.5):null;
  for(const unit of g.units){
    unit.order.formationPreset=wall?'shield':'line';
    unit.order.tactic=wall?'shield':'line';
    if(flank)unit.order.facingX=unit.facingX=-1;
    g.updateDefensiveReadiness(unit,.5);
  }
  const horse=planted(g,1,'cavalry',32.5);
  horse.momentum=1;horse.chargeDir={x:-1,y:0};g.beginCharge(horse,guard);
  g.hash.rebuild(g.units);horse.x=32;g.chargeContact(horse,32.5,30,.05);
  const pose=levyPose(guard,g,false);
  horse.x=30.4;g.chargeContact(horse,30.65,30,.05);
  return {g,guard,helper,horse,pose,loss:guard.maxHp-guard.hp};
}
{
  const wall=charge(),line=charge({wall:false}),single=charge({ally:false}),rear=charge({flank:true});
  assert.equal(wall.pose,4,'Prepared defenders visibly brace');
  assert.ok(wall.horse.shockUntil>wall.g.time);
  assert.ok(wall.horse.chargeBlockedUntil>wall.g.time);
  assert.equal(wall.horse.charging,false);assert.equal(wall.guard.knockT,0);
  assert.ok(wall.helper.hp<wall.helper.maxHp,'Adjacent ally absorbs part of impact');
  assert.ok(wall.loss<line.loss&&line.loss<single.loss&&single.loss<rear.loss);
  assert.ok(rear.horse.charging&&single.horse.charging);
  assert.ok(line.horse.momentum<single.horse.momentum);
}
// Run a real formation order and a cavalry run-up through the normal tick.
// All three riders must be turned back before they can cross the first rank.
{
  const g=field();
  const wall=Array.from({length:18},(_,i)=>planted(g,1,'infantry',40,40+(i-8.5)*.4));
  const placement=placeFormation(g,wall.map(u=>u.id),{
    ...formationCenter(g,wall),angle:Math.PI,preset:'shield',faceInPlace:true
  },UNIT_DEFS);
  assert.ok(placement.ok);
  for(let i=0;i<150;i++)step(g,1/30);
  const horses=Array.from({length:3},(_,i)=>planted(g,0,'cavalry',32,40+(i-1)*.4));
  g.command(horses.map(u=>u.id),48,40,'attack','line');
  let peak=32;
  for(let i=0;i<180;i++){
    step(g,1/30);peak=Math.max(peak,...horses.map(u=>u.x));
  }
  assert.ok(horses.every(u=>u.chargeBlockedUntil>0&&u.chargeHits.size===1));
  assert.ok(peak<40);
}
console.log('PASS Field combat, bolt displacement, armor, lanes, dragon balance and shield-wall contact');
