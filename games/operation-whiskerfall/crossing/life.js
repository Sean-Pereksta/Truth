'use strict';
// Dimensions below are in local pixels on the original cutout. Wheels rotate
// from displacement, so they stay in sync through pauses and frame drops.
function wheel(x, y, r, s, spokes = 10, front = false) {
  c.save();
  c.translate(x, y);
  c.rotate(s);
  oval(0, 0, r, r, '#301620', '#170f18', 3);
  oval(0, 0, r * 0.94, r * 0.94, '#b67738', '#f4b466', 1.3);
  oval(0, 0, r * 0.84, r * 0.84, '#241423', '#451c1c', 3);
  for (let i = 0; i < spokes; i++) {
    c.rotate(TAU / spokes);
    line(0, -r * 0.8, 0, -r * 0.16, front ? '#bd4442' : '#894341', r * 0.123);
    line(1.5, -r * 0.77, 1.5, -r * 0.22, front ? '#f88044' : '#df965e', r * 0.037);
  }
  oval(0, 0, r * 0.28, r * 0.28, '#ac5b29', '#2e151a', r * 0.073);
  oval(0, 0, r * 0.19, r * 0.19, '#533023', '#efb760', r * 0.056);
  oval(-r * 0.035, -r * 0.05, r * 0.09, r * 0.09, '#ffcd75');
  c.restore();
}
function rod(x, y, u, v) {
  c.save();
  c.lineCap = 'round';
  for (let [color, w, d] of [
    ['#251220', 13, 1],
    ['#91522b', 9, 0],
    ['#fbc367', 5, -1],
    ['#fff1ac', 1.7, -3],
  ])
    line(x, y + d, u, v + d, color, w);
  for (let [a, b] of [
    [x, y],
    [u, v],
  ]) {
    oval(a, b, 8, 8, '#ae6326', '#301414', 3);
    oval(a, b, 5, 5, '#f5b559', '#ffe097', 1.6);
    oval(a, b, 3, 3, '#663014');
  }
  c.restore();
}
function carriage(x, y, t, engine) {
  const img = art[engine ? 'v0' : 'v1'],
    scale = 201 / img.width;
  c.save();
  c.translate(x - 100.5, y - img.height * scale);
  c.scale(scale, scale);
  const travel = (-209 * t) / scale;
  if (engine) {
    c.drawImage(img, 0, 0);
    for (const [x, y, r] of [
      [98, 195, 18],
      [144, 195, 19],
      [343, 190, 21],
    ])
      wheel(x, y, r, travel / r, 7, true);
    const s = travel / 36;
    for (let x of [201, 282]) wheel(x, 176, 36, s, 12, true);
    let dx = cos(s) * 17,
      dy = sin(s) * 17;
    rod(202 + dx, 176 + dy, 282 + dx, 176 + dy);
    rod(135 + dx * 0.81, 167, 202 + dx, 176 + dy);
    // Brass piston housing sits over the moving rod.
    c.drawImage(img, 79, 141, 61, 39, 79, 141, 61, 39);
  } else {
    c.drawImage(img, 0, 0);
    for (let x of [61, 115, 282, 334]) wheel(x, 186, 19, travel / 19, 8);
    c.drawImage(img, 0, 141, img.width, 39, 0, 141, img.width, 39);
  }
  c.restore();
}
function fountain(p, t) {
  const w = p.w,
    d = w / art.n13.width;
  c.save();
  c.translate(p.x - w / 2, p.y * D - art.n13.height * d);
  c.scale(d, d);
  c.lineCap = 'round';
  // Lit surfaces in the bowl, below the falling ribbons.
  for (let [a, b, r, h] of [
    [99, 68, 16, 4],
    [161, 68, 17, 5],
    [76, 152, 26, 10],
    [185, 152, 26, 9],
    [60, 224, 24, 6],
    [207, 224, 23, 6],
  ]) {
    for (let j = 0; j < 7; j++) {
      const v = mod(t * 1.13 + j * 0.267, 1),
        x = a + sin(j + a) * r * 0.68,
        y = b + cos(t + j * 3) * h * 0.76;
      oval(x, y, 1 + v * 11, 0.5 + v * 3.1, null, 'rgba(131,236,255,' + (1 - v) * 0.92 + ')', 1.7);
      if (j === 2) glow(x, y, r, '64,219,252', 0.39, 0.42);
    }
  }
  for (const [x0, y0, x1, y1] of [
    [83, 79, 73, 155],
    [176, 79, 186, 155],
    [65, 172, 55, 227],
    [200, 172, 209, 227],
  ]) {
    const f = Math.sign(x1 - x0);
    for (let j = 0; j < 13; j++) {
      let drift = sin(j * 34 + x1) * 7;
      function point(u) {
        return [x0 + drift + (x1 - x0) * Math.sqrt(u) + sin(u * 9 + t * 7 + j) * 1.12, y0 + (y1 - y0) * u];
      }
      let u = mod(0.187 * j + t * (0.92 + (j % 4) * 0.18) + x1 * 0.03, 1);
      let a = point(u),
        b = point(min(1, u + 0.06 + (j % 3) * 0.072));
      line(...a, ...b, j % 3 ? '#d0faffc9' : '#70d8ffcb', 1.4 + (j % 3));
      let v = mod(u * 2.3, 1);
      oval(
        x1 + drift + v * (drift + f * 6),
        y1 - 4 * (v - v * v) * (6 + (j % 4) * 4),
        1.2,
        1.8,
        'rgba(221,252,255,' + (1 - v) + ')',
      );
    }
  }
  // Paired arcing jets clear the centre ornament.
  for (let sign of [-1, 1]) {
    const point = (u) => [131 + sign * (12 + u * 37), 27 + u * 41 - 32 * sin(PI * u)];
    for (let j = 0; j < 18; j++) {
      let u = mod(t * 1.35 + j / 18, 1);
      line(...point(u), ...point(min(1, u + 0.038)), '#b1ecffbb', 2.4);
      if (j % 3 === 0) oval(...point(u), 1.8, 1.9, '#fbffff');
    }
  }
  c.restore();
}

