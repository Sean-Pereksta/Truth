import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from './three.module.js';
import {createHands,createWarrior,retireModel} from './figures.js';
import {WEAPONS} from './loadouts.js';

function pose(rig,state){
  rig.update(state,.25);
  rig.root.updateMatrixWorld(true);
  let mount;
  rig.root.traverse(o=>{if(o.userData.inventory)mount=o;});
  const pos=o=>o.getWorldPosition(new Vector3());
  return {mount,left:pos(rig.root.getObjectByName('Left hand')),
    right:pos(rig.root.getObjectByName('Right hand')),weapon:pos(mount.children[0])};
}

test('the bow is held left, crossbow right, and both reloads move the free hand',()=>{
  for(const rig of [createHands(),createWarrior(0,0)]){
    const bow=pose(rig,{weapon:24});
    assert.equal(bow.mount.parent.name,'Left hand');
    assert.ok(pose(rig,{weapon:24,charge:.8}).right.distanceTo(bow.right)>.14);
    assert.ok(pose(rig,{weapon:24,reload:.36}).right.distanceTo(bow.right)>.25);
    const cross=pose(rig,{weapon:25});
    assert.equal(cross.mount.parent.name,'Right hand');
    const ready=pose(rig,{weapon:25,reload:.26});
    const cock=pose(rig,{weapon:25,reload:.52});
    const bolt=pose(rig,{weapon:25,reload:.64});
    assert.ok(cock.left.distanceTo(ready.left)>.19);
    assert.ok(bolt.left.distanceTo(cock.left)>.2);
    assert.ok(bolt.left.distanceTo(cross.left)>.2);
    assert.ok(pose(rig,{weapon:25,reload:1}).left.distanceTo(cross.left)<1e-5);
    retireModel(rig);
  }
});

test('the javelin stays in the winding hand until release, then disappears in both rigs',()=>{
  for(const rig of [createHands(),createWarrior(1,0)]){
    const start=pose(rig,{weapon:26});
    const up=pose(rig,{weapon:26,charge:.75});
    assert.ok(up.right.y-start.right.y>.2);
    const reach=pose(rig,{weapon:26,windup:1,strikeStyle:'throw'});
    assert.ok(up.right.z-reach.right.z>.26);
    assert.equal(reach.mount.visible,true);
    assert.equal(pose(rig,{weapon:26,javelin:0,attack:.86,strikeStyle:'throw'}).mount.visible,false);
    assert.equal(pose(rig,{weapon:26,javelin:1,attack:.64,strikeStyle:'thrust'}).mount.visible,true);
    assert.equal(pose(rig,{weapon:22,axes:1}).mount.visible,false);
    assert.equal(pose(rig,{weapon:29,boomerang:0}).mount.visible,false);
    assert.equal(pose(rig,{weapon:30,hook:0}).mount.visible,false);
    retireModel(rig);
  }
});

test('all weapon rigs remain finite through charges, strikes, swaps and pickups',()=>{
  for(const rig of [createHands(),createWarrior(0,2)]){
    for(let weapon=0;weapon<WEAPONS.length;weapon++){
      for(const phase of [{charge:.8},{attack:.64,swing:2,strikeStyle:'heavy'},
        {reload:.6},{pickup:.16,pickupWeapon:22},{guard:1},{far:true}]){
        pose(rig,{weapon,...phase});
        rig.root.traverseVisible(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite),
          'invalid pose for '+WEAPONS[weapon].name));
      }
    }
    retireModel(rig);
  }
});
