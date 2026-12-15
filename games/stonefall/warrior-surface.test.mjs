import test from 'node:test';
import assert from 'node:assert/strict';
import {createHands,createWarrior,retireModel} from './figures.js';
import {bands} from './warrior-surface.js';
import {PRESETS} from './loadouts.js';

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
