// Reproducible, bounded simulation-only workloads. Run with
// node source/tests/age-of-sieges-benchmark.mjs [infantry|mixed|cavalry|sieges|bridge|campaign|endurance|realm]
// No rendering, network transport or frame throttling is included.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {Game} from '../../core.js';

// Optional sample digest is computed outside the measured interval. Compare
// the same ordered scenarios on both revisions, using the same JS runtime.
const trace=process.argv.includes('--trace')?createHash('sha256'):null;
const seed=4828,dt=1/30;
const fix=x=>Math.round(x*100)/100;
const ids=list=>list.map(u=>u.id);
const good=r=>assert.ok(r.ok,r.message);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function simulate(g,seconds,observe=()=>{}){
  const start=g.time,ticks=seconds*30,samples=[];
  for(let tick=0;tick<ticks;tick++){
    const before=performance.now();
    g.update(dt);
    samples.push(performance.now()-before);
    if(trace&&(tick%10===0||tick===ticks-1)){
      trace.update(JSON.stringify(g.units.map(u=>[u.id,u.type,u.hp,u.x,u.y,u.phase,u.charge,u.cooldown,u.facingX,u.facingY,u.order?.mode,u.target?.id])));
    }
    if(tick%6===0)observe(tick);
  }
  assert.ok(Math.abs(g.time-start-seconds)<1e-6,'Match must run for the full window');
  for(const item of [...g.units,...g.buildings]){
    assert.ok([item.hp,item.x,item.y].every(Number.isFinite),'Finite world state');
    if(item.hp>0){
      assert.ok(g.byId.has(item.id));
      assert.ok(g.isWalkable(item.x,item.y),'Live entity remains on playable terrain');
    }
  }
  const sorted=samples.slice().sort((a,b)=>a-b);
  const pct=p=>fix(sorted[Math.ceil(ticks*p)-1]);
  return {trace:trace?.copy().digest('hex').slice(0,20),seconds,ticks,meanMs:fix(samples.reduce((a,b)=>a+b)/ticks),
    p50Ms:pct(.5),p95Ms:pct(.95),maxMs:pct(1),over33ms:samples.filter(x=>x>1000*dt).length};
}
function field(kind,count){
  const g=new Game({seed,scale:'standard',landscape:'open',enemies:1,humanTeams:[0,1]});
  const cavalry=kind==='cavalry',mixed=kind==='mixed';
  // Replace the default household troops. Keep the campaign systems ticking
  // but prevent recruitment from changing the starting workload.
  g.units=[];g.standards=[];g.byId=new Map(g.buildings.map(b=>[b.id,b]));
  const cx=g.W/2,cy=g.H/2;
  for(const s of g.teams){
    s.count=0;
    if(mixed){
      // Four captured keeps add 240 capacity to the base limit of 280.
      for(let j=0;j<4;j++)g.addBuilding(s.id,'keep',s.id?g.W-5:5,26+9*j);
    }
  }
  for(const b of g.buildings)b.spawnTimer=-1e6;
  g.recount();
  const files=mixed?25:20,spacing=cavalry?.71:.58,gap=cavalry?4:1.5;
  for(const side of [0,1]){
    assert.ok(g.teams[side].cap>=count);
    for(let i=0;i<count;i++){
      const rank=Math.floor(i/files),file=i%files;
      const type=mixed?(rank<9?'infantry':rank<13?'cavalry':rank<19?'archer':'siege'):kind;
      const x=cx+(side?1:-1)*(gap+rank*spacing),y=cy+(file-(files-1)/2)*spacing;
      assert.ok(g.navigation.isClearPoint(x,y,.27));
      g.addUnit(side,type,x,y);
    }
  }
  g.hash.rebuild(g.units);
  assert.equal(g.units.length,count*2);
  const cohort=50,point=side=>({x:cx+(side?-9:9),y:cy});
  const start=performance.now();
  for(const side of [0,1]){
    const soldiers=g.group(side);
    for(let first=0;first<count;first+=cohort){
      const members=ids(soldiers.slice(first,first+cohort));
      good(g.bannerCommand(members,'create',{name:'Company '+first,behavior:'keep'},side));
    }
    good(g.bannerCommand(ids(soldiers),'charge',{point:point(side)},side));
  }
  const ordersMs=fix(performance.now()-start);
  assert.ok(g.units.every(u=>u.order?.bannerOrder==='charge'));
  let peakCharging=0,peakProjectiles=0;
  const timing=simulate(g,8,()=>{
    peakCharging=Math.max(peakCharging,g.units.filter(u=>u.charging&&u.hp>0).length);
    peakProjectiles=Math.max(peakProjectiles,g.projectiles.length);
  });
  const armies=g.teams.map(s=>g.group(s.id));
  const losses=armies.map(force=>count-force.length);
  assert.ok(g.stats.battles>0,'The armies entered combat');
  assert.ok(armies.every(list=>list.some(u=>u.hp<u.maxHp)),'Both sides exchanged damage');
  if(cavalry)assert.ok(peakCharging>0&&g.stats.chargeImpacts>0,'Cavalry built momentum and made contact');
  if(mixed)assert.ok(peakProjectiles>0,'The rear ranks fired');
  const alive=armies.flat();
  let nearStacked=0;
  // Check for near-identical unit centers once, outside the timed loop.
  for(let i=0;i<alive.length;i++)for(let j=i+1;j<alive.length;j++)if(distance(alive[i],alive[j])<.04)nearStacked++;
  assert.ok(nearStacked<=Math.ceil(count*.02),'Excessive persistent stacking at the end of combat');
  return {kind,perSide:count,ordersMs,...timing,attacks:g.stats.battles,losses,nearStacked,peakCharging,
    impacts:g.stats.chargeImpacts,peakProjectiles};
}

