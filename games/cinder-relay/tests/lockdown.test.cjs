const assert=require('node:assert/strict');
global.window=global;
for(const name of ['topology','labyrinth','lockdown','sight','world'])require('../'+name+'.js');
require('../enemies.js');
let seeds=0,spawns=0,rounds=new Set();
for(let route=0;route<13;route++)for(let room=0;room<4;room++){
  const player={hp:100,r:12},mate={hp:0,r:12,x:0,y:0};
  let seed=52;
  const g={player,players:[player,mate],stage:2,room,mapId:route,runSeed:94,hostile:[],enemies:[],
    sound(){},toast(){},rng(){return (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;},
    blocked(x,y,r){return World.blocked(g,x,y,r);},
    spawn(id,x,y,opts){assert(opts.chamber);
      const e=Foes.spawn(g,id,x,y,opts);assert(e.hp>0&&!g.blocked(e.x,e.y,e.r));spawns++;return e;}};
  World.build(g);
  const m=g.map,lab=m.lab;
  const locks=lab.rooms.filter(r=>r.rounds);
  assert(locks.length,'no locks '+route+'/'+room);
  const limit=m.liveLimit,pack=m.packSize;
  for(const r of locks){
    const start=spawns;
    Object.assign(player,r.vents[0]);World.update(g,.1);
    assert.equal(lab.lockdown.room,r);assert(Lockdown.inside(r,mate));assert.equal(mate.hp,0);
    assert(!World.permitsRecall(g,lab.entry));assert.equal(World.labCheckpoint(g),null);
    const cells=r.shutters.filter(t=>!lab.doorTiles[t.i]);
    assert(cells.length);assert(cells.every(t=>Labyrinth.solid(lab,t.cx,t.cy)));
    const visible=t=>Sight.line(lab,t.cx*32+16,t.cy*32+16,t.cx*32+17,t.cy*32+16);
    assert(!cells.some(visible));
    let finalHeld=false;
    for(let n=0;n<3000&&lab.lockdown;n++){
      rounds.add(lab.lockdown.round);
      if(lab.lockdown.round===r.rounds&&m.waveQueued===m.waveSize&&!m.arrivals.length&&g.enemies.length&&!finalHeld){
        finalHeld=true;World.update(g,.1);assert(lab.lockdown);
      }
      g.enemies.length=0;
      World.update(g,.15);
    }
    assert(finalHeld);assert(spawns>start);assert.equal(r.state,'clear');
    assert(!lab.lockdown);assert(cells.every(t=>!Labyrinth.solid(lab,t.cx,t.cy)));
    assert(cells.every(visible));
    assert.equal(limit,m.liveLimit);assert.equal(pack,m.packSize);
    World.update(g,.1);assert(!lab.lockdown);
    seeds++;
  }
}
console.log({seeds,spawns,rounds});
