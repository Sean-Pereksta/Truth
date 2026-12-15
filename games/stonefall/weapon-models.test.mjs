import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {armors} from './career.js';
import {icon,weaponIcon} from './icons.js';
import {change,slotWeapon,WEAPONS} from './loadouts.js';
import {createHands,createWarrior,retireModel} from './figures.js';

function item(model,weapon,rune=1,charm=1,pose={}) {
  const slot=weapon%3;
  let kit=change(0,slot,'variant',Math.floor(weapon/3));
  kit=change(change(kit,slot,'rune',rune),slot,'charm',charm);
  assert.equal(slotWeapon(kit,slot),weapon);
  model.update({weapon,kit,...pose},.5);
  model.root.updateMatrixWorld();
  let prop;
  model.root.traverse(o=>{if(o.userData.inventory)prop=o.children[0];});
  return prop;
}

test('old hand ornaments and new lobby ornaments never share a cache key',()=>{
  const hands=createHands(),lobby=createWarrior(0,0,true);
  for(let i=0;i+6<WEAPONS.length;i++) {
    const old=item(hands,i).children[0].geometry;
    const next=item(lobby,i+6).children[0].geometry;
    assert.notEqual(next,old);
    const firstPerson=item(hands,i+6);
    assert.equal(firstPerson.geometry,item(lobby,i+6).geometry);
    assert.notEqual(firstPerson.children[0].geometry,next);
    assert.equal(item(hands,i).children[0].geometry,old);
  }
  retireModel(hands);
  retireModel(lobby);
});

test('remote variants batch attachments, share matching kits and have independent poses',()=>{
  const a=createWarrior(0,0),b=createWarrior(1,1),seen=new Set();
  for(let i=6;i<WEAPONS.length;i++)for(const [rune,charm] of [[0,0],[0,1],[1,0],[2,3],[3,2]]) {
    const remote=item(a,i,rune,charm),other=item(b,i,rune,charm,{time:1,attack:.6});
    assert.equal(remote.children.length,0);
    assert.equal(remote.geometry,other.geometry);
    assert.notEqual(remote.matrixWorld,other.matrixWorld);
    assert.equal(other.visible,i%3!==0);
    assert.ok(!seen.has(remote.geometry));
    seen.add(remote.geometry);
    for(const attr of Object.values(remote.geometry.attributes))assert.ok(attr.array.every(Number.isFinite));
    assert.ok(other.matrixWorld.elements.every(Number.isFinite));
  }
  retireModel(a);retireModel(b);
});

test('idle and aimed relic silhouettes fit the width of each viewport',()=>{
  const hands=createHands();
  const point=new T.Vector3();
  for(const aspect of [.49,8/9,1.12,16/9,32/9])for(const aim of [0,1]) {
    const fov=65-15*aim+Math.min(14,Math.max(0,(1.13-aspect)*24));
    const cam=new T.PerspectiveCamera(fov,aspect,.022,5);
    for(let i=6;i<WEAPONS.length;i++) {
      const model=item(hands,i,2,3,{aspect,aim,time:1});
      const pos=model.geometry.attributes.position, label=`weapon ${i} at aspect ${aspect}, aim ${aim}`;
      for(let j=0;j<pos.count;j++){
        point.fromBufferAttribute(pos,j).applyMatrix4(model.matrixWorld).project(cam);
        assert.ok(point.x>0&&point.x<1&&point.y<1&&point.z<1, label);
      }
    }
  }
  retireModel(hands);
});

test('levitation, halo and mastery effects reset on a switch back to classic gear',()=>{
  const hands=createHands();
  const orb=item(hands,9,0,0,{mastery:25}),height=orb.position.y;
  assert.notEqual(item(hands,9,0,0,{time:1}).position.y,height);
  const stone=item(hands,0,0,0);
  assert.equal(stone.position.y,0);
  assert.equal(stone.rotation.y,0);
  assert.ok(stone.children.every(o=>!o.visible));
  retireModel(hands);
});

test('all weapon icons are distinct in the armory',()=>{
  const silhouettes=new Set(Array.from(WEAPONS,(_,id)=>icon(weaponIcon(id))));
  assert.equal(silhouettes.size,WEAPONS.length);
  assert.ok(!silhouettes.has(icon('combat')));
});

// Compare support points of each piece to catch a palette swap even when
// the shared mesh has different tessellation. Ignore changes below 2 mm.
function profile(geometry) {
  const p=geometry.attributes.position;
  const extremes=[];
  for(let k=0;k<12;k++){
    const a=k*Math.PI/6, x=Math.sin(a), y=Math.cos(a);
    let xy=-Infinity,zy=-Infinity,xz=-Infinity;
    for(let i=0;i<p.count;i++){
      xy=Math.max(xy,p.getX(i)*x+p.getY(i)*y);
      zy=Math.max(zy,p.getZ(i)*x+p.getY(i)*y);
      xz=Math.max(xz,p.getX(i)*x+p.getZ(i)*y);
    }
    extremes.push(xy,zy,xz);
  }
  return extremes.map(v=>Math.round(v*500)).join(',');
}

test('every armor has its own helmet, breastplate, shoulder and cuffs with no extra mesh draws',()=>{
  for(const [factory,pieces] of [
    [id=>createWarrior(0,0,false,id),['Helmet','Cuirass','Pauldron','Bracer','Distant']],
    [id=>createHands(0,id),['Bracer']]
  ]){
    const profiles=new Map(pieces.map(name=>[name,new Set()]));
    let baseline;
    for(let i=0;i<armors.length;i++){
      const model=factory(i);
      let count=0;
      model.root.traverse(o=>{
        if(!o.isMesh)return;
        assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
        count++;
      });
      if(i===0)baseline=count;
      assert.equal(count,baseline);
      for(const [name,shapes] of profiles){
        const mesh=model.root.getObjectByName(name);
        const shape=profile(mesh.geometry);
        assert.ok(!shapes.has(shape),armors[i]+' reuses another '+name+' profile');
        shapes.add(shape);
      }
      retireModel(model);
    }
  }
});
