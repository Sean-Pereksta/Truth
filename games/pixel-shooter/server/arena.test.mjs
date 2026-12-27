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

const start = { type: 'start' };
const vote = map => ({ type: 'vote', map });
const mode = mode => ({ type: 'mode', mode });
const teams = a => a.state().players.map(p => p.team);

test('only the lobby leader chooses a valid mode, retained until the room empties', () => {
  const a = new Arena();
  a.join('Jay'); a.join('Guest');
  assert.equal(a.state().mode, 'ffa');
  assert.deepEqual(teams(a), ['', '']);
  a.input(2, { ...mode('tdm'), id: 1 });
  for (const invalid of [1, 'other', 'TDM', ['tdm'], null]) a.input(1, mode(invalid));
  assert.equal(a.state().mode, 'ffa');
  a.input(1, mode('tdm'));
  a.join('Third');
  assert.deepEqual(teams(a), ['red', 'blue', 'red']);
  a.leave(1);
  assert.deepEqual(teams(a), ['red', 'blue']);
  a.input(2, mode('oneshot'));
  assert.deepEqual(teams(a), ['', '']);
  a.input(2, start);
  if (a.countdown) advance(a, a.countdown);
  a.input(2, mode('ffa'));
  assert.equal(a.state().mode, 'oneshot');
  a.leave(3);
  assert.deepEqual([a.phase, a.mode], ['waiting', 'oneshot']);
  a.leave(2);
  a.join('New host');
  assert.equal(a.state().mode, 'ffa');
});

test('one shot kills from full health, with individual scoring and respawn', () => {
  const a = new Arena();
  a.join('Jay'); a.join('Guest');
  a.input(1, mode('oneshot'));
  a.input(1, start);
  if (a.countdown) advance(a, a.countdown);
  const [p, q] = a.players.values();
  Object.assign(q, { x: p.x, z: p.z - 4 });
  advance(a, 1, { fire: true });
  assert.deepEqual([q.hp, q.deaths, p.hit, p.kills], [0, 1, 1, 1]);
  assert.deepEqual(a.state().scores, [0, 0]);
  advance(a, 3 * HZ, neutral);
  assert.equal(q.hp, 100);
  a.remaining = 1;
  a.step();
  assert.equal(a.winner, 'Jay');
});

test('friendly fire is blocked, late joins balance sides and points survive a change of roster', () => {
  const a = new Arena();
  a.join('Jay'); a.join('Guest'); a.join('Ally');
  a.input(1, mode('tdm'));
  a.input(1, start);
  if (a.countdown) advance(a, a.countdown);
  const [p, q, r] = a.players.values();
  Object.assign(r, { x: p.x, z: p.z - 2 });
  Object.assign(q, { x: p.x, z: p.z - 4 });
  advance(a, 9, { fire: true, team: 'blue', scores: [15, 0] });
  assert.deepEqual([r.hp, q.hp, p.hit], [100, 100, 0]);
  r.x += 2;
  advance(a, 28, { fire: true });
  assert.deepEqual([p.kills, q.deaths], [1, 1]);
  assert.deepEqual(a.state().scores, [1, 0]);
  a.join('Late joiner');
  assert.deepEqual(teams(a), ['red', 'blue', 'red', 'blue']);
  a.leave(1);
  assert.deepEqual(teams(a), ['blue', 'red', 'blue']);
  a.leave(3);
  assert.deepEqual(teams(a), ['blue', 'red']);
  assert.deepEqual(a.state().scores, [1, 0]);
  a.remaining = 1;
  a.step();
  assert.equal(a.winner, 'Red team');
  advance(a, 8 * HZ);
  assert.deepEqual([a.phase, a.mode, a.state().scores], ['waiting', 'tdm', [0, 0]]);
});

test('team rounds end at 15 combined kills or a tie on time', () => {
  const a = new Arena();
  for (let i = 1; i <= 4; i++) a.join('Player ' + i);
  a.input(1, mode('tdm'));
  a.input(1, start);
  if (a.countdown) advance(a, a.countdown);
  const [target, shooter, , ally] = a.players.values();
  a.scores[1] = ally.kills = 14;
  Object.assign(shooter, { x: -17, z: 4 });
  Object.assign(target, { x: -17, z: 0, hp: 25 });
  a.input(2, { ...neutral, fire: true });
  a.step();
  assert.deepEqual([a.phase, shooter.kills, a.state().scores, a.winner], ['finished', 1, [0, 15], 'Blue team']);
  advance(a, 8 * HZ);
  a.input(1, start);
  if (a.countdown) advance(a, a.countdown);
  advance(a, 300 * HZ);
  assert.deepEqual([a.phase, a.winner], ['finished', '']);
});

