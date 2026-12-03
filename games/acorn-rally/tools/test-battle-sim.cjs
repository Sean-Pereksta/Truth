const assert=require('node:assert/strict');
const B=require('../battle-sim.js');

function duel(){
  const st=B.create({players:2,gridSize:2,seed:1});
  st.countdown=0;
  st.pickups=[];
  return st;
}
function advance(st,seconds,inputs={}){
  for(let i=0;i<Math.round(seconds*60);i++)B.step(st,inputs,1/60);
}
{
  const st=B.create({players:4,driverIndices:[2,3,4,5]});
  assert.deepEqual(st.racers.slice(0,4).map(r=>r.driverIndex),[2,3,4,5]);
  assert.equal(st.racers.filter(r=>r.bot).length,4);
  assert.equal(new Set(st.racers.map(r=>r.color)).size,8);
  assert.ok(st.racers.every(r=>r.balloons===3));
  const start=st.racers[0].z;
  advance(st,1,{0:{gas:1}});
  assert.equal(st.racers[0].z,start);
}
{
  const st=duel(),r=st.racers[0];
  Object.assign(r,{x:0,z:0,yaw:.37,item:0});
  advance(st,.1,{0:{item:true}});
  advance(st,.1,{0:{steer:1}});
  assert.equal(st.shots.length,1);
  assert.ok(Math.abs(st.shots[0].x/st.shots[0].z-Math.tan(.37))<1e-6);
  assert.ok(r.yaw>.37);
  assert.equal(r.v,0);
  const yaw=r.yaw;
  advance(st,.5,{0:{brake:1}});
  assert.ok(r.v<0);
  assert.ok(Math.abs(r.yaw-yaw)<1e-8);
}
{
  const st=B.create({players:2,gridSize:2}),r=st.racers[0],p=st.pickups[0];
  st.countdown=0;
  Object.assign(r,{x:p.x,z:p.z});
  advance(st,.1);
  assert.ok(B.items[r.item]&&p.cooldown>0);
  Object.assign(r,{x:0,z:5});
  advance(st,4.1);
  assert.equal(p.cooldown,0);
}
{
  const st=duel(),[a,b]=st.racers;
  Object.assign(a,{x:0,z:-4,yaw:0});
  Object.assign(b,{x:0,z:3});
  for(let hit=1;hit<=3;hit++){
    a.item=hit===1?1:2;
    advance(st,.6,{0:{item:true}});
    assert.equal(b.balloons,3-hit,'multiple pellets must not remove extra balloons');
    assert.equal(st.pops.at(-1).owner,0);
    assert.equal(a.hits,hit);
    if(hit<3){assert.equal(st.done,false);advance(st,2);}
  }
  assert.equal(st.winner,0);
  assert.equal(st.done,true);
  assert.deepEqual(B.standings(st).map(r=>r.place),[1,2]);
  assert.equal(B.spectator(st,1),0);
  const end=st.time;
  advance(st,1,{1:{gas:1}});
  assert.equal(st.time,end);
  assert.equal(st.pops.length,0);
}
{
  const st=duel(),[a,b]=st.racers,o=B.obstacles[0];
  Object.assign(a,{x:o.x,z:o.z-9,yaw:0,item:0});
  Object.assign(b,{x:o.x,z:o.z+8});
  advance(st,.5,{0:{item:true}});
  assert.equal(st.shots.length,0);
  assert.equal(b.balloons,3);
  advance(st,1,{0:{gas:1}});
  assert.ok(a.z<=o.z-o.r-1+1e-6);
  Object.assign(a,{x:0,z:62,yaw:0});
  advance(st,1,{0:{gas:1}});
  assert.ok(a.z<B.radius);
}
{
  const st=duel(),a=st.racers[0];
  assert.equal(B.ground(-15,33),2);
  assert.equal(B.ground(0,33),4);
  Object.assign(a,{x:-22,z:33,yaw:Math.PI/2});
  advance(st,1.4,{0:{gas:1}});
  assert.equal(a.y,4);
  advance(st,1.3,{0:{gas:1}});
  assert.equal(a.y,0);
  Object.assign(a,{x:0,z:20,y:0,v:0,yaw:0,item:0});
  advance(st,1,{0:{gas:1,item:true}});
  assert.equal(st.shots.length,0);
  assert.ok(a.z<28&&a.y===0);
}
for(const [seed,difficulty] of ['easy','normal','hard','ultimate'].entries()){
  const st=B.create({seed,humanSeats:[],difficulty,cc:[50,100,150,200][seed]});
  for(let i=0;i<1800&&!st.done;i++)B.step(st,{},.1);
  assert.ok(st.done,'bots must find pickups, attack and finish on '+difficulty);
  assert.equal(st.racers.filter(r=>r.balloons).length,1);
  assert.deepEqual(B.standings(st).map(r=>r.place),[1,2,3,4,5,6,7,8]);
}
console.log('Balloon battle simulation passed');
