'use strict';
// Actors for the close camera. Joints, gaze, pupils, eyelids, whiskers, ears,
// coat, scarf and tail are driven by the scene clock and the actor's pose.
// The origin is between the feet. One standing adult is 230 stage units.
const actorColors = {
  // key light, fur, shade, muzzle, eyes, jacket, lapel, scarf, scarf shade
  Nyx: ['#705660', '#35303b', '#1a1724', '#786068', '#f1a326', '#a95829', '#593127', '#20afab', '#165263'],
  Pearl: ['#fffdee', '#f8ebd3', '#ae8a87', '#fff8e4', '#58ceea', '#95512e', '#4a2d31', '#ef5145', '#8e202b'],
  Otto: ['#806e63', '#524847', '#252333', '#ada18d', '#e5a025', '#a68a64', '#54443d', '#536682', '#29334b'],
  Marta: ['#eed4b4', '#ad8576', '#70474b', '#fff1dd', '#8ab855', '#f9e3c0', '#9d7563', '#40978b', '#245869'],
  Saffron: [
    '#ffbb55',
    '#e37e32',
    '#76362d',
    '#ffecd0',
    '#d6922c',
    '#92522e',
    '#442431',
    '#2d948c',
    '#194653',
  ],
  Lumi: ['#fffdee', '#ffe6bc', '#bc8461', '#fffdf0', '#788f71', '#f8d99d', '#ad7061', '#ec7055', '#962239'],
  Cinder: ['#ffbb6a', '#d96128', '#64322c', '#ffeaaf', '#663522', '#b56a38', '#59352f', '#45a387', '#143d47'],
  Fritz: ['#f4dfb9', '#b68c59', '#673e36', '#fff8d4', '#947040', '#8a895b', '#454235', '#a8aa76', '#494b3b'],
  General: [
    '#f7efce',
    '#bcb6a7',
    '#555462',
    '#fff3d9',
    '#458baf',
    '#40445b',
    '#151932',
    '#deb357',
    '#6b3e42',
  ],
};
const feltInk = '#2b1a23';
const drawings = new Map();
function pen(d, fill, edge = feltInk, width = 2.5) {
  if (!drawings.has(d)) drawings.set(d, new Path2D(d));
  const path = drawings.get(d);
  if (fill) {
    c.fillStyle = fill;
    c.fill(path);
  }
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = width;
    c.stroke(path);
  }
}
function thread(x, y, a, b, u, v, color, width) {
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(a, b, u, v);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function velour(a, b, f = 0, g = -55, w = 26, h = 45) {
  const gradient = c.createLinearGradient(f, g, w, h);
  gradient.addColorStop(0, a);
  gradient.addColorStop(1, b);
  return gradient;
}
function polish(x, y, r, a, b, shadow) {
  const g = c.createRadialGradient(x - r * 0.28, y - r * 0.31, r * 0.09, x, y, r);
  g.addColorStop(0, a);
  g.addColorStop(0.72, b);
  g.addColorStop(1, shadow);
  return g;
}
function velvetPaw(x, y, z, r = 0, side = 1) {
  c.save();
  c.translate(x, y);
  c.rotate(r);
  c.scale(side, 1);
  pen(
    'M-11 -7 Q-6 -13 7 -9 C15 -7 14 8 9 10 Q7 13 4 12 Q0 15 -3 12 Q-9 13 -10 8 Q-17 6 -11 -7Z',
    polish(-1, -1, 15, z[0], z[1], z[2]),
    feltInk,
    1.8,
  );
  pen('M-11 8 Q-15 4 -11 0 Q-7 -3 -7 2 L-9 6', z[1], z[2], 1.2);
  pen('M-3 12 Q-5 9 -3 6 M4 12 Q2 9 4 7', null, z[2], 1.25);
  thread(-8, 4, -4, -3, 3, -1, '#ffe6a85c', 2);
  c.restore();
}
// The elbow solves a two-link chain. The upper arm sits behind the coat and
// collar. The cuff and the near paw can cross the coat when reaching forward.
function coatArm(z, s, handX, handY, front, part, bend = 1) {
  const sx = s * 26,
    sy = -88;
  const dx = handX - sx,
    dy = handY - sy,
    d = max(1, hypot(dx, dy));
  const arc = bend * min(bend < 0 ? 21 : 11, Math.sqrt(max(0, 29 * 29 - 0.25 * d * d)));
  const elbowX = sx + dx * 0.5 + ((s * dy) / d) * arc,
    elbowY = sy + dy * 0.5 - ((s * dx) / d) * arc;
  const a = atan2(sx - elbowX, elbowY - sy),
    b = atan2(elbowX - handX, handY - elbowY);
  if (part === 0) {
    c.save();
    c.translate(sx, sy);
    c.rotate(a);
    c.scale(s, hypot(elbowX - sx, elbowY - sy) / 30);
    pen(
      'M-12 -9Q2 -19 14 -8C19 2 13 16 14 21L14 29Q7 41 -8 36L-12 29L-10 18L-12 4Z',
      velour(front ? z[5] : z[6], z[6], 3, 2, -4, 37),
      feltInk,
      2.1,
    );
    pen('M7 -7Q14 -2 12 15L10 21L11 29Q5 31 1 28Q9 20 6 14Z', s === -1 ? '#ffe19362' : '#ffc68436', null);
    pen('M-8 19L8 24L-4 25L3 29L-10 28Z', '#1d172b4d', null);
    thread(-7, 4, 0, 10, 13, 6, z[6], 1.2);
    c.restore();
  } else {
    c.save();
    c.translate(elbowX, elbowY);
    c.rotate(b);
    c.scale(s, hypot(handX - elbowX, handY - elbowY) / 30);
    pen(
      'M-13 -3Q-11 -9 -6 -10 Q-2 -4 13 -6L15 0Q12 19 10 22L-10 24Q-12 20 -12 12L-14 6L-10 5Z',
      velour(z[5], z[6], 7, -4, -10, 20),
      null,
    );
    pen('M-11 -5Q-14 0 -12 6L-11 14L-10 23 M13 -5 Q16 -1 14 3Q12 19 10 22', null, feltInk, 1.8);
    pen('M-11 -4 Q-3 2 10 -3L1 0L6 3Q-2 4 -11 -4Z', '#4024395e', null);
    pen('M-10 12L-8 7L4 11L-4 12Z', '#26192940', null);
    thread(11, -4, 15, 3, 10, 17, '#ffda874c', 2.3);
    pen('M-12 14Q1 18 12 14L12 23Q1 27 -12 23Z', velour(z[6], z[5], -8, 12, 8, 18), feltInk, 1.6);
    thread(-10, 18, 0, 21, 10, 18, '#ffda9b8a', 1.4);
    oval(6, 20, 1.9, 1.9, '#f4b24f', feltInk, 0.7);
    c.restore();
    velvetPaw(handX, handY, z, b, s);
  }
}
function actorTail(name, z, walk, t, sign, tail) {
  if (name === 'Fritz') return;
  const wave = sin(t * 2.1) * tail;
  const x = -74 + wave * 9 - walk * 20,
    y = -96 + cos(t * 3) * 8 + walk * 27 + (1 - tail) * 48;
  c.save();
  c.scale(sign, 1);
  c.translate(0, 2);
  const fox = name === 'Cinder';
  c.beginPath();
  c.moveTo(-20, -35);
  c.bezierCurveTo(-63, -12, -90, -31, x - 12, y + 20);
  c.bezierCurveTo(x - 10, y + 8, x - 5, y, x + 12, y + 5);
  for (const [col, w] of [
    [feltInk, fox ? 43 : 25],
    [z[2], fox ? 39 : 21],
    [z[1], fox ? 30 : 17],
  ]) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.stroke();
  }
  c.save();
  c.translate(x, y);
  c.rotate(0.16 * wave);
  if (fox) c.scale(1.35, 1.64);
  pen(
    'M-20 11Q-12 -14 16 -5Q24 -2 26 -6Q28 3 22 7L26 7Q21 19 9 15L0 17L-4 26L-8 21 L-11 29 L-17 18Z',
    velour(z[3], z[0], 0, -4, -15, 19),
    null,
  );
  pen('M-20 11Q-12 -14 16 -5Q24 -2 26 -6Q28 3 22 7L26 7Q21 19 9 15', null, feltInk, 2);
  thread(-17, 11, -7, -7, 15, 0, '#fff7b54d', 2.4);
  c.restore();
  if (name === 'Saffron' || name === 'General' || name === 'Marta') {
    const stamp = (a, b, d, e, n) =>
      a * (1 - n) ** 3 + 3 * b * n * (1 - n) ** 2 + 3 * d * n * n * (1 - n) + e * n ** 3;
    for (const j of [0.45, 0.66, 0.84]) {
      const tx = (n) => stamp(-20, -63, -90, x - 12, n),
        ty = (n) => stamp(-35, -12, -31, y + 20, n);
      c.save();
      c.translate(tx(j), ty(j));
      c.rotate(atan2(ty(j + 0.01) - ty(j), tx(j + 0.01) - tx(j)) + PI / 2);
      thread(-8, 1, 0, -4, 8, 1, z[2], 4);
      c.restore();
    }
  }
  c.restore();
}
function actorEar(z, sign, fold, t) {
  c.save();
  c.translate(38 * sign, -25);
  c.scale(sign, 1);
  c.rotate(0.08 * sin(5 * t + sign) + fold * 0.95);
  pen('M-25 -16 C-19 -31 7 -58 14 -57 Q21 -57 21 -28 Q25 -5 15 15Z', velour(z[0], z[1]));
  pen(
    'M-15 -14 Q-3 -36 12 -46 Q17 -32 13 -6 L7 -10L8 1Z',
    velour('#cb7764', '#ffb38f', 3, -34, 0, 4),
    z[2],
    2.5,
  );
  pen('M6 -5 Q13 -9 14 -20L9 -16L9 -24 Q-2 -18 -4 -7Z', z[0], null);
  pen('M-17 -24 Q-7 -43 13 -54', null, '#ffda9788', 3);
  c.restore();
}
function actorEye(z, side, look, blink, sad, angry, laugh, cry, gaze) {
  c.save();
  c.translate(side * (25 - abs(look) * 3), 1);
  c.scale(side, 1);
  c.scale(1 - max(0, look * side) * 0.26, 1);
  const shut = max(blink, laugh ? 1 : 0);
  c.save();
  c.rotate(sad * 0.21 - angry * 0.22);
  c.scale(1, max(0.04, 1 - shut - angry * 0.23));
  if (shut < 0.86) {
    const eye = 'M-15 2Q-13 -16 -1 -16Q13 -17 17 -7Q15 12 3 15Q-13 17 -15 2Z';
    pen(eye, velour('#b8958b', '#fff6d8', 0, -13, 0, 1), feltInk, 2.1);
    c.save();
    c.clip(drawings.get(eye));
    c.translate(side * look * 3, gaze * 4.8);
    oval(0, 0, 12.8, 16.6, velour('#27192a', z[4], 0, -11, 0, 11), '#3d211e', 1);
    for (let j = 0; j < 9; j++) {
      const a = 0.1 + 0.36 * j;
      line(8.5 * cos(a), 12 * sin(a), 11 * cos(a), 14 * sin(a), '#fff2ab5c', 0.96);
    }
    oval(0.2, -1, 7.2, 13, '#191623');
    oval(0, 10.7, 5.2, 1.8, z[4] + '55');
    oval(-5 * side, -7.6, 4, 4.4, '#fffef2');
    oval(-1 * side, -11.5, 1.6, 1.7, '#fff8c6');
    oval(5 * side, 3, 1.5, 1.5, '#fffae4');
    oval(6 * side, 9, 2.4, 1.1, '#fffab6cc');
    c.restore();
    pen('M-15 4Q-16 -16 -1 -18Q11 -21 18 -10L22 -14L17 -4Q12 -14 0 -14Q-10 -14 -15 4Z', feltInk, null);
    thread(-11, -14, 0, -23, 13, -16, z[0] + '84', 1.7);
  }
  c.restore();
  if (shut > 0.84) thread(-13, 0, 1, laugh ? -10 : 7, 14, -1, feltInk, 3.6);
  thread(-12, -22 - sad * 7 + angry * 9, -3, -30, 12, -24 + sad * 5 - angry * 5, z[2], 4.7);
  thread(-11, -23 - sad * 7 + angry * 9, -3, -31, 11, -25 + sad * 5 - angry * 5, z[0], 2.2);
  if (cry > 0) {
    c.globalAlpha *= cry;
    thread(-8, 13, 0, 18, 10, 12, '#9ee5f4', 3);
    oval(9, 17 + cry * 4, 3, 4.4, '#9cdef6');
    oval(8, 15 + cry * 4, 1, 1.8, 'white');
  }
  c.restore();
}
function actorFur(name, z, look) {
  const pale = ['Pearl', 'Lumi', 'Marta'].includes(name);
  const dark = ['Nyx', 'Otto'].includes(name);
  const side = look < 0 ? -1 : 1;
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    const outer = s !== side;
    const x = outer ? 1 : 0.48;
    c.scale(x, 1);
    c.translate(49 / x, 1);
    if (pale || dark) {
      pen(
        'M-4 -31Q17 -24 19 -36Q25 -18 13 -14Q22 -9 24 -17Q26 -5 16 0L9 3L-5 0Z',
        velour(z[0], z[1], 5, -27, 8, -3),
        null,
      );
      pen('M-5 -31Q13 -21 19 -36Q25 -18 13 -14Q22 -9 24 -17Q26 -5 16 0', null, z[2], 1.75);
      pen('M0 -20Q12 -13 20 -26 M5 -10Q10 -8 15 -11', null, '#ffdb9288', 1.6);
    }
    c.restore();
  }
  c.save();
  c.scale(side, 1);
  c.translate(abs(look) * 6, 0);
  if (!['Otto', 'General', 'Fritz', 'Cinder'].includes(name)) {
    const bang = pale
      ? 'M-42 -32 Q-18 -46 -17 -60L-15 -51Q-8 -62 8 -57L0 -50Q21 -57 38 -37Q22 -38 19 -31L17 -39Q5 -32 -1 -22L-3 -31Q-21 -18 -42 -26L-29 -30Z'
      : 'M-40 -32Q-39 -47 -10 -51L-18 -57Q-3 -60 5 -51Q20 -60 27 -51L17 -50Q29 -47 35 -38Q21 -43 5 -34L11 -42Q-4 -30 -22 -29L-14 -34Z';
    pen(bang, velour(z[0], z[1], -30, -58, 4, -32), z[2], 1.1);
    pen('M-36 -34Q-23 -39 -15 -50M-30 -30Q-4 -37 0 -46M7 -48Q17 -48 22 -44', null, '#ffedaa60', 1.8);
    pen('M-26 -35Q-19 -36 -13 -40M-15 -31Q-3 -36 -1 -39', null, z[2] + '55', 1);
  }
  c.restore();
}
function actorFace(name, z, look, mood, t, talk, phase, eyesClosed, gaze = 0) {
  const angry = +(mood === 'angry' || name === 'General'),
    sad = +['worried', 'cry', 'sad', 'tired'].includes(mood);
  const joy = mood === 'joy',
    sleep = mood === 'sleep' || eyesClosed,
    laugh = mood === 'laugh';
  const blink = sleep ? 1 : clamp(1 - Math.abs(mod(t + phase, 3.93) - 3.77) * 13, 0, 1);
  const fold = angry * 0.5 + sad * 0.57 + (sleep ? 0.42 : 0);
  for (const s of [-1, 1]) actorEar(z, s, fold, t + phase);
  const white = name === 'Lumi' || name === 'Pearl',
    dark = name === 'Nyx' || name === 'Otto';
  const fur = polish(-6, -9, 65, z[0], z[1], z[2]);
  pen(
    'M-56 -4 C-59 -65 53 -75 56 -9 Q59 4 64 10L56 8 64 20 55 18 58 27 47 26 Q31 52 0 51 Q-34 50 -45 29L-59 30 -52 23 -69 20 -60 11 -65 6Q-59 6 -56 -4Z',
    fur,
  );
  pen('M-59 14 L-53 14Q-48 27 -30 30 Q-1 58 40 30 L52 27 Q8 73 -44 29L-57 30 -50 24 -64 20Z', z[2], null);
  if (name === 'Marta' || name === 'Fritz' || name === 'Saffron' || name === 'Cinder') {
    pen('M-26 -47L-14 -31L-16 -48L-10 -50L-1 -25L6 -50L13 -50L12 -34L23 -47Q4 -56 -26 -47Z', z[2], null);
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      pen('M56 -7L39 3L56 0L57 5L42 10L60 11', z[2], null);
      c.restore();
    }
  }
  if (name === 'General')
    for (const s of [-1, 1])
      for (let j = 0; j < 4; j++) oval(s * (48 - (j % 2) * 6), -14 + j * 8, 3, 4, z[2]);
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    pen(
      'M40 -10 Q46 0 58 3 L53 3L65 12L52 12L59 19L47 17Q44 32 26 36L44 23L36 25Q52 12 40 -10Z',
      z[0] + '65',
      null,
    );
    pen('M46 10L60 13M47 17L57 22M39 29L54 26M31 35L42 31', null, '#fff4c255', 1);
    c.restore();
  }
  if (['Marta', 'Pearl', 'Lumi', 'Nyx', 'Otto'].includes(name))
    pen('M-60 2Q-56 -23 -37 -37 M-50 -6Q-45 -21 -36 -23', null, '#ffeaad69', 2.4);
  actorFur(name, z, look);
  for (const s of [-1, 1]) {
    c.save();
    c.translate(0, 5);
    c.scale(s, 1);
    thread(29, 15, 55, 2, 81, 4, '#ffeccebf', 1.7);
    thread(28, 19, 62, 14, 76, 23, '#ffedcfcc', 1.65);
    thread(23, 22, 56, 27, 68, 37, '#ffedcfaa', 1.5);
    c.restore();
  }
  c.save();
  c.translate(look * 13.5, 2 + sad * 3 + sin(t * 1.8) * 0.68);
  c.scale(1 - abs(look) * 0.13, 1);
  if (!dark) pen('M-47 16Q-20 17 0 -2Q16 15 43 16Q35 45 0 48Q-34 45 -47 16Z', z[3], null);
  for (const s of [-1, 1]) actorEye(z, s, look, blink, sad, angry, laugh, mood === 'cry' ? 0.93 : 0, gaze);
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    c.globalAlpha *= dark ? 0.36 : 0.6;
    oval(30, 19, 10, 4, '#fc8e77');
    c.restore();
  }
  c.translate(look * 5.6, 1);
  const vowels = talk ? 0.5 + 0.5 * sin(21 * t) * cos(3 * t) : 0;
  if (laugh || vowels > 0.22) {
    oval(0, 28, 7 + (laugh ? 3 : 0), laugh ? 10 : 2 + vowels * 6, '#642e34', feltInk, 1.6);
    oval(0, laugh ? 33 : 29 + vowels * 3, laugh ? 6 : 4, laugh ? 4 : 2, '#fb8e82');
  }
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    oval(8, 20, 12, 7, velour(z[3], dark ? z[1] : z[3], 0, 12, 0, 31));
    for (let j = 0; j < 3; j++) oval(12 + 3 * (j % 2), 16 + j * 3, 1, 1, z[2]);
    thread(0.2, 22, 8, 28 + joy * 3, 13, 22 - joy * 4 - laugh * 3 + sad * 5, feltInk, 2.7);
    c.restore();
  }
  line(0, 16, 0, 22, feltInk, 2);
  pen('M-7 14Q-8 10 0 11Q8 10 7 14L2 18Q0 20 -2 18Z', '#c57370', feltInk, 1.65);
  if (name === 'Otto' || name === 'General') {
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      pen('M1 21Q14 18 29 25L35 24Q31 34 19 30L23 34Q10 34 1 25Z', z[3], z[2], 1.3);
      c.restore();
    }
  }
  c.restore();
}