test('the first joiner starts a round with at least two seats; leaving hands off leadership', () => {
  const a = new Arena();
  const welcome = a.join('Jay');
  assert.equal(welcome.size, 40);
  assert.equal(a.state().leaderId, 1);
  a.input(1, start);
  if (a.countdown) advance(a, a.countdown);
  assert.equal(a.status().phase, 'waiting');
  a.join('Two');
  a.input(2, { ...start, leaderId: 2 });
  advance(a, HZ, { x: 1, fire: true });
  assert.deepEqual([a.phase, a.players.get(1).x, a.players.get(1).shot], ['waiting', -17, 0]);
  a.join('Three');
  a.leave(1);
  assert.equal(a.state().leaderId, 2);
  a.input(2, vote('crossdock'));
  a.input(2, start);
  if (a.countdown) advance(a, a.countdown);
  assert.equal(a.phase, 'playing');
  for (let i = 4; i <= 9; i++) assert.equal(a.join('Guest ' + i).id, i);
  assert.deepEqual(a.status(), { capacity: 8, joinable: false, phase: 'playing', players: 8 });
  assert.equal(a.join('Overflow'), null);
  const positions = new Set(a.state().players.map(p => [p.x, p.z].join()));
  assert.equal(positions.size, 8);
  a.leave(2);
  assert.equal(a.state().leaderId, 3);
  assert.equal(a.status().joinable, true);
  assert.equal(a.state().map, 'crossdock');
  for (let i = 4; i <= 9; i++) a.leave(i);
  assert.equal(a.phase, 'waiting');
  assert.equal(a.state().map, 'pier17');
  a.join('New guest');
  assert.equal(a.phase, 'waiting');
  a.input(3, start);
  if (a.countdown) advance(a, a.countdown);
  assert.equal(a.phase, 'playing');
});

test('one vote per player, majority wins, leader breaks ties, then map order', () => {
  const a = new Arena();
  for (const name of ['Jay', 'Two', 'Three', 'Four']) a.join(name);
  assert.equal(a.state().map, 'pier17');
  a.input(2, vote('yard'));
  a.input(2, vote('yard'));
  a.input(3, vote('crossdock'));
  assert.equal(a.state().map, 'crossdock');
  a.input(1, vote('yard'));
  a.input(4, vote('crossdock'));
  assert.equal(a.state().map, 'yard');
  for (const invalid of ['unknown', '', ['pier17'], null, 1]) assert.equal(a.input(1, vote(invalid)), true);
  assert.deepEqual(a.state().players.map(p => p.vote), ['yard', 'yard', 'crossdock', 'crossdock']);
  a.input(2, { ...vote('crossdock'), id: 4 });
  assert.equal(a.state().map, 'crossdock');
  a.leave(2);
  assert.equal(a.state().map, 'crossdock');
  a.input(1, { ...start, map: 'yard' });
  advance(a, 4 * HZ);
  a.input(1, vote('yard'));
  a.input(1, start);
  if (a.countdown) advance(a, a.countdown);
  assert.deepEqual([a.state().map, a.state().time], ['crossdock', 299]);
  assert.ok(a.state().players.every(p => p.vote === ''));
});

test('three selectable cargo layouts have eight unobstructed spawns and distinct cover', () => {
  for (const [id, wallX, wallZ, approachX, approachZ] of [
    ['pier17', 0, 0, 0, 4], ['crossdock', 0, 10, 0, 14], ['yard', 5, 2, 5, 7]
  ]) {
    const a = new Arena();
    const welcome = a.join('Jay');
    assert.deepEqual(welcome.maps.map(m => [m.id, m.name]),
      [['pier17', 'Pier 17'], ['crossdock', 'Cross Dock'], ['yard', 'Switchyard']]);
    assert.deepEqual(welcome.boxes, welcome.maps[0].boxes);
    for (let i = 2; i <= 8; i++) a.join('Guest ' + i);
    a.input(1, vote(id));
    a.input(1, start);
    if (a.countdown) advance(a, a.countdown);
    assert.equal(a.state().map, id);
    assert.ok(!('boxes' in a.state()) && !('maps' in a.state()));
    const map = welcome.maps.find(m => m.id === id);
    for (const box of map.boxes) {
      assert.ok(Math.abs(box.x) + box.w/2 < 20 && Math.abs(box.z) + box.d/2 < 20);
      for (const p of a.players.values())
        assert.ok(Math.abs(p.x - box.x) >= box.w/2 + .35 || Math.abs(p.z - box.z) >= box.d/2 + .35);
    }
    const [shooter, target] = a.players.values();
    const cover = map.boxes.find(b => b.x === wallX && b.z === wallZ);
    Object.assign(shooter, { x: approachX, z: approachZ });
    Object.assign(target, { x: wallX, z: wallZ - cover.d/2 - 1 });
    advance(a, HZ, { z: -1, fire: true });
    assert.equal(shooter.z, wallZ + (cover.d/2 + .35));
    assert.equal(shooter.hit, 0);
    assert.equal(target.hp, 100);
  }
});