function sieges(){
  const g=new Game({seed,scale:'standard',landscape:'open',enemies:3,humanTeams:[0,1]});
  const targets=[2,3].map(side=>g.buildings.find(b=>b.team===side&&b.type==='keep'));
  for(const k of targets){
    assert.equal(g.isHuman(k.team),false);
    g.teams[k.team].gold=2200;
    good(g.fortify({action:'perimeter',kind:'palisade',keepId:k.id},k.team));
    good(g.fortify({action:'appoint',preset:'Defensive',keepId:k.id},k.team));
  }
  // Let crews build the walls and let normal AI response timers resume.
  for(let i=0;i<16*30;i++)g.update(dt);
  const fronts=targets.map((k,team)=>{
    const dir=k.x<g.W/2?1:-1;
    const walls=g.buildings.filter(b=>b.fort===k.id&&b.progress===1);
    assert.ok(walls.length>=16,'Completed defenses');
    const gate=walls.find(b=>b.type==='gatehouse'&&(b.x-k.x)*dir>2);
    assert.ok(gate);
    const soldiers=g.group(team).filter(u=>u.type==='infantry'||u.type==='archer');
    for(const [i,u]of soldiers.entries()){
      u.x=k.x+dir*(6.6+Math.floor(i/10)*.53);u.y=k.y+(i%10-4.5)*.55;
    }
    const guns=Array.from({length:4},(_,j)=>g.addUnit(team,'siege',k.x+dir*7.5,k.y+(j-1.5)*.72));
    g.hash.rebuild(g.units);
    good(g.siegeCommand(ids(soldiers),'lay',k.id,null,team));
    good(g.siegeCommand(ids(soldiers.slice(0,16)),'blockade',k.id,null,team));
    good(g.siegeCommand(ids(guns),'bombard',k.id,gate.id,team));
    return {k,gate,walls,soldiers:soldiers.slice(16),team,maxManned:0,closed:false,alarmed:false,damage:false,breach:false};
  });
  let parallelTicks=0;
  const timing=simulate(g,14,tick=>{
    if(fronts.every(f=>f.k.blockaded&&f.k.supply<100))parallelTicks++;
    for(const f of fronts){
      const {k,gate,walls,team,soldiers}=f;
      if(tick===90)good(g.siegeCommand(ids(soldiers.filter(u=>u.hp>0)),'assault',k.id,null,team));
      f.maxManned=Math.max(f.maxManned,k.manned||0);
      f.closed||=walls.some(b=>b.type==='gatehouse'&&!b.open);
      f.alarmed||=k.threatened&&k.alarmAt>g.time;
      f.damage||=gate.hp<gate.maxHp;
      f.breach||=k.breaches?.length>0;
    }
  });
  const defenders=fronts.map(f=>({team:f.k.team,maxManned:f.maxManned,closed:f.closed,alarmed:f.alarmed,
    damage:f.damage,breach:f.breach,supply:fix(f.k.supply)}));
  assert.ok(parallelTicks>=5,'Both blockades cut supplies simultaneously');
  for(const f of defenders){
    assert.ok(f.maxManned>0&&f.closed&&f.alarmed,'Each AI used garrisons, alarms and gates: '+JSON.stringify(f));
    assert.ok(f.damage&&f.breach,'Both attackers breached a gate');
  }
  return {kind:'sieges',...timing,parallelSamples:parallelTicks,defenders};
}