// Local details are anchored to the moving parts of the miniature, measured
// in its own image coordinates so that changing its size keeps the alignment.
function townClockwork(p, t, h) {
  const { id, x, w } = p,
    y = p.y * D;
  c.save();
  c.translate(x - w * 0.5, y - h);
  c.scale(w / art[id].width, h / art[id].height);
  if (id === 'plinth0') {
    for (let j = 0; j < 8; j++) {
      const u = mod(j * 0.125 + t * 0.43, 1);
      oval(
        183 + u * 25 + sin(t * 3 + j) * 6,
        -3 - u * 78,
        7 + u * 14,
        7 + u * 12,
        'rgba(250,220,208,' + 0.46 * (1 - u) + ')',
      );
    }
    glow(216, 275, 64, '255,126,26', 0.38 + 0.25 * cos(t * 8));
  } else if (id === 'plinth2') {
    for (let [u, v, b] of [
      [104, 242, 287],
      [169, 158, 279],
      [210, 208, 285],
      [251, 258, 284],
    ]) {
      for (let j = 0; j < 12; j++) {
        let n = mod(j / 12 + t * (1.24 + j * 0.012), 1);
        let a = u + cos(j * 56) * 4 + 2 * sin(n * 4 + t * 8);
        line(a, v + n * (b - v), a + sin(j), v + min(n + 0.09, 1) * (b - v), '#bcefffce', 1.7);
        if (j % 3 === 0) oval(u, b, 4 + 12 * n, 1 + 4 * n, null, 'rgba(205,255,255,' + (1 - n) + ')', 2);
      }
      glow(u, b, 31, '80,227,255', 0.45, 0.4);
    }
  } else if (id === 'plinth7') {
    // Small brass second hand and visible pendulum.
    const a = (TAU * floor(t * 4)) / 120 - PI / 2;
    line(186, 211, 186 + 34 * cos(a), 211 + 34 * sin(a), '#8c3114', 3.3);
    oval(186, 211, 4, 4, '#ffb853');
    const bob = 167 + sin(4 * t) * 18;
    line(166, 285, bob, 350, '#45331c', 10);
    line(167, 285, bob, 350, '#dda04c', 5);
    oval(bob, 354, 21, 22, '#e5a843', '#583013', 4);
    glow(bob - 8, 347, 13, '255,254,173', 0.8);
  } else if (id === 'plinth8') {
    for (let i = 0; i < 8; i++) {
      const u = mod(t * 0.33 + 0.1241 * i, 1);
      glow(72 + i * 12, 256 - u * 168, 11, '255,245,163', 0.77 * sin(u * PI));
    }
  }
  c.restore();
}