function actorHat(name, z) {
  if (name === 'Otto' || name === 'General') {
    pen('M-49 -42Q-67 -70 -44 -73Q4 -94 50 -71Q66 -61 45 -37Z', velour('#45577b', '#141d32', 0, -80, 0, -44));
    pen('M-47 -49Q8 -66 48 -48L47 -32Q7 -41 -45 -31Z', '#323950');
    thread(-44, -37, 3, -56, 47, -38, '#e3b367', 3);
    pen('M-23 -36Q2 -49 54 -35Q67 -22 57 -22Q11 -32 -23 -36Z', '#201e32');
    oval(12, -50, 9, 10, '#d19042', '#ffce79', 2);
    if (name === 'General')
      pen('M8 -51L12 -58L16 -51L24 -51L16 -46L17 -40L12 -43L7 -40L8 -46L0 -51Z', '#fff3c7', null);
  } else if (name === 'Marta' || name === 'Lumi') {
    pen(
      'M-37 -46L-38 -67Q-14 -82 4 -78Q26 -79 41 -66L35 -42Q0 -55 -37 -46Z',
      velour('#fffef0', '#e9c9a3', 0, -68, 0, -40),
      '#603843',
    );
    pen('M2 -56 C-22 -70 -3 -79 2 -68 C8 -79 24 -68 2 -56Z', z[7], null);
  } else if (name === 'Cinder') {
    thread(-53, -27, 1, -66, 53, -35, '#4b2423', 12);
    for (const i of [-20, 20]) {
      oval(i, -49, 17, 15, '#542e22', '#26181d', 2.5);
      oval(i, -52, 15, 12, velour('#7cd2cc', '#2f4050', i - 7, -59, i + 2, -50), '#e8a34d', 3);
      line(i - 6, -47, i + 1, -58, '#d4e6d6', 3);
    }
  } else if (name === 'Fritz') {
    pen(
      'M-58 -24 Q-50 -84 -14 -78Q40 -93 55 -27L66 -17Q29 -29 -7 -26Q-46 -27 -65 -15Z',
      velour('#a69a6c', '#41442e', -27, -80, 2, -19),
    );
    thread(-57, -21, 0, -44, 57, -22, '#352a21', 6);
    thread(-38, -48, -24, -70, -4, -70, '#fef2a973', 4);
  }
}
const steady = (x) => {
  const v = clamp(x, 0, 1);
  return v * v * (3 - 2 * v);
};
function actorCostume(name, z, child, travel, sign, wind, walk) {
  const medical = ['Marta', 'Lumi'].includes(name),
    worker = name === 'Otto' || name === 'Cinder';
  // Satchel drawn behind both shoulders in actor().
  const wool = polish(-6, -66, 54, z[5], z[6], feltInk);
  pen(
    'M-29 -91Q-28 -106 -11 -110L17 -108Q28 -105 30 -95L34 -70L32 -55L37 -30Q2 -21 -36 -30L-32 -55L-35 -68Z',
    wool,
    feltInk,
    2,
  );
  pen('M-21 -95Q-15 -89 1 -64Q11 -82 24 -95Z', '#f5d9ae', z[6], 1.5);
  pen(
    'M-22 -97L-13 -73L-19 -70L0 -58L11 -70L19 -73L18 -95L27 -91L23 -66L12 -68L3 -50L-27 -69L-21 -75L-29 -94Z',
    velour(z[5], z[6], -12, -82, 0, -53),
    z[6],
    1.5,
  );
  pen(
    'M-31 -70L-29 -51L-33 -51 M-23 -71L-2 -56 M20 -82L18 -72L5 -59 M-32 -32Q-7 -26 31 -32',
    null,
    '#ffe1a463',
    1.35,
  );
  if (medical) {
    pen(
      'M-25 -85L-17 -89L-13 -67L13 -68L19 -87L26 -83L24 -65Q39 -41 41 -20Q0 -11 -42 -19Q-38 -41 -24 -67Z',
      polish(-6, -45, 47, '#fff9df', '#f4d8ac', '#a66f59'),
      '#6e473e',
      1.9,
    );
    pen(
      'M-22 -62Q-9 -58 21 -62 M-27 -25Q-8 -20 33 -25 M-18 -49L-16 -34Q-9 -31 -4 -34L-4 -49Z',
      null,
      '#a463505c',
      1.6,
    );
    pen('M4 -55C-11 -63 0 -72 4 -63C10 -71 17 -63 4 -55Z', z[7], null);
    pen('M-30 -23L-23 -53L-25 -24L-19 -19ZM21 -52L24 -29L32 -21L24 -21Z', '#84585b42', null);
  } else {
    if (worker) {
      pen(
        'M-28 -90L-18 -93L-12 -69L14 -69L19 -90L28 -87L25 -64L33 -48L34 -29Q1 -20 -35 -29L-27 -59Z',
        velour('#566781', '#242741', -19, -60, 14, -28),
        feltInk,
        1.6,
      );
      pen('M-11 -62H12V-52Q1 -43 -10 -51ZM-9 -58H11', null, '#caa371', 1);
      for (const i of [-19, 19]) {
        oval(i, -68, 4, 4, '#d88e39', '#42242a', 1);
        oval(i - 1, -69, 1.5, 1.4, '#fff6bd');
      }
    } else {
      for (let j = 0; j < 2; j++) oval(2, -53 - j * 9, 2.5, 2.5, '#f0b155', feltInk, 1);
      for (const i of [-1, 1]) {
        c.save();
        c.scale(i, 1);
        pen('M8 -63L26 -68L26 -55L12 -52Z', velour(z[5], z[6], 15, -64, 25, -53), z[6], 1.3);
        pen('M8 -63L26 -67L18 -59Z', z[5], z[6], 1.2);
        oval(18, -61, 1, 1, '#ffce6e');
        c.restore();
      }
    }
    pen('M-33 -48Q2 -42 34 -48L35 -37Q0 -31 -35 -37Z', '#46222a', feltInk, 1.45);
    thread(-31, -46, 0, -41, 32, -46, '#cd814f', 1.15);
    pen('M-6 -45L8 -45L8 -35L-6 -35Z', '#91563e', '#ecad53', 2.1);
    line(0, -40, 9, -40, '#ffd67a', 1.7);
    pen('M-33 -48L-15 -47L-15 -33L-33 -35Z', '#94502d', feltInk, 1.6);
    thread(-32, -43, -24, -37, -16, -41, '#502632', 1.7);
    oval(-24, -40, 1.9, 1.9, '#ecaa4c');
  }
}
function knotScarf(name, z, sign, walk, wind, child) {
  if (!['Otto', 'Marta', 'Fritz', 'General'].includes(name) || child) {
    c.save();
    c.scale(sign, 1);
    c.save();
    c.translate(-23, -90);
    c.rotate(0.09 * wind + 0.73 * walk);
    pen('M5 0 Q-21 0 -36 34L-18 26L-11 34Q-12 17 14 11Z', velour(z[7], z[8], -25, 4, -26, 31), feltInk, 1.9);
    pen('M-1 1Q-21 12 -27 24Q-22 10 -14 5Z', z[7], null);
    c.restore();
    pen(
      'M-34 -98Q1 -103 34 -98Q31 -84 5 -75Q-19 -76 -34 -98Z',
      velour(z[7], z[8], -19, -91, 2, -77),
      feltInk,
      1.7,
    );
    thread(-24, -93, -1, -75, 22, -88, z[7], 3.4);
    thread(-23, -90, -3, -77, 7, -79, '#fffcbc70', 1.5);
    oval(14, -85, 5.3, 5.3, polish(14, -85, 5, '#ffef9c', '#dc933d', '#7c3a20'), '#6c3b31', 1.5);
    oval(13, -86, 1.8, 1.6, '#fff1a6');
    c.restore();
  } else {
    pen('M-28 -96L-6 -79L0 -87L5 -79L25 -96', z[5], z[6], 1.5);
    if (name === 'General')
      for (let i = 0; i < 3; i++) oval(-23 + i * 6, -69, 2.6, 3.6, '#c79840', '#ffdf73', 1);
  }
}
// A paw can take the position of a prop or meet another actor. Convert a
// stage-space contact into local coordinates after the body has moved.
function placePaw(arm, target, x, y, size, stance, relativeY) {
  const u = (target.x - x) / size,
    v = (target.y - y) / size - relativeY;
  arm[1] = u * cos(stance) + v * sin(stance);
  arm[2] = v * cos(stance) - u * sin(stance);
}
// At a table the upper arm goes behind the cloth, the cuff and paw above.
// Queue only the real forearm in that case, preserving the elbow transform.
function drawForearm(z, arm, front, bend, over) {
  if (!over) return coatArm(z, ...arm, front, 1, bend);
  const at = c.getTransform();
  over.push(() => {
    c.save();
    c.setTransform(at);
    c.lineJoin = c.lineCap = 'round';
    coatArm(z, ...arm, front, 1, bend);
    c.restore();
  });
}
function actor(name, x, y, size, t, pose = {}) {
  const z = pose.local?.palette || actorColors[name] || actorColors.Fritz;
  const {
    walk = 0,
    look = 0,
    mood = 'calm',
    child = false,
    talk = false,
    turn = look,
    stretch = 0,
    reach = 0,
    lift = 0,
    tail = 1,
    plain = false,
    lean = 0,
    phase = name.charCodeAt(0) * 0.7,
  } = pose;
  const pace = pose.pace ?? t * 12.4 + phase,
    bob = sin(t * 3 + phase) * 1.6 - abs(sin(pace)) * 6 * walk;
  const sign = look < 0 ? -1 : 1,
    wind = sin(t * 2.1 + phase);
  const stance = lean + walk * sign * 0.062,
    relativeY = bob + (pose.hop || 0);
  const scene = pose.control ? c.getTransform() : null;
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.lineCap = c.lineJoin = 'round';
  if (pose.seated) {
    oval(0, -23, 50, 8, '#150d16ad');
  } else if (!pose.air) {
    oval(-5, 0, 59, 10, '#251a2540');
    oval(1, -1, 44, 6, '#291c2394');
  }
  c.translate(0, pose.hop || 0);
  actorTail(name, z, walk, t + phase, sign, tail);
  for (const s of [-1, 1]) {
    const a = sin(pace) * s * walk * 19;
    const leg = 16 * s + a + (pose.seated ? 7 * look : 0);
    const foot =
      -9 + min(0, -s * cos(pace) * walk * 15) + (pose.seated ? 6 + sin(t * 2 + phase + s) * 2.6 : 0);
    const knee = pose.seated ? leg + 10 * look : leg;
    thread(s * 15, -45, knee, -28, leg, foot - 3, feltInk, 26);
    thread(s * 15, -45, knee, -28, leg, foot - 3, '#463344', 21);
    c.save();
    c.translate(leg, foot);
    c.scale(sign, 1);
    pen(
      'M-12 7L-12 -12Q-2 -16 10 -13L10 -5Q21 -5 20 5L18 8L-11 8Z',
      polish(5, -4, 17, '#aa6947', '#60322c', '#301c26'),
      feltInk,
      2,
    );
    thread(-9, -8, -2, -4, 8, -8, '#d18453', 1.5);
    thread(5, -0.7, 15, -4, 16, 2, '#ffc1755c', 2.1);
    line(-10, 5, 18, 5, '#2e1b25', 2.6);
    c.restore();
  }
  c.translate(0, bob);
  c.rotate(stance);
  const side = pose.arm ?? sign;
  const travel = !child && !plain && ['Pearl', 'Nyx', 'Fritz', 'Cinder', 'Saffron'].includes(name);
  if (travel) {
    c.save();
    c.scale(sign, 1);
    pen('M-31 -38Q-60 -28 -62 -47L-61 -82Q-61 -100 -31 -96L-18 -85L-17 -46Z', '#723a28', feltInk, 2);
    pen('M-62 -67L-63 -86Q-59 -101 -37 -97L-30 -73Z', '#ba7641', feltInk, 2);
    line(-54, -94, -54, -61, '#673123', 6);
    line(-54, -78, -54, -69, '#f7ca72', 4);
    c.restore();
  }
  const arms = [
    [
      -side,
      -side * (41 - sin(pace) * walk * 23) + side * (pose.cradle || 0) * 54,
      -36 - (pose.cradle || 0) * 30,
    ],
    [side, side * (40 + reach * 45 - sin(pace) * walk * 21), -36 - 54 * stretch + lift + wind * 1.4],
  ];
  // Tools can drive the paw (lever) or follow it (watch). Resolve in the
  // actor's own coordinate system, including breathing and forward lean.
  if (pose.handle) placePaw(arms[1], pose.handle, x, y, size, stance, relativeY);
  if (pose.otherHandle) placePaw(arms[0], pose.otherHandle, x, y, size, stance, relativeY);
  if (pose.grip) {
    const [, u, v] = arms[1];
    pose.grip.x = x + size * (u * cos(stance) - v * sin(stance));
    pose.grip.y = y + size * (u * sin(stance) + v * cos(stance) + relativeY);
  }
  const bend = pose.bend ?? 1,
    otherBend = pose.otherBend ?? (pose.cradle ? -1 : 1);
  coatArm(z, ...arms[0], false, 0, otherBend);
  coatArm(z, ...arms[1], true, 0, bend);
  if (!pose.cradle) drawForearm(z, arms[0], false, 1, pose.otherHandle?.over);
  actorCostume(name, z, child, travel, sign, wind, walk);
  if (pose.control) knotScarf(name, z, sign, walk, wind, child);
  if (pose.control) {
    c.save();
    c.setTransform(scene);
    pose.control();
    c.restore();
  }
  drawForearm(z, arms[1], true, bend, pose.handle?.over);
  if (pose.cradle) coatArm(z, ...arms[0], true, 1, otherBend);
  if (!pose.control) knotScarf(name, z, sign, walk, wind, child);
  c.translate(0, -7);
  c.save();
  c.translate(turn * 5, -146 + (mood === 'sad' || mood === 'cry' ? 5 : 0));
  c.rotate(
    (pose.tilt || 0) +
      sin(t * 1.6 + phase) * 0.026 +
      walk * sin(pace) * 0.039 +
      (talk ? 0.029 * sin(t * 13) : 0),
  );
  if (child) c.scale(1.1, 1.1);
  actorFace(name, z, turn, mood, t, talk, phase, pose.closed, pose.gaze);
  if (pose.local) townAccessories(pose.local, turn);
  if (!child && !plain) actorHat(name, z);
  c.restore();
  c.restore();
}

