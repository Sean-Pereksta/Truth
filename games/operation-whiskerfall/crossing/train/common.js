'use strict';
// Only the camp panel needs the full settlement. The street uses the same
// buildings at field scale. The simulation clock stops while choosing services.
const cottageCells = [
  [4, 4, 402, 394],
  [420, 4, 409, 396],
  [835, 4, 414, 402],
  [2, 415, 402, 394],
  [411, 428, 424, 377],
  [846, 419, 401, 393],
  [0, 828, 409, 406],
  [415, 821, 403, 414],
  [826, 835, 427, 401],
];
function building(i, x, y, w) {
  oval(x, y - w * 0.06, w * 0.5, w * 0.082, '#2d171b51');
  if (i === 9) return pic('camp0', x, y, w);
  const [a, b, s, h] = cottageCells[i];
  c.drawImage(art.settlement, a, b, s, h, x - w / 2, y - (h * w) / s, w, (h * w) / s);
}
let commonTime = 0,
  commonClock = 0,
  lastTune = -1;
function commonStep(dt) {
  commonClock += dt;
  commonTime += dt;
  if (commonClock < 1 / 28) return;
  commonClock = 0;
  drawCommon();
  if (benefit('orchestra')) villageTune(commonTime);
}
// Two soft, short voices over the exploration cue. Sixteen bars of rest
// between repetitions keeps the music local to a village or the camp.
function villageTune(t) {
  if (!audio || S.muted || document.hidden) return;
  const beat = floor(t / 0.36);
  if (beat === lastTune) return;
  lastTune = beat;
  const motif = [
    7,
    12,
    14,
    16,
    14,
    12,
    9,
    4,
    7,
    12,
    14,
    7,
    9,
    7,
    4,
    null,
    4,
    7,
    9,
    12,
    14,
    16,
    19,
    16,
    14,
    12,
    9,
    7,
    12,
    null,
    null,
    null,
  ][beat % 96];
  if (motif == null) return;
  for (const bass of beat % 4 ? [false] : [true, false]) {
    const pitch = bass ? [0, -3, -5, -5][(beat >> 2) % 4] : motif;
    const now = audio.currentTime,
      note = audio.createOscillator(),
      g = audio.createGain();
    note.frequency.value = 220 * 2 ** (pitch / 12);
    note.type = bass ? 'sine' : 'triangle';
    g.gain.value = 0.0001;
    g.gain.exponentialRampToValueAtTime(bass ? 0.028 : 0.018, now + 0.075);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (bass ? 1.6 : 0.69));
    note.connect(g).connect(audio.destination);
    note.start(now);
    note.stop(now + (bass ? 1.7 : 0.75));
  }
}
function plotSprite(p, t) {
  const { i, x, y, w } = p;
  if (campPlot === i) {
    glow(x, y - w * 0.36, w * 0.87, '255,214,106', 0.45);
    oval(x, y - 7, w * 0.63, w * 0.142, '#ffe36938', '#fff4b4', 3.5);
  }
  if (!built(i)) {
    if (i === 2 || i === 1) pic('camp' + (3 - i), x, y, w * 0.92);
    else if (i === 6) pic('camp8', x, y, 124);
    else if (i === 0) pic('camp7', x, y, 137);
    else {
      pic('n' + (i % 3), x - 60, y - 22, w * 0.78);
      pic('farm6', x + 35, y, 96);
    }
    return;
  }
  building(i, x, y, w);
  if ([0, 1, 4].includes(i))
    for (let k = 0; k < 3; k++) {
      const a = mod(0.35 * t + k / 3, 1);
      const dx = i === 1 ? -0.17 : i === 4 ? 0.17 : -0.29;
      oval(
        x + w * dx + 39 * a,
        y - w * 0.91 - 58 * a,
        6 + 13 * a,
        9 + 8 * a,
        'rgba(255,250,232,' + 0.53 * (1 - a) + ')',
      );
    }
  if (i === 7 && !readyToday('candle')) glow(x - 46, y - 62, 62, '255,189,75', 0.87 + 0.08 * sin(t * 7));
  if (i === 5 && radioContact()) {
    const v = mod(t, 2) * 0.5;
    oval(
      x + w * 0.16,
      y - w * 0.9,
      9 + 39 * v,
      9 + 39 * v,
      null,
      'rgba(255,247,151,' + (1 - v) + ')',
      4 - 2 * v,
    );
  }
}
function campWalk(n, t, yardTime, draw) {
  const name = friendNames[n] || 'Nyx';
  const duty = [
    [1210, 511],
    [535, 430],
    [1167, 409],
    [595, 613],
    [373, 503],
    [695, 410],
    [985, 406],
    [890, 635],
  ][n];
  const guest = [
    [836, 422],
    [692, 553],
    [1079, 558],
    [645, 580],
    [1041, 606],
    [754, 416],
    [782, 607],
    [943, 514],
  ][n];
  const food = [
    [531, 517],
    [623, 483],
    [725, 471],
    [823, 474],
    [919, 478],
    [1016, 517],
    [522, 623],
    [1022, 623],
  ][n];
  const slot = (t + n * 7.64) % 38,
    night = yardTime > 137 && yardTime < 233;
  const supper = (yardTime > 60 && yardTime < 99) || (yardTime > 272 && yardTime < 311);
  let [x, y] = duty,
    walk = 0,
    look = x < 800 ? 0.8 : -0.8;
  if (supper) {
    [x, y] = food;
    look = x < 800 ? 0.7 : -0.7;
  } else if (night && n !== 0) {
    x = 433 + ((n - 1) % 4) * 153;
    y = n > 4 ? 615 : 493;
    look = 0.29;
  } else {
    const f =
      slot < 10 ? 0 : slot < 18 ? (slot - 10) / 8 : slot < 25 ? 1 : slot < 33 ? 1 - (slot - 25) / 8 : 0;
    const p = f * f * (3 - 2 * f);
    walk = +(p > 0 && p < 1);
    if (walk) look = (duty[0] < guest[0] ? 1 : -1) * (slot < 20 ? 0.75 : -0.75);
    x = dissolve(x, guest[0], p);
    y = dissolve(y, guest[1], p) + sin(PI * p) * 34;
  }
  draw(y, () => {
    const nap = night && n !== 0;
    if (nap) stageProp('bed', x, y, 137);
    const tinkering = !walk && !supper && !night && (n === 6 || n === 2);
    const chat = !nap && !walk && sin(t * 1.6 + n * 3.1) > 0.26;
    if (nap) {
      c.save();
      c.translate(x + 43, y - 48);
      c.rotate(-1.2);
    }
    actor(name, nap ? 0 : x, nap ? 0 : y, nap ? 0.365 : 0.48, t, {
      look,
      walk,
      pace: t * 8,
      talk: +chat,
      closed: nap,
      mood: nap ? 'tired' : chat ? 'laugh' : 'joy',
      reach: tinkering ? 0.17 + 0.24 * sin(t * 6) : 0.15,
      stretch: tinkering ? 0.8 : supper ? 0.62 : 0.05,
      lean: tinkering ? 0.08 : 0,
    });
    if (nap) {
      c.restore();
      label('z', x + 45, y - 83 + sin(t * 3) * 5, '#faf6ca', 22);
    }
    if (tinkering && n === 6 && mainFinished(25)) stageProp('cycle', x - 78, y + 19, 135);
    if (tinkering && n === 2 && mainFinished(11)) stageProp('bench', x - 60, y + 18, 87);
    if (supper && n === 5) stageProp('basket', x - 54, y + 12, 61);
  });
}
function drawCommon() {
  const canvas = $('common');
  if (!canvas) return;
  const old = c,
    t = S.seconds + commonTime,
    day = mod(t, 360);
  const night = (1 - cos((day * TAU) / 360)) * 0.5;
  c = canvas.getContext('2d');
  try {
    c.drawImage(art.meadow, 0, 0, 1600, 900);
    const queue = [],
      draw = (y, fn) => queue.push({ y, fn });
    for (const p of plots) draw(p.y, () => plotSprite(p, t));
    const supper = (day > 60 && day < 99) || (day > 272 && day < 311),
      sleep = day > 137 && day < 233;
    if (supper) {
      for (let i = 0; i < 2; i++) draw(599, () => stageProp('table', 682 + 179 * i, 599, 190));
    } else if (!sleep) {
      draw(550, () => pic('camp6', 800, 550, 107));
      draw(574, () => pic('camp7', 589, 574, 125));
    }
    // Every successful evacuation brings guests. A small rotating group
    // represents them without simulating a second crowd off screen.
    if (!sleep)
      for (let i = 0; i < min(5, S.story.extractions + floor(S.missions.length / 6)); i++) {
        const x = [492, 757, 837, 1113, 1171][i] + 18 * sin(t * 0.61 + i),
          y = 664 + sin(t * 0.75 + i) * 17;
        draw(y, () =>
          actor(['Fritz', 'Pearl', 'Lumi', 'Nyx', 'Cinder'][i], x, y, 0.29, t, {
            child: true,
            walk: 1,
            pace: t * 7,
            look: cos(t * 0.61 + i),
            mood: 'joy',
          }),
        );
      }
    for (let n = 0; n < 8; n++) if (n === 7 || availableFriend(n)) campWalk(n, t, day, draw);
    queue.sort((a, b) => a.y - b.y).forEach((o) => o.fn());
    c.fillStyle = 'rgba(16,26,72,' + 0.49 * night * night + ')';
    c.fillRect(0, 0, 1600, 900);
    if (!supper && !sleep) glow(800, 512, 132, '255,138,41', 0.52 + 0.07 * sin(t * 6));
    if (night > 0.32)
      for (const p of plots)
        if (staffed(p.i))
          glow(p.x, p.y - p.w * 0.32, p.w * 0.61, '255,174,48', night * 0.58 + 0.02 * sin(3 * t + p.i));
    if (benefit('orchestra')) {
      for (let i = 0; i < 4; i++) {
        const v = mod(t * 0.41 + i / 4, 1);
        label(i % 2 ? '♫' : '♪', 1232 + 29 * sin(i + v * 3), 683 - 88 * v, '#fff4aa', 32);
      }
    }
    for (let i = 0; i < 19; i++) {
      const x = mod(i * 433 - t * 16, 1600),
        y = mod(i * 105 + 19 * t + 17 * sin(t + i), 900);
      oval(x, y, 5, 2.5, '#ffdb697a');
    }
  } finally {
    c = old;
  }
}

