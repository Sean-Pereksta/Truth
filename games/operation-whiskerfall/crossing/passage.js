'use strict';
// Three sheltered halls connected by two offset stone spans, all in the
// same coordinate system. Both rendering and collision use this sequence.
const hasShortcut = (k) => S.passages.includes(k.index);
const guardType = (k) =>
  retainers.find((e) => e.keeper === k.index)?.index ?? [5, 0, 1, 2, 7, 3, 4, 4, 5, 0, 5, 6, 7, 7][k.index];
function approachShape(k) {
  const side = k.index % 2 ? 1 : -1;
  const span = 127 + 19 * (k.index % 4);
  return [
    { y0: -969, y1: -419, x: 0, w: 452 },
    { y0: -419, y1: -199, x: -side * span, w: 103 },
    { y0: -199, y1: 216, x: 0, w: 454 },
    { y0: 216, y1: 443, x: side * span, w: 101 },
    { y0: 443, y1: 969, x: 0, w: 421 },
  ];
}
function passageOutside(u, x, y, r) {
  x -= u.x;
  y -= u.y;
  if (y - r < u.path[0].y0 || y + r > u.path.at(-1).y1) return true;
  // A scout straddling a seam has to fit inside both adjoining sections.
  return u.path.some((b) => y + r > b.y0 && y - r < b.y1 && abs(x - b.x) + r > b.w);
}
function enterPassage(k) {
  if (!trialOpen(k) || defense) return;
  const z = zones[k.r],
    outside = chamber?.surface || { x: S.x, y: S.y, foes: foes.filter((f) => f.hp > 0) };
  clearScene();
  const u = (chamber = {
    routeTo: k,
    v: k.v,
    r: k.r,
    depth: 2,
    x: z.x,
    y: z.y,
    surface: outside,
    props: [],
    sites: [],
    wings: [],
    won: false,
    disarmed: true,
    w: 454,
    h: 969,
    path: approachShape(k),
  });
  const prop = (id, x, y, w, extra = {}) => {
    const p = { x: x + u.x, y: y + u.y, id, w, ...extra };
    u.props.push(p);
    if (p.action) u.sites.push(p);
    return p;
  };
  const side = k.index % 2 ? 1 : -1;
  for (let i of [0, 2, 4]) {
    const b = u.path[i];
    for (let s of [-1, 1]) {
      prop('crypt5', s * (b.w - 59), b.y1 - 62, 51, { fire: true, r: 17 });
      prop('talus' + (k.r + 9 * ((i + Number(s > 0)) % 3)), s * (b.w - 78), b.y0 + 79, 168, {
        flip: s === 1,
        talus: true,
        box: [66, 22],
      });
      if (!i)
        prop('talus' + k.r, s * 172, b.y0 + 89, 191, { flip: s < 0, talus: true, low: true, box: [76, 17] });
      if (i) prop('talus' + (k.r + 18), s * (b.w - 34), b.y0 + 91, 85, { r: 22, talus: true });
    }
    const w = i === 2 ? 237 : 296;
    prop(i === 2 ? 'relic' + k.r : 'crypt6', side * (i === 4 ? -1 : 1) * w, (b.y1 + b.y0) * 0.5 + 63, 102, {
      r: 32,
      hp: i === 2 ? 0 : 66,
    });
  }
  prop('crypt7', 0, 902, 107, { action: 'surface', title: 'Return to the street' });
  u.door = prop('gate' + k.r, 0, -911, 204, { action: 'stairs', title: 'Defeat the honor guard' });
  Object.assign(S, { x: u.x, y: u.y + 794 });
  muster();
  // The first encounter teaches the keeper's escort. A crossfire guards
  // the next span. The last sentry stays within sight of the boss door.
  for (const [i, x, y] of [
    [0, -side * 126, 570],
    [1, side * 194, -75],
    [2, -side * 139, -94],
    [3, side * 74, -760],
  ]) {
    const index = i === 1 ? (guardType(k) + 2) % 8 : guardType(k);
    const f = addGuard(u, index, x, y, i === 3 ? 2 : 1);
    f.aggro = false;
    f.sentry = true;
    f.cool = 0.53;
    f.watch = 625;
    f.hp = f.max = round(f.max * 2.35);
  }
  mouse = null;
  lastRad = -1;
  camera(0, true);
  show('');
  save();
}
function passageStep(u) {
  if (u.won || foes.some((f) => f.sentry && f.hp > 0)) return;
  u.door.title = 'Enter the inner vault';
  unlockGate(u);
  tone('heal');
  toast('Honor guard defeated • Follow the stairs north');
}
function tryPassage(k) {
  if (!trialOpen(k) || defense) return;
  if (hasShortcut(k)) enterDepth(k.v, 2, k);
  else enterPassage(k);
}
function claimPassage(u) {
  if (!u.won) {
    toast('Defeat the four guards along the passage first.');
    return;
  }
  const k = u.routeTo;
  if (!hasShortcut(k)) {
    S.passages.push(k.index);
    S.med += 2;
    S.parts[k.r] += 3;
    S.scrap += 8;
    partyRest();
    save();
  }
  enterDepth(k.v, 2, k);
  P.shortcut = true;
}
function passageMap(g, u, w, h) {
  g.save();
  g.fillStyle = '#091221';
  g.fillRect(0, 0, w, h);
  g.translate(w / 2, h / 2);
  g.scale(w / 1880, h / 2200);
  g.translate(-u.x, -u.y);
  g.fillStyle = '#978567';
  g.strokeStyle = '#f6ce91';
  g.lineWidth = 11;
  for (const b of u.path) {
    g.fillRect(u.x + b.x - b.w, u.y + b.y0, b.w * 2, b.y1 - b.y0);
    g.strokeRect(u.x + b.x - b.w, u.y + b.y0, b.w * 2, b.y1 - b.y0);
  }
  for (const p of [...u.sites, ...foes, ...squad()]) {
    if (p.hp === 0) continue;
    g.fillStyle = p.action ? '#fff1bd' : p === S ? '#6bfde8' : p === mate() ? '#f9fbff' : '#ed4240';
    g.strokeStyle = '#31172a';
    g.lineWidth = 6;
    g.beginPath();
    g.arc(p.x, p.y, p === S || p === mate() ? 66 : 45, 0, TAU);
    g.fill();
    g.stroke();
  }
  g.restore();
}

