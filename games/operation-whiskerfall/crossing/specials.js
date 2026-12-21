'use strict';
// Specials use the campaign's original ability ids, with an independent
// recharge clock per scout. The field slot remains free for a gadget.
const abilityBook = C.abilities.map((a, index) => ({ ...a, icon: 'ability' + index }));
const allOrders = abilityBook.concat(companionOrders);
const orders = Object.fromEntries(allOrders.map((a) => [a.id, a]));
const chargeLeft = (p) => max(0, (p.specialAt || 0) - S.seconds);
function validateOrder(p, id) {
  if (p.special == null) p.special = id;
  if (typeof p.special !== 'string' || !Object.hasOwn(orders, p.special)) return false;
  if (p.specialAt == null) p.specialAt = 0;
  if (p.specialDuration == null) p.specialDuration = orders[p.special].cooldown;
  return (
    Number.isFinite(p.specialAt) &&
    p.specialAt >= 0 &&
    Number.isFinite(p.specialDuration) &&
    p.specialDuration > 0
  );
}
const sorties = [],
  payloads = [],
  fields = [],
  flashes = [];
function clearSpecials() {
  sigils.length = sorties.length = payloads.length = fields.length = flashes.length = 0;
  for (const p of squad()) {
    const m = motionOf(p);
    m.aegis = m.mirror = m.overdrive = m.barrier = 0;
    m.rallyAt = m.rallyGuard = m.lifeAt = 0;
  }
}
const atPoint = (o, d, a) => ({ x: o.x + cos(a) * d, y: o.y + sin(a) * d });
const groundPoint = ({ x, y }) => ({ x, y });
function targetInSight(p, r, arc = PI) {
  const a = motionOf(p).aim;
  return foes
    .filter(
      (f) =>
        f.hp > 0 &&
        !(f.director && operation?.relay) &&
        !f.vanish &&
        dist(p, f) < r &&
        abs(turn(a, angle(p, f))) < arc &&
        clearLine(p, f),
    )
    .sort((a, b) => dist(a, p) - dist(b, p));
}
function pickAim(p, r) {
  const m = motionOf(p);
  if (p === S && typeof mouse !== 'undefined' && mouse) {
    const point = { x: cam.x + (mouse.x - W * 0.5) / cam.z, y: cam.y + (mouse.y - H * 0.5) / cam.z / D };
    return dist(point, p) <= r ? point : atPoint(p, r, angle(p, point));
  }
  const lock = lockedEnemy(p);
  if (lock && dist(p, lock) < r && clearLine(p, lock)) return groundPoint(lock);
  const manual = controllerAim(p);
  if (manual !== null) return groundPoint(targetInSight(p, r, 0.19)[0] || atPoint(p, r, manual));
  const close = targetInSight(p, r, 0.93)[0] || nearestEnemy(p, r);
  return close ? groundPoint(close) : atPoint(p, min(r, 237), m.aim);
}
function flareFrame(row, o, size, life = 0.52, z = 0, ref = null) {
  flashes.push({ row, ...groundPoint(o), size, z, ref, life, time: 0 });
}
function specialField(kind, o, r, life, p, extra = {}) {
  const field = { kind, ...groundPoint(o), r, life, p, time: 0, next: 0, ...extra };
  fields.push(field);
  return field;
}
function medic(p, amount) {
  if (!p.hp || p.hp >= life(p)) return;
  const n = min(round(amount), life(p) - p.hp);
  p.hp += n;
  word(p, '+' + n, '#86ffaf');
  flareFrame(1, p, 115, 0.75, 8, p);
}
function explosion(o, r, n, hot = false) {
  for (const f of foes)
    if (f.hp > 0 && dist(f, o) < r + f.rad * 0.4 && clearLine(o, f)) {
      hit(f, n, angle(o, f), 22, true, o.owner);
      if (hot) {
        f.burn = 2.5;
        f.burnOwner = o.owner;
      }
    }
  for (const b of nearby(o.x, o.y, r)) if (b.hp && dist(b, o) < r) breakProp(b, n);
  detonationArt(o, r);
}
function detonationArt(o, r) {
  flareFrame(0, o, r * 1.94, 0.61);
  flareFrame(4, o, r * 2.27, 0.43);
  fx(o.x, o.y, '#ffbc3f', 18, 246);
  shake(3.3);
  tone('boom');
}
function passesSound() {
  if (S.muted || typeof audio === 'undefined' || !audio || audio.state !== 'running') return;
  // Two harmonics slow down on departure. Their close frequencies beat
  // together like a pair of propeller engines.
  const t = audio.currentTime;
  for (const freq of [72, 75, 146]) {
    const engine = audio.createOscillator(),
      volume = audio.createGain();
    engine.type = 'triangle';
    engine.frequency.setValueAtTime(freq * 1.18, t);
    engine.frequency.exponentialRampToValueAtTime(freq, t + 0.95);
    engine.frequency.exponentialRampToValueAtTime(freq * 0.66, t + 1.98);
    volume.gain.setValueAtTime(0.0001, t);
    volume.gain.linearRampToValueAtTime(0.043, t + 0.8);
    volume.gain.exponentialRampToValueAtTime(0.0001, t + 2.22);
    engine.connect(volume).connect(audio.destination);
    engine.start(t);
    engine.stop(t + 2.24);
  }
}

