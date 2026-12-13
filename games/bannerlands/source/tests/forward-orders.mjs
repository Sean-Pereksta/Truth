import assert from 'node:assert/strict';
import {Game,UNIT_DEFS} from '../../core.js';
import {formationCenter,placeFormation} from '../../formation-placement.js';
import {executePlayerCommand} from '../../multiplayer/authority.js';

function field(){
  const g=new Game({landscape:'open',scale:'standard',enemies:1,house:0,fogOfWar:false,seed:80932});
  g.units=[];g.buildings=[];g.byId.clear();g.castles=[];g.objectives=[];g.fortObstacles=null;
  for(const t of g.tiles){t.terrain='grass';t.feature=null;t.owner=0;t.capture=0;}
  g.navigation.invalidate();
  for(const s of g.teams){
    s.count=0;s.cap=2000;s.aiClock=1e9;s.heroTimer=0;s.gold=0;s.alive=true;
    const b=g.addBuilding(s.id,'keep',s.id?92:4,s.id?78:4);
    b.cooldown=1e9;b.spawnTimer=-1e9;
  }
  return g;
}
const tick=(g,seconds)=>{for(let i=0;i<Math.round(seconds*30);i++)g.update(1/30);};
const ids=troops=>troops.map(u=>u.id);
function troops(g,n,type='infantry',x=40,y=40,team=0){
  return Array.from({length:n},(_,i)=>{
    const u=g.addUnit(team,type,x,y+(i-(n-1)/2)*.4);
    u.facingX=team?-1:1;u.facingY=0;
    if(team){g.hold([u.id]);u.cooldown=1e9;}
    return u;
  });
}
function place(g,army,preset,angle=0){
  const result=placeFormation(g,ids(army),{...formationCenter(g,army),angle,preset,faceInPlace:true},UNIT_DEFS);
  assert.ok(result.ok,result.message);
  return result.formation;
}
function march(g,army){
  const result=executePlayerCommand(g,0,'bannerCommand',[ids(army),'advance',{}]);
  assert.ok(result.ok,result.message);
  return g.formationAdvances.get(army[0].order.advanceId);
}

for(const count of [4,12,23,40,100,250,500,1000]){
  for(const preset of ['shield','wedge','column']){
    const g=field(),army=troops(g,count);
    for(const u of army){u.x=40;u.y=40;}
    const f=place(g,army,preset,.52);
    assert.equal(f.slots.length,count);
    assert.equal(new Set(f.slots.map(s=>s.x+','+s.y)).size,count);
    if(preset==='wedge'){
      assert.ok(f.rowWidths[0]<f.rowWidths.at(-1));
      assert.ok(f.rowWidths.every((width,i)=>!i||width>=f.rowWidths[i-1]));
    }
    if(count>=12&&count<=100&&preset==='shield')assert.ok(f.ranks>=3&&f.ranks<=6);
    if(count>=12&&count<=500&&preset==='column')assert.ok(f.ranks>f.columns);
    for(const u of army){u.x=u.order.x;u.y=u.order.y;u.facingX=Math.cos(.52);u.facingY=Math.sin(.52);}
    const before=army.map(u=>[u.order.slotSide,u.order.slotBack]);
    const c=march(g,army);
    assert.equal(c.preset,preset);assert.ok(Math.abs(c.angle-.52)<.001);
    assert.deepEqual(army.map(u=>[u.order.slotSide,u.order.slotBack]),before);
    tick(g,.2);
    assert.ok(c.x>40&&c.y>40);
  }
}
console.log('PASS unique files and exact facing survive immediate Advance for 4–1,000 troops in all three shapes');

