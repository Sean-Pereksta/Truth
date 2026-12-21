'use strict';
// The liberation campaign and the family story can be played in either
// order. Winning in the square keeps every unfinished chapter and side job.
const generalName = 'General Adolph Whiskers';
const berlinChallenge = {
  title: generalName,
  steps: [campaign[29].steps.find((step) => step.type === 'general')],
};
const atFinalGate = (s = S) => s.story.chapter === 29 && [3, 4].includes(s.story.step);
// Old patrols that already cleared the original finale keep their victory.
const gameWon = (s = S) =>
  s.story.films.includes('reunion') || mainFinished(29, s) || (s.story.chapter === 29 && s.story.step >= 5);
const remainingRegions = (s = S) => zones.filter((z) => !s.dead.includes(z.r));
const generalReady = (s = S) => !gameWon(s) && !remainingRegions(s).length;
const squarePoint = () => storySpot(4, 'square');
function liberationTask(s = S) {
  const waiting = remainingRegions(s);
  if (!waiting.length || gameWon(s)) return;
  const { r } = waiting[0];
  return confront(
    r,
    'Liberate ' + regionNames[r] + '  ·  ' + (9 - waiting.length) + '/9 free',
    'Defeat ' + bosses[r].name + ' to bring down the regional command post.',
  );
}
function offerFinale(player) {
  if (!generalReady() || operation || !player?.hp || dist(player, squarePoint()) > 104) return;
  speak(
    'Pearl',
    generalName,
    'All nine regions are free. He’s got one last transmitter. Three relays feed his shield. You take the first one, I’ll cover you.',
    ['Fight the General', 'Prepare first'],
    (index) => {
      if (index !== 0 || !generalReady()) return;
      const lead = Number(player !== S);
      if (S.story.films.includes('general')) return enterSquare(lead);
      if (launchFilm('general', 'duel')) filmRun.lead = lead;
    },
    { aside: 'Final battle  ·  Central Berlin  ·  ' + (mate() ? 'Two scouts' : 'Solo') + '  ·  4,900 XP' },
  );
}
function enterSquare(lead) {
  if (!generalReady()) return;
  if (atFinalGate() && trackedStep('main').scene === 'general') stepForward('main', stamped('main'));
  if (!S.story.films.includes('general')) S.story.films.push('general');
  save();
  beginActivity(atFinalGate() ? 'main' : 'showdown', lead && mate()?.hp ? mate() : S);
}
function winGeneral(op) {
  if (op !== operation || op.rehearse || op.boss.hp > 0 || op.relay || op.phase !== 3 || !generalReady())
    return;
  const t = S.story;
  // The reunion in the album is the one-time receipt. Save before playing
  // it, so closing the game during the scene cannot lose or duplicate XP.
  if (!t.films.includes('general')) t.films.push('general');
  t.films.push('reunion');
  partyXP(4900);
  for (const p of squad()) {
    p.hp = life(p);
    p.stamina = maxStamina(p);
    Object.assign(motionOf(p), { down: false, inv: 4 });
  }
  S.mark = null;
  if (op.key === 'main') stepForward(op.key, op.token);
  else endOperation();
  clearSpecials();
  save();
  tone('heal');
  launchFilm('reunion', 'victory');
}

