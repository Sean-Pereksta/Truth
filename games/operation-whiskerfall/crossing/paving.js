'use strict';
function rosette(x, y, r, flower = false) {
  c.save();
  c.translate(x, y);
  c.scale(1, 0.46);
  glow(0, 8, r * 1.29, '9,7,20', 0.88);
  oval(0, 4, r + 2, r + 2, '#231a26', '#211725', 3);
  const stone = ['#a3877a', '#c6a387', '#866d6c', '#b89578', '#88726f'];
  const bands = flower ? 4 : 2;
  for (let j = 0; j < bands; j++) {
    let radius = r - j * (flower ? 10 : 6),
      n = flower ? 32 - j * 3 : 14;
    oval(0, 0, radius, radius, j === 1 ? '#294052' : '#57434a', '#211628', 2);
    for (let i = 0; i < n; i++) {
      const a = ((i + j * 0.5) * TAU) / n,
        b = a + TAU / n - 0.022;
      c.beginPath();
      c.arc(0, 0, radius - 1, a, b);
      c.arc(0, 0, radius - (flower ? 9 : 5), b, a, true);
      c.closePath();
      c.fillStyle = j === 1 && flower ? (i % 2 ? '#488080' : '#e4af61') : stone[(i * 7 + j) % 5];
      c.fill();
      c.beginPath();
      c.arc(0, 0, radius - 1, a, b);
      c.lineWidth = 1.3;
      c.strokeStyle = '#ffe0a2bb';
      c.stroke();
    }
  }
  oval(0, 0, r - (flower ? 39 : 11), r - (flower ? 39 : 11), flower ? '#846961' : '#4b3828');
  c.restore();
}
function groundDetails(objects) {
  for (let p of objects) {
    const u = p.x,
      v = p.y * D,
      w = p.w;
    if (p.house) {
      if (!p.marine && p.camp == null && p.id !== 'l5') houseSteps(p, u, v, w);
      glow(u, v - 12, w * 0.66, '16,9,20', 0.94, 0.29);
      glow(u, v + 8, w * 0.49, '247,146,36', 0.34, 0.3);
    }
    if (p.id === 'n13' || p.monument) rosette(u, v - w * 0.14, w * 0.81, true);
    if (p.id === 'n8') rosette(u, v - 3, 23);
    if (p.id === 'n9' || p.stall) {
      glow(u, v - 4, w * 0.68, '45,23,17', 0.72, 0.27);
      c.save();
      c.globalAlpha = 0.41;
      c.beginPath();
      c.ellipse(u, v - 7, w * 0.54, w * 0.145, 0, 0, TAU);
      c.clip();
      c.drawImage(art.limestone, 74, 400, 528, 241, u - w * 0.6, v - 28, w * 1.2, 42);
      c.restore();
    }
    if (/^n[0-3]$/.test(p.id) || p.id === 's11' || p.id === 's7') {
      glow(u, v - 6, w * 0.66, '22,20,14', 0.94, 0.31);
      if (p.treeBed) rosette(u, v - w * 0.085, w * 0.46);
      const rng = seed(round(u * 31 + v));
      for (let i = 0; i < 42; i++) {
        let a = rng() * TAU,
          d = w * (0.32 + rng() * 0.16);
        oval(
          u + cos(a) * d,
          v - 9 + sin(a) * d * 0.4,
          1 + rng() * 3,
          1.2,
          ['#dd8418', '#892919', '#ac9b31', '#ffae28'][i % 4],
        );
      }
    }
    if (p.id === 'n12' || p.id === 'n14' || p.box) glow(u, v, w * 0.74, '18,7,18', 0.88, 0.3);
  }
}

