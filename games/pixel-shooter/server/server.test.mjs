import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from '../../acorn-rally/server/vendor/ws/wrapper.mjs';
import { start } from './manager-adapter.mjs';

async function client(t, host) {
  const socket = new WebSocket(host.origin.replace('http:', 'ws:') + '/ws', { origin: host.origin });
  t.after(() => socket.terminate());
  await once(socket, 'open');
  return socket;
}

async function read(socket, matches) {
  for (;;) {
    const [data] = await once(socket, 'message', { signal: AbortSignal.timeout(2000) });
    const packet = JSON.parse(data.toString());
    if (matches(packet)) return packet;
  }
}

async function seat(t, host, name) {
  const socket = await client(t, host);
  socket.send(JSON.stringify({ type: 'join', name }));
  const welcome = await read(socket, p => p.type === 'welcome');
  assert.ok(welcome.boxes.length && welcome.size === 40);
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
  const status = await (await fetch(host.origin + '/health')).json();
  assert.deepEqual(status, { phase: 'playing', capacity: 8, players: 2, joinable: true });
  assert.deepEqual(host.getRoster().map(p => p.name), ['Jay', 'Guest']);
  jay.send(JSON.stringify({ type: 'input', seq: 72, x: 1, z: 0, yaw: 0, pitch: 0, fire: true }));
  const state = await read(guest, p => p.players?.[0].seq === 72);
  assert.equal(state.players[0].shot, 1);
  assert.ok(state.players[0].x > -17);
  guest.close();
  await read(jay, p => p.phase === 'waiting');
  assert.equal(host.getStatus().players, 1);
  const closed = once(jay, 'close');
  stop.abort();
  await closed;
  await host.close();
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
