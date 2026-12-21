'use strict';
// Lanes, bank clearances and district props are in world units. Rendering
// queries these same curves when a terrain cell enters the camera.
function northLane(y) {
  return 241 + 87 * Math.cos((y + 333) * 0.0048);
}
const frontY = (row, x) => row.base + (x - row.x) * row.slope;
const rows = [];
function frontage(id, x, base, w, h, slope, doors) {
  const row = { id, x, base, w, h, slope, doors };
  rows.push(row);
  for (let [u, action, title] of doors) {
    const X = x + w * u,
      Y = frontY(row, X) + 29;
    sites.push({ x: X, y: Y, door: { x: X, y: Y }, action, title, row: true });
  }
  return row;
}
function surveyCollision(x, y, r) {
  for (let row of rows) {
    if (x < row.x - r || x > row.x + row.w + r) continue;
    const dy = y - frontY(row, x);
    if (dy < r && dy > -90 - r) return true;
  }
  return false;
}
function marketLife() {
  const row = frontage('row0', -696, 0, 882, 323, -0.216, [
    [0.23, 'shop', 'Produce stall'],
    [0.452, 'shop', 'Pretzel market'],
    [0.697, 'forge', 'Resistance workshop'],
    [0.91, 'inn', 'Safe house'],
  ]);
  frontage('row1', 786, -207, 897, 273, -0.017, [
    [0.27, 'vault', 'Station bunker'],
    [0.48, 'station', 'Railway station'],
    [0.685, 'board', 'Courier office'],
  ]);
  const backs = frontage('rear', -649, 585, 592, 165, -0.076, [[0.938, 'board', 'Courtyard noticeboard']]);
  // The north entrances open onto the market. The visible service door
  // opens into the orchard behind the houses.
  for (let [u, action, title] of [
    [0.27, 'station', 'Railway office'],
    [0.62, 'inn', 'Orchard lodgings'],
  ]) {
    let x = backs.x + backs.w * u,
      y = frontY(backs, x) - 119;
    sites.push({ x, y, door: { x, y }, action, title, row: true });
  }
  for (let [x, y, a, lib] of [
    [-324, -37, 9],
    [-417, 159, 10],
    [-81, -83, 8],
    [120, -130, 10],
    [-159, 100, 9, true],
    [-372, 218, 8, true],
    [185, 99, 10, true],
  ]) {
    civilians.push({ x, y, hx: x, hy: y, id: 'a' + a, lib, r: 4, phase: x * 0.78 });
  }
  const lamp = (x, y) => prop('n8', x, y, 51, 11);
  prop('n13', -473, 85, 144, 55);
  prop('n14', -649, 92, 128, 0, { box: [53, 20], action: 'shop', title: 'Flower market' });
  for (let [x, y] of [
    [-578, 136],
    [-363, 34],
    [-36, -68],
    [175, -121],
    [-330, 367],
    [153, 344],
    [-633, 334],
    [-299, -326],
    [30, -420],
    [180, -579],
    [357, -575],
    [807, -94],
    [805, 112],
    [1634, 102],
  ])
    lamp(x, y);
  prop('n9', -44, 399, 98, 0, { box: [42, 12] });
  prop('n9', -257, 392, 98, 0, { box: [42, 12] });

  prop('s14', -573, 304, 100, 0, { box: [40, 14] });
  prop('s13', -635, -318, 94, 0, { box: [43, 14] });
  prop('s15', -413, -382, 128, 0, { box: [58, 12] });
  prop('n11', -179, -77, 46, 17, { hp: 37 });
  for (let [x, y, w, i] of [
    [-720, 219, 164, 1],
    [218, 589, 168, 1],
    [292, 472, 186, 0],
    [449, -179, 132, 1],
    [-315, -561, 176, 0],
    [-673, -438, 171, 1],
    [841, 501, 173, 1],
    [1589, 481, 188, 0],
    [744, 507, 156, 1],
  ]) {
    prop('n' + i, x, y, w, 18, { planted: true });
  }
  for (let [x, y] of [
    [-610, 166],
    [-383, 171],
    [185, 329],
    [255, 387],
    [-312, 381],
    [-5, 413],
    [-700, 221],
    [210, -258],
    [361, -496],
    [170, -592],
    [-523, -345],
    [-565, -342],
    [-166, -363],
    [366, -572],
    [761, 215],
    [841, -391],
  ])
    prop('n' + (x % 2 ? 5 : 6), x, y, 66);
  for (let x of [-620, -312, -239]) prop('s8', x, -811, 69, 17);
  prop('farm0', -168, -878, 168, 0, {
    house: true,
    action: 'mill',
    title: 'North windmill',
    door: { x: -168, y: -851 },
  });
  prop('farm2', -409, -854, 168, 0, {
    house: true,
    action: 'inn',
    title: 'Mill cottage',
    door: { x: -409, y: -824 },
  });
  prop('farm7', -58, -848, 83, 21);
  prop('farm8', -528, -811, 79, 21);
  for (let i = 0; i < 5; i++) prop('farm6', -460 + i * 86, -1103, 87, 0, { box: [41, 7] });
  for (let i = 0; i < 4; i++) prop('farm6', -805 + i * 77, -1103, 79, 0, { box: [37, 7] });
  for (let i = 0; i < 6; i++)
    prop('farm' + (i % 3 === 2 ? 4 : 3), -87 - i * 63, -1214 + sin(i * 9) * 57, 43 + (i % 3) * 9, 9, {
      livestock: true,
    });
  for (let i = 0; i < 3; i++) prop('farm5', -132 + i * 32, -816 + sin(i) * 19, 25, 0, { livestock: true });
  const point = { x: 180, y: 211 };
  caches.push(
    prop('n12', point.x, point.y, 51, 15, { code: caches.length, action: 'chest', title: 'Cache', rgn: 4 }),
  );
}
// A long sloped shopfront can span almost 200 units of depth. Its center
// cannot represent both end doors. Keep each section within the width of
// one pair of feet in depth, including when no scout is behind the roof.
const frontageSections = (row) => max(1, Math.ceil(abs(row.slope * row.w) / 18));
const shopDepth = (row, x, span) => frontY(row, x) - abs(row.slope) * (span * 0.5 + 32) - 4;
function paintRows(q, t, actors = squad()) {
  for (let row of rows) {
    let { x, base, w, h, slope, id } = row;
    if (abs(x + w / 2 - cam.x) > W / 2 / cam.z + w / 2 + 40 || abs(base - cam.y) > H / 2 / cam.z / D + 775)
      continue;
    const img = art[id],
      top = id === 'row0' ? 0 : id === 'row1' ? 1 : 2;
    const local = row.district != null;
    const left = local ? 1 : [0.975, 0.96, 1][top],
      right = local
        ? [0.92, 0.914, 0.89, 0.891, 0, 0.86, 0.85, 0.884, 0.927][row.district]
        : [0.62, 0.715, 0.86][top];
    // Each shop gets its own depth and occlusion test. The source roofline
    // remains uncut. The player can walk the entire service lane behind it.
    const obscured = actors.filter(
      (p) =>
        p.x > x - 152 && p.x < x + w + 152 && p.y < frontY(row, p.x) && p.y > frontY(row, p.x) - h / D - 82,
    );
    const sections = obscured.length ? 66 : frontageSections(row);
    for (let j = 1; j <= sections; j++) {
      const a = (j - 1) / sections,
        b = j / sections,
        u = (a + b) * 0.5,
        X = x + u * w,
        Y = frontY(row, X);
      let near = 0;
      for (const p of obscured) {
        const behind = frontY(row, p.x) - p.y;
        near = max(
          near,
          clamp(behind / 65, 0, 1) *
            clamp(((p.boss || p.director ? 199 : 152) - abs(p.x - X)) / 90, 0, 1) *
            clamp((h / D + 82 - behind) / 72, 0, 1),
        );
      }
      q.push({
        x: X,
        y: shopDepth(row, X, w / sections),
        render: () => {
          c.save();
          const shear = slope * D + ((left - right) * h) / w;
          c.transform(1, shear, 0, 1, x, base * D - left * h);
          c.globalAlpha = 1 - 0.75 * near;
          const sx = round(a * img.width),
            sw = round(b * img.width) - sx;
          const slice = (image) =>
            c.drawImage(
              image,
              sx,
              0,
              sw,
              img.height,
              (w * sx) / img.width,
              0,
              (w * sw) / img.width + 0.55,
              h,
            );
          slice(img);
          const r = zone(X, Y),
            step = snowStep(r);
          if (step) {
            slice(roofLayer(id, step));
            if (!S.thaw[r])
              for (const [a, b, x, y] of ledges[id] || []) {
                for (let j = 0; j < 3; j++) {
                  const v = (j + 0.17) / 3,
                    l = (a + (x - a) * v) / 1050;
                  if (l < sx / img.width || l >= (sx + sw) / img.width) continue;
                  let k = mod(t * 1.2 + j * 0.75 + x, 1);
                  oval(
                    w * l,
                    h * ((b + (y - b) * v) / 196 + k * 0.4),
                    1,
                    2,
                    'rgba(165,231,255,' + (1 - k) + ')',
                  );
                }
              }
          }
          c.restore();
        },
      });
    }
    for (let [u, action] of row.doors) {
      let a = x + w * u,
        b = frontY(row, a) * D;
      if (action === 'forge') {
        glow(a, b + 8, 90, '255,126,16', 0.42, 0.5);
        for (let j = 0; j < 13; j++) {
          let m = mod(t * 1.25 + j * 0.195, 1);
          oval(a + sin(j * 59 + t) * 21, b - 16 - m * 67, 1, 1.7, 'rgba(255,193,42,' + (1 - m) + ')');
        }
      }
      reflection(a, b, t, 1.4);
    }
  }
}
function reflection(x, y, t, k = 1) {
  glow(x, y + 28, 54 * k, '255,163,38', 0.26, 0.96);
  for (let j = 0; j < 72; j++) {
    let v = mod(j * 0.618 + sin(j) * 0.1, 1),
      a = x + (sin(j * 57 + x) * 16 + sin(t * 2 + j) * 2) * (1 - v * 0.42) * k;
    let b = y + v * 147 * k;
    line(
      a,
      b,
      a + 2 + abs(cos(j + t * 0.4)) * 6,
      b - 0.4,
      'rgba(255,199,88,' + (1 - v) * (0.67 + 0.23 * sin(t * 3 + j)) + ')',
      1.3 + (j % 3) * 0.46,
    );
  }
}

