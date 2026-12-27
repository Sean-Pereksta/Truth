import assert from 'node:assert/strict';
import test from 'node:test';
import {Game,AI_DIFFICULTIES} from '../../core.js';
import {WarVision} from '../../vision.js';
import {validateCampaignConfig} from '../../multiplayer/authority.js';
import {raidApproach,dispatchRaid,advanceRaid,raidOvermatched,scoutVantage} from '../../raid-planning.js';
import {sendForagers} from '../../farm-strategy.js';

function fixture(difficulty='conqueror',fogOfWar=true){
  const g=new Game({difficulty,fogOfWar,landscape:'open',scale:'standard',seed:44277,enemies:1});
  g.units=[];g.buildings=[];g.farms=[];g.castles=[];g.objectives=[];g.byId.clear();g.time=90;
  for(const t of g.tiles){t.feature=null;t.terrain='grass';t.owner=-1;t.claim=-1;t.capture=0;}
  g.navigation.invalidate();g.vision=new WarVision(g);
  for(const s of g.teams){s.count=0;s.cap=300;s.gold=0;s.aiPlan=null;s.strategy='mass';}
  const s=g.teams[1],home=s.home={x:20.5,y:40.5};
  g.addBuilding(1,'keep',home.x,home.y);
  const army=Array.from({length:80},(_,i)=>g.addUnit(1,i<20?'cavalry':'infantry',17+(i%10)*.8,37+Math.floor(i/10)*.8));
  const plan=g.aiPlanFor(s);
  const refresh=()=>{g.hash.rebuild(g.units);g.vision.update(true);};
  refresh();
  return {g,s,home,army,plan,refresh};
}
const goal={x:68.5,y:40.5};

test('Five difficulty levels use the same public rules in local and hosted games',()=>{
  assert.deepEqual(Object.keys(AI_DIFFICULTIES),['relaxed','standard','veteran','warlord','conqueror']);
  const counts=[];
  for(const difficulty of Object.keys(AI_DIFFICULTIES)){
    assert.equal(validateCampaignConfig({difficulty,fogOfWar:true}).difficulty,difficulty);
    const {g,s,army,plan}=fixture(difficulty);
    g.aiFogScouts(s,plan,army,new Set());
    const scouts=army.filter(u=>g.aiTaskOf(u)==='scout');
    counts.push(scouts.length);
    if(difficulty==='conqueror'){
      for(const u of scouts)for(const v of scouts)if(u!==v)assert.ok(Math.hypot(u.order.x-v.order.x,u.order.y-v.order.y)>4);
      assert.ok(scouts.some(u=>u.order.x>g.W*.7));
    }
  }
  assert.deepEqual(counts,[2,3,4,5,6]);
  assert.throws(()=>validateCampaignConfig({difficulty:'toString'}));
});

test('Defensive houses retain a patrol and send independent probes at high difficulty',()=>{
  const {g,s,army,plan}=fixture();
  plan.style='defensive';
  for(const t of g.tiles)if(t.x>15&&t.x<25&&t.y>35&&t.y<46)t.owner=s.id;
  g.vision.update(true);
  g.aiFogScouts(s,plan,army,new Set());
  const scouts=army.filter(u=>g.aiTaskOf(u)==='scout');
  assert.equal(scouts.filter(u=>u.order.mode==='patrol').length,1);
  assert.equal(scouts.filter(u=>u.order.mode==='move').length,4);
});

test('The safer flank changes sides with a spotted watchtower, with bounded path searches',()=>{
  for(const sign of [-1,1]){
    const {g,s,home,refresh}=fixture('conqueror',false);
    g.addBuilding(0,'tower',46.5,goal.y+sign*3);
    refresh();
    const start=g.navigation.stats.routeSearches;
    const route=raidApproach(g,s,home,goal);
    assert.ok(route.waypoint);
    assert.ok((route.waypoint.y-goal.y)*sign<0);
    assert.ok(g.navigation.stats.routeSearches-start<=9);
  }
});

test('Unseen patrols and fortifications cannot steer a raid or trigger a withdrawal',()=>{
  const {g,s,home,army,refresh}=fixture();
  const before=raidApproach(g,s,home,goal);
  g.addBuilding(0,'tower',46.5,43.5);
  for(let i=0;i<18;i++)g.addUnit(0,'cavalry',goal.x+.1*i,goal.y);
  refresh();
  assert.deepEqual(raidApproach(g,s,home,goal),before);
  assert.equal(raidOvermatched(g,s,army.slice(0,8),goal,{}),false);
  const spotter=g.addUnit(1,'cavalry',goal.x-5,goal.y);
  refresh();
  assert.equal(raidOvermatched(g,s,army.slice(0,8),goal,{}),true);
  Object.assign(spotter,{x:46.5,y:46.5});refresh();
  assert.ok(raidApproach(g,s,home,goal).waypoint.y<goal.y);
});

test('A woodland survey closes to the actual forest vision limit',()=>{
  const {g,s,army,refresh}=fixture();
  const scout=army[0];
  const open=scoutVantage(g,scout,{...goal,inspect:true});
  for(const t of g.tiles)if(t.x>=64&&t.x<73&&t.y>=36&&t.y<45)t.terrain='forest';
  g.navigation.invalidate();refresh();
  const covered=scoutVantage(g,scout,{...goal,inspect:true});
  Object.assign(scout,open);refresh();assert.equal(g.isVisibleTo(s.id,goal),false);
  Object.assign(scout,covered);refresh();assert.equal(g.isVisibleTo(s.id,goal),true);
});

