import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {ARENAS,getMap} from './maps.js';
import {buildWorld,tileScenery} from './world.js';

test('each scenery triangle belongs to exactly one bounded draw range with shared buffers',()=>{
  const root=new T.Group();
  const geometry=new T.PlaneGeometry(64,64,64,64);
  geometry.rotateX(-Math.PI/2);
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial());
  mesh.castShadow=mesh.receiveShadow=true;
  root.add(mesh);
  const faces=()=>{
    const array=geometry.index.array, result=[];
    for(let i=0;i<array.length;i+=3) result.push(array.slice(i,i+3).join(','));
    return result.sort();
  };
  const before=faces();
  tileScenery(mesh,64);
  assert.ok(root.children.length>1);
  assert.deepEqual(faces(),before);
  let offset=0;
  const pos=new T.Vector3();
  for(const child of root.children){
    const g=child.geometry;
    assert.ok(child.castShadow && child.receiveShadow);
    assert.equal(child.material,mesh.material);
    assert.equal(g.attributes.position,geometry.attributes.position);
    assert.equal(g.index,geometry.index);
    assert.equal(g.drawRange.start,offset);
    const end=offset+g.drawRange.count;
    for(;offset<end;offset++){
      pos.fromBufferAttribute(g.attributes.position,g.index.getX(offset));
      assert.ok(g.boundingSphere.containsPoint(pos));
      assert.ok(g.boundingBox.containsPoint(pos));
    }
    g.dispose();
  }
  assert.equal(offset,geometry.index.count);
  mesh.material.dispose();
});

test('split views independently cull static tiles and restore all offscreen casters',()=>{
  const scene=new T.Scene();
  const world=buildWorld(scene,getMap('harbor'),'medium');
  const root=scene.children[0],initial=root.children.map(o=>o.visible);
  const camera=new T.PerspectiveCamera(60,.75,.022,130);
  camera.position.set(0,1.7,0);
  world.frameTiles(camera);
  const hidden=root.children.filter((o,i)=>initial[i]&&!o.visible);
  assert.ok(hidden.some(o=>o.castShadow));
  for(const o of hidden)assert.ok(o.geometry.boundingBox);
  camera.rotation.y=Math.PI;
  world.frameTiles(camera);
  assert.ok(hidden.some(o=>o.visible));
  world.frameTiles();
  assert.deepEqual(root.children.map(o=>o.visible),initial);
  world.dispose();
});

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
