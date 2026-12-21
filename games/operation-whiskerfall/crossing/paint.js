'use strict';
const $ = (id) => document.getElementById(id),
  field = $('field'),
  ctx = field.getContext('2d', { alpha: false });
const art = {},
  recoveredArt = new Map(),
  tiles = new Map(),
  patterns = [],
  cam = { x: 0, y: 0, z: 1 },
  D = 0.75;
let c = ctx,
  W = 0,
  H = 0,
  dpr = 1,
  sky = 0;
function url(id) {
  if (recoveredArt.has(id)) return recoveredArt.get(id);
  const packed = window.crossingArt;
  if (!packed?.[id])
    return (id.startsWith('inn-') ? 'assets/tavern/' + id.slice(4) : 'crossing/art/' + id) + '.webp';
  // The first consumer may be a CSS portrait sheet or the canvas loader.
  // Both must reuse the same short URL in the standalone build.
  if (packed[id].startsWith('data:')) {
    const raw = packed[id].split(',')[1];
    const bytes =
      typeof Uint8Array.fromBase64 === 'function'
        ? Uint8Array.fromBase64(raw)
        : Uint8Array.from(atob(raw), (ch) => ch.charCodeAt(0));
    packed[id] = URL.createObjectURL(new Blob([bytes], { type: 'image/webp' }));
  }
  return packed[id];
}
// A temporary failure on a single illustration must not strand the loading
// screen. Only web requests need cache busting. Keep file and blob URLs intact.
async function decodeIllustration(id) {
  const remote = !window.crossingArt && /^https?:$/.test(location.protocol);
  const attempts = remote ? 3 : 1;
  const path = url(id).split('?')[0];
  for (let i = 0; i < attempts; i++) {
    if (i) await new Promise((resolve) => setTimeout(resolve, i === 1 ? 350 : 1400));
    const img = new Image();
    let timer;
    try {
      img.src = url(id);
      const decode = img.decode();
      if (remote) {
        const timeout = new Promise((_, reject) => {
          timer = setTimeout(() => {
            img.removeAttribute('src');
            reject(new Error('Illustration timed out'));
          }, 15000);
        });
        await Promise.race([decode, timeout]);
      } else await decode;
      return img;
    } catch (error) {
      if (remote) recoveredArt.set(id, path + '?retry=' + Date.now());
      if (i + 1 === attempts) throw error;
    } finally {
      clearTimeout(timer);
    }
  }
}
async function loadIllustrations(names) {
  const list = [...new Set(names)],
    bar = $('loadProgress'),
    status = $('loadLabel');
  let pending = list.filter((id) => !art[id]);
  bar.max = list.length;
  bar.value = list.length - pending.length;
  while (pending.length) {
    let next = 0,
      failed = false;
    async function loadNext() {
      while (!failed && next < pending.length) {
        const id = pending[next++];
        try {
          art[id] = await decodeIllustration(id);
        } catch (error) {
          if (!failed) console.warn('Unable to load illustration', id, error);
          failed = true;
          return;
        }
        if (id === 'porch') $('loading').style.setProperty('--farmhouse', `url("${art[id].src}")`);
        bar.value++;
        if (bar.value === list.length) status.textContent = 'Opening the gates…';
        else if (bar.value % 9 === 0)
          status.textContent = 'Lighting the station lamps… ' + floor((bar.value / list.length) * 100) + '%';
      }
    }
    // Drain the other requests before showing the error. Otherwise their
    // progress updates can overwrite it, or collide with a manual retry.
    await Promise.all(Array.from({ length: 12 }, loadNext));
    pending = pending.filter((id) => !art[id]);
    if (failed) {
      status.textContent = 'An illustration didn’t load. Your progress is safe.';
      const retry = document.createElement('button');
      retry.id = 'retryLoad';
      retry.textContent = 'Try again';
      retry.setAttribute('aria-describedby', 'loadLabel');
      $('loading').append(retry);
      retry.focus();
      await new Promise((resolve) => retry.addEventListener('click', resolve, { once: true }));
      retry.remove();
      status.textContent = 'Retrying missing illustrations…';
    }
  }
}
async function loadPaint() {
  const names = [
    'porch',
    ...minnowArt.map((s) => 'inn-' + s),
    'title-heroes',
    'central-berlin',
    'relay',
    'whiskers',
    ...['watch', 'march', 'order', 'fire', 'stagger', 'fall', 'speech'].map((clip) => 'whiskers-' + clip),
    'meadow',
    'firelight',
    'album',
    'evidence',
    'settlement',
    'stations',
    'story-props',
    'faces',
    'order-art',
    'stickers',
    'interiors',
    'express',
    'platforms',
    'works',
    'villages',
    'atlas-world',
    'target-dummy',
    'limestone',
    'stone',
    'town0',
    'town1',
    'town2',
    'town3',
    'town5',
    'town6',
    'town7',
    'town8',
    'a8',
    'a9',
    'a10',
    'stonefloor',
    'ground',
    'shop',
    'row0',
    'row1',
    'rear',
    'wet',
    'viaduct',
  ];
  for (const [k, n] of Object.entries({
    trait: 16,
    fall: 46,
    support: 9,
    stairs: 9,
    parapet: 9,
    talus: 27,
    seal: 16,
    air: 9,
    vfx: 32,
    ability: 24,
    magic: 12,
    portico: 9,
    detail: 9,
    edge: 16,
    royal: 16,
    alcove: 9,
    plinth: 9,
    vendor: 9,
    gate: 9,
    relic: 9,
    cast: 32,
    stance: 24,
    tell: 9,
    effect: 16,
    crypt: 9,
    camp: 9,
    farm: 9,
    s: 16,
    l: 9,
    b: 9,
    t: 9,
    n: 15,
    v: 9,
    e: 16,
    a: 4,
  }))
    for (let i = 0; i < n; i++) names.push(k + i);
  for (const item of all) if (!names.includes(item.icon)) names.push(item.icon);
  for (const key of ['base', ...all.filter((i) => i.slot === 'armor').map((i) => i.id)])
    names.push('nyx-' + key, 'pearl-' + key);
  for (let j = 0; j < 8; j++) for (const hero of ['nyx', 'pearl']) names.push(hero + '-armor_' + j + '-worn');
  for (let i = 0; i < keepers.length; i++) for (let n = 0; n < 4; n++) names.push('keeper' + i + '-' + n);
  for (let i = 0; i < retainers.length; i++) for (let n = 0; n < 2; n++) names.push('retainer' + i + '-' + n);
  for (let i = 0; i < motions.length; i++)
    for (let n = 1; n <= (i < 15 ? 3 : 1); n++) names.push('stance' + i + '-' + n);
  // Bound concurrent image decodes on phones. The loading bar advances on
  // decoded, usable art and covers the same assets in the offline build.
  await loadIllustrations(names);
  // Menus and canvas share the same decoded sheets, including recovered URLs.
  for (const name of [
    'album',
    'evidence',
    'faces',
    'atlas-world',
    'porch',
    'stickers',
    'residents-0',
    'residents-1',
    'residents-2',
    'residents-3',
    'residents-4',
  ]) {
    const source = new URL(url(name), document.baseURI).href;
    document.documentElement.style.setProperty('--' + name, `url("${source}")`);
  }
  // Coal smoke uses the same curl silhouettes as a smoke bomb.
  const steam = document.createElement('canvas');
  steam.width = 128;
  steam.height = 112;
  const vapour = steam.getContext('2d');
  vapour.filter = 'saturate(.18) brightness(1.62)';
  vapour.drawImage(art.effect6, 0, 0, steam.width, steam.height);
  art.steam = steam;
  makeGroundPatterns();
  patterns[5] = ctx.createPattern(art.stonefloor, 'repeat');
}

