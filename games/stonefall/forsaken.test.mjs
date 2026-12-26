import test from 'node:test';
import assert from 'node:assert/strict';
import {Match} from './match.js';
import {getMap,ARENAS} from './maps.js';
import {armory,EDGE,HEIGHTS,floorOf,owns,keepArmor,SUNBREAK} from './forsaken.js';
import {WEAPONS,presetCode,weaponStats} from './loadouts.js';
import {restoreSetup,chooseArena,chooseMode,validGame,gameSettings} from './setup.js';
import {pack,Replica} from './sync.js';
import {zombieAction} from './zombies.js';
import {canStand,nearBlocks,floorAt} from './movement.js';
import {waveCapacity} from './horde-size.js';
import {HordeView} from './fallen.js';
import {buildWorld} from './world.js';
import * as T from './three.module.js';

const dt=1/60, idle=[{},{},{},{}];
const game=(count=1,variant='survival')=>new Match({map:getMap('forsaken'),mode:'zombies',
  count,humans:count,quality:'high',seed:8,variant,kits:Array(count).fill(presetCode(4))});
function place(p,{x,y,z}){
  Object.assign(p,{x,y,z,vx:0,vy:0,vz:0,speed:0,grounded:true,climb:null,climbProgress:0});
}
function use(m,s,p=m.players[0]){
  place(p,s);
  zombieAction(m,p,{},dt);
  zombieAction(m,p,{use:true},dt);
}
function unlock(m,n=5){
  const p=m.players[0];
  p.obols=100000;
  for(const s of m.map.stations.slice(0,n))use(m,s);
  place(p,m.map.zone);
  assert.deepEqual(m.zstate.open,Array.from({length:n},(_,i)=>i));
}
function wave(m,w){
  m.zstate.wave=w-1;m.zstate.pause=.001;
  m.step(dt,idle);m.horde.next=0;m.step(dt,idle);
  return m.zombies[0];
}
test('Zombies starts in the keep and retains separate competitive and classic choices',()=>{
  const p=restoreSetup({mode:'team',map:'greenwood',restriction:2});
  chooseMode(p,'zombies');
  const s={...gameSettings(p),seed:5};
  assert.equal(s.map,'forsaken');assert.equal(s.restriction,-1);
  assert.ok(validGame(s));assert.ok(!validGame({...s,mode:'team',count:2,bots:[...s.bots,s.bots[0]]}));
  assert.ok(!Object.hasOwn(ARENAS,s.map));
  chooseArena(p,'valley');assert.equal(gameSettings(p).map,'valley');
  chooseMode(p,'team');assert.equal(gameSettings(p).map,'greenwood');
  assert.equal(gameSettings(p).restriction,2);
  for(const variant of ['survival','last','siege','nightmare','expedition']){
    const m=game(4,variant);
    m.step(dt,m.players.map(()=>({kit:presetCode(5),weapon:2})));
    assert.ok(m.players.every(p=>p.y===9&&p.weapon===0&&p.kit===0&&p.obols===500));
    assert.deepEqual(m.zstate.open,[]);
    assert.equal(m.zstate.remaining,Math.round(7*(1+.43*3)));
    assert.equal(m.gates,undefined);
  }
});
test('solid ceilings, sealed wells and exterior bounds withstand jumps, slides and shoves',()=>{
  const m=game(),p=m.players[0],{entries,shafts}=m.map.keep;
  assert.deepEqual(HEIGHTS.map(y=>entries.filter(e=>e.h===y).length),[10,8,8,8]);
  assert.equal(new Set(entries.map(e=>[e.x,e.z].join(','))).size,34);
  assert.equal(m.map.ladders.length,3);
  for(const e of entries){
    place(p,e.landing);
    for(let i=0;i<100;i++){
      m.walk(p,{yaw:Math.atan2(-e.nx,-e.nz),forward:1,sprint:true,jump:i%24===0,crouch:i%36===15},dt);
      m.move(p,e.nx*.65,e.nz*.65);
      assert.ok(!p.climb&&p.y>=e.h&&p.y<e.h+2);
      assert.ok(Math.max(Math.abs(p.x),Math.abs(p.z))<=EDGE-.379);
    }
  }
  for(const s of shafts){
    place(p,s.foot);
    const {nz}=s.ladder;
    m.move(p,0,-9*nz);
    assert.ok((p.z-s.z)*nz>1.7);
    for(let i=0;i<200;i++)m.walk(p,{forward:1,yaw:nz===1?0:Math.PI,jump:i%30===0,climb:true},dt);
    assert.ok(!p.climb&&p.y<s.y+2);
    assert.equal(canStand(m,s.x,s.y,s.foot.z,7),false);
  }
});
test('Sunspire costs exactly 25,000, opens independently of both vaults and leaves the dance floor clear',()=>{
  const m=game(),p=m.players[0],gate=m.map.stations[2];
  unlock(m,2);
  assert.equal(gate.label,'Sunspire Ballroom');
  p.obols=24999;use(m,gate);
  assert.match(p.prompt,/25,000 Obols.*Need 1/);
  assert.equal(p.obols,24999);
  assert.deepEqual(m.zstate.open,[0,1]);
  p.obols++;use(m,gate);
  assert.equal(p.obols,0);assert.deepEqual(m.zstate.open,[0,1,2]);
  const tiles=m.map.keep.floors[3].filter(n=>Math.hypot(n.x,n.z)<11.9);
  assert.equal(tiles.length,37);
  for(const n of tiles)assert.ok(canStand(m,n.x,n.y,n.z,3));
});
test('two buyers share one debit and interior ladders carry players both ways on the wire',()=>{
  const m=game(2),[a,b]=m.players,r=new Replica(game(2));
  a.obols=b.obols=32500;
  for(const i of [0,1,2]){
    const s=m.map.stations[i];
    const before=a.obols;
    use(m,s,a);use(m,s,b);
    assert.equal(a.obols,before-s.cost);assert.equal(b.obols,32500);
    assert.ok(m.blocks.find(o=>o.station===i).disabled);
    use(m,s,a);
    assert.ok(a.climb?.track);
    for(let j=0;j<180;j++){
      m.walk(a,{},dt);
      if(j%5===0)assert.ok(r.receive(pack(m,m.events.splice(0))));
      r.advance(dt);
    }
    assert.equal(a.y,HEIGHTS[i+1]);
    assert.equal(r.match.players[0].y,a.y);
    assert.ok(r.match.blocks.find(o=>o.station===i).disabled);
  }
  for(const s of m.map.keep.shafts.slice().reverse()){
    use(m,s.landing,a);
    for(let j=0;j<180;j++)m.walk(a,{},dt);
    assert.equal(a.y,s.y);
  }
});
test('all three open ladders catch forward jumps, hang and land straight ahead on solid halls',()=>{
  const m=game(),p=m.players[0],guest=new Replica(game());
  unlock(m,3);
  for(const s of m.map.keep.shafts)for(const jumping of [false,true]){
    const {nz}=s.ladder,yaw=nz===1?0:Math.PI;
    place(p,{...s.foot,x:s.x+.34});
    Object.assign(p,{stamina:100,fatigue:0,heldJump:false,landing:0});
    const before=p.climbs;
    let grabbed=false,paused=false;
    for(let i=0;i<160&&p.climbs===before;i++){
      const {x,y,z}=p;
      m.action(p,{yaw,forward:1,sprint:true,jump:jumping&&i===5},dt);
      assert.ok((p.z-z)*nz<=1e-7,'reversed at '+i);
      assert.ok(Math.hypot(p.x-x,p.y-y,p.z-z)<.21,'jumped across the well');
      assert.ok(canStand(m,p.x,p.y,p.z));
      if(!grabbed&&p.climb){
        grabbed=true;
        assert.equal(p.climb.ladder,s.ladder);
        if(jumping)assert.ok(p.y>s.y+.1,'must catch in midair');
      }
      if(!paused&&p.climbProgress>.4){
        const y=p.y;
        for(let j=0;j<8;j++)m.walk(p,{},dt);
        assert.equal(p.y,y);paused=true;
      }
      if(i%4===0)assert.ok(guest.receive(pack(m)));
      guest.advance(dt);
    }
    assert.ok(grabbed&&paused&&p.grounded&&!p.climb);
    assert.equal(p.y,s.h);assert.equal(p.climbs,before+1);
    assert.ok((s.ladder.z-p.z)*nz>.5);
    assert.equal(floorAt(m,p.x,p.z,p.y),s.h);
    for(let i=0;i<12;i++)m.action(p,{yaw,forward:1},dt);
    assert.equal(p.y,s.h);assert.ok(!p.climb);
  }
});

