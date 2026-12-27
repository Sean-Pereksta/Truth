import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {Game} from '../../core.js';

const Hash=new Game({scale:'standard',enemies:1,seed:44277}).hash.constructor;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function fullRebuild(units){
  for(const bucket of this.buckets)bucket.length=0;
  for(const u of units)if(u.hp>0){const x=clamp(Math.floor(u.x/this.size),0,this.w-1),y=clamp(Math.floor(u.y/this.size),0,this.h-1);this.buckets[y*this.w+x].push(u);}
}
let seed=44277,cases=0;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const test=(name,fn)=>{fn();cases++;console.log('PASS '+name);};

test('Sparse rebuilds preserve every local query and combat insertion order through movement, death and spawning',()=>{
  const actual=new Hash(360,280),reference=new Hash(360,280);
  reference.rebuild=fullRebuild;
  // Disable all occupancy shortcuts on the independently rebuilt reference.
  reference.flags.fill(0xffff);
  const troops=Array.from({length:1400},(_,id)=>({id,hp:100,x:random()*360,y:random()*280}));
  for(let frame=0;frame<16;frame++){
    for(const u of troops){u.x+=(random()-.5)*8;u.y+=(random()-.5)*8;if(random()<.03)u.hp=0;}
    troops.push({id:troops.length,hp:100,x:random()*360,y:random()*280});
    actual.rebuild(troops);reference.rebuild(troops);
    for(let query=0;query<100;query++){
      const x=random()*360,y=random()*280,r=random()*12,a=[],b=[];
      actual.visit(x,y,r,u=>a.push(u.id));reference.visit(x,y,r,u=>b.push(u.id));
      const cells=[],count=actual.queryBuckets(x,y,r,cells);
      assert.deepEqual(cells.slice(0,count).flat().map(u=>u.id),b);
      assert.deepEqual(a,b,'Broad-phase candidates retain the full-scan order.');
    }
  }
  actual.rebuild([]);const remaining=[];actual.visit(180,140,400,u=>remaining.push(u.id));assert.deepEqual(remaining,[]);
  actual.rebuild([troops[0],{id:9999,hp:100,x:10,y:10}]);const spawned=[];actual.visit(10,10,.1,u=>spawned.push(u.id));assert.ok(spawned.includes(9999));
});

test('A sparse continent clears at most one bucket per previously living troop',()=>{
  const hash=new Hash(360,280),troops=Array.from({length:1120},(_,id)=>({id,hp:100,x:10+id%40*.4,y:10+Math.floor(id/40)*.4}));
  let resets=0;
  hash.buckets=hash.buckets.map(bucket=>new Proxy(bucket,{set(target,key,value){if(key==='length'&&value===0)resets++;return Reflect.set(target,key,value);}}));
  hash.rebuild(troops);resets=0;hash.rebuild(troops);
  assert.ok(resets>0&&resets<=troops.length,'Rebuilding must scale with occupied ground, not world area.');
  for(const u of troops)u.hp=0;hash.rebuild(troops);resets=0;hash.rebuild(troops);assert.equal(resets,0,'An empty world needs no bucket clearing.');
});

test('Hostile queries skip friendly-only buckets and keep mixed bucket order',()=>{
  const hash=new Hash(32,32);
  const troops=[0,0,1,2,0,15].map((team,id)=>({id,team,hp:100,x:id<2?2:4,y:3}));
  for(const foe of [0,1,2,15]){
    hash.rebuild(troops);
    const all=[],filtered=[];
    hash.visit(3,3,4,u=>{if(u.team!==foe)all.push(u.id);});
    hash.visit(3,3,4,u=>{if(u.team!==foe)filtered.push(u.id);},foe);
    assert.deepEqual(filtered,all);
    const cells=[],count=hash.queryBuckets(3,3,4,cells,foe);
    assert.deepEqual(cells.slice(0,count).flat().filter(u=>u.team!==foe).map(u=>u.id),all);
    troops[2].x=2;troops[3].hp=0;
  }
});

test('Spear threat queries retain only live riders in the original search order',()=>{
  const hash=new Hash(40,40);
  const troops=['cavalry','archer','storm_rider','thorn_lancer','infantry','sun_horse_archer','lance_champion'].map((type,id)=>({
    id,type,team:id===0?0:1,x:4+id%3,y:4+id%2,hp:150
  }));
  for(let frame=0;frame<4;frame++){
    hash.rebuild(troops);
    const riders=[],all=[];
    hash.visit(5,5,7.2,u=>{if(!['infantry','archer'].includes(u.type))all.push(u.id);},0);
    hash.visit(5,5,7.2,u=>riders.push(u.id),0,true);
    assert.deepEqual(riders,all);
    if(frame===0){troops[2].x=24;troops[3].hp=0;}
    if(frame===1)for(const u of troops)if(u.type!=='archer')u.hp=0;
    if(frame===2)troops[3].hp=150;
  }
});

test('Scoring bounds preserve a farther priority target and stable ties',()=>{
  const g=new Game({scale:'standard',enemies:1,landscape:'open',seed:44277});
  g.units=[];g.buildings=[];g.byId.clear();
  for(const t of g.tiles)t.terrain='grass';
  g.navigation.invalidate();
  const shooter=g.addUnit(0,'tollhouse_crossbow',30,30);
  shooter.order={mode:'attack',priority:'cavalry'};
  const first=g.addUnit(1,'infantry',30,29);
  const second=g.addUnit(1,'infantry',30,31);
  const preferred=g.addUnit(1,'thorn_lancer',30,32);
  g.hash.rebuild(g.units);
  assert.equal(g.findTarget(shooter),preferred);
  shooter.order.priority=null;
  assert.equal(g.findTarget(shooter),first);
  first.hp=0;
  assert.equal(g.findTarget(shooter),second);
});

console.log(`${cases} spatial performance regression checks passed.`);
if(process.argv.includes('--benchmark')){
  const troops=Array.from({length:1120},(_,id)=>({id,hp:100,x:10+id%40*.4,y:10+Math.floor(id/40)*.4}));
  const run=method=>{const hash=new Hash(360,280);hash.rebuild=method;for(let i=0;i<100;i++)hash.rebuild(troops);const start=performance.now();for(let i=0;i<1000;i++)hash.rebuild(troops);return performance.now()-start;};
  const before=[],after=[];for(let i=0;i<5;i++){before.push(run(fullRebuild));after.push(run(Hash.prototype.rebuild));}
  const median=values=>values.sort((a,b)=>a-b)[2];
  console.log(JSON.stringify({scenario:'1120 troops on a continent, 1000 spatial rebuilds',baselineMs:median(before),currentMs:median(after),speedup:median(before)/median(after)}));
}
