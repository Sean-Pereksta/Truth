'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
global.window = global;
const sim = global.AcornSim = require('../race-sim.js');
global.AcornRig = require('../kart-rig.js');
global.AcornBreakwater = require('../breakwater-tides.js');
global.AcornRamps = require('../ramps.js');
require('../ramp-art.js');
require('../race-world.js');

const course = sim.track(5);
assert.equal(course.name, 'Chimney Spiral');
// The same lap passes under the ridge at 180 m and over it at 440 m.
const point = (s, lane, height) => {
  const p = sim.sample(course, s, 0);
  return [p.x + lane*p.w*p.nx, p.y + height, p.z + lane*p.w*p.nz];
};
const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const faces = [];
const original = AcornWorld.Mesh.prototype.tri;
AcornWorld.Mesh.prototype.tri = function(a,b,c) {
  const lo=a.map((v,i)=>Math.min(v,b[i],c[i])),hi=a.map((v,i)=>Math.max(v,b[i],c[i]));
  if(hi[0]<-100 || lo[0]>-5 || hi[2]<-5 || lo[2]>80)return;
  faces.push({a,e:sub(b,a),f:sub(c,a),lo,hi});
};
try { AcornWorld.worldMeshes(course); }
finally { AcornWorld.Mesh.prototype.tri = original; }

// Intersect segments in 3D. Looking only straight down misses vertical cliff
// faces, which can block the entire lane without covering any ground area.
function intersects(start,end) {
  const d=sub(end,start),lo=start.map((v,i)=>Math.min(v,end[i])),hi=start.map((v,i)=>Math.max(v,end[i]));
  for(const face of faces){
    if(face.hi[0]<lo[0]||face.lo[0]>hi[0]||face.hi[2]<lo[2]||face.lo[2]>hi[2]||
       face.hi[1]<lo[1]||face.lo[1]>hi[1])continue;
    const h=cross(d,face.f),det=dot(face.e,h);
    if(Math.abs(det)<1e-9)continue;
    const offset=sub(start,face.a),u=dot(offset,h)/det;
    if(u < -1e-7 || u > 1+1e-7)continue;
    const q=cross(offset,face.e),v=dot(d,q)/det;
    if(v < -1e-7 || u+v > 1+1e-7)continue;
    const t=dot(face.f,q)/det;
    if(t>=0 && t<=1)return true;
  }
  return false;
}

test('Chimney Spiral has continuous pavement and clear approaches on both levels',()=>{
  for(const center of [180,440]){
    for(let s=center-34;s<=center+34;s+=.5){
      for(let i=-9;i<=9;i+=3){
        const lane=i/10;
        assert.ok(intersects(point(s,lane,-.22),point(s,lane,.22)), 'missing road at '+s+' lane '+lane);
        assert.ok(!intersects(point(s,lane,.36),point(s,lane,3.45)), 'low scenery at '+s+' lane '+lane);
        for(const h of [.65,1.6,2.65]){
          assert.ok(!intersects(point(s,lane,h),point(s+.5,lane,h)), 'wall across lane '+lane+' at '+s);
        }
      }
      assert.ok(!intersects(point(s,-.9,1.4),point(s,.9,1.4)), 'wall inside road at '+s);
    }
  }
});

test('The lower passage is enclosed by rock and opens back into daylight',()=>{
  for(let s=176;s<=185;s++){
    for(const lane of [-.7,0,.7]){
      assert.ok(intersects(point(s,lane,3.45),point(s,lane,8.55)), 'missing tunnel ceiling at '+s);
    }
    for(const side of [-1,1]){
      assert.ok(intersects(point(s,side,1.6),point(s,side*2.6,1.6)), 'missing side wall at '+s);
    }
  }
  for(const s of [145,216]){
    assert.ok(!intersects(point(s,0,.4),point(s,0,18)), 'closed approach at '+s);
  }
});

test('Forward and rear chase cameras retain sight of the kart through both portals',()=>{
  const st=sim.create({trackIndex:5,mode:'trial',seed:17}),r=st.racers[0];
  for(let s=148;s<=213;s+=.5){
    for(const lane of [-.75,0,.75]){
      Object.assign(r,{s,x:sim.sample(course,s,0).w*lane,v:26});
      for(const back of [false,true]){
        const {eye}=AcornWorld.camera(course,r,back,st);
        assert.ok(!intersects(eye,point(s,lane,1)), 'camera obscured at '+s+' lane '+lane+' reverse '+back);
      }
    }
  }
});

test('A driver can traverse both levels without switching roads or falling',()=>{
  for(const center of [180,440]){
    const st=sim.create({trackIndex:5,mode:'trial',seed:17}),r=st.racers[0];
    st.countdown=0;
    Object.assign(r,{s:center-30,v:18,x:0});
    for(let frame=0;frame<360 && r.s<center+21;frame++){
      const p=sim.sample(course,r.s,0);
      const steer=Math.max(-1,Math.min(1,-r.x*.5-r.vx*.12+p.curve*r.v*r.v*.047));
      sim.step(st,1/60,{0:{gas:1,steer}});
      assert.ok(!r.fall && !r.branch);
    }
    assert.ok(r.s>=center+21 && r.s<center+23);
  }
});
