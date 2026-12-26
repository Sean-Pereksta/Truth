import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getMap } from './maps.js';
import { Match } from './match.js';
import { Replica, pack } from './sync.js';
import { WEAPONS, slotItems, weaponSlot, change, presetCode, slotWeapon, startSlot, traits } from './loadouts.js';

function pair(mode = 'team') {
  const settings = {mode, map:getMap('harbor'), count:4};
  const host = new Match({...settings, seed:22});
  const guest = new Match({...settings, seed:57});
  const replica = new Replica(guest);
  function frame(countdown) {
    return JSON.parse(JSON.stringify(pack(host, host.events.splice(0), countdown)));
  }
  return {host, guest, replica, frame};
}

test('first frame uses host spawns, names, objective and event state', () => {
  const {host, guest, replica, frame} = pair('hill');
  host.players[2].name = '<Heléna>&';
  host.zoneTeam = 0;
  host.zoneProgress[0] = .6;
  host.scores[0] = 17;
  assert.deepEqual(guest.events, []);
  const initial = frame(3);
  assert.equal(replica.receive(initial), true);
  assert.equal(replica.countdown, 3);
  assert.equal(guest.events.length, guest.players.length);
  assert.equal(guest.players[2].name, 'Heléna');
  assert.deepEqual(guest.scores, [17, 0]);
  assert.deepEqual(guest.zoneProgress, [.6, 0]);
  assert.equal(guest.zoneTeam, 0);
  for (const p of guest.players) assert.equal(p.x, host.players[p.id].x);
  assert.ok(replica.receive(frame(2.9)));
  assert.equal(replica.countdown, 2.9);
  assert.equal(replica.receive(initial), false);
  assert.equal(guest.events.length, guest.players.length);
});

test('private rooms carry the chosen melee animation even after a dropped attack',()=>{
  const {host,guest,replica,frame}=pair();
  assert.ok(replica.receive(frame()));
  const p=host.players[0];
  p.weapon=2;
  host.fire(p,false,{right:1});
  frame();
  p.ability='haste';p.active=1;
  host.fire(p,false,{aim:true});
  const event=host.events.at(-1);
  const data=frame();
  const bad=structuredClone(data);
  bad.events[0][11]=3;
  assert.equal(replica.receive(bad),false);
  bad.events[0][11]=2;
  bad.events[0][12]=0;
  assert.equal(replica.receive(bad),false);
  assert.ok(replica.receive(data));
  const copy=guest.events.at(-1);
  assert.equal(copy.swing,2);
  assert.equal(copy.swingMs,event.swingMs);
  assert.ok(copy.swingMs>0 && copy.swingMs<400);
});

test('guests see thrusts and track the host ladder with their own map geometry',()=>{
  const {host,guest,replica,frame}=pair();
  const p=host.players[0],q=guest.players[0];
  p.nextKit=change(change(0,2,'variant',6),2,'rune',1);
  host.spawn(p,2);
  host.fire(p,false,{right:-1});
  const data=frame(), event=data.events.find(e=>e[0]==='shot');
  assert.ok(event[12]>800);
  event[11]=2;
  assert.equal(replica.receive(data),false);
  event[11]=0;
  assert.ok(replica.receive(data));
  assert.equal(q.weapon,18);
  assert.equal(guest.events.at(-1).swing,0);
  const l=host.map.ladders[0];
  Object.assign(p,{x:l.x+l.nx*.65,y:l.base,z:l.z+l.nz*.65,yaw:Math.atan2(l.nx,l.nz)});
  for(let i=0;i<30;i++)host.walk(p,{forward:1},1/60);
  const climbing=frame();
  climbing.extra[0][10]=host.map.ladders.length;
  assert.equal(replica.receive(climbing),false);
  climbing.extra[0][10]=0;
  assert.ok(replica.receive(climbing));
  assert.equal(q.climb.ladder,guest.map.ladders[0]);
  assert.ok(Math.abs(q.climbProgress-p.climbProgress)<.001);
  host.walk(p,{forward:-1},1/60);
  assert.ok(replica.receive(frame()));
  assert.equal(q.climb,false);
});

