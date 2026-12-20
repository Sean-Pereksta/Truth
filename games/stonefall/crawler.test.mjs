import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from './three.module.js';
import {HordeView} from './fallen.js';
import {crawlerHit} from './crawler.js';
import {Match} from './match.js';
import {getMap} from './maps.js';
import {eye} from './movement.js';
import {SPEAR} from './loadouts.js';

function game(){
  const m=new Match({map:getMap('forsaken'),mode:'zombies',count:1,humans:1,seed:8,variant:'survival'});
  m.zstate.pause=.001;
  m.step(1/60,[{}]);m.horde.next=0;m.step(1/60,[{}]);
  const p=m.players[0],z=m.zombies[0];
  Object.assign(p,{x:0,y:9,z:4,yaw:Math.PI,shield:0});
  Object.assign(z,{x:0,y:9,z:6.8,kind:'crawler',scale:.36,hp:500,maxHp:500,
    yaw:0,speed:0,action:'',shield:0,entry:null,climb:null});
  return {p,m,z};
}

test('both crawler arms follow the rendered joints during pursuit, strikes and climbs',()=>{
  const {z}=game(),view=new HordeView(new T.Group());
  for(const state of [{speed:2.64},{action:'strike',actionUntil:1.49},{action:'',climb:{},climbProgress:.43}]){
    Object.assign(z,state);
    for(const time of [1,1.09,1.21,1.46]){
      z.yaw=time*5;
      view.update([z],[z],time,50,[]);
      const arms=view.batch('crawler',false).filter(j=>j.part==='arm');
      assert.equal(arms.length,2);
      for(const {mesh,side} of arms){
        const matrix=new T.Matrix4();
        mesh.getMatrixAt(0,matrix);
        for(const joint of [[0,0,0],[.075*side,-.19,.046],[.04*side,-.42,-.137],[.04*side,-.516,-.115]]){
          const pt=new T.Vector3(...joint).applyMatrix4(matrix);
          const hit=crawlerHit(z,time,pt.x,pt.y,pt.z,0,0,0);
          assert.equal(hit.t,0);
          assert.equal(hit.headshot,false);
        }
      }
    }
  }
});

test('arm-only projectile tracks register once, misses and headshots stay separate',()=>{
  for(const [x,y,expected] of [[-.38,.27,'arm'],[.38,.27,'arm'],[.78,.3,'miss'],[.38,.85,'miss'],[0,.54,'head']]){
    const {m,z}=game();
    m.advance({id:1,x,y:y+9,z:5,owner:0,weapon:1,damage:20,vx:0,vy:.25,vz:62,left:.2},.05);
    const hits=m.events.filter(e=>e.type==='hit');
    assert.equal(hits.length,expected==='miss'?0:1);
    assert.equal(z.hp,expected==='miss'?500:expected==='head'?470:480);
    if(hits.length)assert.equal(hits[0].headshot,expected==='head');
  }
});

test('a tip or swing can reach a forward hand before the torso, but walls stop both',()=>{
  for(const weapon of [SPEAR,2])for(const blocked of [false,true]){
    const {m,p,z}=game();
    p.weapon=weapon;
    const reach=m.stats(p).range;
    p.x=.36;p.z=z.z-reach-.18;
    p.pitch=Math.atan2(.19-eye(p),reach-.36);
    if(blocked){
      const gate=m.blocks.find(b=>b.kind==='iron'&&b.floor===0);
      p.z=gate.z+1.25;z.z=gate.z-1.18;
      p.yaw=0;z.yaw=Math.PI;
      p.pitch=Math.atan2(.19-eye(p),1.89);
    }
    m.fire(p);
    assert.equal(z.hp<500,!blocked,'weapon '+weapon);
  }
});
