'use strict';
// In the ledger a skill stores its attained rank and two fork choices.
// The live payload always snapshots that cast's strength and specialization.
const companionOrders = [
  [
    'shadow_dash',
    'Shadow Dash',
    'Mobility',
    8,
    267,
    52,
    'Slip through enemies and strike along the way.',
    'Pearl’s Photograph',
    (s) => benefit('photo', s),
  ],
  [
    'medics_call',
    'Medic’s Call',
    'Support',
    17,
    240,
    46,
    'Heal every nearby scout. Improves with Lumi’s field training.',
    'A Bag for Lumi',
    (s) => mainFinished(3, s),
  ],
  [
    'guardian',
    'Mechanical Guardian',
    'Support',
    24,
    440,
    17,
    'Place a turret that tracks and fires at nearby threats.',
    'The Apprentice',
    (s) => mainFinished(11, s),
  ],
  [
    'battle_cry',
    'Battle Cry',
    'Support',
    21,
    425,
    0,
    'Rally your team for eight seconds of increased weapon damage.',
    'Old Friends',
    (s) => mainFinished(2, s),
  ],
  [
    'nine_lives',
    'Nine Lives',
    'Defense',
    47,
    120,
    0,
    'Arm a rescue for 18 seconds. The next fatal hit leaves you standing.',
    'Nine Lives or level 12',
    (s) => benefit('kittens', s),
  ],
  [
    'thunderpaw',
    'Thunderpaw',
    'Offense',
    13,
    172,
    98,
    'Strike through a foe’s guard in front of you.',
    'Level 4',
    () => false,
  ],
  [
    'smoke_screen',
    'Smoke Screen',
    'Defense',
    15,
    254,
    0,
    'Disappear in blue smoke. A guard must reacquire you.',
    'A Soldier’s Doubt',
    (s) => mainFinished(17, s),
  ],
  [
    'invention',
    'Father’s Invention',
    'Support',
    23,
    233,
    26,
    'Deploy a coil that pulses through armor and interrupts machines.',
    'Turn the Train Around',
    (s) => mainFinished(25, s),
  ],
].map(([id, name, category, cooldown, radius, damage, description, unlock, check], n) => ({
  id,
  name,
  category,
  cooldown,
  radius,
  damage,
  description,
  unlock,
  check,
  icon: 'order-art',
  cell: n,
}));
const eligibleOrder = (a, p, s = S) =>
  !!a &&
  (!a.check ||
    a.check(s) ||
    (a.id === 'nine_lives' && scoutLevel(p) >= 12) ||
    (a.id === 'thunderpaw' && scoutLevel(p) >= 4));
