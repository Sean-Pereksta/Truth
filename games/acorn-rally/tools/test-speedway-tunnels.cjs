'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const sim=require('../race-sim.js'),ramps=require('../ramps.js'),hazards=require('../hazards.js');
const dt=1/60;
function trial(c,cc,s,x,branch,v){
  const st=sim.create({mode:'trial',trackIndex:c.index,cc});
  st.countdown=0;
  Object.assign(st.racers[0],{s,x,branch,v,lapTimes:s>=c.length?[90]:[]});
  return st;
}
function drive(st,c,lane){
  const r=st.racers[0],road=sim.sample(c,r.s,0,r.branch);
  const steer=(lane-r.x)*.7-r.vx*.16+road.curve*r.v*r.v*.43/8.85;
  sim.step(st,dt,{0:{gas:1,steer:Math.max(-1,Math.min(1,steer))}});
}
for(const index of [21,22]){
  const c=sim.track(index),pads=ramps.list(c);
  test(c.name+' has working lane-specific boosts on both routes and live obstacles',()=>{
    assert.equal(c.index,index);
    assert.ok(c.boostPads.length>=20&&c.boostPads.some(p=>p.branch));
    for(const p of c.boostPads){
      const road=sim.sample(c,p.s,0,p.branch);
      assert.ok(Math.abs(p.lane)+p.halfWidth<=road.w+.01,'strip extends past road at '+p.s);
      assert.ok(!ramps.gapAt(c,p.s,p.branch));
      const st=trial(c,100,c.length+p.s-p.halfLength-.05,p.lane,p.branch,19);
      drive(st,c,p.lane);
      assert.equal(st.racers[0].boostStyle,'pad','missed strip at '+p.s);
    }
    const p=c.boostPads.find(p=>!p.branch&&p.lane>1.8&&!c.boostPads.some(q=>q!==p&&q.s===p.s));
    const miss=trial(c,100,p.s-p.halfLength-.05,-2,false,19);
    drive(miss,c,-2);
    assert.equal(miss.racers[0].boost,0);
    const seen=new Set();
    for(let t=0;t<14;t+=.25)for(const h of hazards.samples(c,t)){
      assert.ok(Number.isFinite(h.x+h.s+h.bottom+h.top));
      if(h.active)seen.add(h.key);
    }
    assert.ok(seen.size>=12);
  });
  test(c.name+' bots use boosts and finish a lap across engine classes',()=>{
    for(const [cc,difficulty] of [[50,'easy'],[100,'normal'],[150,'hard'],[200,'ultimate']]){
      const st=sim.create({trackIndex:index,cc,difficulty,humanSeats:[],gridSize:1,laps:1,seed:13});
      const r=st.racers[0];
      let boosts=0,boosting=false;
      for(let f=0;f<180*60&&!r.finish;f++){
        sim.step(st,dt,{});
        const active=r.boostStyle==='pad';
        if(active&&!boosting)boosts++;
        boosting=active;
      }
      assert.ok(r.finish>0,cc+' cc failed to finish');
      assert.ok(boosts>=8,cc+' cc missed the boost lines');
      assert.ok(r.launchSeq>=3,cc+' cc missed required jumps');
    }
  });
  test(c.name+' launches and lands every jump at all speeds and recovers missed springs',()=>{
    assert.ok(pads.filter(p=>p.style==='trampoline').length>=4);
    assert.ok(pads.filter(p=>p.style!=='trampoline').length>=3);
    for(const p of pads){
      for(const cc of sim.engineClasses){
        const st=trial(c,cc,p.startS-2,p.lane,p.branch,10+cc*.12),r=st.racers[0];
        for(let f=0;f<360&&!r.landingSeq&&!r.fall;f++)drive(st,c,p.lane);
        assert.equal(r.landedRamp,p.id,p.id+' '+cc+' cc');
        assert.equal(r.launchSeq,1);
        assert.equal(r.landingKind,'deck',p.id+' '+cc+' cc landing');
        assert.ok(!r.fall);
      }
      if(p.style!=='trampoline')continue;
      assert.deepEqual(ramps.solidSpans(c,p.lipS-1,p.landingS+1,p.branch),
        [[p.lipS-1,p.lipS],[p.landingS,p.landingS+1]]);
      const st=trial(c,50,c.length+p.lipS-.01,p.lane,p.branch,3),r=st.racers[0];
      drive(st,c,p.lane);
      assert.ok(r.fall,p.id+' should drop a slow kart');
      for(let f=0;f<120&&r.fall;f++)drive(st,c,p.lane);
      assert.ok(r.s>c.length&&r.s<c.length+p.startS);
      assert.equal(r.branch,p.branch);
      for(let f=0;f<420&&!r.landingSeq&&!r.fall;f++)drive(st,c,p.lane);
      assert.equal(r.landedRamp,p.id,'retry '+p.id);
    }
  });
}