test('Citadel armor is per player, heals once, stacks with Hercules and survives a wave respawn',()=>{
  const m=game(2),[p,q]=m.players,r=new Replica(game(2));
  m.step(dt,[{build:{warrior:2,armor:9}},{build:{armor:11}}]);
  for(const a of [p,q])assert.deepEqual([a.armor,a.maxHp,a.hp],[0,150,150]);
  assert.equal(p.warrior,2);
  const shops=m.map.stations.filter(s=>s.type==='armor');
  assert.deepEqual(shops.map(s=>s.cost),[1500,4500,9500,20000]);
  p.obols=50000;use(m,shops[3]);assert.equal(p.armor,0);
  unlock(m,3);
  for(const [i,s] of shops.entries()){
    const suit=keepArmor[i+1];
    assert.ok(Number.isFinite(m.routes.distance(m.map.zone,s)));
    p.hp=21;p.obols=s.cost-1;use(m,s);
    assert.match(p.prompt,/Need 1/);
    assert.equal(p.hp,21);
    p.obols++;use(m,s);
    assert.deepEqual([p.armor,p.obols,p.maxHp,p.hp],[suit.id,0,suit.hp,suit.hp]);
    assert.equal(q.armor,0);
    p.hp=29;p.obols=80000;use(m,s);use(m,shops[0]);
    assert.deepEqual([p.hp,p.obols,p.armor],[29,80000,suit.id]);
    assert.ok(r.receive(pack(m,m.events.splice(0))));
    assert.equal(r.match.players[0].armor,suit.id);
  }
  use(m,m.map.stations.find(s=>s.type==='blessing'));
  assert.equal(p.maxHp,550);
  p.hp=0;p.downed=10;
  place(q,{x:p.x+1,y:p.y,z:p.z});
  for(let j=0;j<150;j++)zombieAction(m,q,{use:true},dt);
  assert.deepEqual([p.downed,p.armor,p.hp,q.revives],[0,9,358,1]);
  p.hp=0;m.zstate.pause=.001;m.step(dt,idle);
  assert.deepEqual([p.armor,p.maxHp,p.hp],[9,550,550]);
  assert.ok(r.receive(pack(m)));
  const forged=pack(m);forged.extra[0][5].armor=1;
  assert.equal(r.receive(forged),false);
  const inflated=pack(m);inflated.players[0][2]=551;
  assert.equal(r.receive(inflated),false);
  assert.equal(game().players[0].armor,0);
});

