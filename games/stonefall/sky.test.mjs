import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {skyDome} from './sky.js';

function landscape(low) {
  const scene = new T.Scene(), root = new T.Group();
  scene.fog = new T.FogExp2(0x431c32,.019);
  scene.add(root);
  let seed = 8531;
  const random = ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const key = new T.DirectionalLight();
  key.position.set(5,23,-17);
  const update = skyDome(root,random,{
    key,map:{id:'valley'},night:true,cursed:true,low,quality:low?'low':'ultra'
  });
  const [ridges,sky] = root.children;
  return {ridges,sky,update,key};
}

test('terrain has a continuous horizon across texture seams and graphics presets',()=>{
  let previous;
  for (const low of [true,false]) {
    const {ridges,sky} = landscape(low);
    const {position,normal,uv} = ridges.geometry.attributes;
    assert.ok(ridges.geometry.index.array.every(i=>i<position.count));
    const last = uv.array.findIndex((x,i)=>i>0 && i%2===0 && x===0)/2-1;
    assert.ok(last>0);
    for (let i=0; i<position.count; i+=last+1) {
      for (const {array} of [position,normal]) {
        assert.deepEqual(array.slice(i*3,i*3+3),array.slice((i+last)*3,(i+last)*3+3));
      }
    }
    const skyline = Array.from({length:129},(_,i)=>position.getY(i*last/128));
    if (previous) assert.deepEqual(skyline,previous);
    previous = skyline;
    for (const mesh of [ridges,sky]) { mesh.geometry.dispose(); mesh.material.dispose(); }
  }
});

test('lighting, cloud drift and boss dust share a single disposable atlas',()=>{
  const {ridges,sky,update,key} = landscape(true);
  const {source,time,dust,atlas} = sky.material.uniforms;
  assert.ok(source.value.equals(key.position.clone().normalize()));
  assert.equal(ridges.material.uniforms.atlas.value,atlas.value);
  let released = 0;
  atlas.value.addEventListener('dispose',()=>released++);
  update(12,{zstate:{boss:'The Fallen Pharaoh'}});
  assert.equal(time.value,12);
  assert.equal(dust.value,1);
  update(13);
  assert.equal(dust.value,0);
  for (const mesh of [ridges,sky]) { mesh.geometry.dispose(); mesh.material.dispose(); }
  assert.equal(released,1);
});
