import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match} from './match.js';
import {getMap} from './maps.js';
import {pack,Replica} from './sync.js';
import {change,WEAPONS} from './loadouts.js';
import {zombieAction} from './zombies.js';

const still={0:{},1:{},2:{},3:{}};
function pair(wave=1) {
  const options={map:getMap('valley',{mode:'zombies'}),mode:'zombies',count:4,humans:4};
  const host=new Match({...options,seed:7,quality:'high'});
  const guest=new Match({...options,seed:92,quality:'low'});
  const replica=new Replica(guest);
  host.zstate.wave=wave-1;
  host.zstate.pause=.001;
  host.time=3600;
  const step=(input=still)=>host.step(1/60,input);
  for (let i=0;i<33;i++) step();
  const packet=()=>JSON.parse(JSON.stringify(pack(host,host.events.splice(0))));
  const receive=()=>{
    const f=packet();
    assert.ok(replica.receive(f),'frame '+f.seq+' @ '+f.time);
    replica.advance(.25);
    return f;
  };
  return {host,guest,replica,packet,receive,step};
}

test('guests follow the host cap, station collision and downed players even after dropped frames',()=>{
  const {host,guest,receive,packet,step}=pair(30);
  const p=host.players[1],q=host.players[2];
  const a=host.map.stations[0];
  Object.assign(p,{x:a.x,y:a.y,z:a.z});
  step({...still,1:{use:true}});
  receive();
  assert.equal(guest.players[1].obols,0);
  assert.ok(guest.blocks.find(b=>b.station===0).disabled);
  assert.equal(guest.zombies[0].kind,'underworld');
  assert.equal(guest.zombies[0].action,'rise');
  assert.ok(guest.zombies[0].actionUntil>guest.time);
  for (let i=0;i<62;i++) {
    host.horde.next=0;
    step();
    if (i%4===0) packet();
  }
  q.shield=0;
  host.hit(host.zombies[0],q,2,false,q.x,q.y,q.z,999);
  receive();
  assert.equal(guest.players[2].downed,25);
  assert.equal(guest.players[2].attacker,100);
  assert.equal(guest.zombies.length,60);
  assert.equal(guest.players.length,4);
  assert.equal(guest.zstate.wave,30);
  assert.deepEqual(host.zombies.map(z=>z.id),guest.zombies.map(z=>z.id));
  assert.equal(guest.actor(159).hp,host.actor(159).hp);
});

test('undead progress follows interpolated movement through a pull-over and holds on stalls',()=>{
  const {host,guest,replica,packet,receive}=pair();
  const z=host.zombies[0];
  Object.assign(z,{kind:'climber',action:'',y:0,climbProgress:0});
  receive();
  const q=guest.actor(z.id);
  const sample=(progress,y)=>{
    host.time+=.066;
    Object.assign(z,{climbProgress:progress,y});
    assert.ok(replica.receive(packet()));
    assert.equal(q.climbProgress,progress);
  };
  sample(.4,.8);
  replica.advance(.033);
  assert.ok(Math.abs(q.displayClimbProgress-.2)<1e-6);
  assert.ok(Math.abs(q.y-.4)<1e-6);
  sample(.8,1.6);
  replica.advance(.033);
  assert.ok(Math.abs(q.displayClimbProgress-.5)<1e-6);
  assert.ok(Math.abs(q.y-1)<1e-6);
  replica.advance(.1);
  replica.advance(1);
  assert.equal(q.displayClimbProgress,.8);
  sample(0,2);
  replica.advance(.033);
  assert.equal(q.climb,false);
  assert.equal(q.displayClimb,true);
  assert.ok(Math.abs(q.displayClimbProgress-.9)<1e-6);
  replica.advance(.1);
  assert.equal(q.displayClimb,false);
  assert.equal(q.displayClimbProgress,0);
});

