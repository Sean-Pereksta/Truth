import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {undeadKinds} from './zombies.js';
import {HordeView} from './fallen.js';
import {fallenMaterial,FLESH,METAL,SCALE,CLOTH,LIGHT} from './fallen-material.js';

test('undead share a packed atlas and switch to a cheaper distant material',()=>{
  const near=fallenMaterial(false),far=fallenMaterial(true);
  assert(near.isMeshStandardMaterial&&far.isMeshLambertMaterial);
  assert.equal(near.map,far.map);
  assert.equal(near.roughnessMap,near.metalnessMap);
  const {width,height}=near.map.image;
  const range=(texture,tile,channel)=>{
    const {data}=texture.image;
    const startX=(tile%4)*width/4,startY=Math.floor(tile/4)*height/2;
    let lo=255,hi=0;
    for(let y=startY;y<startY+height/2;y++)for(let x=startX;x<startX+width/4;x++){
      const v=data[4*(x+y*width)+channel];
      lo=Math.min(v,lo);hi=Math.max(v,hi);
    }
    return [lo,hi];
  };
  for(const tile of [FLESH,METAL,SCALE,CLOTH]){
    const [lo,hi]=range(near.map,tile,1);
    assert(hi-lo>64);
    const [min,max]=range(near.normalMap,tile,0);
    assert(min<128&&max>128);
  }
  assert(range(near.roughnessMap,METAL,1)[0]<range(near.roughnessMap,CLOTH,1)[0]);
  assert(range(near.metalnessMap,METAL,2)[1]>128);
  assert.equal(range(near.metalnessMap,FLESH,2)[1],0);
  assert.deepEqual(range(near.map,LIGHT,0),[255,255]);
});

test('each triangle samples a single surface and each distant creature uses one batch',()=>{
  const h=new HordeView(new T.Group());
  for(const kind of undeadKinds){
    const near=h.batch(kind,false),far=h.batch(kind,true);
    assert.equal(far.length,1);
    assert(near.length<=5);
    const triangles=parts=>parts.reduce((n,p)=>n+p.geo.index.count/3,0);
    assert(triangles(far)<triangles(near)/4,kind);
    assert(triangles(near)<11000,kind);
    for(const {geo} of [...near,...far]){
      const uv=geo.attributes.uv,ix=geo.index.array;
      const tile=i=>Math.floor(uv.getX(i)*4)+Math.floor(uv.getY(i)*2)*4;
      assert(uv.array.every(v=>v>0&&v<1));
      assert(geo.attributes.normal.array.every(Number.isFinite));
      for(let i=0;i<ix.length;i+=3){
        assert.equal(tile(ix[i]),tile(ix[i+1]),kind);
        assert.equal(tile(ix[i]),tile(ix[i+2]),kind);
      }
    }
  }
});

test('the Hydra has independently animated necks at any viewing distance',()=>{
  const h=new HordeView(new T.Group());
  const hydra={kind:'hydra',boss:true,id:3,x:0,y:0,z:0,yaw:0,scale:2,speed:1};
  const before=[];
  for(const time of [1,2]){
    h.update([hydra],[{x:100,z:100}],time,10,[]);
    const necks=h.batch('hydra',false).filter(p=>p.part==='neck');
    assert.equal(necks.length,3);
    for(const [i,p] of necks.entries()){
      assert.equal(p.mesh.count,1);
      const matrix=new T.Matrix4();
      p.mesh.getMatrixAt(0,matrix);
      if(time===1)before.push(matrix);
      else assert(!matrix.equals(before[i]));
    }
  }
  assert(!h.batches.has('hydra-far'));
});

test('wall climbs alternate arms and crawlers haul their trailing legs over the lip',()=>{
  const h=new HordeView(new T.Group());
  for(const kind of ['forgotten','climber','crawler']){
    const z={id:101,kind,hp:34,x:0,y:2,z:.38,yaw:0,scale:1,speed:0,climb:true,climbProgress:.1};
    const sample=(progress,time=1)=>{
      z.displayClimbProgress=progress;
      h.update([z],[{x:0,z:1}],time,14,[]);
      const points={};
      for(const {mesh,part,side} of h.batch(kind,false)){
        const m=new T.Matrix4();
        mesh.getMatrixAt(0,m);
        assert.ok(m.elements.every(Number.isFinite));
        const end=part==='arm'?new T.Vector3(.04*side,kind==='crawler'?-.412:-.695,-.154)
          :part==='trail'?new T.Vector3(.007*side,-.221,.636):new T.Vector3();
        points[part+(side??0)]=end.applyMatrix4(m);
      }
      return points;
    };
    const a=sample(.1),b=sample(kind==='crawler'?.3:.2);
    assert(a.arm1.y>a['arm-1'].y+.15 && b.arm1.y<b['arm-1'].y-.15,kind);
    assert(a.arm1.distanceTo(sample(.1,4).arm1)<1e-6,'climb follows progress, not wall time');
    if(kind==='crawler'){
      assert(a.trail1.y<z.y-.45);
      assert(sample(.99).trail1.y>z.y,'feet clear the lip');
    }
  }
});