test('guest ledge and ladder poses blend with the body through entry, hang and pull-over',()=>{
  for(const ladder of [false,true]){
    const {host,guest,replica,frame}=pair();
    const p=host.players[0],q=guest.players[0];
    p.y=0;
    assert.ok(replica.receive(frame()));
    const climb=ladder?{kind:'ladder',ladder:host.map.ladders[0]}:{kind:'grab'};
    function sample(time,progress){
      host.time=time;
      p.climb=progress===1?null:climb;
      p.climbProgress=progress===1?0:progress;
      p.grounded=!p.climb;
      p.y=progress*2;
      if(!p.climb)p.climbs++;
      assert.ok(replica.receive(frame()));
      assert.equal(q.climbProgress,p.climbProgress);
      assert.equal(!!q.climb,!!p.climb);
    }
    function pose(value){
      assert.ok(Math.abs(q.displayClimbProgress-value)<1e-6);
      assert.ok(Math.abs(q.y-value*2)<1e-6);
      if(ladder)assert.equal(q.displayClimb.ladder,guest.map.ladders[0]);
      else assert.equal(q.displayClimb,true);
    }
    sample(.066,.3);
    pose(0);
    replica.advance(.033);
    pose(.15);
    sample(.132,.6); // Early packet starts from the displayed pose.
    pose(.15);
    replica.advance(.033);
    pose(.375);
    replica.advance(.1);
    sample(.198,.6);
    replica.advance(1);
    pose(.6);
    sample(.264,1);
    assert.equal(q.climbs,1);
    replica.advance(.033);
    pose(.8);
    replica.advance(.1);
    assert.equal(q.displayClimb,false);
    assert.equal(q.displayClimbProgress,0);
    assert.equal(q.y,2);
  }
});

test('drops, same-frame attacks, respawns and long stalls clear the guest climb pose',()=>{
  for(const action of ['drop','attack','spawn','stall']){
    const {host,guest,replica,frame}=pair();
    const p=host.players[0],q=guest.players[0];
    Object.assign(p,{climb:{kind:'grab'},climbProgress:.62,grounded:false});
    assert.ok(replica.receive(frame()));
    assert.equal(q.displayClimbProgress,.62);
    host.time=action==='stall'?.4:.066;
    Object.assign(p,{climb:null,climbProgress:0,grounded:action!=='drop'});
    if(action!=='drop')p.climbs++;
    if(action==='attack'){
      p.weapon=2;
      host.fire(p,false,{right:1});
    }
    if(action==='spawn')host.spawn(p);
    assert.ok(replica.receive(frame()));
    assert.equal(q.displayClimb,false,action);
    assert.equal(q.displayClimbProgress,0,action);
    replica.advance(.033);
    assert.equal(q.displayClimb,false,action);
  }
});

test('blend movement and projectiles across frames, turning via the shortest arc', () => {
  const {host, guest, replica, frame} = pair();
  const p = host.players[1], copy = guest.players[1];
  Object.assign(p, {x: 1, yaw: 3.1, speed: 1});
  host.projectiles.push({id:1, owner:1, weapon:0, x:1, y:2, z:1, vx:30, vy:-1, vz:0, left:1});
  assert.ok(replica.receive(frame()));
  Object.assign(p, {x:1.4, yaw:-3.1, speed:5, aim:true, hp:65});
  host.time = .066;
  host.projectiles[0].x = 3;
  assert.ok(replica.receive(frame()));
  assert.equal(copy.hp, 65);
  assert.equal(copy.aim, true);
  assert.equal(copy.x, 1);
  replica.advance(.033);
  assert.equal(copy.x, 1.2);
  assert.equal(copy.speed, 3);
  assert.ok(Math.abs(copy.yaw - Math.PI) < .001);
  assert.equal(guest.projectiles[0].x, 2);
  replica.advance(.5);
  assert.equal(copy.x, 1.4);
  assert.equal(guest.projectiles[0].x, 3);
  host.projectiles.length = 0;
  host.time += .066;
  assert.ok(replica.receive(frame()));
  assert.deepEqual(guest.projectiles, []);
});

test('eliminations, respawns, and final scoreboard replace remote state', () => {
  const {host, guest, replica, frame} = pair('ffa');
  const p = host.players[0], q = host.players[1];
  assert.ok(replica.receive(frame()));
  guest.events.length = 0;
  host.hit(p, q, 5, false, q.x, 1, q.z, q.maxHp);
  assert.ok(replica.receive(frame()));
  assert.equal(guest.players[1].hp, 0);
  assert.equal(guest.players[1].respawn, 2.8);
  assert.deepEqual(guest.events.map(e => e.type), ['hit', 'kill']);
  assert.equal(guest.events[0].damage, 150);
  assert.equal(guest.events[1].streak, 1);
  host.spawn(q);
  assert.ok(replica.receive(frame()));
  assert.equal(guest.players[1].x, q.x);
  assert.equal(guest.players[1].hp, 150);
  p.x += .3;
  host.finish(0);
  assert.ok(replica.receive(frame()));
  assert.equal(guest.players[0].x, p.x);
  assert.equal(guest.players[0].bestStreak, 1);
  assert.equal(guest.over, true);
  assert.equal(guest.winner, 0);
});

