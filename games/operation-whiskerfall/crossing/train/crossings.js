'use strict';
// The guide, the action prompt, and both map views share op.target. Completing
// a stop records its index, never the path, NPC animation, or searchlights.
function beginLeg(op) {
  const { token, step } = op;
  const stages = stopsFor(token);
  const stage = S.story.stops?.[token] || 0;
  if (stage !== op.stage) op.alerts = 0;
  op.stage = stage;
  op.stop = stages[op.stage];
  op.base = lastMeeting(token, step);
  op.destination = op.stop ? stepStop(step, op.stop) : storySpot(step.r, step.to);
  op.target = op.destination;
  op.progress = 0;
  op.count = stages.length ? `${op.stage + 1}/${stages.length + 1} · ` : '';
  op.prompt = op.count + (op.stop?.action || step.text);
  op.legAge = 0;
  if (step.type === 'stealth') placeWatch(op);
  if (step.type === 'escort' && !op.walker) {
    const p = missionPlayer(op);
    op.stretcher = ['c18.3', 'c27.2', 's16.3'].includes(token);
    const start =
      op.stretcher && dist(p, op.base) < 61 ? workingPoint(op.base, 71, angle(op.destination, p)) : op.base;
    op.walker = { ...start, rad: 10, step: 0 };
    op.traces = [{ x: p.x, y: p.y }];
  }
  clearTrail();
}
function atStop(op, p) {
  if (!op.stop || dist(p, op.destination) > 80) return false;
  if (op.walker) return dist(op.walker, op.destination) < 149 && !op.waitPartner;
  return op.alarm < 0.54;
}
function visitStop(op, p) {
  if (!atStop(op, p)) return false;
  const { stop, stage } = op,
    { action, line, answers, reply, pattern, correct, object } = stop;
  const who = op.walker ? op.name : p === S ? 'Nyx' : 'Pearl';
  const finish = () => {
    if (op !== operation || op.stage !== stage || stamped(op.key) !== op.token) return;
    if (!op.walker) op.lead = p === S ? 0 : 1;
    (S.story.stops ??= {})[op.token] = stage + 1;
    ring(op.destination, '#ffdf87', 61);
    beginLeg(op);
    save();
    toast('Checkpoint · ' + op.base.name + '   ✓', 1700);
  };
  if (pattern) callSignal(who, action, line, pattern, finish);
  else speak(who, action, line, answers || [reply], finish, { object, correct });
  return true;
}
// Interpolate along the actual walk, including the common case of a direct
// two-point path. No cluster of guards at the destination for a short walk.
function legPoint(path, fraction) {
  const left = path[0].left * (1 - fraction);
  const k = path.findIndex((p) => p.left <= left);
  if (k <= 0) return path[0];
  const a = path[k - 1],
    b = path[k],
    u = (a.left - left) / max(1, a.left - b.left);
  return { x: dissolve(a.x, b.x, u), y: dissolve(a.y, b.y, u) };
}
function placeWatch(op) {
  const { base, destination } = op,
    route = new PawRoute(base, destination);
  route.advance(8501);
  const path =
    route.path.length > 1
      ? route.path
      : [
          { ...base, left: dist(base, destination) },
          { ...destination, left: 0 },
        ];
  const length = path[0].left,
    count = clamp(round(length / 225), 1, 8);
  op.alarm = op.hold = op.divert = 0;
  op.lamps = [];
  for (let i = 0; i < count; i++) {
    const f = (i + 1) / (count + 1),
      p = legPoint(path, f);
    const a = angle(legPoint(path, f - 0.04), legPoint(path, f + 0.04));
    const l = {
      ox: p.x,
      oy: p.y,
      x: p.x,
      y: p.y,
      r: min(74 + 6 * (i % 3), max(47, length * 0.3)),
      phase: i * 1.79 + op.stage * 1.2 + op.alerts * 1.61,
      a,
      rate: 1.09 + (i % 3) * 0.29,
    };
    op.lamps.push(l);
  }
}
function signalDiversion(op, p) {
  const extra = availableFriend(4) ? 0.62 + companyRank(4) * 0.25 : 0;
  op.divert = 2.15 + extra + min(4, op.alerts) * 0.68;
  op.hold = 7;
  op.alarm = 0;
  op.lure = {
    x: p.x,
    y: p.y,
    who: companionOf(p)?.hp ? '' : availableFriend(4) ? 'Fritz' : availableFriend(3) ? 'Pearl' : 'Saffron',
  };
  tone('bugle');
  word(p, 'This way!', '#9cffe2');
}
function advanceInfiltration(op, dt) {
  const { step, base, destination } = op;
  op.legAge += dt;
  op.divert = max(0, op.divert - dt);
  op.hold = max(0, op.hold - dt);
  const scouts = squad().filter((p) => p.hp);
  let seen = false;
  for (const l of op.lamps) {
    const a = op.legAge * l.rate + l.phase;
    // Sweep across the path, with a slight motion up/down the street.
    const side = sin(a) * 119,
      dx = cos(l.a),
      dy = sin(l.a);
    l.x = l.ox - dy * side + dx * 28 * cos(a);
    l.y = l.oy + dx * side + dy * 28 * cos(a);
    l.sees =
      !op.divert &&
      scouts.some(
        (p) => dist(l, p) < l.r && dist(p, base) > 68 && dist(p, destination) > 65 && !motionOf(p).hide,
      );
    if (l.sees) seen = true;
  }
  op.alarm = clamp(op.alarm + dt * (seen ? (S.ally === 4 ? 0.9 : 1.25) : -0.87), 0, 1);
  const time = step.limit ? ' · ' + Math.ceil(max(0, step.limit - op.time)) + 's' : '';
  const there = scouts.some((p) => dist(p, destination) < 78);
  const action = op.stop?.action || 'Reach ' + destination.name;
  op.prompt =
    op.count +
    (seen
      ? 'Spotted · ' + round(op.alarm * 100) + '%'
      : !there && op.divert
        ? 'Diversion · ' + Math.ceil(op.divert) + 's'
        : action) +
    time;
  if (op.alarm >= 1 || (step.limit && op.time >= step.limit)) {
    tone('bugle');
    for (const [i, scout] of scouts.entries()) {
      Object.assign(scout, safeAt(base.x + i * 31, base.y));
      motionOf(scout).inv = 1.5;
    }
    if (step.limit && op.time >= step.limit)
      return endOperation('Time ran out · speak to the lookout to retry');
    op.alerts++;
    beginLeg(op);
    toast('Back in cover · your next diversion lasts longer', 2850);
    return;
  }
  if (!op.stop && there && op.alarm < 0.54) finishTask(op);
}
function stretcherSpeed(p) {
  const op = operation;
  if (!op?.stretcher) return 1;
  return op.waitPartner && missionPlayer(op) === p ? 0.36 : 0.72;
}
function advanceEscort(op, dt) {
  const p = missionPlayer(op),
    a = op.walker,
    other = companionOf(p);
  op.legAge += dt;
  const end = op.destination;
  op.waitPartner = !!(op.stretcher && other?.hp && !op.automatic && dist(other, a) > 191);
  const marks = op.traces,
    last = marks.at(-1);
  if (!last || dist(last, p) > 19) marks.push({ x: p.x, y: p.y });
  if (marks.length > 150) marks.shift();
  while (marks.length > 1 && (dist(a, marks[0]) < 16 || pawLine(a, marks[1], 10))) marks.shift();
  const d = dist(a, p),
    away = d > 217;
  op.target = away || op.waitPartner ? { x: a.x, y: a.y, name: op.name } : end;
  a.walk = false;
  a.rethink = max(0, (a.rethink || 0) - dt);
  if (!op.waitPartner && d > (op.stretcher ? 39 : 51)) {
    const pos = marks[0] || p;
    navigate(a, pos, (op.stretcher ? 150 : 170) + min(135, d * 0.54), dt);
    op.still = a.walk ? 0 : (op.still || 0) + dt;
    if (op.still > 1.35) {
      marks.length = 0;
      op.still = 0;
    }
  }
  const waiting = dist(p, end) < 80,
    together = dist(a, end) < 149 && !op.waitPartner;
  const destination = op.stop?.action || (op.stretcher ? 'Carry to ' : 'Reach ') + end.name;
  op.prompt = op.waitPartner
    ? 'Both scouts · return to the stretcher'
    : away || (waiting && !together)
      ? 'Wait for ' + op.name
      : op.count + (waiting && !op.stop ? 'Stay with ' + op.name : destination);
  if (op.stop) return;
  op.progress = waiting && together ? op.progress + dt : 0;
  if (op.progress > 0.64) finishTask(op);
}