test('Sunbreak delivers one lightning pulse on contact, with cover and range limits',()=>{
  const m=game(),p=m.players[0];unlock(m,3);
  const rack=m.map.stations.find(s=>s.weapon===SUNBREAK);
  assert.deepEqual([rack.floor,rack.cost],[3,30000]);
  p.obols=rack.cost;
  use(m,rack);
  assert.equal(m.stats(p).name,'Sunbreak Hammer');
  assert.equal(WEAPONS[SUNBREAK].name,'War Club');
  for(let i=0;i<4;i++){m.horde.next=0;m.step(dt,idle);}
  m.horde.next=100;
  const [target,near,far,covered]=m.zombies;
  place(p,{x:6,y:30,z:-8.8});p.yaw=0;
  for(const [z,x,depth] of [[target,6,-10.8],[near,3.5,-9],[far,11.1,-10.8],[covered,9.1,-13.6]]){
    place(z,{x,y:30,z:depth});Object.assign(z,{hp:2000,maxHp:2000,entry:null,stun:1});
    assert.ok(canStand(m,z.x,z.y,z.z));
  }
  assert.equal(m.visible(target,covered),false);
  m.fire(p);m.step(dt,idle);
  assert.deepEqual(m.zombies.map(z=>z.hp),[900,1550,2000,2000]);
  assert.equal(m.zstate.hazards.filter(h=>h.kind==='lightning').length,1);
  assert.ok(new Replica(game()).receive(pack(m,m.events)));
  assert.equal(p.hits,1);
  // A projectile launched before switching to Sunbreak still uses its own weapon.
  m.hit(p,far,0,false,far.x,far.y,far.z,20);
  assert.equal(far.hp,1980);
  assert.equal(m.zstate.hazards.filter(h=>h.kind==='lightning').length,1);
});

