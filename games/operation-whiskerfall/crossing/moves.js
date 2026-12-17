'use strict';
// Animation frame 2 is reserved for contact. The simulation, warning marks
// and impact art all use one committed aim and attack pattern.
const roles = ['guard', 'knife', 'officer', 'sniper', 'shield', 'bomber', 'frost', 'coil', 'tracker'];
const patrolMoves = {
  guard: ['shot', 'volley'],
  knife: ['claw', 'knives', 'claw'],
  officer: ['signal', 'rally'],
  sniper: ['snipe', 'volley'],
  shield: ['bash', 'brace'],
  bomber: ['bomb', 'traps'],
  frost: ['frostbolt', 'ice'],
  coil: ['spark', 'line'],
  tracker: ['arrow', 'snare'],
};
const bossCloser = [
  'rush',
  'anchor',
  'rush',
  'smoke',
  'rush',
  'rush',
  'snare',
  'rush',
  'rush',
  'rush',
  'anchor',
  'rush',
  'rush',
  'rush',
  'rush',
];
const styleFor = {
  slam: [0, 0],
  rush: [0, 1],
  wave: [0, 0],
  crash: [1, 0],
  cleave: [0, 1],
  claw: [6, 1],
  guard: [1, 0],
  brace: [1, 1],
  bash: [1, 1],
  snipe: [6, 13],
  shot: [6, 13],
  knives: [5, 12],
  spray: [1, 9],
  fan: [6, 12],
  volley: [6, 13],
  line: [3, 3],
  arrow: [7, 13],
  frostbolt: [2, 14],
  smoke: [5, 6],
  traps: [1, 9],
  storm: [3, 3],
  spark: [3, 3],
  ice: [2, 2],
  snare: [7, 10],
  fire: [0, 7],
  bomb: [0, 7],
  tide: [4, 4],
  anchor: [8, 5],
  signal: [4, 11],
  rally: [4, 11],
  aftershock: [0, 0],
  lock: [8, 8],
};
const tint = [
  '#ff773f',
  '#ffc05a',
  '#82edff',
  '#df94ff',
  '#64ebf3',
  '#d2a6ff',
  '#ff5539',
  '#b3ff71',
  '#ffb951',
];
const meleeMoves = ['claw', 'slam', 'cleave', 'wave', 'crash', 'guard', 'bash', 'brace'];
const lineMoves = ['snipe', 'rush', 'line', 'shot', 'volley', 'fan', 'knives', 'spray', 'arrow', 'frostbolt'];
const arts = (f) => f.boss?.mode ?? f.disguise ?? 15 + roles.indexOf(f.role);
function pose(f) {
  return f.flash > 0 || f.rush > 0 ? 2 : f.recovery > 0 ? 3 : f.cast > 0 ? 1 : 0;
}
function special(f) {
  const mode = f.boss?.mode;
  if (mode === 7 && ['wave', 'rush', 'crash'].includes(f.attack)) return 'ice';
  if (mode === 9 && f.attack === 'crash') return 'fire';
  if (mode === 13 && f.attack === 'guard') return 'lock';
  return f.attack;
}
function angles(f) {
  const type = f.attack,
    n =
      type === 'spray'
        ? 8
        : type === 'fan' || type === 'knives'
          ? 4 + f.phase
          : type === 'volley' || type === 'rally'
            ? pressure(f) >= 3
              ? 5
              : 3
            : 1;
  return Array.from({ length: n }, (_, i) => f.aim + (i - (n - 1) / 2) * (type === 'volley' ? 0.14 : 0.23));
}
function targetPattern(f) {
  const kind = f.attack,
    p = f.phase,
    target = f.dest;
  const count =
    { anchor: 1, tide: 6, traps: 3, storm: 5, ice: 4, spark: 2, fire: 4, snare: 2, bomb: 1, lock: 2 }[kind] ||
    1;
  const n = f.boss
    ? count + (kind === 'anchor' ? 0 : p - 1)
    : min(count, f.elite ? 4 : pressure(f) >= 3 ? 3 : 2);
  const marks = [];
  for (let k = 0; k < n; k++) {
    const wave = kind === 'tide',
      spiral = kind === 'storm';
    let v = wave ? (k - floor(n / 2)) * 90 : k === 0 ? 0 : spiral ? 134 : 78 + k * 23;
    let u = wave ? f.aim + PI * 0.5 : k * 2.39 + f.count;
    marks.push({
      x: target.x + cos(u) * v,
      y: target.y + sin(u) * v,
      r: kind === 'anchor' ? 123 : kind === 'traps' ? 57 : kind === 'bomb' ? 99 : kind === 'lock' ? 67 : 78,
      delay: (f.boss ? 0.21 : 0.48) * warningPace(f) + (wave || spiral ? 0.096 : 0.07) * k,
    });
  }
  return marks;
}
function telegraph(f, type, player = S) {
  f.targetIndex = Number(player !== S);
  const p = f.phase,
    charge = type === 'rush';
  f.attack = type;
  f.aim = angle(f, player);
  f.dest = { x: player.x, y: player.y };
  f.recovery = f.flash = 0;
  let duration = f.boss
    ? type === 'snipe'
      ? 0.84
      : charge
        ? 0.66
        : meleeMoves.includes(type)
          ? 0.65
          : 0.62
    : { snipe: 1.07, signal: 1.22, rally: 0.89, bash: 0.66, shot: 0.63, bomb: 0.87 }[type] || 0.69;
  if (f.elite) duration *= 0.82;
  duration *= warningPace(f);
  if (f.boss?.keeper)
    duration = charge ? 0.5 : lineMoves.includes(type) ? 0.421 : meleeMoves.includes(type) ? 0.46 : 0.43;
  if (f.retainer) duration = 0.57;
  f.cast = f.wind = duration * (f.boss?.keeper ? [1, 1, 0.91, 0.81] : [1, 1, 0.87, 0.74])[p];
  f.range =
    {
      slam: 186,
      cleave: 175,
      claw: 88,
      bash: 109,
      brace: 116,
      wave: 222,
      crash: 217,
      guard: 150,
      snipe: 845,
      rally: 445,
      shot: 546,
      arrow: 608,
    }[type] || 527;
  f.sweep =
    type === 'cleave' ? 1.74 : type === 'claw' || type === 'bash' ? 1.27 : type === 'slam' ? 1.42 : PI;
  if (charge) f.range = clamp(dist(f, player) + 16, 137, 545);
  f.count++;
  f.marks =
    lineMoves.includes(type) || meleeMoves.includes(type) || ['signal', 'rally', 'smoke'].includes(type)
      ? []
      : targetPattern(f);
  if (f.boss) tone(charge ? 'dash' : 'wind');
}
function hazard(x, y, r, dmg, delay, kind, source) {
  hazards.push({ x, y, r, dmg, t: delay, full: delay, hue: tint[styleFor[kind][0]], kind, source });
}
const impacts = [];
function impact(kind, x, y, r, a = 0, source) {
  const duration = ['smoke', 'ice', 'anchor', 'signal', 'rally'].includes(kind)
    ? 0.55
    : kind === 'claw' || kind === 'cleave'
      ? 0.25
      : 0.39;
  impacts.push({ kind, x, y, r, a, source, t: duration, duration });
}
function resolveHazard(h) {
  for (const player of squad()) {
    if (!player.hp) continue;
    const motion = motionOf(player);
    const hitPlayer = dist(player, h) < h.r && clearLine(h, player);
    if (hitPlayer) {
      const hp = player.hp;
      hurt(h.dmg, h, player);
      if (player.hp < hp) {
        if (h.kind === 'anchor' && h.source) {
          const a = angle(player, h.source);
          slide(player, cos(a) * 132, sin(a) * 132);
          word(player, 'Hooked', '#75ecff');
        }
        if (
          h.kind === 'snare' ||
          (h.kind === 'ice' && player.kit.armor !== 'armor_rimeheart') ||
          h.kind === 'lock'
        ) {
          motion.snared = 1.14;
          word(player, h.kind === 'ice' ? 'Chilled' : 'Snared', '#9ae3ff');
        }
        if (h.kind === 'spark' || h.kind === 'storm') player.stamina = max(0, player.stamina - 18);
      }
    }
  }
  fx(h.x, h.y, h.hue, 12, 183);
  impact(h.kind, h.x, h.y, h.r, 0, h.source);
  shake(2);
  if (h.kind === 'bomb' || h.kind === 'anchor') tone('boom');
}
function execute(f) {
  const a = f.aim,
    kind = f.attack,
    p = f.phase,
    mode = f.boss?.mode,
    artKind = special(f);
  const aimAt = (f.targetIndex && mate()) || S;
  const damage = enemyForce(f);
  f.cool = f.boss
    ? 0.81 - p * 0.138 + Math.random() * 0.11
    : f.elite
      ? 0.76
      : (f.role === 'sniper' ? 2.19 : 1.44) + Math.random() * 0.27;
  f.cool *= recoveryPace(f);
  f.flash = 0.159;
  f.recovery = 0.367 * recoveryPace(f);
  f.lastMove = kind;
  if (f.boss?.keeper) {
    keeperStrike(f, kind);
    f.combo++;
    f.cool = 0.53 - p * 0.076;
    f.recovery = 0.32;
    f.flash = 0.122;
  }
  if (f.retainer) f.cool = 1.14;

  const shots = angles(f);
  f.attack = null;
  if (kind === 'rush') {
    f.chargeSpeed = f.boss?.keeper ? 1196 + p * 117 : (865 + p * 107) * (1 + pressure(f) * 0.039);
    f.rush = f.range / f.chargeSpeed;
    f.cool = f.rush + 0.23 * recoveryPace(f);
    f.recovery = f.rush + 0.18;
    f.closeIn = f.boss?.keeper ? 0.89 : 1.25 * recoveryPace(f);
    f.rushHit = 0;
    tone('dash');
    return;
  }
  if (lineMoves.includes(kind)) {
    const speed = f.boss?.keeper
      ? (kind === 'snipe' ? 1490 : kind === 'knives' ? 772 : 874) + p * 89
      : f.retainer
        ? 729
        : { snipe: 968, arrow: 590, knives: 423, frostbolt: 444, line: 668 }[kind] ||
          (f.boss ? 466 + p * 52 : 390);
    for (const theta of shots)
      shot(f, theta, speed * projectilePace(f), damage, f.range, true, {
        color: tint[styleFor[kind][0]],
        kind: f.retainer?.venom ? 'needle' : kind,
        source: f,
        element: f.boss?.keeper ? f.boss.element : f.retainer?.element,
      });
    f.wait = 0.83;
    f.side *= -1;
    tone('enemy');
    return;
  }
  if (kind === 'signal' || kind === 'rally') {
    const squad = foes.filter((o) => o !== f && o.hp > 0 && !o.boss && dist(o, f) < 420);
    if (kind === 'signal' && (!f.called || f.boss) && !chamber) {
      f.called = true;
      reinforce(f, f.boss ? 2 : 1);
    }
    // A three-note countercall can still hurt the player when the squad is gone.
    if (kind === 'rally')
      for (const theta of shots)
        shot(f, theta, 367 * projectilePace(f), damage, f.range, true, { kind, color: tint[4], source: f });
    for (let ally of squad) {
      ally.aggro = true;
      ally.protect = 2.7;
      if (!ally.cast) ally.cool = min(0.35, ally.cool);
    }
    f.cool = f.boss ? 0.39 : squad.length ? 3.74 : 1.61;
    impact(kind, f.x, f.y - 58, 78);
    tone('bugle');
    return;
  }
  if (kind === 'smoke') {
    impact('smoke', f.x, f.y, 127);
    fx(f.x, f.y, '#c3a4dd', 39, 229);
    f.vanish = 0.39;
    f.cool = 0.51;
    f.closeIn = 1.48;
    Object.assign(
      f,
      safeAt(aimAt.x - 110 * cos(motionOf(aimAt).aim), aimAt.y - 110 * sin(motionOf(aimAt).aim), f.rad),
    );
    f.rethink = 0;
    impact('smoke', f.x, f.y, 78);
    if (!f.boss?.keeper) reinforce(f, p, true);
    return;
  }
  if (meleeMoves.includes(kind)) {
    for (const p of squad())
      if (p.hp && dist(f, p) < f.range + 12 && abs(turn(a, angle(f, p))) <= f.sweep && clearLine(f, p))
        hurt(damage, f, p);
    if (kind === 'guard' || kind === 'brace') f.shield = max(48, f.shield + 62);
    const x = f.x + cos(a) * f.range * 0.62,
      y = f.y + sin(a) * f.range * 0.62;
    impact(artKind, x, y, f.boss ? 117 : 59, a, f);
    fx(x, y, '#ffbf53', f.boss ? 24 : 7, 240);
    if (f.boss) {
      shake(5);
      tone('boom');
      if ((kind === 'wave' || kind === 'crash') && !f.boss.keeper) {
        for (let k = 0; k < 9 + p * 2; k++)
          shot(f, (k * TAU) / (9 + p * 2), 294 + p * 32, damage * 0.72, 443, true, {
            color: mode === 7 ? '#b0f5ff' : '#ffb74d',
            kind: mode === 7 ? 'frostbolt' : 'shard',
          });
      }
      if (!f.boss.keeper && mode === 4 && p > 1)
        for (let k = 1; k <= p - 1; k++)
          hazard(x + cos(a) * k * 103, y + sin(a) * k * 103, 95, damage, 0.32 * k + 0.09, 'aftershock', f);
      if (p === 3 && f.count % 3 === 1) f.cool = 0.245;
    }
    return;
  }
  if (kind === 'bomb' && f.role === 'bomber' && !chamber) {
    airRun(f.dest, cos(a) < 0 ? -1 : 1, 'enemy', damage * 1.33);
    f.cool = 2.47 * recoveryPace(f);
    return;
  }
  for (const m of f.marks) hazard(m.x, m.y, m.r, damage, m.delay, kind, f);
  if (kind === 'anchor') f.closeIn = 0.92;
  tone(kind === 'spark' ? 'parry' : 'enemy');
}
function chargeStep(f, dt) {
  const x = f.x,
    y = f.y,
    step = f.chargeSpeed * dt;
  slide(f, cos(f.aim) * step, sin(f.aim) * step, f.rad);
  if (hypot(x - f.x, y - f.y) < step * 0.48) {
    f.rush = 0;
    f.stun = f.boss?.keeper ? 0.56 : 0.83;
    f.closeIn = 0;
    word(f, 'Staggered');
    impact('slam', f.x, f.y, 83);
  }
  for (const player of squad()) {
    const flag = player === S ? 1 : 2;
    if (player.hp && !(f.rushHit & flag) && dist(f, player) < f.rad + 28) {
      f.rushHit |= flag;
      hurt(f.boss?.keeper ? keeperDamage(f) + 12 : 36 + f.phase * 4 + pressure(f) * 6.1, f, player);
    }
  }
  if (f.rush) fx(f.x, f.y, '#ffc978', 1);
  if (f.boss?.keeper && (!f.rush || f.rush <= dt)) keeperAfterRush(f);
}

