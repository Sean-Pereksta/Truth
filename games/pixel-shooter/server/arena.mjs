// The host owns the map, clock, weapons, damage and scores. Guests send only
// local-space movement and aim. Coordinates follow Godot (+Y up, -Z forward).
export const HZ = 60;
const CAPACITY = 8, GOAL = 15, ROUND = 300 * HZ, INTERMISSION = 8 * HZ;
const SIZE = 40, RADIUS = 0.35, EDGE = SIZE / 2 - RADIUS;
const MAGS = [12, 30, 30], RELOAD = Math.round(1.8 * HZ), RESPAWN = 3 * HZ;
// Use the same dimensions as the Godot cargo container and crate meshes.
const cargo = (x, z, alongZ = false) => ({ x, z, w: alongZ ? 2.65 : 6.5, d: alongZ ? 6.5 : 2.65, h: 2.9 });
const crate = (x, z, stacked = true) => ({ x, z, w: 2, d: 2, h: stacked ? 2.62 : 1.31 });
const pier = [cargo(0, 0)], cross = [], yard = [];
const spawns = [];
for (const sx of [-1, 1]) {
  spawns.push([sx * 17, 0], [0, sx * 17]);
  pier.push(crate(sx * 8, 0, false));
  cross.push(crate(0, sx * 10), crate(sx * 10, 0));
  // Staggered freight rows create alternating lanes with short crossovers.
  yard.push(cargo(0, sx * 8, true), cargo(sx * 5, sx * 2, true), cargo(sx * 11, -sx * 2, true),
    cargo(sx * 9, -sx * 12), crate(sx * 6, sx * 9), crate(sx * 14, sx * 7), crate(sx * 4, -sx * 7, false));
  for (const sz of [-1, 1]) {
    spawns.push([sx * 17, sz * 17]);
    pier.push(crate(sx * 6, sz * 6), cargo(sx * 13, sz * 6, true), cargo(sx * 7, sz * 13));
    // Four cargo bays open onto the central crossing.
    cross.push(cargo(sx * 5, sz * 7, true), cargo(sx * 11, sz * 5), crate(sx * 11, sz * 12, false));
  }
}
const maps = [
  { id: 'pier17', name: 'Pier 17', boxes: pier },
  { id: 'crossdock', name: 'Cross Dock', boxes: cross },
  { id: 'yard', name: 'Switchyard', boxes: yard }
];

function wallsFor(map) {
  return map.boxes.map(b => ({ left: b.x - (b.w/2 + RADIUS), right: b.x + (b.w/2 + RADIUS),
    back: b.z - (b.d/2 + RADIUS), front: b.z + (b.d/2 + RADIUS) }));
}
function inside(p, wall) {
  return p.x > wall.left && p.x < wall.right && p.z > wall.back && p.z < wall.front;
}