test('malformed and stale frames are ignored without mutating the match', () => {
  const {host, guest, replica, frame} = pair('gun');
  const valid = frame();
  host.time += 1;
  const current = frame();
  for (const alter of [
    f => f.players.pop(), f => f.players[0][14] = Infinity,
    f => f.players[0][0] = {}, f => f.players[0][7] = WEAPONS.length,
    f => f.players[0][23] = presetCode(0),
    f => f.events[0][1] = -1, f => f.events[0][0] = 'other', f => f.events[0][2] = WEAPONS.length,
    f => f.extra[0][4].length = 6, f => f.extra[0][4].push(0), f => f.extra[0][4][10] = -1,
    f => f.extra[0][0][2] = 1.001,
    f => f.extra[0][0][f.extra[0][0].length-1] = 2.001,
    f => f.projectiles.push([500,0,WEAPONS.length,0,0,0,0,0,0,0]),
    f => f.projectiles.push([500,0,10,0,0,0,0,0,96001,0]),
    f => f.projectiles.push([500,99,0,0,0,0,0,0,0,0]), f => f.winner = 999,
  ]) {
    const bad = structuredClone(valid);
    alter(bad);
    assert.equal(replica.receive(bad), false);
    assert.equal(replica.seq, 0);
    assert.equal(guest.events.length, 0);
  }
  assert.ok(replica.receive(current));
  assert.equal(replica.receive(valid), false);
  assert.equal(replica.receive(current), false);
  assert.equal(guest.time, 1);
});

test('replicas only equip the host-approved kit when a new life begins', () => {
  const {host, guest, replica, frame} = pair();
  const source = host.players[1], display = guest.players[1];
  const first = presetCode(1), next = presetCode(5);
  host.step(1/60, {1:{kit:first, weapon:0}});
  assert.ok(replica.receive(frame()));
  assert.equal(display.kit, first);
  assert.equal(display.weapon, slotWeapon(first, 0));
  assert.deepEqual(display.passives, traits(first));
  host.step(1/60, {1:{kit:next, weapon:2}});
  assert.equal(source.nextKit, next);
  assert.ok(replica.receive(frame()));
  assert.equal(display.kit, first);
  assert.equal(display.weapon, slotWeapon(first, 2));
  host.spawn(source);
  assert.ok(replica.receive(frame()));
  assert.equal(display.kit, next);
  assert.equal(display.weapon, slotWeapon(next, startSlot(next)));
  assert.deepEqual(display.passives, traits(next));
  assert.deepEqual(guest.stats(display), host.stats(source));
});

test('invalid loadout codes and mismatched equipment cannot mutate the replica', () => {
  const {guest, replica, frame} = pair();
  const f = frame();
  for (const kit of [undefined, null, NaN, -1, 1.4, 3 << 15, 1 << 28, (1 << 27) | (1 << 21) | (1 << 24) | (1 << 10), '1', {speed:999}]) {
    f.players[0][23] = kit;
    assert.equal(replica.receive(f), false);
  }
  f.players[0][23] = 0;
  f.players[0][7] = 5;
  assert.equal(replica.receive(f), false);
  assert.equal(guest.players[0].kit, 0);
  assert.equal(replica.seq, 0);
});

test('all thirty-one Gun Game stages and the final elimination replicate in order', () => {
  const {host, guest, replica, frame} = pair('gun');
  const [p, target] = host.players;
  assert.equal(host.limit, 31);
  assert.ok(replica.receive(frame()));
  for (let weapon = 0; weapon < host.limit; weapon++) {
    assert.equal(guest.players[0].weapon, weapon);
    assert.equal(guest.players[0].kit, 0);
    host.spawn(target);
    host.hit(p, target, weapon, false, target.x, 1, target.z, target.maxHp);
    assert.ok(replica.receive(frame()));
    assert.equal(guest.events.at(-1).type, 'kill');
    assert.equal(guest.events.at(-1).weapon, weapon);
    assert.equal(guest.players[0].weaponKills[weapon], 1);
    assert.equal(guest.over, weapon === host.limit - 1);
  }
  assert.equal(guest.winner, p.id);
  assert.equal(guest.players[0].kills, WEAPONS.length);
  assert.deepEqual(guest.players[0].weaponKills, Array(WEAPONS.length).fill(1));
});