const commandPhases = ['', 'Crossfire', 'Bombardment', 'Last order'];
const barrageRange = 714;
const barrageWind = (phase) => 1.06 - phase * 0.13;
const generalDamage = (phase) => 104 + phase * 22;
function beginFinal(op) {
  // The square is evacuated. Keep nearby patrols out of collisions and
  // auto-aim, then restore the same actors (including damage) on exit.
  if (!op.rehearse) {
    op.outside = foes.splice(0);
    clearSpecials();
  }
  // Even with all eight supply discounts he outlasts the strongest keeper
  // (29,200 solo / 53,728 paired). A second cat increases health, not damage.
  const boss = (op.boss = missionFoe(op, op.base, 'guard'));
  const solo = round(36200 * (1 - 0.014 * op.people.supply));
  const hp = round(solo * (mate() ? 1.86 : 1));
  Object.assign(boss, {
    director: true,
    hp,
    max: hp,
    baseHealth: solo,
    rad: 29,
    stun: 0,
    aim: PI / 2,
    phase: 1,
    facing: -1,
  });
  for (const [index, p] of squad().entries()) {
    const spot = workingPoint(op.base, 163, PI / 2 + (index ? -0.32 : 0.32));
    Object.assign(p, spot);
    Object.assign(motionOf(p), { inv: 1.65, aim: angle(p, boss), roof: 0, dash: 0 });
  }
  op.assist = workingPoint(op.base, 153, 0.86);
  op.rounds = 0;
  op.relayCount = 3;
  triggerRelay(op);
  tone('boss');
  toast('Break the three relays. Dodge the red firing lanes.', 3800);
}
function triggerRelay(op) {
  op.phase++;
  op.timer = 2.5;
  op.targets = [];
  op.fireTime = null;
  op.raised = op.time;
  const pos = workingPoint(op.base, op.phase === 2 ? 276 : 235, [0, 0.28, -2.89, 1.63][op.phase]);
  op.relay = { ...pos, name: 'Relay ' + op.phase };
  op.discharge = null;
  op.blocked = null;
  op.target = op.relay;
  op.clock = 23 - op.people.railway * 3;
  op.boss.phase = op.phase;
  op.boss.stun = 0;
  op.boss.shield = 0;
  if (op.phase > 1) {
    tone('boss');
    ring(op.boss, '#ffbe6a', 174);
    toast(
      op.phase === 2
        ? 'Relay 2 active. Move outside the bomb rings.'
        : 'Last relay. Watch for a second strike at the bolts.',
      2550,
    );
  }
  clearTrail();
}
function cutRelay(op, otto = false) {
  if (op !== operation || !op.relay) return;
  op.discharge = { ...op.relay, at: op.time };
  op.fireTime = null;
  fx(op.relay.x, op.relay.y, '#6effda', 14, 102);
  tone('craft');
  op.relay = null;
  op.targets = [];
  op.target = op.boss;
  op.boss.stun = 0.8 + companyRank(2) * 0.18;
  op.stagger = op.boss.stun;
  op.timer = 2.15;
  toast(otto ? 'Otto rerouted the circuit. Strike now!' : 'Relay disabled. His shield is down.');
}
function generalGuard(f, n) {
  const op = operation;
  if (op?.boss === f && op.relay) op.blocked = op.time;
  if (op?.boss !== f || op.relay || (!op.rehearse && !generalReady())) return 0;
  const stop = floor((f.max * (op.relayCount - op.phase)) / op.relayCount);
  return min(n, max(0, f.hp - stop));
}
function signalBarrage(op, leader) {
  const b = op.boss,
    phase = op.phase;
  b.aim = angle(b, leader);
  if (op.rounds % 2 === 0) {
    const fan = phase + 1;
    for (let i = -fan; i <= fan; i++) op.targets.push(b.aim + i * 0.172);
  } else {
    const count = 6 + phase * 3;
    for (let i = 0; i < count; i++) op.targets.push(b.aim + (i * TAU) / count);
  }
  // Snapshot the same cover that stops the bullets, once per windup.
  op.reach = op.targets.map((a) => {
    const dx = cos(a),
      dy = sin(a);
    for (let d = 6; d < barrageRange; d += 6) if (obstacle(b.x + d * dx, b.y + d * dy, 2, true)) return d;
    return barrageRange;
  });
  if (phase >= 2) {
    for (const cat of squad())
      if (cat.hp) {
        hazard(cat.x, cat.y, 75, 105 + phase * 24, 1.42, 'bomb', b);
        if (phase === 3) {
          // Leave a gap between the two strikes for a well-timed dodge.
          const edge = atPoint(cat, 192, angle(b, cat) + 0.28);
          hazard(edge.x, edge.y, 78, 181, 1.68, 'spark', b);
        }
      }
  }
  tone('wind');
}
function fireBarrage(op) {
  const b = op.boss;
  for (const a of op.targets)
    shot(b, a, 472 + op.phase * 98, generalDamage(op.phase), barrageRange, true, {
      source: b,
      kind: 'shot',
      color: '#ff704b',
    });
  op.fireTime = op.time;
  op.targets = [];
  tone('heavy');
  op.rounds++;
  op.timer = 3.04 - 0.42 * op.phase;
  if (op.rounds % 3 === 1 && op.units.filter((f) => f.hp).length < 3) {
    const f = missionFoe(
      op,
      workingPoint(op.base, 233, op.rounds),
      ['', 'knife', 'coil', 'sniper'][op.phase],
    );
    if (op.people.surrenders > op.phase) {
      f.hp = 0;
      word(f, 'I surrender', '#96edce');
    }
  }
}
function advanceFinal(op, dt) {
  const b = op.boss,
    leader = missionPlayer(op);
  if (!b.hp) return winGeneral(op);
  if (!b.returning && escapedBoss(b, op.base, dt)) {
    withdrawBoss(b);
    op.targets = [];
    op.fireTime = null;
    op.timer = 2.15;
  }
  if (b.returning) {
    b.walk = false;
    timer(b, dt, enemyTimers);
    returnBoss(b, op.base, dt);
    if (!b.returning && !b.aggro) return endOperation('Regroup in central Berlin to try again');
    if (b.walk && abs(cos(angle(b, op.base))) > 0.16) b.facing = Math.sign(op.base.x - b.x);
    return;
  }
  if (
    !op.relay &&
    op.phase < op.relayCount &&
    b.hp <= floor((b.max * (op.relayCount - op.phase)) / op.relayCount)
  )
    triggerRelay(op);
  if (op.relay && (op.clock -= dt) <= 0) cutRelay(op, true);
  if (op.relay) op.prompt = 'Relay ' + op.phase + '/3 · Disable his shield';
  else {
    op.target = { x: b.x, y: b.y, name: generalName };
    op.prompt = 'Shield down · ' + Math.ceil((100 * b.hp) / b.max) + '%';
  }
  reliefStep(op, dt);
  if (!b.hp) return winGeneral(op);
  if (!mate()) {
    op.assist.x += clamp(leader.x - 65 - op.assist.x, -185 * dt, 185 * dt);
    op.assist.y += clamp(leader.y - 30 - op.assist.y, -165 * dt, 165 * dt);
  }
  timer(b, dt, enemyTimers);
  b.walk = false;
  if (b.stun > 0) return;
  op.timer -= dt;
  const target = guardTarget(b);
  if (!op.targets.length && (dist(target, b) > 525 || !clearLine(b, target)))
    op.timer = max(op.timer, barrageWind(op.phase) + 0.1);
  if (op.timer > barrageWind(op.phase)) {
    b.aim = angle(b, target);
    // The officer plants his feet until the follow-through is finished.
    if (op.fireTime != null && op.time - op.fireTime < 0.38) return;
    if (abs(cos(b.aim)) > 0.16) b.facing = Math.sign(cos(b.aim));
    if (dist(target, b) > 222 || !clearLine(b, target))
      navigate(b, target, dist(target, b) > 560 ? 284 : 147 + op.phase * 22, dt, 92);
  } else if (!op.targets.length) signalBarrage(op, target);
  if (op.timer <= 0) fireBarrage(op);
}

