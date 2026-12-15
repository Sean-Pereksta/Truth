// Each data channel carries complete host snapshots. No delta depends on the
// previous packet, so Party can drop intermediate frames on a slow connection.
import {slotWeapon, traits, validKit} from './loadouts.js';

const sequence = new WeakMap();
const milli = value => Math.round(value * 1000);
const round = value => milli(value) / 1000;
const radians = a => Math.atan2(Math.sin(a), Math.cos(a));
const clean = name => [...name.replace(/[\p{C}<>&]/gu, '').trim()].slice(0, 18).join('') || 'Guest';

export function pack(match, events = [], countdown = 0) {
  const seq = (sequence.get(match) || 0) + 1;
  sequence.set(match, seq);
  return {
    seq, time: round(match.time), remaining: round(match.remaining),
    countdown: Math.max(0, round(countdown)),
    over: match.over, winner: match.winner, scores: match.scores.slice(),
    zoneTeam: match.zoneTeam, zoneContested: match.zoneContested,
    zoneProgress: match.zoneProgress.map(round),
    // Array index is player ID. Quantized integers keep binary frames small.
    players: match.players.map(p => [
      clean(p.name), p.team, p.hp, p.kills, p.deaths, p.streak, p.bestStreak, p.weapon,
      milli(p.cooldown), milli(p.shield), milli(p.respawn), milli(p.lastHit), p.attacker,
      Number(p.aim) + 2 * Number(p.sprint),
      milli(p.x), milli(p.y), milli(p.z), milli(radians(p.yaw)), milli(p.pitch), milli(p.speed),
      milli(p.vx), milli(p.vy), milli(p.vz), p.kit,
    ]),
    projectiles: match.projectiles.map(s => [
      s.id, s.owner, s.weapon, milli(s.x), milli(s.y), milli(s.z),
      milli(s.vx), milli(s.vy), milli(s.vz), milli(s.left),
    ]),
    events: events.slice(-128).map(e => [
      e.type, e.by, e.weapon, milli(e.x), milli(e.y), milli(e.z),
      e.target ?? -1, Number(!!e.headshot), e.damage ?? 0, e.hp ?? 0, e.streak ?? 0,
    ]),
  };
}

const between = (x, lo, hi) => Number.isFinite(x) && x >= lo && x <= hi;
const int = (x, lo, hi) => Number.isInteger(x) && between(x, lo, hi);
const row = (data, length) => Array.isArray(data) && data.length === length;
const coord = value => int(value, -25000, 25000);
const stat = value => int(value, 0, 10000);
const weapon = value => int(value, 0, 5);

function validPlayer(p, last) {
  return row(p, 24) && typeof p[0] === 'string' && p[0].length <= 64 &&
    int(p[1], 0, 1) && int(p[2], 0, 100) && stat(p[3]) && stat(p[4]) &&
    stat(p[5]) && stat(p[6]) && weapon(p[7]) && stat(p[8]) && stat(p[9]) &&
    stat(p[10]) && int(p[11], -100000, 301000) && int(p[12], -1, last) &&
    int(p[13], 0, 3) && coord(p[14]) && int(p[15], 0, 3000) && coord(p[16]) &&
    int(p[17], -3142, 3142) && int(p[18], -1571, 1571) && stat(p[19]) &&
    coord(p[20]) && coord(p[21]) && coord(p[22]) && validKit(p[23]);
}

function validEvent(e, last) {
  if (!row(e, 11) || !['shot', 'hit', 'impact', 'spawn', 'kill'].includes(e[0])) return false;
  const needsTarget = e[0] !== 'shot' && e[0] !== 'impact';
  return int(e[1], 0, last) && weapon(e[2]) && coord(e[3]) && int(e[4], 0, 65000) &&
    coord(e[5]) && int(e[6], needsTarget ? 0 : -1, last) && int(e[7], 0, 1) &&
    int(e[8], 0, 100) && int(e[9], 0, 100) && stat(e[10]);
}

function validFrame(f, match) {
  const last = match.players.length - 1;
  if (!f || !Number.isSafeInteger(f.seq) || !between(f.time, 0, 301) ||
      !between(f.remaining, 0, 300) || !between(f.countdown, 0, 3) ||
      typeof f.over !== 'boolean' || !int(f.winner, -1, match.teamMode ? 1 : last) ||
      !row(f.scores, 2) || !stat(f.scores[0]) || !stat(f.scores[1]) ||
      !int(f.zoneTeam, -1, 1) || typeof f.zoneContested !== 'boolean' ||
      !row(f.zoneProgress, 2) || !between(f.zoneProgress[0], 0, 1) || !between(f.zoneProgress[1], 0, 1) ||
      !row(f.players, last + 1) || !Array.isArray(f.projectiles) || f.projectiles.length > 64 ||
      !Array.isArray(f.events) || f.events.length > 128) return false;
  for (const p of f.players) {
    if (!validPlayer(p, last)) return false;
    const equipped = p[7], kit = p[23];
    if (match.mode === 'gun' ? kit !== 0 : slotWeapon(kit, equipped % 3) !== equipped) return false;
  }
  for (const e of f.events) if (!validEvent(e, last)) return false;
  const ids = new Set();
  for (const s of f.projectiles) {
    if (!row(s, 10) || !int(s[0], 1, 1000000) || ids.has(s[0]) ||
        !int(s[1], 0, last) || !weapon(s[2]) || !coord(s[3]) || !int(s[4], 0, 65000) ||
        !coord(s[5]) || !int(s[6], -70000, 70000) || !int(s[7], -70000, 70000) ||
        !int(s[8], -70000, 70000) || !stat(s[9])) return false;
    ids.add(s[0]);
  }
  return true;
}

