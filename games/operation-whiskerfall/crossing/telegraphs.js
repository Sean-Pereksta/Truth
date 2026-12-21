'use strict';
// Projected ground art stays aligned with the corresponding combat shapes.
// Rings and notches brighten as the remaining windup approaches zero.
function sigil(x, y, r, kind, u, angle = 0, sweep = PI) {
  const n = styleFor[kind][0],
    color = tint[n];
  c.save();
  c.translate(x, y * D);
  c.scale(1, D);
  c.rotate(angle);
  if (sweep < PI) {
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, r + 10, -sweep, sweep);
    c.closePath();
    c.clip();
    for (let a of [-sweep, sweep]) line(0, 0, cos(a) * r, sin(a) * r, color, 2.4);
  }
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, color + '05');
  g.addColorStop(0.65, color + '20');
  g.addColorStop(1, color + '83');
  oval(0, 0, r, r, g);
  c.save();
  c.rotate(0.28 * u);
  c.globalAlpha = 0.75 + 0.25 * u;
  pic('tell' + n, 0, r * 1.07, r * 2.14, r * 2.14);
  c.restore();
  c.beginPath();
  c.arc(0, 0, r, -sweep, sweep);
  c.lineWidth = 1.7;
  c.strokeStyle = color;
  c.stroke();
  c.beginPath();
  c.arc(0, 0, r - 2, -sweep, -sweep + u * sweep * 2);
  c.lineWidth = 2 + u * 2;
  c.strokeStyle = '#fff6be';
  c.shadowColor = color;
  c.shadowBlur = 7;
  c.stroke();
  if (u > 0.76) {
    c.globalAlpha = (u - 0.76) * 1.87;
    oval(0, 0, r, r, color);
  }
  c.restore();
}
function chain(x, y, a, b, s = 1) {
  const l = hypot(a - x, b - y),
    n = Math.ceil(l / (9 * s));
  c.save();
  c.translate(x, y);
  c.rotate(atan2(b - y, a - x));
  line(0, 0, l, 0, '#391e26', 4 * s);
  for (let j = 0; j < n; j++) {
    let u = ((j + 0.5) * l) / n,
      h = (j % 2 ? 3.1 : 1.35) * s;
    oval(u, 0, 6 * s, h, null, '#241728', 3.7 * s);
    oval(u, -0.4 * s, 6 * s, h, null, j % 2 ? '#febc55' : '#ab8055', 2 * s);
    line(u - 2 * s, -h - 1, u + 2 * s, -h - 1, '#ffe1ac', s);
  }
  c.restore();
}
function trajectory(f, u) {
  const charge = f.attack === 'rush',
    color = tint[styleFor[special(f)][0]],
    r = f.range;
  for (const a of angles(f)) {
    c.save();
    c.translate(f.x, f.y * D);
    c.scale(1, D);
    c.rotate(a);
    let w = charge ? f.rad + 28 : f.attack === 'snipe' ? 17 : 9;
    const g = c.createLinearGradient(0, 0, 0, w);
    g.addColorStop(0, color + '15');
    g.addColorStop(0.86, color + '6a');
    g.addColorStop(1, color + 'ac');
    for (let sign of [-1, 1]) {
      c.save();
      c.scale(1, sign);
      c.fillStyle = g;
      c.fillRect(0, 0, r, w);
      line(0, w, r, w, color, charge ? 2.3 : 1);
      line(0, w - 1, r * u, w - 1, '#ffecbd', charge ? 3 : 1.6);
      c.restore();
    }
    if (charge)
      for (let x = mod(70 * u, 50); x < r - 10; x += 50) {
        c.globalAlpha = x / r < u ? 0.82 : 0.37;
        for (let sign of [-1, 1]) {
          line(x, w * 0.66 * sign, x + 16, 0, '#973e13', 7);
          line(x, w * 0.66 * sign, x + 16, 0, '#ffc955', 4);
          line(x, w * 0.66 * sign - 1, x + 16, -1, '#fffad2', 1.6);
        }
      }
    else if (f.attack === 'snipe' || f.attack === 'arrow') {
      const l = min(dist(f, f.dest), r),
        w = 95 - u * 39;
      pic(f.attack === 'snipe' ? 'tell6' : 'tell7', l, w / 2, w, w);
    }
    c.restore();
  }
}
function paintMark(h, u) {
  sigil(h.x, h.y, h.r, h.kind, u);
  const id = { lock: 8, traps: 9, snare: 10, bomb: 15, anchor: 5 }[h.kind];
  if (id != null) {
    c.save();
    c.globalAlpha = 0.48 + u * 0.48;
    let s = h.r * (0.55 + u * 0.29);
    pic('effect' + id, h.x, h.y * D + s * 0.29, s, s * 0.8);
    c.restore();
  }
}
function tell(f) {
  const u = clamp(1 - f.cast / f.wind, 0, 1),
    type = f.attack;
  if (type === 'rally') {
    trajectory(f, u);
    sigil(f.x, f.y, 71, type, u);
  } else if (lineMoves.includes(type)) trajectory(f, u);
  else if (meleeMoves.includes(type)) sigil(f.x, f.y, f.range, special(f), u, f.aim, f.sweep);
  else if (type === 'smoke' || type === 'signal') sigil(f.x, f.y, 102, type, u);
  else
    for (const m of f.marks) {
      paintMark({ ...m, kind: type }, (u * f.wind) / (f.wind + m.delay));
      if (type === 'anchor') {
        const d = min(0.85, u * 0.9);
        chain(f.x, f.y * D - 31, f.x + (m.x - f.x) * d, f.y * D - 31 + ((m.y - f.y) * D + 23) * d, 0.77);
      }
    }
}
function enemyPaint(f, t) {
  const isBoss = f.boss,
    major = isBoss?.major,
    x = f.x,
    y = f.y * D,
    mode = arts(f);
  const h = enemyHeight(f);
  const face = cos(f.aim) < 0 ? -1 : 1,
    w = h * 1.37,
    img = art[attackStrip(f)],
    s = img.height;
  const frame = drawingFrame(f),
    wind = f.cast ? 1 - f.cast / f.wind : 0;
  oval(x, y, h * 0.48, h * 0.106, '#170b1bbb');
  if (isBoss?.keeper) glow(x, y - 58, h * 0.91, isBoss.hue, 0.36 + sin(t * 4) * 0.08, 0.79);
  if (f.retainer) glow(x, y - 25, 88, chamber?.trial?.hue || '255,134,61', 0.29);
  if (f.elite || f.protect) glow(x, y - 29, h * 0.78, f.elite ? '255,171,33' : '94,206,240', 0.52, 0.84);
  c.save();
  c.translate(x, y);
  if (f.decoy) c.globalAlpha = 0.58;
  const effect = f.hurt
    ? 'brightness(1.7) sepia(.23)'
    : f.chill
      ? 'hue-rotate(158deg)'
      : f.burn
        ? 'sepia(.5) saturate(2.1)'
        : isBoss && !major
          ? 'hue-rotate(' + ((isBoss.id % 5) + 1) * 36 + 'deg)'
          : '';
  if (f.walk) c.translate(0, -abs(sin(f.step)) * 5);
  c.rotate(face * ((f.walk ? sin(f.step) * 0.036 : 0) + (f.rush ? 0.09 : 0)));
  c.translate(face * (f.flash * 69 - wind * 4), 0);
  if (face > 0) c.scale(-1, 1);
  c.drawImage(colored(img, effect), s * frame, 0, s, s, -w * 0.47, -w + 2 + sin(t * 3 + f.hx) * 1.9, w, w);
  if (f.shield > 0) {
    const a = PI;
    c.beginPath();
    c.ellipse(-w * 0.25, -h * 0.36, w * 0.22, h * 0.35, 0, a - 1.17, a + 1.17);
    c.lineWidth = 6;
    c.strokeStyle = '#302133';
    c.stroke();
    c.strokeStyle = '#ffe394';
    c.lineWidth = 2.4;
    c.stroke();
  }
  c.restore();
  if (f.stun) label('✦  ✧  ✦', x, y - h - 11, '#ffee59', 15);
  if (f.burn) glow(x, y - 13, 51, '255,83,15', 0.5);
  if (!isBoss && (f.aggro || f.elite || f.hp < f.max)) {
    const bar = f.elite ? 63 : f.retainer ? 45 : 23;
    c.fillStyle = '#160e16';
    c.fillRect(x - bar, y - h - 14, bar * 2, 6);
    c.fillStyle = f.elite ? '#ffae38' : '#ef5944';
    c.fillRect(x - bar + 1, y - h - 13, ((bar * 2 - 2) * f.hp) / f.max, 4);
    if (f.elite || f.retainer) label(f.title, x, y - h - 20, '#ffda78', 15);
  }
  if (f.cast) glow(x + face * w * 0.27, y - h * 0.62, 19 + wind * 28, '255,151,25', wind * 0.56);
}
function aftermath(o) {
  const u = 1 - o.t / o.duration,
    k = o.kind,
    r = o.r,
    artIndex = styleFor[k][1];
  c.save();
  c.translate(o.x, o.y * D);
  c.globalAlpha = min(1, (1 - u) * 2.3);
  const h = r * (0.78 + 0.25 * sin(PI * min(1, u * 1.37)));
  if (artIndex === 1) {
    c.translate(-cos(o.a) * r * 0.51, -sin(o.a) * r * D * 0.51 - 22);
    c.scale(1, D);
    c.rotate(o.a + PI + (u - 0.5) * 1.75);
    pic('effect1', -r * 0.48, r * 0.79, r * 1.26, r * 1.58);
  } else if (artIndex === 0) {
    // Throw grit and cracks outward from the actual weapon contact.
    c.save();
    c.scale(1, D);
    c.rotate(o.a);
    pic('tell0', 0, h, h * 2, h * 2);
    c.restore();
    for (let j = 0; j < 16; j++) {
      let a = j * 2.41,
        s = 0.25 + 0.65 * mod(j * 0.27, 1),
        d = r * u * (0.3 + 1.24 * s);
      let x = cos(a) * d,
        y = sin(a) * d * D - 4 * u * (1 - u) * r * s * 0.76;
      c.save();
      c.translate(x, y);
      c.rotate(a + u * 7);
      c.beginPath();
      c.moveTo(0, -s * 11);
      c.lineTo(11 * s, 2);
      c.lineTo(4 * s, 8 * s);
      c.lineTo(-8 * s, 3 * s);
      c.closePath();
      c.fillStyle = '#452d2b';
      c.fill();
      c.strokeStyle = '#ffb748';
      c.stroke();
      c.restore();
    }
    glow(0, -8, r * 0.94, '255,125,14', 0.96 * (1 - u), 0.55);
  } else {
    const dw = h * (artIndex === 5 ? 1.6 : artIndex === 3 ? 1.08 : 1.8);
    const dh = artIndex === 3 ? dw * 1.69 : dw * 0.91;
    pic('effect' + artIndex, 0, dh * 0.17 - (artIndex === 6 ? u * 32 : 0), dw, dh);
  }
  c.restore();
}
function paintHazard(h) {
  const u = 1 - h.t / h.full;
  if (h.source?.director) return commandMark(h, u);
  paintMark(h, 0.67 + 0.33 * u);
  if (h.source && h.kind === 'anchor') chain(h.source.x, h.source.y * D - 24, h.x, h.y * D, 0.95);
  if (h.kind === 'bomb' && h.source) {
    const a = h.source;
    pic('effect15', a.x + (h.x - a.x) * u, (a.y + (h.y - a.y) * u) * D - 4 * u * (1 - u) * 145, 38);
  }
}
function projectileArt(b) {
  if (b.enemy && b.source?.director) return commandBolt(b);
  if (b.enemy && b.element) {
    const rot = atan2(D * sin(b.a), cos(b.a)),
      x = b.x,
      y = b.y * D - 24;
    const icon = {
      ice: 'effect14',
      fire: 'cast24',
      tide: 'magic11',
      storm: 'vfx9',
      snare: 'magic5',
      lock: 'effect8',
      traps: 'effect9',
    }[b.element];
    glow(x, y, 29, b.source?.boss?.hue || '237,154,64', 0.65);
    motif(icon || 'cast17', x, y, 62, rot, 27);
    return true;
  }
  if (b.rocket || b.toxic) {
    const x = b.x,
      y = b.y * D - 20,
      rot = atan2(D * sin(b.a), cos(b.a));
    if (b.rocket) drawVfx(24, x - 42 * cos(rot), y - 42 * sin(rot), 69, rot, 24);
    motif(b.toxic ? 'magic5' : 'air6', x, y, b.toxic ? 77 : 61, rot, b.toxic ? 24 : 28);
    return true;
  }
  if (b.kind === 'rally') {
    const x = b.x,
      y = b.y * D - 21,
      rot = atan2(sin(b.a) * D, cos(b.a));
    for (let i = 0; i < 3; i++) {
      c.save();
      c.globalAlpha = 1 - 0.32 * i;
      drawVfx(1, x - i * 11 * cos(rot), y - i * 11 * sin(rot), 39 - i * 4, rot + PI);
      c.restore();
    }
    glow(x, y, 27, '57,238,239', 0.6);
    return true;
  }
  if (b.beam) {
    const x = b.x,
      y = b.y * D - 22,
      ax = b.sx,
      ay = b.sy * D - 22,
      L = hypot(x - ax, y - ay);
    drawVfx(16, (x + ax) / 2, (y + ay) / 2, L, atan2(y - ay, x - ax), 28);
    drawVfx(17, x, y, 41);
    return true;
  }
  if (!b.enemy && (b.flame || b.blast || b.type === 'plasma')) {
    const x = b.x,
      y = b.y * D - 20,
      rot = atan2(D * sin(b.a), cos(b.a));
    if (b.type === 'rocket') drawVfx(24, x - cos(rot) * 43, y - sin(rot) * 43, 78, rot, 27);
    drawVfx(
      b.flame ? 24 : b.type === 'rocket' ? 25 : b.electric ? 17 : 26,
      x,
      y,
      b.type === 'rocket' ? 58 : b.flame ? 72 : b.electric ? 31 : 48,
      rot,
    );
    return true;
  }
  const n = { knives: 12, arrow: 13, frostbolt: 14, shard: 9, line: 3 }[b.kind];
  if (n == null) {
    const x = b.x,
      y = b.y * D - 21,
      rot = atan2(sin(b.a) * D, cos(b.a));
    const shot = b.type === 'shotgun',
      w = shot && !b.slug ? 24 : b.type === 'sniper' ? 68 : b.enemy ? 24 : 40;
    const length = min(w, hypot(x - b.sx, y - b.sy * D + 21) + 3);
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    const height = b.slug ? 13 : b.enemy ? 12 : 7;
    c.drawImage(
      colored(art.cast24, b.enemy ? 'hue-rotate(-36deg) saturate(1.75)' : ''),
      -length * 0.92,
      -height / 2,
      length,
      height,
    );
    glow(1, 0, b.enemy ? 15 : 11, b.enemy ? '255,64,15' : '255,211,81', 0.7);
    c.restore();
    return true;
  }
  c.save();
  c.translate(b.x, b.y * D - 21);
  c.rotate(b.a);
  let w = n === 9 ? 23 : n === 3 ? 38 : 54,
    h = (w * art['effect' + n].height) / art['effect' + n].width;
  pic('effect' + n, 0, h * 0.5, w, h);
  c.restore();
  return true;
}
