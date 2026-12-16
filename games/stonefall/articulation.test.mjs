import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {SPEAR} from './loadouts.js';
import {createHands,createWarrior,retireModel} from './figures.js';
import {FIRST_RUNG,RUNG_HEIGHT,RUNG_DEPTH,RUNG_OUT,RUNG_SPACING} from './maps.js';

function active(model,s){
  const group=model.root.getObjectByName(s<0?'Left hand':'Right hand');
  const visible=group.children.filter(o=>o.isMesh&&o.visible);
  assert.equal(visible.length,1);
  return visible[0];
}
function curl(model){
  const [early,mid,late,hook]=active(model,-1).morphTargetInfluences;
  assert.equal(hook,0);
  assert.ok(early>=0&&mid>=0&&late>=0&&early+mid+late<=1.000001);
  return (early+2*mid+3*late)/3;
}

test('idle and running share a slow, shallow hand flex, independent of every footfall',()=>{
  const idle=createHands(0),running=createHands(3),third=createWarrior(0,2);
  const model=[idle,running,third];
  let low=1,high=0,previous,travel=0;
  for(let i=0;i<660;i++){
    const t=i/60,speed=i<90?0:i<310?1:i<435?.42:1;
    for(const unit of model)unit.update({weapon:5,time:t,speed:unit===idle?0:speed},1/60);
    const value=curl(idle);
    assert.equal(curl(running),value);
    assert.equal(curl(third),value);
    low=Math.min(low,value);high=Math.max(high,value);
    if(i){
      const change=Math.abs(value-previous);
      assert.ok(change<.002);
      travel+=change;
    }
    previous=value;
  }
  assert.ok(low>.02&&high<.2&&high-low>.08);
  // Two gentle cycles, never an open/closed oscillation on every step.
  assert.ok(travel>.36&&travel<.74);
  for(const unit of model){
    unit.update({weapon:5,guard:1},.33);
    assert.ok(curl(unit)>.99);
    unit.update({weapon:5,speed:1},.41);
    assert.ok(curl(unit)<.2);
    unit.update({weapon:5,attack:.78},.1);
    assert.ok(curl(unit)>.86);
    unit.update({weapon:SPEAR});
    for(const side of [-1,1])assert.deepEqual(active(unit,side).morphTargetInfluences,[1]);
    unit.update({weapon:5});
    assert.ok(curl(unit)<.2);
    retireModel(unit);
  }
});

test('each planted hand rests all four pads on the top of the rung, even while looking around',()=>{
  const cam=new T.PerspectiveCamera(65,16/9,.035,320);
  const hand=createHands(0,4),body=createWarrior(0,2,false,4);
  const v=new T.Vector3(),mat=new T.Matrix4();
  const ladder={x:3,z:5,nx:0,nz:1,base:.5,h:6.1};
  const first=ladder.base+FIRST_RUNG;
  for(let i=0;i<100;i++){
    const phase=i/50,feet=first+phase*RUNG_SPACING;
    cam.position.set(ladder.x,feet+1.57,ladder.z+.56);
    cam.rotation.set(.38*Math.sin(phase*5),.5*Math.cos(phase*4),.01,'YXZ');
    cam.updateMatrixWorld();
    body.root.position.set(ladder.x,feet,ladder.z+.56);
    for(const model of [hand,body]){
      model.update({weapon:SPEAR,time:phase,climb:{ladder},climbProgress:.41,
        ladderPhase:Math.PI*phase,viewCamera:cam},1/60);
      model.root.updateMatrixWorld();
      for(const s of [-1,1]){
        const mesh=active(model,s),world=model===body;
        const loaded=s>0?i<50:i>=50;
        if(world)mat.copy(mesh.matrixWorld);
        else mat.multiplyMatrices(cam.matrixWorld,mesh.matrixWorld);
        const palm=ladder.x+s*(world?.191:.146);
        const contacts=new Set();
        for(let j=0;j<mesh.geometry.attributes.position.count;j++){
          mesh.getVertexPosition(j,v).applyMatrix4(mat);
          const n=Math.round((v.y-first)/RUNG_SPACING);
          const dy=v.y-first-n*RUNG_SPACING,dz=v.z-ladder.z-RUNG_OUT;
          const overlap=Math.min(RUNG_DEPTH*.5-Math.abs(dz),RUNG_HEIGHT*.5-Math.abs(dy));
          assert.ok(overlap<1e-6,'hand passed through the timber');
          if(Math.abs(dy-RUNG_HEIGHT*.5)<1e-5&&Math.abs(dz)<RUNG_DEPTH*.5){
            const digit=Math.round((s*(v.x-palm)+.035)/.028);
            if(digit>=0&&digit<4)contacts.add(digit);
          }
        }
        if(loaded){
          assert.equal(mesh.morphTargetInfluences[3],1);
          assert.equal(contacts.size,4,'each pad must sit on the upper face');
        }
      }
    }
  }
  retireModel(hand);retireModel(body);
});

test('front knuckles pass over the spear, the rear hand and cuff approach it from below',()=>{
  const hands=createHands(0,6),bracers=[];
  const v=new T.Vector3(),mat=new T.Matrix4(),inv=new T.Matrix4();
  hands.update({weapon:SPEAR},1);
  let prop;
  hands.root.traverse(o=>{
    if(o.userData.inventory)prop=o.children[0];
    if(o.name==='Bracer')bracers.push(o);
  });
  assert.equal(bracers.length,2);
  for(const aspect of [.46,8/9,16/9])for(const aim of [0,1])for(const guard of [0,1]){
    for(let j=0;j<=12;j++){
      hands.update({weapon:SPEAR,aspect,aim,guard,speed:1,attack:1-j/12,time:j/12,slide:j>7},j?1/30:1);
      hands.root.updateMatrixWorld();
      inv.copy(prop.matrixWorld).invert();
      for(const [k,arm] of bracers.entries()){
        const s=k?1:-1;
        v.set(s,0,0).transformDirection(active(hands,s).matrixWorld);
        assert.ok(k?v.y<-.5:v.y>.06,'the two grips must oppose one another');
        mat.multiplyMatrices(inv,arm.matrixWorld);
        const points=arm.geometry.attributes.position;
        for(let i=0;i<points.count;i++){
          v.fromBufferAttribute(points,i).applyMatrix4(mat);
          if(v.y< -1.22||v.y>1.1)continue;
          const radius=v.y< -1.08?.04:v.y>-.171&&v.y<-.113?.03:
            v.y>-.13&&v.y<.63?.026:v.y>.78&&v.y<.98?.045:.024;
          assert.ok(v.x*v.x+v.z*v.z>=radius*radius,'bracer inside the shaft');
        }
      }
    }
  }
  retireModel(hands);
});
