'use strict';
// Stage positions are absolute progress along each shot. Advancing manually
// lands on the next pose without depending on the frame rate or a timer.
const inShot = (f, b, actions) => actions.includes(b.action);
const dissolve = (a, b, p) => a + (b - a) * p;
function shotFrame(f, b, q) {
  const r = b.room,
    a = b.action,
    m = steady(q);
  const slow = min(1, (f.playTime - f.cutTime) / 12);
  if (r === 'dinner' && ['radio', 'listen'].includes(a)) {
    const p = (a === 'radio' ? m : m + 1) * 0.5;
    return [800 + 282 * p, 450 - 38 * p, 1 + 0.81 * p];
  }
  if (r === 'dinner' && a === 'hands') return [800, 461, 1.18];
  if (r === 'mantel') return [754 + 86 * m, 419, 1.36 - m * 0.15];
  if (r === 'surrender') return [934 - 74 * m, 469 + 54 * m, 1.17 + 0.12 * m];
  if (r === 'square') {
    if (a === 'silent') return [704 + 96 * m, 404 + 46 * m, 1.31 - 0.31 * m];
    if (a === 'embrace') return [712, 535, 1.39];
    if (a === 'wait') return [868, 509, 1.21];
    if (a === 'reach' || a === 'hold') return [842, 525, 1.26];
    if (a === 'victory') return [800, 450, 1.05 - 0.05 * m];
    return [800, 458, 1.05];
  }
  if (r === 'window') {
    const open = a === 'arrive' ? m : +['offerBench', 'stool', 'listen', 'tomorrow'].includes(a);
    return [655 + open * 195, 433, 1.36 - open * 0.31];
  }
  if (r === 'gift') return [790, 448, 1.1 + slow * 0.22];
  if (r === 'fight') return [780 + (b.who === 'Otto' ? 123 : b.who === 'Nyx' ? -125 : 0), 443, 1.23];
  if (r === 'ward') {
    if (['treat', 'footsteps'].includes(a)) return [950 - 132 * slow, 472, 1.12];
    if (['embrace', 'hold', 'approach'].includes(a))
      return [759, 484, 1.14 + (a === 'approach' ? m : 1) * 0.54];
    return [774, 451, 1.09 + slow * 0.08];
  }
  if (r === 'signal' || r === 'office' || r === 'clinic')
    return [781 + (b.who === 'Nyx' ? -50 : 46), 447, 1.09 + slow * 0.16];
  if (r === 'cab')
    return [a === 'pull' ? 944 : 807, a === 'pull' ? 526 : 451, a === 'pull' ? 1.41 : 1.08 + slow * 0.16];
  if (r === 'junction' && a === 'wheels') return [744 + 330 * m, 594, 1.54 - 0.32 * m];
  if (r === 'home') return [755, 386 + 64 * m, a === 'sunset' ? 1.65 - 0.65 * m : 1];
  if (r === 'garage') return [531, 508, 1.43];
  if (r === 'years' && a === 'shutters') return [614, 457, 1.2];
  if (r === 'paper' || r === 'desk') return [800, 447, 1 + 0.07 * slow];
  return [800, 450, 1 + 0.049 * slow];
}
function paintShot(f, b, q) {
  const t = f.playTime,
    a = b.action,
    room = b.room;
  const target = shotFrame(f, b, q),
    k = 1 - Math.exp(-9 * clamp(t - (f.last ?? 0), 0, 0.12));
  f.last = t;
  if (!f.cam) f.cam = target;
  else f.cam = target.map((n, i) => dissolve(f.cam[i], n, k));
  const zoom = min(H / 879, max(W / 1600, min((H * 0.76) / 900, W / 1170))) * f.cam[2];
  const minX = min(W / (2 * zoom), 800),
    minY = min(H / (2 * zoom), 450);
  const x = clamp(f.cam[0], minX, 1600 - minX),
    y = clamp(f.cam[1], minY, 900 - minY);
  setStage(x, y, zoom);
  c.beginPath();
  c.rect(0, 0, 1600, 900);
  c.clip();
  const talk = !!b.text && t > 0.12 && q < 0.9;
  const draw = (name, x, y, size, look, extra = {}) =>
    actor(name, x, y, size, t, {
      look,
      talk: talk && b.who === name,
      mood: 'calm',
      ...extra,
    });
  const sc = { t, a, q, p: steady(q), draw, room, f, b };
  if (room === 'gift' || room === 'dinner' || room === 'fight' || room === 'reunion') supperShot(sc);
  else if (room === 'mantel' || room === 'window') beforeSupper(sc);
  else if (room === 'years' || room === 'road' || room === 'home' || room === 'garage') yardShot(sc);
  else if (room === 'ward' || room === 'clinic') wardShot(sc);
  else if (room === 'signal' || room === 'office' || room === 'cab') towerShot(sc);
  else if (room === 'junction') trainShot(sc);
  else if (room === 'surrender') surrenderShot(sc);
  else if (room === 'square') reunionShot(sc);
  else if (room === 'paper' || room === 'desk') paperShot(sc);
  else campShot(sc);
  c.restore();
  darkCorners(0.63);
  const letterbox = max(0, round(min(H * 0.048, (H - 740 * zoom) / 2)));
  c.fillStyle = '#0a121b';
  c.fillRect(0, 0, W, letterbox);
  c.fillRect(0, H - letterbox, W, letterbox);
  if (a === 'title') openingCard(q);
  if (a === 'credits') closingCard(q);
  if (a === 'victory') victoryCard(q);
  const out = f.beats[f.index + 1]?.room !== room;
  const fade = max(
    f.transition ? 1 - steady(f.elapsed / 0.47) : 0,
    out ? 1 - steady((f.duration - f.elapsed) / 0.44) : 0,
  );
  if (fade > 0) {
    c.fillStyle = 'rgba(9,15,24,' + fade + ')';
    c.fillRect(0, 0, W, H);
  }
}
function caption(str, x, y, size, color = '#ffe4a4') {
  c.textAlign = 'center';
  c.fillStyle = color;
  c.font = 'bold ' + size + 'px Georgia';
  c.shadowColor = '#181322';
  c.shadowBlur = 9;
  c.fillText(str, x, y);
  c.shadowBlur = 0;
}
function openingCard(q) {
  c.save();
  const m = min(1, steady(q * 3));
  c.fillStyle = 'rgba(8,15,30,' + (0.32 + m * 0.51) + ')';
  c.fillRect(0, 0, W, H);
  c.globalAlpha = m;
  const size = min(W / 9.6, H / 5.5) * (1 + 0.028 * q);
  caption('O P E R A T I O N', W * 0.5, H * 0.44 - size * 0.53, size * 0.28);
  caption('Whiskerfall', W * 0.5, H * 0.44 + size * 0.47, size, '#fff0bc');
  line(
    W * 0.5 - size * 2.6,
    H * 0.44 + size * 0.78,
    W * 0.5 + size * 2.6,
    H * 0.44 + size * 0.78,
    '#e8b758',
    1.75,
  );
  caption('The Last Train Home', W * 0.5, H * 0.44 + size * 1.36, size * 0.38);
  c.restore();
}
function closingCard(q) {
  const facts = filmFacts('homecoming');
  const rows = [
    ['Operation Whiskerfall', 1.22],
    ['THE LAST TRAIN HOME', 0.7],
    [''],
    ['Nyx and Pearl', 1],
    ['Marta and Otto', 1],
    ['Saffron, Lumi, Cinder and Fritz', 0.86],
    [''],
    ['The families of nine regions', 0.88],
    [
      facts.neighbors.length === 1
        ? 'One neighbor helped on the way home'
        : facts.neighbors.length
          ? facts.neighbors.length + ' neighbors helped on the way home'
          : 'The nurses under the red lanterns',
      0.7,
    ],
    [facts.mercy ? 'And those who laid down their arms' : 'And those still finding their way', 0.68],
    [''],
    ['Golden Crossing', 1.04],
    ['The Operation Whiskerfall team', 0.82],
    [''],
    ['Thank you for bringing them home.', 0.79],
    ['The porch light is on.', 1.09],
  ];
  c.save();
  c.fillStyle = '#07132399';
  c.fillRect(0, 0, W, H);
  const size = min(W / 16, H / 14),
    skip = size * 1.61;
  c.beginPath();
  c.rect(0, H * 0.11, W, H * 0.82);
  c.clip();
  const origin = H * 0.9 - (H * 0.34 + skip * (rows.length - 1)) * min(1, q * 1.09);
  rows.forEach(([txt, amt], i) => {
    if (txt) caption(txt, W / 2, origin + i * skip, size * amt, amt < 1 ? '#fff1d7' : '#ffdf81');
  });
  c.restore();
}
function steam(x, y, t) {
  for (let j = 0; j < 5; j++) {
    const k = mod(t * 0.42 + j / 5, 1);
    c.save();
    c.globalAlpha = (1 - k) * 0.31;
    thread(
      x + sin(t * 2 + j) * 11,
      y - 60 * k,
      x - 27,
      y - 93 * k,
      x + 12,
      y - 116 * k,
      '#fff3de',
      3 + 7 * k,
    );
    c.restore();
  }
}
function kitchenLight(t, dim = 0) {
  c.fillStyle = 'rgba(20,18,42,' + dim + ')';
  c.fillRect(0, 0, 1600, 900);
  glow(897, 126, 356, '255,184,48', 0.26 + 0.02 * sin(t * 9));
  glow(1195, 544, 165, '255,124,39', 0.22 + 0.032 * cos(t * 5));
}
function birthdayCake(x, y, t, candle) {
  c.save();
  c.translate(x, y);
  oval(0, 0, 84, 20, '#241d20a8');
  oval(0, -5, 76, 17, '#d5e4d8', '#512626', 3.4);
  oval(0, -6, 69, 14, null, '#147082', 1.9);
  pen('M-55 -7L-55 -40H55V-7Q0 14 -55 -7Z', velour('#c5672e', '#783425', -34, -4, 44, -3), '#602a21', 3);
  thread(-54, -24, 0, -5, 54, -24, '#ffdfab', 5);
  oval(0, -40, 55, 13, '#f8d077', '#713721', 2.8);
  for (let i = -5; i <= 5; i++) {
    const r = 10 - 0.11 * i * i;
    oval(i * 10, -35 - i * i * 0.26, r, r * 0.76, '#ffeed1');
  }
  for (const s of [-1, 1]) {
    oval(32 * s, -47, 9, 8, '#bb2e19', '#74271d', 2);
    oval(32 * s - 3, -51, 2.5, 2, '#ffe5bf');
    thread(32 * s, -52, 32 * s, -58, 39 * s, -61, '#3b602b', 3);
  }
  if (candle) {
    line(0, -42, 0, -80, '#922819', 14);
    line(-2, -45, -2, -79, '#ffad54', 6);
    for (const h of [-53, -65, -77]) line(-5, h + 4, 5, h - 2, '#fdf6b9', 4);
    line(0, -80, 0, -88, '#302123', 3);
    glow(0, -96, 75, '255,152,28', 0.48 + 0.1 * cos(t * 7));
    oval(sin(t * 8) * 2, -94, 6, 12 + sin(t * 6) * 3, '#ffcc52');
    oval(0, -90, 3, 7, '#ffffdc');
  }
  c.restore();
}
function familyFrame(n, x, y, w, angle) {
  const sheet = art.album,
    sw = sheet.width / 3,
    sh = sheet.height / 3,
    h = (w * sh) / sw;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.shadowBlur = 24;
  c.shadowOffsetY = 12;
  c.shadowColor = '#190c1bdb';
  for (const [i, ink] of [
    [25, '#35191c'],
    [21, '#b6753b'],
    [16, '#623019'],
    [13, '#e9c581'],
    [4, '#543122'],
  ]) {
    c.fillStyle = ink;
    c.fillRect(-w / 2 - i, -h / 2 - i, w + 2 * i, h + 2 * i);
    c.shadowColor = 'transparent';
  }
  c.drawImage(sheet, (n % 3) * sw + 5, floor(n / 3) * sh + 5, sw - 10, sh - 10, -w / 2, -h / 2, w, h);
  for (const u of [-1, 1])
    for (const v of [-1, 1]) {
      oval((w / 2 + 17) * u, (h / 2 + 17) * v, 4, 4, '#ffe7a2', '#5f3526', 2);
    }
  const shine = c.createLinearGradient(-w * 0.57, -h / 3, w / 3, h / 2);
  shine.addColorStop(0, '#fff9cd63');
  shine.addColorStop(0.38, '#fff4e125');
  shine.addColorStop(0.39, '#fff4e100');
  c.fillStyle = shine;
  c.fillRect(-w / 2, -h / 2, w, h);
  c.restore();
}
function beforeSupper({ room, t, b, a, draw, p }) {
  backdrop('kitchen');
  if (room === 'mantel') {
    kitchenLight(t, 0.5);
    c.fillStyle = velour('#3d1d1a', '#8e482d', 0, 558, 0, 749);
    c.fillRect(0, 569, 1600, 331);
    for (const y of [574, 606, 632, 668, 792]) line(0, y, 1600, y, '#fda05262', 4);
    familyFrame(0, 365, 423, 327, -0.075);
    familyFrame(3, 1258, 426, 313, 0.067);
    familyFrame(b.picture, 808, 418, 466, -0.015);
    stageProp('watch', 587, 666, 166, false);
    glow(572, 596, 82, '255,185,34', 0.24);
    for (let i = 0; i < 27; i++) {
      const k = mod(i / 27 + t * 0.12, 1);
      oval(
        150 + 47 * i + sin(i * 23 + t) * 38,
        668 - k * 481,
        2.1,
        2.1,
        'rgba(255,227,146,' + 0.55 * sin(Math.PI * k) + ')',
      );
    }
    return;
  }
  kitchenLight(t, 0.09);
  const rain = S.story.choices.rain === 0,
    entering = a === 'arrive';
  const dad = entering || ['offerBench', 'stool', 'listen', 'tomorrow'].includes(a);
  const warm = rain || a === 'tomorrow';
  const paw = {};
  const enter = entering ? p : +dad;
  draw('Marta', 832, 681, 1.75, enter * 1.35 - 0.72, {
    plain: true,
    mood: warm ? 'joy' : 'worried',
    tilt: a === 'admit' ? 0.085 : -0.025,
    tail: 0.32,
  });
  if (dad) {
    const swing = entering ? sin(Math.PI * p) : 0;
    draw('Otto', 1719 - 508 * enter, 713, 1.82, -0.81, {
      walk: swing,
      mood: a === 'tomorrow' ? 'joy' : 'worried',
      reach: a === 'offerBench' ? 0.69 : 0.12,
      stretch: a === 'offerBench' ? 0.81 : 0.12,
      tilt: a === 'listen' ? -0.08 : 0,
    });
  }
  draw('Nyx', 463, 713, 1.89, 0.75, {
    plain: true,
    grip: paw,
    cradle: 0.37,
    stretch: 0.32 - 0.06 * enter,
    reach: -0.36,
    otherBend: 1.24,
    bend: 1.26,
    gaze: a === 'read' ? 1 : a === 'smile' ? 1 - p : 0,
    turn: 0.41 + 0.51 * enter,
    tilt: a === 'read' ? 0.073 : -0.012,
    mood: a === 'read' ? 'calm' : warm ? 'joy' : 'sad',
    control: () => {
      const x = paw.x - 43;
      if (rain) {
        c.save();
        c.translate(x - 7, paw.y - 36);
        c.rotate(-0.15);
        c.fillStyle = '#f8e5b7';
        c.fillRect(-54, -49, 108, 97);
        for (const v of [-38, -30, -22, -14]) {
          for (let j = 0; j < 3; j++) {
            const k = -43 + j * 29;
            thread(k, v, k + 14, v - 3, k + 19 + sin(j + v) * 7, v, '#9c6141', 2);
          }
        }
        c.restore();
      }
      evidenceProp(rain ? 'letter' : 'book', x, paw.y + 47, 129, false);
    },
  });
  glow(363, 255, 365, '255,197,83', 0.13);
}
function supperChair(x, floorY, s) {
  c.save();
  c.translate(x, floorY);
  c.scale(s, 1);
  oval(-12, -5, 124, 22, '#2518206b');
  const oak = velour('#945331', '#4e2422', -76, -172, 106, 2);
  for (const leg of [-81, 60]) {
    line(leg, -108, leg - 7, -5, '#391c25', 24);
    line(leg, -108, leg - 7, -5, '#864328', 17);
    line(leg - 5, -79, leg - 9, -13, '#bc733c', 3);
  }
  pen('M-109 -113L-121 -241Q-111 -281 20 -250L27 -114Z', oak, '#391c25', 6);
  pen('M-113 -235Q-98 -259 9 -238L8 -223Q-76 -241 -113 -219Z', '#c3814a', '#4d2724', 3);
  pen('M-113 -115Q-65 -131 85 -116L90 -88Q-12 -74 -113 -90Z', oak, '#391c25', 5);
  thread(-101, -104, 3, -96, 83, -103, '#ca874d', 4);
  c.restore();
}
function supperShot({ t, a, q, p, draw, room, f, b }) {
  backdrop('kitchen');
  const opening = f.id === 'opening',
    fight = room === 'fight',
    laugh = a === 'laugh',
    cold = fight || a === 'listen';
  kitchenLight(t, cold ? 0.34 : 0);
  if (room === 'gift') {
    const pass = a === 'pass' ? p : a === 'kept' ? 1 : 0;
    const take = steady(pass / 0.48),
      release = steady((pass - 0.53) / 0.47);
    const offer = (a === 'offer' ? p : 1) * (1 - release);
    const left = 589 + 72 * take - 48 * release,
      right = 1034 - 72 * take + 62 * release;
    const child = {},
      father = {};
    draw('Nyx', left, 721, 1.74, 0.75, {
      mood: 'joy',
      child: true,
      grip: child,
      reach: take * 0.85 - 0.56 * release,
      stretch: take * 1.04 - 0.62 * release,
      lean: 0.045 * take,
    });
    draw('Otto', right, 721, 2, -0.73, {
      mood: 'joy',
      stretch: offer * 0.84,
      reach: 0.82 * offer,
      grip: father,
      lean: -0.065 * offer,
      tilt: 0.082 * release,
    });
    const give = steady((pass - 0.45) / 0.1);
    const wx = dissolve(father.x, child.x, give),
      wy = dissolve(father.y, child.y, give);
    stageProp('watch', wx + 9, wy + 79, 90, false);
    glow(wx, wy + 43, 84, '255,186,42', 0.21);
    return;
  }
  if (room === 'reunion') {
    draw('Pearl', 502, 628, 1.4, 0.5, { mood: a === 'shy' ? 'worried' : laugh ? 'laugh' : 'joy' });
    draw('Marta', 823, 672, 1.66, -0.26, { mood: bellMood(a), plain: true });
    draw('Otto', 1130, 756, 1.83, -0.63, {
      mood: bellMood(a),
      stretch: a === 'key' ? 0.84 : 0,
      reach: a === 'key' ? 0.9 : 0,
    });
    draw('Nyx', 273, 754, 1.72, 0.72, { mood: bellMood(a), plain: true });
    stageProp('table', 755, 978, 681);
    steam(741, 557, t);
    if (
      S.story.choices.birthday != null &&
      f.beats.slice(0, f.index + 1).some((b) => b.action === 'birthday')
    )
      birthdayCake(722, 703, t, S.story.choices.birthday === 0);
    if (a === 'key') pic('n12', 942, 634, 68);
    return;
  }
  const child = opening && !fight;
  const tension = ['sorry', 'angry', 'miss', 'nod', 'hands'].includes(a);
  const together = a === 'hands',
    join = together ? steady(q / 0.57) : 0,
    meet = together ? steady((q - 0.12) / 0.51) : 0,
    lift = Math.sin(Math.PI * meet),
    across = [],
    paws = [];
  const reach = a === 'reach' ? 0.95 : 0;
  const nyx = 431 + (fight ? 16 : 0) - (a === 'exit' ? p * 654 : 0) + 43 * meet;
  const otto = 1126 - 39 * meet;
  const seated = a !== 'exit';
  supperChair(427, 789, 1);
  supperChair(1129, 781, -1);
  const concern = fight
    ? 'worried'
    : tension
      ? a === 'miss' || a === 'hands'
        ? 'cry'
        : 'sad'
      : cold
        ? 'worried'
        : laugh
          ? 'laugh'
          : 'joy';
  draw('Marta', 787, 650 + join * 20, 1.91, -0.33, {
    mood: concern,
    plain: true,
    stretch: reach,
    reach: reach,
    tilt: (reach + join) * 0.09,
    handle: together && { x: 710 - 93 * join, y: 582 - 23 * join - 62 * sin(join * Math.PI), over: across },
    otherHandle: together && {
      x: 865 + 96 * join,
      y: 582 - 26 * join - 58 * sin(join * Math.PI),
      over: across,
    },
  });
  draw('Otto', otto, 727, 1.92, a === 'listen' ? -0.65 + 1.54 * p : -0.64, {
    seated: true,
    mood: fight ? 'angry' : concern,
    tail: cold ? 0.2 : 1,
    tilt: a === 'nod' ? 0.17 * sin(q * TAU) : 0,
    closed: a === 'nod' && q < 0.55,
    stretch: a === 'warning' ? 0.86 : 0,
    reach: a === 'warning' ? 0.83 : 0,
    lean: -0.1 * meet,
    handle: together && { x: 1049 - 68 * meet, y: 658 - 83 * meet - 43 * lift, over: paws },
  });
  draw('Nyx', nyx, seated ? 736 : 760, child ? 1.6 : 1.76, a === 'exit' ? -0.84 : 0.72, {
    seated,
    child,
    walk: a === 'exit' ? 1 : 0,
    mood: fight || a === 'angry' ? 'angry' : concern,
    tail: cold ? 0.15 : 1,
    stretch: a === 'plead' ? 0.8 : 0,
    reach: a === 'plead' ? 0.59 : 0,
    lean: 0.11 * meet,
    handle: together && { x: 501 + 98 * meet, y: 673 - 95 * meet - 44 * lift, over: paws },
    plain: true,
  });
  if (['static', 'radio', 'listen'].includes(a)) {
    glow(1434, 247, 173, '255,194,83', 0.16 + 0.1 * sin(t * 19));
    for (let i = 0; i < 3; i++) {
      const u = mod(i / 3 + t * 1.32, 1);
      thread(
        1368 - 83 * u,
        229 - 37 * u,
        1322 - 92 * u,
        268,
        1368 - 85 * u,
        302 + 36 * u,
        'rgba(255,234,174,' + (0.62 - 0.6 * u) + ')',
        4,
      );
    }
  }
  stageProp('table', 767, 990, 599);
  steam(757, 619, t);
  glow(921, 597, 139, '255,179,38', 0.25 + sin(9 * t) * 0.04);
  for (const drawPaw of paws) drawPaw();
  for (const drawPaw of across) drawPaw();
}
const bellMood = (a) => (a === 'laugh' ? 'laugh' : a === 'plan' ? 'calm' : 'joy');

