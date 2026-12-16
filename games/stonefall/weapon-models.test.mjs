import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {armors} from './career.js';
import {icon,weaponIcon} from './icons.js';
import {change,slotWeapon,slotItems,weaponSlot,WEAPONS,SPEAR} from './loadouts.js';
import {createHands,createWarrior,retireModel} from './figures.js';

function item(model,weapon,rune=1,charm=1,pose={}) {
  const slot=weaponSlot(weapon);
  let kit=change(0,slot,'variant',slotItems[slot].indexOf(weapon));
  kit=change(change(kit,slot,'rune',rune),slot,'charm',charm);
  assert.equal(slotWeapon(kit,slot),weapon);
  model.update({weapon,kit,...pose},.5);
  model.root.updateMatrixWorld();
  let prop;
  model.root.traverse(o=>{if(o.userData.inventory)prop=o.children[0];});
  return prop;
}

test('the palm, thumb and four fingers form a single closed surface in either pose',()=>{
  const hands=createHands();
  for(const name of ['Left hand','Right hand']){
    const palm=hands.root.getObjectByName(name);
    const poses=palm.children.filter(o=>o.isMesh);
    assert.equal(poses.length,2);
    for(const {geometry} of poses){
      // The hard edges use duplicate normals. Weld positions only, within
      // one micrometre, then check both directions of every skin edge.
      const p=geometry.attributes.position,index=geometry.index.array;
      const ids=new Map();
      const points=Array.from({length:p.count},(_,i)=>{
        const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e6)).join('/');
        if(!ids.has(key))ids.set(key,ids.size);
        return ids.get(key);
      });
      const edges=Array.from(ids,()=>new Set());
      for(let i=0;i<index.length;i++){
        const a=points[index[i]],b=points[index[i%3===2?i-2:i+1]];
        assert.notEqual(a,b);
        assert.ok(!edges[a].has(b),'overlapping edge or reversed face');
        edges[a].add(b);
      }
      const seen=new Set();
      let shells=0;
      for(let start=0;start<edges.length;start++){
        if(!edges[start].size||seen.has(start))continue;
        const queue=[start];
        let closed=true;
        for(const a of queue){
          if(seen.has(a))continue;
          seen.add(a);
          for(const b of edges[a]){
            if(!edges[b].has(a))closed=false;
            if(!seen.has(b))queue.push(b);
          }
        }
        // Nail beds are open overlays. Only the skin is a closed shell.
        if(closed)shells++;
      }
      assert.equal(shells,1,name);
    }
  }
  retireModel(hands);
});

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
    assert.equal(other.visible,weaponSlot(i)!==0);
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
        // The newly extended butt passes out below or beside the camera.
        // The full wrapped grip and blade still have to fit in view.
        if(i===SPEAR&&pos.getY(j)<-.16)continue;
        point.fromBufferAttribute(pos,j).applyMatrix4(model.matrixWorld).project(cam);
        // The spear rests diagonally across both hands. Its head sits in
        // the left half of the frame, the right fist in the right half.
        assert.ok(point.x>(i===SPEAR?-1:0)&&point.x<1&&point.y<1&&point.z<1,label);
        if(i===SPEAR&&pos.getY(j)>2.99)assert.ok(point.x<0,label+' tip');
      }
    }
  }
  retireModel(hands);
});

test('the spear stays in hand through recovery and resets its transform on a swap',()=>{
  for(const model of [createHands(),createWarrior(1,2),createWarrior(0,0,true)]){
    const spear=item(model,SPEAR,1,3,{mastery:25,attack:.5});
    assert.ok(spear.visible);
    spear.geometry.computeBoundingBox();
    assert.ok(spear.geometry.boundingBox.max.y>2.9);
    const club=item(model,2,0,0);
    assert.equal(club.scale.y,1);
    assert.equal(club.position.y,0);
    retireModel(model);
  }
});

test('both fists wrap the same spear through the drive, recovery, guard and aim changes',()=>{
  for(const model of [createHands(),createWarrior(1,1),createWarrior(0,1,true)]){
    const palms=['Left hand','Right hand'].map(name=>model.root.getObjectByName(name));
    const open=palms[0].children[0];
    const shaft=item(model,SPEAR);
    const point=new T.Vector3();
    for(const pitch of [-1.43,0,1.43])for(const guard of [0,.2])for(let i=0;i<=48;i++){
      model.update({weapon:SPEAR,attack:1-i/48,time:i/60,pitch,guard,aim:i/48,speed:1,slide:i>30},1/60);
      model.root.updateMatrixWorld();
      assert.equal(open.visible,false);
      assert.equal(palms[0].children.filter(o=>o.visible).length,1);
      for(const [j,palm] of palms.entries()){
        point.setFromMatrixPosition(palm.matrixWorld);
        shaft.worldToLocal(point);
        assert.ok(Math.hypot(point.x,point.z)<1e-6,'grip detached from shaft');
        assert.ok(j===0?point.y>=.30&&point.y<=.60:Math.abs(point.y)<1e-6);
      }
    }
    item(model,SPEAR,0,0,{climb:true,climbProgress:.5});
    assert.equal(open.visible,true);
    assert.equal(palms[0].children.filter(o=>o.visible).length,1);
    item(model,2,0,0);
    assert.equal(open.visible,true);
    retireModel(model);
  }
});

