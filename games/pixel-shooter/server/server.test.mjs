import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from '../../acorn-rally/server/vendor/ws/wrapper.mjs';
import { start } from './manager-adapter.mjs';

async function client(t, host, options = {}) {
  const socket = new WebSocket(host.origin.replace('http:', 'ws:') + '/ws', { origin: host.origin, ...options });
  t.after(() => socket.terminate());
  await once(socket, 'open');
  return socket;
}

async function read(socket, matches) {
  const signal = AbortSignal.timeout(5500);
  for (;;) {
    const [data] = await once(socket, 'message', { signal });
    const packet = JSON.parse(data.toString());
    if (matches(packet)) return packet;
  }
}

async function seat(t, host, name) {
  const socket = await client(t, host);
  socket.send(JSON.stringify({ type: 'join', name }));
  const welcome = await read(socket, p => p.type === 'welcome');
  assert.ok(welcome.boxes.length && welcome.size === 40);
  assert.deepEqual(welcome.maps.map(m => m.id), ['pier17', 'crossdock', 'yard']);
  return socket;
}

test('HTTP serves only public export files with correct MIME types', async t => {
  const packRoot = await mkdtemp(join(tmpdir(), 'pixel-pack-'));
  const game = join(packRoot, 'game');
  await mkdir(game);
  await writeFile(join(game, 'index.html'), 'Pixel Shooter');
  await writeFile(join(game, 'play.wasm'), 'wasm');
  await writeFile(join(game, 'play.pck'), 'pack');
  await writeFile(join(packRoot, 'private.js'), 'outside');
  const host = await start({ packRoot });
  t.after(async () => {
    await host.close();
    await rm(packRoot, { recursive: true });
  });
  assert.match(host.origin, /^http:\/\/127\.0\.0\.1:\d+$/);
  assert.equal(host.joinPath(), '/index.html?server=1');
  assert.equal(await (await fetch(host.origin + host.joinPath() + '&name=Jay')).text(), 'Pixel Shooter');
  const wasm = await fetch(host.origin + '/play.wasm', { method: 'HEAD' });
  assert.equal(wasm.headers.get('content-type'), 'application/wasm');
  assert.equal(wasm.headers.get('content-length'), '4');
  assert.equal(await (await fetch(host.origin + '/play.pck')).text(), 'pack');
  for (const path of ['/private.js', '/..%2fprivate.js', '/server/server.mjs', '/.env'])
    assert.equal((await fetch(host.origin + path)).status, 404);
  assert.equal((await fetch(host.origin + '/', { method: 'POST' })).status, 405);
});

test('two clients share match state and movement while diagnostics stay count-only', async t => {
  const stop = new AbortController();
  const host = await start({ signal: stop.signal });
  t.after(() => host.close());
  const jay = await seat(t, host, 'Jay');
  const guest = await seat(t, host, '[Guest]\u202e');
  guest.send(JSON.stringify({ type: 'start' }));
  guest.send(JSON.stringify({ type: 'vote', map: 'invalid' }));
  guest.send(JSON.stringify({ type: 'vote', map: 'yard' }));
  const lobby = await read(jay, p => p.map === 'yard');
  assert.equal(lobby.phase, 'waiting');
  assert.equal(lobby.leaderId, 1);
  assert.equal(lobby.players[1].vote, 'yard');
  assert.deepEqual(host.getRoster().map(p => p.host), [true, false]);
  jay.send(JSON.stringify({ type: 'start' }));
  const playing = await read(guest, p => p.phase === 'playing');
  assert.equal(playing.map, 'yard');
  const status = await (await fetch(host.origin + '/health')).json();
  assert.deepEqual(status, { phase: 'playing', capacity: 8, players: 2, joinable: true });
  assert.deepEqual(host.getRoster().map(p => p.name), ['Jay', 'Guest']);
  await read(guest, p => p.phase === 'playing' && p.countdown === 0);
  jay.send(JSON.stringify({ type: 'input', seq: 72, x: 1, z: 0, yaw: 0, pitch: 0, fire: true }));
  jay.send(JSON.stringify({ type: 'input', seq: 73, x: 1, z: 0, yaw: 0, pitch: 0, fire: false }));
  const state = await read(guest, p => p.players?.[0].seq === 73);
  assert.equal(state.players[0].shot, 1);
  assert.ok(state.players[0].x > -17);
  jay.close();
  const waiting = await read(guest, p => p.phase === 'waiting');
  assert.equal(waiting.leaderId, 2);
  assert.equal(waiting.players[0].vote, '');
  assert.equal(host.getRoster()[0].host, true);
  assert.equal(host.getStatus().players, 1);
  const closed = once(guest, 'close');
  stop.abort();
  await closed;
  await host.close();
});

