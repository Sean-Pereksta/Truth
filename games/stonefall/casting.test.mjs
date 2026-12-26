import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHands,createWarrior,retireModel} from './figures.js';
import {Vector3,PerspectiveCamera} from './three.module.js';

function sample(rig,weapon,attack=0,extra={}){
  rig.update({weapon,attack,...extra},1/60);
  rig.root.updateMatrixWorld(true);
  let pivot;
  rig.root.traverse(o=>{if(o.userData.inventory)pivot=o;});
  const palm=rig.root.getObjectByName('Right hand');
  const pos=palm.getWorldPosition(new Vector3());
  const item=pivot.children[0];
  return {pos,visible:pivot.visible&&item.visible,item};
}

test('each new throwable is picked up below frame and rises with the right hand',()=>{
  const fp=createHands(),world=createWarrior(0,0);
  for(const w of [0,3,6,9,12,15]){
    for(const aspect of [.46,16/9]){
      const camera=new PerspectiveCamera(79,aspect,.035,5);
      const idle=sample(fp,w,0,{aspect}),cast=sample(fp,w,.825,{aspect});
      assert.ok(idle.pos.z-cast.pos.z>.26,'forward travel '+w);
      assert.equal(cast.visible,false);
      assert.equal(sample(fp,w,.38,{aspect}).visible,false);
      const low=sample(fp,w,.35,{aspect});
      assert.equal(low.visible,true);
      const attr=low.item.geometry.attributes.position;
      const point=new Vector3();
      for(let i=0;i<attr.count;i++){
        point.fromBufferAttribute(attr,i).applyMatrix4(low.item.matrixWorld).project(camera);
        assert.ok(point.y<-1||point.x>1,'offscreen pickup '+w);
      }
      assert.ok(sample(fp,w,.03,{aspect}).pos.distanceTo(idle.pos)<.11);
    }
    const reach=sample(world,w,.83),belt=sample(world,w,.35);
    assert.ok(reach.pos.y-belt.pos.y>.41,'hip reach '+w);
    assert.ok(belt.pos.x>.135,'right side '+w);
  }
  retireModel(fp);retireModel(world);
});

test('sling casts extend forward from the winding shoulder and return to ready',()=>{
  for(const rig of [createHands(),createWarrior(0,0)]){
    for(const w of [1,4,7,10,13,16]){
      // Settle the equip animation before comparing both rest poses.
      rig.update({weapon:w},.4);
      const ready=sample(rig,w),wind=sample(rig,w,0,{charge:.69});
      const cast=sample(rig,w,.79),end=sample(rig,w,0);
      assert.ok(wind.pos.z-cast.pos.z>.28,'sling travel '+w);
      assert.ok(cast.pos.x<wind.pos.x-.095,'sling sweep '+w);
      assert.ok(ready.pos.distanceTo(end.pos)<.0001);
    }
    retireModel(rig);
  }
});

test('charged javelin is level by the ear before the long overhand drive',()=>{
  for(const world of [false,true]){
    const rig=world?createWarrior(0,0):createHands();
    const ready=sample(rig,26),back=sample(rig,26,0,{charge:.86});
    assert.ok(back.pos.z-ready.pos.z>.28,'drawing back');
    assert.ok(back.pos.y-ready.pos.y>.18,'lifting the grip');
    const axis=new Vector3(0,1,0).transformDirection(back.item.matrixWorld);
    assert.ok(Math.abs(axis.y)<.08&&axis.z<-.92,'level and downrange');
    const launch=sample(rig,26,0,{windup:1,charge:.86,strikeStyle:'throw'});
    assert.ok(back.pos.z-launch.pos.z>.55,'driving the wrist forward');
    assert.equal(sample(rig,26,.9,{javelin:0,strikeStyle:'throw'}).visible,false);
    retireModel(rig);
  }
});
