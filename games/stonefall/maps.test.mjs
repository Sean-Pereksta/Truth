import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {ARENAS,getMap,FIRST_RUNG,RUNG_SPACING} from './maps.js';
import {buildWorld} from './world.js';
import {Match} from './match.js';
import {canStand,floorAt,resetMotion} from './movement.js';

test('eleven distinct arenas have flank routes and solids within their own boundaries',()=>{
  const ids=Object.keys(ARENAS);
  assert.equal(ids.length,11);
  const plans=ids.map(id=>{
    const map=getMap(id);
    assert.equal(map.size,id==='greenwood'?82:64);
    assert.ok(map.checkpoints.length>=8 && map.checkpoints.some(p=>Math.abs(p.x)>=24));
    assert.ok(map.blocks.every(b=>Math.abs(b.x)+b.w/2<=map.size/2 && Math.abs(b.z)+b.d/2<=map.size/2));
    return JSON.stringify(map.blocks.map(({x,z,w,d,h,base})=>[x,z,w,d,h,base]));
  });
  assert.equal(new Set(plans).size,ids.length);
});

for(const id of Object.keys(ARENAS)) {
  test(id+' supports every ladder from both rails to a clear landing, including closed gates',()=>{
    const map=getMap(id,{mode:'zombies'});
    const m=new Match({map,mode:'zombies',count:2,seed:91});
    for(const b of m.blocks) if(b.station!=null) b.disabled=false;
    assert.deepEqual(map.ladders,m.blocks.flatMap(b=>b.ladders??[]));
    for(const b of m.blocks.filter(b=>b.ladder)) {
      assert.ok(b.ladders.length);
      for(const {x,z,nx,nz,h,base} of b.ladders) {
        const label=b.kind+' at '+x+','+z;
        assert.equal(h,b.h);
        assert.equal(Math.hypot(nx,nz),1);
        assert.equal(nx?x:z,nx?b.x+nx*b.w/2:b.z+nz*b.d/2);
        for(const lateral of [-.45,0,.45]) {
          const a=x+nz*lateral,c=z+nx*lateral;
          for(const gap of [.38,.56,.85,1.5]) {
            const u=a+nx*gap,v=c+nz*gap;
            assert.equal(floorAt(m,u,v,base),base,label);
            assert.ok(canStand(m,u,base,v,1.9+h-base),label);
          }
          const u=a-nx*.32,v=c-nz*.32;
          assert.equal(floorAt(m,u,v,h),h,label);
          assert.ok(canStand(m,u,h,v),label);
        }
      }
    }
  });
  test(id+' has supported objectives, usable spawn points and non-overlapping solids',()=>{
    const map=getMap(id,{mode:'zombies'});
    const {blocks,spawns,bases,points,stations,checkpoints}=map;
    assert.equal(points.length,3);
    assert.equal(bases.length,2);
    assert.ok(new Set(checkpoints.map(p=>p.y)).size>=2);
    assert.ok(blocks.some(b=>b.ladder));
    for(const [i,a] of blocks.entries()) {
      assert.ok(a.w>0 && a.d>0 && a.h>a.base);
      for(const b of blocks.slice(0,i)) {
        assert.ok(Math.abs(a.x-b.x)>=(a.w+b.w)/2-1e-5 ||
          Math.abs(a.z-b.z)>=(a.d+b.d)/2-1e-5 ||
          Math.max(a.base,b.base)>=Math.min(a.h,b.h)-1e-5,
          a.kind+' '+a.x+','+a.z+' overlaps '+b.kind+' '+b.x+','+b.z);
      }
    }
    for(const p of [...spawns,...bases,...points,...stations,...checkpoints]) {
      const under=blocks.filter(b=>Math.abs(p.x-b.x)<b.w/2+.38 && Math.abs(p.z-b.z)<b.d/2+.38);
      assert.ok(!under.some(b=>p.y<b.h-1e-5 && p.y+1.9>b.base+1e-5),'clearance '+JSON.stringify(p));
      if(p.y) assert.ok(under.some(b=>Math.abs(p.y-b.h)<1e-5),'support '+JSON.stringify(p));
    }
    assert.equal(stations.filter(s=>s.type==='chest').length,2);
    for(const type of ['gate','district','barricade']){
      const s=stations.findIndex(q=>q.type===type);
      assert.ok(s>=0 && blocks.some(b=>b.station===s && b.disabled===(type==='barricade')));
    }
  });
  test(id+' has clear spawn lanes and a slide passage on both approaches',()=>{
    const m=new Match({map:getMap(id),mode:'team',count:2,seed:4});
    for(const at of m.map.spawns) {
      const yaw=m.entrance(at);
      const ahead={x:at.x-10*Math.sin(yaw),z:at.z-10*Math.cos(yaw)};
      assert.ok(m.routes.clear(at,ahead) && canStand(m,ahead.x,0,ahead.z));
    }
    const passages=m.blocks.filter(b=>b.slide);
    assert.equal(passages.length,2);
    for(const {x,z} of passages) {
      const dir=Math.sign(z), p=m.players[0];
      assert.ok(!canStand(m,x,0,z));
      Object.assign(p,{x,y:0,z:z+dir*4.5,yaw:dir>0?0:Math.PI,vx:0,vy:0,vz:0,speed:0});
      resetMotion(p);
      for(let i=0;i<14;i++)m.walk(p,{forward:1,sprint:true},1/60);
      for(let i=0;i<35;i++)m.walk(p,{forward:1,crouch:i===0},1/60);
      assert.ok((z-p.z)*dir>1.3 && p.slide>0,'slide clears the far side');
    }
  });
  test(id+' has a connected arena route to each team, race and station position',()=>{
    const map=getMap(id);
    const {routes}=new Match({map,mode:'race',count:2,seed:91});
    const queue=[routes.nearest(map.spawns[0])], reached=new Set(queue);
    for(const at of queue) for(const {to} of routes.links(at,'walk')) {
      if(reached.has(to)) continue;
      reached.add(to);
      queue.push(to);
    }
    for(const p of [...map.spawns,...map.bases,...map.points,...map.stations,...map.checkpoints]) {
      const node=routes.nearest(p);
      assert.ok(reached.has(node) && Math.abs(node.y-p.y)<.01,'unreachable '+JSON.stringify(p));
    }
  });
}