{
  const g=field(),cavalry=troops(g,6,'cavalry'),shields=troops(g,12,'shield_bearer'),bows=troops(g,6,'archer'),pikes=troops(g,6,'winter_pikeman');
  const army=[...bows,...pikes,...cavalry,...shields];
  place(g,army,'shield');
  const back=u=>u.order.slotBack;
  assert.ok(Math.max(...shields.map(back))<=Math.min(...pikes.map(back)));
  assert.ok(Math.max(...pikes.map(back))<=Math.min(...bows.map(back)));
  assert.ok(cavalry.every(u=>Math.abs(u.order.slotSide)>1.5));
  place(g,army,'wedge');
  assert.ok(Math.max(...cavalry.map(back))<=Math.min(...shields.map(back)));
  assert.ok(g.bannerCommand(ids(shields),'create',{}).ok);
  assert.ok(g.bannerCommand(ids(cavalry),'create',{}).ok);
  const c=march(g,army);
  assert.ok(army.every(u=>u.order.advanceId===c.id));
  g.hold(ids(army));tick(g,.1);
  assert.equal(g.formationAdvances.size,0);
  console.log('PASS shield front, pike support, cavalry wings or spearhead, ranged rear, unified command and Hold');
}
{
  const g=field(),army=troops(g,12);
  troops(g,5,'infantry',34,40,1);
  troops(g,5,'infantry',46,46,1);
  troops(g,1,'infantry',47,38,1);
  place(g,army,'column');
  const c=march(g,army);
  tick(g,3);
  assert.ok(c.x>41);assert.ok(Math.abs(c.angle)<.001);
  assert.equal(c.enemyId,undefined);
  const front=troops(g,4,'infantry',52,44,1);
  tick(g,1.2);
  assert.ok(c.angle>.05&&c.angle<.52);
  assert.ok(ids(front).includes(c.enemyId));
  console.log('PASS forward 60° acquisition, no chase of lone bait, side or rear units');
}
{
  const g=field(),army=troops(g,12),enemy=troops(g,6,'infantry',46,40,1);
  for(const u of enemy)u.hp=u.maxHp=5000;
  place(g,army,'column');
  const c=march(g,army);
  tick(g,9);assert.equal(c.status,'Engaged');assert.ok(enemy.some(u=>u.hp<5000));
  const halt=c.x;
  for(const u of enemy)u.hp=0;
  tick(g,2);assert.ok(c.x>halt+1);
  console.log('PASS fight in reach, then resume forward on clearing the front');
}
{
  const g=field(),foot=troops(g,12),bow=troops(g,4,'archer'),army=[...foot,...bow];
  const enemy=troops(g,6,'infantry',47,40,1);
  for(const u of enemy)u.hp=u.maxHp=5000;
  place(g,army,'shield');const c=march(g,army);
  let shot=0;
  for(let i=0;i<360;i++){
    g.update(1/30);
    if(!shot&&bow.some(u=>u.attackAnim>0)&&c.status==='Advancing')shot=c.x;
  }
  assert.ok(shot&&c.x>shot+.5);assert.equal(c.status,'Engaged');
  console.log('PASS ranged fire while infantry closes');
}
{
  const g=field(),army=troops(g,16);
  for(let y=0;y<g.H;y++)g.tileAt(40,y).terrain='water';
  for(const [i,u] of army.entries())u.x=i<12?39:43;
  g.navigation.invalidate();
  const center=formationCenter(g,army);
  assert.ok(center.x<40&&g.isWalkable(center.x,center.y));
  console.log('PASS blocked centroid uses reachable bank');
}
{
  const g=field(),troop=troops(g,16,'infantry',40,40,1);
  troops(g,5,'cavalry',44,40,0);g.hash.rebuild(g.units);
  g.aiIssue(troop,{x:44,y:40},'attack','defend');
  assert.ok(troop.every(u=>u.order.tactic==='shield'&&u.order.aiTask==='defend'));
  g.aiIssue(troop,{x:75,y:40},'attack','assault',{aiTarget:55});
  assert.ok(troop.every(u=>u.order.tactic==='column'&&u.order.mode==='advance'&&u.order.aiTarget===55));
  console.log('PASS rival response to nearby cavalry and organized assault missions');
}
{
  const g=field(),army=troops(g,6);
  place(g,army,'shield',Math.PI);
  const c=march(g,army);
  tick(g,.2);
  assert.equal(c.status,'Turning');assert.equal(c.x,40);
  tick(g,3);
  assert.ok(c.x<39);assert.ok(army.every(u=>u.facingX<-.95));
  console.log('PASS major reversals turn before advancing');
}
{
  // The angled approach across the corner used to remap all 320 slots to
  // a single file stretching behind the keep, leaving the rear inside town.
  const g=new Game({humanTeams:[0,1],landscape:'open',enemies:1,scale:'standard',fogOfWar:false,seed:44277});
  const keep=g.buildings.find(b=>b.team===0&&b.type==='keep');
  const fortify=action=>g.fortify({action,keepId:keep.id});
  g.teams[0].gold=10000;
  assert.ok(fortify('perimeter').ok);tick(g,12.2);
  assert.ok(fortify('close').ok);tick(g,.2);
  const army=g.group(0);
  for(let i=army.length;i<320;i++){
    army.push(g.addUnit(0,i%3?'infantry':'archer',keep.x+(i%12-6)*.35,keep.y+(Math.floor(i/12)%12-6)*.35));
  }
  const angle=Math.atan2(g.H/2-keep.y,g.W/2-keep.x),fx=Math.cos(angle),fy=Math.sin(angle);
  const before=army.map(u=>u.x*fx+u.y*fy);
  const f=place(g,army,'column',angle);
  assert.ok(Math.hypot(f.x-keep.x,f.y-keep.y)>g.buildingRadius(keep));
  const c=march(g,army);
  assert.ok(c.passageColumns>=10);
  tick(g,20);
  const moved=army.filter((u,i)=>u.x*fx+u.y*fy-before[i]>1);
  const stranded=army.filter(u=>Math.max(Math.abs(u.x-keep.x),Math.abs(u.y-keep.y))<3);
  assert.ok(moved.length>315,'Forward progress: '+moved.length);
  assert.ok(stranded.length<4,'Still inside the fort: '+stranded.length);
  assert.ok(c.passageColumns===f.columns,'Full width recovered');
  console.log('PASS mixed 320-troop column exits a completed fort and regains width');
}
