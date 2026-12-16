import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {ARENAS,getMap} from './maps.js';
import {Match} from './match.js';
import {resetMotion} from './movement.js';
import {ArenaView,panels,smoothSteps} from './render.js';
import {HordeView} from './fallen.js';
import {createWarrior,createHands,retireModel} from './figures.js';

test('two layouts and the four-seat grid have distinct viewport origins',()=>{
  assert.deepEqual(panels(2,'horizontal',1280,720),[
    {x:0,y:360,w:1280,h:360},{x:0,y:0,w:1280,h:360}
  ]);
  assert.deepEqual(panels(2,'vertical',1280,720),[
    {x:0,y:0,w:640,h:720},{x:640,y:0,w:640,h:720}
  ]);
  const four=panels(4,'vertical',1600,900);
  assert.deepEqual(four.map(p=>[p.x,p.y]),[[0,450],[800,450],[0,0],[800,0]]);
  assert.deepEqual(panels(3,'horizontal',1600,900),four.slice(0,3));
});

test('every stair run smooths the view at sprint speed without delaying jumps',()=>{
  const dt=1/60;
  for(const id in ARENAS) {
    const m=new Match({map:getMap(id),count:2,seed:3}),p=m.players[0];
    for(const {x,z,h} of m.blocks.filter(b=>b.kind==='step'&&b.h<.36)){
      const next=m.blocks.find(b=>b.kind==='step'&&Math.hypot(b.x-x,b.z-z)<.7&&b.h>h);
      const dx=Math.sign(next.x-x),dz=Math.sign(next.z-z);
      Object.assign(p,{x:x-1.4*dx,z:z-1.4*dz,y:0,yaw:Math.atan2(-dx,-dz),vx:0,vy:0,vz:0,speed:0});
      resetMotion(p);
      const v={};
      let view=smoothSteps(v,p,dt);
      for(let i=0;i<70 && p.y<2.7-1e-6;i++){
        m.walk(p,{forward:1,sprint:true},dt);
        assert.ok(p.grounded&&!p.climb);
        const y=smoothSteps(v,p,dt);
        assert.ok(y>=view && y-view<.13,id);
        view=y;
      }
      assert.ok(p.y>=2.7-1e-6,id);
      for(let i=0;i<30;i++) view=smoothSteps(v,p,dt);
      assert.ok(Math.abs(view-p.y)<.001);
      m.walk(p,{jump:true},dt);
      assert.ok(!p.grounded && Math.abs(smoothSteps(v,p,dt)-p.y)<.001);
    }
  }
});

test('split panels keep independent first-person poses, self hiding and scissor bounds',()=>{
  const calls=[],players=Array.from({length:4},(_,i)=>({
    id:i,team:i%2,hp:100,x:i*4,y:0,z:1,speed:1,weapon:i,kit:0,yaw:0,pitch:0
  }));
  const v=Object.assign(Object.create(ArenaView.prototype),{
    clock:1,views:[],local:[],settings:{},foreground:new T.Scene(),scene:new T.Scene(),
    cam:new T.PerspectiveCamera(),handcam:new T.PerspectiveCamera(),
    bumps:new Float32Array(4),falls:new Float32Array(4),attacks:new Float32Array(4),
    tmp:new T.Object3D(),tint:new T.Color(),marker:new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),4),
    units:players.map(p=>({root:new T.Group(),pose:p,show:true})),
    arena:{objectives(){}},effects(){},
    renderer:{shadowMap:{},getPixelRatio:()=>1.33,setViewport(...a){this.viewport=a;},
      setScissor(...a){this.scissor=a;},clear(){},clearDepth(){},render(scene,cam){
        assert.deepEqual(this.viewport,this.scissor);
        if(scene===v.scene)calls.push([cam.position.x,cam.rotation.y,v.units.findIndex(u=>!u.root.visible)]);
        else assert.equal(v.local.filter(h=>h.root.visible).length,1);
      }}
  });
  const match={teamMode:true,players,visible:()=>true,isEnemy:(a,b)=>a.team!==b.team};
  for(const [i,tile] of panels(4,'vertical',1279,721).entries()){
    v.drawPanel(match,players[i],{yaw:i*.5,pitch:0,aim:i%2},.016,tile,i);
  }
  assert.deepEqual(calls,[[0,0,0],[4,.5,1],[8,1,2],[12,1.5,3]]);
  assert.equal(v.views[0].aim,0);
  assert.ok(v.views[1].aim>0);
});

