'use strict';
const assert = require('node:assert/strict');
global.window = global;
global.AcornSim = require('../race-sim.js');
global.AcornRig = require('../kart-rig.js');
global.AcornBreakwater = require('../breakwater-tides.js');
global.AcornRamps = require('../ramps.js');
require('../ramp-art.js');
require('../race-world.js');

// Test the generated geometry itself. A drive simulation alone cannot detect
// a decorative cliff, a bridge support, or another deck obscuring the driver.
function check(course) {
  const probes = new Map();
  const cell = n => Math.floor(n / 4);
  const key = (x,z) => x * 1000 + z;
  for (const branch of [false,true]) {
    for (let s = 0; s < course.length; s += .6) {
      if (branch && (s < course.length * course.branchA || s > course.length * course.branchB)) continue;
      // The vertical ends of real jump ramps are intentional.
      if (AcornRamps.list(course).some(r => r.branch === branch && Math.abs(s - r.lipS) < 1)) continue;
      const w = AcornSim.sample(course,s,0,branch).w;
      for (let lane = -9; lane <= 9; lane++) {
        const p = AcornSim.groundSample(course,s,w * lane / 10,branch);
        const id = key(cell(p.x),cell(p.z));
        if (!probes.has(id)) probes.set(id,[]);
        probes.get(id).push({...p,s,lane,branch});
      }
    }
  }
  // Stream triangles to avoid allocating the full forest vertex buffer.
  const original = AcornWorld.Mesh.prototype.tri;
  let tested = 0;
  AcornWorld.Mesh.prototype.tri = function(a,b,c) {
    const dx=b[0]-a[0], dz=b[2]-a[2], ex=c[0]-a[0], ez=c[2]-a[2];
    const det=dx*ez-ex*dz;
    if (Math.abs(det)<1e-10) return;
    for (let x=cell(Math.min(a[0],b[0],c[0])); x<=cell(Math.max(a[0],b[0],c[0])); x++) {
      for (let z=cell(Math.min(a[2],b[2],c[2])); z<=cell(Math.max(a[2],b[2],c[2])); z++) {
        for (const p of probes.get(key(x,z)) || []) {
          const u=((p.x-a[0])*ez-(p.z-a[2])*ex)/det;
          const v=((p.z-a[2])*dx-(p.x-a[0])*dz)/det;
          if (u<0 || v<0 || u+v>1) continue;
          tested++;
          const height=a[1]+u*(b[1]-a[1])+v*(c[1]-a[1])-p.y;
          assert.ok(height<.35 || height>3.5,
            course.name+' blocked at '+p.s+' lane '+p.lane+' branch '+p.branch+' height '+height);
        }
      }
    }
  };
  try { AcornWorld.worldMeshes(course); }
  finally { AcornWorld.Mesh.prototype.tri = original; }
  assert.ok(tested > 10000);
  console.log(course.name+' passed '+tested+' road headroom checks.');
}
for (const id of [0,3]) check(AcornSim.track(id));
