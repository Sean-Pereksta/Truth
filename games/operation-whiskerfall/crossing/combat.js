'use strict';
const bullets = [],
  dust = [],
  hazards = [],
  echoes = [],
  trails = [],
  calls = [];
function activeBoss() {
  let nearest;
  for (const f of foes) {
    if (!f.boss || !f.aggro || !f.hp) continue;
    if (!nearest || teamDistance(f) < teamDistance(nearest)) nearest = f;
  }
  return nearest;
}
// Distance to the quarry and distance from the post are separate. A long
// dodge, a bridge detour or a switch between scouts shouldn't end a fight.
const pursuit = { gap: 2400, post: 2800, grace: 8, returnDelay: 12 };
function stillFighting(f, home, gap = pursuit.gap) {
  return squad().some(
    (p) => p.hp > 0 && !campSafety(p) && dist(p, f) <= gap && dist(p, home) <= pursuit.post,
  );
}
function escapedBoss(f, home, dt) {
  f.away = stillFighting(f, home) ? 0 : (f.away || 0) + dt;
  return f.away >= pursuit.grace;
}
function withdrawBoss(f) {
  Object.assign(f, {
    aggro: false,
    returning: true,
    away: 0,
    retreat: 0,
    cool: 1,
    rethink: 0,
    attack: null,
    cast: 0,
    rush: 0,
  });
}
function reengageBoss(f) {
  Object.assign(f, { aggro: true, returning: false, away: 0, retreat: 0, rethink: 0, wait: 0 });
}
function returnBoss(f, home, dt) {
  if (stillFighting(f, home, 960)) {
    reengageBoss(f);
    return;
  }
  f.retreat = (f.retreat || 0) + dt;
  if (dist(f, home) >= 60) {
    // No long-running path searches across the entire map once the party
    // really has left. Reposition only if both ends are out of view.
    if (f.retreat > pursuit.returnDelay && teamDistance(f) > 1750 && teamDistance(home) > 1750)
      Object.assign(f, safeAt(home.x, home.y, f.rad));
    else navigate(f, home, 193, dt);
    return;
  }
  if (f.retreat < pursuit.returnDelay) return;
  Object.assign(f, {
    returning: false,
    aggro: false,
    hp: f.max,
    phase: 1,
    rethink: 0,
    patrol: 0,
    retreat: 0,
    damageRemainder: 0,
  });
}
const hero = () => ({
  mirror: 0,
  overdrive: 0,
  aegis: 0,
  barrier: 0,
  aim: -0.15,
  walk: false,
  step: 0,
  shake: 0,
  hit: 0,
  inv: 0,
  hide: 0,
  charge: 0,
  recoil: 0,
  reload: 0,
  dash: 0,
  roll: 0,
  skill: 0,
  cd: 0,
  counter: 0,
  combo: 0,
  chain: 0,
  swing: 0,
  heat: 0,
  spin: 0,
  parry: 0,
  healing: 0,
  delay: 0,
  freeze: 0,
  timeSlow: 0,
  burst: 0,
  burstTime: 0,
  buffer: 0,
  guard: 0,
  roof: 0,
  drop: 0,
});
let P = hero(),
  tick = 0;
const timer = (o, dt, fields) => {
  for (const f of fields) if (o[f] > 0) o[f] = max(0, o[f] - dt);
};
const playerTimers =
  'mirror overdrive aegis ward snared hit inv hide recoil dash roll skill cd counter chain swing parry healing delay timeSlow burstTime buffer guard'.split(
    ' ',
  );
const enemyTimers =
  'closeIn recovery cool hurt stun chill cast flash vanish rush wait rethink burn protect'.split(' ');