// World coordinates for the nose, the bomb bay and the falling payload
// all use one trajectory. A bomb leaves with the plane's horizontal speed,
// decelerates, then reaches its exact painted landing mark under gravity.
const passSpeed = 543,
  fallTime = 0.625,
  runHeight = 212;
function flightPosition(run, t) {
  const d = passSpeed * (t - run.release);
  return { x: run.x + run.dir * d, y: run.y + run.slope * d, z: run.height };
}
function payloadPosition(b) {
  const u = clamp((b.time - b.release) / b.fall, 0, 1);
  if (b.cluster)
    return {
      ...atPoint(b.origin, dist(b.origin, b) * u, angle(b.origin, b)),
      z: 24 * (1 - u) + 444 * u * (1 - u),
    };
  const d = b.drift * (1 - u) ** 2;
  return { x: b.x - b.dir * d, y: b.y - b.slope * d, z: b.height * (b.chute ? 1 - u : 1 - u * u) };
}
function airRun(
  point,
  dir,
  mode = 'airstrike',
  damage = 36,
  delay = 0,
  offset = 0,
  owner = null,
  boost = null,
) {
  const enemy = mode === 'enemy',
    ally = mode === 'ally',
    wing = mode === 'bomber';
  const chute = mode === 'medic_drop' || mode === 'field_supply';
  const count = chute || ally ? 1 : enemy ? 2 : boost?.last && !wing ? 7 : 3;
  const step = enemy ? 108 : wing ? 143 : boost?.path === 0 ? 58 : boost?.last ? 100 : 117;
  const fall = chute ? 1.22 : fallTime,
    drift = passSpeed * fallTime * 0.5;
  const slope = 0.11;
  const release = (enemy ? 0.62 : 0.96) + delay;
  const height = runHeight + (offset < 0 ? 26 : offset > 0 ? -16 : 0);
  const r = (chute ? orders[mode].radius : ally ? 74 : enemy ? 87 : wing ? 126 : 119) * (boost?.spread || 1);
  const run = {
    release,
    height,
    dir,
    slope,
    enemy,
    time: 0,
    mode,
    life: release + 2.18,
    model: enemy ? 2 : ally || offset || chute ? 1 : 0,
    x: point.x - dir * (drift + (step * (count - 1)) / 2),
    y: point.y + offset - slope * (drift + (step * (count - 1)) / 2),
  };
  if (!chamber) {
    sorties.push(run);
    if (!offset) passesSound();
  }
  for (let i = 0; i < count; i++) {
    const t = release + (i * step) / passSpeed;
    const from = flightPosition(run, t);
    payloads.push({
      x: from.x + dir * drift,
      y: from.y + slope * drift,
      r,
      enemy,
      dir,
      slope,
      chute,
      damage: damage * (boost?.first && !wing && i === 1 ? 3 : 1),
      boost,
      mode,
      owner,
      time: 0,
      drift: chamber ? 0 : drift,
      release: chamber ? t * 0.48 : t,
      height,
      fall,
    });
  }
}
function shell(o, r, damage, delay, extra = {}) {
  payloads.push({
    x: o.x,
    y: o.y,
    drift: 46,
    dir: -1,
    slope: 0.18,
    fall: 0.48,
    height: 337,
    release: delay,
    time: 0,
    damage,
    r,
    ...extra,
  });
}
function resolvePayload(b) {
  if (b.chute) {
    for (const p of squad())
      if (dist(p, b) < b.r) {
        if (!p.hp) {
          if (b.mode === 'medic_drop' && b.boost?.last) restoreFallen(p, 0.55);
          continue;
        }
        if (b.mode === 'medic_drop') medic(p, 65 * (b.boost?.potency || 1));
        else {
          for (const id of p.load) if (items[id].gun) p.ammo[id] = items[id].magazine;
          motionOf(p).reload = 0;
          p.stamina = maxStamina(p);
          if (b.boost?.last) medic(p, 52 * b.boost.potency);
          else if (b.boost?.potency > 1) medic(p, round(42 * (b.boost.potency - 1)));
          word(p, 'Resupplied', '#bbffd9');
        }
      }
    if (b.mode === 'field_supply') S.med += b.boost?.first ? 2 : 1;
    specialField('supplies', b, 69, 1.04, null, { medical: b.mode === 'medic_drop' });
    flareFrame(1, b, 157, 0.81);
    tone('heal');
    return;
  }
  if (b.enemy) {
    for (const p of squad()) if (dist(p, b) < b.r && clearLine(b, p)) hurt(b.damage, b, p);
    detonationArt(b, b.r);
    return;
  }
  explosion(b, b.r, b.damage, b.mode === 'bomber');
  if (b.cluster === 1)
    for (let i = 0; i < (b.boost?.last ? 10 : 6); i++) {
      shell(
        atPoint(b, 111, (i * TAU) / (b.boost?.last ? 10 : 6)),
        101 * (b.boost?.spread || 1),
        b.damage * 0.68,
        0,
        {
          cluster: 2,
          owner: b.owner,
          fall: 0.37 + i * 0.032,
          origin: b,
        },
      );
    }
}
function barrierHit(p, n) {
  const m = motionOf(p);
  if (!m.aegis || !m.barrier) return n;
  const loss = min(n, m.barrier);
  m.barrier -= loss;
  flareFrame(6, p, 129, 0.31, 12, p);
  word(p, 'Shield −' + loss, '#83f6ff');
  if (!m.barrier) m.aegis = 0;
  if (n <= loss) m.inv = 0.23;
  return n - loss;
}
function bounceShot(b) {
  if (!b.enemy) return;
  for (const p of squad())
    if (
      p.hp &&
      motionOf(p).mirror > 0 &&
      dist(b, p) < (motionOf(p).mirrorRadius || orders.mirror_ward.radius)
    ) {
      b.enemy = false;
      b.owner = p;
      b.color = '#85fff3';
      b.type = 'plasma';
      b.range = max(640, b.range);
      b.a = b.source?.hp ? angle(b, b.source) : b.a + PI;
      b.force = 9;
      b.sx = b.x;
      b.sy = b.y;
      b.pierce = motionOf(p).prism ? 8 : 1;
      b.n *= 2.2 * (motionOf(p).mirrorPower || 1);
      b.kind = 'mirror';
      flareFrame(2, b, 76, 0.26, 22);
      tone('parry');
      return;
    }
}
function specialDash(p, m, r) {
  const from = groundPoint(p);
  for (let i = 0; i < 26; i++) {
    const v = atPoint(p, r / 26, m.aim);
    if (obstacle(v.x, v.y, 14) || (mate() && dist(v, companionOf(p)) > 653)) break;
    Object.assign(p, v);
  }
  m.inv = max(m.inv, 0.39);
  m.dash = 0;
  m.charge = m.swing = 0;
  specialField('dashstep', from, 0, 0.45, p, { to: groundPoint(p) });
  flareFrame(6, p, 94, 0.31, 21);
  tone('dash');
}
function useSpecial(p = S, second = false) {
  const m = motionOf(p),
    a = orders[second ? p.rpg.reserve : p.special];
  if (!canOrder(a, p) || !p.hp || m.roof || (second ? chargeReserve(p) : chargeLeft(p))) return false;
  const { id } = a,
    b = orderBoost(p, a),
    { r, n, spread, potency, duration, first, last } = b;
  const dir = cos(m.aim) < 0 ? -1 : 1;
  switch (id) {
    case 'airstrike':
      airRun(snapToTarget(p, 628, b), dir, id, 58 * potency, 0, 0, p, b);
      break;
    case 'bomber': {
      const point = snapToTarget(p, 615, b);
      for (let i of last ? [0, 1, -1, 2, -2] : [0, 1, -1])
        airRun(
          point,
          dir,
          id,
          (i ? 50 : first ? 172 : 86) * potency,
          abs(i) * 0.41 + (i < 0 ? 0.14 : 0),
          i * 132,
          p,
          b,
        );
      break;
    }
    case 'medic_drop':
    case 'field_supply':
      airRun(p, dir, id, 0, 0, 0, p, b);
      if (id === 'medic_drop' && first) airRun(p, dir, id, 0, 1.2, 0, p, b);
      break;
    case 'shockwave':
    case 'flame_burst':
    case 'frost_nova':
      specialField(id, p, r, 0.58, p, { hit: new Set(), damage: n, boost: b });
      if ((id === 'shockwave' && first) || (id === 'flame_burst' && first) || (id === 'frost_nova' && last))
        specialField('echo', p, r, 0.7, p, { id, damage: n * 0.75 });
      if (id === 'shockwave' && last)
        specialField('frost_nova', p, r, 0.58, p, { hit: new Set(), damage: 20 });
      if (id === 'flame_burst' && last) specialField('coals', p, r, 5, p, { damage: n * 0.24 });
      flareFrame(id === 'shockwave' ? 4 : id === 'frost_nova' ? 5 : 0, p, r * 0.91, 0.57);
      break;
    case 'smoke_bomb':
      specialField(id, p, r, 5 * duration, p, { boost: b });
      impact('smoke', p.x, p.y, r * 0.68);
      break;
    case 'artillery': {
      const o = snapToTarget(p, 688, b);
      for (let i = 0; i < (last ? 11 : 7); i++)
        shell(atPoint(o, i ? 111 : 0, i * 2.4), 111 * spread, 61 * potency, 0.27 + i * 0.19, { owner: p });
      if (first) for (const delay of [0.63, 0.97]) shell(o, 115 * spread, 68 * potency, delay, { owner: p });
      break;
    }
    case 'lightning':
      specialField(id, p, r, 1.03, p, { hit: new Set(), damage: n, boost: b });
      if (first) specialField(id, p, r, 1.03, p, { hit: new Set(), damage: n * 0.65, boost: b, next: 0.2 });
      flareFrame(2, p, 162, 0.63, 26);
      break;
    case 'minefield':
      for (let i = 0; i < (last ? 10 : 6); i++) {
        const o = atPoint(p, 112, m.aim + (i * TAU) / (last ? 10 : 6));
        specialField(id, clearLine(p, o, 8, false) ? o : p, 101 * spread, 15, p, {
          damage: n,
          owner: p,
          boost: b,
        });
      }
      break;
    case 'reinforcements':
      for (let i of last ? [-1, 1, 0] : [-1, 1]) {
        const o = atPoint(p, 71, m.aim + i * 1.87);
        specialField(id, clearLine(p, o, 12, false) ? o : p, 386 * spread, 8 * duration, p, {
          boost: b,
          next: 0.48,
          side: i,
          rad: 12,
          step: 0,
        });
      }
      break;
    case 'rocket_rain':
      specialField(id, p, r, last ? 2.1 : 1.46, p, { index: 0, boost: b });
      break;
    case 'cluster':
      shell(snapToTarget(p, 440, b), 115 * spread, (first ? 154 : 77) * potency, 0, {
        origin: groundPoint(p),
        fall: 0.7,
        cluster: 1,
        owner: p,
        boost: b,
      });
      break;
    case 'dashstep':
      specialDash(p, m, r);
      m.inv = max(m.inv, 0.39 * potency);
      if (first) p.stamina = maxStamina(p);
      if (last) m.hide = 3;
      break;
    case 'aegis_field':
      for (const ally of last ? squad() : [p]) {
        const am = motionOf(ally);
        am.aegis = 8 * duration;
        am.barrier = round((40 + life(ally) * 0.7) * potency * (first ? 2 : 1));
        if (spread > 1) am.aegis *= spread;
      }
      flareFrame(6, p, 152, 0.7, 0, p);
      break;
    case 'gravity_well':
      specialField(id, snapToTarget(p, 515, b), r, 5 * duration, p, { damage: n, boost: b });
      if (last) specialField(id, p, r, 5, p, { damage: n });
      break;
    case 'mirror_ward':
      for (const ally of last ? squad() : [p])
        Object.assign(motionOf(ally), {
          mirror: 4 * duration,
          mirrorRadius: r,
          mirrorPower: potency,
          prism: first,
        });
      flareFrame(6, p, 132, 0.44, 0, p);
      break;
    case 'vital_siphon': {
      const victims = targetInSight(p, r, last ? PI : 1.59).slice(0, last ? 8 : 3);
      if (!victims.length) {
        word(p, 'Face a nearby enemy');
        return false;
      }
      let total = 0;
      for (const f of victims) {
        const before = f.hp;
        hit(f, n, angle(p, f), 0, false, p);
        total += before - f.hp;
        specialField(id, f, r, 0.72, p);
        flareFrame(7, f, 91, 0.46, 24);
      }
      for (const ally of first ? squad() : [p]) medic(ally, total * 0.3);
      flareFrame(7, p, 107, 0.87, 12, p);
      break;
    }
    case 'venom_fan':
      for (let i = last ? -5 : -3; i <= (last ? 5 : 3); i++)
        shot(p, m.aim + 0.138 * i, 704, n, r, false, {
          owner: p,
          toxic: true,
          blast: first ? 66 : 0,
          force: 3,
          pierce: 3,
          color: '#a9fd6f',
        });
      break;
    case 'overdrive':
      m.overdrive = 6 * duration * spread;
      m.overdriveRate = max(0.32, (0.55 / potency) * (first ? 0.78 : 1));
      if (last) {
        p.stamina = maxStamina(p);
        for (const id of p.load) if (items[id].gun) p.ammo[id] = items[id].magazine;
      }
      flareFrame(4, p, 140, 0.48, 18, p);
      break;
    case 'revival_beacon':
      specialField(id, p, r, 5 * duration, p, { revives: new Map(), boost: b });
      flareFrame(1, p, 120, 0.9);
      break;
    case 'orbiting_blades':
      specialField(id, p, r, 8 * duration, p, { last: new Map(), damage: n, count: last ? 6 : 4, boost: b });
      break;
    case 'grapple_hook': {
      const f = targetInSight(p, r, 0.86).find((f) => !f.boss);
      if (!f) {
        word(p, 'Aim at a guard in reach');
        return false;
      }
      for (const target of last
        ? targetInSight(p, r)
            .filter((f) => !f.boss)
            .slice(0, 3)
        : [f])
        specialField(id, p, r, 0.62, p, { f: target, damage: n, boost: b });
      break;
    }
    default:
      if (!castCompanionOrder(a, b, p, m)) return false;
  }
  castSignature(p, a, b);
  if (second) {
    p.rpg.reserveAt = S.seconds + b.cooldown;
    p.rpg.reserveDuration = b.cooldown;
  } else {
    p.specialAt = S.seconds + b.cooldown;
    p.specialDuration = b.cooldown;
  }
  tone(a.category === 'Offense' ? 'heavy' : a.category === 'Support' ? 'heal' : 'parry');
  return true;
}

