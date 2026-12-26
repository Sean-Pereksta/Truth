import test from 'node:test';
import assert from 'node:assert/strict';
import {FrameMotion,stride,cameraHeight,cameraBob,motionFov} from './motion.js';
import {predict} from './forecast.js';
import {Match} from './match.js';
import {getMap} from './maps.js';

const step=1/60;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b);

test('grounded motion crosses every refresh at constant speed without moving simulation bodies',()=>{
  for(const rate of [30,60,75,90,120,144,165,240]){
    const p={id:0,hp:150,x:0,y:9,z:0,grounded:true,speed:7.8,yaw:0};
    const z={id:100,hp:70,x:5,y:0,z:3};
    const m={time:0,players:[p],zombies:[z]};
    const motion=new FrameMotion(),v={aim:0},pose={};
    stride(v,p,p,pose,0);
    let debt=step,steps=0;
    for(let frame=1;frame<=rate*2;frame++){
      debt+=1/rate;
      while(debt>=step-1e-9){
        motion.capture(m);
        p.z-=p.speed*step;z.x+=4*step;
        m.time+=step;
        debt=Math.max(0,debt-step);
      }
      motion.alpha=debt/step;
      const saved=p.z,at=motion.sample(p);
      near(at.z,-p.speed*frame/rate);
      near(motion.sample(z).x,5+4*frame/rate);
      near(motion.clock(m),frame/rate);
      stride(v,p,at,pose,1/rate);
      if(v.footfall)steps++;
      assert.equal(p.z,saved);
    }
    near(pose.gaitPhase,8*Math.PI);
    assert.equal(steps,8);
    near(pose.strideForward,1);
    near(pose.strideSide,0);
  }
});

test('climbing tracks the interpolated feet, but respawns, new actors and teleports snap',()=>{
  const p={id:0,x:1,y:0,z:1,hp:100,climb:{},climbProgress:.35};
  const m={players:[p],zombies:[],time:1};
  const frame=new FrameMotion();
  frame.capture(m);frame.alpha=.25;
  p.y=.4;p.climbProgress=.45;
  near(frame.sample(p).climbProgress,.375);
  near(frame.sample(p).y,.1);
  const other={...p,x:1.5};
  assert.equal(frame.sample(other),other);
  p.x=11;
  assert.equal(frame.sample(p),p);
  p.hp=0;frame.capture(m);p.hp=50;p.x=11.2;
  assert.equal(frame.sample(p),p);
  m.displayTime=.56;near(frame.clock(m),.56);
});

test('crouch and stand ease consistently across displays and keep the eye below cover',()=>{
  const m={blocks:[],edge:16};
  for(const hz of [30,60,120,240]){
    const p={x:0,y:0,z:0,crouch:true};
    const v={height:1.57};
    const drop=cameraHeight(v,p,m,1/hz);
    assert.ok(drop>1.36&&drop<1.57);
    for(let i=1;i<hz/10;i++)cameraHeight(v,p,m,1/hz);
    near(v.height,.94+.63*4.2*Math.exp(-3.2));
    p.crouch=false;
    for(let i=0;i<hz/2;i++)cameraHeight(v,p,m,1/hz);
    assert.ok(v.height>1.569&&v.height<=1.57);
  }
  const tunnel={edge:16,blocks:[{x0:-1,x1:1,z0:-1,z1:1,base:1.2,h:1.7}]};
  assert.ok(cameraHeight({height:1.57},{x:0,y:0,z:0,crouch:true},tunnel,step)<1.2);
});

test('sprint zoom, aimed bob, airborne hands and landing have continuous transitions',()=>{
  const v={aim:0},pose={},p={hp:100,x:0,z:0,grounded:true,sprint:true,speed:8.4,yaw:0};
  const tick=()=>{p.z-=p.speed*step;stride(v,p,p,pose,step);};
  tick();assert.ok(motionFov(v)>0&&motionFov(v)<1);
  for(let i=0;i<30;i++)tick();
  const moving=pose.gaitPhase,bob=Math.abs(cameraBob(v));
  v.aim=1;
  assert.ok(Math.abs(cameraBob(v))<bob*.2);
  near(motionFov(v),0);
  p.grounded=false;tick();
  assert.ok(pose.gaitWeight>.6&&pose.gaitWeight<.95);
  for(let i=0;i<14;i++){tick();assert.equal(v.footfall,false);}
  near(moving,pose.gaitPhase);
  assert.ok(pose.gaitWeight<.01);
  p.grounded=true;p.landing=.35;tick();
  assert.ok(pose.landDip>0&&pose.landDip<.5);
  p.slide=.55;tick();const phase=pose.gaitPhase;
  for(let i=0;i<12;i++){tick();assert.ok(!v.footfall);}
  near(pose.gaitPhase,phase);
});

test('online jump, slide and climb release predicted camera lead without changing player position',()=>{
  const match=new Match({map:getMap('citadel'),count:2,humans:2,seed:2});
  match.blocks=[];
  const me=match.players[0];
  for(const transition of [{grounded:false},{slide:.5},{climb:{}}]){
    const r={match,me,lastFrame:0};
    Object.assign(me,{x:1,y:0,z:1,yaw:0,grounded:true,slide:0,climb:null});
    for(let i=0;i<5;i++)predict(r,{forward:1},step,60);
    const last=r.ghost.z;
    assert.ok(last<me.z-.2);
    Object.assign(me,transition);
    predict(r,{},step,60);
    assert.ok(r.ghost.z>last&&r.ghost.z<me.z-.1);
    for(let i=0;i<32;i++)predict(r,{},step,60);
    assert.equal(r.ghost,null);
    near(me.z,1);
  }
});

test('undead turns take the short arc and late-wave speed changes cannot restart a stride',async()=>{
  const {undeadPose}=await import('./undead-pose.js');
  const z={id:103,isZombie:true,kind:'ravenous',x:1,y:0,z:0,yaw:Math.PI-.1,hp:20,speed:4.3};
  const m={players:[],zombies:[z],time:1800};
  const motion=new FrameMotion();
  motion.capture(m);
  const before=undeadPose(z,m.time);
  z.x=1.1;z.yaw=-Math.PI+.1;z.speed=.2;
  m.time+=step;motion.alpha=.5;
  const at=motion.sample(z);
  near(at.yaw,Math.PI);
  near(at.speed,2.25);
  const after=undeadPose(z,motion.clock(m),0,0,null,at);
  near(after.x,1.05);
  assert.ok(after.phase>before.phase&&after.phase-before.phase<.105);
  near(z.yaw,-Math.PI+.1);
});

test('camera lead scales with measured latency, decays on stalls and stays bounded',()=>{
  const match=new Match({map:getMap('citadel'),count:2,humans:2,seed:2});
  match.blocks=[];
  const me=match.players[0];
  Object.assign(me,{x:0,y:0,z:0,yaw:0,grounded:true});
  function lead(inputRtt){
    const r={me,match,lastFrame:0,inputRtt};
    for(let i=0;i<12;i++)predict(r,{forward:1},step,80);
    const distance=-r.ghost.z;
    predict(r,{forward:1},step,203);
    assert.ok(-r.ghost.z<distance);
    predict(r,{},step,321);
    assert.equal(r.ghost,null);
    return distance;
  }
  assert.ok(lead(40)<lead(120));
  near(lead(200),lead(900));
  assert.equal(me.z,0);
});
