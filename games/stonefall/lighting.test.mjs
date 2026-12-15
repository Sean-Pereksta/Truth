import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {bakeLight,bounceLight} from './bounce.js';
import {lightHands,reflectionSky} from './daylight.js';
import {materialFactory} from './surfaces.js';

test('each arena owns its materials but shares tiled maps within the arena',()=>{
  const wet=materialFactory('high',true),dry=materialFactory('high'),low=materialFactory('low');
  for(const kind of ['stone','masonry','wood','cloth','bronze','foliage']){
    const a=dry(kind),b=dry(kind);
    assert.notEqual(a,b);
    assert.equal(a.map,b.map);
    assert.equal(a.normalMap,b.normalMap);
    assert.equal(a.map.colorSpace,T.SRGBColorSpace);
    assert.equal(a.normalMap.colorSpace,T.NoColorSpace);
    assert.equal(a.map.wrapS,T.RepeatWrapping);
    assert.equal(a.map.wrapT,T.RepeatWrapping);
    const normals=a.normalMap.image.data;
    let min=255,max=0;
    for(let i=0;i<normals.length;i+=404){
      const len=Math.hypot(normals[i]-128,normals[i+1]-128,normals[i+2]-128);
      assert.ok(len>125&&len<129);
      min=Math.min(min,normals[i]);max=Math.max(max,normals[i]);
    }
    assert.ok(max-min>5);
    assert.ok(!low(kind).normalMap);
    assert.notEqual(a.map,wet(kind).map);
  }
  assert.ok(wet('stone').roughness<dry('stone').roughness);
});

test('solid roofs reduce skylight, moving gates do not leave shadows and fire stays local',()=>{
  const roof={x:0,z:0,w:4,d:4,base:2,h:3};
  const get=({image:{data,width:w}},x,y,z,c=0)=>data[2*(x+w/2+w*(z+w/2)+w*w*y)+c];
  const t=bakeLight([roof],[{x:0,y:1,z:0,k:1}]);
  assert.ok(get(t,0,2,0)<get(t,15,2,0));
  assert.ok(get(t,0,2,0,1)>150);
  assert.equal(get(t,15,2,0,1),0);
  assert.equal(get(bakeLight([{...roof,station:0}],[]),0,2,0),255);
  assert.equal(get(bakeLight([{...roof,disabled:true}],[]),0,2,0),255);
  const wing=bakeLight([{...roof,x:-31,z:31}],[{x:-31,y:1,z:31}],64);
  assert.ok(get(wing,-62,2,62)<255 && get(wing,-62,2,62,1)>150);
});

test('the volume hook preserves surface shaders and frees the shared atlas',()=>{
  const scene=new T.Scene(),a=new T.MeshStandardMaterial();
  const b=new T.MeshStandardMaterial();
  a.onBeforeCompile=shader=>{shader.uniforms.extra={value:5}};
  scene.add(new T.Mesh(new T.BoxGeometry(),a),new T.Mesh(new T.BoxGeometry(),b));
  const end=bounceLight(scene,[],[],true,true,{value:0});
  const init=mat=>{
    const s={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <opaque_fragment>'};
    mat.onBeforeCompile(s);
    assert.ok(s.fragmentShader.includes('outgoingLight'));
    return s.uniforms;
  };
  const sa=init(a),sb=init(b);
  assert.equal(sa.extra.value,5);
  assert.equal(sa.bounceField.value,sb.bounceField.value);
  let released=0;
  sa.bounceField.value.addEventListener('dispose',()=>released++);
  end();
  assert.equal(released,1);
});

test('first-person shading follows each camera and eases independently when a gate opens',()=>{
  const key=new T.DirectionalLight(0xffccbb,3);
  key.position.set(0,6,-10);
  const sky=new T.HemisphereLight();
  const env=reflectionSky({key});
  assert.equal(env.mapping,T.EquirectangularReflectionMapping);
  assert.ok(env.image.data.every(v=>Number.isFinite(T.DataUtils.fromHalfFloat(v))));
  const world={key,sky},hand=new T.DirectionalLight(),ambient=new T.HemisphereLight();
  const camera=new T.PerspectiveCamera();
  const block={x0:-2,x1:2,z0:-3,z1:-2,h:4};
  const p1={},p2={};
  lightHands(hand,ambient,world,camera,p1,.02,[block]);
  assert.ok(hand.intensity<.5);
  camera.position.x=6;
  camera.rotation.y=Math.PI;
  camera.updateMatrixWorld();
  lightHands(hand,ambient,world,camera,p2,.02,[block]);
  assert.equal(hand.intensity,3);
  assert.ok(hand.position.z>0);
  block.disabled=true;
  camera.position.x=0;
  lightHands(hand,ambient,world,camera,p1,.02,[block]);
  assert.ok(hand.intensity>.5&&hand.intensity<3);
  assert.equal(p2.sun,1);
});