test('undead deaths, reused IDs, falls and late snapshots cancel old climb poses',()=>{
  for(const reset of ['death','reuse','missingSpawn','fall','stall']){
    const {host,guest,replica,packet,receive}=pair();
    const z=host.zombies[0];
    Object.assign(z,{kind:'climber',action:'',y:2,climbProgress:.87});
    receive();
    assert.equal(guest.actor(z.id).displayClimbProgress,.87);
    host.time+=reset==='stall'?.31:.066;
    if(reset==='death')z.hp=0; // A corpse can retain its last progress value.
    else z.climbProgress=0;
    if(reset==='fall')z.y=1.9;
    if(reset==='missingSpawn')z.action='rise';
    if(reset==='reuse')host.events.push({type:'spawn',by:z.id,target:z.id,weapon:2,x:z.x,y:z.y,z:z.z});
    assert.ok(replica.receive(packet()));
    for(const dt of [0,.033,.5]){
      replica.advance(dt);
      const q=guest.zombies.find(a=>a.id===z.id);
      assert.equal(q.displayClimb,false,reset);
      assert.equal(q.displayClimbProgress,0,reset);
    }
  }
});

test('a protracted Hydra encounter keeps the head index bounded and negative coordinates intact',()=>{
  const {host,guest,receive,step}=pair(20);
  const boss=host.zombies[0];
  Object.assign(host.players[0],{x:-11,z:-13,y:3.15});
  host.horde.next=600;
  for (let cycle=0;cycle<80;cycle++) {
    // Fast-forward between spells to exercise the entire rotating pattern.
    host.time+=4;
    boss.special=0;
    boss.wind=0;
    boss.think=0;
    step();
    receive();
    assert.equal(guest.actor(100).head,(cycle+1)%3);
    assert.equal(JSON.stringify(guest.zstate.hazards),JSON.stringify(host.zstate.hazards));
    assert.ok(guest.zstate.hazards.length<=20);
    assert.equal(guest.players[0].x,-11);
  }
  assert.ok(guest.time>3900);
});

test('replicate fractional storm lifetimes and signed motion, then expire the storm',()=>{
  const {host,guest,step,receive}=pair(15);
  const z=host.zombies[0];
  host.time+=4;
  z.special=0;
  z.think=0;
  step();
  const storm=host.zstate.hazards.find(f=>f.kind==='storm');
  Object.assign(storm,{ttl:1e-10,dx:-3,dz:-2});
  receive();
  assert.deepEqual(guest.zstate.hazards.find(f=>f.kind==='storm'),storm);
  step();
  receive();
  assert.ok(!guest.zstate.hazards.some(f=>f.kind==='storm'));
});

test('co-op guests see Frost Orb hits, undead chill and extended weapon totals',()=>{
  const {host,guest,receive}=pair(10);
  const player=host.players[0],boss=host.zombies[0];
  player.nextKit=change(0,0,'variant',3);
  host.spawn(player);
  assert.equal(player.weapon,9);
  host.blocks=[];
  Object.assign(player,{x:0,y:0,z:0,yaw:0,pitch:0});
  Object.assign(boss,{x:0,y:0,z:-3,action:''});
  host.fire(player);
  assert.equal(host.advance(host.projectiles.pop(),.2),false);
  assert.ok(boss.chill>0);
  receive();
  assert.equal(guest.actor(boss.id).chill,boss.chill);
  assert.equal(guest.players[0].weapon,9);
  boss.chill=0;
  boss.hp=1;
  host.hit(player,boss,9,false,boss.x,boss.y+1,boss.z);
  receive();
  assert.equal(guest.players[0].weaponKills[9],1);
  assert.equal(guest.players[0].weaponKills.length,WEAPONS.length);
  assert.ok(guest.events.some(e=>e.type==='kill'&&e.weapon===9&&e.target===boss.id));
});