function berlinStreets() {
  c.save();
  c.save();
  // Gutter stones follow the shared frontage. No individual platforms.
  let curb = new Path2D();
  curb.moveTo(-821, 101);
  curb.bezierCurveTo(-637, 114, -554, 207, -351, 122);
  curb.bezierCurveTo(-198, 54, 261, 29, 240, -278);
  for (let [color, size] of [
    ['#271a28ba', 11],
    ['#be9172', 7],
    ['#896461', 4],
  ]) {
    c.strokeStyle = color;
    c.lineWidth = size;
    c.stroke(curb);
  }
  c.lineCap = 'butt';
  c.setLineDash([1.6, 14]);
  c.strokeStyle = '#392533';
  c.lineWidth = 7;
  c.stroke(curb);
  c.setLineDash([]);
  c.restore();
  for (const row of rows) {
    c.save();
    c.transform(1, row.slope * D, 0, 1, row.x, row.base * D);
    for (let [y, h, a] of [
      [-47, 57, 0.22],
      [-18, 24, 0.42],
      [-8, 11, 0.44],
    ]) {
      let g = c.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, 'rgba(12,7,19,' + a + ')');
      g.addColorStop(1, 'rgba(12,7,19,0)');
      c.fillStyle = g;
      c.fillRect(0, y, row.w, h);
    }
    c.restore();
  }
  c.restore();
}

// Build a single alpha mask for connected paths, then grade the surface from
// dirt to paving. Both masks sample world space so neighbouring cells agree.
function terrainMasks(x, y) {
  const side = 129;
  const data = Array.from({ length: 3 }, () => new ImageData(side, side));
  for (let j = 0; j < side; j++)
    for (let i = 0; i < side; i++) {
      let u = x + i * 4,
        v = (y + j * 4) / D,
        k = 4 * (j * side + i) + 3;
      let noise =
        sin(u * 0.102 + v * 0.043) * 3 +
        sin(v * 0.17 - u * 0.091) * 3 +
        sin(v * 0.019 + u * 0.024) * 7 +
        sin(u * 1.95 + v * 3) * 2;
      let p = plazaDistance(u, v),
        r = roadDistance(u, v),
        d = junction(p, r, 95);
      data[0].data[k] = 128 - (d + noise) * 11;
      data[1].data[k] = 127 - (p + noise * 1.5) * 4;
      data[2].data[k] = (min(v - 1440, 1840 - abs(u)) + noise * 4) * 1.07;
    }
  return data;
}
function terrainCell(x, y, data = terrainMasks(x, y)) {
  const small = terrainSurface(129, 129);
  const mask = small.getContext('2d');
  const layer = terrainSurface(514, 514);
  const g = layer.getContext('2d');
  for (let j of [2, 0, 1]) {
    if (j === 2 && (y < 482 || x > 1950 || x < -2520)) continue;
    mask.putImageData(data[j], 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, 514, 514);
    g.save();
    g.translate(1 - x, 1 - y);
    g.fillStyle = [patterns[3], patterns[0], '#e5f4ffdc'][j];
    g.fillRect(x - 1, y - 1, 514, 514);
    // Each region has a traditional paving material. The square and its
    // approach share a mask, so the bricks grade naturally into earth.
    if (j === 1)
      for (let z of zones) {
        const left = z.x - DX / 2,
          top = (z.y - DY / 2) * D;
        if (z.r === 4 || x + 513 < left || x - 1 > left + DX || y + 513 < top || y - 1 > top + DY * D)
          continue;
        g.fillStyle = patterns[[6, 7, 9, 6, 0, 7, 8, 9, 9][z.r]];
        g.fillRect(left, top, DX, DY * D);
        g.fillStyle = [
          '#2b17246b',
          '#1621363a',
          '#16203952',
          '#3815295c',
          '#0000',
          '#461c2573',
          '#1123384a',
          '#21457251',
          '#24163960',
        ][z.r];
        g.fillRect(left, top, DX, DY * D);
      }
    if (j === 0) {
      g.fillStyle = '#361f37a1';
      g.fillRect(x - 1, y - 1, 514, 514);
    }
    g.restore();
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(small, 0, 0, 514, 514);
    c.drawImage(layer, x - 1, y - 1);
  }
  const rand = seed(39312 + floor(x / 512) * 17 + floor(y / 512) * 101);
  for (let i = 0; i < 895; i++) {
    let u = x + rand() * 512,
      v = y + rand() * 512,
      p = plazaDistance(u, v / D),
      r = roadDistance(u, v / D);
    if (abs(min(p, r)) < 25)
      oval(
        u,
        v,
        1 + rand() * 4,
        rand() * 2 + 0.4,
        ['#9b843aa0', '#553522ad', '#b89155bd', '#47471692'][i % 4],
      );
  }
  // Parallel furrows on the outer farm plots, following their field boundary.
  if (y < -550 && y > -1600 && x > -1100 && x < 526) {
    c.save();
    c.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const a = -532 + i * 25;
      line(a, -1094, a + 34, -965, '#42231987', 17);
      line(a + 1, -1094, a + 36, -965, '#af913565', 8);
      for (let j = 0; j < 19; j++) oval(a + 2 * j, -1094 + j * 7, 4, 3, j % 2 ? '#ac9845' : '#657334');
    }
    c.restore();
  }
}