function yardShot({ t, a, q, p, draw, room }) {
  backdrop();
  if (room === 'years') {
    if (a === 'shutters') {
      c.save();
      c.translate(414, 192);
      c.fillStyle = '#231318';
      c.fillRect(0, 0, 659, 362);
      for (let j = 0; j < 16; j++) {
        const x = j * 42;
        c.fillStyle = j % 2 ? '#754e3a' : '#664633';
        c.fillRect(x, 0, 41, 372);
        line(x + 4, 2, x + 6, 338, '#9e6c43', 2);
      }
      c.fillStyle = '#412736';
      c.fillRect(-9, -42, 686, 102);
      caption('B A K E R Y', 332, 25, 51);
      c.fillStyle = '#231620';
      c.fillRect(99, 71, 451, 248);
      for (let i = 0; i < 4; i++) {
        const x = 124 + i * 119;
        c.fillStyle = '#ffbc6b';
        c.fillRect(x, 86, 67, 213);
        glow(x + 32, 191, 61, '255,182,64', 0.68);
      }
      for (let i = 0; i < 8; i++) {
        const y = 71 + i * 31 - 250 * (1 - p);
        if (y < 67) continue;
        c.fillStyle = '#4d3233';
        c.fillRect(95, y, 466, 32);
        line(95, y, 556, y, '#927259', 3.8);
      }
      if (q > 0.62) caption('CLOSED', 322, 219, 51);
      c.restore();
      draw('Marta', 762 - 510 * p, 693, 1.16, -0.68, { mood: 'worried', walk: 1, plain: true });
      if (q > 0.68) daylight(t, 'snow', steady((q - 0.68) * 3.2));
    } else if (a === 'uniform') {
      draw('Marta', 642, 622, 1.39, 0.54, { mood: 'tired', stretch: 0.73, reach: 0.7 });
      stageProp('medicine', 766, 575, 121, false);
      draw('Otto', 886 + 507 * p, 655, 1.44, 0.74, { mood: 'worried', walk: 1, tail: 0.3 });
      daylight(t, 'rain', 0.64);
    } else {
      for (let j = 0; j < 3; j++) {
        const x = 453 + j * 383,
          y = 341;
        if (a === 'poster' && p < j * 0.23) continue;
        c.save();
        c.translate(x, y);
        c.rotate((j - 1) * 0.1);
        line(0, 60, 0, 229, '#41291c', 20);
        pen('M-81 -92H81V113H-77Z', '#dac396', '#64361d', 5);
        c.fillStyle = '#952d26';
        c.fillRect(-69, -82, 138, 181);
        c.save();
        c.beginPath();
        c.rect(-61, -73, 122, 108);
        c.clip();
        whiskersSprite('pose', 0, 0, 139, 207, -1);
        c.restore();
        caption('JOIN', 0, 78, 36);
        c.restore();
      }
      if (a === 'march') {
        for (let j = 0; j < 8; j++)
          draw('Fritz', 1630 - 2210 * q + j * 162, 674 + 44 * (j % 2), 0.95, -0.85, {
            walk: 1,
            phase: j * 0.35,
            mood: 'tired',
          });
        daylight(t, 'dusk');
      }
    }
    return;
  }
  if (room === 'road') {
    const arm = a === 'rain' ? 1 : 0;
    if (arm) {
      const size = 0.49 + 0.85 * p;
      draw('Nyx', 751 - 721 * p, 401 + p * 462, size, -0.76, { mood: 'cry', tail: 0.15, walk: 1 });
    }
    daylight(t, 'rain');
    glow(732, 217, 98, '255,171,40', 0.83);
    return;
  }
  if (room === 'garage') {
    const w = a === 'wobble',
      crash = a === 'crash',
      k = w ? 0 : crash ? p : 1;
    stageProp('bench', 213, 462, 258);
    c.save();
    c.translate(386, 628);
    c.rotate(w ? 0.064 * sin(t * 9) : -0.39 * k);
    stageProp('cycle', 0, 0, 414);
    c.restore();
    draw('Pearl', 681 - 48 * k, 647 + 72 * k, 1.41, -0.76, {
      lean: w ? -0.13 : clamp(0.22 * k, 0, 0.29),
      reach: w ? 0.78 : 0.4,
      stretch: w ? 0.31 : 1.29,
      mood: w ? 'worried' : crash ? 'sad' : 'laugh',
      plain: true,
    });
    if (crash)
      for (let j = 0; j < 18; j++)
        oval(420 + j * 16, 623 - j * 3 - p * 73, 15 + p * 50, 24 + p * 19, '#b9a18955');
    daylight(t, 'dusk', 0.4);
    return;
  }
  stageProp('cycle', 295, 518, 204);
  daylight(t, 'dusk', a === 'sunset' ? p : 1);
  const light = a === 'sunset' ? steady((q - 0.47) * 2.5) : 1;
  glow(731, 217, 107, '255,176,32', light);
  glow(731, 217, 20, '255,252,175', light);
  for (const x of [580, 872, 653]) glow(x, x === 653 ? 141 : 267, 64, '255,192,71', light * 0.58);
  for (let i = 0; i < 44; i++)
    oval(i * 37 + 22 * sin(t + i), 650 + 150 * sin(t * 0.7 + i * 32), 2, 2, '#ffe892b2');
}
function wardShot({ t, a, p, draw, room }) {
  backdrop('hospital');
  const joined = room === 'clinic',
    intro = ['treat', 'footsteps', 'tray', 'silence'].includes(a);
  const embrace = a === 'embrace' || a === 'hold',
    leaving = a === 'release';
  const m = a === 'approach' ? p : embrace ? 1 : leaving ? 1 - 0.67 * p : !intro ? 0.33 : 0;
  const x = 1024 - 214 * m,
    nyx = a === 'footsteps' ? -156 + 652 * p : 496 + 91 * m;
  draw('Fritz', 1257, 520, 0.93, -0.35, { mood: 'sleep', plain: true, lean: 0.81, air: true });
  stageProp('bed', 1242, 714, 415);
  if (!joined) {
    const facing =
      a === 'treat'
        ? 0.66
        : a === 'footsteps'
          ? 0.66 - 1.48 * p
          : a === 'look'
            ? -1 + 1.76 * p
            : a === 'stay'
              ? 0.76
              : -0.82;
    if (a !== 'treat')
      draw('Nyx', nyx, 752, 1.72, 0.73, {
        tail: 0.25,
        walk: a === 'footsteps' ? 1 : a === 'approach' ? 0.46 : 0,
        mood: embrace || leaving ? 'cry' : 'sad',
        stretch: m * 0.49,
        reach: 0.88 * m,
        closed: a === 'embrace',
        lean: m * 0.07,
        tilt: 0.11 * m,
        cradle: steady((m - 0.42) / 0.58),
      });
    // Forearm extends across Nyx, with the shoulder tucked under the collar.
    const clasp = steady((m - 0.63) / 0.37);
    draw('Marta', x, 770, 1.95, facing, {
      walk: ['approach', 'release'].includes(a) ? 0.71 : 0,
      tail: 0.38,
      lean: -0.085 * m,
      mood: intro ? 'worried' : ['look', 'stay'].includes(a) ? 'sad' : 'cry',
      reach: 0.57 * m + 0.25 * clasp,
      stretch: intro ? 0.8 : 0.67 * m + 0.19 * clasp,
      bend: 1 - 2 * clasp,
      closed: a === 'embrace',
      tilt: -0.13 * clasp,
    });
    const fall = a === 'tray' ? min(1, p * 2.1) : ['treat', 'footsteps'].includes(a) ? 0 : 1;
    c.save();
    c.translate(1110 + fall * 27, 589 + fall * 187);
    c.rotate(-0.49 * sin(PI * fall));
    oval(0, 0, 91, 13, '#8199a8', '#263a4f', 3);
    for (let j = -1; j < 2; j++) {
      c.save();
      c.translate(j * (26 + fall * 71), -6);
      c.rotate(1.61 * j * fall);
      c.fillStyle = j ? '#baa278' : '#dde1e1';
      c.fillRect(-8, -29, 17, 29);
      c.fillStyle = '#382833';
      c.fillRect(-7, -32, 15, 6);
      c.restore();
    }
    c.restore();
  } else {
    const before = ['orders', 'still'].includes(a),
      strip = a === 'remove' ? p : before ? 0 : 1;
    const reach = a === 'hands' || a === 'help';
    if (before || a === 'remove')
      draw('Fritz', 257 - 433 * strip, 715, 1.69, 0.72, { mood: 'angry', walk: strip > 0 ? 1 : 0 });
    draw('Nyx', 474 + (reach ? 108 : 0), 759, 1.68, 0.79, {
      mood: 'sad',
      reach: reach ? 0.99 : 0,
      stretch: reach ? 0.7 : 0,
    });
    draw('Marta', 856, 758, 1.83, reach ? -0.72 : 0.59, { mood: 'worried', reach: 0.83, stretch: 0.68 });
    const put = a === 'putdown' ? p : ['regret', 'hands', 'help'].includes(a) ? 1 : 0;
    stageProp('bench', 1137, 888, 332);
    c.save();
    c.translate(941 + 116 * strip, 613 - 52 * strip + put * 121);
    c.rotate(strip * 0.56);
    c.fillStyle = '#932e31';
    c.fillRect(-28, -12, 56, 34);
    c.fillStyle = '#ffe6bf';
    c.fillRect(-28, 2, 56, 8);
    c.restore();
  }
  glow(1528, 183, 168, '255,83,28', 0.37 + 0.04 * sin(t * 6));
}