function waitingGeneral(q, t, p) {
  const x = p.x,
    y = p.y * D;
  glow(x, y, 112, '255,130,31', 0.48, 0.47);
  oval(x, y, 66, 25, '#4c152588', '#ffcb61', 2);
  oval(x, y, 60, 21, null, '#e58545', 1.4);
  q.push({
    x,
    y: p.y,
    render: () => {
      whiskersSprite('watch', watchFrame(t), x, y, 150, S.x < x ? -1 : 1);
    },
  });
  q.push({
    x,
    y: p.y + 444,
    render: () => {
      const screenX = W * 0.5 + (x - cam.x) * cam.z;
      if (screenX < 16 || screenX > W - 16) return;
      c.save();
      const top = H * 0.5 + (y - 216 - cam.y * D) * cam.z;
      const lower =
        top < (W < 650 ? 192 : W < 950 ? 101 : 119) ||
        (mate() && W >= 650 && top < 180 && screenX + 140 * cam.z > W - 365);
      const size = min(1, W / (324 * cam.z));
      const dx = (clamp(screenX, 141 * cam.z * size, W - 141 * cam.z * size) - screenX) / cam.z;
      c.translate(x + dx, y + (lower ? 81 : -175));
      c.scale(size, size);
      c.fillStyle = '#251926';
      c.strokeStyle = '#f8c86e';
      c.lineWidth = 1.9;
      c.beginPath();
      c.roundRect(-131, -18, 262, 33, 13);
      c.fill();
      c.stroke();
      label(generalName, 0, 5, '#fff2c2', 18);
      c.fillStyle = '#932f38';
      c.beginPath();
      c.roundRect(-78, -41, 156, 25, 10);
      c.fill();
      c.stroke();
      label('♛   FINAL BATTLE', 0, -24, '#ffe6a0', 14);
      c.restore();
    },
  });
}
function drawFinale(q, op, t) {
  const b = op.boss,
    relay = op.relay;
  if (relay) q.push({ x: relay.x, y: min(relay.y, b.y) - 1, render: () => relayFeed(op, t) });
  barrageLanes(op);
  q.push({ x: b.x, y: b.y, render: () => officerArt(op, t) });
  if (relay) {
    q.push({ x: relay.x, y: relay.y, render: () => relayStation(op, t) });
    q.push({ x: relay.x, y: relay.y + 240, render: () => relayTag(op) });
  }
  if (!mate())
    q.push({
      ...op.assist,
      render: () =>
        fieldCast(
          'Pearl',
          op.assist.x,
          op.assist.y,
          t,
          { mood: 'angry', look: cos(angle(op.assist, b)) },
          0.29,
        ),
    });
}
function generalStatus(op) {
  const b = op.boss;
  if (b.returning) return 'WITHDRAWING  ·  CLOSE THE DISTANCE';
  const order = op.relay
    ? 'RELAY ' + op.phase + '/3  ·  SHIELDED'
    : Math.ceil((100 * b.hp) / b.max) + '%  ·  EXPOSED';
  return (
    ['', 'I', 'II', 'III'][op.phase] + '  ·  ' + commandPhases[op.phase].toUpperCase() + '   /   ' + order
  );
}

function liberationCard() {
  const waiting = remainingRegions();
  const won = gameWon(),
    ready = !waiting.length;
  const disabled = !!(operation || chamber || defense || S.story.visit || lesson() || victory);
  const status = won
    ? 'Victory  ·  Family reunited'
    : ready
      ? 'Final battle  ·  Central Berlin'
      : zones.length - waiting.length + ' / 9  ·  Regions liberated';
  const action = won
    ? btn('rematch:-2', 'Replay battle', '', !rehearsalReady())
    : ready
      ? btn('trackGeneral', 'Track final battle', 'primary', disabled)
      : btn('boss:' + waiting[0].r, 'Track ' + bosses[waiting[0].r].name, '', disabled);
  return `<section class="liberation ${won ? 'cleared' : ready ? 'ready' : ''}">
    ${portrait(won ? 'Nyx' : 'General')}<div><small>${status}</small><strong>${won ? 'Berlin is free' : generalName}</strong></div>
    ${won || ready ? '' : `<p>Free ${waiting.map((z) => z.name).join(', ')} to draw him into the square.</p>`}
    ${action}
  </section>`;
}
