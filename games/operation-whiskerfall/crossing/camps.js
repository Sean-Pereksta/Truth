'use strict';
const campNames = [
  'Foundry Watch',
  'Anchor Point',
  'Beacon Post',
  'Lantern Ridge',
  'Orchard Camp',
  'Dawn Redoubt',
  'Pine Hollow',
  'Warmhearth',
  'Copper Bluff',
];
const camps = zones.map((z) => ({ x: z.x - 367, y: z.y + 821, r: z.r, name: campNames[z.r] }));
const friends = [
  ['Saffron', 'Signals', 'Calls in a precision strike on your nearest pursuer.'],
  ['Lumi', 'Medic', 'Bandages you during a fight when you fall below 75% health.'],
  ['Cinder', 'Engineer', 'Breaks enemy shields with a charged shot and repairs the supply line.'],
];
let partner = null,
  defense = null;
function buildCamp(r) {
  const h = camps[r],
    at = (x, y) => ({ x: h.x + x, y: h.y + y });
  const camp = (id, x, y, w, rad = 0, options = {}) =>
    prop('camp' + id, h.x + x, h.y + y, w, rad, { ...options, camp: r });
  const talk = { action: 'camp', title: campNames[r] };
  if (r === 4) {
    prop('s8', -251, 1191, 69, 15);
    prop('s8', -184, 1222, 76, 16);
    prop('farm6', -232, 1242, 87, 0, { box: [39, 7] });
  }
  for (let i = 0; i < 3; i++) {
    let x = [-7, -194, 192][i],
      y = [-98, -72, -86][i];
    camp(i, x, y, 172, 0, { house: true, ...talk, door: at(x, y + 24) });
    const station = r === 4 ? lessonSteps[[0, 2, 3][i]] : at(x + 28, y + 42);
    civilians.push({
      x: station.x,
      y: station.y,
      id: 'camp' + (i + 3),
      r,
      hx: station.x,
      hy: station.y,
      phase: i * 6,
      crew: i,
    });
  }
  camp(6, 32, 47, 65, 20, talk);
  camp(7, -70, -16, 76, 0, { box: [31, 12], ...talk });
  camp(8, 154, 41, 71, 0, { box: [30, 15], ...talk });
  for (const x of [-252, 257]) prop('n8', h.x + x, h.y + 47, 49, 11);
  for (const [x, y] of [
    [-289, -113],
    [253, -118],
  ])
    prop('n' + (r === 7 ? 3 : x > 0 ? 0 : 1), h.x + x, h.y + y, 154, 20);
  prop('s14', h.x - 167, h.y + 38, 79, 0, { box: [26, 14] });
}
function campMenu(r) {
  const held = S.camps.includes(r),
    busy = !!defense;
  return (
    '<div class="campBody scroll"><h2>' +
    campNames[r] +
    '</h2><p>' +
    (held
      ? 'Supply route secured. The crew can accompany you anywhere.'
      : 'Protect the supplies through three waves. Saffron is ready now. Win the defense to recruit Lumi and Cinder.') +
    '</p><div class="cards">' +
    friends
      .map(
        ([name, role, info], i) =>
          '<article>' +
          icon('camp' + (i + 3)) +
          '<small>' +
          role +
          '</small><h3>' +
          name +
          '</h3><p>' +
          info +
          '</p>' +
          btn(
            'join:' + i,
            S.ally === i ? 'In your squad' : !i || S.camps.length ? 'Recruit' : 'Defend a camp',
            '',
            S.ally === i || (!!i && !S.camps.length),
          ) +
          '</article>',
      )
      .join('') +
    '</div><div class="wrap">' +
    btn('defend', busy ? 'Defense underway' : held ? 'Replay defense' : 'Defend supplies', 'primary', busy) +
    btn('rest', 'Rest and recover', '', busy) +
    btn('shop', 'Trade supplies', '', busy) +
    btn('leaveAlly', 'Dismiss companion', '', S.ally < 0 || busy) +
    '</div></div>'
  );
}
function recruit(n) {
  S.ally = n;
  partner = null;
  toast(friends[n][0] + ' joined your squad');
}
function startDefense() {
  if (defense) return;
  const h = camps[region()];
  if (teamDistance(h) > 384) return;
  if (S.ally < 0) recruit(0);
  defense = { h, wave: 0, health: 100, rest: 1 };
  show('');
  toast('Defend the supply crates at the teal flag');
}
function cancelDefense() {
  defense = null;
  for (let f of foes) if (f.raider && f.hp > 0) fall(f);
}
function campStep(dt) {
  if (S.ally >= 0) {
    const lead = S.hp ? S : mate() || S;
    if (!partner || dist(lead, partner) > 580)
      partner = { ...safeAt(lead.x - 58, lead.y + 15), cool: 0.55, rad: 10, step: 0 };
    let a = partner;
    a.cool -= dt;
    a.rethink = max(0, (a.rethink || 0) - dt);
    a.walk = false;
    if (dist(a, lead) > 87) navigate(a, lead, dist(a, lead) > 176 ? 312 : 218, dt);
    const near = nearestEnemy(a, 387),
      f = near?.practice ? null : near;
    const patient = squad()
      .filter((p) => p.hp && dist(a, p) < 410 && p.hp < life(p) * 0.75)
      .sort((a, b) => a.hp / life(a) - b.hp / life(b))[0];
    if (a.cool <= 0 && S.ally === 1 && patient) {
      medic(patient, 26);
      a.cool = 6.5;
      ring(patient, '#80ffb4', 69);
    } else if (f && a.cool <= 0 && f.aggro && S.ally === 0) {
      a.cool = 5.4;
      airRun(f, cos(angle(a, f)) < 0 ? -1 : 1, 'ally', 93);
    } else if (f && a.cool <= 0 && f.aggro) {
      a.cool = [1.62, 2.37, 2.45][S.ally];
      trails.push({ x: a.x, y: a.y, target: f, ally: true, t: 0.21, duration: 0.21, hue: '#76f8e5' });
      hit(f, [21, 11, 31][S.ally], angle(a, f), 8, S.ally === 2);
      if (S.ally === 2 && defense) defense.health = min(100, defense.health + 2);
    }
  }
  if (!defense) return;
  const battle = defense,
    { h } = battle;
  if (teamDistance(h) > 690 || battle.health <= 0) {
    cancelDefense();
    toast('Supply line lost. Return to the map table to retry.');
    return;
  }
  const enemies = foes.filter((f) => f.hp > 0 && f.raider);
  if (!enemies.length) {
    battle.rest -= dt;
    if (battle.rest > 0) return;
    if (battle.wave >= 3) {
      if (!S.camps.includes(h.r)) {
        S.camps.push(h.r);
        S.keys++;
        S.med += 3;
        S.coins += 45;
        S.scrap += 20;
        S.parts[h.r] += 4;
      }
      for (const p of squad())
        if (p.hp && p.kit.armor === 'armor_lastwatch') {
          p.perks.armor_lastwatch = S.seconds + 8;
          traitWard(p, 35);
        }
      cancelDefense();
      save();
      tone('heal');
      toast('Camp secured • Lumi and Cinder available', 4300);
      return;
    }
    battle.wave++;
    battle.health = min(100, battle.health + 13);
    battle.rest = 3;
    for (let i = 0; i < battle.wave + 1; i++) {
      const x = h.x + (i % 2 ? 1 : -1) * (308 + i * 27),
        y = h.y + 87 + (i - 1) * 63;
      let f = spawn(x, y, h.r, i === 2 ? 'shield' : 'knife');
      f.raider = true;
      f.aggro = true;
      f.hp = f.max = 43 + battle.wave * 9 + h.r * 2;
    }
  }
  const target = { x: h.x + 154, y: h.y + 41 };
  for (const f of enemies) {
    if (f.stun) continue;
    f.aim = angle(f, target);
    if (dist(f, target) > 75) navigate(f, target, 99, dt, 68);
    else if (!f.cool) {
      f.cool = 1.65;
      f.flash = 0.17;
      f.recovery = 0.42;
      defense.health -= 7;
      fx(target.x, target.y, '#ffb64d', 11);
      word(target, '−7', '#ff9c78');
    }
  }
}
function drawAlly(q, t) {
  if (partner && S.ally >= 0) {
    const a = partner;
    q.push({
      x: a.x,
      y: a.y,
      render: () => {
        oval(a.x, a.y * D, 23, 8, '#1b0c20a1', '#61e0c4', 1.3);
        pic('camp' + (S.ally + 3), a.x, a.y * D, 53, 59 + abs(sin(a.step)) * 4 + sin(t * 3), S.x < a.x);
      },
    });
  }
  if (defense) {
    let { h, health } = defense;
    label('◆ ' + max(0, health) + '%', h.x + 154, (h.y + 41) * D - 81, '#82ffeb', 17);
  }
}
