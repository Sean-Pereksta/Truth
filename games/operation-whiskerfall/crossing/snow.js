'use strict';
// Local fronts. During the last part of each flurry flakes grow sparse,
// the ledges hold their snow briefly and warm eaves start to drip.
const weatherList = ['Auto', 'Clear', 'Rain', 'Snow', 'Mist'];
function climate(r, t) {
  if (S.weather !== 'Auto' && r === S.weatherZone) {
    const q = mod(t - S.weatherStart, 79);
    return { wx: S.weather, remaining: 79 - q, fade: 31 };
  }
  if (r === 7) {
    const q = mod(t, 222);
    return { wx: q < 123 ? 'Snow' : q < 174 ? 'Mist' : 'Clear', remaining: 123 - q, fade: 45 };
  }
  const q = mod(t + [0, 30, 54, 17, 0, 12, 38, 0, 19][r], 390);
  if ([5, 6, 8].includes(r) && q > 195 && q < 279) return { wx: 'Snow', remaining: 279 - q, fade: 34 };
  return { wx: ['Rain', 'Clear', 'Mist', 'Clear', 'Clear', 'Rain'][floor(q / 65)], remaining: 0, fade: 0 };
}
function chooseWeather() {
  S.weather =
    weatherList[
      (weatherList.indexOf(S.weatherZone === region() ? S.weather : 'Auto') + 1) % weatherList.length
    ];
  S.weatherZone = region();
  S.weatherStart = S.seconds;
  snowfall(0);
}
function snowStep(r) {
  if (climate(r, S.seconds).wx !== 'Snow') return 0;
  return round(S.snow[r] * 16);
}
function snowfall(dt) {
  for (let i = 0; i < 9; i++) {
    const { wx, remaining, fade } = climate(i, S.seconds);
    if (wx !== 'Snow') {
      S.snow[i] = 0;
      S.thaw[i] = 0;
      continue;
    }
    if (remaining > fade) {
      S.snow[i] = min(1, S.snow[i] + dt / (i === 7 ? 22 : 26));
      S.thaw[i] = 9;
    } else {
      S.thaw[i] = max(0, remaining - fade + 9);
      S.snow[i] = min(S.snow[i], remaining / (fade - 9));
    }
  }
}
const ledges = {
  town7: [
    [13, 80, 113, 96],
    [117, 96, 321, 19],
    [321, 19, 483, 87],
    [475, 74, 539, 73],
    [634, 76, 733, 73],
    [736, 73, 895, 13],
    [899, 13, 1042, 66],
    [159, 128, 438, 123],
    [763, 107, 1006, 102],
  ],
  town6: [
    [7, 106, 68, 49],
    [68, 49, 122, 91],
    [125, 87, 234, 27],
    [234, 27, 341, 84],
    [405, 85, 536, 22],
    [536, 22, 729, 80],
    [698, 87, 809, 91],
    [813, 71, 927, 13],
    [927, 13, 1031, 70],
  ],
  rear: [
    [101, 103, 297, 96],
    [307, 92, 360, 36],
    [360, 36, 414, 91],
    [414, 91, 672, 85],
    [690, 93, 850, 81],
    [848, 83, 1040, 70],
    [247, 152, 329, 149],
  ],
  row0: [
    [9, 76, 118, 81],
    [216, 77, 342, 71],
    [230, 130, 346, 126],
    [350, 59, 512, 53],
    [407, 115, 564, 109],
    [619, 51, 807, 45],
    [825, 54, 1025, 43],
    [908, 72, 986, 67],
  ],
  row1: [
    [12, 102, 109, 105],
    [208, 101, 291, 97],
    [325, 96, 397, 94],
    [402, 82, 481, 48],
    [528, 46, 590, 77],
    [598, 89, 898, 80],
    [871, 74, 925, 72],
    [1010, 69, 1038, 68],
  ],
  row2: [
    [12, 110, 81, 66],
    [90, 65, 142, 114],
    [159, 111, 303, 109],
    [344, 110, 458, 106],
    [375, 78, 401, 48],
    [405, 48, 434, 79],
    [593, 90, 701, 87],
    [709, 84, 749, 38],
    [751, 37, 797, 85],
    [804, 97, 927, 88],
    [938, 73, 992, 20],
    [993, 20, 1037, 73],
  ],
  b2: [
    [9, 116, 84, 57],
    [87, 58, 146, 143],
    [148, 142, 304, 109],
    [150, 192, 284, 172],
  ],
  b3: [
    [9, 147, 37, 116],
    [42, 116, 65, 148],
    [65, 148, 151, 135],
    [107, 200, 185, 182],
    [167, 95, 199, 52],
    [203, 52, 237, 89],
    [233, 115, 300, 98],
    [243, 165, 329, 141],
  ],
  b6: [
    [8, 111, 52, 53],
    [54, 54, 104, 134],
    [110, 134, 156, 123],
    [159, 117, 208, 45],
    [212, 47, 259, 108],
    [262, 108, 311, 94],
  ],
  b0: [
    [16, 116, 87, 53],
    [88, 52, 140, 126],
    [140, 126, 312, 87],
    [165, 222, 313, 180],
  ],
  b1: [
    [24, 119, 112, 57],
    [114, 59, 149, 115],
    [122, 222, 291, 194],
  ],
  b4: [
    [20, 101, 118, 61],
    [126, 65, 173, 93],
  ],
  farm2: [
    [8, 169, 84, 66],
    [86, 66, 165, 164],
    [164, 164, 319, 132],
  ],
  farm0: [[80, 67, 251, 67]],
  v5: [[60, 76, 277, 76]],
};
const caps = new Map();
function roofLayer(id, step) {
  const key = id + ':' + step;
  if (caps.has(key)) return caps.get(key);
  const img = art[id],
    canvas = document.createElement('canvas'),
    w = (canvas.width = img.width),
    h = (canvas.height = img.height);
  const g = canvas.getContext('2d'),
    amount = step / 16,
    row = id.startsWith('row') || id === 'rear' || id.startsWith('town');
  const thickness = h * (row ? 0.031 : 0.033) * amount;
  // A soft ice-blue lip on the roof silhouette catches high points. Using
  // the source alpha also respects towers, sloped gables and chimney pots.
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'destination-out';
  g.drawImage(img, 0, thickness * 0.84);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = '#c5d8ed';
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'source-over';
  const rng = seed(id.charCodeAt(0) * 27 + id.length);
  for (const [a, b, x, y] of ledges[id] || []) {
    let sx = w / (row ? 1050 : 340),
      sy = h / (row ? 196 : 305),
      l = hypot((x - a) * sx, (y - b) * sy);
    g.save();
    g.translate(a * sx, b * sy);
    g.rotate(atan2((y - b) * sy, (x - a) * sx));
    const d = thickness;
    // Chipped lower edges, irregular powder and a blue underside.
    let ramp = g.createLinearGradient(0, -d * 1.25, 0, d * 0.33);
    for (let [v, color] of [
      [0, '#e9f1fc'],
      [0.43, '#c6d7ea'],
      [0.74, '#99b4d5'],
      [0.93, '#667d9c'],
      [1, '#374461'],
    ])
      ramp.addColorStop(v, color);
    g.beginPath();
    g.moveTo(0, 0);
    for (let u = 0; u <= l; u += 2) {
      let d1 = clamp(min(l - u, u) / 4, 0, 1) * d;
      g.lineTo(u, -d1 * (0.86 + 0.21 * cos(u * 0.13) + 0.19 * sin(u * 0.39) + rng() * 0.24));
    }
    for (let u = l; u > 0; u -= 2) {
      g.lineTo(u, d * (0.13 + 0.07 * sin(u * 0.17) + rng() * 0.19));
    }
    g.closePath();
    g.fillStyle = ramp;
    g.fill();
    for (let u = 1; u < l - 2; u += 2) {
      if (rng() < 0.23) {
        g.fillStyle = '#fffcecaf';
        g.fillRect(u, -d * (0.49 + rng() * 0.52), 1 + rng() * 3, 1);
      }
      if (rng() < 0.08) {
        g.fillStyle = '#b6e7ffdb';
        g.beginPath();
        g.moveTo(u - 1, 0);
        g.lineTo(u, d * (0.55 + rng()));
        g.lineTo(u + 1.5, 0);
        g.fill();
      }
    }
    g.restore();
  }
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(img, 0, 0);
  if (caps.size > 82) caps.delete(caps.keys().next().value);
  caps.set(key, canvas);
  return canvas;
}
function drawCap(id, x, y, w, h, flip, r, t) {
  const step = snowStep(r);
  if (!step) return;
  c.save();
  c.translate(x, y);
  if (flip) c.scale(-1, 1);
  c.drawImage(roofLayer(id, step), -w / 2, -h, w, h);
  if (!S.thaw[r])
    for (let j = 0; j < 6; j++) {
      const m = mod(t * 1.3 + j * 0.771, 1);
      oval(w * (sin(x + j * 10) * 0.36), -h * (0.64 - m * 0.55), 1, 2, 'rgba(182,232,255,' + (1 - m) + ')');
    }
  c.restore();
}