function signalLever(x, y, k) {
  c.save();
  c.translate(x, y);
  pen(
    'M-119 12L-111 -36L-85 -44L-83 -93Q-47 -181 57 -144L85 -107L90 -39L105 -31L120 16Z',
    velour('#347579', '#193139', 0, -121, 28, -7),
    feltInk,
    5,
  );
  c.fillStyle = '#0e1924';
  c.fillRect(-111, -34, 222, 43);
  for (let j = -4; j <= 4; j++) line(j * 23 - 10, 5, j * 23 + 5, -28, '#daa545', 12);
  thread(-76, -102, -12, -182, 72, -105, '#f6c470', 7);
  for (let j = -4; j <= 4; j++) line(17 * j, -135 + j * j * 2, 17 * j, -123 + j * j * 2, '#f6d491', 2.4);
  c.save();
  c.translate(0, -73);
  c.rotate(dissolve(-0.64, 0.63, k));
  line(0, -8, 0, -141, '#261a23', 26);
  line(0, -8, 0, -141, '#b08149', 19);
  line(-5, -17, -5, -139, '#ffde96', 5);
  oval(0, -151, 27, 25, polish(0, -151, 28, '#ffd96d', '#b6361c', '#5a1f22'), feltInk, 4);
  c.restore();
  oval(0, -73, 36, 35, '#ad773c', '#43282a', 5);
  oval(0, -73, 22, 21, '#53352f', '#dfaf67', 6);
  c.restore();
}
function towerShot({ room, a, t, q, p, draw, f, b }) {
  const cab = room === 'cab',
    office = room === 'office';
  if (cab) expressWalls(3, t);
  else backdrop('tower');
  if (cab) {
    const together = a === 'together',
      pull = a === 'pull',
      watch = ['watch', 'see', 'answer', 'cry', 'point'].includes(a);
    const m = pull ? p : together ? 1 : 0;
    const right = pull ? 979 + 142 * m : together ? 1121 : 1052;
    const nx = together ? 698 : 522;
    const grip = {};
    draw('Nyx', nx, 755, 1.8, 0.71, {
      mood: together ? 'joy' : 'worried',
      grip,
      reach: watch ? 0.87 : 0,
      stretch: watch ? 0.89 : 0,
      closed: together && q < 0.4,
    });
    if (watch) stageProp('watch', grip.x + 8, grip.y + 84, 95, false);
    const leverAngle = dissolve(-0.64, 0.63, m);
    draw('Otto', right, 733, 1.98, together ? -0.3 : -0.63, {
      mood: together ? 'joy' : ['cry', 'point', 'pull'].includes(a) ? 'cry' : 'worried',
      lean: pull ? -0.046 - 0.04 * sin(m * PI) : 0,
      tail: 0.46,
      bend: pull ? -1 : 1,
      handle: pull ? { x: 913 + sin(leverAngle) * 151, y: 720 - cos(leverAngle) * 151 } : null,
      control: () => signalLever(913, 793, m),
    });
    const col = m > 0.79 ? '122,252,153' : '255,111,64';
    oval(846, 724, 13, 13, '#19242f', '#aa8451', 3);
    oval(846, 724, 9, 9, 'rgb(' + col + ')');
    glow(846, 724, 49, col, 0.65);
  } else {
    const threat = a === 'draw' ? p : a === 'lower' ? 1 - p : 0,
      slam = a === 'desk' ? sin(q * PI) : 0;
    const open = a === 'door' ? p : a === 'escape' ? 1 : 0;
    if (open) {
      c.fillStyle = '#1d1920';
      c.fillRect(86, 185, 263, 499);
      c.fillStyle = '#939aa1';
      c.fillRect(95, 194, 241 * open, 480);
      glow(137, 496, 237, '255,237,163', open * 0.42);
    }
    draw('Nyx', 514, 739, 1.77, 0.73, {
      mood: office ? 'angry' : a === 'plead' ? 'cry' : 'worried',
      tail: 0.42,
    });
    if (office) officerDialogue(t, b, q);
    else
      draw('Otto', 1031, 736, 1.99, -0.73, {
        reach: threat + 0.4 * slam,
        stretch: threat + 0.99 * slam,
        tilt: a === 'plead' ? 0.12 : 0,
        mood: ['protest', 'strike', 'desk'].includes(a) ? 'angry' : a === 'escape' ? 'sad' : 'worried',
      });
    if (threat) {
      c.save();
      c.translate(944 - 85 * threat, 652 - 104 * threat);
      c.rotate(-1.15 * (1 - threat));
      pen(
        'M-84 -21H17V-1H12L24 31L3 34L-7 2L-22 2L-23 -3H-84Z',
        velour('#959598', '#2c2e39', 0, -23, 0, 4),
        feltInk,
        4,
      );
      line(-76, -14, -12, -14, '#9b9ea5', 4);
      c.restore();
    }
    const drop = a === 'strike' ? 7 * sin(q * 14) * max(0, 1 - 5 * q) : 0;
    stageProp('bench', 873, 904 + drop, 375);
    const alert = ['alarm', 'door', 'escape', 'flash'].includes(a);
    if (alert) {
      c.fillStyle = 'rgba(184,33,22,' + (0.085 + 0.083 * sin(t * 10)) + ')';
      c.fillRect(0, 0, 1600, 900);
      glow(1230, 453, 294, '255,54,28', 0.56 + 0.34 * sin(t * 10));
    }
  }
  glow(1066, 81, 216, '255,156,54', 0.27 + 0.04 * cos(t * 7));
}
function rollingWheel(x, y, r, t) {
  c.save();
  c.translate(x, y);
  if (r > 48) {
    c.scale(r / 100, r / 100);
    const gold = velour('#ffe9a1', '#693024', -36, -104, 48, 94);
    gold.addColorStop(0.32, '#b6703c');
    gold.addColorStop(0.57, '#ffcd79');
    oval(0, 5, 105, 105, '#150d19b3');
    oval(0, 0, 100, 100, polish(0, 0, 104, '#773f2c', '#292028', '#150f1c'), gold, 6);
    c.save();
    c.rotate(t);
    for (let j = 0; j < 10; j++) {
      c.rotate(TAU / 10);
      pen(
        'M15 -14Q32 -5 79 -10L86 -18L86 14L79 10Q35 4 15 15Z',
        velour('#f9b760', '#773323', 0, -13, 1, 6),
        '#481f17',
        2,
      );
      line(21, -5, 79, -6, '#fcd783', 2);
      oval(0, -90, 3.5, 3.5, '#efae63', '#1b1316', 1.5);
    }
    c.restore();
    oval(0, 0, 81, 81, null, gold, 6);
    oval(0, 0, 68, 68, null, '#bc702e85', 1.8);
    oval(0, 0, 30, 30, gold, '#33191b', 3);
    oval(0, 0, 21, 21, '#593022', '#f9ce86', 3.6);
    oval(0, 0, 15, 15, polish(0, 0, 16, '#fff2b5', '#c4783a', '#753320'));
    const u = 58 * cos(t),
      v = 58 * sin(t);
    line(-182, v * 0.21, u, v, '#291b22', 21);
    line(-182, v * 0.21, u, v, gold, 14);
    line(-182, v * 0.21 - 4, u, v - 4, '#e7d6bc', 3);
    oval(u, v, 15, 15, gold, '#2e1722', 2.6);
    oval(u, v, 6, 6, '#7e482d');
    c.restore();
    return;
  }
  c.rotate(t);
  oval(0, 0, r, r, '#151d28', '#151526', 5);
  for (let j = 0; j < 9; j++) {
    c.rotate(TAU / 9);
    line(0, 0, r * 0.88, 0, '#ad6636', r * 0.16);
  }
  oval(0, 0, r * 0.89, r * 0.89, null, '#d2ae77', r * 0.13);
  oval(0, 0, r * 0.27, r * 0.27, '#d4ae6d', '#413235', 2);
  c.restore();
}
function steamTrain(x, y, scale, t, carriages = 2) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  for (let k = 0; k < carriages; k++) {
    const l = -577 - k * 325;
    line(l + 315, -35, l + 355, -35, '#271c23', 14);
    c.fillStyle = velour('#397776', '#1a2c3c', 0, -177, 0, -14);
    c.fillRect(l, -148, 307, 109);
    c.fillStyle = '#161825';
    c.fillRect(l - 5, -159, 319, 16);
    line(l, -144, l + 305, -144, '#e0a74e', 5);
    line(l, -74, l + 306, -74, '#bf8c56', 4);
    for (let i = 0; i < 7; i++) {
      c.fillStyle = velour('#ffbf57', '#ffeabe', 1, -134, 0, -91);
      c.fillRect(l + 16 + 41 * i, -128, 27, 41);
      oval(l + 29 + 41 * i, -96, 8, 8, '#5b3934');
    }
    for (const i of [38, 88, 219, 269]) rollingWheel(l + i, -23, 20, t * 1.9);
  }
  pen(
    'M-238 -41V-187L-261 -189L-250 -208H-91L-77 -184H-99V-53Z',
    velour('#276065', '#172333', 0, -179, 0, -46),
    feltInk,
    5,
  );
  c.fillStyle = '#fbc56e';
  c.fillRect(-219, -168, 92, 58);
  line(-172, -168, -172, -111, '#2b2e34', 6);
  pen(
    'M-106 -62L-104 -144H60Q102 -139 96 -69L77 -51Z',
    velour('#597676', '#1b2434', 0, -153, 0, -85),
    feltInk,
    5,
  );
  for (const j of [-88, -40, 34, 68]) line(j, -137, j, -67, '#d39d59', 6);
  pen('M-8 -140L-12 -182L-24 -197L-24 -210H22V-196L13 -180L10 -140Z', '#212c36', feltInk, 5);
  line(-19, -202, 16, -202, '#eca64a', 5);
  pen('M-257 -74H117L106 -40H-257Z', '#782e2b', feltInk, 5);
  line(-254, -68, 114, -68, '#f5b15d', 4);
  oval(99, -107, 14, 21, '#fff7bb', '#614225', 5);
  glow(110, -108, 141, '255,216,111', 0.75);
  for (const dx of [-191, -108, -25]) rollingWheel(dx, -42, 40, t);
  rollingWheel(56, -25, 22, t * 1.72);
  line(-191 + 16 * cos(t), -42 + 16 * sin(t), 1 + 16 * cos(t), -42 + 16 * sin(t), '#dfc69a', 11);
  for (let j = 0; j < 15; j++) {
    const u = mod(t * 0.077 + j / 15, 1);
    oval(
      -u * 454,
      -219 - 98 * u + sin(24 * u) * 18 * u,
      16 + 69 * u,
      18 + 31 * u,
      'rgba(230,226,205,' + 0.67 * (1 - u) + ')',
    );
  }
  c.restore();
}
function trainShot({ t, a, p, q }) {
  backdrop('alps');
  if (a === 'mountains') {
    for (let j = 0; j < 48; j++) line(j * 35, 631 - j * 4, j * 35 + 3, 654 - j * 4, '#49373b', 13);
    for (let i = 0; i < 2; i++) line(0, 631 + 16 * i, 1630, 445 + 16 * i, '#1d2b39', 6);
    const x = 260 + 1661 * p;
    c.save();
    c.translate(x, 645 - x * 0.114);
    c.rotate(-0.113);
    steamTrain(0, 0, 0.65 - p * 0.41, t * 9.7, 4);
    c.restore();
  } else {
    // Brass points swing under the wheel. Only the selected branch lights.
    const u = a === 'switch' ? p : 1;
    for (let j = 0; j < 49; j++) {
      const x = j * 34,
        h = max(0, (x - 699) * 0.24);
      line(x, 646, x, 711, '#624133', 14);
      if (x > 700) line(x, 646 - h, x + 9, 711 - h, '#704933', 14);
    }
    for (const y of [658, 698]) {
      line(0, y, 1600, y, '#2b2832', 12);
      line(0, y - 2, 1600, y - 2, '#9594a4', 5);
      line(700, y, 1600, y - 216, '#1b2834', 13);
      line(700, y - 2, 1600, y - 218, '#b3af98', 5);
      line(688, y, 970, y - 65 * u, '#f4c268', 11);
    }
    const x = a === 'switch' ? 191 : 191 + 1451 * q;
    c.save();
    c.translate(x, 685 - max(0, x - 793) * 0.24);
    c.rotate(-0.235 * steady((x - 669) / 245));
    steamTrain(0, 0, 1.28, t * 7.8);
    c.restore();
    line(776, 510, 776, 697, '#38272d', 14);
    oval(776, 514, 22, 22, u > 0.5 ? '#66fcac' : '#ff7358', feltInk, 7);
    glow(776, 514, 83, u > 0.5 ? '107,250,164' : '255,57,30', 0.61);
  }
  daylight(t, 'snow', 0.33);
}