test('locked vaults cannot be reached or purchased through masonry, opened routes include every chamber',()=>{
  const m=game(),p=m.players[0];
  for(const s of m.map.stations.filter(s=>s.type==='rack'&&s.floor)){
    p.obols=90000;use(m,s);assert.equal(p.weapon,0);
  }
  unlock(m,2);
  const racks=m.map.stations.filter(s=>s.lock!=null);
  for(const s of racks){
    assert.equal(m.routes.distance(p,s),Infinity);
    use(m,s);assert.equal(p.weapon,0);
    place(p,m.map.zone);use(m,m.map.stations[s.lock]);
    assert.ok(Number.isFinite(m.routes.distance(m.map.zone,s)));
  }
  use(m,m.map.stations[2]);
  const cost=m.routes.field(m.routes.node(m.map.zone));
  for(const n of m.routes.nodes.values())assert.ok(cost[n.id]>=0,'isolated cell '+n.id);
});
test('all twenty racks are permanent, personal, cycleable and reset between runs',()=>{
  const m=game(2),[p,q]=m.players,r=new Replica(game(2));
  unlock(m);
  const racks=m.map.stations.filter(s=>s.type==='rack');
  assert.equal(racks.length,20);
  assert.deepEqual(racks.map(s=>s.cost).sort((a,b)=>a-b),
    [2000,2300,2600,2800,3100,3200,3600,6000,6300,7500,7600,8100,9000,11000,14000,16100,18000,19600,24000,30000]);
  for(const s of racks){
    p.obols=s.cost-1;use(m,s);
    assert.equal(p.obols,s.cost-1);assert.match(p.prompt,/Need 1/);
    assert.ok(!owns(m,p,s.weapon));assert.ok(p.prompt.length<=180);
    p.obols=s.cost+33;use(m,s);
    assert.equal(p.weapon,s.weapon);assert.equal(p.obols,33);
    assert.ok(owns(m,p,s.weapon)&&!owns(m,q,s.weapon));
    const w=m.stats(p);
    assert.equal(w.tier,s.floor+1);assert.ok(w.damage>WEAPONS[p.weapon].damage);
    assert.equal(weaponStats(0,p.weapon),WEAPONS[p.weapon]);
    zombieAction(m,p,{use:true},dt);use(m,s);
    assert.equal(p.obols,33);
    assert.ok(r.receive(pack(m,m.events.splice(0))));
    assert.equal(r.match.players[0].weapon,p.weapon);
    assert.ok(owns(r.match,r.match.players[0],p.weapon));
  }
  m.spawn(p);const seen=new Set();
  for(let j=0;j<armory.size;j++){
    m.action(p,{cycle:true,weapon:1},dt);
    seen.add(p.weapon);
    m.action(p,{weapon:1},dt);
  }
  assert.equal(seen.size,armory.size);
  for(let j=0;j<30;j++)m.fire(p);
  assert.equal(p.obols,33);
  const f=pack(m);f.zstate.arsenal[0]=1<<16|1;assert.ok(!r.receive(f));
  const fresh=game(2);
  assert.deepEqual(fresh.zstate.arsenal,[1,1]);
  assert.deepEqual(fresh.zstate.open,[]);
  assert.ok(fresh.map.keep.entries.every(e=>!e.disabled));
  assert.equal(fresh.routes.entrance().entry.floor,0);
});
test('split players redirect the same queue proportionally, including rapid changes and downs',()=>{
  const m=game(4);unlock(m);
  const counts=[0,0,0,0],total=m.horde.queue;
  m.players.forEach((p,i)=>p.y=HEIGHTS[i%4]);
  for(let i=0;i<120;i++)counts[m.routes.entrance().entry.floor]++;
  assert.deepEqual(counts,[30,30,30,30]);
  m.players[1].hp=0;
  for(let i=0;i<40;i++){
    for(const p of m.players)if(p.hp)p.y=HEIGHTS[i%4];
    assert.equal(m.routes.entrance().entry.floor,i%4);
  }
  assert.equal(m.horde.queue,total);
});

