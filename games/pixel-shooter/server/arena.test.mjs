import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Arena, HZ } from './arena.mjs';

const neutral = { type: 'input', x: 0, z: 0, yaw: 0, pitch: 0 };
function advance(arena, ticks, input) {
  for (let i = 0; i < ticks; i++) {
    if (input && i % 2 === 0) assert.equal(arena.input(1, { ...neutral, ...input }), true);
    arena.step();
  }
}

test('lobby starts at two, fills to eight, resets after exits', () => {
  const a = new Arena();
  const welcome = a.join('Jay');
  assert.equal(welcome.size, 40);
  assert.equal(a.status().phase, 'waiting');
  for (let i = 2; i <= 8; i++) assert.equal(a.join('Guest ' + i).id, i);
  assert.deepEqual(a.status(), { capacity: 8, joinable: false, phase: 'playing', players: 8 });
  assert.equal(a.join('Overflow'), null);
  const positions = new Set(a.state().players.map(p => [p.x, p.z].join()));
  assert.equal(positions.size, 8);
  a.leave(8);
  assert.equal(a.status().joinable, true);
  for (let i = 2; i <= 7; i++) a.leave(i);
  assert.equal(a.phase, 'waiting');
  assert.equal(a.join('New guest').id, 9);
  assert.equal(a.phase, 'playing');
});

test('local input is speed-limited, expires, collides and cannot award points', () => {
  const a = new Arena();
  a.join('Jay');
  const p = a.players.get(1);
  assert.equal(a.input(1, { ...neutral, yaw: Infinity }), false);
  assert.equal(a.input(1, { ...neutral, x: 999 }), false);
  assert.equal(a.input(1, { ...neutral, x: -1, z: -1, seq: 30, kills: 15, hp: 1 }), true);
  advance(a, HZ);
  assert.ok(Math.abs(Math.hypot(p.x + 17, p.z) - 1.5) < 1e-6);
  assert.deepEqual([p.seq, p.kills, p.hp], [30, 0, 100]);
  advance(a, HZ, { x: -1 });
  assert.equal(p.x, -19.65);
  p.z = 0;
  advance(a, HZ * 3, { z: -1, yaw: -Math.PI/2 });
  assert.equal(p.x, -9.35);
  advance(a, HZ, { z: -1 });
  assert.equal(p.z.toFixed(1), '-6.0');
  assert.equal(p.x, -9.35);
});

test('duplicate names are distinct and a coalesced tap still fires once', () => {
  const a = new Arena();
  a.join('Jay'); a.join('Jay'); a.join('Jay');
  assert.deepEqual(a.state().players.map(p => p.name), ['Jay', 'Jay #2', 'Jay #3']);
  a.input(1, { ...neutral, fire: true });
  a.input(1, { ...neutral, fire: false });
  advance(a, 30);
  assert.equal(a.state().players[0].shot, 1);
  a.input(1, { ...neutral, reload: true });
  a.input(1, { ...neutral, reload: false });
  advance(a, 1);
  assert.equal(a.state().players[0].reload, 1.8);
});

test('cover blocks hits, low crates allow clear shots, nearest living player takes damage', () => {
  const a = new Arena();
  a.join('Jay'); a.join('Two'); a.join('Three');
  const [p, q, r] = a.players.values();
  Object.assign(q, { x: 5, z: 0 });
  Object.assign(r, { x: 6, z: 0 });
  const input = { yaw: -Math.PI/2, fire: true };
  advance(a, 20, input);
  assert.equal(p.shot, 3);
  assert.equal(p.hit, 0);
  Object.assign(q, { x: -5, z: 0 });
  Object.assign(r, { x: -4, z: 0 });
  advance(a, 35, input);
  assert.deepEqual([p.hit, p.kills, q.deaths, q.hp, r.hp], [4, 1, 1, 0, 100]);
  assert.equal(a.state().players[1].respawn, 3);
  advance(a, HZ * 3, { reload: true });
  assert.deepEqual([p.ammo, p.reload, q.hp, q.spawn], [30, 0, 100, 2]);
  advance(a, HZ, { fire: true, pitch: Math.PI/2 });
  assert.equal(p.hit, 4);
});

test('automatic reload, victory, timed tie and intermission restart', () => {
  const a = new Arena();
  a.join('Jay'); a.join('Rival');
  const [p, q] = a.players.values();
  advance(a, 262, { fire: true, pitch: 1 });
  assert.deepEqual([p.ammo, p.shot, a.state().players[0].reload], [0, 30, 1.8]);
  advance(a, 108, neutral);
  assert.equal(p.ammo, 30);
  Object.assign(q, { x: p.x, z: p.z - 2, hp: 25 });
  p.kills = 14;
  advance(a, 1, { fire: true });
  assert.equal(a.state().winner, 'Jay');
  assert.equal(a.phase, 'finished');
  assert.equal(a.status().joinable, false);
  advance(a, 8 * HZ);
  assert.deepEqual([a.phase, a.state().time, p.kills, q.hp], ['playing', 300, 0, 100]);
  advance(a, HZ * 300);
  assert.equal(a.phase, 'finished');
  assert.equal(a.winner, '');
});
