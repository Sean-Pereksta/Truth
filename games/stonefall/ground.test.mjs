import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {groundMaterial} from './ground.js';

const court={id:'citadel',size:48,blocks:[]};

function pixel(texture,x,z) {
  const {width:n,data}=texture.image;
  const offset=4*(n*Math.floor(n*(.5-z/48))+Math.floor(n*(.5+x/48)));
  return data.slice(offset,offset+4);
}

test('baked shadows follow floor UVs and skip gates, including station zero',()=>{
  const wall={x:6,z:10,w:1,d:1,h:4};
  const a=groundMaterial(court,'low');
  const b=groundMaterial({...court,blocks:[wall,{...wall,x:-6,station:0}]},'low');
  for(const [x,z] of [[6,10],[4.5,12]]) {
    assert.ok(pixel(b.map,x,z)[0]<pixel(a.map,x,z)[0]);
  }
  for(const [x,z] of [[6,-10],[-6,10],[-7.5,12]]) {
    assert.deepEqual(pixel(b.map,x,z),pixel(a.map,x,z));
  }
});

test('rain darkens stone and reduces roughness while preserving the same paving relief',()=>{
  const dry=groundMaterial(court,'medium');
  const rain=groundMaterial(court,'medium',{weather:'rain'});
  let sheen=0, brightness=0, relief=0;
  const a=dry.normalMap.image.data, b=rain.normalMap.image.data;
  for(let i=0;i<a.length;i+=4) {
    sheen+=a[i+3]-b[i+3];
    brightness+=dry.map.image.data[i]-rain.map.image.data[i];
    relief+=Math.abs(a[i]-128)+Math.abs(a[i+1]-128);
    if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2]) assert.fail('Relief changed at '+i);
  }
  assert.ok(sheen>0 && brightness>0 && relief>0);
});

test('both lighting paths use packed relief and release their detail texture',()=>{
  for(const quality of ['low','high']) {
    const mat=groundMaterial(court,quality);
    const shader={uniforms:{},fragmentShader:T.ShaderLib[quality==='low'?'lambert':'standard'].fragmentShader};
    mat.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/texture2D\(aggregateMap,/);
    assert.match(shader.fragmentShader,/normalize\(tbn \* mapN\)/);
    if(quality==='high') assert.match(shader.fragmentShader,/roughness \* relief\.a/);
    const detail=shader.uniforms.aggregateMap.value;
    assert.equal(detail.wrapS,T.RepeatWrapping);
    let released=false;
    detail.addEventListener('dispose',()=>released=true);
    mat.dispose();
    assert.ok(released);
  }
});