// Continuous world-space track. The railway runs across three kinds of bed
// without shifting the tie spacing or the contact line under the wheels.
const railBeds = [];
function buildRailBed(type) {
  const width = 23 * 24,
    deck = document.createElement('canvas'),
    rng = seed(62437);
  const g = deck.getContext('2d');
  deck.width = width * 2;
  deck.height = 176;
  g.scale(2, 2);
  g.translate(0, 44);
  const rect = (x, y, w, h, color) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  const stripe = (y, h, color) => rect(0, y, width, h, color);
  const stone = ['#453639', '#574142', '#4c4049', '#625051', '#45373c', '#372e35', '#826556'];
  if (type !== 2) {
    const shadow = g.createLinearGradient(0, -43, 0, 43);
    for (const [v, color] of [
      [0, '#19122100'],
      [0.18, '#2c2129cf'],
      [0.29, '#312532'],
      [0.7, '#302634'],
      [0.83, '#1a111ccf'],
      [1, '#19122100'],
    ])
      shadow.addColorStop(v, color);
    stripe(-43, 86, shadow);
    for (let j = 0; j < 2680; j++) {
      const x = rng() * width,
        y = (rng() - 0.5) * 71,
        a = 1.6 + rng() * 3.5,
        b = 0.75 + rng() * 1.83;
      const color = stone[floor(rng() * stone.length)];
      g.save();
      g.translate(x, y);
      g.rotate(rng() - 0.5);
      g.beginPath();
      g.moveTo(-a, 0);
      g.lineTo(-a * 0.33, -b);
      g.lineTo(a * 0.78, -b * 0.69);
      g.lineTo(a, b * 0.55);
      g.lineTo(-a * 0.39, b);
      g.fillStyle = color;
      g.strokeStyle = '#1a121c95';
      g.lineWidth = 0.65;
      g.stroke();
      g.fill();
      rect(-a * 0.35, -b, a * 0.81, 0.69, '#f9ce8d6a');
      g.restore();
    }
  } else {
    stripe(-31, 60, '#311e21');
    for (let i = 0; i < 9; i++) stripe(i * 6.5 - 29, 4, '#644231');
  }
  for (let x = 11.5; x < width; x += 23) {
    let h = 25 + rng() * 2;
    g.save();
    g.translate(x, 0);
    g.rotate((rng() - 0.5) * 0.042);
    rect(-8, -h + 1, 17, h * 2 + 2, '#140f18cf');
    rect(-7, -h, 14, h * 2 + 1, '#4a2922');
    rect(-6, -h, 12, 2 * h - 2, rng() < 0.45 ? '#855239' : '#754434');
    rect(-6, -h, 1.1, h * 2 - 3, '#dda867');
    rect(-5, -h, 11, 1.2, '#aa734a');
    for (let i = 0; i < 21; i++)
      rect(rng() * 10 - 5, rng() * 43 - h, 0.45 + rng(), rng() * 9, rng() < 0.4 ? '#d8985366' : '#3e212582');
    for (let y of [-15, 15]) {
      rect(-6.5, y - 6, 13, 13, '#251c26');
      rect(-6, y - 6, 12, 11, '#594042');
      for (const sign of [-1, 1]) {
        rect(-2.1, y + sign * 5 - 1.6, 4, 3.5, '#1e1722');
        rect(-1.5, y + sign * 5 - 1.8, 3, 2, '#d69b58');
      }
    }
    g.restore();
  }
  if (type === 1) {
    // Timber crossing at the exact width of each pedestrian lane.
    for (let x = 0; x < width; x += 46) {
      for (const [y, h] of [
        [-32, 10],
        [-22, 5],
        [-10, 10],
        [0, 10],
        [18, 6],
        [24, 8],
      ]) {
        rect(x, y, 46, h, '#33212a');
        rect(x + 0.8, y + 0.5, 44.6, h - 1.4, rng() < 0.5 ? '#91644a' : '#81553a');
        rect(x + 1, y + 0.6, 44, 1.1, '#d09860');
        rect(x + 5, y + h * 0.56, 31, 0.73, '#573a30');
        for (const dx of [4, 41]) rect(x + dx, y + h * 0.49, 1.7, 1.75, '#41303a');
      }
    }
  }
  for (const y of [-15, 15]) {
    stripe(y - 3, 8, '#201a25');
    stripe(y - 2.5, 5, '#805141');
    stripe(y - 3.1, 3.9, '#a79589');
    stripe(y - 3.1, 1.2, '#ffdb9f');
    stripe(y - 0.6, 1.1, '#d7b48f');
    for (let x = 0; x < width; x += 138) {
      rect(x + 2, y - 0.7, 16, 3.5, '#463845');
      for (let k = 4; k < 19; k += 5) rect(x + k, y, 2, 1.5, '#dfa55a');
      rect(x + 10, y - 3.3, 1.4, 4.2, '#423340');
    }
  }
  return deck;
}
function drawRailBed(y, left, right) {
  const span = 552,
    kind = (x) => (abs(stream(x, y)) < 209 ? 2 : roadDistance(x, y) < 3 ? 1 : 0);
  for (let x = floor(left / span) * span; x < right; x += span) {
    for (let i = 0; i < span;) {
      const type = kind(x + i + 11.5),
        bed = (railBeds[type] ??= buildRailBed(type));
      let end = i + 23;
      while (end < span && kind(x + end + 11.5) === type) end += 23;
      // Pad adjacent samples to avoid subpixel gaps at non-integral zoom.
      c.drawImage(bed, 2 * i, 0, (end - i) * 2, 176, x + i - 0.33, y * D - 44, end - i + 0.66, 88);
      i = end;
    }
  }
}