function paperShot({ room, t, a, b, f, q }) {
  const desk = room === 'desk';
  backdrop(desk ? 'tower' : 'kitchen');
  c.fillStyle = '#19152491';
  c.fillRect(0, 0, 1600, 900);
  stageProp('bench', 810, 1550, 1720, false);
  c.save();
  c.translate(786, 432);
  c.rotate((desk ? 0.041 : -0.046) + 0.013 * sin(t * 0.7));
  c.shadowColor = '#160e19be';
  c.shadowBlur = 26;
  for (let i = 0; i < (desk ? 6 : 1); i++) {
    c.save();
    c.rotate(sin(i) * 0.122);
    c.fillStyle = i % 2 ? '#dfbf98' : '#cfac84';
    c.fillRect(-352, -270, 716, 524);
    c.restore();
  }
  c.shadowBlur = 0;
  c.fillStyle = velour('#ffedc8', '#d9bb88', -213, -247, 323, 305);
  c.fillRect(-356, -270, 712, 528);
  c.strokeStyle = '#997b523f';
  c.lineWidth = 1.7;
  c.strokeRect(-340, -254, 680, 496);
  line(-355, -11, 352, -11, '#a57d4445', 1.8);
  c.textAlign = 'left';
  c.fillStyle = '#422823';
  if (a === 'schedule') {
    c.font = 'bold 25px Georgia';
    c.fillText('MILITARY RAILWAY     /     1943', -278, -173);
    c.font = '22px Consolas, monospace';
    const rows = [
      '06:05     INDUSTRIAL    043    08:55',
      '08:16     HAMBURG       191    11:07',
      '17:40     FIELD WARD    417    22:09',
      '18:22     HAMBURG       042    23:14',
    ];
    rows.forEach((txt, i) => {
      c.fillText(txt, -271, -99 + 79 * i);
      line(-277, -85 + i * 79, 282, -85 + i * 79, '#492b2570', 1.6);
    });
    c.beginPath();
    c.ellipse(165, 50, 93, 35, -0.12, 0, TAU * min(1, 0.42 + q));
    c.strokeStyle = '#a13129';
    c.lineWidth = 5.4;
    c.stroke();
  } else {
    c.font = 'italic 30px Georgia';
    const lines = desk
      ? [b.text || 'Dear Nyx,']
      : [
          'My little Nyx,',
          'Your father says I shouldn’t write to you',
          'anymore. He believes you have made',
          'your choice.',
          '',
          'I still leave the porch light on.',
          'Wherever you are, please be safe.',
          'Love, Mama.',
        ];
    if (desk) {
      let row = '',
        j = 0;
      for (const w of lines[0].split(' ')) {
        if (c.measureText(row + w).width > 524) {
          c.fillText(row, -264, -145 + j++ * 51);
          row = '';
        }
        row += w + ' ';
      }
      c.fillText(row, -264, -145 + j * 51);
      c.fillText('Papa', 146, 166);
    } else lines.forEach((txt, i) => c.fillText(txt, i === 7 ? 83 : -279, -190 + 54 * i));
    if (a === 'lamp') glow(157, 79, 216, '255,201,62', 0.19);
    c.save();
    c.translate(249, -172);
    pen('M-13 -5L-5 -23H9L16 -5Z M-11 -4V21H12V-4 M-17 24H18', null, '#ab3d2c', 3);
    oval(1, 9, 5, 8, '#b64425');
    c.restore();
  }
  c.restore();
  stageProp('watch', 387, 716, 184, false);
  glow(379, 608, 187, '255,189,67', 0.16);
}
function campShot({ room, t, a, p, draw, f, b }) {
  const plans = room === 'plans',
    group = room === 'briefing';
  backdrop(plans ? 'tower' : 'porch');
  if (!plans) {
    daylight(t, 'dusk', group ? 0.89 : 0.42);
    // Orchard Camp shares the farmhouse landscape, with the canvas tents
    // standing on the other side of the lane.
    pic('b6', 1219, 502, 374);
    pic('b6', 317, 524, 451);
    stageProp('bench', 780, 665, 371);
  }
  if (group) {
    const who = friendNames.includes(b.who) ? b.who : 'Saffron';
    draw('Nyx', 522, 732, 1.61, 0.71, { mood: 'worried' });
    draw(who, 1021, 731, 1.95, -0.73, {
      mood: a === 'Pearl' ? 'joy' : 'calm',
      reach: 0.46,
      stretch: 0.81,
      lean: 0.04 * sin(t * 3),
    });
    stageProp('medicine', 842, 760, 139);
    glow(812, 671, 162, '255,174,43', 0.26 + 0.054 * sin(6 * t));
  } else {
    const first = a === 'post' || a === 'camp',
      hold = a === 'hand' ? p : first ? 0 : 1;
    draw('Nyx', 480, 777, 1.87, 0.72, {
      mood: a === 'hope' ? 'joy' : a === 'wait' ? 'cry' : 'worried',
      tail: 0.52,
      stretch: 0.87 * hold,
      reach: 0.81 * hold,
    });
    const walk = a === 'camp' ? p : 1;
    draw(plans ? 'Cinder' : 'Pearl', 1095 + 674 * (1 - walk), 745, 1.81, -0.69, {
      walk: walk < 1 ? 1 : 0,
      mood: first ? 'joy' : 'worried',
      stretch: 0.83 * (1 - hold),
      reach: 0.9 * (1 - hold),
    });
    if (a !== 'camp') {
      c.save();
      c.translate(947 - 322 * hold, 594);
      c.rotate(0.13 - 0.31 * hold);
      c.fillStyle = '#ffe4b3';
      c.fillRect(-78, -49, 156, 98);
      line(-75, -47, 0, 10, '#996130', 3);
      line(0, 10, 77, -47, '#996130', 3);
      oval(0, 12, 14, 14, '#a42d28', '#571f23', 2);
      c.restore();
    }
    if (a === 'note') {
      c.fillStyle = '#ffe7b5';
      c.fillRect(319, 300, 962, 246);
      c.font = 'italic 43px Georgia';
      c.fillStyle = '#732b25';
      c.textAlign = 'center';
      c.fillText('Find the red lanterns.', 800, 395);
      c.fillText('Trust the nurses.', 800, 469);
    }
  }
}

