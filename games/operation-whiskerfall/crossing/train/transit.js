'use strict';
// The train owns the party's indoor coordinates through the junction. The
// passenger, cargo and engine tasks are individual checkpoints of boarding.
const carriageJobs = [
  [472, 'Find the first passenger', 'Speak to Ilse'],
  [852, 'Release the carriage locks', 'Turn the key'],
  [1445, 'Take the door to the cargo car', 'Next car'],
  [432, 'Fasten the medicine crates', 'Take the rope'],
  [1207, 'Tie the other end to the rail', 'Tie off'],
  [1456, 'Cross into engineering', 'Next car'],
  [422, 'Close the steam valve in the green band', 'Close valve'],
  [1046, 'Reconnect the engine feed', 'Repair feed'],
  [1441, 'Reach the locomotive', 'Next car'],
  [407, 'Contact Cinder on the carriage phone', 'Use phone'],
  [542, 'Steady the regulator for Otto', 'Hold pressure'],
  [1160, 'Choose the branch line', 'Read the points'],
  [940, 'Decide what to tell Dad', 'Talk to Otto'],
  [785, 'Give Otto the pocket watch', 'Show watch'],
];
const aboardTrain = (s = S) =>
  (s.story.chapter === 24 && s.story.step >= 3) || (s.story.chapter === 25 && s.story.step < 4);
