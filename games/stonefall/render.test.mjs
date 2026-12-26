import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {ARENAS,getMap} from './maps.js';
import {Match} from './match.js';
import {resetMotion} from './movement.js';
import {ArenaView,StatusEffects,panels,smoothSteps,distantPanels,hordeVisibility} from './render.js';
import {HordeView} from './fallen.js';
import {Stroke} from './strokes.js';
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
  players[0].chill=1.1;
  players[2].burn=1.5;
  const zombies=[{id:100,x:6,y:0,z:4,hp:40,chill:1},
    {id:101,x:2,y:0,z:4,hp:40,hidden:true,burn:1},{id:102,x:3,y:0,z:4,hp:0,chill:1}];
  const v=Object.assign(Object.create(ArenaView.prototype),{
    clock:1,views:[],local:[],settings:{},foreground:new T.Scene(),scene:new T.Scene(),
    cam:new T.PerspectiveCamera(),handcam:new T.PerspectiveCamera(),
    bumps:new Float32Array(4),falls:new Float32Array(4),attacks:new Float32Array(4),
    tmp:new T.Object3D(),tint:new T.Color(),marker:new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),4),
    units:players.map(p=>({root:new T.Group(),pose:p,show:true})),
    status:new StatusEffects(new T.Group()),arena:{objectives(){}},effects(){},
    renderer:{shadowMap:{},getPixelRatio:()=>1.33,setViewport(...a){this.viewport=a;},
      setScissor(...a){this.scissor=a;},clear(){},clearDepth(){},render(scene,cam){
        assert.deepEqual(this.viewport,this.scissor);
        if(scene===v.scene)calls.push([cam.position.x,cam.rotation.y,v.units.findIndex(u=>!u.root.visible)]);
        else assert.equal(v.local.filter(h=>h.root.visible).length,1);
      }}
  });
  const match={teamMode:true,players,zombies,visible:(a,b)=>b.id!==100||a.id!==3,isEnemy:(a,b)=>a.team!==b.team};
  for(const [i,tile] of panels(4,'vertical',1279,721).entries()){
    v.drawPanel(match,players[i],{yaw:i*.5,pitch:0,aim:i%2},.016,tile,i);
    // The observer does not see their own aura. Only P4 lacks line of
    // sight to the chilled zombie. Hidden and dead enemies stay unmarked.
    assert.equal(v.status.mist.count,[2,3,2,2][i]);
    assert.equal(v.status.motes.count,[10,16,12,10][i]);
  }
  assert.deepEqual(calls,[[0,0,0],[4,.5,1],[8,1,2],[12,1.5,3]]);
  assert.equal(v.views[0].aim,0);
  assert.ok(v.views[1].aim>0);
});

test('adaptive resolution waits for spare frames and ignores isolated stalls',()=>{
  const sizes=[];
  const v=Object.assign(Object.create(ArenaView.prototype),{
    scale:.8,elapsed:0,frames:0,fastWindows:0,slowFrames:0,
    quality:'medium',resize(){sizes.push(this.scale);}
  });
  const run=(hz,seconds)=>{
    for(let j=0;j<hz*seconds;j++)v.adapt(1/hz);
  };
  run(44,10);
  assert.equal(sizes.length,0);
  v.adapt(.4);
  run(44,2);
  assert.equal(sizes.length,0);
  run(57,5);
  assert.equal(sizes.length,0);
  run(57,2);
  assert.equal(sizes.length,1);
  assert.ok(v.scale>.8);
  run(22,4);
  assert.equal(v.scale,.62);
  run(60,35);
  assert.equal(v.scale,1);
});

test('split cameras choose their own detail while sharing a single pose and held item',()=>{
  const subject={x:0,y:0,z:0},seats=[2,18,24,4].map(x=>({x,y:0,z:0}));
  const mask=distantPanels(subject,seats,9);
  assert.equal(mask,4|8);
  // Inside the margin, the two seats retain their previous choices.
  seats[0].x=9.1;
  seats[1].x=8.9;
  assert.equal(distantPanels(subject,seats,9,mask),mask);
  const unit=createWarrior(0,3,false,3);
  const pose={time:1.6,weapon:2,farPanels:mask};
  function meshes(i){
    const visible=[],eye=new T.Layers();
    eye.enable(i+1);
    unit.root.traverseVisible(o=>{if(o.isMesh&&o.layers.test(eye))visible.push(o);});
    return visible;
  }
  unit.update(pose);
  const a=meshes(0),b=meshes(1);
  assert.ok(a.some(m=>m.name==='Cuirass'));
  assert.ok(!a.includes(unit.distant));
  assert.equal(b.length,2);
  assert.ok(b.includes(unit.distant));
  assert.ok(b.some(m=>a.includes(m)));
  const keys=objects=>objects.map(m=>m.uuid);
  assert.deepEqual(keys(meshes(2)),keys(b));
  assert.deepEqual(keys(meshes(3)),keys(a));
  // Changing grip can create an alternate hand while layers are active.
  unit.update({...pose,weapon:0,attack:.6});
  assert.deepEqual(keys(meshes(1)),[unit.distant.uuid]);
  unit.update({...pose,reaction:{zone:'leg',weight:.7,front:1,side:-1}});
  assert.equal(meshes(1).length,a.length);
  unit.update({...pose,farPanels:0});
  assert.deepEqual(keys(meshes(1)),keys(a));
  retireModel(unit);
});