// Seen in the close conversations, in front of the two actors. The flames
// use one fixed path at different phases so the path cache stays bounded.
function eveningFire(t) {
  c.save();
  c.translate(800, 626);
  const base = sin(9.3 * t),
    sway = sin(3.8 * t);
  oval(0, 10, 118, 27, '#3218238c');
  glow(0, 5, 342, '255,153,40', 0.55 + 0.04 * base, 0.34);
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    c.rotate(-0.21);
    pen('M-68 -26 L74 -26 L79 1 L-68 1Z', velour('#9f4423', '#4a2523', 0, -25, 0, 0), '#2e1921', 3);
    for (const k of [0, 7, 16]) thread(-49, -2 - k, -8, -14 - k, 68, -3 - k, '#502423', 2.7);
    oval(-68, -12, 12, 14, '#c57130', '#472125', 3);
    oval(-66, -13, 6, 8, null, '#773d22', 2);
    c.restore();
  }
  const flame =
    'M-35 -29C-66 -60 -12 -75 -32 -130Q2 -115 -2 -77Q27 -93 18 -140C70 -76 25 -80 43 -53C71 -11 -19 9 -35 -29Z';
  for (let i = 0; i < 6; i++) {
    const k = sin(5.7 * t + i * 3.8),
      reach = i < 3 ? 1 : 0.52;
    c.save();
    c.translate(((i % 3) - 1) * 33, -2);
    c.rotate(0.12 * k + 0.1 * sway);
    c.scale(i % 2 ? 0.74 : -0.77, reach * (0.65 + 0.19 * k + (i % 3 === 1 ? 0.43 : 0)));
    pen(flame, velour(i < 3 ? '#fc701d' : '#ffa232', i < 3 ? '#ffbd36' : '#fff8ab', 0, -123, 0, -29), null);
    c.restore();
  }
  glow(0, -87, 235, '255,147,30', 0.34 + 0.065 * base);
  glow(0, -47, 64, '255,239,129', 0.53 + 0.09 * sway);
  for (let i = 0; i < 16; i++) {
    const k = mod(t * (0.24 + (i % 4) * 0.064) + i / 16, 1),
      x = 54 * cos(32 * i + 3 * k) + k * 54,
      y = -55 - 245 * k;
    glow(x, y, 9, '255,140,28', 0.65 * (1 - k));
    line(x, y, x + 2, y - 4, 'rgba(255,232,144,' + (1 - k) + ')', 3.2);
  }
  c.restore();
}
function drawCampTalk(e, dt) {
  const scene = e.campScene;
  scene.time += dt;
  const { m, listener, time: t, answer } = scene;
  const stage = m.setting,
    age = t - (scene.beat || 0),
    small = W / H < 0.98,
    low = H < 506;
  const w = small ? 928 : 1440;
  const z = min(W / w, H / (small ? 1130 : 875)) * (1 + 0.027 * steady(t / 5));
  setStage(800, small ? 694 : low ? 573 : 487, z);
  c.beginPath();
  c.rect(0, 0, 1600, 900);
  c.clip();
  const field = stage === 'fire';
  if (field) {
    c.drawImage(art.firelight, 0, 0, 1600, 900);
    for (let i = 0; i < 20; i++) {
      const x = 136 + mod(i * 431 + t * 17, 1350),
        y = 240 + 184 * sin(0.32 * t + 12.4 * i);
      glow(x, y, 8, '255,227,99', 0.31 + 0.31 * cos(1.15 * t + i * 1.5));
    }
  } else if (stage === 'kitchen') {
    backdrop('kitchen');
    kitchenLight(t, 0.13);
  } else roomBackdrop({ command: 11, ward: 2, shed: 6, bike: 6 }[stage], t);
  if (stage === 'ward') stageProp('medicine', 304, 648, 153);
  if (stage === 'shed') stageProp('bench', 265, 711, 312);
  const x = small ? 197 : field ? 259 : 226,
    size = small ? 1.87 : 2,
    y = field ? 615 : 652,
    talk = age < min(11, e.text.length * 0.062) && age % 2.78 < 2.36,
    mood =
      answer != null
        ? m.replies[answer][2] || 'calm'
        : ['inquiry', 'names', 'answers', 'door', 'stitches', 'bike', 'pocket', 'first'].includes(m.id)
          ? 'worried'
          : 'calm';
  const warm = mood === 'laugh' || mood === 'joy';
  const shared = m.id === 'scarf' || m.id === 'pins' || m.id === 'unarmed';
  const height = 551 + sin(t * 2.9) * 3,
    span = m.id === 'scarf' ? 109 : 90;
  const over = [];
  const lamp = stage === 'bike' && answer === 0 ? {} : null;
  actor(listener, 800 - x, y + 5, size, t, {
    plain: true,
    look: 0.76,
    mood: warm ? 'joy' : mood === 'worried' || mood === 'sad' ? 'worried' : 'calm',
    handle: shared && { x: 800 - span, y: height, over },
    grip: lamp,
    stretch: lamp ? 0.83 + 0.14 * steady(age) : 0,
    reach: lamp ? 0.72 : 0,
    tilt: answer != null ? 0.095 * sin(min(1, age / 0.56) * Math.PI) : -0.035,
    gaze: field ? 0.6 * max(0, sin(0.84 * t) - 0.58) : 0,
  });
  actor(e.who, 800 + x, y, size, t, {
    plain: stage === 'kitchen',
    look: -0.78,
    mood,
    talk,
    tilt: -0.025 + 0.052 * sin(2 * age),
    handle: shared && { x: 800 + span, y: height - 6, over },
    stretch: talk ? 0.21 + 0.09 * sin(t * 4.7) : 0.02,
    reach: talk ? 0.16 + 0.1 * sin(t * 2.83) : 0,
    gaze: field && !talk ? 0.42 * max(0, sin(t)) : 0,
    lean: 0.016 * sin(t * 3),
  });
  if (field) {
    eveningFire(t);
    glow(800, 525, 456, '255,151,31', 0.26 + 0.025 * sin(t * 9));
  } else if (stage === 'bike') {
    stageProp('cycle', 838, 695, 353);
    if (lamp) {
      evidenceProp('lamp', lamp.x, lamp.y + 119, 137, false);
      glow(lamp.x, lamp.y + 75, 164, '255,216,103', 0.53);
    }
  } else if (stage === 'kitchen' && m.id === 'supper') {
    stageProp('table', 776, 916, 477);
    steam(765, 584, t);
  } else if (m.id === 'scarf') familyFrame(1, 800, height, 190, -0.04);
  else if (shared) evidenceProp('map', 800, height + 101, 217, false);
  else if (stage === 'command') {
    c.fillStyle = velour('#9c5b28', '#46221b', 0, 590, 0, 753);
    c.fillRect(519, 609, 562, 292);
    for (const h of [613, 635, 643]) line(521, h, 1079, h, '#38201e', 4);
    evidenceProp('radio', 800, 631, 213);
  }
  for (const paintPaw of over) paintPaw();
  c.restore();
  darkCorners(0.36);
}