const cabinBounds = () => [100, 1500, 681, 844];
function validCarriage(v, step) {
  return integerWithin(v.phase, 0, 13) && (step.type === 'train' ? v.phase < 9 : v.phase >= 9);
}
function initTransit(v) {
  if (v.kind === 'boat') {
    v.players[0].x = 314;
    v.players[0].y = 518;
    v.players[1].x = 310;
    v.players[1].y = 530;
    return;
  }
  if (S.story.chapter === 25) v.phase = 10 + S.story.step;
  else if (S.story.step === 4) v.phase = 9;
  Object.assign(v.players[0], { x: 149, y: 716, look: 0.66 });
  Object.assign(v.players[1], { x: 237, y: 765, look: 0.74 });
}
const carNumber = (v) => (v.phase < 3 ? 0 : v.phase < 6 ? 1 : v.phase < 9 ? 2 : 3);
function transitGoal(v, i) {
  if (v.kind === 'boat')
    return {
      x: 1131,
      y: 540,
      text:
        (visitFX.cover > 0
          ? 'Concealed'
          : visitFX.reload > 0
            ? 'Mist in ' + Math.ceil(visitFX.reload) + 's'
            : 'Mist · ' + hint(i, 'dash', 'Space')) +
        '  ·  ' +
        floor((v.meter / crossingLength) * 100) +
        '%',
    };
  if (v.phase === 0 && v.grabs.length) {
    return v.grabs.length === 1
      ? { x: 1176, y: 739, text: 'Find Kurt in seat twelve', verb: 'Talk to Kurt', radius: 124 }
      : { x: 214, y: 739, text: 'Ask Greta about the lock', verb: 'Talk to Greta', radius: 124 };
  }
  const [x, text, verb] = carriageJobs[v.phase];
  return { x, y: 739, text, verb, radius: 124 };
}
const valvePressure = (v) => 0.5 + 0.45 * sin(2.29 * v.age);
const valveRange = (v) => min(0.4, 0.166 + v.meter * 0.037 + Number(benefit('tools')) * 0.048);
const readyPressure = (v) => abs(valvePressure(v) - 0.5) < valveRange(v);
// The people Nyx rescued know parts of the combination. Record each story
// with the same visit receipt used for the apples in the orchard.
function passengerClue(v, next) {
  const n = v.grabs.length;
  const remember = () => {
    v.grabs.push(n);
    for (const m of visitFX.motion) m.goal = null;
    tone('click');
    save();
  };
  if (!n) {
    const recall = benefit('bread')
      ? 'Alois sent the end of the loaf. My brother and I tore it in half for luck.'
      : 'I still wear the bandage Lumi gave me. Look. I stitched a little lamp on it for you.';
    speak(
      'Ilse',
      'The carriage lock',
      recall +
        ' They took the key. Kurt saw them turn the three little pictures on the lock. He’s over by the door.',
      ['Find Kurt'],
      remember,
    );
  } else if (n === 1) {
    speak(
      'Kurt',
      'Seat twelve',
      'You remembered me! I counted the stops this time. They turned the pictures in the order we passed them. The school was last. I heard the bell.',
      ['Ask Greta about the other stops'],
      remember,
    );
  } else {
    speak(
      'Greta',
      'The carriage lock',
      'I had flour on my sleeve by the time we crossed the bridge. I remember because I brushed it into the river. What order shall we try?',
      ['Bridge · Mill · School', 'Mill · Bridge · School', 'Mill · School · Bridge'],
      next,
      {
        correct: 1,
        aside: 'Kurt heard the school bell at the last stop. The flour came from the mill.',
        again: 'The mill came before the bridge. Kurt saw the school last.',
      },
    );
  }
}
function transitAction(v, i, a) {
  if (v.kind === 'boat') {
    if (['dash', 'use', 'attack', 'skill'].includes(a) && !(visitFX.reload > 0)) {
      visitFX.cover = 3;
      visitFX.reload = 9;
      tone('wind');
    }
    return true;
  }
  if (!['attack', 'use'].includes(a)) return false;
  if (!atGoal(v, i)) {
    visitFX.motion[i].goal = { ...transitGoal(v, i), act: true };
    return true;
  }
  const phase = v.phase;
  const next = () => setVisitPhase(v, phase + 1, [2, 5, 8].includes(phase) ? [165, 725] : null);
  if (phase === 0) passengerClue(v, next);
  else if (phase === 1) fixMachine('Pearl', 'Passenger car', 'door', 'carriage', next);
  else if (phase === 3)
    speak(
      'Pearl',
      'Cargo car',
      'I’ll hold the medicine. Take the end of this rope to the other side, before the next bend.',
      ['Take rope'],
      next,
    );
  else if (phase === 4) {
    if (mate() && abs(v.players[1 - i].x - 432) > 158 && v.age < 13) {
      toast(scoutNames[1 - i] + ' can hold the crate. Ilse is coming to help.');
      return true;
    }
    if (v.age < 18) next();
    else setVisitPhase(v, 3);
  } else if (phase === 6 || phase === 10) {
    if (readyPressure(v)) {
      if (phase === 6) next();
      else advanceCab(v);
    } else {
      v.meter++;
      tone('wind');
      toast('Wait for the needle to reach green.');
    }
  } else if (phase === 7) fixMachine('Cinder', 'Engineering', 'motor', 'express', next);
  else if (phase === 8) {
    // Atomically switch the quest and car before the save at stepForward.
    v.phase = 9;
    v.age = 0;
    initTransit(v);
    stepForward('main', stamped('main'));
    resetVisit();
  } else if (phase >= 9) {
    const step = trackedStep('main');
    if (step.scene) launchFilm(step.scene);
    else if (fieldDesks[stamped('main')])
      layOutDesk(
        fieldDesks[stamped('main')],
        campaign[S.story.chapter].title,
        step,
        (option) => advanceCab(v, option),
        scoutNames[i],
      );
    else
      speak(
        step.who || 'Nyx',
        campaign[S.story.chapter].title,
        step.detail,
        step.answers,
        (option) => advanceCab(v, option),
        { correct: step.answer },
      );
  } else next();
  return true;
}
function advanceCab(v, answer) {
  const before = v.phase;
  v.phase++;
  v.age = 0;
  v.meter = 0;
  if (!stepForward('main', stamped('main'), answer)) v.phase = before;
  for (const m of visitFX.motion) m.goal = null;
}
function stepCarriage(v, dt) {
  if (v.phase === 4 && v.age > 18) {
    setVisitPhase(v, 3);
    toast('The cord slipped. Pick it up by the crate.');
  }
}
function expressWalls(n, t) {
  const bg = art.express,
    w = floor(bg.width / 2),
    h = floor(bg.height / 2);
  c.drawImage(bg, (n % 2) * w + 3, floor(n / 2) * h + 3, w - 6, h - 6, 0, 0, 1600, 900);
  if (n === 0 || n === 3) {
    c.save();
    c.beginPath();
    const win =
      n === 0
        ? [
            [195, 213, 282, 236],
            [596, 209, 279, 240],
            [983, 206, 257, 236],
          ]
        : [
            [112, 184, 301, 173],
            [500, 146, 565, 203],
            [1144, 184, 253, 163],
          ];
    for (const r of win) c.rect(...r);
    c.clip();
    for (let j = 0; j < 11; j++) {
      const x = mod(830 * j + 550 * t, 2120) - 110;
      line(x, 100, x, 469, '#0a1b306e', 6);
      line(x, 136, x + 72, 164, '#121a2f69', 5);
    }
    for (let j = 0; j < 84; j++) {
      const x = mod(97 * j + t * 264, 1610),
        y = mod(j * j + t * 74, 373) + 139;
      line(x, y, x + 12, y + 3, '#ccd8eea0', 2);
    }
    c.restore();
  }
  if (n === 2 || n === 3)
    glow(n === 2 ? 426 : 804, n === 2 ? 500 : 543, 226, '255,121,35', 0.21 + sin(t * 13) * 0.081);
  glow(
    n === 0 ? 554 : n === 1 ? 813 : n === 2 ? 929 : 784,
    n === 0 ? 277 : 123,
    227,
    '255,186,41',
    0.22 + sin(5 * t) * 0.03,
  );
}
function drawCarriage(v, t) {
  const n = carNumber(v),
    p = v.phase,
    g = visitGoal(v, 0);
  let action;
  c.save();
  c.translate(0, sin(t * 11) * 2.4);
  expressWalls(n, t);
  if (n === 0) {
    for (const [who, x] of [
      ['Greta', 214],
      ['Ilse', 472],
      ['Lisel', 942],
      ['Kurt', 1176],
    ]) {
      const listening = p === 0 && g.x === x;
      stageResident(who, x, 650, 0.87, t, {
        look: clamp((v.players[0].x - x) / 260, -0.65, 0.65),
        seated: true,
        mood: p >= 2 || (who === 'Kurt' && listening) ? 'joy' : 'worried',
        cradle: listening ? 0.55 : 0,
        tilt: listening ? -0.07 : 0,
      });
    }
    if (p < 2) stageProp('lever', 791, 705, 144);
  }
  if (n === 1) {
    stageProp('medicine', 260, 732, 184);
    if (p === 4) {
      const held = !mate() || v.age >= 13 || v.players.some((q) => abs(q.x - 432) <= 158);
      label(
        (held ? 'Secure cargo' : 'One cat at the crate') + ' · ' + Math.ceil(18 - v.age) + 's',
        781,
        406,
        '#ffe599',
        37,
      );
      if (!held) brightPin(449, 503, t, '2', true, 0.9);
      action = cordGrip(v, t);
    }
    if (p === 5) for (const k of [0, 34]) line(128, 331 + k, 617, 723 + k, '#8d6d41', 9);
  }
  if (n === 2) {
    steam(1084, 290, t);
    steam(1084, 290, t + 0.31);
    rollingWheel(1284, 527, 87, t * 8);
  }
  if (n === 3) {
    actor('Otto', 1044, 685, 1.28, t, { look: -0.73, mood: 'worried', stretch: 0.69, reach: 0.77 });
    signalLever(841, 680, 0);
    if (p === 9) pic('n12', 416, 628, 109);
  }
  if (p === 6 || p === 10) pressureGauge(v, g.x, 344);
  visitSteps(v.players[0], g, t);
  const list = [];
  drawWalkers(v, t, (y, fn) => list.push({ y, fn }), action);
  list.sort((a, b) => a.y - b.y).forEach((o) => o.fn());
  if (p !== 6 && p !== 10) brightPin(g.x, g.y - (n === 0 || p === 12 ? 335 : 229), t);
  caption(['Passenger car', 'Cargo car', 'Engineering', 'Locomotive'][n], 800, 152, 33);
  c.restore();
}

