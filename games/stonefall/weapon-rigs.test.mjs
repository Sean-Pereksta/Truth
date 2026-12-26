import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHands,createWarrior,retireModel,equip} from './figures.js';
import {WEAPONS} from './loadouts.js';
import {Ordnance} from './ordnance.js';
import {Group,PerspectiveCamera} from './three.module.js';

function pose(rig,weapon,extra={}){
  rig.update({time:1,weapon,...extra},1/60);
  rig.root.updateMatrixWorld();
  let mount;
  rig.root.traverse(o=>{if(o.userData.inventory)mount=o;});
  assert.ok(mount,'inventory follows the currently equipped hand');
  mount.traverseVisible(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
  return mount;
}
function moving(mount){
  return mount.children[0].children.find(child=>child.isGroup&&child.visible);
}
test('all catalogue models bake correctly and Citadel displays include moving parts',()=>{
  for(const [id,{name}] of WEAPONS.entries()){
    const model=equip(id,true,0,0);
    const {position,color,uv}=model.attributes;
    assert.ok(position.count&&position.array.every(Number.isFinite),name);
    assert.equal(position.count,color.count,name);
    assert.equal(position.count,uv.count,name);
    if([1,4,7,10,13,16,24,25,28].includes(id)){
      const bare=equip(id,true,0,0,false,true);
      assert.ok(position.count>bare.attributes.position.count,name);
      bare.dispose();
    }
    model.dispose();
  }
});
test('eye and world rigs both release, cock, nock and swap without ghost missiles',()=>{
  for(const rig of [createHands(),createWarrior(0,1)]){
    for(const w of [1,4,7,10,13,16]){
      const core=moving(pose(rig,w)).children[0];
      assert.ok(core.visible);
      pose(rig,w,{attack:.65});
      assert.equal(core.visible,false);
      pose(rig,w,{attack:.08});
      assert.ok(core.visible);
    }
    for(const w of [24,25]){
      const rack=moving(pose(rig,w,{reload:0}));
      const [missile,limb,string]=rack.children;
      assert.equal(missile.visible,false);
      const rest=string.scale.y;
      pose(rig,w,{reload:.53});
      assert.equal(missile.visible,w===24);
      if(w===25)assert.ok(string.scale.y>rest);
      pose(rig,w,{reload:1,charge:.8});
      assert.ok(missile.visible);
      if(w===24)assert.ok(limb.rotation.x!==0&&string.scale.y>rest);
      pose(rig,20);
      assert.equal(rack.visible,false);
      assert.equal(moving(pose(rig,w)),rack,'reuse articulated geometry');
    }
    const flail=moving(pose(rig,28)),head=flail.children.at(-1);
    const hanging=head.position.clone();
    pose(rig,28,{time:1.15,charge:.8});
    assert.ok(head.position.distanceTo(hanging)>.01);
    assert.equal(pose(rig,26,{javelin:0}).visible,false);
    assert.equal(pose(rig,26,{javelin:1}).visible,true);
    retireModel(rig);
  }
});
test('persistent drops remain solid while multiple full-length chains share an instance budget',()=>{
  const view=new Ordnance(new Group(),null),cam=new PerspectiveCamera();
  const players=Array.from({length:16},(_,id)=>({id,x:id,y:0,z:0,yaw:0}));
  const projectiles=players.map(({id})=>({id,owner:id,x:id,y:1,z:-20,vx:0,vy:0,vz:-40,weapon:30}));
  const drops=[22,26,29].map((weapon,id)=>({id,owner:0,weapon,x:id,y:.064,z:-3,
    vx:0,vy:-5,vz:1,rest:true,stuck:weapon!==29}));
  view.update({players,projectiles,drops,spent:[]},players[0],cam,45);
  assert.ok(view.links.count>=16*40);
  assert.ok(view.links.count<=view.links.instanceMatrix.count);
  assert.ok(view.links.instanceMatrix.array.every(Number.isFinite));
  for(const {weapon} of drops){
    const mesh=view.forms[weapon];
    assert.equal(mesh.count,1);
    assert.equal(mesh.geometry.attributes.fade.getX(0),1);
    assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
  }
  view.update({players,projectiles:[],drops:[],spent:[]},players[0],cam,46);
  assert.ok(view.batches.every(mesh=>!mesh.visible));
});
