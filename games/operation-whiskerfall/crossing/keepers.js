'use strict';
// Each keeper owns a unique suit and one distinct four-row animation set.
// Required progress only counts the nine regional liberation battles.
const keepers = [
  [1, 7, 'Kilnfang', 9, 'armor_6', 'fire', '255,93,30', 'crash', 'fire', 'cleave'],
  [17, 9, 'The Sun Regent', 5, 'armor_7', 'storm', '255,190,60', 'slam', 'guard', 'cleave'],
  [14, 6, 'Queen Hoarfrost', 7, 'armor_rimeheart', 'ice', '79,202,255', 'crash', 'ice', 'wave'],
  [12, 5, 'The Basilisk', 6, 'armor_venomskin', 'snare', '111,255,73', 'cleave', 'knives', 'snare'],
  [9, 6, 'Cinderhorn', 4, 'armor_cinderproof', 'fire', '255,111,35', 'slam', 'wave', 'fan'],
  [11, 8, 'The Night Oracle', 3, 'armor_phaseweave', 'storm', '176,75,255', 'storm', 'line', 'smoke'],
  [2, 5, 'Admiral Coral', 1, 'armor_recon_breakwater', 'tide', '44,208,252', 'crash', 'tide', 'anchor'],
  [4, 6, 'The Leviathan', 10, 'armor_seabeast', 'tide', '49,252,207', 'cleave', 'tide', 'fan'],
  [0, 5, 'Baron Brass', 0, 'vest_6', 'traps', '246,138,22', 'spray', 'traps', 'guard'],
  [15, 7, 'Solstice', 14, 'vest_7', 'spark', '252,218,75', 'snipe', 'fan', 'spark'],
  [6, 6, 'Ash Marshal', 11, 'coat_6', 'fire', '251,88,19', 'cleave', 'knives', 'fire'],
  [10, 8, 'The Seraph', 8, 'coat_7', 'storm', '255,131,227', 'spark', 'line', 'storm'],
  [16, 7, 'The Iron Citadel', 13, 'armor_emberbastion', 'lock', '255,139,54', 'guard', 'crash', 'lock'],
  [7, 5, 'The Riveter', 12, 'armor_recon_riveter', 'traps', '182,217,255', 'slam', 'volley', 'traps'],
].map(([v, need, name, mode, item, element, hue, primary, secondary, third], index) => {
  const drops = [item];
  const hat = matchingHelm(item) || { vest_6: 'cap_6', vest_7: 'cap_7' }[item];
  if (hat) drops.push(hat);
  const i = items[item];
  i.rarity = 4;
  i.health += 19 + (need - 5) * 4;
  i.bonus = 0.07 + 0.01 * (need - 5);
  i.armor = max(i.armor, 0.24) + 0.041;
  i.region = floor(v / 2);
  i.info = 'Trophy of ' + name + '. Reinforces your armor and increases both melee and firearm damage.';
  return {
    id: index + 45,
    index,
    v,
    r: floor(v / 2),
    need,
    name,
    mode,
    item,
    drops,
    major: true,
    keeper: true,
    site: 'The inner vault',
    element,
    hue,
    moves: [primary, secondary, third, 'rush'],
  };
});
const keeperAt = (v) => keepers.find((k) => k.v === v);
const keeperOf = (id) => keepers.find((k) => k.drops.includes(id));
const liberated = () => zones.filter((z) => S.dead.includes(z.r)).length;
const trialOpen = (k) => !!k && S.clears[k.v] > 0 && liberated() >= k.need;
function trialRequirement(k) {
  const free = liberated();
  return (
    (S.clears[k.v] ? 'Vault cleared' : 'Clear all three floors') +
    ' · ' +
    min(k.need, free) +
    ' / ' +
    k.need +
    ' regions liberated'
  );
}
function trialCard(v, atDoor = false) {
  const k = keeperAt(v);
  if (!k) return '';
  const won = S.trials.includes(k.index),
    ready = trialOpen(k);
  const text = atDoor
    ? ready
      ? hasShortcut(k)
        ? won
          ? 'Challenge again'
          : 'Challenge ' + k.name
        : 'Enter the guard halls'
      : 'Trial locked'
    : 'Track vault';
  return (
    '<article class="trialCard"><div class="trialArt">' +
    icon('keeper' + k.index + '-0', k.name) +
    icon(items[k.item].icon) +
    '</div>' +
    '<div><small>' +
    (won ? 'VICTORY' : 'INNER VAULT') +
    '  ◆  ' +
    (k.need === 9 ? 'FINAL TRIAL' : 'EXTREME') +
    '</small><h3>' +
    k.name +
    '</h3>' +
    '<p>' +
    k.drops.map((id) => items[id].name).join(' + ') +
    '</p><p>' +
    trialRequirement(k) +
    '</p>' +
    btn(
      (atDoor ? 'challenge:' : 'vaultPin:') + v,
      atDoor && defense ? 'Defend camp first' : text,
      ready ? 'primary' : '',
      atDoor && (!ready || !!defense),
    ) +
    '</div></article>'
  );
}
function spawnKeeper(u) {
  const k = u.trial;
  const f = spawn(u.x, u.y - 201, u.r, 'boss', k);
  f.rad = 37;
  const strength = k.need - 5;
  f.baseHealth = 15400 + strength * 2550 + (k.need === 9 ? 3600 : 0);
  f.max = f.hp = round(f.baseHealth * (mate() ? 1.84 : 1));
  f.shield = round(f.baseHealth * 0.04);
  f.aggro = true;
  f.combo = 0;
  f.cool = 0.83;
  f.phase = 1;
  f.closeIn = 0;
  u.guardian = f;
  u.pulse = 3.55;
  if ([1, 3, 8, 12].includes(k.index)) callGuards(u, f);
  u.door.title = 'Sealed inner vault';
  return f;
}
function keeperDamage(f) {
  return 87 + (f.boss.need - 5) * 8 + (f.phase - 1) * 12;
}
function planKeeper(f, d, los, player) {
  const k = f.boss;
  if (!los) return k.moves[1];
  if (d > 206 && !f.closeIn && f.lastMove !== 'rush' && clearLine(f, player, f.rad, false)) return 'rush';
  const order = f.phase === 1 ? [0, 1, 2, 3] : f.phase === 2 ? [1, 3, 0, 2, 1, 0] : [3, 2, 0, 1, 3, 0, 2, 1];
  let type = k.moves[order[(f.combo + k.index) % order.length]];
  if (type === 'rush' && f.lastMove === 'rush') type = k.moves[0];
  if (meleeMoves.includes(type) && d > 219) type = k.moves[1];
  return type;
}
function keeperRow(f) {
  const m = f.attack || f.lastMove;
  const n = f.cast || f.flash || f.rush || f.recovery ? f.boss.moves.indexOf(m) : 0;
  return 'keeper' + f.boss.index + '-' + max(0, n);
}
function keeperPulse(u) {
  const f = u.guardian;
  if (!f?.hp) return;
  const k = u.trial,
    phase = f.phase;
  u.pulse = 4.28 - phase * 0.57 - (k.need - 5) * 0.104;
  if (k.index === 3 || k.index === 8 || k.index === 13) u.pulse -= 0.7;
  // Telegraph the exact impact points. A fast line through the arena,
  // a staggered ring, and a double strike alternate in the final phase.
  const pattern = (u.cycle + k.index) % 3;
  const players = squad().filter((p) => p.hp);
  if (!players.length) return;
  const aim = players[u.cycle % players.length];
  const angle0 = angle(f, aim);
  const n = pattern === 1 ? 4 + phase : pattern === 0 ? 3 + phase : phase + 1;
  const delay = 0.89 - 0.09 * phase;
  for (let j = 0; j < n; j++) {
    const a = pattern === 0 ? angle0 + PI / 2 : angle0 + (TAU * j) / max(1, n - 1);
    const d = pattern === 0 ? (j - floor(n * 0.5)) * 128 : pattern === 1 && j ? 158 : 0;
    const o = atPoint(aim, d, a);
    if (abs(o.x - u.x) > u.w - 16 || abs(o.y - u.y) > u.h - 16) continue;
    hazard(
      o.x,
      o.y,
      pattern === 2 ? 116 : 88,
      keeperDamage(f) * 0.77,
      delay + j * (pattern === 2 ? 0.38 : 0.085),
      k.element,
      f,
    );
  }
  u.cycle++;
  tone('wind');
}
function keeperTransition(f, player) {
  f.shield = round(f.baseHealth * (f.phase === 2 ? 0.07 : 0.04));
  f.cool = 0.29;
  f.closeIn = 0;
  f.combo++;
  callGuards(chamber, f);
  chamber.pulse = min(0.62, chamber.pulse);
  word(f, 'Phase ' + f.phase, '#ffd780');
  flareFrame({ ice: 5, storm: 3, fire: 0, tide: 6 }[f.boss.element] ?? 4, f, 238, 0.57, 8);
  // The weapon lift marks the start of this attack. The target is locked.
  telegraph(f, f.boss.moves[1], player);
  f.wind = f.cast = 0.71;
}
function winTrial(f) {
  const u = chamber,
    k = f.boss;
  if (!u || u.trial !== k || u.won) return;
  unlockGate(u);
  u.door.title = 'Return to the street';
  if (!S.trials.includes(k.index)) S.trials.push(k.index);
  // A rematch awards the same trophy. The linked headpiece is a one-time bonus.
  const duplicate = grant(k.item);
  for (const id of k.drops.slice(1)) if (!S.bag.includes(id)) grant(id);
  for (const enemy of foes) if (enemy !== f && enemy.hp > 0) fall(enemy);
  S.keys += 2;
  S.coins += 166;
  S.scrap += 34;
  S.med += 3;
  S.parts[k.r] += 9;
  for (const p of squad()) {
    p.hp = life(p);
    Object.assign(motionOf(p), { inv: 3, down: false });
  }
  clearSpecials();
  hazards.length = bullets.length = 0;
  save();
  afterVictory(f, k.item, k.name, k, duplicate);
}

