import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {ARENAS,getMap} from './maps.js';
import {buildWorld} from './world.js';

test('all ten districts cover their playable ground and release the scene',()=>{
  const scene=new T.Scene();
  for(const id of Object.keys(ARENAS)){
    const map=getMap(id),world=buildWorld(scene,map,'low');
    world.update(.25);
    const root=scene.children[0];
    const floor=root.children.find(o=>o.material?.name==='Dressed stone and compass mosaic');
    assert.equal(floor.geometry.parameters.width,map.size,id);
    assert.equal(floor.geometry.parameters.height,map.size,id);
    assert.ok(world.key.shadow.camera.right>=map.size/Math.SQRT2,id);
    const weather=root.children.find(o=>o.isPoints);
    const bounds=new T.Box3().setFromBufferAttribute(weather.geometry.attributes.position);
    assert.ok(bounds.min.x < -map.size/2 && bounds.max.z > map.size/2,id);
    for(const mesh of root.children){
      if(!mesh.geometry) continue;
      mesh.geometry.computeBoundingBox();
      assert.ok(Number.isFinite(mesh.geometry.boundingBox.max.lengthSq()),id);
    }
    world.dispose();
    assert.equal(scene.children.length,0);
    assert.equal(scene.fog,null);
    assert.equal(scene.background,null);
  }
});