// Rows 1–3 are separately drawn actions. Zero is the original signature
// motion. Keep the selected row through strike and recovery, including charges.
const motions = [
  { traps: 1, spray: 2, rush: 3 }, // Engineer
  { volley: 1, tide: 2, anchor: 3, rush: 3 }, // Admiral
  { rush: 1, line: 2, fan: 3, knives: 3 }, // Corsair
  { smoke: 1, rush: 2, knives: 3, fan: 3 }, // Ghost
  { rush: 1, wave: 2, signal: 3, fan: 2 }, // Marshal
  { rush: 1, guard: 2, signal: 3, fan: 3 }, // Commander
  { snare: 1, fan: 2, rush: 3, cleave: 3 }, // Huntsman
  { ice: 1, wave: 2, rush: 3, fan: 1 }, // Avalanche
  { spark: 1, storm: 2, rush: 3, fan: 1 }, // Conductor
  { traps: 1, fire: 2, rush: 3, fan: 1 }, // Foundry King
  { tide: 1, anchor: 2, fan: 3, rush: 1 }, // Ferryman
  { volley: 1, rush: 2, cleave: 3, fan: 1 }, // Harrier
  { storm: 1, spark: 2, traps: 3, fan: 3, rush: 2 }, // Watchmaker
  { crash: 1, rush: 2, lock: 3, fan: 3 }, // Locksmith
  { knives: 1, snare: 2, rush: 3, fan: 1 }, // Falcon
  { volley: 1 },
  { knives: 1 },
  { rally: 1 },
  { volley: 1 },
  { brace: 1 },
  { traps: 1 },
  { ice: 1 },
  { spark: 1 },
  { snare: 1 },
];
function attackStrip(f) {
  if (f.boss?.keeper) return keeperRow(f);
  if (f.retainer) {
    const alternate = (f.attack || f.lastMove) === patrolMoves[f.role][1];
    return 'retainer' + f.retainer.index + '-' + (alternate && (f.cast || f.flash || f.recovery) ? 1 : 0);
  }
  const k = arts(f),
    type = f.attack || f.lastMove,
    n = motions[k]?.[type];
  return 'stance' + k + (n && (f.cast || f.flash || f.rush || f.recovery) ? '-' + n : '');
}
function drawingFrame(f) {
  if (f.cast > 0 && f.cast / f.wind > (f.boss?.keeper ? 0.91 : 0.78) && attackStrip(f).includes('-'))
    return 0;
  return pose(f);
}