test('the largest boss walks from terrain up every ladder, through all three wells, and into melee',()=>{
  const m=game(),r=new Replica(game()),p=m.players[0];
  unlock(m);
  const z=wave(m,30);
  assert.equal(z.kind,'underworld');assert.equal(z.scale,2.2);
  m.horde.queue=0;m.horde.curseAt=1e6;
  for(const e of m.map.keep.entries){
    place(p,e.floor?m.map.zone:{x:0,y:30,z:3.4});
    place(z,{x:e.x+5*e.nx,y:0,z:e.z+5*e.nz});
    Object.assign(z,{entry:e,stuck:0,think:0,action:'',target:null,wind:0,stun:0,special:1e6});
    let reached=false,climbing=false;
    for(let j=0;j<6000;j++){
      p.shield=1;
      const {x,y,z:depth}=z;
      m.step(dt,idle);
      assert.ok(Math.hypot(x-z.x,y-z.y,depth-z.z)<.4,'continuous traversal');
      if(z.entry&&z.climb&&z.y>0&&z.y<e.h)climbing=true;
      if(j%12===0){
        assert.ok(r.receive(pack(m,m.events.splice(0))));
        for(const b of nearBlocks(m,z.x,z.z)){
          if(b.disabled||b.h<=z.y+.001||b.base>=z.y+1.9*z.scale-.001)continue;
          assert.ok(Math.abs(z.x-b.x)>=b.w/2+z.radius-.001||
            Math.abs(z.z-b.z)>=b.d/2+z.radius-.001,'body intersects '+b.kind);
        }
      }
      if(z.wind){reached=true;break;}
    }
    assert.ok(reached&&climbing,'failed entry '+[e.x,e.z,e.h]);
  }
});
test('Minotaur climbs from ground, cannot smash progression gates, receives scaled late-run hits',()=>{
  const m=game(),p=m.players[0];
  const z=wave(m,10);
  assert.equal(z.kind,'minotaur');
  m.horde.queue=0;z.special=1e6;
  for(let i=0;i<750&&z.entry;i++)m.step(dt,idle);
  assert.equal(z.y,9);assert.equal(z.climbs,1);
  place(z,{x:0,y:9,z:0});z.rush=1;z.rushYaw=0;
  for(let i=0;i<24;i++)m.step(dt,idle);
  assert.deepEqual(m.zstate.open,[]);
  unlock(m);
  use(m,m.map.stations.find(s=>s.weapon===17));
  place(p,{x:0,y:9,z:6.8});place(z,{x:0,y:9,z:4.7});
  p.yaw=0;const before=z.hp;
  m.fire(p);
  assert.ok(before-z.hp>=420);
});
test('waves 11–20 increase the active limit and one creature batch holds all 60 instances',()=>{
  for(const [quality,start] of [['low',15],['medium',25],['high',40],['ultra',40]]){
    assert.equal(waveCapacity(10,quality),start);
    assert.ok(waveCapacity(15,quality)>start);
    assert.equal(waveCapacity(20,quality),60);
    assert.equal(waveCapacity(200,quality),60);
  }
  const view=new HordeView(new T.Group());
  const bodies=Array.from({length:60},(_,i)=>({id:100+i,kind:'forgotten',scale:1,
    x:i%10,y:9,z:Math.floor(i/10),yaw:0,hp:55,speed:1}));
  view.update(bodies,[bodies[0]],1,50,[]);
  for(const part of view.batch('forgotten',false))assert.equal(part.mesh.count,60);
});