const paths = {
  // Focused / wide specializations at five. Each ultimate has its own
  // delivery or ally effect at ten, in addition to the chosen path.
  airstrike: [
    'Precision bombing',
    'Wide barrage',
    'Precision strike · triple center damage',
    'Thunderstorm · seven impacts',
  ],
  medic_drop: ['Trauma kit', 'Relief drop', 'Second shift · heal twice', 'Stretcher · revive at landing'],
  shockwave: ['Hammer', 'Fault line', 'Aftershock · second wave', 'Frost line · freeze the ring'],
  smoke_bomb: ['Long smoke', 'Rolling fog', 'Hearth · heals concealed allies', 'Blindside · stun pursuers'],
  artillery: ['Bullseye', 'Carpet fire', 'Siege · three center hits', 'Thunder line · four more shells'],
  lightning: ['High voltage', 'Long conductor', 'Fork · a second arc', 'Ground fault · stun each link'],
  minefield: ['Blast cap', 'Scatter mines', 'Double charge · extra explosions', 'Encircle · ten mines'],
  flame_burst: ['White heat', 'Fire break', 'Flashover · a second burst', 'Wildfire · leave burning coals'],
  reinforcements: [
    'Rifle squad',
    'Reconnaissance',
    'Crack shots · faster fire',
    'Third scout · another rifle',
  ],
  rocket_rain: ['Hot warheads', 'Wing tips', 'Hunter · double turns', 'Full salvo · four extra rockets'],
  cluster: ['Packed charge', 'Shrapnel', 'Heavy casing · double initial hit', 'Starburst · ten fragments'],
  bomber: ['Dive bomber', 'Wide wings', 'Lead ace · doubled lead run', 'Squadron · five planes'],
  dashstep: ['Lasting guard', 'Long stride', 'Slipstream · restore stamina', 'Vanish · hide on landing'],
  aegis_field: ['Heavy shield', 'Shared ward', 'Fortress · double shield', 'Shelter · party shield'],
  frost_nova: ['Deep frost', 'Whiteout', 'Winter · longer freeze', 'Ice shelf · two pulses'],
  gravity_well: ['Singularity', 'Event horizon', 'Collapse · crushing finale', 'Twin stars · second vortex'],
  mirror_ward: [
    'Silver backing',
    'Tall mirror',
    'Prism · piercing reflections',
    'Hall of mirrors · team ward',
  ],
  vital_siphon: [
    'Deep draught',
    'Open veins',
    'Transfusion · heal your team',
    'Red circle · drain eight foes',
  ],
  venom_fan: ['Strong dose', 'Long needles', 'Corrosive · burst on contact', 'Swarm · eleven darts'],
  overdrive: [
    'Hot barrel',
    'Endurance',
    'Deadeye · recover even faster',
    'Supply line · refill guns and stamina',
  ],
  field_supply: [
    'Extra rations',
    'Broad delivery',
    'Stockpile · two medkits',
    'First aid · also heal the team',
  ],
  revival_beacon: [
    'Restorative',
    'Long signal',
    'Rapid response · faster revival',
    'Full recovery · restore all health',
  ],
  orbiting_blades: ['Fine edge', 'Long tether', 'Hurricane · faster turns', 'Razor halo · six blades'],
  grapple_hook: ['Steel cable', 'Long reach', 'Breakaway · stun on arrival', 'Trident · three grapples'],
  shadow_dash: [
    'Claws',
    'Night stride',
    'Midnight · long veil and shadow trail',
    'Twilight · double trail damage and veil',
  ],
  medics_call: [
    'First responder',
    'Wide circle',
    'Ward · fast revives in a healing area',
    'Hospice · longer healing and revival area',
  ],
  guardian: [
    'Heavy gun',
    'Rangefinder',
    'Bodyguard · mobile armor and a shield',
    'Prowler · mobile armor and faster fire',
  ],
  battle_cry: [
    'Bugle',
    'Long call',
    'Vanguard · extra defense and stamina',
    'War song · extra power and recovery',
  ],
  nine_lives: [
    'Safe landing',
    'Long vigil',
    'Guardian angel · recover half health and evade',
    'Last chance · evade longer and heal',
  ],
  thunderpaw: [
    'Heavy paw',
    'Wide swing',
    'Earthshaker · full circle and stun',
    'Breaker · double damage in a circle',
  ],
  smoke_screen: [
    'Still air',
    'Blue fog',
    'Quiet step · conceal squad and stun guards',
    'Escape · hide squad, disrupt aim and restore stamina',
  ],
  invention: [
    'Capacitor',
    'Copper loop',
    'Short circuit · disable machines and stun armor',
    'Alternator · double pulse rate and stun armor',
  ],
};
const orderRank = (p, id) => p.rpg.mastery[id]?.rank || Number(p.rpg.free.includes(id));
const canOrder = (a, p) => !!a && orderRank(p, a.id) > 0;
const chargeReserve = (p) => max(0, p.rpg.reserveAt - S.seconds);
function investOrder(p, id, choice) {
  if (!Object.hasOwn(orders, id) || !eligibleOrder(orders[id], p) || unspent(p).mastery < 1) return false;
  const rank = orderRank(p, id) + 1;
  if (rank > 10 || ([5, 10].includes(rank) && !integerWithin(choice, 0, 1))) return false;
  const tree = (p.rpg.mastery[id] ??= {});
  if (rank === 5) tree.path = choice;
  if (rank === 10) tree.ultimate = choice;
  tree.rank = rank;
  return true;
}
function slotOrder(p, id, second) {
  if (!Object.hasOwn(orders, id) || !canOrder(orders[id], p) || (second && scoutLevel(p) < 5)) return false;
  if (second ? p.special === id : p.rpg.reserve === id) return false;
  if (second) p.rpg.reserve = id;
  else p.special = id;
  return true;
}
function orderBoost(p, a) {
  const { rank = 1, path, ultimate } = p.rpg.mastery[a.id] || {};
  const focus = statPoint(p, 'focus') * 0.015,
    long = path === 1;
  const potency = 1 + focus + (rank >= 2 ? 0.05 : 0) + (rank >= 6 ? 0.05 : 0) + (path === 0 ? 0.18 : 0);
  const spread = 1 + (rank >= 3 ? 0.1 : 0) + (long ? 0.22 : 0) + (rank >= 8 ? 0.06 : 0);
  const duration =
    1 +
    min(
      0.75,
      focus * 0.65 +
        (rank >= 2 ? 0.05 : 0) +
        (rank >= 6 ? 0.05 : 0) +
        (long ? 0.22 : path === 0 ? 0.18 : 0) +
        (rank >= 8 ? 0.06 : 0),
    );
  const cooldown =
    a.cooldown *
    max(0.65, 1 - 0.015 * skillPoint(p, 'charge') - (rank >= 4 ? 0.09 : 0) - (rank >= 8 ? 0.04 : 0));
  return {
    rank,
    path,
    ultimate,
    first: ultimate === 0,
    last: ultimate === 1,
    potency,
    spread,
    duration,
    r: a.radius * spread,
    n: a.damage * potency,
    cooldown: round(cooldown * 100) / 100,
    expert: rank >= 7,
  };
}
const defensiveOrders = new Set([
  'medic_drop',
  'aegis_field',
  'revival_beacon',
  'overdrive',
  'field_supply',
  'mirror_ward',
  'smoke_bomb',
  'smoke_screen',
  'battle_cry',
  'nine_lives',
  'medics_call',
  'dashstep',
]);
function masteryHint(a, n) {
  return [
    null,
    'Standard ability',
    '+5% strength',
    '+10% reach or area',
    '9% faster recharge',
    'Choose a specialization',
    '+5% strength',
    defensiveOrders.has(a.id) ? 'Activate a brief protective ward' : 'Break nearby armor on cast',
    a.id === 'airstrike' ? 'Correct the aim and shorten recharge' : '6% more reach and shorter recharge',
    defensiveOrders.has(a.id) ? 'Recover 30 stamina' : 'Release a second impact around you',
    'Choose an ultimate',
  ][n];
}
function castSignature(p, a, b) {
  if (b.rank === 1) return;
  const m = motionOf(p);
  const support = defensiveOrders.has(a.id);
  ring(p, b.rank === 10 ? '#ffe688' : b.rank >= 5 ? '#84ffdc' : '#a0c8ed', 62 + b.rank * 6, 0.4);
  if (b.rank >= 5) {
    const symbol = specialField('mastery', p, 88, 0.9, p, { boost: b });
    symbol.tone = b.path === 0 ? '#ffba53' : '#8afae6';
  }
  if (b.expert) {
    if (support) m.inv = max(m.inv, 0.72);
    else
      for (const f of targetInSight(p, max(264, b.r)))
        if (f.shield > 0) {
          f.shield = 0;
          f.stun = max(0.46, f.stun);
          flareFrame(2, f, 96, 0.38, 14);
        }
  }
  if (b.rank >= 9) {
    if (support) p.stamina = min(maxStamina(p), p.stamina + 30);
    else specialField('shockwave', p, 179, 0.56, p, { hit: new Set(), damage: 29 * b.potency });
  }
}
function snapToTarget(p, r, b) {
  const aim = pickAim(p, r);
  if (b.rank >= 8) {
    const f = nearestEnemy(aim, 152);
    if (f && dist(p, f) < r && clearLine(p, f)) return groundPoint(f);
  }
  return aim;
}