test('the rear of the spear stays behind the body even at full extension',()=>{
  const model=createWarrior(1,0),shaft=item(model,SPEAR);
  shaft.geometry.computeBoundingBox();
  const butt=shaft.geometry.boundingBox.min.y;
  assert.ok(butt<-1);
  for(let i=0;i<=40;i++){
    model.update({weapon:SPEAR,attack:1-i/40,speed:1,time:i/60},1/60);
    model.root.updateMatrixWorld();
    const end=new T.Vector3(0,butt,0).applyMatrix4(shaft.matrixWorld);
    assert.ok(end.z>.45 && end.x>.19);
  }
  retireModel(model);
});

test('the two elbow ends stay below the hand camera throughout a spear thrust',()=>{
  const model=createHands(1,6),point=new T.Vector3(),arms=[];
  model.root.traverse(o=>{
    if(o.name!=='Bracer')return;
    const p=o.geometry.attributes.position,ends=[];
    for(let i=0;i<p.count;i++)if(p.getY(i)>=.0199)ends.push(new T.Vector3().fromBufferAttribute(p,i));
    assert.ok(ends.some(v=>v.y>.04&&v.x===0&&v.z===0),'closed elbow');
    arms.push({mesh:o,ends});
  });
  assert.equal(arms.length,2);
  for(const aspect of [.46,8/9,1.12,16/9,32/9])for(const aim of [0,1])for(const slide of [false,true]){
    const fov=65-15*aim+Math.min(14,Math.max(0,(1.13-aspect)*24))+(slide?6:4)*(1-aim);
    const cam=new T.PerspectiveCamera(fov,aspect,.022,5);
    for(let i=0;i<=60;i++){
      model.update({weapon:SPEAR,attack:1-i/60,speed:1,time:i/60,aspect,aim,slide},1/60);
      model.root.updateMatrixWorld();
      for(const {mesh,ends} of arms)for(const v of ends){
        point.copy(v).applyMatrix4(mesh.matrixWorld);
        assert.ok(point.z<-.022);
        assert.ok(point.project(cam).y<-1,'elbow entered the frame');
      }
    }
  }
  retireModel(model);
});

test('ladder hands change places each rung, pause with the climb and oppose the feet',()=>{
  for(const model of [createHands(),createWarrior(0,1)]){
    const left=model.root.getObjectByName('Left hand'),right=model.root.getObjectByName('Right hand');
    const foot=model.root.getObjectByName('Right shin');
    const sample=(ladderPhase,time=0)=>{
      const prop=item(model,SPEAR,0,0,{time,climb:true,climbProgress:.45,ladderPhase,attack:.6});
      assert.equal(prop.parent.visible,false);
      return {left:left.getWorldPosition(new T.Vector3()),right:right.getWorldPosition(new T.Vector3()),
        foot:foot&&new T.Vector3(0,-.44,-.1).applyMatrix4(foot.matrixWorld)};
    };
    const a=sample(0),b=sample(Math.PI);
    assert.ok(a.right.y>a.left.y+.29 && b.left.y>b.right.y+.29);
    if(foot)assert.ok(b.foot.y>a.foot.y+.25);
    assert.ok(b.right.distanceTo(sample(Math.PI,1).right)<1e-5);
    assert.ok(a.left.distanceTo(sample(2*Math.PI).left)<1e-5);
    assert.ok(item(model,SPEAR).parent.visible);
    retireModel(model);
  }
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

test('every armor has distinct head, chest, shoulder, cuff, waist and shin profiles with no extra mesh draws',()=>{
  for(let warrior=0;warrior<4;warrior++)for(const [factory,pieces] of [
    [id=>createWarrior(0,warrior,false,id),['Helmet','Cuirass','Pauldron','Bracer','Skirt','Right shin','Distant']],
    [id=>createWarrior(0,warrior,true,id),['Helmet','Cuirass','Pauldron','Bracer','Skirt','Right shin']],
    [id=>createHands(warrior,id),['Bracer']]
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
