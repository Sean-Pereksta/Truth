'use strict';
// Continuous courses of flagstones, in hall coordinates. The floor joints
// match through the full length of both approaches and all their landings.
function floorFlags(path, r, hue = vaultTones[r]) {
  c.save();
  c.clip(path);
  c.save();
  c.scale(0.72, 0.72);
  c.fillStyle = patterns[5];
  c.fillRect(-2150, -1400, 4300, 2800);
  c.restore();
  c.fillStyle = 'rgba(' + hue + ',.105)';
  c.fillRect(-1460, -977, 2920, 1954);
  c.restore();
}
const masonryKind = (r) => (r === 7 ? 0 : r === 0 || r === 5 ? 6 : 3);
const lampColor = (r) => (r === 7 ? '97,217,255' : r === 0 || r === 5 ? '255,92,21' : '255,174,58');
function newel(x, y, r, width = 45) {
  const light = lampColor(r);
  glow(x, y, 61, '4,4,19', 0.93, 0.36);
  oval(x, y + 1, width * 0.59, width * 0.22, '#080a15ac');
  pic('parapet' + (masonryKind(r) + 1), x, y + 6, width);
  glow(x, y - width * 1.39, 57, light, 0.46);
  glow(x, y + 12, 79, light, 0.185, 0.49);
}
// The border turns along the walkable contour. The corner is offset to
// leave room for a pier, with no bar painted across the player's route.
function band(path, r) {
  c.save();
  c.lineJoin = 'round';
  for (const [size, colour] of [
    [6, '#08111cac'],
    [3.3, r === 7 ? '#62839a99' : '#8860459c'],
    [1.1, r === 7 ? '#b2e8f6c4' : '#f9c877a4'],
  ]) {
    c.lineWidth = size;
    c.strokeStyle = colour;
    c.stroke(path);
  }
  c.restore();
}
function cliffRim(a, b, y, r) {
  const w = b - a,
    n = Math.ceil(w / 194),
    step = w / n;
  glow((a + b) / 2, y + 19, w * 0.62, '5,6,21', 0.9, 0.27);
  for (let i = 0; i < n; i++) {
    const x = a + step * (0.5 + i);
    pic('parapet' + (masonryKind(r) + 2), x, y + 30, step + 5, 45);
  }
}
// Shadowed cliff undercut seen between the halls at either side of the
// span. The masonry below the coping continues into darkness.
function undercroft(b, r) {
  const y = b.y0 * D,
    end = b.y1 * D;
  c.save();
  c.beginPath();
  c.rect(-431, y - 3, 862, end - y + 6);
  c.clip();
  c.globalAlpha = 0.76;
  const texture = art['alcove' + r];
  for (const x of [-432, 0]) c.drawImage(texture, x, y - 7, 435, 182);
  c.globalAlpha = 1;
  const fall = c.createLinearGradient(0, y, 0, end);
  fall.addColorStop(0, '#04031990');
  fall.addColorStop(0.4, '#04061bea');
  fall.addColorStop(0.83, '#070b1c99');
  fall.addColorStop(1, '#060a20');
  c.fillStyle = fall;
  c.fillRect(-455, y - 6, 910, end - y + 10);
  glow(b.x, (y + end) * 0.5, b.w * 2.7, vaultTones[r], 0.24, 0.41);
  c.restore();
}
function hallBorder(u, i) {
  const b = u.path[i],
    prev = u.path[i - 1],
    next = u.path[i + 1],
    bottom = b.y1 * D,
    top = b.y0 * D;
  const border = new Path2D();
  for (const side of [-1, 1]) {
    const x = side * (b.w - 19);
    if (prev) {
      const start = prev.x + side * (prev.w - 23);
      border.moveTo(start, top - 3);
      border.lineTo(start, top + 22);
      border.quadraticCurveTo(start, top + 46, start + side * 44, top + 46);
      border.lineTo(x, top + 46);
    } else border.moveTo(x, top + 52);
    border.lineTo(x, bottom - 35);
    border.quadraticCurveTo(x, bottom - 18, x - side * 24, bottom - 18);
    if (next) {
      const end = next.x + side * (next.w - 23);
      border.lineTo(end + side * 35, bottom - 18);
      border.quadraticCurveTo(end, bottom - 18, end, bottom + 12);
      border.lineTo(end, next.y1 * D);
    } else border.lineTo(0, bottom - 18);
  }
  band(border, u.r);
}
function northSpan(u, i) {
  const b = u.path[i],
    r = u.r,
    w = b.w,
    top = b.y0 * D,
    bot = b.y1 * D,
    x = b.x,
    kind = masonryKind(r);
  const rng = seed(i * 347 + 117 * r);
  const lamp = lampColor(r);
  for (const sign of [-1, 1]) {
    const lip = x + sign * (w + 4);
    // Cool wear on the exposed edges, a few shards at each pier and
    // a continuous warm or cold reflection down the side of the deck.
    const g = c.createLinearGradient(lip, 0, lip - sign * 80, 0);
    g.addColorStop(0, '#0a0b19f1');
    g.addColorStop(0.38, '#0c0c1a79');
    g.addColorStop(1, '#04102100');
    c.fillStyle = g;
    c.fillRect(lip, top - 11, -sign * 80, bot - top + 34);
    for (let j = 0; j < 2; j++) {
      const y = j ? bot + 15 : top + 10;
      pic('talus' + (r + 9 * j), lip + sign * 76, y + 18, 139, 61, sign < 0);
      for (let v = 0; v < 6; v++) {
        const xx = lip - sign * (13 + rng() * 37),
          yy = y - 25 + 38 * rng();
        pic('talus' + r, xx, yy + 7, 8 + 13 * rng(), 0, sign < 0);
      }
    }
    glow(lip, (bot + top) / 2, 66, lamp, 0.29, 2.43);
    pic('parapet' + kind, lip, bot + 21, 36, bot - top + 25, sign < 0);
    newel(lip, top + 11, r, 48);
    newel(lip, bot + 30, r, 48);
  }
  if (r === 7) {
    glow(x, (top + bot) * 0.5, 103, '58,159,217', 0.14, 1.44);
    for (let j = 0; j < 54; j++) {
      const s = rng() > 0.5 ? 1 : -1,
        xx = x + s * (57 + 28 * rng()),
        yy = top + rng() * (bot - top);
      oval(xx, yy, 1.7, 0.85, '#defdff55');
    }
  }
}
function sideSpan(u, room, lo, hi) {
  const x0 = u.w,
    x1 = room.x0,
    r = u.r,
    kind = masonryKind(r);
  // Bring the masonry through the mouth of the side hall. A rounded
  // landing is inlaid where the room material changes.
  const p = new Path2D(),
    cy = (lo + hi) * 0.5;
  p.moveTo(x0 - 36, lo - 2);
  p.lineTo(x1, lo - 2);
  p.bezierCurveTo(x1 + 71, lo, x1 + 71, hi, x1, hi + 2);
  p.lineTo(x0 - 36, hi + 2);
  p.closePath();
  // Left rooms are mirrored for decoration only. Sample floor in its
  // original orientation to align the joints with the main chamber.
  c.save();
  c.clip(p);
  c.scale(room.s, 1);
  const full = new Path2D();
  full.rect(-1400, -571, 2800, 1142);
  floorFlags(full, r);
  c.restore();
  const trim = new Path2D();
  trim.moveTo(x0 - 5, lo + 13);
  trim.lineTo(x1, lo + 13);
  trim.bezierCurveTo(x1 + 53, lo + 15, x1 + 53, hi - 15, x1, hi - 13);
  trim.lineTo(x0 - 5, hi - 13);
  band(trim, r);
  for (let y of [lo, hi]) {
    glow((x0 + x1) * 0.5, y, 141, '5,8,19', 0.83, 0.25);
    pic('parapet' + (kind + 2), (x0 + x1) * 0.5, y + (y === lo ? 3 : 28), x1 - x0 + 20, 42);
    for (let x of [x0 + 1, x1]) newel(x, y + (y === lo ? 7 : 18), r, 34);
  }
}