function restoreFallen(p, fraction) {
  if (p.hp) return;
  p.hp = round(life(p) * fraction);
  p.stamina = maxStamina(p) * 0.6;
  Object.assign(motionOf(p), hero(), { inv: 2, down: false });
  flareFrame(1, p, 152, 0.88, 0, p);
  word(p, 'Revived', '#91f5d1');
  tone('heal');
}
function spendNineLives(p) {
  const m = motionOf(p);
  if (!(m.lifeAt > S.seconds)) return false;
  const b = m.lifeBoost;
  p.hp = clamp(round(life(p) * (b.first ? 0.5 : b.last ? 0.31 : 0.13) * b.potency), 1, life(p));
  m.lifeAt = 0;
  m.inv = b.last ? 4.8 : b.first ? 2.4 : 1.25;
  flareFrame(1, p, 184, 0.95, 22, p);
  word(p, 'Nine lives', '#ffef95');
  return true;
}
function castCompanionOrder(a, b, p, m) {
  const { r, n, potency, duration, first, last } = b;
  switch (a.id) {
    case 'shadow_dash': {
      const start = groundPoint(p);
      specialDash(p, m, r);
      const distance = dist(p, start);
      const steps = max(1, Math.ceil(distance / 34)),
        hitList = new Set();
      for (let i = 0; i <= steps; i++) {
        const o = atPoint(start, (distance * i) / steps, m.aim);
        for (const f of foes)
          if (f.hp > 0 && dist(f, o) < 65 + f.rad && !hitList.has(f) && clearLine(o, f)) {
            hitList.add(f);
            hit(f, n, m.aim, 16, true, p);
          }
        if (b.rank === 10 && !(i % 2))
          specialField('shade', o, 58, 2.45, p, { damage: n * (last ? 0.58 : 0.29), hitList });
        fx(o.x, o.y, '#d78cff', 4, 52);
      }
      if (b.rank === 10) m.hide = (first ? 3.7 : 1.8) * duration;
      break;
    }
    case 'medics_call':
      for (const ally of squad())
        if (dist(ally, p) < r) medic(ally, n * commandBonus(p) * (1 + 0.05 * companyRank(1)));
      specialField('revival_beacon', p, r, b.rank === 10 ? (last ? 10 : 6) : 0.8, p, {
        boost: b,
        revives: new Map(),
        next: 0.89,
      });
      break;
    case 'guardian':
      specialField('guardian', p, r, 10 * duration, p, {
        boost: b,
        damage: n,
        rad: 12,
        aim: m.aim,
        step: 0,
        rethink: 0,
      });
      if (first) {
        m.aegis = max(m.aegis, 9);
        m.barrier = max(m.barrier, round(life(p) * 0.32));
      }
      break;
    case 'battle_cry':
      for (const ally of squad())
        if (ally.hp && dist(ally, p) <= r) {
          const state = motionOf(ally);
          state.rallyAt = S.seconds + 8 * duration;
          state.rallyPower = 1 + potency * (last ? 0.42 : 0.24);
          if (b.rank === 10) {
            state.rallyGuard = state.rallyAt;
            state.rallyGuardPower = first ? 0.58 : 0.78;
            if (last) ally.stamina = maxStamina(ally);
          }
          flareFrame(4, ally, 132, 0.55, 12, ally);
        }
      specialField('anthem', p, r, 0.8, p);
      break;
    case 'nine_lives':
      m.lifeAt = S.seconds + 18 * duration * b.spread;
      m.lifeBoost = b;
      specialField('spirit', p, 73, 18 * duration * b.spread, p);
      break;
    case 'thunderpaw':
      for (const f of targetInSight(p, r, b.rank === 10 ? PI : 1.07)) {
        f.shield = 0;
        hit(f, n * (last ? 2 : 1), angle(p, f), 83, true, p);
        if (first) f.stun = f.boss ? 0.82 : 3;
      }
      if (b.rank === 10) specialField('shockwave', p, r, 0.58, p, { hit: new Set(foes), damage: 0 });
      else flareFrame(4, atPoint(p, 96, m.aim), 173, 0.49, 5);
      shake(4);
      break;
    case 'smoke_screen':
      for (const ally of b.rank === 10 ? squad() : [p]) {
        motionOf(ally).hide = 4 * duration;
        if (last) ally.stamina = maxStamina(ally);
        impact('smoke', ally.x, ally.y, r * 0.55);
      }
      if (b.rank === 10)
        for (const f of foes)
          if (teamDistance(f) < r && f.hp > 0) {
            f.attack = null;
            f.cast = f.rush = 0;
            f.stun = f.boss ? 0.55 : first ? 3.6 : 1.8;
          }
      break;
    case 'invention':
      specialField('coil', p, r, 5.5 * duration, p, { damage: n, boost: b });
      break;
    default:
      return false;
  }
  return true;
}
function stepCompanionField(s, dt) {
  const { kind, p, time: t, r, boost: b } = s;
  switch (kind) {
    case 'echo':
      if (t >= s.life) specialField(s.id, s, r, 0.58, p, { hit: new Set(), damage: s.damage });
      return true;
    case 'spirit':
      if (!(motionOf(p).lifeAt > S.seconds)) s.time = s.life;
      return true;
    case 'guardian': {
      if (!p.hp) {
        s.time = s.life;
        return true;
      }
      if (b.rank === 10) {
        s.rethink = max(0, s.rethink - dt);
        if (dist(p, s) > 123) navigate(s, p, 300, dt);
      }
      const f = nearestEnemy(s, r);
      if (f) {
        s.aim = angle(s, f);
        if (t >= s.next) {
          s.next = t + (b.last ? 0.19 : 0.38);
          shot(s, s.aim, 790, s.damage, r + 15, false, {
            owner: p,
            force: 5,
            breaks: b.rank === 10,
            color: '#ffa956',
            type: 'rifle',
          });
          burst(17, s, 47, 0.23, 24);
        }
      }
      return true;
    }
    case 'shade':
    case 'coals':
    case 'coil': {
      if (t < s.next) return true;
      s.next = t + (kind === 'coil' ? (b.last ? 0.38 : 0.78) : 0.44);
      // One pulse per trail per enemy, even where the pads overlap.
      for (const f of foes)
        if (f.hp > 0 && dist(f, s) <= r && clearLine(s, f)) {
          if (kind === 'shade') {
            if (f.shadowHit > S.seconds) continue;
            f.shadowHit = S.seconds + 0.4;
          }
          if (kind === 'coil') {
            trails.push({ x: s.x, y: s.y, target: f, t: 0.28, duration: 0.28, hue: '#77dbff' });
            f.shield = max(0, (f.shield || 0) - s.damage * 2);
            if (b.rank === 10) {
              f.stun = max(f.stun, f.boss ? 0.28 : b.first ? 1.6 : 0.7);
              f.cast = f.rush = 0;
              f.attack = null;
            }
          }
          hit(f, s.damage, angle(s, f), 2, true, p);
        }
      if (kind === 'coil' && b.rank === 10)
        for (const threat of hazards) if (dist(s, threat) < r) threat.disabled = true;
      return true;
    }
  }
  return false;
}
function paintCompanionField(s, q, t, front) {
  if (!['mastery', 'guardian', 'coil', 'anthem', 'coals', 'shade', 'spirit', 'echo'].includes(s.kind))
    return false;
  if (front || s.kind === 'echo') return true;
  const { kind, p, boost: b, time: u, r } = s;
  const o = kind === 'mastery' || kind === 'spirit' ? p : s,
    x = o.x,
    y = o.y * D;
  c.save();
  c.globalAlpha = clamp((s.life - u) * 3, 0, 1);
  if (kind === 'coil' || kind === 'guardian') {
    const coil = kind === 'coil',
      radius = coil ? r : 41;
    glow(x, y, radius, '113,206,255', 0.14, 0.72);
    oval(x, y, radius, radius * D, '#1c718021', '#8de6fb8a', 2);
    q.push({
      x,
      y: s.y,
      render: () => {
        c.save();
        c.translate(x, y);
        c.lineJoin = 'round';
        oval(0, 0, 30, 10, '#0a162c77');
        oval(0, -7, 24, 11, '#28555c', '#241916', 3);
        if (coil) {
          line(0, -9, 0, -54, '#dbc080', 7);
          for (let n = 0; n < 5; n++) oval(0, -15 - n * 6, 14, 5, '#9f4a23', '#efc077', 2);
          glow(0, -54, 29, '98,229,255', 0.84);
          oval(0, -54, 9, 9, '#b1fcff', '#eaffff', 2);
        } else {
          c.scale(cos(s.aim) < 0 ? -1 : 1, 1);
          line(9, -25, 37, -25 + 11 * sin(s.aim), '#322629', 11);
          line(9, -26, 37, -26 + 11 * sin(s.aim), '#e0a554', 6);
          for (let side of [-1, 1]) {
            line(side * 15, -39, side * 18, -52, '#f1b76b', 8);
            oval(side * 16, -9, 10, 10, '#0b272e', '#b57740', 3);
          }
          oval(0, -31, 23, 18, b.rank === 10 ? '#d7ae54' : '#298082', '#39251d', 3);
          oval(3, -32, 16, 9, '#091e2b', '#ffd186', 2);
          for (let side of [-1, 1]) oval(4 + side * 8, -32, 3, 5, '#ffde77');
        }
        c.restore();
      },
    });
  } else if (kind === 'shade' || kind === 'coals') {
    c.globalAlpha *= 0.6;
    motif(kind === 'shade' ? 'magic2' : 'magic6', x, y, r * 1.8, t, r * 1.3);
  } else if (kind === 'anthem') motif('magic6', x, y, r * 2 * u, t * 0.4, r * 1.5 * u);
  else {
    const amount = kind === 'spirit' ? 3 : b.rank,
      hue = s.tone || '#ffdc70';
    const w = kind === 'spirit' ? 44 : 46 + u * 70;
    for (let k = 0; k < amount; k++) {
      const a = t * 2 + (k * TAU) / amount,
        xx = x + cos(a) * w,
        yy = y - 18 + sin(a) * w * D;
      oval(xx, yy, 4, 4, hue, '#fff8cf', 1.2);
      if (b?.rank === 10) line(xx, yy, xx - cos(a) * 11, yy - sin(a) * 8, hue, 3);
    }
  }
  c.restore();
  return true;
}
