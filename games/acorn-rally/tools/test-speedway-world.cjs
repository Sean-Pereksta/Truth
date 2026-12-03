'use strict';
const assert=require('node:assert/strict');
global.window=global;
for(const [key,name] of Object.entries({Sim:'race-sim',Rig:'kart-rig',Breakwater:'breakwater-tides',Ramps:'ramps',Hazards:'hazards',Minecarts:'minecart-hazards'}))
  global['Acorn'+key]=require('../'+name+'.js');
for(const name of ['ramp-art','mythic-world','darkness-world','speedway-world','expansion-world','race-world'])require('../'+name+'.js');

// Intersect the actual world triangles with vertical lines on both routes.
// This catches low tunnel walls, misplaced grandstands and filled-in jumps.
for(const index of [21,22]){
  const c=AcornSim.track(index),buckets=new Map(),cell=x=>Math.floor(x/5),key=(x,z)=>x*10000+z;
  let count=0;
  for(const branch of [false,true])for(let s=.37;s<c.length;s+=1.1){
    if(branch&&(s<c.length*c.branchA||s>c.length*c.branchB))continue;
    const width=AcornSim.sample(c,s,0,branch).w;
    for(const factor of [-.88,-.43,0,.43,.88]){
      const p=AcornSim.sample(c,s,width*factor,branch),id=key(cell(p.x),cell(p.z));
      if(!buckets.has(id))buckets.set(id,[]);
      buckets.get(id).push({...p,s,branch,gap:AcornRamps.gapAt(c,s,branch),roof:false});
      count++;
    }
  }
  const data=AcornWorld.worldMeshes(c).mesh.data;
  assert.ok(data.length>0&&data.every(Number.isFinite));
  for(let i=0;i<data.length;i+=30){
    const mat=data[i+9];
    if(mat>=30)continue; // Raised launch surfaces are intentionally above the road.
    const x=data[i],z=data[i+2],dx=data[i+10]-x,dz=data[i+12]-z,ex=data[i+20]-x,ez=data[i+22]-z,det=dx*ez-ex*dz;
    if(Math.abs(det)<1e-8||Math.max(Math.abs(dx),Math.abs(dz))>500)continue;
    for(let a=cell(x+Math.min(0,dx,ex));a<=cell(x+Math.max(0,dx,ex));a++)
      for(let b=cell(z+Math.min(0,dz,ez));b<=cell(z+Math.max(0,dz,ez));b++)
        for(const p of buckets.get(key(a,b))||[]){
          const u=((p.x-x)*ez-(p.z-z)*ex)/det,v=((p.z-z)*dx-(p.x-x)*dz)/det;
          if(u<0||v<0||u+v>1)continue;
          const h=data[i+1]*(1-u-v)+data[i+11]*u+data[i+21]*v-p.y;
          if(mat===23&&h>14)p.roof=true;
          assert.ok(h<.34||h>4.1,c.name+' low scenery at '+p.s+' height '+h+' material '+mat+' branch '+p.branch);
          if(p.gap&&p.s-p.gap.lipS>.5&&p.gap.landingS-p.s>.5)
            assert.ok(h<-.5||h>12,c.name+' covered gap at '+p.s);
        }
  }
  if(index===22)for(const samples of buckets.values())for(const p of samples)assert.ok(p.roof,'missing roof at '+p.s);
  for(const pad of c.boostPads){
    const m=AcornRampArt.boostPadMesh(AcornWorld.Mesh,c,pad);
    const [x,,z]=m.data,p=AcornSim.sample(c,pad.s-pad.halfLength,pad.lane-pad.halfWidth+.17,pad.branch);
    assert.ok(Math.hypot(x-p.x,z-p.z)<.01,'boost paint must match pickup lane');
  }
  console.log(c.name,count,'clearance probes,',data.length/30,'triangles');
}