// Exercise the real Three scene graph in Node, substituting only the 2D
// texture drawing surface. GPU behaviour is outside this test.
function canvas() {
  const bytes=(w,h)=>({data:new Uint8ClampedArray(w*h*4)});
  const el={};
  const ctx=new Proxy({canvas:el,createImageData:bytes,getImageData:(x,y,w,h)=>bytes(w,h),
    createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},
    {get:(target,name)=>target[name]??(()=>{})});
  el.getContext=()=>ctx;
  return el;
}

test('all themed worlds animate and release scene objects on map changes',()=>{
  const previous=globalThis.document;
  globalThis.document={createElement:canvas};
  try {
    const scene=new T.Scene();
    for(const [i,id] of Object.keys(ARENAS).entries()) {
      const map=getMap(id,{mode:'zombies'});
      const world=buildWorld(scene,map,i%2?'low':'high',{mode:'zombies',weather:['rain','sand','fog'][i%3]});
      const before=[],after=[];
      world.update(2,{zstate:{open:[7],chest:3,wave:1}});
      // Look inward from the climber at the first and last grips. The
      // wooden tread should be ahead of any trim, cloth or background.
      scene.updateMatrixWorld();
      const ray=new T.Raycaster();
      const solids=scene.children[0].children.filter(o=>o.isMesh && o.visible && o.material.name);
      for(const {x,z,nx,nz,base,h} of map.ladders) {
        const first=base+FIRST_RUNG;
        const last=first+Math.floor((h-first-.075)/RUNG_SPACING)*RUNG_SPACING;
        for(const y of [first,last]) {
          ray.ray.origin.set(x+nx*.56+nz*.18,y,z+nz*.56+nx*.18);
          ray.ray.direction.set(-nx,0,-nz);
          const [hit]=ray.intersectObjects(solids,false);
          assert.ok(hit?.object.material.name==='wood' && Math.abs(hit.distance-.349)<.001,
            id+' missing or obscured rung at '+[x,y,z]);
        }
      }
      scene.traverse(o=>{
        if(o.isSprite && o.visible) before.push(o.position.x);
        if(o.geometry) {
          o.geometry.computeBoundingSphere();
          assert.ok(Number.isFinite(o.geometry.boundingSphere.radius));
        }
      });
      world.update(4,{zstate:{open:[0,1],chest:8,wave:20}});
      scene.traverse(o=>{if(o.isSprite && o.visible) after.push(o.position.x);});
      assert.ok(before.includes(6) && !before.includes(-6));
      assert.ok(after.includes(-6) && !after.includes(6));
      world.dispose();
      assert.equal(scene.children.length,0);
      assert.equal(scene.fog,null);
    }
  } finally {
    if(!previous) delete globalThis.document;
    else globalThis.document=previous;
  }
});
