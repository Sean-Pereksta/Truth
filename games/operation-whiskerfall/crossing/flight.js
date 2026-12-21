'use strict';
// The altitude of each visible payload comes from its simulation clock.
function motif(id, x, y, width, rotation = 0, h = 0) {
  const im = art[id];
  h = h || (width * im.height) / im.width;
  c.save();
  c.translate(x, y);
  c.rotate(rotation);
  c.drawImage(im, -width / 2, -h / 2, width, h);
  c.restore();
}
function paintFlight(run, front) {
  const { x, y, z } = flightPosition(run, run.time),
    id = 'air' + run.model;
  const w = run.model === 1 ? 159 : 232,
    h = (art[id].height * w) / art[id].width;
  const a = clamp(min(run.time * 4, (run.life - run.time) * 2.6), 0, 1);
  if (abs(cam.x - x) > (W * 0.5) / cam.z + 480) return;
  c.save();
  c.translate(x, y * D);
  c.scale(run.dir, 1);
  c.globalAlpha = a;
  if (!front) {
    c.translate(28, 20);
    c.scale(1.04, D * 0.8);
    c.globalAlpha *= 0.32;
    c.drawImage(colored(art[id], 'brightness(0)'), -w / 2, -h / 2, w, h);
    c.restore();
    return;
  }
  c.translate(0, -z - h * 0.18);
  c.rotate(-0.028 * cos(run.time * 4));
  const marks =
    run.model === 1
      ? [[0.94, 0.56]]
      : [
          [0.641, 0.762],
          [0.951, 0.37],
        ];
  for (const [px, py] of marks) {
    let u = (px - 0.5) * w,
      v = (py - 0.5) * h;
    const stroke = c.createLinearGradient(u - 262, 0, u, 0);
    stroke.addColorStop(0, '#fff1c600');
    stroke.addColorStop(0.83, run.enemy ? '#ff90578f' : '#ffeec490');
    stroke.addColorStop(1, '#ffcb6d');
    for (let n of [-2, 2]) {
      c.beginPath();
      c.moveTo(u, v + n);
      c.quadraticCurveTo(u - 165, v - 9 + n * 2, u - 285, v - 33 + n * 4);
      c.lineWidth = 2;
      c.strokeStyle = stroke;
      c.stroke();
    }
  }
  motif(id, 0, 0, w);
  // The propellers rotate in their own narrow, tilted discs.
  for (const [px, py] of marks) {
    c.save();
    c.translate((px - 0.5) * w, (py - 0.5) * h);
    c.rotate(-0.13);
    c.scale(0.42, 1);
    oval(0, 0, w * 0.16, w * 0.16, '#fff1ac33', '#ffdea053', 1);
    for (let j = 2; j >= 0; j--) {
      c.globalAlpha = a * (j ? 0.21 : 0.94);
      motif('air8', 0, 0, w * 0.3, run.time * 33 - j * 0.45);
    }
    c.restore();
  }
  glow(w * 0.36, h * 0.12, 19, run.enemy ? '255,62,43' : '255,207,91', 0.64);
  c.restore();
}
function paintPayload(b, front) {
  const t = b.time - b.release,
    u = clamp(t / b.fall, 0, 1);
  if (!front) {
    if (b.enemy) {
      sigil(b.x, b.y, b.r, 'bomb', b.time / (b.release + b.fall));
      return;
    }
    if (b.cluster === 2) return;
    const r = b.chute ? 45 : b.r * 0.47,
      k = 0.45 + 0.55 * clamp((t + 0.8) * 1.54, 0, 1);
    c.save();
    c.translate(b.x, b.y * D);
    c.scale(1, D);
    c.globalAlpha = k;
    c.rotate(b.time * 1.82);
    c.globalCompositeOperation = 'screen';
    motif(b.chute ? 'magic6' : 'tell1', 0, 0, r * 2);
    c.rotate(-b.time * 3.4);
    for (let j = 0; j < 4; j++) {
      c.rotate(PI / 2);
      line(0, r * 0.76, 0, r * 1.08, '#fff5b4', 2.7);
    }
    c.restore();
    return;
  }
  if (t < 0) return;
  const pos = payloadPosition(b),
    x = pos.x,
    y = pos.y * D - pos.z;
  const width = b.cluster === 2 ? 15 : b.cluster ? 28 : 26;
  c.save();
  c.globalAlpha = 0.29 + u * 0.57;
  oval(x, pos.y * D, 7 + u * 12, 4 + u * 4, '#130a1fcd');
  c.globalAlpha = 1;
  if (b.chute) motif(b.mode === 'medic_drop' ? 'air4' : 'air5', x, y - 45, 90, sin(t * 7) * 0.16);
  else if (b.cluster) motif('effect15', x, y - 18, width, u * PI * 2);
  else {
    const a = -b.dir * (1 - u) * 0.82;
    glow(x, y, 26, b.enemy ? '255,52,23' : '255,183,52', 0.61);
    motif('air3', x, y - 14, width, a);
    for (let j = 0; j < 3; j++) {
      const v = 0.02 + j * 0.026,
        prev = payloadPosition({ ...b, time: b.time - v });
      c.globalAlpha = 0.6 - j * 0.15;
      motif('vfx0', prev.x, prev.y * D - prev.z - 24, 13 - j * 3, t * 4);
    }
  }
  c.restore();
}
function paintFlash(f) {
  const u = clamp(f.time / f.life, 0, 1),
    n = min(3, floor(u * 4)),
    o = f.ref || f;
  const width = f.size * (0.66 + 0.39 * sin(PI * u * 0.7));
  const floorGlow = f.row === 4;
  const height = width * (floorGlow ? D : 0.92),
    y = o.y * D - f.z;
  c.save();
  c.globalAlpha = min(1, (1 - u) * 4);
  const rgb = [
    '255,108,12',
    '87,255,132',
    '77,201,255',
    '147,39,241',
    '255,181,24',
    '99,218,255',
    '71,180,255',
    '255,72,130',
  ][f.row];
  glow(o.x, y - 11, width * 0.71, rgb, 0.6 * (1 - u), 0.64);
  if (f.row === 0 && n === 3) c.globalAlpha *= 0.8;
  else c.globalCompositeOperation = 'screen';
  motif(
    'vfx' + (4 * f.row + n),
    o.x,
    y - (floorGlow ? 0 : height * 0.35) - u * (f.row === 0 ? 22 : 0),
    width,
    floorGlow ? u * 0.81 : 0,
    height,
  );
  c.restore();
}