function move(p, input, walls) {
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  const running = input.sprint && input.z < -0.1 && !input.low;
  if (input.low && p.running && !p.slideLock && !p.air && input.z < -0.1) {
    p.slide = 33;
    p.slideLock = HZ;
    p.slideYaw = p.yaw;
  }
  if (!input.low) p.slide = 0;
  p.low = input.low;
  p.running = running;
  const speed = p.slide ? 7 + 5 * p.slide / 33 : p.low ? 3 : running ? (input.tactical ? 10 : 8.5) : 6;
  const step = speed / HZ / Math.max(1, Math.hypot(input.x, input.z));
  const dx = p.slide ? -Math.sin(p.slideYaw) * speed / HZ : (c * input.x + s * input.z) * step;
  const dz = p.slide ? -Math.cos(p.slideYaw) * speed / HZ : (c * input.z - s * input.x) * step;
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

function fire(p, players, boxes, mode) {
  p.shot++;
  p.cooldown = [14, 9, 7][p.weapon];
  if (--p.ammo === 0) p.reload = RELOAD;
  const origin = [p.x, p.y + (p.low ? 1 : 1.6), p.z], horizontal = Math.cos(p.pitch);
  const direction = [-Math.sin(p.yaw) * horizontal, Math.sin(p.pitch), -Math.cos(p.yaw) * horizontal];
  let best = Infinity, target;
  for (const b of boxes)
    best = Math.min(best, rayDistance(origin, direction, b.x, b.z, b.w, b.d, b.h));
  for (const other of players) {
    if (other === p || !other.hp) continue;
    const distance = rayDistance([origin[0], origin[1] - other.y, origin[2]], direction, other.x, other.z, 2 * RADIUS, 2 * RADIUS, other.low ? 1.2 : 1.8);
    if (distance < best) { target = other; best = distance; }
  }
  // Teammates stop a shot without taking damage or awarding a hit.
  if (!target || (p.team && target.team === p.team)) return false;
  p.hit++;
  target.hp = mode === 'oneshot' ? 0 : Math.max(0, target.hp - [34, 25, 20][p.weapon]);
  if (target.hp) return false;
  target.deaths++;
  target.respawn = RESPAWN;
  target.reload = 0;
  p.kills++;
  return true;
}

const round = value => Math.round(value * 10000) / 10000;

export class Arena {
  players = new Map();
  nextId = 1;
  phase = 'waiting';
  mode = 'ffa';
  scores = [0, 0];
  countdown = 0;
  loadBudget = 0;
  remaining = ROUND;
  winner = '';
  level = maps[0];

  // Map iteration preserves arrival order, including after the leader leaves.
  get leaderId() { return this.players.keys().next().value ?? 0; }

  balanceTeams() {
    const seats = [...this.players.values()];
    if (this.phase === 'waiting') {
      seats.forEach((p, i) => { p.team = this.mode === 'tdm' ? (i % 2 ? 'blue' : 'red') : ''; });
      return;
    }
    if (this.mode !== 'tdm' || this.phase !== 'playing') return;
    const red = seats.filter(p => p.team === 'red');
    const blue = seats.filter(p => p.team === 'blue');
    const smaller = red.length <= blue.length ? 'red' : 'blue';
    const newcomer = seats.find(p => !p.team);
    if (newcomer) newcomer.team = smaller;
    else if (Math.abs(red.length - blue.length) > 1) {
      // A disconnect unbalanced the match. Transfer only the most recent
      // arrival on the larger team; points stay on the side that earned them.
      const moved = (smaller === 'red' ? blue : red).at(-1);
      moved.team = smaller;
      if (moved.hp) this.spawn(moved);
    }
  }

  selectedMap() {
    const counts = new Map(maps.map(m => [m.id, 0]));
    for (const p of this.players.values()) if (p.vote) counts.set(p.vote, counts.get(p.vote) + 1);
    const best = Math.max(...counts.values());
    const leaderVote = this.players.get(this.leaderId)?.vote;
    const tied = maps.filter(m => counts.get(m.id) === best);
    return tied.find(m => m.id === leaderVote) ?? tied[0];
  }

  status() {
    return { phase: this.phase, capacity: CAPACITY, players: this.players.size,
      joinable: this.phase !== 'finished' && this.players.size < CAPACITY };
  }

  join(name, waitForRender = false) {
    if (!this.status().joinable) return null;
    const id = this.nextId++;
    const clean = typeof name === 'string' ? name.replace(/[\p{Cc}\p{Cf}\p{Cs}<>\[\]]/gu, '').trim() : '';
    const base = [...clean].slice(0, 24).join('') || 'Player ' + id;
    // The scoreboard and winner banner identify players by display name.
    const taken = new Set([...this.players.values()].map(p => p.name.toLowerCase()));
    let display = base;
    for (let n = 2; taken.has(display.toLowerCase()); n++) display = base + ' #' + n;
    const p = { id, waitForRender, name: display, vote: '', team: '',
      shot: 0, hit: 0, seq: 0, spawn: 0, kills: 0, deaths: 0 };
    this.players.set(id, p);
    this.balanceTeams();
    this.spawn(p);
    return { type: 'welcome', id, size: SIZE, boxes: pier, maps };
  }

  leave(id) {
    if (!this.players.delete(id)) return;
    if (!this.players.size) this.mode = 'ffa';
    if (this.players.size < 2 && this.phase !== 'waiting') this.reset();
    else this.balanceTeams();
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
      weapon: 1, magazines: [...MAGS], ammo: MAGS[1], low: false, running: false,
      slide: 0, slideLock: 0, air: 0, y: 0, jumpTap: false, respawn: 0, reload: 0, cooldown: 0, input: null, tap: false, reloadTap: false });
  }

  reset(level = null) {
    this.phase = level ? 'playing' : 'waiting';
    this.countdown = level ? 3 * HZ : 0;
    this.loadBudget = level ? 20 * HZ : 0;
    this.level = level ?? maps[0];
    this.walls = wallsFor(this.level);
    this.remaining = ROUND;
    this.winner = '';
    this.scores = [0, 0];
    if (!level) this.balanceTeams();
    for (const p of this.players.values()) {
      p.loading = !!level && p.waitForRender;
      p.hp = p.kills = p.deaths = 0;
      p.vote = '';
    }
    for (const p of this.players.values()) this.spawn(p);
  }

  input(id, data) {
    const p = this.players.get(id);
    if (!p) return false;
    // Lobby commands may arrive late. Only the sending socket's seat
    // votes, and only the current leader can lock the result for this round.
    if (data?.type === 'vote') {
      if (this.phase === 'waiting' && maps.some(m => m.id === data.map)) p.vote = data.map;
      return true;
    }
    if (data?.type === 'mode') {
      if (this.phase === 'waiting' && id === this.leaderId && ['ffa', 'tdm', 'oneshot'].includes(data.mode)) {
        this.mode = data.mode;
        this.balanceTeams();
      }
      return true;
    }
    if (data?.type === 'start') {
      if (this.phase === 'waiting' && this.players.size >= 2 && id === this.leaderId) this.reset(this.selectedMap());
      return true;
    }
    if (data?.type !== 'input' || ![data.x, data.z, data.yaw, data.pitch].every(Number.isFinite) ||
        Math.abs(data.x) > 1.001 || Math.abs(data.z) > 1.001) return false;
    if (p.loading && data.rendered === p.spawn) p.loading = false;
    if (p.hp && this.phase === 'playing' && !this.countdown) {
      // A quick press and release can arrive together over a tunnel.
      p.jumpTap ||= data.jump === true;
      p.tap ||= data.fire === true;
      p.reloadTap ||= data.reload === true;
      p.input = { x: data.x, z: data.z, yaw: data.yaw % (2 * Math.PI),
        pitch: Math.max(-Math.PI/2, Math.min(Math.PI/2, data.pitch)),
        seq: Number.isSafeInteger(data.seq) ? data.seq : 0,
        low: data.low === true, sprint: data.sprint === true, tactical: data.tactical === true,
        weapon: [0, 1, 2].includes(data.weapon) ? data.weapon : p.weapon,
        fire: data.fire === true, ttl: HZ / 4 };
    }
    return true;
  }

  step() {
    if (this.phase === 'waiting') return;
    // Give browsers a bounded first-frame warmup, independent of game time.
    if (this.loadBudget) {
      if ([...this.players.values()].some(p => p.loading)) { this.loadBudget--; return; }
      this.loadBudget = 0;
    }
    if (this.countdown) { this.countdown--; return; }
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
      if (p.reload && --p.reload === 0) p.ammo = MAGS[p.weapon];
      if (p.slideLock) p.slideLock--;
      if (p.slide) p.slide--;
      if (p.jumpTap && !p.air && !p.input?.low) p.air = 36;
      p.jumpTap = false;
      if (p.air) {
        const t = --p.air / 36;
        p.y = 4 * t * (1 - t);
      }
      if (!p.input) continue;
      const input = p.input;
      if (input.weapon !== p.weapon) {
        p.magazines[p.weapon] = p.ammo;
        p.weapon = input.weapon;
        p.ammo = p.magazines[p.weapon];
        p.reload = p.ammo ? 0 : RELOAD;
        p.cooldown = Math.max(p.cooldown, 10);
      }
      p.yaw = input.yaw;
      p.pitch = input.pitch;
      p.seq = input.seq;
      move(p, input, this.walls);
      if (p.reloadTap && p.ammo < MAGS[p.weapon] && !p.reload) p.reload = RELOAD;
      p.reloadTap = false;
    }
    // Process fire after all players have moved to the same simulation tick.
    let reachedGoal = false;
    for (const p of this.players.values()) {
      if (!p.input) continue;
      if (p.hp && (p.tap || p.input.fire) && !p.reload && !p.cooldown &&
          fire(p, this.players.values(), this.level.boxes, this.mode)) {
        const points = this.mode === 'tdm' ? ++this.scores[p.team === 'red' ? 0 : 1] : p.kills;
        if (points >= GOAL) { reachedGoal = true; break; }
      }
      p.tap = false;
      if (--p.input.ttl === 0) { p.input = null; p.running = false; p.slide = 0; }
    }
    if (--this.remaining > 0 && !reachedGoal) return;
    this.phase = 'finished';
    this.remaining = INTERMISSION;
    if (this.mode === 'tdm') {
      const [red, blue] = this.scores;
      this.winner = red === blue ? '' : red > blue ? 'Red team' : 'Blue team';
    } else {
      const [first, second] = [...this.players.values()].sort((a, b) => b.kills - a.kills);
      this.winner = first.kills === second.kills ? '' : first.name;
    }
  }

  state() {
    return { type: 'state', preparing: this.loadBudget > 0 && [...this.players.values()].some(p => p.loading), countdown: Math.ceil(this.countdown / HZ), phase: this.phase, time: Math.ceil(this.remaining / HZ), winner: this.winner,
      mode: this.mode, scores: [...this.scores],
      leaderId: this.leaderId, map: (this.phase === 'waiting' ? this.selectedMap() : this.level).id,
      players: [...this.players.values()].map(p => ({
        id: p.id, name: p.name, team: p.team, vote: p.vote,
        weapon: p.weapon, low: p.low, slide: p.slide, running: p.running,
        x: round(p.x), y: round(p.y), z: round(p.z), yaw: round(p.yaw), pitch: round(p.pitch),
        hp: p.hp, kills: p.kills, deaths: p.deaths, spawn: p.spawn, respawn: round(p.respawn / HZ),
        shot: p.shot, hit: p.hit, ammo: p.ammo, reload: round(p.reload / HZ), seq: p.seq
      })) };
  }
}
