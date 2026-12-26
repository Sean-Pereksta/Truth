import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { Party } from './party.js';
import { change, presetCode, slotWeapon } from './loadouts.js';

// Simulate PeerJS connection events and structured messages without contacting
// the CDN or a public signaling service. Test both ends through the real API.
class Link extends EventEmitter {
  dataChannel = {bufferedAmount: 0};
  open = false;
  send(message) {
    const data = structuredClone(message);
    queueMicrotask(() => this.remote.open && this.remote.emit('data', data));
  }
  close(options) {
    if (options?.flush) return queueMicrotask(() => this.close());
    if (!this.open) return;
    this.open = false;
    this.emit('close');
    this.remote.close();
  }
}

class LocalPeer extends EventEmitter {
  static peers = new Map();
  links = [];
  constructor(id = crypto.randomUUID()) {
    super();
    this.id = id;
    LocalPeer.peers.set(id, this);
    queueMicrotask(() => this.emit('open', id));
  }
  connect(id, {metadata}) {
    const host = LocalPeer.peers.get(id);
    const out = new Link();
    if (!host) {
      queueMicrotask(() => this.emit('error', {type: 'peer-unavailable'}));
      return out;
    }
    const incoming = new Link();
    incoming.metadata = metadata;
    this.links.push(out);
    host.links.push(incoming);
    out.remote = incoming;
    incoming.remote = out;
    queueMicrotask(() => {
      host.emit('connection', incoming);
      out.open = incoming.open = true;
      out.emit('open');
      incoming.emit('open');
    });
    return out;
  }
  destroy() {
    LocalPeer.peers.delete(this.id);
    for (const link of this.links) link.close();
    this.emit('close');
  }
}

function room(t) {
  const previous = globalThis.Peer;
  globalThis.Peer = LocalPeer;
  const parties = [];
  t.after(() => {
    for (const p of parties) p.close();
    globalThis.Peer = previous;
    assert.equal(LocalPeer.peers.size, 0);
  });
  return () => {
    const party = new Party(msg => party.events.push(msg));
    parties.push(party);
    party.events = [];
    return party;
  };
}

test('party invitations, match transitions, stable IDs and disconnects', async t => {
  const make = room(t);
  const host = make(), a = make(), b = make();
  const code = await host.host('Host');
  assert.match(code, /^[A-Z2-9]{6}$/);
  await a.join('A', code.toLowerCase());
  await b.join(' <B> ', code);
  assert.deepEqual(host.roster, [{id: 0, name: 'Host', kit: 0}, {id: 1, name: 'A', kit: 0}, {id: 2, name: 'B', kit: 0}]);
  assert.deepEqual(a.roster, b.roster);
  const settings = {mode: 'hill', count: 4};
  host.start(settings);
  const snapshot = {time: 1, scores: [9, 8]};
  host.sendFrame(snapshot);
  await delay(0);
  assert.deepEqual(b.events.slice(-2), [{type: 'start', settings}, {type: 'frame', snapshot}]);
  assert.ok(host.events.every(m => m.type === 'roster'));
  await assert.rejects(make().join('Late', code), /progress/);
  a.sendInput({fire: true});
  await delay(0);
  assert.equal(host.inputs[1].fire, true);
  a.close();
  await delay(0);
  assert.equal(host.inputs[1], undefined);
  assert.equal(b.id, 2);
  assert.deepEqual(b.roster.map(p => p.id), [0, 2]);
  host.menu();
  await delay(0);
  assert.equal(b.events.at(-1).type, 'menu');
  assert.equal(b.id, 1);
  host.start(settings);
  await delay(0);
  b.sendInput({jump: true});
  await delay(0);
  assert.equal(host.inputs[1].jump, true);
  host.close();
  assert.equal(b.events.at(-1).type, 'closed');
});

