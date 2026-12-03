'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const empty={meshes:()=>({})};
const page=vm.createContext({
  AcornSim:require('../race-sim.js'),AcornMinecarts:empty,AcornBullfrogArt:empty,
  AcornCosmicHazardsArt:empty,AcornExpansionWorld:{palettes:[],frogMeshes:()=>({})}
});
page.window=page;
for(const file of ['race-world.js','course-art.js'])
  vm.runInContext(readFileSync(require.resolve('../'+file),'utf8'),page,{filename:file});
const art=page.AcornCourseArt,Mesh=page.AcornWorld.Mesh;
const meshes=art.meshes(Mesh,false,false,false,false,false,23);
const h={id:26,key:310,sourceSide:1,heading:-1.4,roadWidth:4,baseS:80,targetX:.6,
  branch:false,s:79,x:1,bottom:.28,top:1.46,halfWidth:1.22,halfLength:.85,
  active:true,warning:false,phase:'active',progress:.5};
function draw(sample,time){
  const result={};
  art.scene(sample,time,(name,...pose)=>{
    assert.ok(meshes[name]?.data.length && meshes[name].data.every(Number.isFinite),name);
    assert.ok(pose.slice(0,9).flat().every(Number.isFinite),name+' transform');
    result[name]=pose;
  });
  return result;
}
test('gull warning, shadow and independent wings track the moving collision body',()=>{
  const forecast=draw({...h,x:9,active:false,warning:true,phase:'warning'},.2);
  assert.deepEqual(forecast.envStormGullMark.slice(0,2),[h.baseS,h.targetX]);
  assert.ok(!forecast.envStormGullShadow);
  const flying=draw(h,.4),next=draw(h,.53);
  assert.deepEqual(flying.gullBody.slice(0,2),[h.s,h.x]);
  assert.ok(flying.gullBody[2]>h.bottom&&flying.gullBody[2]<h.top);
  assert.equal(flying.gullBody[3],h.heading);
  assert.notEqual(flying.gullPort[6],next.gullPort[6]);
  assert.notEqual(flying.gullPort[6],flying.gullStarboard[6]);
  assert.ok(flying.envStormGullShadow&&!flying.envStormGullMark);
  assert.deepEqual(draw({...h,active:false,phase:'clear'},1),{});
});
test('both cloud routes draw live gull paths and clear each warning after the dive',()=>{
  const course=page.AcornSim.track(23),hazards=require('../hazards.js'),routes=new Set();
  for(let tick=0;tick<120;tick++){
    const time=tick*.17;
    for(const sample of hazards.samples(course,time).filter(o=>o.id===26)){
      const stamps=draw(sample,time);
      assert.equal(!!stamps.envStormGullMark,sample.warning);
      if(!sample.active)continue;
      routes.add(sample.branch);
      assert.equal(stamps.gullBody[9],sample.branch);
      assert.ok(stamps.gullBody[2]>sample.bottom&&stamps.gullBody[2]<sample.top);
      assert.equal(!!stamps.envStormGullShadow,Math.abs(sample.x)<sample.roadWidth);
    }
  }
  assert.equal(routes.size,2);
});
test('Canvas projects gull parts, feather impacts, and directional warning marks',()=>{
  const library=art.fallbackMeshes(Mesh,23);
  const ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){this.count++},count:0};
  const project=(s,x,y)=>({x:300-x*350/s,y:180+(3-y)*350/s,z:s});
  const render=(name,...pose)=>{
    const before=ctx.count;
    art.paint(ctx,library,project,name,...pose);
    assert.ok(ctx.count>before,name+' should be visible');
  };
  for(const sample of [{...h,s:14},{...h,s:14,baseS:15,active:false,warning:true,phase:'warning'}])
    for(const [name,pose] of Object.entries(draw(sample,.4)))render(name,...pose);
  let feathers=0;
  art.reaction({time:1,trackIndex:23},{s:19,x:.4,hazardHit:{id:26,at:.8}},(name,...pose)=>{
    assert.equal(name,'gullFeather');feathers++;render(name,...pose);
  });
  assert.ok(feathers>0);
  const calls=[],sound={tone:(...args)=>calls.push(args)};
  art.approach(sound,26);art.feedback(sound,null,'gull',.5);
  assert.equal(calls.length,4);
});