function passageStone(u) {
  const layer = document.createElement('canvas');
  layer.width = 1516;
  layer.height = 1920;
  const saved = c;
  c = layer.getContext('2d');
  c.translate(758, 960);
  const rgb = u.routeTo.hue,
    r = u.r;
  for (let i of [1, 3]) undercroft(u.path[i], r);
  const walk = new Path2D();
  for (const b of u.path) walk.rect(b.x - b.w, b.y0 * D, 2 * b.w, (b.y1 - b.y0) * D);
  floorFlags(walk, r, rgb);
  // The spans meet the lip of each hall. Render the north walls on
  // either side of a span, so no masonry appears over the walking line.
  for (let i = 0; i < 5; i += 2) {
    const b = u.path[i],
      w = b.w,
      top = b.y0 * D,
      bot = b.y1 * D;
    c.save();
    hallBorder(u, i);
    for (let side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      galleryWall(w, top - 58, bot + 24, r, null, side);
      c.restore();
    }
    const prev = u.path[i - 1],
      next = u.path[i + 1];
    const intervals = prev
      ? [
          [-w, prev.x - prev.w],
          [prev.x + prev.w, w],
        ]
      : [
          [-w, -79],
          [79, w],
        ];
    for (let [a, z] of intervals) {
      const x = (a + z) * 0.5;
      pic('alcove' + r, x, top + 31, z - a + 24, 147, a < 0);
      pic('support' + r, a + 8, top + 49, 52, 162);
      pic('support' + r, z - 8, top + 49, 52, 162);
      for (let j = 0; j < Math.ceil((z - a) / 155); j++) {
        const w = (z - a) / Math.ceil((z - a) / 155);
        const cx = a + w * (0.5 + j);
        glow(cx, top + 34, w * 0.7, '8,7,17', 0.7, 0.36);
        pic('talus' + r, cx, top + 54, w + 7, 58, j % 2 === 1);
      }
    }
    if (!prev) apron(0, top + 38, 209, r);
    for (const [a, z] of next
      ? [
          [-w, next.x - next.w],
          [next.x + next.w, w],
        ]
      : [[-w, w]])
      cliffRim(a, z, bot, r);
    const cy = (top + bot) * 0.5;
    c.globalAlpha = 0.76;
    motif('seal' + (i === 0 ? u.routeTo.index : i === 2 ? 15 : 14), 0, cy, 222, 0, 155);
    c.restore();
    glow(0, cy, 331, rgb, 0.11, 0.71);
  }
  for (let i of [1, 3]) northSpan(u, i);
  c = saved;
  return layer;
}
function passageGround(u) {
  u.floor ??= passageStone(u);
  c.save();
  c.fillStyle = '#070816';
  c.fillRect(cam.x - 2350, cam.y * D - 1800, 4700, 3600);
  c.translate(u.x, u.y * D);
  glow(0, 0, 1031, u.routeTo.hue, 0.11, 1.7);
  c.drawImage(u.floor, -758, -960);
  for (const i of [1, 3]) {
    const b = u.path[i];
    for (const y of [b.y0 * D, b.y1 * D])
      for (const s of [-1, 1])
        glow(b.x + s * (b.w + 5), y - 44, 79, lampColor(u.r), 0.33 + sin(sky * 7 + y * 0.3) * 0.07);
  }
  c.restore();
}