test('input identity, clamping, congestion, round isolation and expiration', async t => {
  const make = room(t);
  const host = make(), user = make();
  await user.join('A', await host.host('Host'));
  host.start({count: 6});
  await delay(0);
  user.link.send({type: 'input', round: 1, id: 0, input: {
    right: -23, forward: 10, fire: true, sprint: 12, weapon: 5, yaw: Infinity, pitch: NaN, hp: 999,
    assist: true, kit: {damage: 9000}, stats: {speed: 400}
  }});
  await delay(0);
  assert.equal(host.inputs[0], undefined);
  assert.deepEqual(host.inputs[1], {
    right: -1, forward: 1, fire: true, sprint: false, weapon: 0, yaw: 0, pitch: 0, aim: false,
    jump: false,
  });
  user.link.dataChannel.bufferedAmount = 88000;
  user.link.remote.dataChannel.bufferedAmount = 88000;
  user.sendInput({jump: true});
  host.sendFrame({time: 10});
  host.sendFrame({time: 11, over: true});
  await delay(0);
  assert.equal(host.inputs[1].jump, false);
  assert.deepEqual(user.events.filter(e => e.type === 'frame').map(e => e.snapshot.time), [11]);
  await delay(500);
  assert.equal(host.inputs[1], undefined);
  host.menu();
  host.start({count: 4});
  user.link.send({type: 'input', round: 1, input: {fire: true}});
  await delay(0);
  assert.deepEqual(host.inputs, {});
});

test('loadouts follow their own seats across roster changes and rematches', async t => {
  const make = room(t);
  const host = make(), a = make(), b = make();
  host.setKit(presetCode(0));
  b.setKit(presetCode(1));
  const code = await host.host('Host');
  await a.join('Visitor', code);
  await b.join('Racer', code);
  await delay(0);
  const kits = room => room.roster.map(member => member.kit);
  assert.deepEqual(kits(host), [presetCode(0), 0, presetCode(1)]);
  assert.deepEqual(kits(a), kits(host));
  host.setKit(presetCode(2));
  a.setKit(presetCode(3));
  b.setKit(presetCode(4));
  await delay(0);
  assert.deepEqual(kits(host), [presetCode(2), presetCode(3), presetCode(4)]);
  assert.deepEqual(kits(a), kits(host));
  assert.deepEqual(kits(b), kits(host));
  const published = host.events.length;
  host.setKit(presetCode(2));
  a.setKit(presetCode(3));
  a.link.send({type: 'kit', kit: presetCode(3)});
  for (const kit of [null, '12', 1.5, -1, 2**40, {damage:9999}]) {
    a.link.send({type: 'kit', kit, id:0});
  }
  await delay(0);
  assert.equal(host.events.length, published);
  a.link.send({type: 'kit', kit: presetCode(5), id:0});
  await delay(0);
  assert.deepEqual(kits(host), [presetCode(2), presetCode(5), presetCode(4)]);
  host.start({count:4});
  await delay(0);
  b.setKit(presetCode(3));
  b.sendInput({weapon:2, kit:presetCode(3), stats:{regenRate:500}, assist:true});
  await delay(0);
  assert.equal(host.inputs[b.id].kit, presetCode(3));
  assert.equal(host.inputs[b.id].weapon, 2);
  assert.ok(!('stats' in host.inputs[b.id]) && !('assist' in host.inputs[b.id]));
  a.close();
  host.menu();
  host.start({count:4});
  await delay(0);
  assert.equal(b.id, 1);
  assert.deepEqual(kits(host), [presetCode(2), presetCode(3)]);
  assert.deepEqual(kits(b), kits(host));
});

test('reject bad codes, unavailable rooms, and excess guests', async t => {
  const make = room(t);
  await assert.rejects(make().join('A', 'oops'), /six/);
  await assert.rejects(make().join('A', 'ABCDEF'), /not found/);
  const host = make();
  const code = await host.host('Host');
  for (let i = 1; i < 8; i++) await make().join('P' + i, code);
  await assert.rejects(make().join('Extra', code), /full/);
  assert.throws(() => host.start({count: 4}), /slots/);
  assert.equal(host.roster.length, 8);
});

test('Crystal Siege preserves side changes through congestion and clears stale controls',async t=>{
  const make=room(t), host=make(), guest=make();
  await guest.join('Visitor',await host.host('Owner'));
  host.start({mode:'siege',map:'greenwood',count:2});
  const send=(round,intermission)=>host.sendFrame({crystals:[],state:{round,intermission}});
  send(1,0);
  await delay(0);
  guest.sendInput({fire:true});
  await delay(0);
  assert.equal(host.inputs[1].fire,true);
  guest.link.remote.dataChannel.bufferedAmount=88000;
  send(1,0);
  send(1,3);
  send(1,2);
  send(2,0);
  await delay(0);
  assert.deepEqual(guest.events.filter(e=>e.type==='frame').map(e=>e.snapshot.state),[
    {round:1,intermission:0},{round:1,intermission:3},{round:2,intermission:0}
  ]);
  assert.deepEqual(host.inputs,{});
  assert.equal(guest.id,1);
  guest.sendInput({jump:true});
  await delay(0);
  assert.equal(host.inputs[1].jump,true);
});

