import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from './three.module.js';
import {createWarrior,createHands,retireModel} from './figures.js';

const point=node=>node.getWorldPosition(new Vector3());
const cuts=[5,18,20,21,23,27,28];

test('bow draw keeps elbows below shoulders, pulls smoothly and aims along the shot',()=>{
  const rig=createWarrior(0,0);
  for(const pitch of [-.12,0]){
    let last=null;
    for(let i=0;i<=48;i++){
      rig.update({weapon:24,pitch,time:i/60,charge:i/60},1/60);
      rig.root.updateMatrixWorld(true);
      const arm=rig.reach[1],elbow=point(arm.lower);
      assert.ok(elbow.y<point(arm.upper).y-.045,'drawing elbow above shoulder at '+i);
      if(last)assert.ok(elbow.distanceTo(last)<.04,'elbow pole flipped at '+i);
      last=elbow;
      // Seated arrows point down the bow grip's local -Z axis.
      const shaft=new Vector3(0,0,-1).transformDirection(rig.reach[0].palm.matrixWorld);
      assert.ok(shaft.dot(new Vector3(0,Math.sin(pitch),-Math.cos(pitch)))>.9999);
    }
  }
  retireModel(rig);
});

test('sampled forearms clear the chest throughout melee windups, cuts and recovery',()=>{
  const rig=createWarrior(0,0);
  for(const weapon of cuts)for(const pitch of [-.31,0,.19])for(const swing of [0,1,2]){
    for(let i=-10;i<=40;i++){
      const state={weapon,pitch,swing,charge:i<0?(10+i)/10:0,time:(i+10)/40,
        attack:i<0?0:1-i/40,strikeStyle:i<0?undefined:swing===2?'heavy':'light'};
      rig.update(state,1/40);
      rig.root.updateMatrixWorld(true);
      for(const {lower,palm} of rig.reach){
        const elbow=rig.chest.worldToLocal(point(lower)),wrist=rig.chest.worldToLocal(point(palm));
        // Chest-space ellipse, tapering above the clavicle. Test the
        // whole bracer rather than just its centre or the two joints.
        for(let j=0;j<=8;j++){
          const v=elbow.clone().lerp(wrist,j/8);
          assert.ok(Math.hypot(v.x/.237,v.z/.182,Math.max(0,v.y-.39)/.10)>1,
            'forearm inside chest '+JSON.stringify(state));
        }
      }
    }
  }
  retireModel(rig);
});

test('first-person bracers pivot below frame on their own side even during cross cuts',()=>{
  const rig=createHands(),elbows=rig.root.children.filter(o=>o.getObjectByName('Bracer'));
  assert.equal(elbows.length,2);
  for(const weapon of cuts)for(const aspect of [.46,16/9])for(const swing of [0,1,2]){
    for(let i=0;i<=24;i++){
      rig.update({weapon,aspect,swing,attack:i/24,strikeStyle:swing===2?'heavy':'light'},1/60);
      for(const [index,{position:p}] of elbows.entries()){
        assert.ok((index?1:-1)*p.x>0);
        assert.ok(p.y<p.z*.86,'visible elbow in weapon '+weapon);
      }
    }
  }
  retireModel(rig);
});