test('status batches fade independently, drop distant detail and clear on slot reuse',()=>{
  const root=new T.Group(),fx=new StatusEffects(root),cam=new T.PerspectiveCamera();
  const q={id:100,kind:'crawler',hp:10,x:0,z:-5,scale:.36,burn:1.5,chill:1.1};
  const draw=()=>{
    fx.begin();
    fx.add(q,cam,2,9,0);
    fx.finish();
  };
  draw();
  assert.equal(fx.mist.count,2);
  assert.equal(fx.motes.count,10);
  for(const mesh of root.children){
    assert.equal(mesh.material.depthTest,true);
    assert.equal(mesh.material.depthWrite,false);
    assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
  }
  const cold=new T.Color(),warm=new T.Color();
  fx.mist.getColorAt(0,cold);
  fx.mist.getColorAt(1,warm);
  assert.ok(cold.b>cold.r&&warm.r>warm.b);
  q.z=-20;
  q.chill=.07;
  draw();
  assert.equal(fx.mist.count,2);
  assert.equal(fx.motes.visible,false);
  assert.ok(fx.mist.instanceColor.getZ(0)<cold.b);
  assert.ok(Math.abs(fx.mist.instanceColor.getX(1)-warm.r)<1e-6);
  q.chill=0;
  q.z=-3;
  draw();
  assert.equal(fx.mist.count,1);
  assert.equal(fx.motes.count,4);
  Object.assign(q,{burn:0,kind:'forgotten',scale:1});
  draw();
  assert.ok(root.children.every(m=>m.count===0&&!m.visible));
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

test('first and third person swing trails start empty and recover after a round change',()=>{
  for(const rig of [createWarrior(0,0),createHands(0)]){
    const stroke=new Stroke(rig.root);
    const {mesh}=stroke;
    const sweep=(time,attack,opening=false,weapon=5)=>{
      const pose={weapon,attack,time,swing:0};
      rig.update(pose);
      stroke.update(pose,opening);
    };
    for(let round=0;round<2;round++){
      sweep(0,0,true);
      assert.equal(mesh.visible,true);
      assert.equal(mesh.geometry.drawRange.count,0);
      sweep(.02,0);
      assert.equal(mesh.visible,false);
      sweep(.08,.79);sweep(.1,.68);
      assert.equal(mesh.visible,true);
      assert.equal(mesh.geometry.drawRange.count,18);
      assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
      assert.ok(mesh.geometry.attributes.color.array.some(v=>v>0));
      sweep(.14,.64,false,0);
      assert.equal(mesh.visible,false);
      sweep(.19,.58);sweep(.21,.54);
      assert.equal(mesh.visible,true);
    }
    retireModel(rig);
  }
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

test('offscreen warriors get sparse shadow poses and update immediately when any camera turns',()=>{
  const m=new Match({map:getMap('citadel'),count:2,humans:2,seed:48});
  const [me,other]=m.players;
  Object.assign(me,{x:0,y:0,z:0,yaw:0,pitch:0});
  Object.assign(other,{x:0,y:0,z:16});
  let updates=0;
  const unit={root:new T.Group(),update(){updates++;},stroke:{update(){}}};
  const v=Object.assign(Object.create(ArenaView.prototype),{
    clock:0,views:[],strikes:[],units:[],quality:'medium',
    attacks:new Float32Array(2),bumps:new Float32Array(2),falls:new Float32Array(2),
    tmp:new T.Object3D(),shade:{setMatrixAt(){}},horde:{update(){}},world:{update(){}},
    arena:{update(){}},model:()=>unit
  });
  const tiles=panels(1,'vertical',1280,720);
  const forward=hordeVisibility([me],[me],tiles);
  for(let i=0;i<60;i++)v.animate(m,[me],1/60,forward);
  assert.ok(updates>=8&&updates<=10);
  assert.ok(unit.offscreen);
  const before=updates;
  const both=hordeVisibility([me,me],[me,{yaw:Math.PI}],panels(2,'vertical',1280,720));
  v.animate(m,[me],1/60,both);
  assert.equal(updates,before+1);
  assert.equal(unit.offscreen,false);
});

test('sustained slow frames reduce cosmetic work before reducing resolution',()=>{
  const v=Object.assign(Object.create(ArenaView.prototype),{
    scale:1,elapsed:0,frames:0,fastWindows:0,slowFrames:0,pressure:0,
    quality:'medium',resize(){}
  });
  for(let i=0;i<10;i++)v.adapt(.055);
  assert.equal(v.pressure,2);
  assert.equal(v.scale,1);
  for(let i=0;i<10;i++)v.adapt(.055);
  assert.ok(Math.abs(v.scale-.82)<1e-6);
});