function surrenderShot({ t, q, draw }) {
  c.drawImage(art['central-berlin'], 0, 0, 1600, 900);
  c.fillStyle = '#291c37b0';
  c.fillRect(0, 0, 1600, 900);
  const n = q < 0.25 ? 0 : q < 0.32 ? 1 : q < 0.38 ? 2 : q < 0.46 ? 3 : q < 0.56 ? 4 : 5;
  const hit = steady((q - 0.3) / 0.18);
  glow(928, 491, 394, '255,159,78', 0.28);
  oval(942, 727, 182, 24, '#1c0f219b');
  whiskersSprite('fall', n, 945, 737, 480, -1);
  draw('Nyx', 524, 740, 1.47, 0.79, { mood: q < 0.5 ? 'angry' : 'calm', tail: 0.27 });
  if (hit > 0 && hit < 1) glow(922, 716, 195, '255,223,172', 0.29 * sin(PI * hit), 0.23);
  daylight(t, 'summer', 0.47);
}
function reunionShot({ t, a, q, p, draw }) {
  c.drawImage(art['central-berlin'], 0, 0, 1600, 900);
  const early = ['silent', 'hear', 'clock'].includes(a);
  const run = a === 'run' ? p : early ? 0 : 1;
  const reach = a === 'reach' ? p : ['hold', 'home', 'family', 'victory'].includes(a) ? 1 : 0;
  const echo = sin(t * 1.7) * 1.6;
  const meet = steady((run - 0.74) / 0.26);
  const hug = a === 'embrace' ? sin(q * PI) : 0;
  const join = a === 'family' ? p : a === 'victory' ? 1 : 0;
  const joy = a === 'victory' && q > 0.1;
  const coming = run > 0 && run < 1;
  // Steam disperses over the platform. The light catches a few petals
  // drifting across the square after the last shot.
  c.save();
  for (let i = 0; i < 11; ++i) {
    const drift = mod(0.16 * t + i * 0.112, 1);
    glow(
      126 + drift * 98 + 14 * cos(3 * i + t),
      391 - drift * 145,
      31 + drift * 64,
      '255,222,178',
      0.34 * (1 - drift),
    );
  }
  c.restore();
  const pearl = 1060 + 255 * run - 69 * join;
  draw('Pearl', pearl, 719 + 14 * join, 1.5, -0.81, {
    walk: coming || (join > 0 && join < 1) ? 0.78 : 0,
    tail: 0.43,
    mood: join > 0.4 ? 'joy' : 'calm',
    tilt: -0.05 * join,
    lean: -0.04 * join,
  });
  const mother = { x: 233 + 291 * run + 27 * hug, y: 576 + 170 * run, s: 0.81 + 0.92 * run };
  const father = {
    x: 952 + 151 * run - 87 * reach,
    y: 538 + 114 * run + 95 * reach,
    s: 0.68 + 0.53 * run + 0.52 * reach,
  };
  const left = { x: 644 + 12 * hug, y: 636 - 19 * hug + echo };
  const right = { x: 893, y: 636 + echo };
  if (run > 0) {
    c.save();
    c.globalAlpha = steady(run * 6);
    draw('Otto', father.x, father.y, father.s, -0.83, {
      walk: coming ? 0.58 : reach > 0 && reach < 1 ? 0.84 : 0,
      tail: 0.46,
      mood: joy ? 'joy' : reach > 0.74 ? 'cry' : 'worried',
      gaze: reach > 0.65 ? 0.1 : 0.37,
      tilt: -0.068 * reach,
      handle: {
        x: dissolve(father.x - 37 * father.s, right.x + 10, reach),
        y: dissolve(father.y - 38 * father.s, right.y, reach),
      },
    });
    c.restore();
  }
  const nyxX = 739 + 24 * run - 18 * hug;
  const nyxLook = early
    ? 0.63
    : run < 1
      ? 0.58 - 1.45 * run
      : a === 'embrace'
        ? -0.9
        : a === 'wait'
          ? -0.9 + 1.77 * p
          : 0.87;
  draw('Nyx', nyxX, 751, 1.57, nyxLook, {
    arm: 1,
    tail: 0.2,
    mood: joy ? 'joy' : hug > 0.2 || reach > 0.6 ? 'cry' : early ? 'worried' : 'calm',
    closed: hug > 0.39 || (a === 'hold' && p < 0.72),
    tilt: -0.12 * hug + 0.05 * reach,
    lean: -0.045 * hug,
    otherHandle: { x: dissolve(nyxX - 61, left.x + 9, meet), y: dissolve(692, left.y - 1, meet) },
    handle: { x: dissolve(nyxX + 64, right.x - 12, reach), y: dissolve(693, right.y - 2, reach) },
  });
  if (run > 0) {
    c.save();
    c.globalAlpha = steady(run * 6);
    draw('Marta', mother.x, mother.y, mother.s, 0.89, {
      walk: coming ? 1 : 0,
      mood: joy ? 'joy' : meet > 0.65 ? 'cry' : 'worried',
      closed: hug > 0.39,
      tilt: 0.16 * hug,
      tail: 0.41,
      lean: 0.047 * hug,
      cradle: 0.48 * hug,
      handle: {
        x: dissolve(mother.x + 45 * mother.s, left.x - 10, meet),
        y: dissolve(mother.y - 41 * mother.s, left.y + 1, meet),
      },
    });
    c.restore();
  }
  daylight(t, 'summer', 0.76);
  for (let i = 1; i < 41; i++) {
    const drift = mod(i * 0.615 + t * (0.027 + 0.009 * (i % 4)), 1);
    const x = mod(i * 187 + drift * 216 + 29 * sin(i + t * 1.9), 1670) - 36;
    if (x > 390 && x < 1350 && drift > 0.35 && drift < 0.77 && i % 5) continue;
    c.save();
    c.translate(x, drift * 957 - 28);
    c.rotate(i + t * (0.63 + (i % 3)));
    oval(0, 0, 2 + 1.3 * (i % 5), 1 + 2 * abs(cos(t * 2 + i)), i % 2 ? '#ffdfbedb' : '#fff3ebdb');
    c.restore();
  }
}
function victoryCard(q) {
  c.save();
  c.globalAlpha = steady(q * 4);
  const size = min(W / 16.8, H / 8.9);
  const x = W / 2,
    y = H / 2 - min(H * 0.23, W * 0.148);
  const w = size * 11.35,
    h = size * 1.94;
  c.beginPath();
  c.roundRect(x - 0.5 * w, y - h * 0.5, w, h, size * 0.22);
  c.fillStyle = '#0f2d30ef';
  c.strokeStyle = '#efbf67';
  c.lineWidth = max(1, size * 0.031);
  c.fill();
  c.stroke();
  for (const sign of [-1, 1]) {
    const anchor = x + sign * size * 4.45;
    line(x + size * 2.48 * sign, y - size * 0.04, anchor, y - size * 0.04, '#efba5d', 2);
    caption('✦', anchor + sign * 0.29 * size, y + size * 0.13, size * 0.48);
  }
  caption('Victory', x, y + 0.18 * size, size, '#ffe6a4');
  caption('BERLIN LIBERATED    ·    FAMILY REUNITED', x, y + 0.69 * size, size * 0.31, '#fff0ce');
  c.restore();
}