test('a full horde carries frost and fire across reordered rows, hiding and reuse',()=>{
  const {host,guest,packet,receive,replica,step}=pair(30);
  for(let i=1;i<60;i++){host.horde.next=0;step();}
  assert.equal(host.zombies.length,60);
  for(const q of host.actors())Object.assign(q,{burn:1.5,chill:2,hidden:false});
  const full=packet();
  const {burn,...withoutBurn}=full;
  assert.equal(burn.length,64);
  assert.ok(JSON.stringify(full).length-JSON.stringify(withoutBurn).length<=330);
  assert.ok(replica.receive(full));
  assert.ok(guest.actors().every(q=>q.burn===1.5 && q.chill===2));
  const [a,b]=host.zombies;
  a.burn=.7684;
  b.burn=.123;
  packet(); // Drop an intermediate update.
  host.zombies.reverse();
  const f=packet();
  f.burn[f.burn.length-1]=1501;
  assert.equal(replica.receive(f),false);
  assert.equal(guest.actor(a.id).burn,1.5);
  receive();
  assert.equal(guest.actor(a.id).burn,.768);
  assert.equal(guest.actor(b.id).burn,.123);
  a.hidden=true;
  b.hp=0;
  receive();
  for(const q of guest.zombies.filter(q=>q.id===a.id || q.id===b.id)){
    assert.equal(q.burn,0);
    assert.equal(q.chill,0);
  }
  b.hp=b.maxHp;
  b.action='rise';
  for(const q of host.actors()){q.burn=0;q.chill=0;}
  assert.ok(!('burn' in receive()));
  assert.ok(guest.actors().every(q=>q.burn===0 && q.chill===0));
});

test('reject malformed horde rows and fields before applying any player changes',()=>{
  const {packet,replica,guest}=pair(10);
  const f=packet();
  f.zstate.hazards.push({kind:'fire',x:0,y:0,z:-3,r:3,ttl:1,owner:100});
  for (const alter of [
    b=>b.undead.push(b.undead[0]), b=>b.undead[0][0]=140,
    b=>b.undead[0][1]='other', b=>b.undead[0][3]=9999,
    b=>b.undead[0][8]='other', b=>b.undead[0][11]=-5,
    b=>b.undead[0][18]=-1, b=>b.undead[0][20]=Infinity,
    b=>b.undead[0][22]=-1, b=>b.undead[0][22]=2001,
    b=>b.zstate.hazards[0].owner=90, b=>b.zstate.hazards[0].x=NaN,
    b=>b.zstate.hazards[0].ttl=-.001, b=>b.zstate.hazards[0].kind='other',
    b=>b.zstate.hazards[0].kind='storm', b=>b.zstate.hazards=Array(21).fill(b.zstate.hazards[0]),
    b=>b.zstate.bossHp=b.zstate.bossMax+1, b=>b.zstate.temple=-1,
    b=>b.zstate.chest=0, b=>b.zstate.open.push(7)
  ]) {
    const bad=structuredClone(f);
    bad.players[0][2]=1;
    alter(bad);
    assert.equal(replica.receive(bad),false);
    assert.equal(guest.players[0].hp,150);
    assert.equal(guest.zombies.length,0);
    assert.equal(replica.seq,0);
  }
  assert.equal(replica.receive(f),true);
});

test('Hercules grants 200 HP on host and guest, without accepting higher values',()=>{
  const {host,guest,packet,receive,replica}=pair();
  const p=host.players[0];
  const {x,y,z}=host.map.stations.find(s=>s.type==='blessing');
  Object.assign(p,{x,y,z,obols:3000});
  assert.equal(p.hp,150);
  host.time=3618; // Start of the next 27-second blessing rotation.
  zombieAction(host,p,{use:true},1/60);
  assert.ok(p.blessings.includes('Hercules'));
  receive();
  for(const a of [p,guest.players[0]])assert.deepEqual([a.hp,a.maxHp],[200,200]);
  const bad=packet();
  bad.players[0][2]=201;
  assert.equal(replica.receive(bad),false);
  assert.equal(guest.players[0].hp,200);
});
