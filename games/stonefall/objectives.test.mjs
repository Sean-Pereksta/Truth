import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match} from './match.js';
import {getMap} from './maps.js';
import {tickObjectives} from './objectives.js';
import {pack,Replica} from './sync.js';
const dt=1/60;
const game=(mode,limit=1)=>new Match({map:getMap('gardens'),mode,count:2,humans:2,seed:101,limit});
const place=(p,q)=>Object.assign(p,{x:q.x,y:q.y||0,z:q.z,shield:0});
const run=(m,n,keys={})=>{while(n--)m.step(dt,[keys,{}]);};

test('the holding cylinder excludes a rooftop and transitions to a single owner',()=>{
  for(const mode of ['hill','dom']){
    const m=game(mode),p=m.players[0];
    place(p,{x:0,y:4,z:0});
    for(let i=0;i<200;i++){m.time+=dt;tickObjectives(m,dt);}
    assert.deepEqual(m.scores,[0,0]);
    p.y=0;run(m,240);assert.equal(m.winner,0);assert.ok(p.objectiveTime>0);
  }
});
test('carrying the relic, homecoming and a round defeat are independent of kills',()=>{
  const m=game('relic'),p=m.players[0];
  place(p,m.state.bases[1]);run(m,1);
  assert.equal(m.state.carriers[1],0);
  const local=game('relic');
  assert.ok(new Replica(local).receive(pack(m)));
  assert.equal(local.state.carriers[1],0);
  place(p,m.state.bases[0]);run(m,1);assert.equal(m.winner,0);
  const a=game('last',2),[winner,victim]=a.players;
  a.hit(winner,victim,5,false,0,1,0,150);run(a,1);
  assert.equal(a.scores[0],1);assert.ok(a.state.intermission>0);
  run(a,190);assert.equal(victim.hp,150);assert.equal(a.state.round,2);
  a.hit(winner,victim,5,false,0,1,0,150);run(a,1);assert.equal(a.winner,0);
});
test('infection converts the last survivor and siege has a defender time victory',()=>{
  const m=game('infected'),[p,q]=m.players;
  m.hit(q,p,5,false,0,1,0,150);run(m,1);assert.equal(m.winner,1);
  const s=game('siege');place(s.players[0],s.map.zone);
  // The garrison now spawns inside the temple. Clear it for an uncontested capture.
  place(s.players[1],s.map.spawns[0]);
  run(s,1550);assert.equal(s.winner,0);
  const e=game('siege');e.endOnTime();assert.equal(e.winner,1);
});
test('race only advances ordered checkpoints on the correct floor, firing is disabled',()=>{
  const m=game('race'),p=m.players[1];
  run(m,2,{fire:true});assert.equal(m.players[0].shots,0);
  place(p,m.state.checkpoints[2]);tickObjectives(m,dt);
  assert.equal(p.captures,0);
  for(const gate of m.state.checkpoints){place(p,gate);tickObjectives(m,dt);}
  assert.equal(m.winner,1);
});
test('guards use stamina and reward timing, focus release rewards the gold interval',()=>{
  const m=game('duel'),[p,q]=m.players;
  place(p,{x:0,z:1});place(q,{x:0,z:-1});p.yaw=0;
  run(m,1,{guard:true});assert.equal(p.stamina,88);
  m.hit(q,p,2,false,0,1,1);assert.equal(p.hp,150);assert.ok(q.stun>0);
  run(m,60);m.hit(q,p,2,false,0,1,1);assert.equal(p.hp,71);
  run(m,32,{aim:true,charge:true,fire:true});assert.equal(p.shots,0);
  run(m,1,{aim:true});assert.equal(p.shots,1);assert.ok(p.perfect>0);
  assert.ok(m.projectiles[0].damage>m.stats(p).damage);
});
