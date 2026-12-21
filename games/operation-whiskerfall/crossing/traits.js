'use strict';
// These passives belong to the body piece. Switching a helmet, weapon,
// gadget or order never removes one or resets its recharge time.
const armorTraits = {
  armor_6: {
    name: 'Kiln salvo',
    cooldown: 6,
    info: 'A charged melee hit or the first shot after reloading fires three burning bolts.',
    row: 0,
  },
  armor_7: {
    name: 'Solar wings',
    cooldown: 6,
    info: 'A perfect dodge or parry sends eight sun blades outward and restores 18 stamina.',
    row: 1,
  },
  armor_rimeheart: {
    name: 'Winter’s answer',
    cooldown: 6,
    info: 'Ignore cold slows. Taking damage or perfectly dodging releases a freezing pulse.',
    row: 2,
  },
  armor_venomskin: {
    name: 'Viper’s kiss',
    cooldown: 3,
    info: 'Weapon hits poison a foe. Defeat a poisoned foe to recover 12 health. Take 75% less venom damage.',
    row: 3,
  },
  armor_cinderproof: {
    name: 'Molten trail',
    cooldown: 2.4,
    info: 'Take 70% less fire damage. Dodge to leave a trail of hot coals for two seconds.',
    row: 4,
  },
  armor_phaseweave: {
    name: 'Night veil',
    cooldown: 12,
    info: 'Dodges protect you for an extra 0.25s. Defeating a foe grants a 42-point shield for two seconds.',
    row: 5,
  },
  armor_recon_breakwater: {
    name: 'Breaker',
    cooldown: 4,
    info: 'Heavy melee hits unleash a wave that pushes enemies back. Heavy strikes stagger guards 0.4s longer. Move 17% and reload 10% slower.',
    row: 6,
    move: 0.83,
    reload: 1.1,
  },
  armor_seabeast: {
    name: 'Kraken’s grasp',
    cooldown: 6,
    info: 'Land three separate shots on the same foe to summon a tentacle that hits and chills. Dodge to leave slowing ink for two seconds, once every 10s.',
    row: 7,
  },
  vest_6: {
    name: 'Pressure release',
    cooldown: 8,
    info: 'Taking damage vents steam. Knock nearby foes away and recover 22 stamina.',
    row: 8,
  },
  vest_7: {
    name: 'Falling stars',
    cooldown: 7,
    info: 'Finish a reload or land a third melee strike to call down starlight on up to three nearby enemies.',
    row: 9,
  },
  coat_6: {
    name: 'Ash riposte',
    cooldown: 5,
    info: 'A perfect dodge or parry retaliates with a burning saber stroke against the nearest foe.',
    row: 10,
  },
  coat_7: {
    name: 'Seraph’s grace',
    cooldown: 24,
    info: 'Survive a hit with less than 35% health to heal yourself and nearby scouts for 36 health.',
    row: 11,
  },
  armor_emberbastion: {
    name: 'Bastion',
    cooldown: 12,
    info: 'After taking health damage, brace for two seconds to take 20% less damage from further hits.',
    row: 12,
  },
  armor_recon_riveter: {
    name: 'Rivet recoil',
    cooldown: 4,
    info: 'Take 22% less damage from hits of 32 or more. Heavy hits fire a return bolt. Move 14% slower.',
    row: 13,
    move: 0.86,
  },
  armor_lastwatch: {
    name: 'Last watch',
    cooldown: 8,
    info: 'Perfectly dodge a projectile for a 35-point shield lasting two seconds. Securing a camp also grants it.',
    row: 14,
  },
  armor_galeweave: {
    name: 'Tailwind',
    cooldown: 8,
    info: 'Finishing a reload grants 15% more speed for two seconds. Your next shot or volley within three seconds hits 20% harder.',
    row: 15,
  },
  armor_rollshell: {
    name: 'Shell roll',
    cooldown: 0,
    info: 'Dodges recover 18% faster and push nearby foes away.',
    roll: 0.82,
  },
  armor_wayfarer: {
    name: 'Wayfarer',
    cooldown: 0,
    info: 'Move 14% faster. Dodge to load three rounds into your active gun.',
    move: 1.14,
  },
  armor_blackglass: {
    name: 'Slipstream',
    cooldown: 0,
    info: 'Dodging adds 12% speed for two seconds and shortens your next reload within three seconds by 20%.',
  },
  armor_recon_reedrunner: { name: 'Dispatch', cooldown: 0, info: 'Move 15% faster.', move: 1.15 },
  armor_recon_sluice: {
    name: 'Water seals',
    cooldown: 0,
    info: 'Dodge recovery is 22% faster. Reloads take 12% longer.',
    reload: 1.12,
    roll: 0.78,
  },
  armor_recon_railcoat: {
    name: 'Cartridge sling',
    cooldown: 0,
    info: 'Reloads take 26% less time. Move 6% slower.',
    move: 0.94,
    reload: 0.74,
  },
  armor_recon_lantern: {
    name: 'Guiding light',
    cooldown: 0,
    info: 'A perfect dodge loads three rounds into your active firearm.',
  },
  armor_recon_medic: {
    name: 'Field dressing',
    cooldown: 0,
    info: 'Using a medkit also heals nearby allies for 24% of their maximum health. Move 5% slower.',
    move: 0.95,
  },
  armor_recon_rigger: {
    name: 'Coil cooling',
    cooldown: 0,
    info: 'Cool weapon heat 65% faster. Dodge recovery takes 15% longer.',
    roll: 1.15,
  },
};
// The row selects a sprite sheet. Combat rules use equipment ids so sorting this catalog cannot change a power.
const traitFor = (p) => armorTraits[p.kit.armor];
const traitTime = (p, key = p.kit.armor) => max(0, (p.perks?.[key] || 0) - S.seconds);
const sigils = [];
function validTraits(p) {
  p.perks ??= {};
  return (
    typeof p.perks === 'object' &&
    !Array.isArray(p.perks) &&
    Object.entries(p.perks).every(
      ([id, t]) => (Object.hasOwn(armorTraits, id) || id === 'ink') && Number.isFinite(t) && t >= 0,
    )
  );
}
function traitDetails(item, p) {
  const row = armorTraits[item.id];
  if (!row) return '';
  const { name, cooldown: cd, info } = row;
  const left = traitTime(p, item.id);
  return (
    '<div class="trait"><strong>' +
    name +
    '</strong> <small>' +
    (left ? Math.ceil(left) + 's left' : cd ? cd + 's recharge' : 'Passive') +
    '</small><p>' +
    info +
    '</p></div>'
  );
}
function spendTrait(p, key = p.kit.armor) {
  if (!p.hp || (key !== 'ink' && !armorTraits[key]) || traitTime(p, key)) return false;
  p.perks ??= {};
  p.perks[key] = S.seconds + (key === 'ink' ? 10 : armorTraits[key].cooldown);
  return true;
}
function badge(row, o, width, life = 0.64, front = true, follow = false, flip = false) {
  sigils.push({ row, ...groundPoint(o), width, life, front, age: 0, owner: follow ? o : null, flip });
}
function traitBadge(p, at = p, w = 136, life = 0.64, front = true) {
  const { row } = traitFor(p);
  badge(row, at, w, life, front, p === at, cos(motionOf(p).aim) < 0);
  tone([1, 5, 11, 14].includes(row) ? 'heal' : 'parry');
}
function traitSpeed(p, m) {
  const armor = p.kit.armor,
    base = traitFor(p)?.move ?? 1;
  return (
    base *
    (m.quickStep > S.seconds
      ? armor === 'armor_blackglass'
        ? 1.12
        : armor === 'armor_galeweave'
          ? 1.15
          : 1
      : 1)
  );
}
function reloadFactor(p, m) {
  const armor = p.kit.armor;
  if (armor === 'armor_blackglass' && m.fastReload > S.seconds) {
    m.fastReload = 0;
    return 0.8;
  }
  return traitFor(p)?.reload ?? 1;
}
function loaded(p, m) {
  if (p.kit.armor === 'armor_6') m.kiln = true;
  if (p.kit.armor === 'vest_7') callStars(p);
  if (p.kit.armor === 'armor_galeweave' && spendTrait(p)) {
    m.quickStep = S.seconds + 2;
    m.gale = S.seconds + 3;
    traitBadge(p, p, 108, 0.74, false);
  }
}
function loadThree(p) {
  const i = weapon(p);
  if (!i.gun) return;
  const old = p.ammo[i.id] ?? i.magazine;
  p.ammo[i.id] = min(i.magazine, old + 3);
  if (old < p.ammo[i.id]) {
    word(p, '+' + (p.ammo[i.id] - old) + ' rounds', '#a6ffdc');
    flareFrame(1, p, 76, 0.38, 0, p);
  }
}
function dodgeTraits(p, m) {
  const armor = p.kit.armor;
  m.roll *= traitFor(p)?.roll ?? 1;
  if (armor === 'armor_cinderproof' && spendTrait(p)) {
    specialField('embers', p, 57, 2.36, p, { tracks: [groundPoint(p)], hits: new Map() });
    badge(4, p, 114, 0.69, false);
  }
  if (armor === 'armor_phaseweave') {
    m.inv = max(0.525, m.inv);
    badge(5, p, 91, 0.48, false);
  }
  if (armor === 'armor_seabeast' && spendTrait(p, 'ink')) specialField('ink', p, 106, 2, p);
  if (armor === 'armor_rollshell') {
    for (const f of targetInSight(p, 121))
      if (!f.boss) {
        const a = angle(p, f);
        slide(f, cos(a) * 67, sin(a) * 67, f.rad);
      }
    burst(27, p, 92, 0.32, 4);
  }
  if (armor === 'armor_wayfarer') loadThree(p);
  if (armor === 'armor_blackglass') {
    m.quickStep = S.seconds + 2;
    m.fastReload = S.seconds + 3;
    badge(15, p, 73, 0.37, false);
  }
}
function pulseIce(p) {
  if (!spendTrait(p)) return;
  traitBadge(p, p, 162, 0.7, false);
  specialField('frost_nova', p, 209, 0.58, p, { damage: 44, hit: new Set() });
}
function traitWard(p, value) {
  const m = motionOf(p);
  m.wardEnds = S.seconds + 2;
  m.wardHP = value;
  traitBadge(p, p, 124, 0.74, false);
}
function perfectTrait(p, from, parry = false) {
  const armor = p.kit.armor;
  if (armor === 'armor_7' && spendTrait(p)) {
    traitBadge(p, p, 222, 0.87, false);
    p.stamina = min(maxStamina(p), p.stamina + 18);
    for (let i = 0; i < 8; i++)
      shot(p, motionOf(p).aim + (TAU * i) / 8, 648, 59, 388, false, {
        owner: p,
        type: 'plasma',
        kind: 'sun',
        pierce: 1,
        color: '#ffe585',
      });
  }
  if (parry) return ashReply(p);
  if (armor === 'armor_rimeheart') pulseIce(p);
  if (armor === 'armor_lastwatch' && from?.enemy && from.seen && spendTrait(p)) traitWard(p, 35);
  if (armor === 'armor_recon_lantern') loadThree(p);
  ashReply(p);
}
function ashReply(p) {
  if (p.kit.armor !== 'coat_6') return;
  const f = nearestEnemy(p, 297);
  if (!f || !spendTrait(p)) return;
  traitBadge(p, f, 175, 0.56);
  hit(f, 114, angle(p, f), 34, true, p);
  f.burn = 3;
  f.burnOwner = p;
}
function armorGuard(p, n, source) {
  const armor = p.kit.armor,
    m = motionOf(p);
  if (
    armor === 'armor_venomskin' &&
    (source?.kind === 'needle' ||
      (source?.source?.boss?.item === 'armor_venomskin' && source.kind === 'knives'))
  )
    n *= 0.25;
  if (armor === 'armor_cinderproof' && (source?.kind === 'fire' || source?.element === 'fire')) n *= 0.3;
  if (armor === 'armor_emberbastion' && m.braced > S.seconds) n *= 0.8;
  if (armor === 'armor_recon_riveter' && n >= 32) n *= 0.78;
  return n;
}
function absorbWard(p, n) {
  const m = motionOf(p);
  if (!(m.wardHP > 0 && m.wardEnds > S.seconds)) return n;
  const absorbed = min(n, m.wardHP);
  m.wardHP -= absorbed;
  if (n <= absorbed) m.inv = 0.22;
  flareFrame(6, p, 123, 0.32, 16, p);
  word(p, 'Ward −' + absorbed, '#95f5ff');
  return n - absorbed;
}
function tookDamage(p, raw) {
  if (!p.hp) return;
  const armor = p.kit.armor;
  if (armor === 'armor_rimeheart') pulseIce(p);
  if (armor === 'vest_6' && spendTrait(p)) {
    p.stamina = min(maxStamina(p), p.stamina + 22);
    traitBadge(p, p, 158, 0.63, false);
    specialField('shockwave', p, 218, 0.58, p, { hit: new Set(), damage: 57 });
  }
  if (armor === 'coat_7' && p.hp < life(p) * 0.35 && spendTrait(p)) {
    traitBadge(p, p, 188, 0.9, false);
    for (const ally of squad()) if (dist(p, ally) < 278 && clearLine(p, ally)) medic(ally, 36);
  }
  if (armor === 'armor_emberbastion' && spendTrait(p)) {
    motionOf(p).braced = S.seconds + 2;
    traitBadge(p, p, 135, 0.79);
  }
  if (armor === 'armor_recon_riveter' && raw >= 32) {
    const f = nearestEnemy(p, 530);
    if (f && spendTrait(p)) {
      traitBadge(p, p, 106, 0.56);
      shot(p, angle(p, f), 836, 70, 563, false, {
        owner: p,
        type: 'rifle',
        force: 24,
        breaks: true,
        color: '#b1faff',
      });
    }
  }
}
function armVolley(p) {
  const m = motionOf(p),
    armor = p.kit.armor;
  if (armor === 'armor_6' && m.kiln) {
    m.kiln = false;
    kilnSalvo(p);
  }
  if (armor === 'armor_galeweave' && m.gale > S.seconds) {
    m.gale = 0;
    return 1.2;
  }
  return 1;
}
function kilnSalvo(p) {
  if (!spendTrait(p)) return;
  const a = motionOf(p).aim;
  traitBadge(p, atPoint(p, 72, a), 137, 0.54);
  for (const side of [-1, 0, 1])
    shot(p, a + side * 0.23, 692, 55, 412, false, {
      owner: p,
      burn: true,
      type: 'plasma',
      force: 8,
      flame: true,
      color: '#ff8538',
    });
}
function callStars(p) {
  const targets = targetInSight(p, 426).slice(0, 3);
  if (!targets.length || !spendTrait(p)) return;
  for (const f of targets) {
    traitBadge(p, f, 168, 0.6);
    specialField('star', f, 67, 0.55, p, { target: f, next: 0.26 });
  }
}
function meleeTrait(p, f, impact, charged, third) {
  const armor = p.kit.armor;
  if (armor === 'armor_6' && charged) kilnSalvo(p);
  if (armor === 'vest_7' && third) callStars(p);
  if (armor === 'armor_recon_breakwater' && impact) {
    if (!f.boss) f.stun += 0.4;
    if (spendTrait(p)) {
      const a = motionOf(p).aim;
      traitBadge(p, atPoint(p, 94, a), 185, 0.58);
      for (const e of targetInSight(p, 211, 1.32)) hit(e, 56, angle(p, e), 81, true, p);
    }
  }
  venomHit(p, f);
}
function venomHit(p, f) {
  if (!f.hp || p.kit.armor !== 'armor_venomskin' || !spendTrait(p)) return;
  traitBadge(p, f, 99, 0.6);
  f.toxin = min(5, (f.toxin || 0) + 2);
  f.poison = 3;
  f.poisonOwner = p;
}
function firearmTrait(b, f) {
  const v = b.volley;
  if (!v || !f.hp || v.tagged.has(f)) return;
  // A shotgun is one trigger pull, irrespective of how many pellets
  // landed. The two scouts track the same target independently.
  v.tagged.add(f);
  const { p } = v;
  if (!p.hp || p.kit.armor !== v.armor) return;
  venomHit(p, f);
  if (p.kit.armor !== 'armor_seabeast' || traitTime(p)) return;
  const m = motionOf(p);
  m.strikes = m.marked === f ? m.strikes + 1 : 1;
  m.marked = f;
  if (m.strikes < 3 || !spendTrait(p)) return;
  m.strikes = 0;
  m.marked = null;
  traitBadge(p, f, 191, 0.67);
  f.chill = max(f.chill, 1.5);
  hit(f, 40 * (1 + total('bonus', p)), b.a, 12, false, p);
}
function defeatTrait(f, p) {
  if (!p?.hp || f.decoy) return;
  const armor = p.kit.armor;
  if (armor === 'armor_venomskin' && (f.poison || f.toxin)) medic(p, 12);
  if (armor === 'armor_phaseweave' && spendTrait(p)) traitWard(p, 42);
}
function traitField(s) {
  const t = s.time,
    p = s.p;
  if (s.kind === 'star' && t >= s.next) {
    s.next = Infinity;
    for (const f of foes)
      if (f.hp > 0 && dist(s, f) < s.r && clearLine(s, f)) hit(f, 67, angle(p, f), 12, true, p);
  }
  if (s.kind === 'ink')
    for (const f of foes) {
      if (!f.boss && f.hp && dist(s, f) < s.r && clearLine(s, f)) f.chill = max(0.38, f.chill);
    }
  if (s.kind !== 'embers') return;
  if (t < 0.3 && motionOf(p).dash && dist(s.tracks.at(-1), p) > 34) s.tracks.push(groundPoint(p));
  for (const f of foes) {
    if (!f.hp || (s.hits.get(f) || 0) > t || !s.tracks.some((o) => dist(o, f) < s.r && clearLine(o, f)))
      continue;
    s.hits.set(f, t + 0.5);
    hit(f, 16, 0, 0, false, p);
    f.burn = 1.25;
    f.burnOwner = p;
  }
}
function advanceSigils(dt) {
  for (let j = sigils.length - 1; j >= 0; j--) {
    const s = sigils[j];
    s.age += dt;
    if (s.age >= s.life) sigils.splice(j, 1);
  }
}
function paintTraits(t, front) {
  for (const s of sigils) {
    if (s.front !== front) continue;
    const age = s.age / s.life,
      o = s.owner || s,
      w = s.width;
    const wing = s.row === 1 || s.row === 11;
    const base = o.y * D + (wing ? 29 : 6);
    const a = art['trait' + s.row],
      z = a.height,
      f = min(3, floor(age * 4));
    c.save();
    c.translate(o.x, base);
    if (s.flip) c.scale(-1, 1);
    c.globalAlpha = clamp(4.4 * (1 - age), 0, 1) * (front && s.owner ? 0.74 : 1);
    glow(0, -w * 0.34, w * 0.62, traitColors[s.row], 0.61 * (1 - age), 0.78);
    c.drawImage(a, z * f, 0, z, z, -w / 2, -w, w, w);
    c.restore();
  }
  if (front) return;
  for (const p of squad()) {
    if (!p.hp) continue;
    const m = motionOf(p),
      row = traitFor(p)?.row;
    if (m.wardEnds > S.seconds && m.wardHP > 0) {
      motif('magic0', p.x, p.y * D - 25, 118, 0.08 * sin(t * 4), 100);
      label(String(m.wardHP), p.x, p.y * D - 80, '#88fffc', 13);
    }
    if (p.kit.armor === 'armor_emberbastion' && m.braced > S.seconds)
      motif('magic6', p.x, p.y * D - 8, 128, t, 71);
    if (row != null && !traitTime(p) && !m.hide) {
      const strength = m.walk ? 0.78 : 0.49;
      for (const side of [-1, 1]) {
        const a = t * 2.7 + side * 1.5;
        glow(p.x + side * (17 + 5 * cos(a)), p.y * D - 18 + 9 * sin(a), 9.6, traitColors[row], strength);
      }
    }
  }
  for (const s of fields) {
    if (s.kind === 'ink') {
      c.save();
      c.globalAlpha = min(1, (s.life - s.time) * 3) * 0.81;
      motif('magic2', s.x, s.y * D, s.r * 2.2, -t * 1.32, s.r * 1.6);
      c.restore();
    } else if (s.kind === 'embers') {
      const sheet = art.trait4,
        h = sheet.height;
      c.save();
      c.globalAlpha = min(1, (s.life - s.time) * 2.3);
      for (const [i, o] of s.tracks.entries()) {
        const idx = min(3, floor(s.time * 1.47 + 0.17 * i));
        c.drawImage(sheet, h * idx, 0, h, h, o.x - 48, o.y * D - 54, 96, 80);
      }
      c.restore();
    }
  }
}
const traitColors = [
  '255,129,38',
  '255,217,81',
  '93,225,255',
  '153,255,75',
  '255,81,35',
  '185,113,255',
  '132,216,252',
  '58,250,221',
  '255,157,41',
  '255,236,126',
  '255,77,43',
  '255,122,252',
  '255,103,49',
  '150,221,254',
  '123,217,255',
  '87,255,172',
];