function bridge(){
  const g=new Game({seed,scale:'standard',landscape:'open',enemies:1,humanTeams:[0,1]});
  g.units=[];g.standards=[];g.byId=new Map(g.buildings.map(b=>[b.id,b]));
  for(const b of g.buildings)b.spawnTimer=-1e6;
  for(const s of g.teams)s.count=0;
  // A three-tile deck, one crossing and two separately commanded companies.
  for(let y=1;y<g.H-1;y++)for(let x=53;x<56;x++){
    const t=g.tileAt(x,y);t.terrain='water';t.feature=y>=46&&y<=48?'bridge':null;t.featureAxis='x';
  }
  g.navigation.invalidate();
  const columns=[];
  for(let i=0;i<2;i++){
    const units=Array.from({length:80},(_,j)=>{
      const u=g.addUnit(0,'infantry',47-i*8-Math.floor(j/16)*.51,47.5+(j%16-7.5)*.51);
      u.facingX=1;u.facingY=0;
      return u;
    });
    g.hash.rebuild(g.units);
    good(g.bannerCommand(ids(units),'create',{name:'Bridge company '+i,behavior:'keep',tactics:{drill:'line',files:16}}));
    good(g.bannerCommand(ids(units),'advance',{point:{x:69-i*8,y:47.5}}));
    const cohort=g.formationAdvances.get(units[0].order.advanceId);
    columns.push({units,cohort,width:cohort.columns,min:cohort.columns,expanded:false});
  }
  const timing=simulate(g,35,()=>{
    for(const col of columns){
      const {cohort,units}=col;
      if(cohort.crossing)col.min=Math.min(col.min,cohort.passageColumns);
      if(col.min<col.width&&!cohort.crossing&&cohort.x>56)col.expanded=true;
      for(const u of units)assert.ok(g.isWalkable(u.x,u.y),'No marching off the deck');
    }
  });
  const fronts=columns.map(({width,min,expanded,units})=>({width,min,expanded,crossed:units.filter(u=>u.x>56).length}));
  for(const f of fronts)assert.ok(f.min<f.width&&f.expanded&&f.crossed===80,'Bridge compression and reformation: '+JSON.stringify(fronts));
  return {kind:'bridge',...timing,fronts};
}
function campaign(seconds=120){
  const g=new Game({seed,scale:'standard',landscape:'crownlands',enemies:3,humanTeams:[],difficulty:'veteran'});
  assert.ok(g.teams.every(s=>!g.isHuman(s.id)));
  const initial=g.buildings.length,initialTerritory=g.teams.map(s=>s.tiles);
  let peakUnits=0,peakStructures=0,peakDefenses=0;
  let siegeSamples=0,peakBreaches=0,sampledUnits=0;
  const timing=simulate(g,seconds,tick=>{
    if(tick%30===0){
      const keeps=g.buildings.filter(b=>b.type==='keep');
      if(keeps.some(k=>k.siegeStage))siegeSamples++;
      peakBreaches=Math.max(peakBreaches,keeps.reduce((n,k)=>n+(k.breaches?.length||0),0));
      sampledUnits=Math.max(sampledUnits,g.units.length);
    }
    peakUnits=Math.max(peakUnits,g.units.length);
    peakStructures=Math.max(peakStructures,g.buildings.length);
    peakDefenses=Math.max(peakDefenses,g.buildings.filter(b=>b.fort).length);
  });
  assert.ok(g.teams.every(s=>s.aiPlan&&Number.isFinite(s.gold)),'Autonomous house decisions');
  const castellans=g.buildings.filter(b=>b.type==='keep'&&b.castellan&&b.castellan!=='Manual').length;
  assert.ok(peakStructures>initial,'Rivals invest in new buildings');
  assert.ok(peakDefenses>0,'Rivals budget for fortifications during their opening');
  assert.ok(g.teams.every((s,i)=>s.tiles>initialTerritory[i]),'All houses expand their territory');
  assert.ok(castellans>=g.teams.length,'Rivals appoint autonomous defenders');
  if(seconds>=300)assert.ok(siegeSamples>0&&peakBreaches>0,'Rivals launched a siege and opened a breach');
  return {kind:seconds>=300?'endurance':'campaign',...timing,peakUnits,sampledUnits,siegeSamples,peakBreaches,initial,peakStructures,peakDefenses,castellans,attacks:g.stats.battles};
}

const cases={infantry:()=>field('infantry',100),mixed:()=>field('mixed',500),cavalry:()=>field('cavalry',100),sieges,bridge,campaign};
const requested=process.argv.slice(2).filter(arg=>arg!=='--trace');
if(requested.includes('endurance'))cases.endurance=()=>campaign(300);
// Opt in to a full-size, autonomous campaign. Use when tuning simulation
// costs that only show up once houses have different powers and wall crews.
if(requested.includes('realm'))cases.realm=()=>{
  const seed=44277;
  const g=new Game({scale:'continent',landscape:'riverlands',enemies:15,seed,difficulty:'conqueror',fogOfWar:true,humanTeams:[]});
  g.captureUnitPresentation=true;
  let peak=0;
  const timing=simulate(g,100,()=>{peak=Math.max(peak,g.units.length);});
  assert.ok(g.teams.every(s=>!g.isHuman(s.id)&&s.aiPlan));
  assert.ok(g.stats.battles>0&&peak>1100);
  return {kind:'realm',seed,...timing,peak,units:g.units.length,attacks:g.stats.battles,
    structures:g.buildings.filter(b=>b.hp>0).length,recovery:g.farms.filter(f=>f.recoveryUntil>g.time).length};
};
console.log(JSON.stringify({runtime:process.version,seed,simulationHz:30,includesColdTicks:true,rendering:false}));
for(const id of requested.length?requested:Object.keys(cases)){
  assert.ok(Object.hasOwn(cases,id),'Unknown benchmark case');
  console.log(JSON.stringify(cases[id]()));
}