function unpackEvent([type, by, weapon, x, y, z, target, headshot, damage, hp, streak]) {
  const event = {type, by, weapon, x:x/1000, y:y/1000, z:z/1000};
  if (target >= 0) event.target = target;
  if (type === 'hit' || type === 'kill') event.headshot = !!headshot;
  if (type === 'hit') Object.assign(event, {damage, hp});
  if (type === 'kill') event.streak = streak;
  return event;
}

export class Replica {
  constructor(match) {
    this.match = match;
    this.countdown = 3;
    this.seq = 0;
    this.targets = [];
    this.left = 0;
    // Ignore local spawn guesses. Only the host decides where players start.
    match.events.length = 0;
  }

  receive(frame) {
    const m = this.match;
    if (!validFrame(frame, m) || frame.seq <= this.seq || (this.seq && frame.time < m.time)) return false;
    const snap = !this.seq || frame.over || frame.time - m.time > .25;
    this.seq = frame.seq;
    this.countdown = frame.countdown;
    this.targets.length = 0;
    this.left = Math.min(.1, Math.max(.04, frame.time - m.time || 1/15));
    Object.assign(m, {
      time: frame.time, remaining: frame.remaining, scores: frame.scores.slice(),
      zoneTeam: frame.zoneTeam, zoneContested: frame.zoneContested,
      zoneProgress: frame.zoneProgress.slice(), over: frame.over, winner: frame.winner,
    });
    const spawns = new Set();
    for (const event of frame.events) {
      if (event[0] === 'spawn') spawns.add(event[1]);
      m.events.push(unpackEvent(event));
    }
    frame.players.forEach((data, id) => {
      const [name, team, hp, kills, deaths, streak, bestStreak, weapon, cooldown, shield,
        respawn, lastHit, attacker, flags, x, y, z, yaw, pitch, speed, vx, vy, vz, kit] = data;
      const player = m.players[id];
      const target = {x:x/1000, y:y/1000, z:z/1000, yaw:yaw/1000, pitch:pitch/1000, speed:speed/1000};
      if (snap || spawns.has(id) || (!player.hp && hp) ||
          Math.hypot(player.x-target.x, player.z-target.z) > 3) Object.assign(player, target);
      else this.targets.push({body:player, target});
      Object.assign(player, {
        name:clean(name), team, hp, kills, deaths, streak, bestStreak, weapon, attacker,
        kit, nextKit:kit, passives:traits(kit),
        cooldown:cooldown/1000, shield:shield/1000, respawn:respawn/1000, lastHit:lastHit/1000,
        aim:!!(flags & 1), sprint:!!(flags & 2), vx:vx/1000, vy:vy/1000, vz:vz/1000,
      });
    });
    const previous = new Map(m.projectiles.map(s => [s.id, s]));
    m.projectiles = frame.projectiles.map(([id, owner, weapon, x, y, z, vx, vy, vz, left]) => {
      const target = {x:x/1000, y:y/1000, z:z/1000};
      const body = previous.get(id) || {};
      if (snap || !previous.has(id)) Object.assign(body, target);
      else this.targets.push({body, target});
      return Object.assign(body, {id, owner, weapon, vx:vx/1000, vy:vy/1000, vz:vz/1000, left:left/1000});
    });
    return true;
  }

  // Blend from the displayed position, even when a sample arrives early.
  // Stop at the authoritative position during stalls rather than drifting.
  advance(dt) {
    if (this.left <= 0 || !(dt > 0)) return;
    const t = Math.min(1, dt / this.left);
    this.left -= dt;
    for (const {body, target} of this.targets) {
      body.x += (target.x - body.x) * t;
      body.y += (target.y - body.y) * t;
      body.z += (target.z - body.z) * t;
      if (target.yaw !== undefined) {
        body.yaw += radians(target.yaw - body.yaw) * t;
        body.pitch += (target.pitch - body.pitch) * t;
        body.speed += (target.speed - body.speed) * t;
      }
    }
  }
}