test('burn timers are optional, bounded and cleared by a legacy or idle snapshot',()=>{
  const {host,guest,replica,frame}=pair();
  const idle=frame();
  assert.ok(!('burn' in idle));
  host.players[0].burn=1.5;
  host.players[2].burn=.8214;
  const active=frame();
  assert.deepEqual(active.burn,[1500,0,821,0]);
  for(const invalid of [null,{},[],[0,0,0],Array(5).fill(0),...[-1,1501,.5,'1',null,Infinity,NaN].map(v=>[0,v,0,0])]){
    assert.equal(replica.receive({...active,burn:invalid}),false);
    assert.equal(replica.seq,0);
  }
  assert.ok(replica.receive(active));
  assert.deepEqual(guest.players.map(p=>p.burn),[1.5,0,.821,0]);
  const legacy=frame();
  delete legacy.burn;
  assert.ok(replica.receive(legacy));
  assert.ok(guest.players.every(p=>p.burn===0));
  host.players[0].hp=0;
  host.players[0].chill=2;
  assert.ok(replica.receive(frame()));
  assert.equal(guest.players[0].burn,0);
  assert.equal(guest.players[0].chill,0);
});

test('extended kits, high-speed shots and player chill survive quantization', () => {
  const {host, guest, replica, frame} = pair();
  const p = host.players[1], copy = guest.players[1];
  for (let weapon = 6; weapon < WEAPONS.length; weapon++) {
    const slot = weaponSlot(weapon);
    const variant = change(0, slot, 'variant', slotItems[slot].indexOf(weapon));
    p.nextKit = change(change(variant, slot, 'rune', 3), slot, 'charm', 3);
    host.spawn(p, slot);
    assert.equal(p.weapon, weapon);
    assert.ok(replica.receive(frame()));
    assert.equal(copy.kit, p.kit);
    assert.equal(copy.weapon, weapon);
    assert.deepEqual(guest.stats(copy), host.stats(p));
    if (weapon === 7) {
      p.pitch = Math.PI / 2;
      host.fire(p);
      assert.ok(replica.receive(frame()));
      assert.equal(guest.projectiles[0].vy, 76.8);
      assert.ok(host.advance(host.projectiles[0], .92));
      assert.ok(replica.receive(frame()));
      replica.advance(1);
      assert.ok(guest.projectiles[0].y > 65);
    }
  }
  p.chill = 1.2344;
  assert.ok(replica.receive(frame()));
  assert.equal(copy.chill, 1.234);
  p.chill = 0;
  assert.ok(replica.receive(frame()));
  assert.equal(copy.chill, 0);
});

test('paired comets retain separate identities when reordered, blended and retired', () => {
  const {host, guest, replica, frame} = pair();
  const p = host.players[2];
  p.nextKit = change(0, 1, 'variant', 3);
  host.spawn(p, 1);
  host.fire(p);
  assert.ok(replica.receive(frame()));
  assert.equal(guest.projectiles.length, 2);
  const [a, b] = guest.projectiles;
  assert.notEqual(a.id, b.id);
  assert.ok(guest.projectiles.every(s => s.owner === p.id && s.weapon === 10));
  const bad = frame();
  bad.projectiles[1][0] = a.id;
  assert.equal(replica.receive(bad), false);
  host.projectiles.reverse();
  host.projectiles[0].x = 4;
  host.projectiles[1].x = -2;
  host.time += .066;
  assert.ok(replica.receive(frame()));
  replica.advance(.1);
  assert.equal(guest.projectiles[0], b);
  assert.equal(guest.projectiles[1], a);
  assert.equal(a.x, -2);
  assert.equal(b.x, 4);
  host.projectiles.pop();
  assert.ok(replica.receive(frame()));
  assert.equal(guest.projectiles.length, 1);
  assert.equal(guest.projectiles[0], b);
});

test('input receipts echo only recent host frame IDs and malformed arrays are ignored',()=>{
  const {host,replica,frame}=pair();
  const first=frame();
  assert.equal(first.acks,undefined);
  assert.ok(replica.receive(first));
  host.step(1/60,[{}, {ack:first.seq}, {ack:9999}, {}]);
  const second=frame();
  assert.deepEqual(second.acks,[0,first.seq,0,0]);
  assert.equal(replica.receive({...second,acks:[0,1,2,9999]}),false);
  assert.equal(replica.receive({...second,acks:[0,1]}),false);
  assert.ok(replica.receive(second));
});