const fx = (x, y, hue, n = 9, force = 100) => {
  for (let i = 0; i < n; i++) {
    let a = Math.random() * TAU,
      v = force * (0.25 + Math.random());
    dust.push({
      x,
      y,
      vx: cos(a) * v,
      vy: sin(a) * v,
      z: 16,
      vz: 55 + Math.random() * 83,
      t: 0.16 + Math.random() * 0.24,
      hue,
    });
  }
};
function word(o, str, color = '#fff2b1') {
  calls.push({ x: o.x, y: o.y, str, color, t: 0.85 });
}
function ring(o, hue, r = 90, duration = 0.34) {
  trails.push({ x: o.x, y: o.y, hue, r, duration, t: duration });
}
function shake(n) {
  if (S.shake) P.shake = max(P.shake, n);
}
function hurt(n, from, player = S) {
  const motion = motionOf(player);
  if (motion.roof || player.hp <= 0 || campSafety(player)) return;
  if (motion.inv > 0) {
    if (motion.dash > 0 && !motion.counter) {
      motion.counter = 1.35;
      motion.timeSlow = 0.23;
      motion.cd = 0;
      burst(19, player, 89, 0.33, 28);
      word(player, 'Perfect dodge', '#84fff5');
      tone('parry');
      ring(player, '#86ffff');
      perfectTrait(player, from);
    }
    return;
  }
  if (motion.parry > 0) {
    motion.counter = 1;
    motion.cd = 0;
    motion.inv = 0.38;
    burst(19, player, 104, 0.27, 27);
    word(player, 'Parry', '#ffed90');
    tone('parry');
    perfectTrait(player, from, true);
    if (from?.hp) from.stun = from.boss?.keeper ? 0.14 : 0.7;
    return;
  }
  const source = from?.source || from;
  const cap = source?.boss?.keeper || from?.boss?.keeper || source?.director ? 0.49 : 0.68;
  const adjusted =
    armorGuard(player, n, from) *
    (1 - skillPoint(player, 'guard') * 0.015) *
    (motion.rallyGuard > S.seconds ? motion.rallyGuardPower : 1);
  const reduced = max(1, round(adjusted * (1 - min(cap, total('armor', player)))));
  const dmg = barrierHit(player, absorbWard(player, reduced));
  if (!dmg) return;
  player.hp = max(0, player.hp - dmg);
  motion.hit = 0.17;
  motion.inv = 0.59;
  motion.delay = 6;
  motion.charge = motion.burst = 0;
  shake(4);
  tone('hurt');
  word(player, '−' + dmg, '#ff8074');
  if (from) {
    let a = angle(from, player);
    slide(player, cos(a) * 18, sin(a) * 18);
  }
  if (player.hp === 0 && !spendNineLives(player)) scoutDown(player);
  else tookDamage(player, n);
}
function breakProp(p, n) {
  if (!p?.hp) return;
  p.hp -= n;
  fx(p.x, p.y, '#ecb468', 5);
  if (p.hp <= 0) {
    p.broken = true;
    S.scrap += 3;
    S.parts[zone(p.x, p.y)]++;
    word(p, '+3 scrap');
    tone('wood');
  }
}
function hit(f, n, a, force = 12, breaks = false, attacker = null) {
  if (operation && !f.sortieTag && operation.step.type !== 'escort') return;
  if (f.director) {
    n = generalGuard(f, n);
    if (n <= 0) return;
    force = 0;
  }
  if (f.practice) {
    if (f.range) return scoreAttack(f, n);
    strikeTarget(f, attacker);
    return;
  }
  if (attacker && campSafety(attacker)) return;
  if (f.hp <= 0 || f.vanish > 0) return;
  if ((f.director || (f.boss && !f.boss.keeper)) && !chamber) {
    const home = { x: f.hx, y: f.hy };
    if (!f.aggro && !stillFighting(f, home)) return;
    if (f.returning) reengageBoss(f);
  }
  if (f.shield > 0 && abs(turn(f.aim, a + PI)) < 1.76) {
    f.shield -= breaks ? n * 3 : n;
    if (f.shield <= 0) {
      word(f, 'Guard broken', '#83edff');
      f.stun = 1.1;
      fx(f.x, f.y, '#87dfff', 24, 162);
    } else {
      n *= 0.28;
      force *= 0.2;
    }
  }
  if (f.protect > 0) n *= 0.65;
  const applied = damageDealt(f, n);
  f.hp = max(0, f.hp - applied);
  f.hurt = 0.077;
  f.aggro = true;
  f.last = tick;
  if (!f.boss && !f.director && (!f.shield || f.shield <= 0 || breaks)) {
    if (breaks || force >= 19) {
      f.stun = breaks ? 0.55 : 0.25;
      f.cast = 0;
      f.attack = null;
    }
  } else force *= 0.28;
  slide(f, cos(a) * force, sin(a) * force, f.rad);
  callout(f, applied, breaks ? '#ffcc5a' : '#fff8df');
  fx(f.x, f.y, breaks ? '#ffd071' : '#ffc760', breaks ? 14 : 5, breaks ? 198 : 99);
  if (f.hp <= 0) {
    if (f.sortieTag) {
      if (!f.director) fall(f, a);
      tone('kill');
      return;
    }
    fall(f, a);
    defeatTrait(f, attacker);
    if (!f.decoy && !f.retainer) {
      if (f.boss?.keeper) {
        if (!S.trials.includes(f.boss.index)) partyXP(4100);
      } else if (f.boss) {
        if (!S.dead.includes(f.boss.id)) partyXP(f.boss.major ? 2200 : 1500);
      } else partyXP(f.elite ? 120 : f.role === 'shield' ? 40 : 22);
    }
    S.kills[f.r]++;
    patrolVictory(f);
    fx(f.x, f.y, '#ffda87', 23, 170);
    tone('kill');
    if (f.elite) {
      winElite(f);
      return;
    }
    if (f.boss?.keeper) {
      winTrial(f);
      return;
    }
    if (f.boss) {
      const b = f.boss;
      S.dead.push(b.id);
      S.coins += b.major ? 62 : 32;
      S.scrap += 18;
      S.parts[f.r] += 5;
      S.keys++;
      S.med += 2;
      for (let player of squad()) {
        player.hp = life(player);
        Object.assign(motionOf(player), { inv: 3, down: false });
      }
      const id = bossDrops[b.id];
      const duplicate = grant(id);
      if (b.id === 4) {
        const player = [S, S.second].includes(attacker) && attacker ? attacker : S;
        if (!worn('hook')) player.kit.gadget = 'hook';
        motionOf(player).skill = 0;
      }
      if (b.id < 9) {
        S.mark = generalReady() ? { x: 0, y: 0, name: generalName } : null;
        reinforceFront();
      }
      hazards.length = bullets.length = 0;
      clearSpecials();
      for (const e of foes) if (e.hp > 0 && e.source === b.id) fall(e);
      P.inv = 3;
      save();
      afterVictory(f, id, b.name, b, duplicate);
    } else if (!f.decoy && !f.retainer) {
      S.coins += 3;
      S.scrap += 2;
      S.parts[f.r]++;
      if (S.kills[f.r] % 4 === 0) S.med++;
      if (S.kills[f.r] % 5 === 0) S.keys++;
      if (Math.random() < 0.22) {
        let pool = shopPool.filter((i) => i.region === f.r);
        let drop = pool[floor(Math.random() * pool.length)];
        const duplicate = grant(drop.id);
        word(
          { x: f.x, y: f.y - 38 },
          duplicate ? '+' + duplicate + ' scrap' : drop.name,
          colors[drop.rarity],
        );
      }
    }
  }
}
function swap(slot, player = S) {
  const motion = motionOf(player);
  slot ??= 1 - player.active;
  if (motion.roof || slot === player.active) return;
  player.active = slot;
  motion.reload =
    motion.burst =
    motion.charge =
    motion.swing =
    motion.spin =
    motion.heat =
    motion.buffer =
    motion.combo =
    motion.parry =
      0;
  motion.cd = 0.095;
  tone('swap');
}
function reload(player = S) {
  const motion = motionOf(player);
  let i = weapon(player);
  if (
    !i.gun ||
    motion.reload ||
    motion.dash ||
    motion.roof ||
    (player.ammo[i.id] ?? i.magazine) >= i.magazine
  )
    return;
  motion.reload = weaponReload(i) * reloadFactor(player, motion);
  motion.burst = 0;
  motion.charge = 0;
  tone('reload');
}
function dash(ax, ay, player = S) {
  const motion = motionOf(player);
  if (motion.roll || motion.roof || player.stamina < 22) return;
  player.stamina -= 22;
  motion.dash = 0.205;
  motion.roll = 0.72 * (1 - 0.008 * statPoint(player, 'agility'));
  motion.inv = max(0.275, motion.inv);
  motion.charge = motion.swing = motion.burst = motion.buffer = 0;
  motion.da = hypot(ax, ay) > 0.1 ? atan2(ay, ax) : motion.aim;
  motion.cd = 0.09;
  dodgeTraits(player, motion);
  tone('dash');
  fx(player.x, player.y, '#70eadd', 11);
  burst(weather() === 'Rain' ? 31 : 22, player, 98, 0.31, 9);
}
function swing(i, charged, player = S) {
  const motion = motionOf(player);
  const counter = motion.counter > 0,
    heavy = charged || counter;
  const cost = counter ? 0 : (charged ? 23 : 6) * (weaponPerk(i, 40) === 1 ? 0.65 : 1);
  if (player.stamina < cost) {
    word(player, 'Catch your breath');
    return;
  }
  player.stamina -= cost;
  motion.combo = motion.chain > 0 ? (motion.combo % 3) + 1 : 1;
  motion.chain = 1 / i.rate + 0.5;
  const finisher = motion.combo === 3,
    impact = heavy || finisher || i.kind === 'Hammer';
  let arc = i.arc * (heavy ? 1.42 : finisher ? 1.22 : 1),
    r = weaponReach(i) + (impact ? 20 : 0);
  motion.swingDir = motion.combo === 2 ? -1 : 1;
  motion.cd = bladeInterval(i) * (charged ? 1.17 : 1);
  motion.duration = motion.swing = min(0.32, motion.cd * 0.83);
  motion.parry = i.kind === 'Saber' ? 0.15 : 0;
  motion.counter = 0;
  let a = motion.aim;
  slide(player, cos(a) * (counter ? 61 : 14), sin(a) * (counter ? 61 : 14));
  const hue = counter ? '#82fffb' : impact ? '#ffbd4b' : '#e4f5ff';
  trails.push({
    x: player.x,
    y: player.y,
    r,
    a,
    arc,
    kind: i.kind,
    finish: finisher,
    dir: motion.swingDir,
    t: motion.swing,
    duration: motion.swing,
    hue,
    impact,
    counter,
  });

  tone(impact ? 'heavy' : 'swing');
  let connected = false;
  const inArc = (o) => dist(player, o) < r + (o.rad || 12) && abs(turn(a, angle(player, o))) < arc;
  for (let o of nearby(player.x, player.y, r + 40))
    if (
      o.hp &&
      inArc(o) &&
      clearLine(player, {
        x: o.x + 0.66 * (player.x - o.x) * min(1, 68 / dist(o, player)),
        y: o.y + 0.66 * (player.y - o.y) * min(1, 68 / dist(o, player)),
      })
    )
      breakProp(o, weaponPower(i, player) * (heavy ? 3 : 1));
  for (let f of foes)
    if (f.hp > 0 && inArc(f) && clearLine(player, f)) {
      const crit = Math.random() < (i.kind === 'Knife' ? 0.32 : 0.06);
      const mult =
        (counter ? 3 * (1 + skillPoint(player, 'parry') * 0.04) : charged ? 2.37 : finisher ? 1.68 : 1) *
        (crit ? (weaponPerk(i, 40) === 0 ? 2.25 : 1.58) : 1) *
        (motion.rally > S.seconds ? 1.25 : 1) *
        (level(i.id) === 50 && finisher ? 1.25 : 1);
      hit(
        f,
        weaponPower(i, player) * mult,
        angle(player, f),
        impact ? 52 : 12,
        impact || level(i.id) >= 30,
        player,
      );
      connected = true;
      meleeTrait(player, f, impact, charged, finisher);
      if (weaponBurns(i)) {
        f.burn = 2;
        f.burnOwner = player;
      }
    }
  if (connected && i.kind === 'Hammer') {
    const impactX = player.x + cos(a) * r * 0.72,
      impactY = player.y + sin(a) * r * 0.72;
    burst(27, { x: impactX, y: impactY }, heavy ? 154 : 98, 0.33, 16, false, a);
    fx(impactX, impactY, '#ffd360', 22, 194);
  }
  if (connected) {
    burst(
      19,
      { x: player.x + cos(a) * r * 0.72, y: player.y + sin(a) * r * 0.72 },
      impact ? 91 : 52,
      0.21,
      22,
    );
    motion.freeze = impact ? 0.061 : 0.026;
    shake(impact ? 5 : 1.6);
    tone('hit');
  }
}
function shot(o, a, v, n, range, enemy = false, opt = {}) {
  bullets.push({ x: o.x, y: o.y, sx: o.x, sy: o.y, a, v, n, range, enemy, seen: new Set(), ...opt });
}
function fire(i, charged = 1, fromBurst = false, player = S) {
  const motion = motionOf(player);
  let ammo = player.ammo[i.id] ?? i.magazine;
  if (ammo <= 0) {
    reload(player);
    return;
  }
  const m = i.mechanic;
  if (weaponPerk(i, 40) !== 1 || Math.random() >= 0.23) --ammo;
  player.ammo[i.id] = ammo;
  motion.recoil = 0.115;
  if (!fromBurst) {
    motion.cd =
      (1 / i.rate) *
      (motion.overdrive ? motion.overdriveRate || 0.55 : 1) *
      (m === 'spinup' ? 1.85 - motion.spin * 0.85 : 1);
    if (m === 'burst') {
      motion.burst = (i.burstCount || 3) - 1;
      motion.burstTime = i.burstDelay || 0.085;
    }
  }
  const heat = i.heatPerShot || (m === 'heat' ? 0.075 : 0);
  motion.heat += heat;
  if (motion.heat >= 1) {
    motion.cd = max(motion.cd, i.overheatTime || 1);
    motion.heat = 1;
    word(player, 'Cooling', '#ffc560');
  }
  let multi = (motion.counter ? 2.4 * (1 + skillPoint(player, 'parry') * 0.04) : 1) * armVolley(player);
  if (motion.rally > S.seconds) multi *= 1.25;
  if (weaponPerk(i, 40) === 0 && Math.random() < 0.21) multi *= 1.85;
  motion.counter = 0;
  const volley = { p: player, armor: player.kit.armor, tagged: new Set() };
  const spread = weaponSpread(i, player) * (motion.walk ? 1.26 : 0.8);
  for (let k = 0; k < i.pellets; k++) {
    let a =
      motion.aim +
      (i.pellets > 1 ? (k / (i.pellets - 1) - 0.5) * spread * 1.7 : (Math.random() - 0.5) * spread);
    shot(
      player,
      a,
      m === 'beam' ? 2700 : i.speed || 960,
      weaponPower(i, player) * multi * charged,
      i.range,
      false,
      {
        owner: player,
        volley,
        type: i.kind,
        slug: m === 'slug',
        pierce: ['explosive', 'rocket', 'homing'].includes(m)
          ? 0
          : (i.penetration ?? (['beam', 'pierce', 'penetrate', 'charge'].includes(m) ? 2 : 0)) +
            (level(i.id) >= 30 || oldStage(i) >= 4 ? 1 : 0) +
            (level(i.id) === 50 ? 2 : 0),
        bounce: m === 'ricochet' ? 2 : 0,
        homing: m === 'homing',
        blast:
          (m === 'explosive' ? 64 : ['rocket', 'homing'].includes(m) ? 114 : 0) *
          (level(i.id) === 50 ? 1.46 : level(i.id) >= 30 || oldStage(i) >= 4 ? 1.19 : 1),
        force: i.knockback || (i.kind === 'shotgun' ? 12 : 6),
        breaks: i.guardBreak || level(i.id) >= 30 || ['slug', 'charge', 'rocket'].includes(m),
        burn: m === 'flame' || i.burn || weaponBurns(i),
        cold: i.freeze || i.id === 'winterswhisper',
        color: i.color || { plasma: '#7dfcff', flame: '#ff8233', rocket: '#ffbd61' }[i.kind] || '#ffdf8a',
        flame: m === 'flame',
        beam: m === 'beam',
      },
    );
  }
  tone(i.kind);
  shake(i.kind === 'shotgun' || i.kind === 'rocket' ? 3 : 0.95);
  dust.push({
    x: player.x,
    y: player.y,
    vx: -cos(motion.aim) * 55,
    vy: -52,
    z: 23,
    vz: 110,
    t: 0.47,
    hue: '#ffe598',
    case: true,
  });
  if (ammo <= 0) motion.burst = 0;
}
function detonate(b) {
  if (b.blast) {
    for (let f of foes)
      if (f.hp > 0 && dist(f, b) < b.blast && clearLine(b, f)) {
        hit(f, b.n, angle(b, f), 42, true, b.owner);
        firearmTrait(b, f);
      }
    for (let p of nearby(b.x, b.y, b.blast)) if (p.hp) breakProp(p, b.n);
    impact('bomb', b.x, b.y, b.blast);
    fx(b.x, b.y, '#ff9c33', 24, 226);
    ring(b, '#ffae40', b.blast);
    shake(5);
    tone('boom');
  }
  b.range = 0;
}
function projectiles(dt) {
  for (const b of bullets) {
    if (b.homing) {
      let f = nearestEnemy(b, 440);
      if (f) b.a += clamp(turn(b.a, angle(b, f)), -dt * (b.guidance || 5), dt * (b.guidance || 5));
    }
    const steps = Math.ceil((b.v * dt) / 7),
      d = (b.v * dt) / steps;
    for (let j = 0; j < steps && b.range > 0; j++) {
      let x = b.x + cos(b.a) * d,
        y = b.y + sin(b.a) * d;
      b.range -= d;
      let wall = obstacle(x, y, 2, true);
      if (wall) {
        fx(x, y, wall.hp ? '#e3a866' : '#ffe4a1', 4);
        if (!b.enemy) {
          breakProp(wall, b.n);
          burst(27, { x, y }, 36, 0.17, 16, false, b.a + PI);
        }
        if (b.bounce > 0) {
          b.bounce--;
          b.a = obstacle(x, b.y, 2, true) ? PI - b.a : -b.a;
          continue;
        }
        detonate(b);
        break;
      }
      b.x = x;
      b.y = y;
      if (b.enemy) bounceShot(b);
      if (b.enemy) {
        const victim = S.hp && dist(b, S) < 19 ? S : mate()?.hp && dist(b, S.second) < 19 ? S.second : null;
        if (victim) {
          const hp = victim.hp;
          hurt(b.n, b, victim);
          if (b.kind === 'frostbolt' && victim.hp < hp && victim.kit.armor !== 'armor_rimeheart')
            motionOf(victim).snared = 1.1;
          if (b.kind === 'needle' && victim.hp < hp) victim.stamina = max(0, victim.stamina - 24);
          b.range = 0;
        }
      } else
        for (const f of foes)
          if (f.hp > 0 && dist(b, f) < f.rad + 6 && !b.seen.has(f) && !f.vanish) {
            b.seen.add(f);
            if (!b.blast) {
              hit(f, b.n, b.a, b.force, b.breaks, b.owner);
              firearmTrait(b, f);
              burst(
                b.type === 'plasma' ? 17 : b.flame ? 29 : 19,
                b,
                b.slug ? 61 : b.type === 'plasma' ? 50 : b.flame ? 39 : 27,
                0.15,
                23,
                false,
                b.a,
              );
            }
            if (b.toxic) {
              f.toxin = min(5, (f.toxin || 0) + 1);
              f.poison = 3;
              f.poisonOwner = b.owner;
              fx(f.x, f.y, '#a4ff55', 10);
            }
            if (b.burn) {
              f.burn = 2.6;
              f.burnOwner = b.owner;
            }
            if (b.cold) f.chill = 2;
            if (!b.pierce) {
              detonate(b);
              break;
            }
            b.pierce--;
          }
      if (b.range <= 0 && b.blast && !b.seen.size) detonate(b);
    }
  }
}
function nearestEnemy(o, r) {
  let best;
  for (const f of foes) {
    // Don't spend a companion order or lock a homing shot on the ward.
    if (f.director && operation?.relay) continue;
    const d = dist(o, f);
    if (f.hp > 0 && !f.vanish && d < r && clearLine(o, f)) {
      r = d;
      best = f;
    }
  }
  return best;
}
function skill(player = S) {
  const motion = motionOf(player);
  if (motion.roof) {
    descend(player);
    return;
  }
  if (motion.skill) return;
  let id = player.kit.gadget,
    l = level(id),
    amp = 1 + 0.015 * statPoint(player, 'engineering'),
    r = (230 + l * 21) * amp;
  motion.skill = (9 - 0.62 * l) * (1 - 0.02 * skillPoint(player, 'kit'));
  motion.skillMax = motion.skill;
  tone('parry');
  let list = foes
    .filter((f) => f.hp > 0 && dist(player, f) < r && clearLine(player, f))
    .sort((a, b) => dist(a, player) - dist(b, player));
  if (id === 'hook') {
    if (!list.length) {
      motion.skill = 0;
      toast(
        'Aim near a foe or press ' +
          hint(Number(player !== S), 'use', player === S ? 'E' : '/') +
          ' at a marked tower.',
      );
      return;
    }
    list = list.slice(0, l >= 4 ? 4 : 1);
    if (l === 1) {
      let a = angle(player, list[0]);
      slide(player, cos(a) * 92, sin(a) * 92);
      motion.inv = 0.36;
    }
  }
  if (id === 'aid') player.hp = min(life(player), player.hp + round((25 + l * 8) * amp));
  if (id === 'signal_ruby') {
    for (const p of squad())
      if (p.hp && dist(player, p) < r) {
        p.stamina = min(maxStamina(p), p.stamina + (17 + 4 * l) * amp);
        burst(23, p, 121, 0.64, 12, true);
      }
  }
  if (id === 'cloak' || id === 'smoke') {
    motion.hide = motion.inv = ((id === 'cloak' ? 3 : 1.3) + 0.26 * l) * amp;
    if (id === 'cloak') player.stamina = maxStamina(player);
  }
  if (id === 'ward') motion.inv = (2 + l * 0.5) * amp;
  const hue =
    { smoke: '#ebdaca', flare: '#ffab47', aid: '#78ffb0', frost: '#b5ebff', hook: '#ffd059' }[id] ||
    '#6bffff';
  if (id === 'storm')
    for (let k = 0; k < 14 + l * 4; k++)
      shot(player, (k * TAU) / (14 + l * 4), 490, (31 + l * 6) * amp, 440, false, {
        owner: player,
        color: hue,
        pierce: 1,
        type: 'plasma',
        electric: true,
      });
  for (let f of list) {
    if (id === 'smoke' || id === 'frost') f.stun = f.boss ? 0.45 : 1 + l * 0.26;
    if (id === 'frost') f.chill = 3.5;
    if (id === 'flare') {
      f.burn = 3 + l;
      f.burnOwner = player;
    }
    if (id === 'tesla' || id === 'hook')
      trails.push({ x: player.x, y: player.y, target: f, t: 0.31, duration: 0.31, hue, hook: id === 'hook' });
    if (id === 'hook') {
      if (l >= 2) f.shield = 0;
      if (l >= 3) {
        let a = angle(f, player);
        slide(f, cos(a) * min(170, dist(player, f) - 32), sin(a) * min(170, dist(player, f) - 32), f.rad);
      }
    }
    hit(
      f,
      ((id === 'tesla' ? 77 : id === 'hook' && l === 5 ? 150 : 23) + l * 9) * amp,
      angle(player, f),
      id === 'hook' ? 0 : 36,
      true,
      player,
    );
  }
  if (id === 'hook' && l === 5) {
    motion.leap = 0.44;
    motion.inv = 0.55;
  }
  heroGadget(id, r, player);
  if (id === 'frost') impact('ice', player.x, player.y, 151);
  if (id === 'hook' && l === 5) {
    burst(27, player, 206, 0.47, 17);
    impact('slam', player.x, player.y, 146);
    shake(6);
    tone('boom');
  }
  fx(player.x, player.y, hue, id === 'smoke' ? 65 : 30, 300);
  ring(player, hue, r, 0.5);
}
function heal(player = S) {
  const motion = motionOf(player);
  if (!player.hp || motion.healing || !S.med || player.hp >= life(player)) return;
  S.med--;
  motion.healing = 4;
  if (player.kit.armor === 'armor_recon_medic')
    for (const p of squad())
      if (p !== player && dist(p, player) < 240 && clearLine(p, player)) medic(p, 0.24 * life(p));
  burst(23, player, 118, 0.82, 22, true);
  player.hp = min(
    life(player),
    player.hp +
      round(
        (65 + S.story.clinic * 6 + (benefit('doctor') ? 8 : 0)) *
          commandBonus(player) *
          (1 + 0.04 * skillPoint(player, 'medicine') + (keeps(player, 'medal') ? 0.2 : 0)),
      ),
  );
  ring(player, '#64ff9a');
  tone('heal');
  word(player, 'First aid', '#74ffb0');
}