function terrainSurface(width, height) {
  if (typeof document === 'undefined') return new OffscreenCanvas(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}
function makeGroundPatterns() {
  // Mirror texture edges to avoid seams between streamed ground cells.
  for (let j = 0; j < 8; j++) {
    const i = j % 4;
    const s = (j < 4 ? [449, 315, 410, 322] : [349, 292, 357, 356])[i];
    const canvas = terrainSurface(2 * s, 2 * round(s * 0.68));
    let g = canvas.getContext('2d');
    g.translate(s, canvas.height / 2);
    for (let a of [-1, 1])
      for (let b of [-1, 1]) {
        g.save();
        g.scale(a, b);
        g.drawImage(
          j < 4 ? art.ground : art.stone,
          3 + (i % 2) * 627,
          3 + floor(i / 2) * 627,
          621,
          621,
          0,
          0,
          s,
          canvas.height / 2,
        );
        g.restore();
      }
    patterns[j < 4 ? i : i + 6] = ctx.createPattern(canvas, 'repeat');
  }
  patterns[0] = ctx.createPattern(art.wet, 'repeat');
  patterns[0].setTransform(new DOMMatrix().scale(0.52, 0.34));
  patterns[4] = patterns[0];
}
// Applying a filter to the live canvas can force a readback of the entire
// battlefield for each hit, projectile and dash echo. Tint only the local
// source sheet once. Keep a bounded working set as the player travels.
const colorSheets = new Map();
let colorPixels = 0;
function colored(img, effect) {
  if (!effect) return img;
  const key = img.src + ' ' + effect;
  if (colorSheets.has(key)) {
    const found = colorSheets.get(key);
    colorSheets.delete(key);
    colorSheets.set(key, found);
    return found;
  }
  const image = document.createElement('canvas');
  image.width = img.width;
  image.height = img.height;
  const g = image.getContext('2d', { willReadFrequently: true });
  g.filter = effect;
  g.drawImage(img, 0, 0);
  colorPixels += image.width * image.height;
  colorSheets.set(key, image);
  while (colorSheets.size > 1 && colorPixels > 8 * 1024 * 1024) {
    const [oldest, old] = colorSheets.entries().next().value;
    colorPixels -= old.width * old.height;
    colorSheets.delete(oldest);
  }
  return image;
}
function resize() {
  W = innerWidth;
  H = innerHeight;
  dpr = min(1.6, devicePixelRatio, Math.sqrt(3400000 / W / H));
  field.width = round(W * dpr);
  field.height = round(H * dpr);
}
function line(x, y, u, v, color, w = 1) {
  c.strokeStyle = color;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  c.stroke();
}
function oval(x, y, w, h, fill, stroke, lw = 1) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, TAU);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = lw;
    c.stroke();
  }
}
function glow(x, y, r, rgb, a = 1, sy = 1) {
  c.save();
  c.translate(x, y);
  c.scale(1, sy);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
  g.addColorStop(1, 'rgba(' + rgb + ',0)');
  c.fillStyle = g;
  c.fillRect(-r, -r, r * 2, r * 2);
  c.restore();
}
function pic(id, x, y, w, h, flip = false) {
  const a = art[id];
  h = h || (w * a.height) / a.width;
  if (flip) {
    c.save();
    c.translate(x, y);
    c.scale(-1, 1);
    c.drawImage(a, -w / 2, -h, w, h);
    c.restore();
  } else c.drawImage(a, x - w / 2, y - h, w, h);
}
function label(str, x, y, col = '#fff1c2', size = 14) {
  c.font = 'bold ' + size + 'px Georgia';
  c.textAlign = 'center';
  c.strokeStyle = '#111326';
  c.lineWidth = 3.5;
  c.lineJoin = 'round';
  c.strokeText(str, x, y);
  c.fillStyle = col;
  c.fillText(str, x, y);
}
function tile(i, j) {
  const k = i + ':' + j;
  if (tiles.has(k)) {
    const old = tiles.get(k);
    tiles.delete(k);
    tiles.set(k, old);
    return old;
  }
  const painted = drawTerrainTile(i, j, tileProps(i, j));
  rememberTile(k, painted);
  return painted;
}
function rememberTile(k, surface) {
  const limit = max(52, (Math.ceil(W / 512 / cam.z) + 3) * (Math.ceil(H / 512 / cam.z) + 3));
  while (tiles.size >= limit) {
    const first = tiles.keys().next().value;
    tiles.get(first).close?.();
    tiles.delete(first);
  }
  tiles.set(k, surface);
}
function tileProps(i, j) {
  return nearby(i * 512 + 256, (j * 512 + 256) / D, 493, 574);
}
// Both the worker and the synchronous fallback draw the same ground, down
// to the seed for a single leaf. Only static objects are baked into a tile.
function drawTerrainTile(i, j, objects, masks) {
  const saved = c;
  const a = terrainSurface(514, 514),
    x = i * 512,
    y = j * 512;
  c = a.getContext('2d');
  c.translate(1 - x, 1 - y);
  c.fillStyle = patterns[1];
  c.fillRect(x - 1, y - 1, 514, 514);
  c.fillStyle = '#13243774';
  c.fillRect(x - 1, y - 1, 514, 514);
  const rand = seed(8987254 + i * 35791 + j * 736);
  terrainCell(x, y, masks);
  if (x < 1850 && x + 512 > -1100 && y < 720 && y + 512 > -1100) berlinStreets();
  for (let row of rows)
    if (
      row.district != null &&
      x < row.x + row.w + 133 &&
      x + 512 > row.x - 133 &&
      abs(y + 256 - row.base * D) < 616
    )
      districtGutter(row);
  for (let town of towns)
    if (town.i && abs(x + 256 - town.x) < 717 && abs(y + 256 - town.y * D) < 557) villageWalk(town);
  groundDetails(objects);
  // Flecks of fallen leaves and pale seeds, generated once per tile.
  for (let q = 0; q < 535; q++) {
    const u = x + rand() * 512,
      v = y + rand() * 512;
    c.fillStyle = ['#ffa324b0', '#f4cc6b98', '#ff6028a3', '#3c202a91'][q % 4];
    c.beginPath();
    c.ellipse(u, v, rand() * 3 + 0.7, rand() * 1.4 + 0.2, rand() * PI, 0, TAU);
    c.fill();
  }
  c = saved;
  return a;
}
function water(col, top, bottom, t, queue) {
  const bank = new Path2D();
  const edge = (side, y) =>
    river(col, y) + side * (bankSpan(y) + 3.1 * sin(y * 0.08 + col) + 1.8 * cos(y * 0.189 + side));
  for (let y = top; y <= bottom; y += 6) bank.lineTo(edge(-1, y), y * D);
  for (let y = bottom; y >= top; y -= 6) bank.lineTo(edge(1, y), y * D);
  bank.closePath();
  c.save();
  c.lineJoin = 'round';
  for (let [width, color] of [
    [24, '#1f182863'],
    [15, '#392d3273'],
    [9, '#67543e'],
    [6, '#292536'],
  ]) {
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke(bank);
  }
  c.restore();
  c.save();
  c.clip(bank);
  c.fillStyle = patterns[2];
  c.translate(0, mod(t * 13, 558));
  c.fillRect(col * DX + 128, top * D - 570, 1110, (bottom - top) * D + 580);
  c.restore();
  c.save();
  c.clip(bank);
  c.globalAlpha = 0.34;
  c.fillStyle = patterns[2];
  c.translate(sin(t) * 13, -mod(t * 9, 558));
  c.fillRect(col * DX + 128, top * D, 1110, (bottom - top) * D + 580);
  c.restore();
  c.save();
  c.clip(bank);
  for (const [width, color] of [
    [43, '#0416344a'],
    [19, '#0c153976'],
    [8, '#3aa3c23b'],
    [3, '#80cce96f'],
  ]) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke(bank);
  }
  for (let y = top; y <= bottom; y += 8) {
    let x = river(col, y),
      d = sin(y * 13.74 + t * 0.65) * 111;
    line(
      x + d - 6,
      y * D,
      x + d + 8 + 4 * sin(y + t),
      y * D + sin(y),
      y % 3 ? '#afffff85' : '#ffcc72ce',
      1.4,
    );
    for (const side of [-1, 1]) {
      const q = edge(side, y) - side * (6 + sin(y * 0.07 + t * 2) * 3);
      line(q, y * D, q - side * (4 + 6 * sin(t * 3 + y)), y * D + 1.5, '#c8f4fd69', 1.4);
    }
  }
  c.restore();
  // Tuck the stone footings into the banks. Vary size and facing on
  // opposite shores, with a few short ripples at the waterline.
  for (let y = bridgeY(top) - 1000; y < bottom + 285; y += 1000) {
    for (const span of (y + 1000) % DY === 0 ? [y, y + 273] : [y]) {
      if (span + 265 < top || span - 164 > bottom) continue;
      const railway = span !== y,
        x = river(col, span);
      for (const side of [-1, 1]) {
        for (const delta of railway ? [159] : [-80, 180]) {
          const v = span + delta,
            w = delta > 0 ? 68 : 57;
          const px = edge(side, v) + side * 6,
            py = v * D;
          oval(px, py - 2, w * 0.5, 6, '#0e143697');
          pic(side < 0 ? 's0' : 's1', px, py, w, 0, side > 0);
          for (let k = 0; k < 3; k++) {
            const u = mod(t * 0.74 + k / 3, 1);
            c.beginPath();
            c.ellipse(
              px - side * w * 0.14,
              py,
              w * (0.31 + 0.25 * u),
              3 + 6 * u,
              0,
              side < 0 ? -0.31 : 1.45,
              side < 0 ? 1.46 : 3.44,
            );
            c.strokeStyle = 'rgba(170,230,255,' + (0.75 - 0.75 * u) + ')';
            c.lineWidth = 1.5;
            c.stroke();
          }
        }
      }
    }
  }
  for (let y = bridgeY(top); y < bottom + 210; y += 1000) {
    const x = river(col, y);
    pic('v3', x, y * D + 120, 411, 235);
    // The foreground rail must cover feet on the south edge, never the deck.
    queue.push({
      x,
      y: y + 59,
      render: () => c.drawImage(art.v3, 0, 138, art.v3.width, 132, x - 205.5, y * D + 5.1, 411, 114.9),
    });
    for (let dx of [-106, 0, 106]) reflection(x + dx, y * D + 83, t, 0.56);
  }
  if (col === 0 || col === 1) {
    let y = -3000 + 305 + 110 * sin(t * 0.17);
    if (y > top && y < bottom) pic('v4', river(col, y), y * D + sin(t * 2) * 3, 155);
  }
}
function rail(y, left, right, t, q) {
  let h = y * D;
  for (let i = -1; i <= 1; i++) {
    const bx = river(i, y);
    if (bx < left - 275 || bx > right + 275) continue;
    oval(bx, h + 48, 238, 65, '#1514235c');
    line(bx - 223, h, bx + 223, h, '#49302b', 76);
    line(bx - 222, h - 30, bx + 222, h - 30, '#cd9959', 6);
    pic('viaduct', bx, h + 137, 484, 154);
    for (let dx of [-119, 0, 119]) reflection(bx + dx, h + 61, t, 0.58);
  }
  drawRailBed(y, left, right);
  const x = trainX(round((y + 727) / DY), t);
  if (x > right + 175 || x < left - 555) return;
  q.push({
    x,
    y: y + 22,
    render: () => {
      for (let i = 2; i >= 0; i--) carriage(x + i * 194, h + 16, t, !i);
      glow(x - 71, h - 23, 65, '255,190,48', 0.7);
      for (let i = 0; i < 8; i++) {
        const u = mod(t * 0.85 + i / 8, 1),
          w = 22 + u * 70;
        c.save();
        c.globalAlpha = 0.81 * (1 - u);
        pic('steam', x - 63 + u * 246, h - 78 - u * 93 + sin(i * 5) * 7, w, 0, i % 2);
        c.restore();
      }
    },
  });
}
// Keep cover in the simulation. Fade just the artwork between the camera
// and a scout, a live boss or the lever that brings the shield down.
function fieldSubjects() {
  const actors = squad();
  for (const f of foes)
    if (f.hp && !f.vanish && (f.director || ((f.boss || f.elite) && f.aggro))) actors.push(f);
  if (operation?.relay) actors.push(operation.relay);
  return actors;
}
function scenery(p, t, actors) {
  const { id, x, w } = p,
    y = p.y * D,
    h = ((w * art[id].height) / art[id].width) * (p.low ? 0.79 : 1);
  const tree = /^n[0-3]$/.test(id),
    lamp = id === 'n8',
    chest = id === 'n12',
    open = chest && S.opened.includes(p.code);
  let cover = 0;
  if (
    tree ||
    p.house ||
    p.monument ||
    p.stall ||
    (chamber && (p.r || p.talus)) ||
    id === 'n13' ||
    id === 'n14' ||
    h > 58
  ) {
    for (const a of actors) {
      const back = (p.y - a.y) * D;
      if (back >= h + 20 || a.y > sceneryDepth(p)) continue;
      const reach = a.boss || a.director ? 78 : 26;
      const across = clamp((w * 0.48 + reach - abs(a.x - x)) / (reach + min(44, 0.24 * w)), 0, 1);
      cover = max(cover, across * clamp((h + 20 - back) / 56, 0, 1));
    }
  }
  const behind = cover > 0;
  c.save();
  if (behind) c.globalAlpha = 1 - 0.78 * cover;
  if (tree || /^n[567]$/.test(id) || ['s2', 's10', 's11', 's7'].includes(id)) {
    c.translate(x, y);
    c.transform(1, 0, 0.023 * sin(t * 1.7 + x * 0.006) + 0.014 * sin(t * 3.2 + p.y), 1, 0, 0);
    pic(id, 0, 0, w);
  } else if (p.camp === 4 && id === 'camp1' && built(2)) {
    building(2, x, y, w);
  } else if (p.camp === 4 && id === 'camp2' && built(1)) {
    building(1, x, y, w);
  } else if (chamber && p === chamber.door) {
    openGate(p, t, h);
  } else if (p.livestock) {
    pic(id, x + sin(t * 0.67 + p.x) * 6, y + sin(t * 3.1 + x) * 1.4, w, h, cos(t * 0.67 + p.x) < 0);
  } else if (chest) {
    const active = !open && !operation;
    if (active) glow(x, y - 20, 46, '255,185,31', 0.57 + 0.2 * sin(t * 4));
    if (operation?.boss?.director) c.globalAlpha *= 0.52;
    pic(open ? 'v7' : id, x, y, w, open ? 48 : 0);
    if (active) label('✦', x, y - 52 + sin(t * 3) * 4, '#fff490', 18);
  } else pic(id, x, y, w, h, p.flip);
  if (!chamber && (p.house || id === 'n14')) drawCap(id, x, y, w, h, p.flip, zone(p.x, p.y), t);
  if (id === 'v5' || id === 'farm0') {
    c.translate(x, y - h * 0.76);
    c.rotate(t * 0.56);
    pic('farm1', 0, w * 0.55, w * 1.1, w * 1.1);
  }
  c.restore();
  if (lamp) glow(x, y - h * 0.81, 47, '255,160,29', 0.58 + sin(t * 5 + x) * 0.055);
  if (p.house && !behind) {
    glow(x, y - 33, w * 0.36, '255,153,25', 0.17 + 0.025 * sin(x + t * 2));
    if (id === 'b2') {
      for (let i = 0; i < 7; i++) {
        const u = mod(t * 0.74 + i * 0.143, 1);
        oval(
          x + w * 0.19 + sin(i * 25 + t) * 12,
          y - 42 - u * 70,
          1.2,
          1.6,
          'rgba(255,204,75,' + (1 - u) + ')',
        );
      }
      if (dist(S, p) < 385) label('⚒', x + w * 0.19, y - 84 + sin(t * 3) * 3, '#fff4bc', 24);
    }
  }
  if (p.fire) {
    c.save();
    c.globalAlpha = 0.73;
    drawVfx(29, x, y - 68, 53 + sin(t * 8) * 5);
    c.restore();
  }
  if (id === 'camp6') {
    glow(x, y - 22, 82, '255,112,22', 0.56 + 0.07 * sin(t * 11));
    for (let j = 0; j < 12; j++) {
      let u = mod(j * 0.618 + t * 0.65, 1);
      oval(x + sin(j + t) * 8, y - 12 - 79 * u, 1.3, 2, 'rgba(255,201,36,' + (1 - u) + ')');
    }
  }
  if (id === 'n13') fountain(p, t);
  if (p.monument && !behind) townClockwork(p, t, h);
  if (id === 'l2') {
    glow(x, y - h * 0.82, 65, '255,199,41', 0.54 + 0.26 * sin(2 * t));
    reflection(x, y - 6, t, 0.9);
  }
  if (p.stall && !behind) glow(x - w * 0.29, y - w * 0.46, w * 0.28, '255,189,80', 0.27);
}
function lighting(p, t) {
  let y = p.y * D,
    w = p.w;
  if (p.id === 'n8') reflection(p.x, y, t);
  if (p.house) {
    const r = p.house ? w * 0.46 : 59;
    glow(p.x, y + 22, r * 0.83, '255,145,42', 0.18, 0.48);
    for (let i = 0; i < 59; i++) {
      let u = mod(i * 23 + p.x, 59) / 59,
        sz = (1 - u) * 14 + 4,
        a = (0.73 + 0.21 * sin(i + t * 3)) * (1 - u);
      let x = (p.door?.x ?? p.x) + sin(i * 231 + p.x) * sz + sin(i + t * 3) * 2,
        v = y + 8 + u * 139;
      line(x - 1, v, x + 1 + abs(sin(i)) * sz * 0.43, v, 'rgba(255,198,85,' + a + ')', 1 + abs(cos(i)) * 1.4);
    }
  }
  if (p.monument || p.id === 'n13') glow(p.x, y - 13, 64, '17,8,20', 0.72, 0.34);
  else if (p.r || p.box) glow(p.x, y - 3, w * 0.56, '13,6,22', 0.74, 0.29);
}