test('a solo view cancels attacks on gear changes and follows the interpolated climb',()=>{
  const p={id:0,x:0,y:0,z:0,hp:150,weapon:2,grounded:true,yaw:0};
  const m={actors:()=>[p],blocks:[],zombies:[],players:[p]};
  const v=Object.assign(Object.create(ArenaView.prototype),{
    clock:0,views:[],quality:'medium',strikes:[],units:[],
    attacks:new Float32Array(1),bumps:new Float32Array(1),falls:new Float32Array(1),
    tmp:new T.Object3D(),shade:{setMatrixAt(){}},horde:{update(){}},world:{update(){}},arena:{update(){}}
  });
  v.effect({type:'shot',weapon:2,by:0,swing:1,swingMs:400});
  v.animate(m,[p],.1);
  assert.equal(v.units.length,0);
  assert.equal(v.soloPose.swing,1);
  assert.equal(v.soloPose.attack,.75);
  p.weapon=0;
  v.animate(m,[p],.01);
  assert.equal(v.soloPose.attack,0);
  v.effect({type:'spawn',by:0});
  assert.equal(v.strikes[0],null);
  // A quick mantle can finish before a previous attack would recover.
  p.weapon=2;
  v.bits=[];
  v.effect({type:'shot',weapon:2,by:0,swing:2,swingMs:480});
  Object.assign(p,{climb:true,climbProgress:.35,displayClimb:true,displayClimbProgress:.19});
  v.animate(m,[p],.016);
  assert.equal(v.soloPose.attack,0);
  assert.equal(v.soloPose.climbProgress,.19);
  Object.assign(p,{climb:false,climbProgress:0,displayClimbProgress:.92});
  v.animate(m,[p],.016);
  assert.equal(v.soloPose.climb,true);
  assert.equal(v.soloPose.climbProgress,.92);
  p.displayClimb=false;
  v.animate(m,[p],.016);
  assert.equal(v.soloPose.attack,0);
});

test('all horde kinds can animate at both detail levels and release their slots',()=>{
  const root=new T.Group(),h=new HordeView(root);
  const kinds='forgotten ravenous crawler climber legionary screamer brute plaguebearer shadow warden minotaur pharaoh hydra underworld'.split(' ');
  const list=kinds.map((kind,i)=>({kind,id:100+i,x:i,y:0,z:0,hp:30,speed:2,yaw:.3,scale:1}));
  for(const x of [0,64]){
    h.update(list,[{x,z:0}],1,20,[]);
    for(const m of root.children) {
      assert(m.count<=m.instanceMatrix.count);
      assert(m.geometry.attributes.position.array.every(Number.isFinite));
      assert(m.instanceMatrix.array.every(Number.isFinite));
    }
  }
  h.update([],[],2,20,[]);
  assert.equal(root.children.filter(m=>m.visible).length,0);
});

test('climbing, guard, crouch, downed and mastery poses keep finite joint transforms',()=>{
  for(let i=0;i<4;i++)for(const model of [createWarrior(i%2,i,false,i),createHands(i,i)]){
    for(const [j,state] of [{climb:true,climbProgress:.5},{guard:.2},{crouch:true},{downed:15},{far:true},{win:true}].entries()){
      model.update({...state,weapon:j,mastery:j*5,speed:.2,time:1});
      model.root.updateMatrixWorld();
      model.root.traverseVisible(o=>assert(o.matrixWorld.elements.every(Number.isFinite)));
    }
    retireModel(model);
  }
});