// Each line follows the portrait sheet from left to right. Mix the coat,
// scarf, fur and accessories separately so the residents are recognizable
// even at the small field camera scale.
const townLooks = [
  'bB aRc fRp nG gBp wS aBp nYg',
  'wEs bGf wTs aRh aG gYb nEf wBg',
  'nEf wR aBf gRc bG bY nGf gYh',
  'nEs aB wBp wN gYg bTm cEs bY',
  'gE wB gR aG aE gEs nEf cP',
  'aBp cTm nBp bEs wE aBp fGh gY',
  'wRb aEf bRb gEs bRf gB bG aEf',
  'wGp nBs cYg aG bGf wPf bRg wBb',
  'nBs aR wR wP gP cB nNg aBc',
  'aBb nEs wRf fGp nY aR gB nR',
]
  .join(' ')
  .split(' ');
const villageColours = {
  R: ['#ee6a40', '#8f2728'],
  B: ['#5888bc', '#27345f'],
  N: ['#4c5255', '#18202d'],
  G: ['#719557', '#2b483a'],
  Y: ['#fcd26a', '#aa641f'],
  P: ['#bd829e', '#5c345d'],
  T: ['#47ae9e', '#134754'],
  E: ['#ae7242', '#542e21'],
  S: ['#bccdd5', '#5a7287'],
};
const localDress = new Map();
function localCostume(name) {
  if (localDress.has(name)) return localDress.get(name);
  const i = localPortraits.indexOf(name);
  if (i < 0) return;
  const [fur, colour, hat] = townLooks[i];
  const template = { b: 'Marta', f: 'Fritz', a: 'Saffron', g: 'Pearl', n: 'Nyx', w: 'Pearl', c: 'Lumi' }[fur];
  const palette = actorColors[template].slice();
  if (fur === 'g') palette.splice(0, 5, '#ddd2c8', '#8d7f7f', '#534857', '#fff5df', '#a9bf72');
  if (fur === 'b') palette.splice(0, 3, '#f3c078', '#af7653', '#542b2a');
  const jacket = ['B', 'E', 'G', 'R', 'P'][(i * 7 + 3) % 5];
  const fabric =
    hat === 'c' || hat === 'm' ? ['#fff4dc', '#b38955'] : villageColours[hat === 'p' ? 'B' : jacket];
  palette.splice(5, 4, ...fabric, ...villageColours[colour]);
  const style = {
    template,
    hat,
    palette,
    child: ['Kurt', 'Ilse', 'Leni', 'Max', 'Nele'].includes(name) || i >= 76,
  };
  localDress.set(name, style);
  return style;
}
function stageResident(name, x, y, size, t, pose = {}) {
  const local = localCostume(name);
  const child = local.child || pose.child;
  actor(local.template, x, y, child && size > 0.23 ? size * 0.84 : size, t, {
    look: 0.58,
    plain: true,
    phase: localPortraits.indexOf(name) * 0.985,
    local,
    ...pose,
    child,
  });
}
function townAccessories({ palette: z, hat }, turn) {
  if (!hat) return;
  c.save();
  c.translate(turn * 5, 0);
  const cap = velour(z[7], z[8], -10, -57, 2, -27);
  if (hat === 's') {
    for (const s of [-1, 1]) oval(24 * s, 5, 17, 17, '#b2f3f82b', '#d3973c', 3.5);
    thread(-8, 3, 0, -1, 8, 3, '#e0a558', 3);
  } else if (hat === 'g') actorHat('Cinder', z);
  else if (hat === 'p' || hat === 'f' || hat === 'h') {
    pen('M-53 -32Q-43 -75 3 -72Q48 -69 52 -30Q6 -44 -53 -32Z', cap, feltInk, 2);
    if (hat === 'h') {
      oval(7, -72, 12, 10, z[7], feltInk, 2);
      pen('M-51 -43Q0 -58 51 -40L51 -23Q0 -35 -52 -26Z', cap, feltInk, 2);
    } else {
      pen('M-53 -32Q1 -48 53 -30L68 -22Q36 -12 3 -26L-51 -23Z', z[8], feltInk, 2.3);
      if (hat === 'p') oval(7, -38, 7, 7, '#ffca62', '#6d361b', 1.5);
    }
  } else if (hat === 'm') actorHat('Lumi', z);
  else if (hat === 'c') {
    pen(
      'M-39 -35L-43 -58C-77 -76 -42 -100 -21 -92Q6 -117 24 -91C58 -98 70 -63 41 -55L39 -33Q3 -42 -39 -35Z',
      '#fff2de',
      feltInk,
      2,
    );
    thread(-39, -51, 6, -61, 39, -51, '#aa906d', 2.5);
  } else if (hat === 'b') {
    pen('M-26 -50Q-68 -74 -50 -32L-26 -44Q-5 -23 -1 -62Z', z[7], feltInk, 2);
    oval(-26, -48, 9, 7, z[8]);
  }
  c.restore();
}
