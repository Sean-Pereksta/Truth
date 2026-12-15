import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { Party } from './party.js';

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
  assert.deepEqual(host.roster, [{id: 0, name: 'Host'}, {id: 1, name: 'A'}, {id: 2, name: 'B'}]);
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
    right: -23, forward: 10, fire: true, sprint: 12, weapon: 5, yaw: Infinity, pitch: NaN, hp: 999
  }});
  await delay(0);
  assert.equal(host.inputs[0], undefined);
  assert.deepEqual(host.inputs[1], {
    right: -1, forward: 1, fire: true, sprint: false, weapon: 0, yaw: 0, pitch: 0, aim: false,
    jump: false, assist: false,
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

test('guest inputs drive only that fighter and a bot takes back a vacated seat', async t => {
  const {Match} = await import('./match.js');
  const {getMap} = await import('./maps.js');
  const make = room(t);
  const host = make(), guest = make();
  await guest.join('Visitor', await host.host('Owner'));
  const settings = {mode: 'team', count: 4, seed: 95};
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