const crossingLength = 6510;
function patrolLights(v) {
  return Array.from({ length: 10 }, (_, i) => ({
    x: 1270 + i * 582 - v.meter,
    y: 500 + 169 * sin(v.age * (0.77 + 0.06 * (i % 3)) + i * 2.16),
    r: 91 + 11 * (i % 3),
    id: i,
  })).filter((o) => o.x > -150 && o.x < 1760);
}
function steerLaunch(v, dt) {
  const f = visitFX;
  const p = v.players[0],
    aim = f.motion[mate() ? f.pointer : 0],
    a = direction(),
    b = mate() ? secondInput() : { x: 0, y: 0 };
  let steering = a.y || b.y || 0;
  if (steering) aim.goal = null;
  if (aim.goal) steering = clamp((aim.goal.y - p.y) / 22, -1, 1);
  p.y = clamp(p.y + steering * 286 * dt, 269, 774);
  p.x = 314;
  v.players[1].y = p.y;
  f.cover = max(0, (f.cover || 0) - dt);
  f.reload = max(0, (f.reload || 0) - dt);
  const on = patrolLights(v).some((o) => dist(o, p) < o.r + 24) && !f.cover;
  f.alarm = clamp((f.alarm || 0) + (on ? 1.3 : -0.76) * dt, 0, 1);
  if (f.alarm >= 1) {
    f.alarm = 0;
    f.cover = 3;
    f.reload = 0;
    v.meter = max(0, v.meter - 468);
    tone('bugle');
    toast('Spotted! Back in the mist. Try the other bank.');
  }
  v.meter += (172 + clamp(a.x || b.x, -1, 1) * 93) * dt;
  if (v.meter >= crossingLength) {
    endVisit(storySpot(2, 'dock'));
    toast('Baltic Reach  ·  All thirty-one aboard.');
  }
}
function fishingBoat(x, y, t) {
  c.save();
  c.translate(x, y + sin(t * 4) * 4);
  c.rotate(0.034 * cos(4 * t));
  oval(-2, 21, 142, 33, '#001727b6');
  for (const [j, name] of ['Fritz', 'Lumi', 'Marta'].entries())
    actor(name, -86 + 39 * j, -24, 0.31, t, { air: true, plain: true, look: 0.64, mood: 'worried' });
  pen(
    'M-139 -27H125Q104 20 70 24H-111Q-129 6 -139 -27Z',
    velour('#5c9c97', '#122639', 0, -20, 0, 21),
    feltInk,
    5,
  );
  pen('M-142 -37L68 -40L133 -57L127 -29L-133 -18Z', '#b3763f', '#452438', 3);
  line(-127, -20, 118, -31, '#ffce79', 4);
  pen('M-18 -44V-110H75V-42Z', '#593739', '#2f2430', 3);
  pen('M-25 -105V-120H81V-105Z', '#385868', '#272638', 2);
  c.fillStyle = '#fedb85';
  c.fillRect(-9, -96, 76, 44);
  actor('Nyx', 37, -43, 0.35, t, { look: 0.74, mood: 'worried', air: true });
  if (mate()) actor('Pearl', -19, -38, 0.34, t, { look: 0.54, air: true });
  line(32, -115, 32, -171, '#281a25', 7);
  pen('M33 -171Q-5 -180 -33 -164L-11 -151L-29 -146L33 -137Z', '#dd5145', '#7d2931', 2);
  oval(102, -56, 8, 8, '#ffef9b');
  glow(102, -56, 55, '255,184,45', 0.83);
  c.restore();
}
function drawLaunch(v, t) {
  const p = v.players[0],
    f = visitFX;
  c.fillStyle = velour('#0f2848', '#56969a', 0, 0, 0, 289);
  c.fillRect(0, 0, 1600, 900);
  oval(1201, 121, 68, 68, '#fff6d7');
  glow(1201, 121, 188, '255,225,164', 0.65);
  for (let k = 0; k < 3; k++)
    for (let j = 0; j < 38; j++) {
      const x = mod(j * 53 - v.meter * (0.05 + k * 0.08), 1873) - 150;
      oval(x, 236, 99, 96 + sin(j * 1.5 + k) * 53 - k * 31, ['#304c65', '#193956', '#14334a'][k]);
    }
  c.fillStyle = velour('#275572', '#062338', 0, 221, 0, 858);
  c.fillRect(0, 213, 1600, 706);
  glow(1201, 219, 158, '237,219,157', 0.29, 3);
  for (let j = 0; j < 278; j++) {
    const y = 214 + mod(j * 157, 705);
    const x = mod(131 * j - v.meter * (0.76 + y * 0.0003), 1744) - 84;
    thread(
      x,
      y,
      x + 24,
      y + 8 * sin(t * 3 + j),
      x + 31 + (j % 33),
      y,
      abs(x - 1181) < (y - 132) * 0.36 ? '#ffeec67b' : '#aedce039',
      1 + (j % 3),
    );
  }
  for (const o of patrolLights(v)) {
    const sx = o.x + 120;
    c.save();
    c.beginPath();
    c.moveTo(sx, 184);
    c.lineTo(o.x - o.r, o.y);
    c.lineTo(o.x + o.r, o.y);
    c.closePath();
    c.fillStyle = '#fdf2c532';
    c.fill();
    c.restore();
    oval(o.x, o.y, o.r, o.r, '#ffcd6d21', '#ffda8f', 2.3);
    glow(o.x, o.y, o.r * 1.25, '255,238,147', 0.77);
    c.fillStyle = '#192639';
    c.fillRect(sx - 12, 148, 24, 65);
    oval(sx, 163, 9, 9, '#ffdb84');
    glow(sx, 164, 34, '255,237,158', 0.77);
    line(sx - 8, 182, sx - 8, 206, '#78535a', 5);
  }
  if (v.meter > crossingLength - 1260) {
    const x = 314 + crossingLength - v.meter;
    for (let j = 0; j < 9; j++) {
      c.fillStyle = j % 2 ? '#734333' : '#92643c';
      c.fillRect(x + 27 * j, 379, 26, 286);
    }
    for (const y of [375, 677]) {
      line(x, y, x, y - 111, '#62373a', 16);
      oval(x, y - 111, 11, 15, '#ff5646');
      glow(x, y - 111, 79, '255,81,53', 0.7);
    }
  }
  for (let j = 0; j < 15; j++) {
    const u = mod(t * 1.42 + j / 15, 1);
    oval(
      p.x - 112 - u * 210,
      p.y + 13 + 25 * sin(17 * u),
      5 + 18 * u,
      3 + 5 * u,
      'rgba(195,252,255,' + (0.8 - u * 0.8) + ')',
    );
  }
  fishingBoat(p.x, p.y, t);
  if (f.cover)
    for (let j = 0; j < 47; j++)
      oval(p.x + sin(42 * j + t) * 137, p.y - 58 + 80 * cos(j * 21 + t), 88, 48, '#d4efee25');
  if (f.alarm > 0) {
    c.fillStyle = '#170d28';
    c.fillRect(p.x - 97, p.y + 71, 194, 18);
    c.fillStyle = '#ff735f';
    c.fillRect(p.x - 94, p.y + 73, 188 * f.alarm, 14);
  }
  const w = 991;
  line(302, 838, 302 + w, 838, '#192134', 9);
  line(302, 838, 302 + (w * v.meter) / crossingLength, 838, '#fbd169', 6);
  glow(302 + (w * v.meter) / crossingLength, 838, 17, '255,211,87');
}