test('local input is speed-limited, expires, collides and cannot award points', () => {
  const a = new Arena();
  a.join('Jay');
  a.join('Rival');
  a.input(1, start);
  if (a.countdown) advance(a, a.countdown);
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
  a.input(1, start);
  if (a.countdown) advance(a, a.countdown);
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
  a.input(1, start);
  if (a.countdown) advance(a, a.countdown);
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
  assert.deepEqual([p.ammo, p.reload, q.hp, q.spawn], [30, 0, 100, 3]);
  advance(a, HZ, { fire: true, pitch: Math.PI/2 });
  assert.equal(p.hit, 4);
});

test('automatic reload, victory, timed tie and intermission return to voting', () => {
  const a = new Arena();
  a.join('Jay'); a.join('Rival');
  a.input(1, vote('yard'));
  a.input(1, start);
  if (a.countdown) advance(a, a.countdown);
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
  advance(a, 8 * HZ - 1);
  assert.equal(a.phase, 'finished');
  a.input(1, start);
  if (a.countdown) advance(a, a.countdown);
  advance(a, 1);
  assert.deepEqual([a.phase, a.state().time, p.kills, q.hp], ['waiting', 300, 0, 100]);
  assert.ok(a.state().players.every(p => p.vote === ''));
  assert.equal(a.state().map, 'pier17');
  a.input(1, start);
  if (a.countdown) advance(a, a.countdown);
  advance(a, HZ * 300);
  assert.equal(a.phase, 'finished');
  assert.equal(a.winner, '');
});

test('shared countdown locks movement, weapons, damage and the match clock', () => {
  const a = new Arena();
  a.join('A'); a.join('B');
  a.input(1, start);
  const p = a.players.get(1);
  for (const remaining of [3, 2, 1]) {
    assert.equal(a.state().countdown, remaining);
    advance(a, HZ, { fire: true, weapon: 0, x: 1, jump: true });
    assert.deepEqual([p.x, p.y, p.shot, p.weapon, a.remaining], [-17, 0, 0, 1, 300 * HZ]);
  }
  assert.equal(a.state().countdown, 0);
  a.step();
  assert.equal(p.shot, 0);
  advance(a, 1, { x: 1, fire: true });
  assert.equal(p.shot, 1);
  assert.ok(p.x > -17);
});

test('sprint into a slide, crouch below a shot and keep separate magazines', () => {
  const a = new Arena();
  a.join('A'); a.join('B');
  a.input(1, start);
  advance(a, 3 * HZ);
  const [p, q] = a.players.values();
  advance(a, 6, { z: -1, sprint: true });
  assert.ok(Math.abs(p.z + .85) < .001);
  advance(a, 1, { z: -1, low: true });
  assert.ok(p.slide > 0 && p.low);
  Object.assign(q, { x: p.x, z: p.z + 3 });
  a.input(2, { ...neutral, fire: true });
  a.step();
  assert.equal(p.hp, 100);
  advance(a, 35, { low: true });
  assert.equal(p.slide, 0);
  advance(a, 1, { jump: true, weapon: 0 });
  assert.ok(p.y > 0 && !p.low);
  assert.equal(p.ammo, 12);
  advance(a, 10, { weapon: 0, fire: true });
  assert.equal(p.ammo, 11);
  advance(a, 1, { weapon: 2 });
  assert.equal(p.ammo, 30);
  advance(a, 1, { weapon: 0 });
  assert.equal(p.ammo, 11);
  advance(a, 1, { weapon: 900, low: 'false' });
  assert.equal(p.weapon, 0);
  assert.equal(p.low, false);
});

test('browser warmup waits for the current spawn and cannot stall the room indefinitely', () => {
  const a = new Arena();
  a.join('A', true); a.join('B', true);
  a.input(1, start);
  a.input(1, { ...neutral, rendered: 2 });
  a.input(2, { ...neutral, rendered: 1 });
  advance(a, 5 * HZ);
  assert.equal(a.state().preparing, true);
  assert.equal(a.state().countdown, 3);
  a.input(2, { ...neutral, rendered: 2 });
  advance(a, HZ);
  assert.equal(a.state().preparing, false);
  assert.equal(a.state().countdown, 2);
  a.leave(2);
  a.join('C', true);
  a.input(1, start);
  advance(a, 23 * HZ);
  assert.equal(a.state().countdown, 0);
  assert.equal(a.remaining, 300 * HZ);
});