// Both grips rotate in weapon space, including when Nyx faces left.
// The sleeve ends under the barrel and the four knuckles sit over it.
function glove(x, y, s, far) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.rotate(far ? -0.48 : 0.13);
  oval(-1, 1, 5.6, 5.5, '#302129', '#180e1c', 1.2);
  oval(-2.1, 2.5, 4.9, 2.9, '#563935');
  for (let k = 0; k < 3; k++) {
    const y = -1.5 + abs(k - 1) * 1.1,
      x = (k - 1) * 3.31;
    oval(x, y, 2.34, 3.4, '#382832', '#1c1123', 0.74);
    oval(x - 0.42, y - 1.75, 1.45, 0.66, '#936153');
  }
  oval(4, 1.9, 2.4, 3.1, '#573639', '#190f1e', 0.84);
  c.restore();
}
function hand(i, aim, scale = 1, stowed = false) {
  const gun = i.gun,
    two = gun && i.kind !== 'pistol',
    w =
      scale *
      (gun ? gunWidth(i) : i.kind === 'Knife' ? 31 : i.kind === 'Lance' ? 76 : i.kind === 'Hammer' ? 53 : 48);
  const a = art[i.icon],
    h = (w * a.height) / a.width;
  c.save();
  c.rotate(aim);
  if (!gun) c.rotate(0.75 + (i.id === 'talon' ? PI : 0));
  const grip = gun ? gunGrip(i) : 0.18;
  const x = w * 0.193,
    y = -h * 0.083;
  if (!stowed && two) {
    c.save();
    c.lineCap = 'round';
    line(-1, 4, x, y, '#170f1c', 11);
    line(-1, 3, x, y, '#603729', 8);
    line(0, 2, x - 2, y - 1, '#ab6236', 3);
    oval(x - 2, y + 1, 5.3, 6.1, '#a35229', '#1d1120', 1);
    oval(x - 2, y + 1, 4.5, 5.5, '#442430', '#e9a844', 1);
    c.restore();
  }
  if (i.id === 'talon') c.drawImage(a, -w * 0.78, -h * 0.21, w, h);
  else c.drawImage(a, -w * grip, gun ? -h * 0.62 : -h * 0.78, w, h);
  if (!stowed) {
    if (two) glove(x, y, 0.86 * scale, true);
    glove(0, 1.75, scale, false);
  }
  const stage = weaponStage(i);
  if (stage >= 1) {
    const finish = ['#c8dbe4', '#e0a157', '#ffcc74', '#84e9f1', '#ffe08b'][stage - 1];
    const tip = w * (gun ? 1 - grip : 0.69);
    if (stage >= 3) line(2, -2, tip * 0.73, gun ? -2 : -h * 0.37, finish, 2);
    if (stage === 5) glow(tip * 0.7, gun ? -2 : -h * 0.37, 13, '255,193,52', 0.6);
    for (let n = 1; n <= stage; n++)
      oval(
        (n * 3 + 4) * scale,
        gun ? -4 : -n * 2 * scale,
        1.45 * scale,
        1.45 * scale,
        finish,
        '#301413',
        0.7,
      );
  }
  c.restore();
}
function matchedKit(player) {
  return !!player.kit.helmet && matchingHelm(player.kit.armor) === player.kit.helmet;
}
function scoutSheet(player) {
  const id = (player === S ? 'nyx-' : 'pearl-') + outfit(player) + (matchedKit(player) ? '-worn' : '');
  return art[id];
}
// The brim tracks the forehead in each pose, including dives and falls.
// Use the same 200px coordinate space in the field, the kit panel and HUD.
const crownPositions = [
  [111, 9, 0.055],
  [129, 19, 0.095],
  [128, 9, 0.075],
  [133, 63, 0.12],
];
// The bulkier shoulder pieces move the head a few pixels forward.
// Correct each stance separately so a mixed helmet still follows the brow.
const crownOffsets = {
  armor_rimeheart: [0, 2, 0, -4],
  armor_phaseweave: [8, 5, 3, 5],
  armor_recon_breakwater: [9, 7, 6, 8],
  armor_seabeast: [9, 7, 6, 8],
  vest_6: [5, 4, 4, 3],
  vest_7: [4, 4, 3, 3],
  coat_6: [11, 10, 9, 9],
  coat_7: [7, 6, 6, 6],
  armor_emberbastion: [4, 1, 1, 0],
};
// Inventory art includes the rear rim and loose strap. Cut on the
// lower lip of the *front* brim so the head fills the opening. Paths
// follow the original 208px icons, including the fur and two ribbons.
const visors = [
  'M2 135 Q10 115 74 108 C119 100 191 98 205 117',
  'M2 145 C9 123 149 91 205 122',
  'M1 146 C15 124 153 109 206 127',
  'M3 152 L21 152 L25 148 L32 149 Q76 131 112 129 Q171 122 192 134 L204 141',
  'M1 139 Q11 128 40 127 L39 145 L55 146 L53 178 L75 178 L77 152 L84 151 L80 128 Q155 102 205 118',
  'M1 139 Q10 130 41 129 L37 151 L53 153 L53 179 L75 179 L75 156 L80 156 L78 132 Q150 103 205 119',
  'M1 147 Q14 132 62 132 C109 127 147 114 205 125',
  'M1 146 Q12 137 42 139 L40 143 Q59 144 83 136 Q154 111 206 126',
].map((d) => ({ lip: new Path2D(d), mask: new Path2D(d + ' L208 0 L0 0 Z') }));
function wearHeadgear(g, id, effect) {
  const image = colored(art[items[id].icon], effect);
  if (id.startsWith('cap_')) {
    g.drawImage(image, -58, 1, 116, 65);
    return;
  }
  const n = Number(id.at(-1));
  g.translate(-57, 1);
  g.scale(113 / 208, [95, 91, 88, 85, 90, 90, 80, 80][n] / image.height);
  g.clip(visors[n].mask);
  g.drawImage(image, 0, 0);
  g.lineJoin = 'round';
  g.lineWidth = 4;
  g.strokeStyle = '#2c181bd1';
  g.stroke(visors[n].lip);
}
function drawScoutFrame(g, player, phase, x, y, size, effect) {
  const sheet = colored(scoutSheet(player), effect),
    head = player.kit.helmet;
  g.save();
  g.translate(x, y);
  g.scale(size / 200, size / 200);
  g.drawImage(sheet, phase * 200, 0, 200, 200, 0, 0, 200, 200);
  if (head && !matchedKit(player)) {
    const [left, top, tilt] = crownPositions[phase];
    const extra = crownOffsets[player.kit.armor]?.[phase] || 0;
    g.translate(left + extra, top + (extra > 4 ? 2 : 0));
    g.rotate(tilt);
    wearHeadgear(g, head, effect);
  }
  g.restore();
}
function cat(x, y, t, m = P, preview = false, player = S, previewArm = null) {
  const aim = preview ? -0.19 : m.aim,
    f = cos(aim) < 0 ? -1 : 1;
  const walk = !preview && m.walk,
    dash = !preview && m.dash > 0,
    down = !preview && player.hp <= 0;
  const phase = dash || down ? 3 : walk ? [1, 2, 1, 0][floor(m.step * 10) % 4] : 0;
  const h = 69,
    size = 78,
    kit = player.kit;
  c.save();
  c.translate(x, y);
  c.scale(f, 1);
  if (!preview && m.inv > 0) c.globalAlpha *= m.hide > 0 ? 0.43 : 0.68 + 0.24 * sin(t * 38);
  const effect = down
    ? 'grayscale(.53) brightness(.76)'
    : m.hit > 0
      ? 'brightness(2.3)'
      : m.echo
        ? 'brightness(2)'
        : '';
  if (!walk && !dash && !down) c.translate(0, -sin(3 * t + (player === S ? 0 : 2)) * 0.78);
  if (!down && !previewArm) {
    c.save();
    c.translate(-11, -h * 0.34);
    hand(items[player.load[1 - player.active]], -2.45, 0.73, true);
    c.restore();
  }
  // Each torso has its own idle, stride, passing frame and diving frame.
  // Hats, charms, boots and tools remain interchangeable with that outfit.
  drawScoutFrame(c, player, phase, -size / 2 - (phase ? 8 : 3), -size, size, effect);
  if (!dash && !down) {
    if (kit.boots && !walk) pic(items[kit.boots].icon, 2, 1, 28, 14);
    if (kit.accessory) pic(items[kit.accessory].icon, 4, -h * 0.31, 9);
    if (kit.gadget !== 'smoke') pic(items[kit.gadget].icon, -15, -h * 0.16, 14 + level(kit.gadget));
  }
  if (down) {
    c.restore();
    return;
  }
  let a = f < 0 ? turn(PI, aim) * -1 : turn(0, aim),
    i = previewArm || weapon(player);
  if (!preview) {
    if (m.swing > 0 && i.kind !== 'Lance') a += f * m.swingDir * (1 - (m.swing / m.duration) * 2) * i.arc;
    if (m.reload > 0) a += 0.92 * sin((PI * m.reload) / i.reload);
    if (m.charge > 0 && i.blade) a -= min(1, m.charge) * 1.1;
    if (m.recoil > 0) a -= m.recoil * 1.5;
  }
  const thrust = i.kind === 'Lance' && m.swing > 0 ? 29 * sin((PI * m.swing) / m.duration) : 0;
  c.translate((i.gun && i.kind !== 'pistol' ? 4 : 13) + thrust - (m.recoil || 0) * 29, -h * 0.31);
  hand(i, a);
  if (i.gun && m.recoil > 0.026) muzzle(i, a, m.recoil);
  if (m.charge > 0) {
    const q = min(1, m.charge / (i.chargeTime || 0.42));
    c.rotate(a);
    c.globalAlpha *= q;
    glow(i.blade ? 32 : barrelEnd(i), -4, 21 + q * 24, i.blade ? '255,159,35' : '65,232,255', 0.74);
    if (q >= 0.87) drawVfx(i.blade ? 19 : 17, i.blade ? 32 : barrelEnd(i), -3, 24 + 6 * sin(t * 26), t * 3.2);
  }
  c.restore();
}
function weather() {
  return chamber ? 'Clear' : climate(region(), S.seconds).wx;
}
function render(t) {
  sky = t;
  const z = cam.z,
    l = cam.x - (W * 0.5) / z - 2,
    r = cam.x + (W * 0.5) / z + 2,
    top = cam.y - (H * 0.5) / z / D - 2,
    bot = cam.y + (H * 0.5) / z / D + 2;
  c = ctx;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.save();
  c.translate(W / 2 + P.shake * sin(t * 172), H / 2 + P.shake * cos(t * 147));
  c.scale(z, z);
  c.translate(-cam.x, -cam.y * D);
  const q = [];
  const actors = fieldSubjects();
  if (chamber) vaultGround();
  else {
    for (let y = floor((top * D) / 512); y <= floor((bot * D) / 512); y++)
      for (let x = floor(l / 512); x <= floor(r / 512); x++)
        c.drawImage(tile(x, y), x * 512 - 1, y * 512 - 1);
    warmTerrain(l, r, top * D, bot * D);
    let a = floor((top - 192) / 24) * 24,
      b = Math.ceil((bot + 280) / 24) * 24;
    for (let col = -1; col <= 1; col++) if (col * DX + 150 < r && col * DX + 1040 > l) water(col, a, b, t, q);
    for (let row = -1; row <= 1; row++)
      if (row * DY - 727 > top - 70 && row * DY - 727 < bot + 210) rail(row * DY - 727, l, r, S.seconds, q);
    if (operation?.boss?.director) {
      c.fillStyle = '#0f0f2842';
      c.fillRect(l, top * D, r - l, (bot - top) * D);
    }
    if (activeSlot >= 0) paintPaws(t);
    paintRows(q, t, actors);
    if (activeSlot >= 0) paintContacts(q, t);
  }
  const visible = nearby(cam.x, cam.y + 145, (W * 0.5) / z + 200, (H * 0.5) / z / D + 320).filter(
    (o) => !o.broken,
  );
  for (const p of visible) {
    lighting(p, t);
    if (chamber && (p === chamber.door || p.action === 'surface'))
      q.push({ x: p.x, y: chamber.y - chamber.h - 1, render: () => scenery(p, t, actors) });
    else q.push(p);
  }
  paintLesson(q, t);
  if (!chamber && !lesson() && !operation?.boss?.director) paintDistrict(q, t);
  drawAlly(q, t);
  if (!chamber && !operation?.boss?.director)
    for (const o of civilians)
      if (
        (o.crew == null || (o.crew !== S.ally && !crewAtMarker(o))) &&
        (!o.lib || S.dead.includes(o.r)) &&
        dist(o, S) < 1600
      )
        q.push({
          ...o,
          render: () => {
            oval(o.x, o.y * D, 23, 7, '#100c1f66');
            pic(o.id, o.x, o.y * D, 42, 52 + 1.4 * sin(t * 3 + o.phase), o.left);
          },
        });
  paintSpecials(q, t, false);
  drawCombat(q, t, false);
  if (activeSlot >= 0)
    for (const p of squad()) {
      const m = motionOf(p);
      q.push({
        x: p.x,
        y: p.y,
        render: () => {
          oval(p.x, p.y * D, 28, 8, '#130e22ad', mate() ? (p === S ? '#51e0ce9c' : '#fff1cfbf') : null, 1.6);
          cat(
            p.x,
            p.y * D - (m.roof || 0) - climbingHeight(p) - sin(((m.leap || 0) / 0.44) * PI) * 66,
            t,
            m,
            false,
            p,
          );
        },
      });
    }
  q.sort((a, b) => sceneryDepth(a) - sceneryDepth(b));
  for (let p of q)
    if (p.render) p.render();
    else scenery(p, t, actors);
  if (chamber) vaultLight(t);
  paintSpecials(q, t, true);
  drawCombat(q, t, true);
  c.restore();
  if (chamber) {
    const shade = c.createRadialGradient(W / 2, H / 2, H * 0.24, W / 2, H / 2, hypot(W, H) * 0.52);
    shade.addColorStop(0, '#07061600');
    shade.addColorStop(1, '#05031cba');
    c.fillStyle = shade;
    c.fillRect(0, 0, W, H);
    return;
  }
  const night = (1 - cos((S.seconds * TAU) / 360)) * 0.5;
  c.fillStyle = 'rgba(17,23,61,' + night * 0.28 + ')';
  c.fillRect(0, 0, W, H);
  const wx = weather(),
    air = climate(region(), S.seconds);
  if (wx === 'Mist') {
    c.fillStyle = '#bcc8e944';
    c.fillRect(0, 0, W, H);
  }
  for (let i = 1; i <= round((W * H) / 4400); i++) {
    const leaf = i % 8 === 0 && wx !== 'Snow',
      rain = wx === 'Rain',
      snow = wx === 'Snow';
    if (!leaf && !rain && !snow) continue;
    if (snow && mod(i * 0.618, 1) > clamp(air.remaining / air.fade, 0.06, 1)) continue;
    let x =
      mod(i * 793.21 + (leaf ? 72 : rain ? -110 : 27) * t + sin(i + t * 1.5) * 18 - cam.x * z, W + 40) - 20;
    let y = mod(i * 317.77 + (leaf ? 51 : rain ? 635 : 76) * t - cam.y * z * D, H + 40) - 20;
    if (leaf) {
      c.save();
      c.translate(x, y);
      c.rotate(i + t * 2);
      oval(0, 0, 4.7, 1.8 + sin(i + t), i % 3 ? '#f39c2bc9' : '#e24d1abd');
      c.restore();
    } else if (rain) line(x, y, x - 2, y + 11 + (i % 11), '#c9e2fc50', 1);
    else oval(x, y, 1.9, 1.9, '#fffefaaf');
  }
  const shade = c.createRadialGradient(W / 2, H / 2, H * 0.24, W / 2, H * 0.5, hypot(W, H) * 0.52);
  shade.addColorStop(0, '#0e112000');
  shade.addColorStop(1, '#0e11206e');
  c.fillStyle = shade;
  c.fillRect(0, 0, W, H);
}