// A row of shops shares a single pavement. The front edge is laid along
// the street grade. Its end stones turn back into the two corner gardens.
function pavementCurve(w, r) {
  const d = [60, 65, 58, 63, 60, 66, 58, 61, 55][r];
  const path = [];
  const extent = 83,
    depth = 139,
    ry = (depth + d) / 2,
    rx = ry * 1.82,
    cx = rx - extent,
    cy = d - ry;
  // The entire walk is a closed path in world space. Both ends are full
  // elliptical turns, projected at the same pitch as the stone tree beds.
  const step = (x, y) => path.push({ x, y });
  for (let j = 0; j <= 120; j++) {
    const u = j / 120;
    step(cx + (w - 2 * cx) * u, d + sin(u * PI) ** 2 * (((r % 3) - 1) * 9 + cos(u * TAU) * 4));
  }
  for (let j = 1; j <= 140; j++) {
    const a = (PI * j) / 140;
    step(w - cx + rx * sin(a), cy + ry * cos(a));
  }
  for (let j = 1; j <= 100; j++) step(w - cx - ((w - 2 * cx) * j) / 100, -depth);
  for (let j = 1; j <= 140; j++) {
    const a = (PI * j) / 140;
    step(cx - rx * sin(a), cy - ry * cos(a));
  }
  return measureWalk(path);
}
function measureWalk(path) {
  let length = 0;
  path[0].len = 0;
  for (let j = 1; j < path.length; j++) {
    const p = path[j],
      q = path[j - 1];
    length += hypot(p.x - q.x, p.y - q.y);
    p.len = length;
  }
  const at = (s) => {
    const i = path.findIndex((p) => p.len >= s);
    if (i <= 0) return path[i === 0 ? 0 : path.length - 1];
    const a = path[i - 1],
      b = path[i],
      u = (s - a.len) / (b.len - a.len);
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
  };
  return { path, length, at };
}
// Bend the stone texture over narrow adjacent quads. The second row of
// setts sits lower and catches the gutter shadow from the near face.
function layBorder(curve, y, h, sy, sh, span, alpha) {
  const { length, at } = curve;
  const n = Math.ceil(length / span),
    w = length / n,
    sz = art.limestone.width;
  for (let i = 0; i < n; i++) {
    const count = 64,
      sc = sz / count,
      strip = w / count;
    for (let j = 0; j < count; j++) {
      const p = i * w + j * strip,
        a = at(p),
        b = at(p + strip);
      const angle = atan2(b.y - a.y, b.x - a.x);
      c.save();
      c.translate(a.x, a.y);
      c.rotate(angle);
      c.globalAlpha = alpha;
      c.drawImage(art.limestone, j * sc, sy, sc, sh, -0.42, y, strip + 0.85, h);
      c.restore();
    }
  }
}
function buildPavement(row) {
  const w = row.w,
    r = row.district,
    scale = 2;
  const layer = terrainSurface((w + 256) * scale, 306 * scale);
  const saved = c;
  c = layer.getContext('2d');
  c.scale(scale, scale);
  c.translate(128, 179);
  c.imageSmoothingQuality = 'high';
  const curve = pavementCurve(w, r);
  const boundary = new Path2D();
  for (const p of curve.path) boundary.lineTo(p.x, p.y);
  boundary.closePath();
  const area = new Path2D(boundary);
  c.save();
  c.translate(0, 10);
  c.strokeStyle = '#25142195';
  c.lineWidth = 23;
  c.shadowBlur = 18;
  c.shadowColor = '#150e1c';
  c.stroke(boundary);
  c.restore();
  c.save();
  c.clip(area);
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 4; j++) {
      c.save();
      c.translate(-112 + j * 268, -42);
      if (j % 2) {
        c.translate(268, 0);
        c.scale(-1, 1);
      }
      if (i === 0) c.scale(1, -1);
      c.drawImage(art.limestone, 0, 0, 1254, 803, 0, 0, 269, 116);
      c.restore();
    }
  c.fillStyle = '#2f1b2f76';
  c.fillRect(-111, -161, w + 222, 264);
  const sides = c.createLinearGradient(0, -150, 0, 66);
  sides.addColorStop(0, '#13101f65');
  sides.addColorStop(0.55, '#1f111c39');
  sides.addColorStop(1, '#46182b22');
  c.fillStyle = sides;
  c.fillRect(-111, -161, w + 222, 264);
  const shade = c.createLinearGradient(0, -31, 0, 26);
  shade.addColorStop(0, '#0f091875');
  shade.addColorStop(0.52, '#23131d8c');
  shade.addColorStop(1, '#12071500');
  c.fillStyle = shade;
  c.fillRect(32, -31, w - 64, 64);
  for (let x of [20, w - 20]) glow(x, -19, 71, '19,10,22', 0.91, 0.75);
  c.restore();
  layBorder(curve, 5, 13, 940, 156, 419, 0.73);
  layBorder(curve, -5, 13, r % 3 === 1 ? 1100 : 807, r % 3 === 1 ? 152 : 128, r % 3 === 1 ? 171 : 224, 1);
  c.strokeStyle = '#160b1d80';
  c.lineWidth = 1.7;
  c.save();
  c.translate(0, 8);
  c.stroke(boundary);
  c.restore();
  for (let [j, [u, action]] of row.doors.entries()) {
    const total = j === 1 ? 97 : j === 2 ? 71 : 78;
    const style = j === 1 ? 0 : j === 2 ? 2 : r % 2 ? 1 : 0;
    glow(u * w, 9, total * 0.62, '16,8,17', 0.83, 0.3);
    pic('portico' + style, u * w, style === 2 ? 21 : 18, total, style === 2 ? 27 : 24);
    glow(u * w, 31, total * 0.89, '255,163,38', 0.24, 0.48);
  }
  c = saved;
  return layer;
}
function districtGutter(row) {
  row.pavement ??= buildPavement(row);
  c.save();
  c.transform(1, row.slope * D, 0, 1, row.x, row.base * D);
  c.drawImage(row.pavement, -128, -179, row.w + 256, 306);
  c.restore();
}