function paintField(s, q, t, front) {
  if (paintCompanionField(s, q, t, front)) return;
  const { x, y, r, p, kind, time: u } = s,
    Y = y * D;
  c.save();
  c.globalAlpha = clamp((s.life - u) * 5, 0, 1);
  if (!front) {
    if (['frost_nova', 'flame_burst', 'shockwave'].includes(kind)) {
      const d = min(1, u / 0.41) * r;
      c.globalCompositeOperation = 'screen';
      if (kind === 'shockwave') motif('vfx18', x, Y, d * 2.48, u * 0.2, d * 1.85);
      for (let n = 0; n < 11; n++) {
        const a = (n * TAU) / 11 + u * 0.83,
          X = x + d * cos(a),
          h = Y + d * sin(a) * D;
        if (kind === 'frost_nova') motif('magic1', X, h - 23, 36 + u * 91, a * 0.03);
        if (kind === 'flame_burst') motif('vfx' + (1 + ((n + floor(u * 8)) % 2)), X, h - 8, 54 + u * 101);
        if (kind === 'shockwave') motif('vfx0', X, h, 24 + sin(u * 8) * 10);
      }
    }
    if (kind === 'smoke_bomb') {
      for (let i = 0; i < 8; i++) {
        const a = i * 2.44 + t * 0.44;
        c.save();
        c.globalAlpha *= 0.64;
        motif(
          'effect6',
          x + r * cos(a) * 0.61,
          Y + r * D * sin(a) * 0.6 - 27 + sin(i + t * 3) * 11,
          r * 0.92,
          a * 0.19,
        );
        c.restore();
      }
    }
    if (kind === 'gravity_well') {
      c.save();
      c.translate(x, Y);
      c.scale(1, D);
      glow(0, 0, r * 1.17, '131,16,233', 0.83);
      motif('magic2', 0, 0, r * 2.13, -u * 2.3);
      motif('vfx' + [12, 13, 14, 13][floor(u * 7) % 4], 0, 0, r * 1.33, -u * 1.71);
      c.restore();
    }
    if (kind === 'minefield') {
      oval(x, Y, 25, 9, '#0904109d');
      pic('air7', x, Y, 43 + 6 * sin(min(1, u / 0.4) * PI));
      glow(x, Y - 22, 23, '255,43,16', 0.65 + 0.35 * sin(t * 15));
    }
    if (kind === 'reinforcements') {
      const h = 51 + abs(sin(s.step)) * 4;
      q.push({
        x,
        y,
        render: () => {
          oval(x, Y, 21, 7, '#110c20bc', '#93fff1', 1);
          pic('camp' + (s.side > 0 ? 5 : 3), x, Y, 48, h, cos(s.aim || 0) < 0);
        },
      });
    }
    if (kind === 'revival_beacon') {
      c.save();
      c.translate(x, Y);
      c.scale(1, D);
      c.globalAlpha *= 0.72;
      motif('vfx6', 0, 0, r * 1.98, u * 0.5);
      glow(0, 0, r, '29,248,127', 0.4);
      c.restore();
      motif('magic8', x, Y - 41, 73 + sin(u * 5) * 8);
    }
    if (kind === 'supplies') {
      motif(s.medical ? 'e10' : 'magic7', x, Y - 23, 61);
    }
    if (kind === 'dashstep') {
      const tx = s.to.x,
        ty = s.to.y * D;
      motif(
        'magic11',
        (x + tx) * 0.5,
        (Y + ty) * 0.5 - 22,
        hypot(tx - x, ty - Y) + 48,
        atan2(ty - Y, tx - x),
        74,
      );
      glow(tx, ty - 24, 60, '75,237,255', 0.5);
    }
  } else {
    if (kind === 'vital_siphon') {
      const v = clamp(u / 0.54, 0, 1);
      for (let k = 0; k < 5; k++) {
        const j = clamp(v - k * 0.064, 0, 1),
          X = x + (p.x - x) * j,
          H = Y + (p.y * D - Y) * j - 23 - 55 * sin(j * PI);
        motif('magic4', X, H, 57 - 7 * k, atan2(p.y * D - Y, p.x - x));
      }
    }
    if (kind === 'orbiting_blades')
      for (let k = 0; k < (s.count || 4); k++) {
        const b = bladePoint(s, k),
          a = u * 3.9 + (k * PI) / 2;
        if (!clearLine(p, b)) continue;
        glow(b.x, b.y * D - 24, 46, '255,201,45', 0.44);
        motif('magic9', b.x, b.y * D - 23, 78, a + 1.35);
      }
    if (kind === 'grapple_hook') {
      const a = angle(p, s.f),
        o = atPoint(p, min(1, u / 0.17) * dist(p, s.f), a);
      chain(p.x, p.y * D - 19, o.x, o.y * D - 21);
      motif('magic10', o.x, o.y * D - 21, 62, a);
    }
  }
  c.restore();
}
function paintAuras(p, t, front) {
  const m = motionOf(p),
    x = p.x,
    y = p.y * D;
  if (!p.hp) return;
  c.save();
  if (m.aegis && m.barrier) {
    if (front) {
      c.globalAlpha = 0.44 + 0.075 * sin(t * 4);
      motif('vfx26', x, y - 39, 129, 0, 126);
      c.globalAlpha = 1;
      label(String(m.barrier), x, y - 85, '#acf4ff', 13);
    } else motif('magic0', x, y - 30, 121, 0.04 * sin(t * 4));
  }
  if (m.mirror) {
    for (let i = 0; i < 5; i++) {
      const a = t * 2.66 + (i * TAU) / 5;
      if (sin(a) > 0 !== front) continue;
      motif('magic3', x + cos(a) * 101, y + sin(a) * 72 - 28, 48, 0.21 * sin(a));
    }
  }
  if (m.overdrive && !front) {
    glow(x, y - 18, 75, '255,132,26', 0.68);
    motif('magic6', x, y, 120 + sin(t * 22) * 7, 0.12 * sin(t * 5), 53);
  }
  c.restore();
}
function paintSpecials(q, t, front) {
  paintTraits(t, front);
  for (const s of fields) paintField(s, q, t, front);
  for (const p of squad()) paintAuras(p, t, front);
  for (const b of payloads) paintPayload(b, front);
  if (front) for (const f of flashes) paintFlash(f);
  for (const run of sorties) paintFlight(run, front);
}