function drawCombat(q, t, front) {
  if (!front) {
    for (const d of fallen) q.push({ x: d.x, y: d.y - 1, render: () => drawFall(d) });
    for (let h of hazards) paintHazard(h);
    for (const hit of impacts) if (styleFor[hit.kind][1] === 0) aftermath(hit);
    for (let f of foes) {
      if (
        f.hp <= 0 ||
        f.vanish ||
        abs(f.x - cam.x) > W / 2 / cam.z + 290 ||
        abs(f.y - cam.y) > H / 2 / D / cam.z + 360
      )
        continue;
      if (f.practice || f.director) continue;
      if (f.cast) tell(f);
      q.push({ ...f, render: () => enemyPaint(f, t) });
    }
    for (const p of squad()) paintDash(p);
    for (const e of echoes) {
      c.save();
      c.globalAlpha = e.t * 0.98;
      cat(e.x, e.y * D, t, { ...motionOf(e.player), aim: e.aim, echo: true }, false, e.player);
      c.restore();
    }
    return;
  }
  for (const hit of impacts) if (styleFor[hit.kind][1] !== 0) aftermath(hit);
  for (const p of trails) {
    const u = 1 - p.t / p.duration;
    c.save();
    c.globalAlpha = min(1, (1 - u) * 2);
    if (p.target) tether(p, u);
    else if (p.arc) sweepPaint(p, u);
    else {
      c.translate(p.x, p.y * D);
      c.scale(1, D);
      if (p.r > 130 && p.hue !== '#ffbb47') pic('tell1', 0, p.r * u, p.r * u * 2, p.r * u * 2);
      else oval(0, 0, p.r * u, p.r * u, null, p.hue, 1 + (1 - u) * 6);
    }
    c.restore();
  }
  burstPaint();
  for (const b of bullets) projectileArt(b);
  for (let p of dust) {
    c.globalAlpha = min(1, p.t * 3);
    let y = p.y * D - max(0, p.z);
    if (p.print) oval(p.x, y, 4, 2, p.hue);
    else line(p.x, y, p.x - p.vx * 0.048, y + p.vz * 0.05, p.hue, p.case ? 3 : 1.9);
  }
  c.globalAlpha = 1;
  for (const p of calls) label(p.str, p.x, p.y * D - 68 - (0.85 - p.t) * 62, p.color, 16);
  for (const p of squad()) {
    paintLock(p);
    const m = motionOf(p);
    if (!p.hp) {
      label('✚  ' + scoutNames[Number(p !== S)], p.x, p.y * D - 55, '#ffb698', 17);
      continue;
    }
    if (m.charge || m.reload || m.heat > 0.09 || m.counter) {
      let i = weapon(p),
        pct = m.reload
          ? 1 - m.reload / i.reload
          : m.counter
            ? m.counter / 1.35
            : m.heat || m.charge / (i.chargeTime || 0.42);
      let x = p.x,
        y = p.y * D + 13;
      line(x - 23, y, x + 23, y, '#0c1225', 7);
      line(x - 22, y, x - 22 + 44 * min(1, pct), y, m.heat ? '#ff8153' : m.reload ? '#ffce72' : '#74f9f5', 4);
    }
    if (m.guard || m.counter) oval(p.x, p.y * D, 38, 16, null, '#72fff9', 2);
    const ty = track(p.y),
      tx = trainX(round((ty + 727) / DY), S.seconds);
    if (!chamber && abs(p.y - ty) < 170 && tx > p.x && tx - p.x < 667)
      label('⚠   Train approaching', p.x, ty * D - 38, '#ffc85b', 18);
  }
}
