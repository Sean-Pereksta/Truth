import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {CELL,EDGE,HEIGHTS} from './forsaken.js';
import {bakeKeepLight,keepLighting} from './keep-light.js';
import {materialFactory} from './surfaces.js';
import {getMap} from './maps.js';
import {buildWorld} from './world.js';

const wall={kind:'ashlar',floor:0,x:0,z:0,w:CELL};
const torch={x:-1.76,y:HEIGHTS[0]+2,z:0,color:0xff4422};

test('warm light reaches the open lane but stops at solid masonry and the floor above',()=>{
  for(const low of [true,false]){
    for(const solid of [true,false]){
      const {field,h}=bakeKeepLight({blocks:solid?[wall]:[]},[torch],low);
      const {data,width:n}=field.image;
      const at=(x,f=0)=>{
        const i=Math.floor((x+EDGE)/(2*EDGE)*n),j=n/2,k=h/4;
        const offset=4*(i+n*j+n*n*(k+h*f));
        return data.slice(offset,offset+3);
      };
      const [red,green,blue]=at(-2);
      assert.ok(red>green&&green>blue);
      assert.equal(at(2)[0]>0,!solid);
      assert.equal(at(-2,1)[0],0);
      field.dispose();
    }
  }
});

test('direct torch lighting is selected independently for each camera',()=>{
  const lamp=new T.PointLight();
  const rig=keepLighting(new T.Group(),{blocks:[wall]},[torch],[lamp],true);
  const eye=x=>rig.frame({x,y:torch.y,z:0},1);
  eye(-3);
  const power=lamp.intensity;
  assert.ok(power>0);
  eye(2);
  assert.equal(lamp.intensity,0);
  eye(-3);
  assert.equal(lamp.intensity,power);
  rig.dispose();
});

test('Citadel surfaces carry relief and varied roughness in the same tile',()=>{
  const surface=materialFactory('high',false,true);
  for(const kind of ['stone','wood','cloth','bronze']){
    const m=surface(kind),pixels=m.map.image.data;
    assert.equal(m.map.image.width,m.normalMap.image.width);
    assert.ok(pixels.some((channel,i)=>i%4===3&&channel!==pixels[3]),kind);
    m.map.dispose();m.normalMap.dispose();m.dispose();
  }
});

test('paving joints follow the modeled flags and all storeys share a disposable light field',()=>{
  const scene=new T.Scene(),original=new T.Texture();
  scene.environment=original;
  const world=buildWorld(scene,getMap('forsaken'),'high');
  assert.notEqual(scene.environment,original);
  const fields=new Set();
  for(const i of [1,2,3]){
    const deck=scene.getObjectByName('Citadel wing '+i);
    const flags=deck.children.find(m=>m.material.name==='stone');
    const {position,jointMM}=flags.geometry.attributes;
    assert.equal(jointMM.count,position.count);
    assert.equal(jointMM.itemSize,4);
    assert.ok(jointMM.array.includes(0));
    const shader={uniforms:{},vertexShader:'#include <begin_vertex>\n#include <project_vertex>',
      fragmentShader:'#include <roughnessmap_fragment>\n#include <opaque_fragment>'};
    flags.material.onBeforeCompile(shader);
    assert.match(shader.vertexShader,/vEdges=jointMM/);
    fields.add(shader.uniforms.keepField.value);
  }
  assert.equal(fields.size,1);
  let disposed=0;
  for(const field of fields)field.addEventListener('dispose',()=>disposed++);
  world.dispose();
  assert.equal(disposed,1);
  assert.equal(scene.environment,original);
  original.dispose();
});