test('60 seconds of wave 35 with 60 active bodies and four moving seats replicate at 15 Hz',()=>{
  const m=game(4),r=new Replica(game(4));
  unlock(m);m.zstate.wave=34;m.zstate.pause=.001;
  let peak=0,frames=0;
  for(let i=0;i<3600;i++){
    for(const [j,p] of m.players.entries()){
      p.shield=1;
      if(!(i%630))place(p,{x:j===3?3.4:0,z:j===3?3.4:0,y:HEIGHTS[(j+Math.floor(i/630))%4]});
    }
    m.step(dt,idle);
    peak=Math.max(peak,m.zombies.length);
    if(i%4===0){
      assert.ok(r.receive(JSON.parse(JSON.stringify(pack(m,m.events.splice(0))))));frames++;
    }
  }
  assert.equal(peak,60);assert.equal(frames,900);
  assert.ok(r.match.actor(159));
  const bad=pack(m);
  bad.undead[0][0]=160;
  assert.equal(r.receive(bad),false);
  assert.ok(m.zombies.every(z=>z.entry||z.climb||z.y===HEIGHTS[floorOf(z.y)]));
});
test('Citadel scene uses the actual doors and weapon geometry and releases its resources',()=>{
  const m=game(),scene=new T.Scene(),cam=new T.PerspectiveCamera();
  const world=buildWorld(scene,m.map,'low',m);
  world.update(1,m);world.frameStations(cam);
  const room=scene.getObjectByName('Sunspire Ballroom');
  assert.ok(!room.visible);
  cam.position.y=31.6;world.frameStations(cam);
  assert.ok(room.visible&&scene.fog.density<.011);
  assert.ok(room.getObjectByName('Sunspire rose')&&room.getObjectByName('Light through the rose'));
  cam.position.y=24.6;world.frameStations(cam);
  assert.ok(!room.visible&&scene.fog.density===.026);
  const doors=scene.children[0].children.filter(o=>o.isGroup);
  assert.equal(doors.length,5);
  assert.ok(doors.every(g=>g.visible));
  unlock(m);world.update(2,m);
  assert.ok(doors.every(g=>!g.visible));
  scene.traverse(o=>{if(o.geometry){
    o.geometry.computeBoundingSphere();assert.ok(Number.isFinite(o.geometry.boundingSphere.radius));
  }});
  world.dispose();assert.equal(scene.children.length,0);assert.equal(scene.fog,null);
});

test('Citadel decorations leave the layout intact and animate every torch in a single batch',()=>{
  const m=game(),scene=new T.Scene(),cam=new T.PerspectiveCamera();
  const layout=()=>JSON.stringify([m.map.blocks,m.map.stations,m.map.keep,m.map.ladders]);
  const before=layout();
  for(const quality of ['low','high']){
    const world=buildWorld(scene,m.map,quality,m);
    const meshes=[],lights=[];
    scene.traverse(o=>{
      if(o.isInstancedMesh)meshes.push(o);
      if(o.isPointLight)lights.push(o);
    });
    assert.equal(meshes.length,1);
    const fire=meshes[0],palette=fire.geometry.getAttribute('ice');
    assert.equal(fire.count,palette.count);
    assert.ok(palette.array.includes(0)&&palette.array.includes(1));
    assert.equal(lights.length,quality==='low'?1:3);
    const version=fire.instanceMatrix.version;
    for(const t of [0,1.5,9]){
      world.update(t,m);world.frameStations(cam);
      assert.equal(fire.material.uniforms.time.value,t);
      assert.equal(fire.instanceMatrix.version,version);
    }
    const freed=[];
    for(const resource of [fire,fire.material,fire.geometry])
      resource.addEventListener('dispose',()=>freed.push(resource));
    world.dispose();
    assert.equal(new Set(freed).size,3);
    assert.equal(layout(),before);
  }
});