// Distance fields let country roads fork and merge before any material is
// applied. Negative values are inside a road, plaza or courtyard.
function junction(a, b, k) {
  const h = max(k - abs(a - b), 0);
  return min(a, b) - (h * h) / (4 * k);
}
function plazaDistance(x, y) {
  const col = round(x / DX),
    row = round(y / DY),
    u = x - col * DX,
    v = y - row * DY;
  const home = !col && !row;
  const sx = home ? 788 : 657,
    sy = home ? 571 : 472;
  let d = (Math.sqrt(((u + 80) / sx) ** 2 + (v / sy) ** 2) - 1) * sy;
  const arena = (Math.sqrt(((u - 1200) / (home ? 574 : 465)) ** 2 + (v / (home ? 490 : 383)) ** 2) - 1) * 428;
  d = junction(d, arena, 120);
  const a = u < 0 ? (v < 0 ? -1270 : -1190) : 1235,
    b = u < 0 && v < 0 ? -1000 : 1000;
  d = min(d, Math.sqrt((u - a) ** 2 + ((v - b) * 1.44) ** 2) - 349);
  if (home && y > 492 && y < 1160) {
    d = junction(d, hypot((x - 216) * 0.89, (y - 831) * 1.19) - 187, 71);
    d = junction(d, max(abs(y - 876 + sin(x * 0.012) * 22) - 49, abs(x - 117) - 134), 62);
  }
  if (home && y < 100 && y > -836) d = junction(d, max(abs(x - northLane(y)) - 71, -y - 536), 70);
  if (abs(v) < 90 && u > 0 && u < 1190) d = min(d, abs(v) - 78);
  if (!home && v < 186 && v > -822) d = junction(d, stationApron(x, y), 61);
  return d;
}
function roadDistance(x, y) {
  const u = x - round(x / DX) * DX,
    v = y - round(y / DY) * DY;
  const crossing = round(y / 1000) * 1000;
  const horizontal =
    abs(
      y - crossing - 27 * sin(x * 0.005) * sin((x - river(clamp(round(x / DX), -1, 1), crossing)) * 0.002),
    ) - (crossing % 3000 ? 54 : 72);
  const main = abs(u - 37 * sin(y * 0.004)) - 61;
  const minor = abs(u - (u < 0 ? -1210 : 1235) - 33 * cos(y * 0.006)) - 42;
  let d = junction(horizontal, min(main, minor), 85);
  if (y < -240 && y > -1170 && abs(x) < 580) {
    d = junction(d, max(abs(x - northLane(y)) - 65, max(-y - 1000, y + 230)), 68);
    // Curving cart lane from the west farm to the mill.
    d = junction(d, Math.sqrt(((x + 205) * 0.47) ** 2 + ((y + 890) * 1.11) ** 2) - 112, 71);
  }
  return d;
}
