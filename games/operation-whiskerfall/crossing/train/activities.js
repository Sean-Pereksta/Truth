'use strict';
// Long actions live only while the field is active. The saved step is the
// retry point, never an incomplete battle full of stale actor references.
const withPartner = (op) => op.step.type === 'team';
const hiddenPath = () => operation?.step.type === 'stealth';
function activityGuide(s, token) {
  if (s.type === 'team') return guideTeam(s, token);
  return {
    escort: 'Follow the paws with ' + s.who + '. Interact at the marked stops. Your last stop is saved.',
    stealth:
      'Avoid the lamps. Interact to distract guards or check the marked stop.' +
      (s.limit ? ' You have ' + s.limit + ' seconds.' : ''),
    defend: 'Stay nearby and hold off ' + s.waves + ' patrols. Watch for red warnings.',
    general:
      'Follow the gold paws to each relay. Interact to break the circuit, then strike while the shield is down.',
  }[s.type];
}
function workingPoint(start, radius, offset = 0) {
  for (let n = 0; n < 22; n++) {
    const a = offset + n * 2.4;
    const p = { x: start.x + cos(a) * radius, y: start.y + sin(a) * radius };
    if (!obstacle(p.x, p.y, 19, false, true) && pawLine(start, p, 12) && abs(p.y - track(p.y)) > 54) return p;
  }
  return safeAt(start.x + radius * 0.7, start.y + radius * 0.4, 14, true);
}
function beginActivity(key, player) {
  const step = trackedStep(key),
    token = stamped(key),
    base = locateQuest(key);
  if (operation || chamber || defense || S.story.visit || !base || !player.hp || dist(player, base) > 112)
    return false;
  S.mark = null;
  const op = (operation = {
    key,
    step,
    token,
    base,
    time: 0,
    progress: 0,
    lead: player === S ? 0 : 1,
    target: base,
    prompt: step.text,
    name: step.who || 'Ally',
    wave: 0,
    units: [],
    cool: 1,
    phase: 0,
  });
  if (step.type === 'escort' || step.type === 'stealth') beginLeg(op);
  if (step.type === 'team') teamPositions(op);
  if (step.type === 'defend' || step.type === 'general') {
    const final = step.final || step.type === 'general';
    if (final) {
      op.people = reliefPlan();
      op.medicAt = 3;
      op.allyAt = 1.4;
      if (op.people.supply) for (const p of squad()) traitWard(p, round(17 + 5 * op.people.supply));
      if (step.type === 'general') beginFinal(op);
    }
    op.prompt = step.type === 'defend' ? 'Secure the area · prepare to defend' : 'Disable the marked relay';
  }
  // Give the patrol a chance to slip past ordinary guards. Do not let a
  // projectile from before the mission undo a handoff or trip the alarm.
  if (step.type !== 'escort') {
    bullets.length = hazards.length = 0;
    for (const f of foes)
      if (!f.sortieTag) {
        f.cast = f.rush = 0;
        f.attack = null;
      }
  }
  clearTrail();
  return true;
}
function endOperation(message) {
  const op = operation;
  if (!op) return;
  for (const f of foes) if (f.sortieTag === op.token) f.hp = 0;
  if (op.units.length) {
    for (const shot of bullets) if (shot.source?.sortieTag === op.token) shot.t = 0;
    hazards.length = bullets.length = 0;
  }
  if (op.rehearse) finishPractice(op);
  operation = null;
  clearTrail();
  if (message) toast(message, 3400);
}
const missionPlayer = (op) => (op.lead && mate()?.hp ? mate() : S.hp ? S : mate());
function activityPrompt(p) {
  const op = operation;
  if (!op) return;
  if (op.range) return { action: 'activity', title: 'Finish practice' };
  if (atStop(op, p)) return { action: 'activity', title: op.stop.action };
  if (op.waitPartner && dist(p, op.walker) < 130)
    return { action: 'activity', title: 'Call a second carrier' };
  if (op.step.type === 'stealth' && !op.divert && op.hold <= 0)
    return { action: 'activity', title: 'Distract patrol' };
  if (op.step.type === 'general' && op.relay && dist(p, op.relay) < 92)
    return { action: 'activity', title: 'Shut down relay' };
  if (withPartner(op)) return teamButton(op, p);
}
function useActivity(p) {
  const op = operation;
  if (!activityPrompt(p)) return;
  if (op.range) return endTraining();
  if (visitStop(op, p)) return;
  if (op.waitPartner) {
    op.automatic = true;
    op.lead = p === S ? 0 : 1;
    return;
  }
  if (op.step.type === 'stealth') {
    signalDiversion(op, p);
  } else if (withPartner(op)) {
    teamAction(op, p);
  } else if (op.step.type === 'general') cutRelay(op);
}
function finishTask(op) {
  if (op !== operation) return;
  const before = questSeed(op.key);
  if (stepForward(op.key, op.token)) {
    tone('heal');
    if (before === questSeed(op.key) && trackedStep(op.key)) toast(taskLine(op.key));
  }
}