test('an older room version cannot silently accept an incompatible snapshot layout', async t => {
  const make = room(t);
  const legacy = new LocalPeer('stonefall-v10-ABCDEF');
  try {
    await assert.rejects(make().join('Guest', 'ABCDEF'), /same game version/);
    assert.equal(legacy.links.length, 0);
  } finally {
    legacy.destroy();
  }
});

test('private rooms keep extended kit bits and accept only family slots from guests', async t => {
  const make = room(t), host = make(), guest = make();
  const sun = change(0, 0, 'variant', 2);
  const frost = change(sun, 0, 'variant', 3);
  const comets = change(frost, 1, 'variant', 3);
  const kit = change(change(comets, 0, 'variant', 5), 2, 'variant', 2);
  assert.deepEqual([0, 1, 2].map(i => slotWeapon(kit, i)), [15, 10, 8]);
  host.setKit(sun);
  guest.setKit(kit);
  await guest.join('Visitor', await host.host('Owner'));
  assert.deepEqual(guest.roster.map(p => p.kit), [sun, kit]);
  assert.deepEqual(host.roster, guest.roster);
  guest.link.send({type: 'kit', kit: 1 << 28});
  guest.link.send({type: 'kit', kit: kit | (1 << 24) | (1 << 10) | (1 << 27)});
  await delay(0);
  assert.equal(host.roster[guest.id].kit, kit);
  host.start({count: 2, mode: 'team'});
  await delay(0);
  guest.sendInput({weapon: 1, kit});
  await delay(0);
  assert.equal(host.inputs[guest.id].kit, kit);
  assert.equal(host.inputs[guest.id].weapon, 1);
  guest.link.send({type: 'input', round: host.round, input: {weapon: 10, kit: 1 << 28}});
  await delay(0);
  assert.equal(host.inputs[guest.id].weapon, 0);
  assert.ok(!('kit' in host.inputs[guest.id]));
  host.menu();
  await delay(0);
  assert.equal(guest.roster[guest.id].kit, kit);
});

test('guest inputs drive only that fighter and a bot takes back a vacated seat', async t => {
  const {Match} = await import('./match.js');
  const {getMap} = await import('./maps.js');
  const make = room(t);
  const host = make(), guest = make();
  await guest.join('Visitor', await host.host('Owner'));
  const settings = {mode: 'team', count: 4, humans: host.roster.length, seed: 95};
  host.start(settings);
  const game = new Match({...settings, map: getMap('citadel')});
  await delay(0);
  guest.sendInput({fire: true, weapon: 1, jump: true, pitch: 0.2, yaw: 2.2});
  await delay(0);
  game.step(1/60, host.inputs);
  const visitor = game.players[guest.id];
  assert.equal(visitor.yaw, 2.2);
  assert.ok(visitor.y > 0);
  assert.equal(game.players[0].y, 0);
  assert.ok(game.events.some(e => e.type === 'shot' && e.by === guest.id && e.weapon === 1));
  host.sendFrame({events: game.events, scores: game.scores});
  await delay(0);
  assert.deepEqual(guest.events.at(-1).snapshot.events, game.events);
  guest.close();
  for (let i = 0; i < 60; i++) game.step(1/60, host.inputs);
  assert.notEqual(visitor.yaw, 2.2);
});

test('co-op rematch reassigns a disconnected seat before starting, keeping validated builds',async t=>{
  const make=room(t),host=make(),a=make(),b=make();
  const code=await host.host('Host');
  b.setKit(presetCode(1),{perk:'goat',ability:'ward',armor:2,warrior:33,damage:300});
  await a.join('A',code);await b.join('B',code);
  assert.equal(host.roster[2].build.perk,'goat');
  assert.equal(host.roster[2].build.warrior,0);
  assert.ok(!('damage' in host.roster[2].build));
  host.start({mode:'zombies',count:3});await delay(0);
  a.close();await delay(0);
  host.start({mode:'zombies',count:2});await delay(0);
  assert.equal(b.id,1);assert.equal(b.roster[1].build.ability,'ward');
  b.sendInput({guard:true,use:true,crouch:true,ability:true,build:{perk:'fake',speed:99}});
  await delay(0);
  assert.ok(host.inputs[1].guard&&host.inputs[1].use&&host.inputs[1].crouch&&host.inputs[1].ability);
  assert.equal(host.inputs[1].build.perk,'');
  assert.ok(!('speed' in host.inputs[1].build));
});
