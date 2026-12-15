import test from 'node:test';
import assert from 'node:assert/strict';
import {Match} from './match.js';
import {ARENAS,getMap} from './maps.js';
import {blockTime,eye} from './movement.js';

function fullSight(m,a,b) {
  const height=p=>p.y+(p.isZombie?1.46*p.scale:eye(p));
  const y=height(a),dy=height(b)-y;
  return !b.hidden && !m.blocks.some(w=>blockTime(w,a.x,y,a.z,b.x-a.x,dy,b.z-a.z)!==Infinity);
}

test('indexed sight matches a full sweep across arena edges, roof routes and grid corners',()=>{
  for(const id of Object.keys(ARENAS)) {
    const map=getMap(id), m=new Match({map,count:1,seed:43});
    const probes=[...map.checkpoints,...map.spawns,map.zone,
      {x:-32,y:0,z:-32},{x:32,y:0,z:32},{x:-32,y:6,z:32},{x:32,y:6,z:-32},
      {x:-4,y:0,z:8,crouch:true},{x:4,y:0,z:-8,isZombie:true,scale:1.35}];
    for(const a of probes) for(const b of probes)
      assert.equal(m.visible(a,b),fullSight(m,a,b),id);
  }
});

test('a gate changes sight, route clearance and projectile contact without rebuilding the arena',()=>{
  const m=new Match({map:getMap('valley',{mode:'zombies'}),mode:'zombies',count:1,seed:43});
  const gate=m.blocks.find(w=>w.station===0);
  const a={x:gate.x-1,y:0,z:gate.z}, b={x:gate.x+1,y:0,z:gate.z};
  for(const open of [false,true,false]) {
    gate.disabled=open;
    assert.equal(m.visible(a,b),open);
    assert.equal(m.routes.clear(a,b),open);
    const shot={...a,y:1,owner:0,weapon:0,vx:60,vy:0,vz:0,left:1};
    assert.equal(m.advance(shot,1/30),open);
    assert.equal(shot.x,open?b.x:gate.x0-.064);
  }
});

test('short and extended projectile steps match full sweeps including the projectile radius',()=>{
  const m=new Match({map:getMap('colosseum'),count:1,seed:43});
  for(let i=0;i<1200;i++) {
    // Stay inside the arena, clear of the floor, and vary the step length.
    const x=50*m.random()-25,z=50*m.random()-25,y=.5+6*m.random();
    const dt=i%2?1/60:1/10, vx=120*m.random()-60,vz=120*m.random()-60;
    const dx=vx*dt,dz=vz*dt,dy=-10*dt*dt/2;
    const shot={x,y,z,owner:0,weapon:0,vx,vy:0,vz,left:1};
    let first=Infinity;
    for(const wall of m.blocks)first=Math.min(first,blockTime(wall,x,y,z,dx,dy,dz,.064));
    assert.equal(m.advance(shot,dt),first>1);
    const t=Math.min(first,1);
    assert.equal(shot.x,x+dx*t);
    assert.equal(shot.z,z+dz*t);
  }
});