function stepActivity(dt) {
  const o = operation;
  if (!o || menu || chamber) return;
  if (o.rehearse) return stepPractice(o, dt);
  const p = missionPlayer(o);
  if (
    !p ||
    !p.hp ||
    o.token !== stamped(o.key) ||
    (dist(p, o.base) > max(1100, dist(o.base, o.target) + 820) && o.step.type !== 'escort')
  ) {
    endOperation('Regroup at the mission marker to retry');
    return;
  }
  o.time += dt;
  if (o.step.type === 'team') advanceTeam(o, dt);
  if (o.step.type === 'escort') advanceEscort(o, dt);
  if (o.step.type === 'stealth') advanceInfiltration(o, dt);
  if (o.step.type === 'defend') advanceWaves(o, dt);
  if (o.step.type === 'general') advanceFinal(o, dt);
}

function reliefPlan(s = S) {
  const a = s.story.choices,
    n = s.missions.length;
  const mercy = Object.values(s.story.bosses).filter((x) => x === 0).length;
  return {
    supply: min(8, Math.floor(n / 5) + Number(benefit('bread', s)) + Number(benefit('supply', s))),
    surrenders: 1 + Number(a.fritz === 0) + Number(mercy >= 2) + Number(benefit('deserter', s)),
    medics: 1 + Number(a.evac === 0) + Number(benefit('doctor', s)) + Number(benefit('clinic', s)),
    railway: 1 + Number(a.bridge === 0) + Number(a.evidence === 0) + Number(benefit('tools', s)),
    pearl: a.pearl === 0 || benefit('photo', s) || a.confide === 0,
    rescue: (a.evac === 1 ? 2 : 1) + Number(benefit('shelter', s)),
  };
}
function missionFoe(op, place, role) {
  const f = spawn(place.x, place.y, op.step.r, role, null, -2);
  Object.assign(f, { sortieTag: op.token, aggro: true, watch: 660, firstSeen: true });
  op.units.push(f);
  return f;
}
function reliefStep(op, dt) {
  const people = op.people;
  if ((op.medicAt -= dt) <= 0) {
    op.medicAt = 12 - people.medics;
    const fallen = squad().find((p) => !p.hp);
    if (fallen && people.rescue > 0) {
      people.rescue--;
      fallen.hp = round(life(fallen) * 0.42);
      Object.assign(motionOf(fallen), { inv: 3, down: false });
      word(fallen, 'Marta · evacuation', '#fff5bb');
    }
    for (const p of squad())
      if (p.hp && p.hp < life(p)) {
        medic(p, round((12 + people.medics * 8 + companyRank(1) * 3) * commandBonus(p)));
        word(p, 'Lumi · first aid', '#9cffe7');
      }
  }
  if ((op.allyAt -= dt) > 0) return;
  op.allyAt = 3.7;
  const f = op.units.find((f) => f.hp > 0 && (!f.director || !op.relay));
  if (!f) return;
  const from = op.assist || op.base;
  trails.push({ x: from.x, y: from.y, target: f, ally: true, t: 0.27, duration: 0.27, hue: '#ffdb88' });
  if (op.time % 11 < 4) {
    hit(f, 49 + companyRank(0) * 9, angle(from, f), 11, true);
    word(f, 'Saffron · volley', '#ffda7a');
  } else {
    hit(f, 38 + (people.pearl ? 24 : 5) + companyRank(3) * 8, angle(from, f), 12, true);
    word(f, 'Pearl · flank', '#adefff');
  }
}
function advanceWaves(op, dt) {
  const active = op.units.filter((f) => f.hp > 0);
  if (teamDistance(op.base) > 606) return endOperation('Defense interrupted · return to try again');
  if (op.people) reliefStep(op, dt);
  if (active.length) {
    const near = active.sort((a, b) => teamDistance(a) - teamDistance(b))[0];
    op.target = { x: near.x, y: near.y, name: 'Patrol' };
    op.prompt = 'Patrol ' + op.wave + '/' + op.step.waves + '   ·   ' + active.length + ' left';
    for (const f of active) {
      if ((!f.walk && !f.attack && teamDistance(f) > 355) || teamDistance(f) > 560)
        f.stuck = (f.stuck || 0) + dt;
      else f.stuck = 0;
      if (f.stuck > 4.5) {
        Object.assign(f, workingPoint(missionPlayer(op), 215, f.count));
        f.stuck = 0;
      }
    }
    return;
  }
  op.target = op.base;
  if ((op.cool -= dt) > 0) return;
  if (op.wave >= op.step.waves) return finishTask(op);
  op.wave++;
  op.cool = 1.65;
  const count = 2 + min(2, op.wave - 1) + Number(!!mate()) + Number(!!op.people);
  const standDown = op.people ? min(count - 1, op.people.surrenders) : 0;
  if (standDown) toast('Fritz persuaded ' + standDown + ' guards to stand down.');
  for (let i = 0; i < count - standDown; i++) {
    const pos = workingPoint(op.base, 222 + 28 * i, (op.wave + i) * 1.58);
    const role = ['guard', 'knife', 'shield', 'frost', 'sniper', 'tracker'][(op.wave + i + op.step.r) % 6];
    const f = missionFoe(op, pos, role);
    f.cool += i * 0.46;
  }
  tone('boss');
}
function beginFinal(op) {
  const near = workingPoint(op.base, 235, -2.18);
  const boss = (op.boss = missionFoe(op, near, 'guard'));
  const hp = round(3580 * totalThreat() * (1 - 0.014 * op.people.supply));
  Object.assign(boss, { director: true, hp, max: hp, rad: 24, baseHealth: hp, stun: 0, phase: 1 });
  op.assist = workingPoint(op.base, 111, 0.6);
  op.timer = 2;
  op.rounds = 0;
  op.targets = [];
  op.relayCount = 3;
  triggerRelay(op);
  toast('Marta has the evacuation route. Follow the paw trail to the relays.', 4300);
}
function triggerRelay(op) {
  op.phase++;
  const pos = workingPoint(op.base, 175 + (op.phase % 2) * 62, -0.39 - op.phase * 1.61);
  op.relay = { ...pos, name: 'Relay ' + op.phase };
  op.target = op.relay;
  op.clock = 21 - op.people.railway * 3;
  op.boss.shield = 0;
  op.boss.phase = op.phase;
}
function cutRelay(op, otto = false) {
  if (!op.relay) return;
  fx(op.relay.x, op.relay.y, '#6effda', 34, 163);
  ring(op.relay, '#ffed99', 104);
  tone('craft');
  op.relay = null;
  op.boss.stun = 1 + companyRank(2) * 0.18;
  op.timer = max(op.timer, 2.1);
  toast(otto ? 'Otto rerouted the circuit. Strike now!' : 'Cinder cut the backup power. The shield is down.');
}
function generalGuard(f, n) {
  const op = operation;
  if (!op || !f.director || op.boss !== f) return n;
  if (op.relay) return 0;
  // A large critical hit cannot skip the next relay.
  return min(n, max(0, f.hp - Math.floor((f.max * (op.relayCount - op.phase)) / op.relayCount)));
}
function advanceFinal(op, dt) {
  const b = op.boss,
    leader = missionPlayer(op);
  if (!b.hp) {
    for (const p of squad()) {
      p.hp = life(p);
      Object.assign(motionOf(p), { down: false, inv: 3 });
    }
    return finishTask(op);
  }
  if (teamDistance(op.base) > 688) return endOperation('Regroup at headquarters to try again');
  if (
    !op.relay &&
    op.phase < op.relayCount &&
    b.hp <= floor((b.max * (op.relayCount - op.phase)) / op.relayCount)
  )
    triggerRelay(op);
  if (op.relay) {
    op.prompt = 'Relay ' + op.phase + '/3 · shut it down to break his shield';
    if ((op.clock -= dt) < 0) cutRelay(op, true);
  } else {
    op.target = { x: b.x, y: b.y, name: 'General Whiskers' };
    op.prompt = 'Strike while his shield is down · ' + ceilHealth(b) + '%';
  }
  reliefStep(op, dt);
  if (!mate()) {
    op.assist.x += clamp(leader.x - 65 - op.assist.x, -185 * dt, 185 * dt);
    op.assist.y += clamp(leader.y - 30 - op.assist.y, -165 * dt, 165 * dt);
  }
  timer(b, dt, enemyTimers);
  if (b.stun > 0) return;
  b.rethink = max(0, (b.rethink || 0) - dt);
  b.walk = false;
  op.timer -= dt;
  if (op.timer > 1) {
    b.aim = angle(b, leader);
    if (dist(leader, b) > 260 || !clearLine(b, leader)) navigate(b, leader, 127, dt, 110);
  } else if (!op.targets.length) {
    b.aim = angle(b, leader);
    const fans = op.phase + 1;
    for (let i = -fans; i <= fans; i++) op.targets.push(b.aim + i * (op.rounds % 2 === 0 ? 0.17 : PI / fans));
    tone('wind');
  }
  if (op.timer <= 0) {
    for (const a of op.targets)
      shot(b, a, 318 + op.phase * 44, 22 + op.phase * 5, 580, true, { source: b, kind: 'shot' });
    op.targets = [];
    tone('heavy');
    op.rounds++;
    op.timer = 3.2 - op.phase * 0.34;
    if (op.rounds % 3 === 1 && op.units.filter((f) => f.hp).length < 3) {
      const f = missionFoe(op, workingPoint(op.base, 169, op.rounds), op.phase > 1 ? 'coil' : 'knife');
      if (op.people.surrenders > op.phase) {
        f.hp = 0;
        word(f, 'I surrender', '#96edce');
      }
    }
  }
}
const ceilHealth = (f) => Math.ceil((f.hp / f.max) * 100);
function drawActivity(q, t) {
  const op = operation,
    g = op.target,
    kind = op.step.type;
  if (op.rehearse && !op.final) return;
  if (op.stop) paintStop(q, op, t);
  if (kind === 'team') paintTeam(q, t, op);
  if (kind === 'escort') {
    drawEscort(q, op, t);
  }
  if (kind === 'stealth') {
    drawWatch(q, op, t);
  }
  if (kind === 'general') {
    const b = op.boss;
    for (const a of op.targets)
      line(b.x, b.y * D, b.x + 555 * cos(a), (b.y + 555 * sin(a)) * D, '#ff654c9c', 4.2);
    q.push({
      x: b.x,
      y: b.y,
      render: () => {
        fieldCast('General', b.x, b.y, t, { walk: +!!b.walk, mood: 'angry', look: cos(b.aim) }, 0.48);
        const v = b.y * D - 123;
        label('General Whiskers', b.x, v - 13, '#ffde8d', 17);
        c.fillStyle = '#181629';
        c.fillRect(b.x - 76, v - 8, 152, 11);
        c.fillStyle = '#d64134';
        c.fillRect(b.x - 75, v - 7, (150 * b.hp) / b.max, 9);
        if (op.relay) oval(b.x, b.y * D - 49, 63, 81, '#63dcff32', '#98eefe', 2.5);
      },
    });
    if (op.relay) {
      const r = op.relay;
      line(r.x, r.y * D - 51, b.x, b.y * D - 74, '#b5effb86', 3);
      q.push({ x: r.x, y: r.y, render: () => stageProp('lever', r.x, r.y * D, 62) });
    }
    if (!mate())
      q.push({
        ...op.assist,
        render: () => fieldCast('Pearl', op.assist.x, op.assist.y, t, { mood: 'angry' }),
      });
  }
  if (g && kind !== 'defend' && !(kind === 'team' && op.ready && !op.locked))
    q.push({
      x: g.x,
      y: g.y + 180,
      render: () => brightPin(g.x, g.y * D - (op.boss && !op.relay ? 157 : 73), t, '!', false, 0.56),
    });
}
