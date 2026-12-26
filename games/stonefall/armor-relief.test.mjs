import test from 'node:test';
import assert from 'node:assert/strict';
import {Part,shade,createHands,createWarrior,retireModel} from './figures.js';
import {armors} from './equipment.js';
import {bands} from './warrior-surface.js';
import {wrapChart} from './panoply.js';

test('each cuff has a different raised profile, turning with the front and back of the shell',()=>{
  const profiles=new Set(),radius=.068,n=36;
  const rows=[[.14,radius,radius,0,0,126],[0,radius,radius,0,166,126],[-.14,radius,radius,0,332,126]];
  for(const [id,name] of armors.entries()){
    const p=new Part(true),turn=1.06;
    const chart={sheet:2,width:2896,height:2172,cx:181+362*(id%4),cy:1086+362*Math.floor(id/4)};
    wrapChart(p,shade(0xe3b040,1),chart,rows,{n,turn,repeat:true,crest:'wrist',id});
    const peaks=[0,0];
    for(let i=3*rows.length*(n+1);i<p.p.length;i+=3){
      const x=p.p[i],z=p.p[i+2];
      const face=x*Math.sin(turn)+z*Math.cos(turn)<0?0:1;
      peaks[face]=Math.max(peaks[face],Math.hypot(x,z)-radius);
    }
    assert.ok(peaks.every(h=>h>.006&&h<.021),name+' needs real depth on both faces');
    assert.ok(Math.abs(peaks[0]-peaks[1])<.0001);
    assert.ok(p.i.every(k=>k>=0&&k<p.p.length/3));
    profiles.add(JSON.stringify(p.p.slice(rows.length*(n+1)*3)));
  }
  assert.equal(profiles.size,armors.length);
});

test('the armorer builds relief into all six pieces and keeps it out of the distant skin',()=>{
  for(const [id,name] of armors.entries()){
    for(const hero of [true,false]){
      const unit=createWarrior(0,2,hero,id);
      for(const part of ['Helmet','Cuirass','Pauldron','Bracer','Skirt','Right shin']){
        const g=unit.root.getObjectByName(part).geometry;
        const {position,normal,flank,portrait}=g.attributes;
        let taps=0;
        for(let i=0;i<position.count;i++){
          if(flank.getX(i)<0&&flank.getY(i)>.41)taps++;
        }
        assert.ok(taps>=3,name+' '+part+' lost its crest');
        assert.ok(normal.array.every(Number.isFinite)&&portrait.array.every(Number.isFinite));
        assert.equal(flank.count,position.count);
        assert.equal(g.groups.length,0);
      }
      if(!hero){
        const g=unit.distant.geometry;
        assert.ok(g.index.count/3<4000);
        const {flank}=g.attributes;
        for(let i=0;i<flank.count;i++)assert.ok(flank.getX(i)>=0);
      }
      retireModel(unit);
    }
  }
});

test('only the two padded cuff ends carry visible sleeve fabric',()=>{
  for(const [id,name] of armors.entries()){
    const unit=createHands(0,id,0);
    let bracers=0;
    unit.root.traverse(mesh=>{
      if(mesh.name!=='Bracer')return;
      bracers++;
      const {position,uv,color}=mesh.geometry.attributes;
      let wrist=0,elbow=0;
      for(let i=0;i<position.count;i++){
        if(Math.floor(uv.getY(i)*bands)!==2||color.getY(i)<3*color.getX(i))continue;
        const y=position.getY(i);
        if(y<=-.28)wrist++;
        else if(y>=-.125)elbow++;
        else assert.fail(name+' has team cloth crossing the middle of the metal');
      }
      assert.ok(wrist>0&&elbow>0);
    });
    assert.equal(bracers,2);
    retireModel(unit);
  }
});

test('gem inlays share a luminous colour across the sleeve, chest and both shoulders',()=>{
  const silhouettes=new Set();
  for(const id of [6,11]){
    const unit=createWarrior(0,2,false,id),hands=createHands(0,id,0);
    const material=unit.root.getObjectByName('Cuirass').material;
    let gem;
    const check=mesh=>{
      const g=mesh.geometry,{color,uv}=g.attributes;
      assert.equal(mesh.material,material);
      assert.equal(g.groups.length,0);
      let count=0;
      for(let i=0;i<color.count;i++){
        if(Math.floor(uv.getY(i)*bands)!==7)continue;
        const rgb=[color.getX(i),color.getY(i),color.getZ(i)];
        if(Math.max(...rgb)<1.4)continue;
        gem??=rgb;
        assert.deepEqual(rgb,gem);
        count++;
      }
      assert.ok(count>=8);
      if(mesh.name==='Pauldron'){
        g.computeBoundingBox();
        const {min,max}=g.boundingBox;
        assert.ok(Math.max(-min.x,max.x)>.24&&max.y>.17);
        silhouettes.add(max.y);
      }
    };
    unit.root.traverse(mesh=>{
      if(mesh.name==='Pauldron'||mesh.name==='Cuirass')check(mesh);
    });
    hands.root.traverse(mesh=>{if(mesh.name==='Bracer')check(mesh);});
    assert.ok(unit.distant.geometry.index.count/3<3000);
    retireModel(unit);
    retireModel(hands);
  }
  assert.equal(silhouettes.size,2);
});
