// The host owns the map, clock, weapons, damage and scores. Guests send only
// local-space movement and aim. Coordinates follow Godot (+Y up, -Z forward).
export const HZ = 60;
const CAPACITY = 8, ROUND = 300 * HZ, INTERMISSION = 8 * HZ;
const SIZE = 40, RADIUS = 0.35, EDGE = SIZE / 2 - RADIUS;
const MAGAZINE = 30, RELOAD = Math.round(1.8 * HZ), RESPAWN = 3 * HZ;
const boxes = [{ x: 0, z: 0, w: 6.5, d: 2.65, h: 2.9 }];
const spawns = [];
for (const sx of [-1, 1]) {
  spawns.push([sx * 17, 0], [0, sx * 17]);
  boxes.push({ x: sx * 8, z: 0, w: 2, d: 2, h: 1.31 });
  for (const sz of [-1, 1]) {
    spawns.push([sx * 17, sz * 17]);
    boxes.push(
      { x: sx * 6, z: sz * 6, w: 2, d: 2, h: 2.62 },
      { x: sx * 13, z: sz * 6, w: 2.65, d: 6.5, h: 2.9 },
      { x: sx * 7, z: sz * 13, w: 6.5, d: 2.65, h: 2.9 }
    );
  }
}

const walls = boxes.map(b => ({ left: b.x - (b.w/2 + RADIUS), right: b.x + (b.w/2 + RADIUS),
  back: b.z - (b.d/2 + RADIUS), front: b.z + (b.d/2 + RADIUS) }));
function inside(p, wall) {
  return p.x > wall.left && p.x < wall.right && p.z > wall.back && p.z < wall.front;
}

function move(p, input) {
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  const step = 6 / HZ / Math.max(1, Math.hypot(input.x, input.z));
  const dx = (c * input.x + s * input.z) * step;
  const dz = (c * input.z - s * input.x) * step;
  // Resolve each axis independently so a runner can slide along a wall.
  p.x = Math.max(-EDGE, Math.min(EDGE, p.x + dx));
  for (const wall of walls) if (inside(p, wall)) p.x = dx > 0 ? wall.left : wall.right;
  p.z = Math.max(-EDGE, Math.min(EDGE, p.z + dz));
  for (const wall of walls) if (inside(p, wall)) p.z = dz > 0 ? wall.back : wall.front;
}

// First positive distance where the ray intersects all three slabs.
function rayDistance(origin, direction, x, z, w, d, h) {
  let near = 0, far = Infinity;
  const lower = [x - w/2, 0, z - d/2], upper = [x + w/2, h, z + d/2];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(direction[i]) < 1e-9) {
      if (origin[i] < lower[i] || origin[i] > upper[i]) return Infinity;
      continue;
    }
    const a = (lower[i] - origin[i]) / direction[i];
    const b = (upper[i] - origin[i]) / direction[i];
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
    if (near > far) return Infinity;
  }
  return near;
}

function fire(p, players) {
  p.shot++;
  p.cooldown = Math.ceil(0.14 * HZ);
  if (--p.ammo === 0) p.reload = RELOAD;
  const origin = [p.x, 1.6, p.z], horizontal = Math.cos(p.pitch);
  const direction = [-Math.sin(p.yaw) * horizontal, Math.sin(p.pitch), -Math.cos(p.yaw) * horizontal];
  let best = Infinity, target;
  for (const b of boxes)
    best = Math.min(best, rayDistance(origin, direction, b.x, b.z, b.w, b.d, b.h));
  for (const other of players) {
    if (other === p || !other.hp) continue;
    const distance = rayDistance(origin, direction, other.x, other.z, 2 * RADIUS, 2 * RADIUS, 1.8);
    if (distance < best) { target = other; best = distance; }
  }
  if (target) {
    p.hit++;
    target.hp -= 25;
    if (!target.hp) {
      target.deaths++;
      target.respawn = RESPAWN;
      target.reload = 0;
      p.kills++;
    }
  }
}

const round = value => Math.round(value * 10000) / 10000;

export class Arena {
  players = new Map();
  nextId = 1;
  phase = 'waiting';
  remaining = ROUND;
  winner = '';

  status() {
    return { phase: this.phase, capacity: CAPACITY, players: this.players.size,
      joinable: this.phase !== 'finished' && this.players.size < CAPACITY };
  }

