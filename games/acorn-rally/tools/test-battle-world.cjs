'use strict';
// Exercise the real arena mesh builder and split-screen draw calls without GPU
// access. Shader compilation and visual quality still need a browser check.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const B=require('../battle-sim.js'),Sim=require('../race-sim.js');
const window={AcornBattle:B,AcornSim:Sim,AcornRig:require('../kart-rig.js')};
const images=[];
class Image {
  set src(url){
    images.push(url);
    const bytes=fs.readFileSync(path.join(__dirname,'..',url));
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
    this.width=this.height=1024;
    this.onload();
  }
}
for(const file of ['race-world.js','battle-world.js']){
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),{window,Image},{filename:file});
}
let vertices=0,draws=0;
const finite=data=>assert.ok(data.every(Number.isFinite),'non-finite geometry or transform');
const gl=new Proxy({
  getShaderParameter:()=>true,getProgramParameter:()=>true,createBuffer:()=>({}),
  bufferData(target,data){finite(data);vertices+=data.length/10;},
  uniformMatrix4fv(location,transpose,data){finite(data);},
  drawArrays(mode,first,count){assert.ok(count>0);draws++;},
  getExtension:()=>null
},{get:(obj,key)=>obj[key]??(typeof key==='string'&&key===key.toUpperCase()?1:()=>0)});
const world=new window.AcornBattleWorld.World({width:1280,height:720,getContext:()=>gl},Sim.track(0));
assert.ok(images.includes('art/rally-materials.webp'));
const st=B.create({players:2,seed:1});
assert.ok(vertices>10000);
st.shots.push({x:1,y:1,z:1,yaw:1});
st.pops.push({x:2,y:3,z:4,age:.25,color:st.racers[0].color});
st.racers[0].invulnerable=1;
const render=(seat,back)=>world.render(st,seat,{x:0,y:360*seat,w:1280,h:360},1,back,null,1/60);
world.beginFrame();render(0,false);render(1,true);
const firstFrameVertices=vertices;
st.racers[0].balloons=0;
world.beginFrame();render(0,true);
assert.equal(vertices,firstFrameVertices,'static and balloon geometry should be reused');
assert.ok(draws>100);
world.dispose();
console.log('Arena geometry and split-screen draw paths passed.');