// Buildings sit directly on the terrain. Contact shadow follows the
// actual facade. Only the doorstep has a raised face.
function houseSteps(p, x, y, w) {
  const [offset, grade, dy, doorWidth] = threshold(p.id);
  c.save();
  c.translate(x, y);
  if (p.flip) c.scale(-1, 1);
  const angled = p.id[0] === 'b';
  for (let j = 0; j < 2; j++) {
    const a = j ? -0.1 : -0.43,
      b = j ? 0.42 : -0.1,
      m = angled ? (j ? -0.17 : 0.23) : 0;
    c.save();
    c.transform(1, m, 0, 1, -w * 0.1, 0);
    glow((a + b + 0.2) * w * 0.5, -3, (b - a) * w * 0.77, '17,10,18', 0.92, 0.18);
    c.restore();
  }
  if (doorWidth) {
    c.translate(w * offset, w * dy);
    c.transform(1, grade, 0, 1, 0, 0);
    const size = doorWidth * w;
    glow(0, 7, size * 0.74, '14,6,17', 0.93, 0.22);
    pic('portico' + (p.action === 'mill' ? 1 : 0), 0, size * 0.23, size, size * 0.3);
  }
  c.restore();
}

// At a country crossroads the curb belongs to the lane. Two wide turns
// lead from the cross street around the block and into the north road.
function villageQuarter(r) {
  const paths = [],
    start = 404,
    corner = 233,
    end = 62;
  for (let u = start; u >= corner; u -= 3) paths.push({ x: u, y: -32 });
  for (let j = 0; j <= 100; j++) {
    const a = j * PI * 0.005;
    paths.push({ x: corner - (corner - end) * sin(a), y: -32 - 106 * (1 - cos(a)) });
  }
  for (let v = -140; v > -275; v -= 3) paths.push({ x: end, y: v });
  const curve = measureWalk(paths),
    layer = terrainSurface(892, 586),
    o = c;
  c = layer.getContext('2d');
  c.scale(2, 2);
  c.translate(0, 285);
  const path = new Path2D();
  for (let p of paths) path.lineTo(p.x, p.y);
  const area = new Path2D(path);
  area.lineTo(start, -279);
  area.closePath();
  c.save();
  c.clip(area);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 2; j++) {
      c.save();
      c.translate(45 + j * 245, -281 + i * 94);
      if (j % 2) {
        c.translate(245, 0);
        c.scale(-1, 1);
      }
      if (i % 2) {
        c.translate(0, 94);
        c.scale(1, -1);
      }
      c.drawImage(art.limestone, 0, 0, 1254, 803, 0, 0, 246, 95);
      c.restore();
    }
  c.fillStyle = [
    '#301f2f79',
    '#1818319a',
    '#26254294',
    '#3e182986',
    '#31242c74',
    '#19233fb2',
    '#202e288a',
    '#233f5585',
    '#2814308e',
  ][r];
  c.fillRect(0, -291, 417, 301);
  c.restore();
  c.save();
  c.translate(0, 6);
  c.strokeStyle = '#0e0716bf';
  c.shadowBlur = 16;
  c.shadowColor = '#130916';
  c.lineWidth = 17;
  c.stroke(path);
  c.restore();
  layBorder(curve, -12, 12, 940, 156, 437, 0.88);
  layBorder(curve, -5, 11, 1101, 151, 158, 1);
  // The gutter fades into gravel, never an abrupt square end.
  c.globalCompositeOperation = 'destination-in';
  const m = c.createRadialGradient(65, 0, 106, 65, 0, 318);
  m.addColorStop(0, '#000');
  m.addColorStop(0.53, '#000');
  m.addColorStop(1, '#0000');
  c.fillStyle = m;
  c.fillRect(0, -285, 448, 302);
  const v = c.createLinearGradient(0, -262, 0, -153);
  v.addColorStop(0, '#0000');
  v.addColorStop(1, '#000');
  c.fillStyle = v;
  c.fillRect(0, -285, 448, 302);
  c = o;
  return layer;
}
const quarterPieces = new Map();
function villageWalk(t) {
  if (!quarterPieces.has(t.r)) quarterPieces.set(t.r, villageQuarter(t.r));
  for (let s of [-1, 1]) {
    c.save();
    c.translate(t.x, t.y * D);
    c.scale(s, 1);
    c.drawImage(quarterPieces.get(t.r), 0, -285, 446, 293);
    c.restore();
  }
}

