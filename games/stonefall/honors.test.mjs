import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match} from './match.js';
import {getMap} from './maps.js';
import {Encore} from './encore.js';
import {Chronicle,rotation,awardContracts,restoreHonors,recordHonors} from './honors.js';
import {pack,Replica} from './sync.js';
import {cleanBuild} from './build.js';

const game=(mode='team')=>new Match({mode,count:4,humans:4,seed:8,map:getMap('harbor'),name:'Lea'});
test('damage, parries and assists persist once, with MVP weighted toward objectives',()=>{
  const m=game('dom'),h=new Chronicle(m),p=m.players[0];
  const event=(type,by,target,detail)=>h.event(m,{type,by,target,weapon:2,x:0,y:0,z:0,...detail});
  m.time=30;h.update(m);
  event('impact',1,0,{parry:true});
  event('hit',0,1,{damage:55});
  event('hit',2,1,{damage:95});
  event('kill',2,1,{streak:1});
  event('kill',2,1,{streak:2});
  event('hit',1,0,{damage:65});
  p.captures=2;
  m.winner=0;m.players[2].kills=2;
  m.honors=h.results(m);
  assert.equal(m.honors.mvp.id,0);
  const save=restoreHonors(),day=new Date(2026,11,25);
  recordHonors(save,m,p,true,day);
  const persisted=restoreHonors(JSON.parse(JSON.stringify(save)));
  assert.equal(persisted.arena.assists,1);
  assert.equal(persisted.arena.parries,1);
  assert.equal(persisted.arena.taken,65);
  assert.equal(persisted.weapons[2].dealt,55);
  assert.equal(persisted.recent[0].stamp,+day);
  assert.equal(persisted.recent[0].mode,'dom');
});
test('rotation pays once, rolls over at local midnight and keeps the week until Monday',()=>{
  const h=restoreHonors(),d=new Date(2026,11,25,23,59);
  const delta=Object.fromEntries(rotation(h,d).flatMap(t=>t.tasks.map(([k])=>[k,10000])));
  const gear=Array(31).fill(1);
  const first=awardContracts(h,delta,gear,d);
  assert.ok(first.xp>3000);
  assert.equal(h.laurels,4);
  assert.equal(awardContracts(h,delta,gear,d).xp,0);
  const week=h.weekly.id;
  rotation(h,new Date(2026,11,26));
  assert.equal(h.weekly.id,week);
  assert.equal(h.daily.gear.some(Boolean),false);
  rotation(h,new Date(2026,11,28));
  assert.notEqual(h.weekly.id,week);
  assert.equal(h.weekly.gear.some(Boolean),false);
});
test('victory cosmetics are bounded and carried by the match snapshot',()=>{
  const m=game(),guest=game();
  m.players[0].pose=7;m.players[0].victoryTitle=2;
  assert.ok(new Replica(guest).receive(pack(m)));
  assert.equal(guest.players[0].pose,7);
  assert.equal(guest.players[0].victoryTitle,2);
  assert.equal(cleanBuild({pose:100}).pose,0);
  assert.equal(cleanBuild({victoryTitle:-1}).victoryTitle,0);
});
test('replay wraps, advances effects in order and leaves the final match untouched',()=>{
  const m=game('ffa'),clip=new Encore(m);
  for(let tick=0;tick<140;tick++){
    m.time=tick/15;m.players[0].x=tick/10;
    m.events=tick===125?[{type:'shot',by:0,weapon:2}]:[];
    clip.capture(m);
  }
  const p=m.players[1];
  m.time+=1/15;m.over=true;m.winner=0;p.hp=0;
  m.events=[{type:'kill',by:0,target:1,x:p.x,y:p.y,z:p.z,weapon:2}];
  clip.capture(m);
  const events=[],view={start(){},effect(e){events.push(e.type);},play(world){
    assert.equal(world.over,false);
    assert.notEqual(world.players[0],m.players[0]);
  }};
  assert.equal(clip.count,64);assert.ok(clip.start(m,view));
  let slices=0;while(clip.play(view,.05))assert.ok(++slices<200);
  assert.deepEqual(events,['shot','kill']);
  assert.equal(m.players[0].x,13.9);
  assert.equal(m.over,true);assert.equal(p.hp,0);
});

test('cinematic melee replay is optional and falls back when both side views are obstructed',()=>{
  for(const [finishers,blocked] of [[true,false],[false,false],[true,true]]){
    const m=game('ffa'),clip=new Encore(m);
    m.blocks=blocked?[-1,1].map(side=>({x0:side*1.5-.2,x1:side*1.5+.2,z0:-5,z1:5,h:5})):[];
    const [a,b]=m.players;
    Object.assign(a,{weapon:2,x:0,y:0,z:1});Object.assign(b,{x:0,y:0,z:-1});
    clip.capture(m);m.time=.1;m.over=true;b.hp=0;
    m.events=[{type:'shot',by:0,weapon:2,swing:0,swingMs:480},
      {type:'kill',by:0,target:1,x:0,y:1,z:-1,weapon:2}];
    clip.capture(m);
    let shown=false;
    const view={settings:{finishers},start(){},effect(){},play(world){
      if(world.finishCam){
        assert.ok(Number.isFinite(world.finishCam.x));assert.ok(world.finishPose);
        shown=true;
      }
    }};
    assert.ok(clip.start(m,view));
    while(clip.play(view,.04)){}
    assert.equal(shown,finishers&&!blocked);
    assert.equal(m.finishCam,undefined);assert.equal(b.hp,0);
  }
});