// Place the cord behind both actors and solve each arm to its end of the
// rope. Walking and hopping move the grip. Together the scouts can pass
// the leading end back and forth by crossing the aisle.
function cordGrip(v, t) {
  const lead = mate() && v.players[1].x > v.players[0].x ? 1 : 0;
  const helper = !!mate() && abs(v.players[1 - lead].x - 432) <= 158;
  const ready = !mate() || helper || v.age >= 13;
  const grip = (i, side) => {
    const p = v.players[i],
      m = visitFX.motion[i];
    const hop = m.hop > 0.59 ? -31 * sin((PI * (m.hop - 0.59)) / 0.23) : 0;
    return { x: p.x + side * 60, y: p.y - 65 + hop - sin(m.pace) * 5 * m.walk };
  };
  const far = grip(lead, -1);
  const pack = { x: 281, y: 659 };
  const near = helper ? grip(1 - lead, 1) : ready ? { x: 434, y: 626 } : pack;
  const cord = (a, b, sag) => {
    const x = (a.x + b.x) * 0.5,
      y = (a.y + b.y) * 0.5 + sag;
    c.save();
    c.lineCap = 'round';
    thread(a.x, a.y, x, y, b.x, b.y, '#38181b', 11);
    thread(a.x, a.y, x, y, b.x, b.y, '#bd7132', 7);
    thread(a.x, a.y - 2, x, y - 2, b.x, b.y - 2, '#ffdf90', 3.6);
    c.setLineDash([3, 12]);
    thread(a.x, a.y, x, y, b.x, b.y, '#713b24b8', 6);
    c.restore();
  };
  if (ready) cord(pack, near, 38);
  cord(near, far, max(9, 88 - abs(near.x - far.x) * 0.08));
  cord(far, { x: far.x - 17, y: far.y + 35 }, 15);
  if (ready && !helper) {
    const hold = { look: 0.63, handle: near, cradle: 0.5, plain: true };
    if (!mate()) actor('Pearl', 380, 691, 0.86, t, hold);
    else stageResident('Ilse', 380, 691, 0.86, t, hold);
  }
  return (i) =>
    i === lead
      ? { arm: -1, handle: far, lean: 0.045, mood: 'calm' }
      : helper
        ? { arm: 1, handle: near, cradle: 0.54, tilt: 0.07, look: 0.56 }
        : null;
}
function pressureGauge(v, x, y) {
  c.save();
  c.translate(x, y);
  c.lineCap = 'butt';
  const width = valveRange(v),
    ready = readyPressure(v);
  const brass = velour('#fff1a5', '#814726', -64, -143, 35, 109);
  brass.addColorStop(0.31, '#be762c');
  brass.addColorStop(0.48, '#f8d988');
  brass.addColorStop(0.76, '#ab5627');
  oval(0, 8, 148, 148, '#130e1c9c');
  oval(0, 0, 146, 146, brass, '#341920', 6);
  oval(0, 0, 137, 137, '#3c2a27', '#fed579', 2.6);
  oval(0, 0, 128, 128, polish(0, 3, 137, '#fff7dc', '#ffdf9e', '#a85929'), '#69401d', 5);
  const arc = (from, to, r, w, color) => {
    c.beginPath();
    c.arc(0, 0, r, PI * (1 + from), PI * (1 + to));
    c.lineWidth = w;
    c.strokeStyle = color;
    c.stroke();
  };
  arc(0, 1, 100, 20, '#af6742');
  arc(0.5 - width, 0.5 + width, 100, 22, ready ? '#239568' : '#396656');
  for (let i = 0; i <= 40; i++) {
    const a = PI * (1 + i / 40),
      r = i % 5 ? 104 : 91;
    line(r * cos(a), r * sin(a), 114 * cos(a), 114 * sin(a), i % 5 ? '#64382c' : '#3d2120', i % 5 ? 1.5 : 3);
    if (i % 10 === 0) {
      c.font = 'bold 17px Georgia';
      c.textAlign = 'center';
      c.fillStyle = '#572e1b';
      c.fillText(String(i / 10), 72 * cos(a), 72 * sin(a) + 6);
    }
  }
  for (const a of [0.25, 0.75, 1.25, 1.75]) {
    const u = 138 * cos(PI * a),
      w = 138 * sin(PI * a);
    oval(u, w, 5, 5, '#edc57e', '#331c25', 1.8);
    line(u - 3, w - 2, u + 3, w + 2, '#54331a', 1.6);
  }
  c.save();
  c.rotate(PI * (1 + valvePressure(v)));
  pen('M-35 -6L0 -7L117 -1L117 1L0 7L-35 6Z', '#b22521', '#5e2422', 1.9);
  line(2, -4, 97, -1, '#e98340', 2.3);
  c.restore();
  oval(0, 0, 17, 17, brass, '#451e1b', 3);
  oval(0, 0, 8, 8, '#6c3a24');
  c.textAlign = 'center';
  c.font = 'bold 16px Georgia';
  c.fillStyle = '#683c27';
  c.fillText('PRESSURE', 0, 48);
  c.fillStyle = ready ? '#0e5e42' : '#713626';
  c.font = 'bold 27px Georgia';
  c.fillText(ready ? 'Steady!' : 'Wait', 0, 83);
  arc(0.12, 0.48, 120, 5, '#fffade65');
  c.restore();
}