// Guard formations vary by lord. The six solo encounters have no adds.
const retainers = [
  [1, 'Solar Lionguard', 'shield', 'lock'],
  [2, 'Glacial Howler', 'frost', 'ice'],
  [3, 'Thorn Fang', 'tracker', 'snare'],
  [5, 'Rift Hunter', 'knife', 'storm'],
  [6, 'Tidebreaker', 'shield', 'tide'],
  [8, 'Boiler Crew', 'bomber', 'fire'],
  [11, 'Storm Herald', 'coil', 'spark'],
  [12, 'Siege Guard', 'guard', 'traps'],
].map(([keeper, title, role, element], index) => ({
  keeper,
  title,
  role,
  element,
  index,
  venom: index === 2,
}));
function addGuard(u, index, x, y, rank = 1) {
  const def = retainers[index];
  const f = spawn(u.x + x, u.y + y, u.r, def.role, null, u.trial?.id ?? u.routeTo?.id ?? -2);
  f.retainer = def;
  f.rad = 20;
  Object.assign(f, safeAt(f.x, f.y, 20));
  f.hp = f.max = round((310 + rank * 96) * (mate() ? 1.37 : 1));
  f.shield = f.role === 'shield' ? 136 : 0;
  f.phase = rank;
  f.aggro = true;
  f.cool = 0.88 + 0.2 * rank;
  f.title = def.title;
  flareFrame(def.index % 2 ? 3 : 4, f, 114, 0.55);
  return f;
}
function callGuards(u, f) {
  const escort = retainers.find((e) => e.keeper === u.trial.index);
  if (!escort) return;
  const left = foes.filter((m) => m.hp > 0 && m.retainer).length;
  const n = escort.keeper === 1 ? 2 : f.phase === 3 ? 2 : 1;
  for (let j = left; j < n; j++) {
    const side = (u.cycle + j + f.phase) % 2 ? 1 : -1;
    const guard = addGuard(u, escort.index, side * 365, -195 + 155 * j, f.phase);
    guard.cool += 0.31 * j;
  }
}
function keeperStrike(f, type) {
  const k = f.boss;
  // Link the boss's mark to an element. Frost slows movement, venom
  // strips endurance. Damage still goes through dodge and barrier checks.
  const where = f.dest || f;
  if (type === 'rush') {
    f.launch = groundPoint(f);
    return;
  }
  if (type === 'guard') {
    f.shield = max(f.shield, 145 + 64 * f.phase);
    for (let m of foes) if (m.retainer && dist(f, m) < 260) m.protect = 1.6;
  }
  if ((k.index === 0 && type === 'crash') || (k.index === 4 && type === 'slam')) {
    const a = f.aim;
    for (let i = 0; i < 3; i++) {
      const at = atPoint(f, 160 + i * 76, a);
      hazard(at.x, at.y, 88, keeperDamage(f) * 0.85, 0.34 + 0.093 * i, 'fire', f);
    }
  }
  if (k.index === 1 && type === 'cleave') {
    for (let j of [-1, 1]) {
      const a = f.aim + j * 1.19;
      const at = atPoint(f, 149, a);
      hazard(at.x, at.y, 106, keeperDamage(f), 0.55, 'storm', f);
    }
  }
  if ((k.index === 2 && type === 'wave') || (k.index === 7 && type === 'cleave')) {
    for (let j = -2; j <= 2; j++) {
      const a = f.aim + j * 0.46,
        at = atPoint(f, 226, a);
      hazard(at.x, at.y, 76, keeperDamage(f) * 0.87, 0.442 + 0.044 * abs(j), k.element, f);
    }
  }
  if ((k.index === 3 && type === 'snare') || (k.index === 8 && type === 'traps')) {
    // Fan out a second trap front to catch a player circling nonstop.
    const a = angle(f, where);
    for (let sign of [-1, 1]) {
      let at = atPoint(where, 139, a + (sign * PI) / 2);
      hazard(at.x, at.y, 86, keeperDamage(f) * 0.81, 0.63, k.element, f);
    }
  }
  if (k.index === 9 && type === 'snipe') {
    for (let j of [-1, 1]) {
      const at = atPoint(where, 104, f.aim + (j * PI) / 2);
      hazard(at.x, at.y, 79, keeperDamage(f) * 0.83, 0.58, 'spark', f);
    }
  }
  if (k.index === 10 && type === 'cleave') {
    for (let j = 0; j < 4; j++) {
      const at = atPoint(f, 124, f.aim - 1.2 + j * 0.8);
      hazard(at.x, at.y, 76, keeperDamage(f) * 0.72, 0.36 + j * 0.079, 'fire', f);
    }
  }
}
function keeperAfterRush(f) {
  if (!f.launch) return;
  const origin = f.launch;
  f.launch = null;
  if (f.boss.index === 10 || f.boss.index === 13 || f.boss.index === 11) {
    const n = floor(dist(origin, f) / 101);
    for (let j = 0; j < n; j++) {
      const at = atPoint(origin, 46 + j * 101, angle(origin, f));
      hazard(at.x, at.y, 67, keeperDamage(f) * 0.69, 0.37 + j * 0.07, f.boss.element, f);
    }
  }
}
function callout(o, n, color) {
  // One rolling total per burst. Keep the face and weapon hand readable.
  const existing = calls.find((p) => p.owner === o && p.t > 0.31);
  if (existing) {
    existing.sum += n;
    existing.str = existing.sum;
    if (color === '#ffcc5a') existing.color = color;
    return;
  }
  calls.push({
    x: o.x + (o.boss ? (cos(o.aim) > 0 ? -64 : 64) : 21),
    y: o.y - (o.boss ? 110 : 0),
    str: n,
    sum: n,
    owner: o,
    t: 0.7,
    color,
  });
}
