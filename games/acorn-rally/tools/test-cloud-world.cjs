'use strict';
const assert=require('node:assert/strict');
global.window=global;
for(const [key,name] of Object.entries({Sim:'race-sim',Rig:'kart-rig',Breakwater:'breakwater-tides',Ramps:'ramps',Hazards:'hazards',Minecarts:'minecart-hazards'}))
  global['Acorn'+key]=require('../'+name+'.js');
for(const name of ['ramp-art','mythic-world','darkness-world','speedway-world','cloud-world','expansion-world','race-world'])require('../'+name+'.js');
const c=AcornSim.track(23),night=AcornCloudWorld.night;
assert.equal(night(0),0);
assert.equal(night(.64),1);
assert.ok(night(.48)>0&&night(.48)<1);
assert.ok(night(.96)>0&&night(.96)<1);
assert.equal(night(-.25),night(1.75));
assert.equal(AcornWorld.palettes[c.index],AcornCloudWorld.palette);
const st=AcornSim.create({trackIndex:23,mode:'trial'}),r=st.racers[0];
for(const pad of AcornRamps.list(c)){
  r.s=(pad.landingS+pad.lipS)*.5;r.branch=pad.branch;r.x=pad.lane;r.v=31;
  const road=AcornSim.sample(c,r.s,r.x,r.branch);
  r.flight={sky:true,y:road.y+24,vy:0,kind:'ramp'};
  for(const back of [false,true]){
    const cam=AcornWorld.camera(c,r,back,st);
    assert.ok(cam.eye.every(Number.isFinite)&&cam.target.every(Number.isFinite));
    assert.ok(cam.eye[1]>r.flight.y,'chase camera stayed below airborne kart');
  }
}
// Probe every lane on each ribbon. Ignore intentional ramp and boost geometry,
// but reject cloud banks intruding into the driving corridor or jump openings.
const buckets=new Map(),cell=x=>Math.floor(x/5),key=(x,z)=>x*10000+z;
let count=0;
for(const branch of [false,true])for(let s=.37;s<c.length;s+=1.1){
  if(branch&&(s<c.length*c.branchA||s>c.length*c.branchB))continue;
  const width=AcornSim.sample(c,s,0,branch).w;
  for(const factor of [-.84,0,.84]){
    const p=AcornSim.sample(c,s,width*factor,branch),id=key(cell(p.x),cell(p.z));
    if(!buckets.has(id))buckets.set(id,[]);
    buckets.get(id).push({...p,s,branch,gap:AcornRamps.gapAt(c,s,branch),road:false});count++;
  }
}
const data=AcornWorld.worldMeshes(c).mesh.data;
assert.ok(data.length>0&&data.every(Number.isFinite));
for(let i=0;i<data.length;i+=30){
  const mat=data[i+9];
  if(mat>=30)continue;
  const x=data[i],z=data[i+2],dx=data[i+10]-x,dz=data[i+12]-z,ex=data[i+20]-x,ez=data[i+22]-z,det=dx*ez-ex*dz;
  if(Math.abs(det)<1e-8)continue;
  for(let a=cell(x+Math.min(0,dx,ex));a<=cell(x+Math.max(0,dx,ex));a++)
    for(let b=cell(z+Math.min(0,dz,ez));b<=cell(z+Math.max(0,dz,ez));b++)
      for(const p of buckets.get(key(a,b))||[]){
        const u=((p.x-x)*ez-(p.z-z)*ex)/det,v=((p.z-z)*dx-(p.x-x)*dz)/det;
        if(u<0||v<0||u+v>1)continue;
        const h=data[i+1]*(1-u-v)+data[i+11]*u+data[i+21]*v-p.y;
        if(mat===-1&&Math.abs(h)<.28)p.road=true;
        assert.ok(h<.34||h>4.1,'low scenery at '+p.s+' height '+h+' material '+mat+' branch '+p.branch);
        if(p.gap&&p.s-p.gap.lipS>.5&&p.gap.landingS-p.s>.5)
          assert.ok(h<-.5||h>35,'covered gap at '+p.s);
      }
}
for(const samples of buckets.values())for(const p of samples)
  if(!p.gap)assert.ok(p.road,'missing cloud road at '+p.s);
console.log(c.name,count,'clearance probes,',data.length/30,'triangles');