  join(name) {
    if (!this.status().joinable) return null;
    const id = this.nextId++;
    const clean = typeof name === 'string' ? name.replace(/[\p{Cc}\p{Cf}\p{Cs}<>\[\]]/gu, '').trim() : '';
    const base = [...clean].slice(0, 24).join('') || 'Player ' + id;
    // The scoreboard and winner banner identify players by display name.
    const taken = new Set([...this.players.values()].map(p => p.name.toLowerCase()));
    let display = base;
    for (let n = 2; taken.has(display.toLowerCase()); n++) display = base + ' #' + n;
    const p = { id, name: display,
      shot: 0, hit: 0, seq: 0, spawn: 0, kills: 0, deaths: 0 };
    this.players.set(id, p);
    if (this.players.size === 2) this.reset();
    else this.spawn(p);
    return { type: 'welcome', id, size: SIZE, boxes };
  }

  leave(id) {
    if (this.players.delete(id) && this.players.size < 2) this.reset();
  }

  spawn(p) {
    // Maximize separation from living players, including on mid-round joins.
    const others = [...this.players.values()].filter(other => other !== p && other.hp);
    let best = -1;
    for (const [x, z] of spawns) {
      const nearest = Math.min(...others.map(o => (o.x - x)**2 + (o.z - z)**2));
      if (nearest > best) { p.x = x; p.z = z; best = nearest; }
    }
    Object.assign(p, { hp: 100, yaw: Math.atan2(p.x, p.z), pitch: 0, spawn: p.spawn + 1,
      ammo: MAGAZINE, respawn: 0, reload: 0, cooldown: 0, input: null, tap: false, reloadTap: false });
  }

  reset() {
    this.phase = this.players.size >= 2 ? 'playing' : 'waiting';
    this.remaining = ROUND;
    this.winner = '';
    for (const p of this.players.values()) p.hp = p.kills = p.deaths = 0;
    for (const p of this.players.values()) this.spawn(p);
  }

  input(id, data) {
    const p = this.players.get(id);
    if (!p || data?.type !== 'input' || ![data.x, data.z, data.yaw, data.pitch].every(Number.isFinite) ||
        Math.abs(data.x) > 1.001 || Math.abs(data.z) > 1.001) return false;
    if (p.hp && this.phase !== 'finished') {
      // A quick press and release can arrive together over a tunnel.
      p.tap ||= data.fire === true;
      p.reloadTap ||= data.reload === true;
      p.input = { x: data.x, z: data.z, yaw: data.yaw % (2 * Math.PI),
        pitch: Math.max(-Math.PI/2, Math.min(Math.PI/2, data.pitch)),
        seq: Number.isSafeInteger(data.seq) ? data.seq : 0,
        fire: data.fire === true, ttl: HZ / 4 };
    }
    return true;
  }

  step() {
    if (this.phase === 'finished') {
      if (--this.remaining === 0) this.reset();
      return;
    }
    for (const p of this.players.values()) {
      if (!p.hp) {
        if (--p.respawn === 0) this.spawn(p);
        continue;
      }
      if (p.cooldown) p.cooldown--;
      if (p.reload && --p.reload === 0) p.ammo = MAGAZINE;
      if (!p.input) continue;
      const input = p.input;
      p.yaw = input.yaw;
      p.pitch = input.pitch;
      p.seq = input.seq;
      move(p, input);
      if (p.reloadTap && p.ammo < MAGAZINE && !p.reload) p.reload = RELOAD;
      p.reloadTap = false;
    }
    // Process fire after all players have moved to the same simulation tick.
    for (const p of this.players.values()) {
      if (!p.input) continue;
      if (p.hp && (p.tap || p.input.fire) && !p.reload && !p.cooldown) fire(p, this.players.values());
      p.tap = false;
      if (--p.input.ttl === 0) p.input = null;
      if (p.kills >= 15) break;
    }
    if (this.phase !== 'playing') return;
    this.remaining--;
    const scores = [...this.players.values()].sort((a, b) => b.kills - a.kills);
    if (this.remaining === 0 || scores[0].kills >= 15) {
      this.phase = 'finished';
      this.remaining = INTERMISSION;
      this.winner = scores[0].kills === scores[1].kills ? '' : scores[0].name;
    }
  }

  state() {
    return { type: 'state', phase: this.phase, time: Math.ceil(this.remaining / HZ), winner: this.winner,
      players: [...this.players.values()].map(p => ({
        id: p.id, name: p.name, x: round(p.x), y: 0, z: round(p.z), yaw: round(p.yaw), pitch: round(p.pitch),
        hp: p.hp, kills: p.kills, deaths: p.deaths, spawn: p.spawn, respawn: round(p.respawn / HZ),
        shot: p.shot, hit: p.hit, ammo: p.ammo, reload: round(p.reload / HZ), seq: p.seq
      })) };
  }
}
