import test from 'node:test';
import assert from 'node:assert/strict';
import {createHands,createWarrior,retireModel} from './figures.js';
import {bands} from './warrior-surface.js';
import {PRESETS} from './loadouts.js';

test('distance changes preserve the wrist item, bone weights and close-up reactions',()=>{
  const shown=root=>{
    const meshes=[];
    root.traverseVisible(n=>{if(n.isMesh)meshes.push(n);});
    return meshes;
  };
  for(let i=0;i<4;i++){
    const unit=createWarrior(i%2,i,false,[0,1,5,3][i]);
    const {root,distant,update}=unit;
    const pose={time:1.6,speed:.9,weapon:2};
    update(pose);
    const close=shown(root);
    assert.ok(close.some(n=>n.name==='Cuirass'));
    update({...pose,far:true});
    const far=shown(root);
    assert.equal(far.length,2);
    assert.ok(far.includes(distant));
    assert.ok(close.includes(far.find(n=>n!==distant)));
    const {skinWeight,skinIndex,position}=distant.geometry.attributes;
    assert.equal(skinWeight.count,position.count);
    assert.equal(skinIndex.count,position.count);
    assert.ok(position.array.every(Number.isFinite));
    assert.ok(skinIndex.array.every(j=>j<distant.skeleton.bones.length));
    for(let j=0;j<position.count;j++){
      const sum=skinWeight.getX(j)+skinWeight.getY(j)+skinWeight.getZ(j)+skinWeight.getW(j);
      assert.ok(Math.abs(sum-1)<1e-5);
    }
    root.updateMatrixWorld(true);
    distant.skeleton.update();
    assert.ok(distant.skeleton.boneMatrices.every(Number.isFinite));
    const first=distant.skeleton.boneMatrices.slice();
    update({...pose,time:1.82,attack:.4,far:true});
    root.updateMatrixWorld(true);
    distant.skeleton.update();
    assert.notDeepEqual(first,distant.skeleton.boneMatrices);
    update({...pose,far:true,reaction:{zone:'head',front:1,side:-1,weight:.7}});
    assert.ok(!distant.visible);
    assert.deepEqual(shown(root).map(n=>n.uuid),close.map(n=>n.uuid));
    update({...pose,far:true});
    update(pose);
    assert.deepEqual(shown(root).map(n=>n.uuid),close.map(n=>n.uuid));
    retireModel(unit);
  }
});

test('every face shares a four-channel layout and strains at the moment of contact',()=>{
  for(let i=0;i<4;i++)for(const armor of [0,3]){
    const unit=createWarrior(0,i,false,armor);
    const head=unit.root.getObjectByName('Helmet');
    const skirt=unit.root.getObjectByName('Skirt');
    const g=head.geometry,targets=g.morphAttributes.position;
    assert.equal(targets.length,4);
    assert.equal(targets.length,skirt.geometry.morphAttributes.position.length);
    for(const a of targets){
      assert.equal(a.count,g.attributes.position.count);
      assert.ok(a.array.every(Number.isFinite));
      assert.ok(a.array.some(v=>Math.abs(v)>.001));
    }
    unit.update({time:1,speed:0,attack:0,weapon:2});
    const values=head.morphTargetInfluences;
    assert.equal(values[2],0);
    const breath=values[3];
    unit.update({time:1.2,attack:.5,weapon:2});
    assert.ok(values[0]>.9&&values[2]>.8);
    assert.ok(values[3]>breath);
    assert.ok(values.every(x=>x>=0&&x<=1));
    unit.update({time:1.4,attack:0,weapon:2,reaction:{zone:'head',front:1,side:1,weight:.8}});
    assert.ok(values[2]>.5);
    retireModel(unit);
  }
});

test('warriors, split-screen hands and equipped items share a single surface atlas',()=>{
  const rigs=[createWarrior(0,0,true),createWarrior(1,1),createHands(2,1,0),createHands(3,2,1)];
  const seen=new Set(),strips=new Set();
  let shared;
  for(const rig of rigs) {
    for(let weapon=0;weapon<6;weapon++) {
      rig.update({weapon,kit:PRESETS[weapon].code,attack:0});
      rig.root.traverseVisible(obj=>{
        if(!obj.isMesh)return;
        shared??=obj.material;
        assert.equal(obj.material,shared);
        const {geometry:g}=obj;
        if(seen.has(g))return;
        seen.add(g);
        const {position,normal,uv}=g.attributes;
        assert.equal(position.count,uv.count);
        assert.ok(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite));
        for(let j=1;j<uv.array.length;j+=2) {
          const v=uv.array[j]*bands,band=Math.floor(v);
          strips.add(band);
          assert.ok(v-band>.01&&v-band<.99);
        }
      });
    }
    retireModel(rig);
  }
  assert.equal(strips.size,bands);
  assert.equal(shared.roughnessMap,shared.metalnessMap);
  const {width,height}=shared.map.image;
  assert.equal(height,width*bands);
  for(const map of [shared.map,shared.normalMap,shared.roughnessMap]) {
    assert.equal(map.image.width,width);
    assert.equal(map.image.height,height);
    assert.ok(map.generateMipmaps);
  }
  // Sample each band for directional relief and a varied surface finish.
  for(let j=0;j<bands;j++) {
    const values=new Set(),normals=new Set(),roughness=new Set();
    for(let i=0;i<width*width;i+=113) {
      const k=4*(i+j*width*width);
      values.add(shared.map.image.data[k]);
      normals.add(shared.normalMap.image.data[k]);
      roughness.add(shared.roughnessMap.image.data[k+1]);
    }
    assert.ok(values.size>8&&normals.size>8&&roughness.size>8);
  }
});
