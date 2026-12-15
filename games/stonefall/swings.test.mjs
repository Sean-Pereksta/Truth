import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from './three.module.js';
import {createHands,createWarrior,retireModel} from './figures.js';
import {WEAPONS} from './loadouts.js';

// Follow a point on the actual equipped model, including wrist, arm, torso
// and perspective transforms, rather than sampling animation inputs.
function tracker(model){
  let pivot;
  model.root.traverse(node=>{if(node.userData.inventory)pivot=node;});
  return (pose,swing,t)=>{
    model.update({...pose,swing,attack:1-t},.5);
    model.root.updateMatrixWorld();
    return new Vector3(0,.47,0).applyMatrix4(pivot.children[0].matrixWorld);
  };
}

const melee=WEAPONS.flatMap((weapon,id)=>weapon.speed?[]:[id]);
function arcs(point){
  const right=point(0,.16),left=point(0,.55);
  assert.ok(right.x>.35 && left.x<-.35 && right.y-left.y>.48);
  const low=point(1,.23),high=point(1,.55);
  assert.ok(low.x<-.35 && high.x>.35 && high.y>low.y);
  assert.ok(high.y-low.y<right.y-left.y,'return stroke is shallower');
  const top=point(2,.16),bottom=point(2,.55);
  assert.ok(top.y-bottom.y>.75 && Math.abs(top.x-bottom.x)<.3);
  for(const swing of [0,1,2]){
    const contact=point(swing,swing===1?.39:.355);
    assert.ok(Math.abs(contact.x)<.08,'each arc crosses the centre');
    assert.ok(point(swing,0).distanceTo(point(swing,1))<1e-8,'back to idle');
  }
}

test('all six melee models follow distinct, corresponding paths in both views',()=>{
  const warrior=createWarrior(1,1,false,8),hands=createHands(1,8);
  const world=tracker(warrior),view=tracker(hands);
  const cam=new PerspectiveCamera(65,16/9,.022,5);
  for(const weapon of melee){
    arcs((s,t)=>world({weapon},s,t));
    arcs((s,t)=>view({weapon},s,t).project(cam));
  }
  retireModel(warrior);
  retireModel(hands);
});

test('portrait and split-screen keep the moving item in view during each stroke',()=>{
  const model=createHands(2,5),view=tracker(model);
  for(const aspect of [.46,8/9,1.12,16/9])for(const aim of [0,1]){
    const fov=65-15*aim+Math.min(14,Math.max(0,(1.13-aspect)*24));
    const camera=new PerspectiveCamera(fov,aspect,.022,5);
    for(const weapon of melee)for(const swing of [0,1,2]){
      for(let i=0;i<=20;i++){
        const p=view({weapon,aspect,aim},swing,i/20).project(camera);
        assert.ok(Math.abs(p.x)<1 && Math.abs(p.y)<1 && p.z<1,
          `weapon ${weapon}, swing ${swing}, aspect ${aspect}, aim ${aim}, sample ${i}`);
      }
    }
  }
  retireModel(model);
});

test('an unfinished swing cannot override climbing, revival, guard or a ranged pose',()=>{
  for(const model of [createWarrior(0,0),createHands()]){
    const point=tracker(model);
    for(const pose of [{weapon:2,climb:true,climbProgress:.42},{weapon:8,reviving:true},
      {weapon:17,downed:true},{weapon:2,guard:.2},{weapon:7}]){
      point(pose,0,1); // Let crouch and guard settle before comparing angles.
      const first=point(pose,0,.23);
      assert.ok(first.distanceTo(point(pose,2,.23))<1e-4);
    }
    retireModel(model);
  }
});