const captainTactics = [
  ['traps', 'spray', 'crash', 'rush'],
  ['volley', 'anchor', 'tide', 'crash'],
  ['rush', 'line', 'fan', 'cleave'],
  ['smoke', 'rush', 'knives', 'cleave'],
  ['slam', 'rush', 'wave', 'slam'],
  ['rush', 'guard', 'cleave', 'rush'],
  ['snipe', 'snare', 'rush', 'fan'],
  ['ice', 'wave', 'crash', 'rush'],
  ['spark', 'storm', 'line', 'rush'],
  ['crash', 'traps', 'fire', 'rush'],
  ['tide', 'anchor', 'fan', 'crash'],
  ['knives', 'rush', 'volley', 'cleave'],
  ['storm', 'spark', 'traps', 'crash'],
  ['guard', 'crash', 'rush', 'lock'],
  ['snipe', 'knives', 'snare', 'rush'],
];
function spawn(x, y, r, role, boss = null, source = null) {
  const threat = zoneThreat(r),
    major = boss?.major;
  const hp = enemyHealth(major, role, threat);
  const rad = boss ? (major ? 33 : 24) : 15;
  const scaled = boss ? round(hp * totalThreat()) : hp;
  let f = {
    ...safeAt(x, y, rad),
    r,
    role,
    rad,
    hp: scaled,
    max: scaled,
    baseHealth: hp,
    threat,
    boss,
    source,
    hx: x,
    hy: y,
    phase: 1,
    cool: 0.5,
    cast: 0,
    stun: 0,
    hurt: 0,
    aim: PI,
    side: foes.length % 2 ? 1 : -1,
    step: 0,
    count: 0,
    aggro: false,
    wait: 0,
    flash: 0,
    vanish: 0,
    chill: 0,
    burn: 0,
    protect: 0,
    rush: 0,
    shield:
      role === 'shield'
        ? patrolShield(threat)
        : boss?.mode === 5
          ? hp * 0.28
          : boss?.mode === 4
            ? 110
            : boss?.mode === 13
              ? 135
              : 0,
  };
  foes.push(f);
  return f;
}
function populate() {
  clearFalls();
  clearSpecials();
  foes.length = 0;
  bullets.length =
    hazards.length =
    dust.length =
    trails.length =
    echoes.length =
    calls.length =
    impacts.length =
    bursts.length =
      0;
  if (lesson()?.step === 4) setUpRange();
  for (const b of bosses) if (!S.dead.includes(b.id)) spawn(b.x, b.y, b.r, 'boss', b);
  for (const z of zones) {
    const local = ['coil', 'guard', 'bomber', 'knife', 'guard', 'officer', 'tracker', 'frost', 'sniper'];
    for (let [j, [x, y]] of [
      [-720, -200],
      [376, 646],
      [961, 807],
      [-980, -740],
      [-1020, -732],
      [1300, 585],
      [-1542, 625],
      [443, -891],
      [802, -784],
      [-1530, 267],
      [-1550, 190],
      [763, -1363],
    ].entries()) {
      if ((S.dead.includes(z.r) && j < 5) || (z.r === 4 && j === 1)) continue;
      // One ordinary rifle guard, on the road from the orchard to the
      // market. No boss or overlapping sniper as the first contact.
      if (z.r === 4 && j === 0) spawn(-115, 264, 4, 'guard');
      else spawn(z.x + x, z.y + y, z.r, j % 3 ? roles[(j + z.r * 2) % roles.length] : local[z.r]);
    }
  }
}
function reinforce(f, n, decoy = false) {
  if (foes.filter((e) => e.source != null && e.hp > 0 && dist(e, f) < 700).length >= 5) return;
  for (let i = 0; i < n; i++) {
    let a = i * 2.6 + f.count;
    let e = spawn(
      f.x + cos(a) * 173,
      f.y + sin(a) * 154,
      f.r,
      decoy ? 'knife' : i ? 'shield' : 'guard',
      null,
      f.boss?.id ?? -1,
    );
    e.aggro = true;
    if (f.sortieTag) e.sortieTag = f.sortieTag;
    e.cool = 1;
    e.decoy = decoy;
    if (decoy) {
      e.disguise = arts(f);
      e.hp = e.max = 1;
    } else if (f.boss) {
      // A shield bearer and a heavy gunner use the same role-specific
      // charge and attack strips as their inner-vault counterparts.
      const rail = f.boss.mode === 4;
      e.retainer = retainers[i ? (rail ? 4 : 0) : 7];
      e.escort = true;
      e.title = rail ? (i ? 'Rail bulwark' : 'Rail gunner') : i ? 'Iron sentinel' : 'Siege gunner';
      e.rad = 20;
      Object.assign(e, safeAt(e.x, e.y, e.rad));
      e.hp = e.max = round(e.max * 1.55 * (mate() ? 1.31 : 1));
      flareFrame(4, e, 91, 0.46);
    }
    ring(e, '#9ae5fa');
  }
}
// Search for a route wide enough for the actor. A sight line through a
// gap is not a movement path. Keep the route until the target moves or an
// obstacle (such as the train) blocks the next leg.
function route(f, target, reach = 0, step = 32) {
  const base = 2048,
    open = [{ x: f.x, y: f.y, g: 0, score: 0, key: 0 }];
  const seen = new Map([[0, 0]]),
    initial = dist(f, target);
  let best = open[0],
    score = initial;
  const goal = (o) =>
    dist(o, target) < (reach || step) && (reach ? clearLine(o, target, 4) : walkEdge(f, o, target));
  for (let n = 0; n < 380 && open.length; n++) {
    open.sort((a, b) => b.score - a.score);
    const o = open.pop();
    if (seen.get(o.key) < o.g) continue;
    if (goal(o)) {
      best = o;
      break;
    }
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ]) {
      const key = o.key + dx + dy * base,
        g = o.g + (dx * dy ? 1.414 : 1) * step;
      if (seen.get(key) <= g) continue;
      const p = { x: o.x + dx * step, y: o.y + dy * step, key, g, prev: o };
      if (!walkEdge(f, o, p, 0.3)) continue;
      seen.set(key, g);
      const d = dist(p, target);
      p.score = g + max(0, d - reach) * 1.4;
      if (d < score) {
        score = d;
        best = p;
      }
      open.push(p);
    }
  }
  const path = [];
  if (!reach && goal(best)) path.push({ x: target.x, y: target.y });
  for (let p = best; p.prev; p = p.prev) path.push({ x: p.x, y: p.y });
  return path;
}
// At a tangent to a small post a coarse sight line can look open even
// though the actor's actual footsteps collide. Check the next route more
// closely if a move stalls, including its shortcuts and last leg.
function walkEdge(f, from, to, padding = 0) {
  return clearLine(from, to, f.rad + padding, false, f.careful ? 4 : 16);
}
// A gap along a riverbank can be narrower than a single search cell.
// Vary the cell size on the next attempt, keeping the same per-frame
// search budget even when a train blocks every route for several seconds.
const pathSteps = [32, 26, 20, 16, 12];
function navigate(f, target, speed, dt, reach = 0) {
  let path = f.path;
  if (!f.rethink || !path || dist(target, f.target) > (dist(f, target) > 900 ? 164 : 55)) {
    f.target = { x: target.x, y: target.y };
    const straight = walkEdge(f, f, target);
    const attempt = f.pathAttempt || 0;
    f.path = path = straight ? [f.target] : route(f, f.target, reach, pathSteps[attempt]);
    if (f.boss || f.elite || f.director) f.pathAttempt = path.length ? 0 : (attempt + 1) % pathSteps.length;
    f.rethink = straight ? 0.21 : path.length ? 1.52 : 0.41;
  }
  while (path.length && dist(f, path[path.length - 1]) < (f.careful ? 1.5 : 6)) path.pop();
  if (!path.length) {
    if (!f.pathAttempt) f.rethink = min(0.17, f.rethink);
    return;
  }
  if (path.length > 1 && walkEdge(f, f, path[path.length - 2], 0.2)) path.pop();
  const waypoint = path[path.length - 1];
  let a = angle(f, waypoint),
    v = min(dist(f, waypoint), speed * dt * (f.chill ? 0.42 : 1));
  const x = f.x,
    y = f.y;
  slide(f, cos(a) * v, sin(a) * v, f.rad);
  if (hypot(f.x - x, f.y - y) < v * 0.2) {
    if (f.boss || f.elite || f.director) f.careful = 3;
    f.rethink = 0;
    return;
  }
  if (f.careful) f.careful = max(0, f.careful - dt);
  f.step += dt * 12;
  f.walk = true;
}
const lockPatrol = [
  [-746, 290],
  [-718, 401],
  [-536, 401],
  [-458, 289],
  [-381, 284],
  [-458, 289],
  [-536, 401],
  [-718, 401],
];
// The optional Locksmith stays by his western post while Nyx is meeting
// the crew. You can still challenge him deliberately at any time.
const marketWatch = (f) => f.boss?.id === 13 && S.story.chapter < 4 && !liberated() && !f.intro;
function patrolBoss(f, dt) {
  const lock = f.boss.id === 13;
  f.patrol ??= 0;
  if (f.wait) return;
  let [x, y] = lock
    ? lockPatrol[f.patrol % (marketWatch(f) ? 2 : lockPatrol.length)]
    : [f.hx + cos(f.patrol * PI * 0.5) * 77, f.hy + sin(f.patrol * PI * 0.5) * 54];
  const dest = { x, y };
  if (dist(f, dest) < 11 || obstacle(x, y, f.rad)) {
    f.patrol++;
    f.wait = 0.32;
    f.rethink = 0;
    return;
  }
  f.aim = angle(f, dest);
  navigate(f, dest, lock ? 66 : 34, dt);
}
function planMove(f, d, los, player = S) {
  const b = f.boss;
  if (!b) {
    const options = patrolMoves[f.role];
    if (pressure(f) >= 2 && !f.retainer) {
      // Read the distance so experienced patrols combine their two
      // animated attacks instead of alternating in a fixed rhythm.
      if (f.role === 'knife' && d > 136 && f.lastMove !== 'knives') return 'knives';
      if (f.role === 'shield' && !f.shield && f.lastMove !== 'brace') return 'brace';
      if (['tracker', 'frost', 'coil', 'bomber'].includes(f.role)) return options[f.count % 3 === 0 ? 1 : 0];
      if (f.role === 'guard') return f.count % 3 === 1 ? 'shot' : 'volley';
    }
    return options[f.count % options.length];
  }
  if (b.keeper) return planKeeper(f, d, los, player);
  const seq = captainTactics[b.mode],
    next = seq[f.count % seq.length];
  // Break a ranged stalemate. Committed charges keep the final third of a
  // second dodgeable. A hit on a wall leaves the attacker open to a counter.
  if (los && d > 209 && f.lastMove !== 'rush' && !f.closeIn) {
    let move = bossCloser[b.mode];
    if (f.lastMove === move || d > 382) move = 'rush';
    if (move !== 'rush' || clearLine(f, player, f.rad, false)) return move;
  }
  if (f.lastMove === 'rush' && d < 195)
    return [
      'crash',
      'tide',
      'cleave',
      'knives',
      'slam',
      'cleave',
      'snare',
      'ice',
      'spark',
      'crash',
      'anchor',
      'fan',
      'storm',
      'guard',
      'knives',
    ][b.mode];
  if (b.mode === 13 && f.count % 4 === 3) return 'lock';
  return next;
}
function think(f, dt, player = guardTarget(f)) {
  if (f.director) return;
  if (operation && operation.step.type !== 'escort' && f.sortieTag !== operation.token) {
    f.walk = false;
    return;
  }
  if (f.practice) {
    f.hurt = max(0, f.hurt - dt);
    return;
  }
  const motion = motionOf(player);
  const d = dist(f, player);
  if (f.hp <= 0 || (d > 1250 && !(f.boss && (f.aggro || f.returning)) && !f.elite)) return;
  const protectedCamp = campSafety(player);
  if (f.boss && !chamber) {
    const home = { x: f.hx, y: f.hy };
    if (f.aggro && !f.returning) {
      // A warning aimed at a scout who just reached the tutorial camp
      // expires safely. The other scout may still be fighting outside.
      if (protectedCamp && stillFighting(f, home)) {
        f.cast = f.rush = 0;
        f.attack = null;
        return;
      }
      if (protectedCamp || escapedBoss(f, home, dt)) withdrawBoss(f);
    }
    if (f.returning) {
      f.walk = false;
      timer(f, dt, enemyTimers);
      return returnBoss(f, home, dt);
    }
  }
  if (protectedCamp) {
    if (f.aggro) f.returning = true;
    f.aggro = false;
    f.cast = f.rush = 0;
    f.attack = null;
  }
  timer(f, dt, enemyTimers);
  f.walk = false;
  if (f.poison > 0) {
    const before = f.poison;
    f.poison = max(0, before - dt);
    if (floor(f.poison * 2) !== floor(before * 2)) {
      hit(f, 4 * f.toxin, 0, 0, false, f.poisonOwner);
      fx(f.x, f.y, '#89ec52', 4);
    }
    if (!f.poison) f.toxin = 0;
  }
  if (f.burn && floor(f.burn * 3) !== floor((f.burn + dt) * 3)) hit(f, 5, 0, 0, false, f.burnOwner);
  if (f.stun || f.vanish || f.hp <= 0) {
    f.attack = null;
    f.cast = f.rush = 0;
    return;
  }
  const b = f.boss,
    mode = b?.mode,
    ranged = !b && !['shield', 'knife'].includes(f.role);
  if (f.raider) return;
  if (!chamber && !b && f.source == null && dist(player, camps[f.r]) < 324) {
    f.aggro = false;
    f.cast = 0;
    f.attack = null;
    if (dist(f, camps[f.r]) < 354) navigate(f, { x: f.hx, y: f.hy }, 151, dt);
    return;
  }
  if (f.rush) {
    chargeStep(f, dt);
    return;
  }
  if (f.flash || f.recovery > 0.15) return;
  if (f.attack) {
    if (f.attack === 'rush' && f.cast > 0.34 && clearLine(f, player, f.rad, false)) {
      f.aim = angle(f, player);
      f.range = clamp(d + 16, 137, 545);
    }
    if (f.cast <= 0) execute(f);
    return;
  }
  let home = { x: f.hx, y: f.hy },
    leash = dist(f, home);
  if (!b && f.aggro && !chamber && (d > 805 || leash > 840)) {
    f.aggro = false;
    f.returning = true;
    f.cool = 1;
    f.rethink = 0;
  }
  if (!b && f.returning) {
    if (leash < 60) {
      f.returning = false;
      f.hp = f.max;
      f.phase = 1;
      f.rethink = 0;
      f.patrol = 0;
    } else navigate(f, home, 151, dt);
    return;
  }
  if (
    !protectedCamp &&
    !f.aggro &&
    d <
      (f.watch || (b ? (marketWatch(f) ? 118 : b.id === 13 ? 251 : 348) : f.role === 'sniper' ? 425 : 315)) &&
    !motion.hide &&
    clearLine(f, player)
  ) {
    f.aggro = true;
    f.wait = f.rethink = 0;
  }
  if (!f.aggro) {
    if (b) patrolBoss(f, dt);
    else {
      let u = S.seconds * 0.51 + f.hx;
      let dest = { x: f.hx + cos(u) * 91, y: f.hy + sin(u * 0.67) * 47 };
      if (dist(f, dest) > 12 && clearLine(f, dest, f.rad, false)) {
        f.aim = angle(f, dest);
        navigate(f, dest, 43, dt);
      }
    }
    return;
  }
  if (b && !f.intro) {
    f.intro = true;
    f.cool = 0.91;
    if (commanderFiles[b.id] && !S.story.seenBoss.includes(b.id)) S.story.seenBoss.push(b.id);
    P.intro = commanderFiles[b.id] ? 3.6 : 1.14;
    if (commanderFiles[b.id]) f.cool = 1.65;
    tone('boss');
    motion.inv = max(0.7, motion.inv);
    if (mode === 4 && b.id === 4) S.mark = null;
  }
  if (!player.hp || motion.hide || motion.roof) return;
  f.aim = angle(f, player);
  if (b) {
    let phase = f.hp / f.max <= 0.3 ? 3 : f.hp / f.max <= 0.65 ? 2 : 1;
    if (phase > f.phase) {
      f.phase = phase;
      if (b.keeper) {
        keeperTransition(f, player);
        return;
      }
      f.cool = 0.33;
      if (mode === 5) f.shield = f.max * 0.18;
      word(f, 'Phase ' + phase);
      ring(f, '#ffbb47', 178);
      if (mode === 5 || (mode === 4 && phase === 2)) {
        telegraph(f, 'signal', player);
        f.wind = f.cast = 0.76;
        return;
      }
      if (mode === 4 && phase === 3) {
        f.shield = 0;
        fx(f.x, f.y, '#ffaa36', 31);
      }
      if (mode === 3) reinforce(f, 2, true);
    }
  }
  // Look past the actual width of the round plus a small margin
  // between samples. A clear center ray can still clip an edge of cover.
  const los = clearLine(f, player, 4);
  if (!b && f.role === 'shield')
    for (let ally of foes) if (ally !== f && !ally.boss && dist(ally, f) < 116) ally.protect = 0.2;
  let type = planMove(f, d, los, player);
  if (type === 'rush' && !clearLine(f, player, f.rad, false))
    type = b?.keeper ? b.moves[1] : d < 195 ? 'crash' : b?.mode === 13 ? 'lock' : 'fan';
  let reach =
    {
      slam: 179,
      guard: 140,
      cleave: 166,
      claw: 79,
      crash: 208,
      bash: 102,
      brace: 110,
      wave: 211,
      rush: 531,
      snipe: 635,
      signal: 314,
      rally: 277,
    }[type] || 403;
  if (!f.cool && d < reach && los && (type !== 'rush' || clearLine(f, player, f.rad, false) || d < 112)) {
    telegraph(f, type, player);
    return;
  }
  let speed = b?.keeper
    ? 337 + f.phase * 37
    : b
      ? 171 + f.phase * 33
      : f.retainer
        ? 254
        : f.elite
          ? 183
          : 133;
  speed *= 1 + pressure(f) * (b ? 0.049 : 0.077);
  let target = player;
  if (ranged && !b && (f.wait || f.hp < f.max * 0.32)) {
    if (!f.cover || dist(f.cover, player) < 48) {
      let cover = nearby(f.x, f.y, 230).find((o) => (o.box || o.house) && !o.broken);
      let a = cover ? angle(player, cover) : f.aim + PI + f.side * 0.82;
      f.cover = cover
        ? safeAt(cover.x + cos(a) * 63, cover.y + sin(a) * 63)
        : safeAt(f.x + cos(a) * 108, f.y + sin(a) * 108);
    }
    if (f.wait || !f.fled) {
      target = f.cover;
      if (dist(f, target) < 18) f.fled = true;
    }
  } else if (!ranged && !b && d > 128 && los) {
    const flank = {
      x: player.x + cos(f.aim + f.side * 1.59) * 73,
      y: player.y + sin(f.aim + f.side * 1.59) * 73,
    };
    if (clearLine(f, flank, f.rad, false)) target = flank;
  } else if (d < reach * 0.72 && los) {
    if (!ranged) return;
    target = { x: f.x + 79 * cos(f.aim + f.side * 1.96), y: f.y + 79 * sin(f.aim + f.side * 1.96) };
  }
  navigate(f, target, speed, dt, target === player ? reach * 0.92 : 0);
}
function moveScout(dt, axis, attack, player = S) {
  const motion = motionOf(player);
  if (!player.hp) return;
  if (motion.freeze > 0) {
    motion.freeze -= dt;
    return;
  }
  timer(motion, dt, playerTimers);
  motion.intro = max(0, (motion.intro || 0) - dt);
  motion.leap = max(0, (motion.leap || 0) - dt);
  motion.shake = max(0, motion.shake - 26 * dt);
  const i = weapon(player),
    move = hypot(axis.x, axis.y);
  motion.walk = move > 0.1;
  if (motion.reload > 0 && !motion.dash) {
    motion.reload = max(0, motion.reload - dt);
    if (!motion.reload) {
      player.ammo[i.id] = i.magazine;
      loaded(player, motion);
      tone('swap');
    }
  }
  if (motion.dash > 0) {
    echoes.push({ x: player.x, y: player.y, t: 0.21, aim: motion.aim, player });
    slide(player, cos(motion.da) * dt * 740, sin(motion.da) * dt * 740);
  } else if (motion.walk && !motion.roof) {
    const pace =
      (axis.run && player.stamina > 3 ? 324 : 216) *
      (motion.snared ? 0.48 : 1) *
      min(
        1.55,
        1 +
          total('speed', player) +
          0.005 * statPoint(player, 'agility') +
          (keeps(player, 'compass') ? 0.08 : 0) -
          (keeps(player, 'boots') ? 0 : 0.08 * S.snow[zone(player.x, player.y)]),
      ) *
      traitSpeed(player, motion) *
      stretcherSpeed(player) *
      (motion.charge > 0 && i.blade ? 0.66 : motion.swing ? 0.77 : 1);
    let prev = motion.step;
    motion.step += (dt * pace) / 216;
    if (floor(prev * 5) !== floor(motion.step * 5)) {
      dust.push({
        x: player.x,
        y: player.y,
        z: 1,
        vx: 0,
        vy: 0,
        vz: 0,
        print: true,
        t: 0.59,
        hue: '#261d2b',
      });
      if (weather() === 'Rain') fx(player.x, player.y, '#abdcff', 2, 44);
    }
    slide(player, axis.x * pace * dt, axis.y * pace * dt);
    if (axis.run && player.stamina > 3) player.stamina = max(0, player.stamina - dt * 13);
  }
  if (!motion.dash && !motion.swing && (!axis.run || !move))
    player.stamina = min(
      maxStamina(player),
      player.stamina +
        dt *
          22 *
          (1 + 0.01 * statPoint(player, 'endurance') + 0.03 * skillPoint(player, 'pace')) *
          (motion.rallyGuard > S.seconds ? 1.5 : 1) *
          (S.story.meals > S.seconds ? 1.28 : 1),
    );
  if (!attack)
    motion.heat = max(
      0,
      motion.heat - dt * (i.coolingRate || 0.43) * (player.kit.armor === 'armor_recon_rigger' ? 1.65 : 1),
    );
  if (i.mechanic === 'spinup')
    motion.spin = clamp(motion.spin + (attack ? dt / (i.spinupTime || 0.65) : -dt * 2), 0, 1);
  if (motion.burst > 0 && !motion.burstTime && !motion.reload) {
    motion.burst--;
    motion.burstTime = i.burstDelay || 0.085;
    fire(i, 1, true, player);
  }
  if (!motion.reload && !motion.dash && !motion.roof) {
    if (i.blade || i.mechanic === 'charge') {
      if (attack) motion.charge += dt;
      if (!attack && motion.charge) {
        motion.buffer = 0.18;
        motion.held = motion.charge;
        motion.charge = 0;
      }
      if (motion.buffer && !motion.cd) {
        if (i.blade) swing(i, motion.held >= 0.42, player);
        else fire(i, 0.65 + min(1, motion.held / (i.chargeTime || 0.75)) * 1.35, false, player);
        motion.buffer = 0;
      }
    } else if ((attack || motion.buffer) && !motion.cd && !motion.burst) {
      fire(i, 1, false, player);
      motion.buffer = 0;
    }
  }
}
function updateCombat(dt, axis, attack) {
  if (!mate() && P.freeze > 0) {
    P.freeze -= dt;
    return;
  }
  tick++;
  const origin = mate() ? squad().map(({ x, y }) => ({ x, y })) : null;
  moveScout(dt, axis, attack);
  if (mate()) {
    const other = secondInput();
    aim(other, S.second);
    moveScout(dt, other, secondHeld, S.second);
    keepTogether(origin);
  }
  const elapsed = dt * (P.timeSlow || (mate() && secondBody.timeSlow) ? 0.33 : 1);
  for (const f of foes) think(f, elapsed);
  campStep(elapsed);
  stepSpecials(elapsed);
  projectiles(elapsed);
  for (const h of hazards) {
    h.t -= elapsed;
    if (h.t <= 0) {
      if (!h.disabled) resolveHazard(h);
    }
  }
  stepTraces(dt);
}
function stepTraces(dt) {
  for (const a of [echoes, dust, calls, trails, bursts, impacts]) {
    for (const p of a) {
      p.t -= dt;
      if (p.vx !== undefined) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (!p.print) p.vz -= 525 * dt;
      }
    }
  }
  for (const a of [echoes, dust, calls, trails, bursts, impacts, hazards, bullets, foes])
    for (let j = a.length - 1; j >= 0; j--)
      if (a[j].t <= 0 || a[j].range <= 0 || a[j].hp <= 0) a.splice(j, 1);
}