function paintStop(q, op, t) {
  const { x, y } = op.destination;
  const active = squad().some((p) => p.hp && atStop(op, p));
  oval(x, y * D, 51, 29, active ? '#5cf9b343' : '#f8c75138', active ? '#96ffcd' : '#ffce64', 2);
  q.push({ x, y, render: () => evidenceProp(op.stop.object, x, y * D - 3 + sin(t * 2.4) * 2, 45) });
}
function drawEscort(q, op, t) {
  const a = op.walker,
    p = missionPlayer(op),
    look = p.x >= a.x ? 0.66 : -0.66;
  const child = op.name === 'Kurt' || op.name === 'Nele';
  if (!op.stretcher) {
    q.push({
      x: a.x,
      y: a.y,
      render: () => {
        fieldCast(
          op.name,
          a.x,
          a.y,
          t,
          { walk: +!!a.walk, look, child, mood: op.stop ? 'worried' : 'joy' },
          child ? 0.21 : 0.255,
        );
        label(op.name, a.x, a.y * D - (child ? 59 : 68), '#cbffe1');
      },
    });
    return;
  }
  const auto = !companionOf(p)?.hp || op.automatic;
  const face = op.name === 'Ruth' ? 'Marta' : 'Fritz';
  q.push({
    x: a.x,
    y: a.y,
    render: () => {
      const sign = look > 0 ? 1 : -1;
      c.save();
      c.translate(a.x, a.y * D);
      c.scale(sign, 1);
      if (auto)
        fieldCast(
          op.name === 'Lumi' ? 'Lumi' : 'Saffron',
          -46,
          0,
          t,
          { walk: +!!a.walk, look: 0.76, stretch: 0.5, reach: 0.63 },
          0.24,
        );
      oval(0, 1, 51, 8, '#251c314d');
      c.translate(0, -12 + (a.walk ? sin(t * 14) : 0));
      c.lineCap = 'round';
      line(-51, -11, 50, -11, '#3d1926', 5);
      line(-51, -11, 50, -11, '#c58b51', 3);
      pen('M-36 -9 L-25 -19 L36 -17 L42 0 L-38 0Z', '#fae3bb', '#563333', 1.8);
      c.save();
      c.translate(-23, -13);
      c.scale(0.145, 0.145);
      c.rotate(-0.98);
      actorFace(face, actorColors[face], 0.4, 'tired', t, false, 0, true);
      c.restore();
      pen('M-19 -14 Q-5 -22 14 -19 L35 -15L39 2L-12 4Z', '#6da5a4', '#46333c', 1.8);
      for (let i = -9; i <= 28; i += 12) line(i, -16, i + 3, 0, '#dbc692', 2);
      line(-13, -10, 33, -12, '#e6bc7c', 1.5);
      line(-54, 0, 54, 0, '#3d1926', 5);
      line(-54, 0, 54, 0, '#ca9558', 3);
      c.restore();
      label(op.name, a.x, a.y * D - 68, '#cdfde0');
    },
  });
}
function drawWatch(q, op, t) {
  if (op.divert && op.lure?.who) {
    const { x, y, who } = op.lure;
    q.push({
      x,
      y,
      render: () =>
        fieldCast(who, x - 33, y, t, { look: 0.56, reach: 0.85, stretch: 1.08, hop: -5 * abs(sin(t * 6)) }),
    });
  }
  for (const l of op.lamps) {
    if (abs(l.ox - cam.x) > (W * 0.5) / cam.z + 280 || abs(l.oy - cam.y) > (H * 0.5) / (cam.z * D) + 350)
      continue;
    const x = l.x,
      y = l.y * D,
      r = l.r,
      px = l.ox + (x < l.ox ? -10 : 10),
      py = l.oy * D - 66;
    const rgb = op.divert ? '101,239,209' : l.sees ? '255,82,47' : '255,223,126';
    if (S.ally === 0 || companyRank(0) > 0) {
      const dx = sin(l.a) * 119,
        dy = cos(l.a) * D * 119;
      c.save();
      c.setLineDash([6, 6]);
      line(px - dx, l.oy * D + dy, px + dx, l.oy * D - dy, '#b7fff7ab', 2);
      c.restore();
    }
    const beam = c.createLinearGradient(px, py, x, y);
    beam.addColorStop(0, `rgba(${rgb},.64)`);
    beam.addColorStop(1, `rgba(${rgb},.12)`);
    const a = atan2(y - py, x - px),
      dx = sin(a) * r,
      dy = cos(a) * r * D;
    c.beginPath();
    c.moveTo(px, py);
    c.lineTo(x + dx, y - dy);
    c.lineTo(x - dx, y + dy);
    c.closePath();
    c.fillStyle = beam;
    c.fill();
    oval(x, y, r, r * D, `rgba(${rgb},.24)`, `rgb(${rgb})`, 2.1);
    glow(x, y, r, rgb, op.divert ? 0.11 : 0.5, D);
    q.push({
      x: l.ox,
      y: l.oy,
      render: () => {
        railwayProp(8, l.ox, l.oy * D, 81, x >= l.ox);
        glow(px + 8 * cos(a), py + 8 * sin(a), 27, rgb, 0.78, 1);
      },
    });
  }
  if (op.alarm > 0.04 || op.divert) {
    const p = missionPlayer(op),
      y = p.y * D - 91;
    q.push({
      x: p.x,
      y: p.y + 220,
      render: () => {
        const warn = !op.divert;
        label(
          warn ? '!  ' + round(op.alarm * 100) + '%' : 'Clear · ' + Math.ceil(op.divert) + 's',
          p.x,
          y,
          warn ? '#ffab80' : '#95ffe0',
          15,
        );
      },
    });
  }
}
