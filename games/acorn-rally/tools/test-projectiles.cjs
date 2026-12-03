'use strict';
const assert=require('node:assert/strict');
const sim=require('../race-sim.js'),course=sim.track(0);
function race(item,yaw=.25,rival=false){
  const st=sim.create({trackIndex:0,gridSize:rival?2:1,humanSeats:[0,1]});
  st.countdown=0;
  Object.assign(st.racers[0],{s:20,x:0,v:15,yaw,item});
  if(rival)Object.assign(st.racers[1],{s:32,x:0,v:0});
  return st;
}
function run(st,n){
  for(let i=0;i<n;i++)sim.step(st,1/60,{0:{item:true,steer:-1}});
}
for(const item of [1,4,5,sim.quillItem]){
  let st=race(item);
  const start=sim.wheelPosition(course,st.racers[0],st);
  run(st,4);
  st=JSON.parse(JSON.stringify(st)); // An online snapshot must preserve the launch vector.
  run(st,11);
  const o=st.objects[0],d=1.7+o.age*o.v;
  const x=start.x+d*Math.sin(start.heading),z=start.z+d*Math.cos(start.heading);
  assert.ok(Math.hypot(x-o.worldX,z-o.worldZ)<1e-6,'shot follows the initial nose even during steering');
  const rendered=sim.sample(course,o.s,o.x,o.branch);
  assert.ok(Math.hypot(x-rendered.x,z-rendered.z)<.01,'road projection agrees with world position');
}
{
  const st=race(1,.25,true);
  run(st,24);
  assert.equal(st.racers[1].sap,0,'no automatic correction into the rival lane');
}
{
  const st=race(1,.25,true);
  st.racers[1].x=2.3;
  run(st,24);
  assert.ok(st.racers[1].sap>0,'kart on the firing line is struck');
  assert.equal(st.objects.length,0);
}
{
  const st=race(sim.quillItem,.25,true);
  run(st,24);
  assert.equal(st.racers[1].itemHitKind,sim.quillItem,'tracking quill still seeks a real rival');
}
{
  const st=race(5,-.62);
  run(st,1);
  const forecast=st.objects[0].nextLanding,launch=st.objects[0].heading;
  run(st,22);
  const o=st.objects[0];
  assert.notEqual(o.heading,launch,'pinecone reflected at the rail');
  assert.ok(Math.hypot(o.lastLanding.wx-forecast.wx,o.lastLanding.wz-forecast.wz)<.6,'skip marker predicts the reflected landing');
}
{
  const st=race(1,-.62);
  run(st,24);
  assert.equal(st.objects.length,0,'sap expires at road edge');
}
{
  const st=race(2);
  run(st,36);
  assert.equal(st.objects[0].s,18.3);
  assert.equal(st.objects[0].armed,true);
}
console.log('Straight shots, steering independence, snapshots, hit detection, tracking, skips and traps passed.');