function screen(){
  const f=fixture(),{g,s,plan,refresh}=f;
  const post=g.addBuilding(0,'workshop',goal.x,goal.y);
  const scout=g.addUnit(1,'cavalry',goal.x-5,goal.y);
  const guards=Array.from({length:8},(_,i)=>g.addUnit(0,'infantry',goal.x-1,goal.y+i*.25));
  const assessment=()=>g.aiCampaignAssessment(s,plan,true).rivals.flatMap(r=>r.targets).find(t=>t.target.id===post.id);
  refresh();
  assert.equal(assessment().departed,0);
  for(const u of guards)u.x+=19;
  g.time+=6;refresh();
  return {...f,guards,scout,assessment,post};
}

test('Only guards spotted leaving a still-observed post can trigger a surprise attack before muster',()=>{
  const {g,s,plan,army,guards,post,assessment,refresh}=screen();
  plan.nextAttackAt=g.time+10;
  assert.equal(assessment().departed,0);
  assert.equal(g.aiStrikePlan(s,plan,army),null);
  g.addUnit(1,'cavalry',guards[0].x+4,goal.y);refresh();
  assert.equal(assessment().departed,guards.length);
  const choice=g.aiStrikePlan(s,plan,army);
  assert.equal(choice.target.id,post.id);assert.ok(choice.exploit);
  g.time+=26;refresh();assert.equal(assessment().departed,0);
});

test('The second force cannot take the reserve or keep fighting after an emergency recall',()=>{
  const {g,s,army,plan,post}=screen();
  const guards=army.slice(0,14),committed=new Set(army.slice(14,19).map(u=>u.id));
  const reserved=new Set([...committed,...guards.map(u=>u.id)]);
  g.aiPressureFront(s,plan,army,committed,guards);
  assert.equal(plan.secondary.targetId,post.id);
  const ids=plan.secondary.cohort;
  assert.ok(ids.every(id=>!reserved.has(id)));
  assert.ok(army.length-reserved.size-ids.length>=plan.min);
  g.aiPressureFront(s,plan,army,new Set(),guards,true);
  assert.equal(plan.secondary,null);
  assert.ok(ids.every(id=>g.aiTaskOf(g.byId.get(id))==='muster'));
});

test('Spotters follow a watch through the fog and avoid crossfire between two posts',()=>{
  const {g,s,plan,army,refresh}=fixture();
  const target=g.addBuilding(0,'tower',goal.x,goal.y);
  const send=()=>g.aiPressureFront(s,plan,army,new Set(),army.slice(0,12));
  refresh();send();assert.ok(!plan.secondary,'hidden tower');
  g.time+=4;
  g.addUnit(1,'cavalry',goal.x-5,goal.y);
  const covering=g.addBuilding(0,'tower',goal.x-4,goal.y+4);
  refresh();send();assert.ok(!plan.secondary,'overlapping towers');
  g.time+=4;covering.hp=0;
  refresh();send();assert.equal(plan.secondary.targetId,target.id);
});

test('Raiders clear a flank before attacking, then split into a screen and focused strike',()=>{
  const {g,s,army,post,refresh}=screen();
  const mission={},party=army.slice(0,9),waypoint={x:41.5,y:26.5};
  dispatchRaid(g,party,post,'pressure',mission,{waypoint,flankTimeout:30});
  assert.ok(party.every(u=>u.order.mode==='move'));
  for(const u of party)Object.assign(u,waypoint);
  advanceRaid(g,party,post,'pressure',mission);
  assert.ok(party.every(u=>u.order.mode==='attack'&&!u.order.targetId));
  for(const u of party)Object.assign(u,{x:post.x-6,y:post.y});
  refresh();advanceRaid(g,party,post,'pressure',mission);
  assert.equal(party.filter(u=>u.order.targetId===post.id).length,6);
  assert.equal(g.isVisibleTo(s.id,post),true);
});

test('A farm raid breaks off on observed relief and avoids an immediate repeat',()=>{
  const {g,s,army,plan,refresh}=fixture('conqueror',false);
  const site={id:0,x:52.5,y:40.5,level:3,radius:2.75,ownerAlliance:0,ownerTeam:0,
    castleId:8,upgrades:[],contested:false,recoveryUntil:0,claimant:null,capture:0};
  g.farms=[site];plan.phase='advance';plan.targetTeam=0;
  const send=()=>sendForagers(g,s,plan,army,new Set(),[],false);
  send();
  const ids=plan.foraging.ids;
  assert.ok(ids.length>=7);
  for(let i=0;i<22;i++)g.addUnit(0,'cavalry',site.x,site.y+i*.08);
  g.time+=3;refresh();send();
  assert.equal(plan.foraging,null);
  assert.ok(ids.every(id=>g.aiTaskOf(g.byId.get(id))==='muster'));
  assert.equal(plan.lastForage,site.id);assert.ok(plan.retryFarmAt>g.time);
});