// Assemble a worker from the very same drawing functions used on the
// main thread. A Blob keeps both entry points usable offline. Transferring
// the rendered bitmap avoids scheduling a frame of road painting on input.
let terrainWorker = null,
  terrainBusy = false,
  terrainIdle = false;
let pendingTerrain = [],
  lastTileView = '';
// Loose file URLs have opaque origins and cannot transfer image pixels to a worker.
const localTextures = location.protocol === 'file:' && !window.crossingArt;

function terrainInbox({ data }) {
  if (data.init) {
    Object.assign(self, data.init);
    if (data.init.art) makeGroundPatterns();
    return;
  }
  const { i, j, objects } = data;
  if (!objects) {
    const masks = terrainMasks(i * 512, j * 512);
    self.postMessage(
      { i, j, masks },
      masks.map((m) => m.data.buffer),
    );
    return;
  }
  const bitmap = drawTerrainTile(i, j, objects).transferToImageBitmap();
  self.postMessage({ i, j, bitmap }, [bitmap]);
}

async function startTerrainWorker() {
  if (!window.Worker || !window.OffscreenCanvas || !window.createImageBitmap) return;
  let href;
  const images = {};
  const fallback = (error) => {
    console.warn('Using the local terrain renderer.', error?.message || error);
    for (const image of Object.values(images)) image.close();
    terrainWorker?.terminate();
    terrainWorker = null;
    terrainBusy = false;
    nextTerrain();
  };
  try {
    const source = [
      "'use strict';",
      'const {floor,abs,min,max,round,hypot,cos,sin,atan2,PI}=Math, TAU=2*PI;',
      'const patterns=[], quarterPieces=new Map(), ctx=new OffscreenCanvas(1,1).getContext("2d"); let c=ctx;',
      'const clamp=' + clamp.toString() + ';',
      ...[
        crossingOffset,
        river,
        northLane,
        stationApron,
        junction,
        plazaDistance,
        roadDistance,
        seed,
        line,
        oval,
        glow,
        pic,
        threshold,
        terrainSurface,
        makeGroundPatterns,
        terrainMasks,
        terrainCell,
        measureWalk,
        pavementCurve,
        layBorder,
        buildPavement,
        districtGutter,
        houseSteps,
        villageQuarter,
        villageWalk,
        rosette,
        groundDetails,
        berlinStreets,
        drawTerrainTile,
        terrainInbox,
      ].map((fn) => fn.toString()),
      'self.onmessage=terrainInbox;',
    ].join('\n');
    href = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    const worker = (terrainWorker = new Worker(href));
    worker.onerror = (e) => {
      e.preventDefault();
      fallback(e);
    };
    worker.onmessage = ({ data: { i, j, bitmap, masks } }) => {
      terrainBusy = false;
      if (masks) {
        warmLocalTile(i, j, masks);
        return;
      }
      const id = i + ':' + j;
      // A fast train journey or a zoom change may overtake a request.
      if (!tiles.has(id) && pendingTerrain.some(([x, y]) => x === i && y === j)) rememberTile(id, bitmap);
      else bitmap.close();
      nextTerrain();
    };
    if (localTextures) {
      worker.postMessage({ init: { DX, DY, D, cityPlans } });
      return;
    }
    const names = ['ground', 'stone', 'wet', 'limestone', 'portico0', 'portico1', 'portico2'];
    const sources = await Promise.all(names.map((id) => createImageBitmap(art[id])));
    if (terrainWorker !== worker) {
      sources.forEach((b) => b.close());
      return;
    }
    for (const [n, id] of names.entries()) images[id] = sources[n];
    worker.postMessage(
      { init: { DX, DY, D, cityPlans, rows, towns, zones, thresholds, art: images } },
      sources,
    );
  } catch (error) {
    fallback(error);
  } finally {
    if (href) URL.revokeObjectURL(href);
  }
}

