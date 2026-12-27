import assert from 'node:assert/strict';
import test from 'node:test';
import {Game,UNIT_DEFS} from '../../core.js';
import {placeFormation} from '../../formation-placement.js';

// Controlled comparison used in the flank replay. Both sides receive
// ordinary orders. No injected momentum, target hits or combat stat edits.
function makeRun(flank){
  const g=new Game({scale:'epic',seed:158,landscape:'open',enemies:1,house:0,houses:[0,1],humanTeams:[0,1],fogOfWar:false});
  for(const u of g.units)g.byId.delete(u.id);
  g.units=[];g.standards=[];g.captureUnitPresentation=true;
  for(const s of g.teams)s.count=0;
  for(const b of g.buildings)b.spawnTimer=-1e6;
  const angle=-.21,ca=Math.cos(angle),sa=Math.sin(angle);
  // A square array keeps exactly the same troop positions when it turns.
  const cx=132,cy=68,place=(a,b)=>({x:cx+a*ca-b*sa,y:cy+a*sa+b*ca});
  const local=u=>({a:(u.x-cx)*ca+(u.y-cy)*sa,b:(u.y-cy)*ca-(u.x-cx)*sa});
  for(const t of g.tiles){
    const {a,b}=local(t);
    if(a<-17||a>7||Math.abs(b)>8)continue;
    t.terrain='grass';t.feature=null;t.height=0;t.value=1;t.owner=-1;
  }
  g.navigation.invalidate();
  // Keep improvements and terrain bonuses out of the charge lane.
  g.farms=g.farms.filter(f=>{const {a,b}=local(f);return Math.abs(a+5)>17||Math.abs(b)>11;});
  const pikes=[],horses=[],ids=units=>units.map(u=>u.id);
  const facing=angle+(flank?-Math.PI/2:Math.PI);
  for(let row=0;row<10;row++)for(let col=0;col<10;col++){
    const p=place((row-4.5)*.52,(col-4.5)*.52);
    const u=g.addUnit(0,'winter_pikeman',p.x,p.y);
    u.facingX=Math.cos(facing);u.facingY=Math.sin(facing);
    pikes.push(u);
  }
  const placed=placeFormation(g,ids(pikes),{x:cx,y:cy,preset:'pike',angle:facing,ranks:10,lockFacing:true},UNIT_DEFS);
  if(!placed.ok)throw Error(placed.message);
  g.hold(ids(pikes));
  for(let row=0;row<5;row++)for(let col=0;col<8;col++){
    const p=place(-10.34-row*.75,(col-3.5)*.65);
    const u=g.addUnit(1,'cavalry',p.x,p.y);
    u.facingX=ca;u.facingY=sa;horses.push(u);
  }
  g.hold(ids(horses));g.hash.rebuild(g.units);g.vision.update(true);
  for(let i=0;i<36;i++)g.update(1/30);
  assert.equal(g.attackNearest(ids(horses)).count,horses.length);
  const front=-4.5*.52,reached=new Set(),gallop=new Set();
  let depth=0,braces=0,firstHit=null,ticks=0;
  const count=units=>units.filter(u=>u.hp>0).length;
  const loss=units=>Math.round(units.reduce((n,u)=>n+u.maxHp-Math.max(0,u.hp),0));
  const damage=g.damage;
  g.damage=function(u,n,source){
    if(source?.impactKind==='brace')braces++;
    if(firstHit===null)firstHit=ticks;
    return damage.call(this,u,n,source);
  };
  function state(){
    return {ticks,pikes:count(pikes),riders:count(horses),pikeDamage:loss(pikes),riderDamage:loss(horses),
      depth:+depth.toFixed(2),crossed:reached.size,impacts:g.stats.chargeImpacts,braces,firstHit,charges:gallop.size,
      ready:pikes.filter(u=>u.hp>0&&u.spearState==='braced').length};
  }
  function step(){
    ticks++;g.update(1/30);
    for(const u of horses)if(u.hp>0){
      if(u.charging)gallop.add(u.id);
      const {a,b}=local(u);
      if(Math.abs(b)<=2.6&&a>front&&a<=-front){
        reached.add(u.id);depth=Math.max(depth,a-front);
      }
    }
  }
  return {g,step,state};
}
test('the same tap-A charge hits a 90 degree flank harder than a planted pike front',()=>{
  const frontal=makeRun(false),flank=makeRun(true);
  const starting=trial=>trial.g.units.map(u=>[u.id,u.team,u.type,u.x,u.y,u.hp,u.cooldown]);
  assert.deepEqual(starting(frontal),starting(flank));
  assert.equal(frontal.state().ready,100);
  assert.equal(flank.state().ready,100);
  for(let i=0;i<270;i++){frontal.step();flank.step();}
  const a=frontal.state(),b=flank.state();
  assert.equal(a.charges,40);assert.equal(b.charges,40);
  assert.ok(a.braces>0&&a.braces>b.braces,'a braced spear can intercept frontally at reach');
  assert.ok(b.impacts>a.impacts&&b.pikeDamage>a.pikeDamage);
  assert.ok(b.crossed>a.crossed&&b.depth>a.depth,'measure entry inside the original frontage');
  assert.ok(b.pikes<a.pikes&&b.riders>a.riders);
  assert.ok(b.riders<40,'the exposed side still fights back');
  console.log(JSON.stringify({frontal:a,flank:b}));
});
