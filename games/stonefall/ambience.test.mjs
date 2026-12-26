import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {getMap} from './maps.js';
import {buildWorld} from './world.js';
import {districtLife} from './ambience.js';

test('the foundry has four recessed channels under walkable grilles, with unbroken paving UVs',()=>{
  const scene=new T.Scene();
  const world=buildWorld(scene,getMap('forge'),'low');
  try{
    const hammer=scene.getObjectByName('Drop hammers');
    const lava=scene.children[0].children.find(o=>o.material?.name==='Foundry channels');
    const shader={uniforms:{},fragmentShader:'#include <map_fragment>'};
    lava.material.onBeforeCompile(shader);
    world.update(.45);
    const h=hammer.position.y;
    world.update(1.7);
    assert.ok(hammer.position.y>h);
    assert.equal(shader.uniforms.flowClock.value,1.7);
    scene.updateMatrixWorld();
    const ray=new T.Raycaster();
    ray.ray.direction.set(0,-1,0);
    for(const s of [-1,1])for(const x of [0,6,8.4,11,17,23,26]){
      ray.ray.origin.set(s*x,2,1.73);
      const [hit]=ray.intersectObjects([world.floor,lava],false);
      if(x===8.4||x===23){
        assert.equal(hit.object,lava);
        assert.ok(hit.point.y<-.8);
      }else{
        assert.equal(hit.object,world.floor);
        assert.ok(Math.abs(hit.uv.x-(.5+s*x/64))<1e-6);
      }
    }
    const sparks=scene.getObjectByName('Kiln sparks');
    const motes=scene.children[0].children.find(o=>o.isPoints);
    const particles=motes.geometry.drawRange.count;
    world.update(2,null,2);
    assert.ok(!sparks.visible&&motes.geometry.drawRange.count<particles);
    world.update(3,null,0,false);
    assert.ok(!sparks.visible&&!motes.visible&&lava.visible);
    assert.equal(shader.uniforms.flowClock.value,2);
    world.update(4,null,0,true);
    assert.ok(sparks.visible&&motes.visible);
    assert.equal(motes.geometry.drawRange.count,particles);
  }finally{
    world.dispose();
  }
  assert.equal(scene.children.length,0);
});

test('district animation shares one immutable instance buffer and obeys the live effects budget',()=>{
  for(const id of ['gardens','greenwood','frost','oracle','bazaar','harbor','citadel','forge']){
    const root=new T.Group();
    const update=districtLife(root,id,()=>.47,false);
    assert.equal(root.children.length,1);
    const [mesh]=root.children;
    const count=mesh.count,version=mesh.instanceMatrix.version;
    const shader={uniforms:{},vertexShader:'#include <begin_vertex>'};
    mesh.material.onBeforeCompile(shader);
    update(3,1,true);
    assert.ok(mesh.visible&&mesh.count<count);
    update(4,2,true);
    assert.equal(mesh.visible,false);
    update(5,0,false);
    assert.equal(mesh.visible,false);
    update(6,0,true);
    assert.equal(shader.uniforms.lifeTime.value,6);
    assert.equal(mesh.count,count);
    assert.equal(mesh.instanceMatrix.version,version);
    mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();
  }
});

test('Forsaken lightning respects the effects toggle even in the middle of a storm',()=>{
  const scene=new T.Scene();
  const world=buildWorld(scene,getMap('forsaken'),'low');
  try{
    const bolt=scene.getObjectByName('Citadel lightning');
    world.update(16);
    assert.ok(bolt.visible);
    world.update(16.2,null,0,false);
    assert.ok(!bolt.visible);
    world.update(17);
    assert.ok(!bolt.visible);
  }finally{
    world.dispose();
  }
});

test('each ship has the same mooring in hull, sail, flag, trim and rigging batches',()=>{
  const scene=new T.Scene();
  const world=buildWorld(scene,getMap('harbor'),'low');
  try{
    const batches=new Set();
    world.update(1.32);
    for(const o of scene.children[0].children){
      const anchors=o.geometry?.attributes.mooring;
      if(!anchors||batches.has(anchors))continue;
      batches.add(anchors);
      const ships=new Set();
      for(let i=0;i<anchors.count;i++){
        const x=anchors.getX(i),z=anchors.getY(i);
        if(x||z)ships.add(x+','+z);
      }
      assert.deepEqual(ships,new Set(['-2,-40','41,-16','45,14','23,-62','-28,-55']));
      const shader={uniforms:{},vertexShader:'#include <begin_vertex>\n#include <project_vertex>',
        fragmentShader:'#include <map_fragment>'};
      o.material.onBeforeCompile(shader);
      assert.equal(shader.uniforms.swellClock.value,1.32);
      assert.match(shader.vertexShader,/attribute vec2 mooring/);
    }
    assert.equal(batches.size,5);
  }finally{
    world.dispose();
  }
});