function nextTerrain() {
  if (chamber) {
    lastTileView = '';
    return;
  }
  if (terrainBusy || terrainIdle) return;
  const job = pendingTerrain.find(([i, j]) => !tiles.has(i + ':' + j));
  if (!job) return;
  if (terrainWorker) {
    const [i, j] = job;
    terrainBusy = true;
    // Do not copy mutable game objects, linked entities or player state.
    const objects = localTextures
      ? null
      : tileProps(i, j).map(
          ({ id, x, y, w, house, marine, camp, action, flip, monument, stall, treeBed, box }) => ({
            id,
            x,
            y,
            w,
            house,
            marine,
            camp,
            action,
            flip,
            monument,
            stall,
            treeBed,
            box: !!box,
          }),
        );
    terrainWorker.postMessage({ i, j, objects });
    return;
  }
  warmLocalTile(...job);
}
function warmLocalTile(i, j, masks) {
  terrainIdle = true;
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 35));
  idle(
    () => {
      terrainIdle = false;
      const id = i + ':' + j;
      if (!chamber && !tiles.has(id) && pendingTerrain.some(([x, y]) => x === i && y === j))
        rememberTile(id, drawTerrainTile(i, j, tileProps(i, j), masks));
      nextTerrain();
    },
    { timeout: 230 },
  );
}

function warmTerrain(l, r, t, b) {
  const x0 = floor(l / 512),
    x1 = floor(r / 512),
    y0 = floor(t / 512),
    y1 = floor(b / 512);
  const view = [x0, x1, y0, y1].join(':');
  if (view === lastTileView) return;
  lastTileView = view;
  const candidates = [];
  for (let j = y0 - 1; j <= y1 + 1; j++)
    for (let i = x0 - 1; i <= x1 + 1; i++) {
      if (i < x0 || i > x1 || j < y0 || j > y1) candidates.push([i, j]);
    }
  const d = ([i, j]) => hypot(i + 0.5 - (l + r) / 1024, j + 0.5 - (t + b) / 1024);
  pendingTerrain = candidates.sort((a, b) => d(a) - d(b));
  nextTerrain();
}