test('loading peers get fewer snapshots until controls resume', async t => {
  const host = await start();
  t.after(() => host.close());
  const leader = await seat(t, host, 'Leader');
  const loading = await seat(t, host, 'Loading');
  leader.send(JSON.stringify({type:'start'}));
  await read(loading, p => p.phase === 'playing');
  const send = () => leader.send(JSON.stringify({type:'input', seq:1, x:0, z:0, yaw:0, pitch:0}));
  const timer = setInterval(send, 100);
  t.after(() => clearInterval(timer));
  await new Promise(resolve => setTimeout(resolve, 700));
  let fast = 0, slow = 0;
  leader.on('message', () => fast++);
  loading.on('message', () => slow++);
  await new Promise(resolve => setTimeout(resolve, 800));
  assert.ok(slow > 0 && fast > slow * 2);
  await read(loading, p => p.countdown === 0);
  loading.send(JSON.stringify({type:'input', seq:2, x:0, z:0, yaw:0, pitch:0}));
  await read(loading, p => p.players[1].seq === 2);
  slow = 0;
  await new Promise(resolve => setTimeout(resolve, 300));
  assert.ok(slow >= 3);
});

test('all clients see the leader-selected mode and teams, including late arrivals', async t => {
  const host = await start();
  t.after(() => host.close());
  const jay = await seat(t, host, 'Jay');
  const guest = await seat(t, host, 'Guest');
  guest.send(JSON.stringify({ type: 'mode', mode: 'oneshot' }));
  guest.send(JSON.stringify({ type: 'vote', map: 'crossdock' }));
  const lobby = await read(jay, p => p.map === 'crossdock');
  assert.equal(lobby.mode, 'ffa');
  jay.send(JSON.stringify({ type: 'mode', mode: 'tdm' }));
  const teams = await read(guest, p => p.mode === 'tdm');
  assert.deepEqual(teams.players.map(p => p.team), ['red', 'blue']);
  jay.send(JSON.stringify({ type: 'start' }));
  jay.send(JSON.stringify({ type: 'mode', mode: 'ffa' }));
  await read(guest, p => p.phase === 'playing');
  const late = await seat(t, host, 'Third');
  const playing = await read(late, p => p.phase === 'playing');
  assert.equal(playing.mode, 'tdm');
  assert.deepEqual(playing.scores, [0, 0]);
  assert.deepEqual(playing.players.map(p => p.team), ['red', 'blue', 'red']);
  guest.close();
  const balanced = await read(jay, p => p.players?.length === 2 && p.players[1].name === 'Third');
  assert.deepEqual(balanced.players.map(p => p.team), ['red', 'blue']);
  assert.equal(balanced.phase, 'playing');
});

test('only a matching WebSocket pong reports a private player latency sample', async t => {
  const host = await start();
  t.after(() => host.close());
  const peer = await client(t, host, { autoPong: false });
  const probe = once(peer, 'ping', { signal: AbortSignal.timeout(2000) });
  peer.send(JSON.stringify({ type: 'join', name: 'Jay' }));
  const [token] = await probe;
  peer.pong('unrelated');
  await read(peer, p => p.type === 'state');
  assert.ok(!('rttMs' in host.getRoster()[0]));
  peer.pong(token);
  const state = await read(peer, p => p.type === 'state');
  const [sample] = host.getRoster();
  assert.ok(Number.isFinite(sample.rttMs) && sample.rttMs >= 0);
  assert.ok(Number.isFinite(sample.latencyAgeMs) && sample.latencyAgeMs >= 0);
  assert.doesNotMatch(JSON.stringify(state), /rttMs|latencyAgeMs/);
  assert.doesNotMatch(JSON.stringify(host.getStatus()), /rttMs|latencyAgeMs/);
  peer.pong(token);
  await read(peer, p => p.type === 'state');
  assert.equal(host.getRoster()[0].rttMs, sample.rttMs);
});

test('invalid inputs, cross-origin sockets and excess players are refused', async t => {
  const host = await start();
  t.after(() => host.close());
  const foreign = new WebSocket(host.origin.replace('http:', 'ws:') + '/ws', { origin: 'https://example.org' });
  const [error] = await once(foreign, 'error');
  assert.match(error.message, /403/);
  const invalid = await client(t, host);
  invalid.send('{');
  assert.equal((await read(invalid, () => true)).type, 'error');
  for (let i = 1; i <= 8; i++) await seat(t, host, 'Player ' + i);
  assert.equal(host.getStatus().joinable, false);
  const late = await client(t, host);
  late.send(JSON.stringify({ type: 'join', name: 'Overflow' }));
  assert.match((await read(late, () => true)).message, /full/);
  assert.equal(host.getStatus().players, 8);
});
