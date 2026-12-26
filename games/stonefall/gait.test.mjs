import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHands,createWarrior,retireModel} from './figures.js';
import {Vector3,PerspectiveCamera} from './three.module.js';
import {SPEAR,WEAPONS} from './loadouts.js';

const step={time:1,gaitWeight:1,gaitPhase:Math.PI/2,speed:1};
const distance=(a,b)=>Math.abs(a-b);
function prop(rig){
  let item;
  rig.root.traverse(o=>{if(o.userData.inventory)item=o.children[0];});
  return item;
}

test('a shared stride phase reverses backpedaling and separates side steps from forward travel',()=>{
  const rig=createWarrior(0,0),[left,right]=rig.strides;
  const stride=(strideForward,strideSide)=>{
    rig.update({...step,strideForward,strideSide},.2);
    return [right.hip.rotation.x-left.hip.rotation.x,right.hip.rotation.z,rig.chest.rotation.z];
  };
  const forward=stride(1,0),back=stride(-1,0),out=stride(0,1),inward=stride(0,-1);
  assert.ok(forward[0]>1&&back[0]<-1&&Math.abs(back[0])<forward[0]);
  assert.ok(Math.abs(out[0])<.15&&out[1]>inward[1]&&out[2]<0&&inward[2]>0);
  rig.update({...step,gaitWeight:0},.1);
  const rest=right.hip.rotation.x;
  rig.update({...step,gaitWeight:0,gaitPhase:5},.1);
  assert.equal(rest,right.hip.rotation.x);
  retireModel(rig);
});

test('stairs, downed posture, glide and landing dip move progressively at different frame rates',()=>{
  const rig=createWarrior(0,1),knee=rig.strides[0].knee,rest=knee.rotation.x;
  rig.update({feet:[.5,0]},1/60);
  const first=knee.rotation.x;
  rig.update({feet:[.5,0]},.2);
  assert.ok(knee.rotation.x<first&&first<rest);
  assert.ok(distance(first,rest)<.4);
  const y=rig.hips.position.y;
  rig.update({landDip:.25},0);
  assert.ok(distance(y-rig.hips.position.y,.015)<1e-6);
  rig.update({downed:true},1/60);
  assert.ok(rig.rig.rotation.x<0&&rig.rig.rotation.x>-.25);
  retireModel(rig);
  const angles=hz=>{
    const u=createWarrior(0,1);
    for(let i=0;i<hz/10;i++)u.update({...step,feet:[.35,0],glide:.4,crouch:true},1/hz);
    const result=[u.hips.position.y,u.strides[0].knee.rotation.x];
    retireModel(u);
    return result;
  };
  const a=angles(30),b=angles(120);
  assert.ok(a.every((v,i)=>distance(v,b[i])<1e-6));
});

test('focus damps horizontal and vertical sway, and flight can fully suspend footfalls',()=>{
  const rig=createHands();
  function point(aim,gaitPhase,gaitWeight=1,glide=0){
    rig.update({...step,weapon:2,aim,gaitPhase,gaitWeight,glide},.25);
    rig.root.updateMatrixWorld();
    return prop(rig).getWorldPosition(new Vector3());
  }
  const amount=aim=>point(aim,0).distanceTo(point(aim,Math.PI/2));
  assert.ok(amount(0)>.01&&amount(1)<.3*amount(0));
  assert.ok(point(0,0,0).distanceTo(point(0,2,0))<1e-6);
  const partial=point(0,0,0,.5),full=point(0,0,0,1);
  assert.ok(distance(partial.y-full.y,.023)<1e-6);
  retireModel(rig);
});

test('running weapons remain within portrait and wide side and top bounds through the gait cycle',()=>{
  const u=createHands(),point=new Vector3();
  for(const aspect of [.46,8/9,1.12,16/9])for(const aim of [0,1]){
    const cam=new PerspectiveCamera(65-15*aim+Math.min(14,Math.max(0,(1.13-aspect)*24)),aspect,.035,5);
    for(let weapon=0;weapon<WEAPONS.length;weapon++)for(let j=0;j<8;j++){
      u.update({...step,weapon,time:j*.2,gaitPhase:j*Math.PI/4,aspect,aim},.4);
      u.root.updateMatrixWorld();
      const item=prop(u),p=item.geometry.attributes.position;
      let extent=0;
      for(let i=0;i<p.count;i++){
        if(weapon===SPEAR&&p.getY(i)<-.16)continue;
        point.fromBufferAttribute(p,i).applyMatrix4(item.matrixWorld).project(cam);
        extent=Math.max(extent,Math.abs(point.x),point.y,point.z);
      }
      assert.ok(extent<1,'weapon '+weapon+' aspect '+aspect+' aim '+aim+' step '+j+' extent '+extent);
    }
  }
  retireModel(u);
});
