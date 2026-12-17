'use strict';
// A broken lower edge links the masonry to the walkable floor. Big rocks
// have foot-level collision. Smaller fragments are part of the floor cache.
function installTalus(u, add) {
  const seedWall = seed(9149 + u.v * 197 + u.depth * 59);
  for (const sign of [-1, 1]) {
    const d = (u.v + u.depth + Number(sign > 0)) % 3;
    for (const [i, offset] of [146, 314, 493].entries()) {
      const size = [163, 214, 223][i] + seedWall() * 13;
      // Depth increases toward the corners. Leave the sill visible above
      // a low mound on both sides before the full-height bank begins.
      const y = -u.h + [109, 122, 113][i] + seedWall() * 8;
      const j = i === 0 ? 0 : 1 + ((d + i) % 2);
      add(6, sign * (offset + seedWall() * 9), y, size, {
        id: 'talus' + (u.r + j * 9),
        flip: sign > 0,
        talus: true,
        low: i === 0,
        box: [size * 0.43, 20 + 10 * (j !== 0)],
      });
    }
  }
}
function apron(x, y, w, r, open = true) {
  c.save();
  c.translate(x, y);
  const cold = r === 7;
  const shade = cold ? '#263845' : '#281a25',
    surface = cold ? '#5b778f' : '#78513d';
  glow(0, 8, w * 0.75, '8,5,25', 0.86, 0.34);
  // Dressed stone nosings under the gate. Each course sits further into
  // the floor, leaving the entire center open for the player.
  for (let j = 2; j >= 0; j--) {
    const span = w * (0.75 + j * 0.105),
      n = j === 1 ? 8 : 7,
      step = span / n,
      base = j * 8 + 7;
    for (let k = 0; k < n; k++) {
      const x = -span * 0.5 + k * step;
      c.fillStyle = shade;
      c.fillRect(x, base - 9, step, 13);
      c.fillStyle = k % 2 ? surface : cold ? '#698ca7' : '#855c43';
      c.fillRect(x + 0.7, base - 9, step - 1.5, 8);
      line(x + 1, base - 1, x + step - 1, base - 1, cold ? '#abd1ed' : '#c6925e', 1.5);
      line(x + 1, base + 1, x + step - 1, base + 1, cold ? '#425771' : '#452e2a', 2);
    }
  }
  if (open) glow(0, 6, 77, cold ? '101,210,255' : '255,182,73', 0.27, 0.41);
  c.restore();
}
function wallFoot(r, w, y, key) {
  const rng = seed(1213 + key * 4327);
  const cold = r === 7;
  const ramp = c.createLinearGradient(0, y - 28, 0, y + 95);
  ramp.addColorStop(0, '#08071215');
  ramp.addColorStop(0.29, '#040413bd');
  ramp.addColorStop(1, '#10082000');
  c.fillStyle = ramp;
  c.fillRect(-w, y - 28, 2 * w, 124);
  for (let side of [-1, 1]) {
    // Tiny chips use the actual local stone material. The icing on the
    // glacier wall spills onto the first course of steps.
    const count = 20 + floor(rng() * 10);
    for (let j = 0; j < count; j++) {
      const x = side * (103 + rng() * (w - 121)),
        z = y + 35 + 44 * rng() ** 2;
      const width = 6 + 14 * rng() ** 2;
      oval(x, z + 1, width * 0.49, 2.4, '#09091872');
      pic('talus' + (r + floor(rng() * 3) * 9), x, z, width, 0, rng() > 0.5);
    }
    // A recessed course and drift behind the foreground stones conceal
    // the junction where the arcade meets the flags.
    for (let j = 0; j < 4; j++) {
      const x = side * (165 + 121 * j);
      glow(x, y + 26, 99, '7,5,16', 0.81, 0.34);
      pic('talus' + r, x, y + 22 + (j % 2) * 7, 166, 54, side < 0);
    }
    for (let d = 0; d < 5; d++) {
      const x = side * (142 + ((w - 168) * d) / 4);
      glow(x, y + 30, 104, '8,9,18', 0.74, 0.31);
      if (cold) glow(x, y + 27, 107, '126,199,255', 0.33, 0.47);
    }
  }
  apron(0, y - 2, 219, r);
}
function cavernAir(u, t) {
  if (u.routeTo) return;
  const left = u.x,
    top = (u.y - u.h) * D;
  for (const sign of [-1, 1]) {
    if (u.r === 7) {
      const iceTime = t * 0.85 + sign * 0.23;
      const x = left + sign * (170 + mod(floor(iceTime) * 143, 361));
      const age = mod(iceTime, 1);
      const base = top + 44;
      if (age < 0.65) {
        let y = base - 126 + 129 * (age / 0.65) ** 2;
        line(x, y - 6, x, y, '#b6f0ffb7', 1.25);
        glow(x, y, 6, '138,217,255', 0.78);
      } else oval(x, base, 3 + 29 * (age - 0.65), 2 + 10 * (age - 0.65), null, '#a6e6ff91', 1);
      for (let n = 0; n < 7; n++) {
        const v = t * (1.1 + n * 0.23) + n * 3.45;
        const dx = left + sign * (107 + mod(n * 179, 439));
        glow(dx, base - 16 + 24 * sin(n * 87), 11, '111,218,255', 0.73 * (0.5 + 0.5 * sin(v)) ** 6);
      }
    }
    if (u.r === 0 || u.r === 4) {
      const x = left + sign * 413;
      glow(x, top + 23, 127, '255,96,15', 0.23 + sin(t * 7 + sign) * 0.04);
      for (let j = 0; j < 9; j++) {
        const u = mod(j * 0.64 + t * 0.74, 1);
        oval(
          x + sin(j * 4.2) * 67 + u * 14 * sin(j + t * 4),
          top + 31 - 86 * u,
          1.4,
          2.3,
          'rgba(255,163,38,' + (1 - u) + ')',
        );
      }
    }
  }
}
