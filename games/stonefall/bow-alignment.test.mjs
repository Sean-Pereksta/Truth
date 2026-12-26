import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Group,Matrix4,PerspectiveCamera} from './three.module.js';
import {Match} from './match.js';
import {createHands,retireModel} from './figures.js';
import {Ordnance} from './ordnance.js';
import {change,slotItems} from './loadouts.js';

test('the arrowhead stays under the reticle while drawing, walking and focusing',()=>{
  const rig=createHands();
  for(const aspect of [.46,1,1.78,2.4])for(const aim of [0,1])for(const charge of [0,.3,.55,.8,1.2]){
    rig.update({time:1.29,weapon:24,aspect,charge,aim,speed:1,gaitPhase:1.25},.25);
    rig.root.updateMatrixWorld(true);
    let mount;
    rig.root.traverse(o=>{if(o.userData.inventory)mount=o;});
    const gear=mount.children[0].children.find(o=>o.visible&&o.isGroup);
    const arrow=gear.children[0];
    assert.ok(arrow.visible);
    const tip=new Vector3(0,.831,0).applyMatrix4(arrow.matrixWorld);
    assert.ok(Math.abs(tip.x)<.001,'arrow drift '+tip.x);
    assert.ok(tip.y<=-.015&&tip.y>=-.04,'vertical clearance '+tip.y);
    assert.ok(tip.z<-.75);
    const upperLimb=new Vector3(0,.255,-.072).applyMatrix4(gear.children[3].matrixWorld);
    assert.ok(upperLimb.x<-.025,'upper limb crosses the sight');
  }
  retireModel(rig);
});

test('the grip and drawing hand do not snap away on the first release frame',()=>{
  const rig=createHands();
  const sample=(charge,reload,attack)=>{
    rig.update({weapon:24,charge,reload,attack},.25);
    rig.root.updateMatrixWorld(true);
    return ['Left hand','Right hand'].map(n=>rig.root.getObjectByName(n).getWorldPosition(new Vector3()));
  };
  const held=sample(.82,1,0),released=sample(0,.031,.963);
  held.forEach((point,i)=>assert.ok(point.distanceTo(released[i])<.05));
  retireModel(rig);
});

test('the bow starts and renders on the horizontal sight line at any yaw',()=>{
  const ordnance=new Ordnance(new Group(),null),cam=new PerspectiveCamera();
  const kit=change(change(0,1,'variant',slotItems[1].indexOf(24)),1,'start',1);
  const map={size:40,blocks:[],spawns:[{x:0,z:0},{x:12,z:12}],zone:{x:0,z:0}};
  for(const yaw of [0,.75,-1.18,Math.PI]){
    const m=new Match({map,mode:'ffa',count:2,humans:2,kits:[kit],seed:42});
    const p=m.players[0];
    Object.assign(p,{x:0,z:0,yaw,pitch:0,charge:.8});
    m.fire(p);
    const s=m.projectiles[0];
    const side=new Vector3(Math.cos(yaw),0,-Math.sin(yaw));
    cam.position.set(0,s.y+.028,0);
    cam.rotation.y=yaw;
    for(let i=0;i<4;i++){
      assert.ok(m.advance(s,1/90));
      assert.ok(Math.abs(side.dot(s))<1e-6);
      ordnance.update(m,p,cam,i/90);
      const mesh=ordnance.forms[24],mat=new Matrix4();
      assert.equal(mesh.count,1);
      mesh.getMatrixAt(0,mat);
      assert.ok(Math.abs(side.dot(new Vector3().setFromMatrixPosition(mat)))<1e-5);
    }
  }
});
