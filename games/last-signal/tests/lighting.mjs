import test from "node:test";
import assert from "node:assert/strict";
import { sunMatrix, reliefPixels } from "../source/Mobile/surfaces.js";
import { ArenaRenderer } from "../source/Mobile/render.js";

test("the relief map tiles deterministically and mip averages give a level normal", () => {
  const data = reliefPixels();
  assert.equal(data.length, 256*256*4);
  assert.deepEqual(reliefPixels(),data);
  const avg = [0,0,0,0];
  for (let i=0;i<data.length;i++) avg[i%4]+=data[i]/65536;
  for (const c of avg) assert.ok(Math.abs(c-127.5)<8);
});

test("light projection stays aligned through vertical sun, horizon and sub-texel motion", () => {
  for (const sun of [[0,1,0],[1,0,0],[0.6,0.8,0]]) {
    const m = sunMatrix(0,0,0,sun,32,1024);
    const shifted = sunMatrix(.002,.002,-.002,sun,32,1024);
    assert.ok(m.every(Number.isFinite));
    assert.ok(m[12] === shifted[12] && m[13] === shifted[13]);
    const project = axis => sun.reduce((sum,s,i)=>sum+s*m[4*i+axis],0);
    assert.ok(Math.abs(project(0)) < 1e-6 && Math.abs(project(1)) < 1e-6);
    assert.ok(project(2)<0);
  }
});

test("native and browser rock records keep the same silhouette, scale and landing at both distances", () => {
  const scene = Object.assign(Object.create(ArenaRenderer.prototype),{
    outcrops:new Map(),world:{arena:0},makeMesh(data,material){
      assert.ok(data.every(Number.isFinite));
      const ys=data.filter((_,i)=>i%11===1);
      assert.equal(Math.max(...ys),1);
      assert.ok(Math.min(...ys)<0);
      return {count:data.length/11,material};
    }
  });
  for (const id of ["rock","boulder","snow_boulder","mesa_rock"]) {
    for (let x=0;x<21;x++) {
      const row=[id,x,3,-5,1,0,3,2,2.5,"decor",false,-1,0,false,id];
      const batch=new Map();
      scene.prop(batch,row,0,false);
      scene.prop(batch,row.slice(0,14),0,true);
      assert.equal(batch.size,1);
      const [[mesh,data]]=batch;
      assert.equal(mesh.material,13);
      assert.deepEqual(data.slice(0,20),data.slice(20));
      assert.deepEqual([data[0],data[5],data[10]],[3,2,2.5]);
    }
  }
  assert.equal(scene.outcrops.size,5);
});

