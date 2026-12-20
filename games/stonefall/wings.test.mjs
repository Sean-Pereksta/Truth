import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {getMap} from './maps.js';
import {buildWorld} from './world.js';
import {wingAt,wings,location} from './wings.js';
import {CELL,HEIGHTS} from './forsaken.js';

test('every landmark faces a walkable cell, backed by masonry and clear of racks',()=>{
  const map=getMap('forsaken'),zones=new Map();
  for(const n of map.keep.floors.flat()){
    const name=location(n),key=wingAt(n.floor,n.col,n.row);
    assert.ok(name.startsWith((n.floor+1)+'F · ')&&!name.includes('undefined'));
    if(zones.has(key))assert.equal(zones.get(key),name);
    zones.set(key,name);
  }
  assert.equal(new Set(zones.values()).size,21);
  const directions={N:[0,-1],S:[0,1],E:[1,0],W:[-1,0]};
  for(const [key,[name,,,,walls]] of Object.entries(wings)){
    assert.ok(zones.get(key).endsWith(name));
    const floor=Number(zones.get(key)[0])-1;
    assert.ok(walls.length>=2);
    for(const address of walls){
      const [c,r,d]=address.split(','),[dx,dz]=directions[d];
      const n=map.keep.floors[floor].find(p=>p.col===+c&&p.row===+r);
      assert.ok(n&&wingAt(floor,n.col,n.row)===key,address);
      const x=n.x+dx*CELL,z=n.z+dz*CELL;
      assert.ok(map.blocks.some(b=>b.floor===floor&&b.kind==='ashlar'&&
        Math.abs(b.x-x)<b.w/2&&Math.abs(b.z-z)<b.d/2),address);
      assert.ok(!map.stations.some(s=>s.floor===floor&&s.type==='rack'&&
        Math.hypot(s.x-n.x,s.z-n.z)<1.6));
    }
  }
});

test('each indoor camera gets bounded geometry batches and its own storey',()=>{
  for(const quality of ['low','high']){
    const map=getMap('forsaken'),scene=new T.Scene(),camera=new T.PerspectiveCamera();
    const world=buildWorld(scene,map,quality);
    const decks=[1,2,3].map(i=>scene.getObjectByName('Citadel wing '+i));
    for(const [i,deck] of decks.entries()){
      assert.equal(deck.children.length,4);
      for(const mesh of deck.children){
        mesh.geometry.computeBoundingBox();
        const b=mesh.geometry.boundingBox;
        assert.ok(b.min.y>=HEIGHTS[i]-.01&&b.max.y<=HEIGHTS[i]+6.51);
        for(const a of Object.values(mesh.geometry.attributes))assert.ok(a.array.every(Number.isFinite));
      }
    }
    for(const f of [0,2,1,3,0]){
      camera.position.set(0,HEIGHTS[f]+1.6,0);world.frameStations(camera);
      assert.ok(decks[f]?.visible||f===3);
      assert.ok(decks.filter(d=>d.visible).length<=2);
      assert.equal(scene.getObjectByName('Sunspire Ballroom').visible,f===3);
    }
    world.dispose();assert.equal(scene.children.length,0);
  }
});