function bladePoint(field, k) {
  return atPoint(
    field.p,
    field.r,
    field.time * (field.boost?.first ? 6.3 : 3.9) + (k * TAU) / (field.count || 4),
  );
}
function stepField(s, dt) {
  const { kind, p, time: t, r } = s,
    due = t >= s.next;
  const inside = (o) => dist(s, o) < r && clearLine(s, o);
  const living = (f) => f.hp > 0 && !f.vanish;
  if (stepCompanionField(s, dt)) return;
  switch (kind) {
    case 'ink':
    case 'embers':
    case 'star':
      traitField(s);
      break;
    case 'shockwave':
    case 'flame_burst':
    case 'frost_nova':
      for (const f of foes) {
        if (!living(f) || s.hit.has(f) || !inside(f) || dist(s, f) > min(1, t / 0.41) * r + f.rad * 0.5)
          continue;
        s.hit.add(f);
        hit(f, s.damage, angle(s, f), kind === 'shockwave' ? 91 : 8, true, p);
        if (kind === 'flame_burst') {
          f.burn = 4;
          f.burnOwner = p;
          flareFrame(0, f, 102, 0.46);
        }
        if (kind === 'frost_nova') {
          f.chill = f.boss ? 5 : 3;
          if (!f.boss) f.stun = s.boost?.first ? 4 : 2;
          flareFrame(5, f, 101, 0.6);
        }
      }
      break;
    case 'minefield':
      if (t > 0.35 && foes.some((o) => living(o) && dist(s, o) < 61 && clearLine(s, o))) {
        s.time = s.life;
        explosion(s, r, s.damage);
        if (s.boost?.first) shell(s, r, s.damage, 0.32, { owner: p });
      }
      break;
    case 'smoke_bomb':
      for (const a of squad())
        if (a.hp && inside(a)) {
          motionOf(a).hide = max(0.29, motionOf(a).hide);
          if (s.boost?.first && due) medic(a, 11);
        }
      if (s.boost?.last && due) for (const f of foes) if (!f.boss && inside(f)) f.stun = 0.53;
      if (due) s.next = t + 0.5;
      break;
    case 'lightning': {
      if (!due || s.hit.size >= 6) break;
      const f = foes
        .filter((f) => living(f) && !s.hit.has(f) && inside(f))
        .sort((a, b) => dist(a, s) - dist(b, s))[0];
      if (!f) break;
      trails.push({ x: s.x, y: s.y, target: f, t: 0.29, duration: 0.29, hue: '#9aecff' });
      s.hit.add(f);
      s.next = t + 0.137;
      hit(f, s.damage * (1 - s.hit.size * 0.07), angle(s, f), 4, true, p);
      flareFrame(2, f, 125, 0.35, 19);
      s.x = f.x;
      s.y = f.y;
      s.r = 225 * (s.boost?.spread || 1);
      if (s.boost?.last) f.stun = max(f.stun, f.boss ? 0.4 : 2.5);
      tone('parry');
      break;
    }
    case 'reinforcements': {
      if (!p.hp) {
        s.time = s.life;
        break;
      }
      const a = t * 0.96 + s.side * 1.57;
      s.rethink = max(0, (s.rethink || 0) - dt);
      s.walk = false;
      const to = atPoint(p, 80, a);
      if (dist(s, p) > 123) navigate(s, p, 285, dt);
      else if (clearLine(s, to, s.rad, false)) navigate(s, to, 127, dt);
      const f = nearestEnemy(s, r);
      if (f && due) {
        s.next = t + (s.boost?.first ? 0.36 : 0.61);
        s.aim = angle(s, f);
        shot(s, s.aim, 806, 17 * (s.boost?.potency || 1), r + 21, false, {
          owner: p,
          force: 4,
          type: 'rifle',
          color: '#8efbdc',
        });
        burst(17, s, 43, 0.22, 24);
      }
      break;
    }
    case 'rocket_rain': {
      if (!p.hp || !due || s.index >= (s.boost?.last ? 12 : 8)) break;
      const a = motionOf(p).aim + (s.index % 2 ? 1 : -1) * (0.61 - 0.035 * s.index);
      shot(p, a, 526, 37 * (s.boost?.potency || 1), 697, false, {
        guidance: s.boost?.first ? 10 : 5,
        owner: p,
        homing: true,
        blast: 93 * (s.boost?.spread || 1),
        force: 14,
        breaks: true,
        type: 'rocket',
        rocket: true,
        color: '#ff845d',
      });
      s.next = t + 0.152;
      s.index++;
      tone('rocket');
      break;
    }
    case 'gravity_well':
      for (const f of foes)
        if (living(f) && inside(f)) {
          const a = angle(f, s);
          if (!f.boss) {
            const d = min(dist(f, s), 260 * dt);
            slide(f, cos(a) * d, sin(a) * d, f.rad);
          }
          if (due) hit(f, s.damage, a, 0, false, p);
        }
      if (due) s.next = t + 0.5;
      if (s.boost?.first && t >= s.life) explosion({ ...s, owner: p }, r, 180);
      break;
    case 'revival_beacon':
      for (const ally of squad()) {
        if (!inside(ally)) {
          s.revives.delete(ally);
          continue;
        }
        if (!ally.hp) {
          const age = (s.revives.get(ally) || 0) + dt;
          if (age >= (s.boost?.first ? 0.65 : 2)) {
            ally.hp = round(life(ally) * (s.boost?.last ? 1 : 0.52));
            Object.assign(motionOf(ally), hero(), { inv: 1.55 });
            flareFrame(1, ally, 152, 0.88, 0, ally);
            word(ally, 'Revived', '#87ffdc');
            tone('heal');
          } else s.revives.set(ally, age);
        } else if (due) medic(ally, 9 * (s.boost?.potency || 1));
      }
      if (due) s.next = t + 0.63;
      break;
    case 'orbiting_blades':
      if (!p.hp) {
        s.time = s.life;
        break;
      }
      for (let k = 0; k < (s.count || 4); k++) {
        const v = bladePoint(s, k);
        if (!clearLine(p, v)) continue;
        for (const f of foes)
          if (living(f) && dist(v, f) < f.rad + 22 && (s.last.get(f) || 0) <= t && clearLine(p, f)) {
            s.last.set(f, t + 0.29);
            hit(f, s.damage, angle(p, f), 5, false, p);
            flareFrame(4, f, 65, 0.28, 21);
          }
      }
      break;
    case 'grapple_hook': {
      const f = s.f;
      if (!f.hp || !p.hp || !clearLine(p, f) || dist(p, f) > r + 36) {
        s.time = s.life;
        break;
      }
      if (t < 0.17) return;
      if (s.next === 0) {
        hit(f, s.damage, angle(p, f), 0, true, p);
        if (s.boost?.first) f.stun = 2.75;
        s.next = 1;
      }
      const d = min(max(0, dist(p, f) - 42), 1132 * dt),
        a = angle(f, p);
      if (!f.boss && d) slide(f, cos(a) * d, sin(a) * d, f.rad);
      break;
    }
  }
}
function stepSpecials(dt) {
  // Work backwards to allow a cluster to emit submunitions without
  // advancing its new children in the same tick.
  for (let i = payloads.length - 1; i >= 0; i--) {
    const b = payloads[i];
    if (!b) continue;
    const prev = b.time;
    b.time += dt;
    if (prev < b.release && b.time >= b.release) tone('wind');
    if (b.time >= b.release + b.fall) {
      payloads.splice(i, 1);
      resolvePayload(b);
    }
  }
  for (const array of [sorties, fields, flashes]) {
    for (let i = array.length - 1; i >= 0; i--) {
      const e = array[i];
      if (!e) continue;
      e.time += dt;
      if (array === fields) stepField(e, dt);
      if (e.time >= e.life) array.splice(i, 1);
    }
  }
}
