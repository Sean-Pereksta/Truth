'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const sim=require('../race-sim'),ramps=require('../ramps'),hazards=require('../hazards');
const c=sim.track(23),pads=ramps.list(c),dt=1/60;
function trial(s,x=0,branch=false,cc=50,v=15){
  const st=sim.create({mode:'trial',trackIndex:c.index,cc});
  st.countdown=0;
  Object.assign(st.racers[0],{s,x,v,branch,lapTimes:s>=c.length?[100]:[]});
  return st;
}
function drive(st,steer=0){sim.step(st,dt,{0:{gas:1,steer}});}

test('Cloudfall has exposed ridges, major altitude changes and reachable boosts on both routes',()=>{
  assert.equal(c.name,'Aurora Cloudfall');
  const heights=c.points.map(p=>p.y);
  assert.ok(Math.max(...heights)-Math.min(...heights)>100);
  for(const u of [.24,.50,.777]){
    const road=sim.sample(c,u*c.length,0,false);
    assert.ok(road.exposed&&road.w<2.4);
    const st=trial(u*c.length,road.w+.4);
    drive(st);
    assert.ok(st.racers[0].fall);
  }
  assert.ok(c.boostPads.length>=30&&c.boostPads.some(p=>p.branch));
  for(const p of c.boostPads){
    assert.ok(Math.abs(p.lane)+p.halfWidth<=sim.sample(c,p.s,0,p.branch).w);
    assert.ok(!ramps.gapAt(c,p.s,p.branch));
    const st=trial(p.s-p.halfLength-.04,p.lane,p.branch);
    drive(st);
    assert.equal(st.racers[0].boostStyle,'pad','boost at '+p.s);
  }
});

test('Both forks and every engine class can clear the sky gaps from a straight approach',()=>{
  assert.equal(pads.length,5);
  for(const p of pads){
    assert.deepEqual(ramps.solidSpans(c,p.lipS-1,p.landingS+1,p.branch),
      [[p.lipS-1,p.lipS],[p.landingS,p.landingS+1]]);
    for(const cc of sim.engineClasses){
      const st=trial(p.startS-2,0,p.branch,cc,10+cc*.12),r=st.racers[0];
      let frames=0;
      for(let f=0;f<420&&!r.landingSeq&&!r.fall;f++){
        drive(st);
        if(r.flight?.sky)frames++;
      }
      assert.equal(r.landedRamp,p.id,p.id+' '+cc+' cc');
      assert.equal(r.landingKind,'deck');
      assert.ok(frames*dt>1.5&&r.s-p.lipS>60);
    }
  }
});

test('A missed lip or landing retries on the same route and lap with room to accelerate',()=>{
  for(const p of pads){
    const st=trial(c.length+p.lipS-.01,0,p.branch,50,3),r=st.racers[0];
    drive(st);
    assert.ok(r.fall);
    for(let f=0;f<120&&r.fall;f++)drive(st);
    assert.ok(r.s>c.length&&r.s<c.length+p.startS);
    assert.equal(r.branch,p.branch);
    for(let f=0;f<420&&!r.landingSeq&&!r.fall;f++)drive(st);
    assert.equal(r.landedRamp,p.id,'retry '+p.id);
    const miss=trial(p.lipS-.01,0,p.branch),m=miss.racers[0];
    drive(miss);
    assert.ok(m.flight?.sky);
    for(let f=0;f<240&&!m.fall;f++)drive(miss,1);
    assert.ok(m.fall&&m.fall.retryS<p.startS,'steered off '+p.id);
  }
});

test('Gulls telegraph, alternate sides and only hit at the actual dive height',()=>{
  const warning=hazards.samples(c,1)[0],time=1.9+2.65/2;
  const birds=hazards.samples(c,time),h=birds[0];
  assert.ok(birds.length>=16&&birds.some(b=>b.branch));
  assert.ok(warning.warning&&!warning.active&&warning.bottom>2);
  assert.ok(h.active&&h.bottom<1&&h.heading&&h.shift);
  assert.equal(hazards.samples(c,time+h.period)[0].sourceSide,-h.sourceSide);
  for(const [t,bird,lift,hit] of [[1,warning,0,false],[time,h,3,false],[time,h,0,true]]){
    const st=trial(bird.s,bird.x),r=st.racers[0];
    st.time=t;
    assert.equal(hazards.contact(st,r,c,r.s,r.x,dt,lift),hit);
    if(hit)assert.ok(r.v<15&&r.hazardHop&&r.hazardHit.key===h.key);
  }
});

test('Bots finish Cloudfall at every engine class',()=>{
  for(const [cc,difficulty] of [[50,'easy'],[100,'normal'],[150,'hard'],[200,'ultimate']]){
    const st=sim.create({trackIndex:c.index,cc,difficulty,humanSeats:[],gridSize:1,laps:1,seed:13});
    const r=st.racers[0];
    for(let f=0;f<230*60&&!r.finish;f++)sim.step(st,dt,{});
    assert.ok(r.finish>0&&r.landingSeq>=4,cc+' cc');
  }
});
