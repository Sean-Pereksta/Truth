'use strict';
// All coordinates are in the same continuous plane. Each solid has a foot
// polygon or a radius independent of the height of its illustration.
const DX = 3600,
  DY = 3000,
  WX = DX * 1.5,
  WY = DY * 1.5;
const zones = regionNames.map((name, r) => ({
  r,
  name,
  x: ((r % 3) - 1) * DX,
  y: (floor(r / 3) - 1) * DY,
  level: [3, 2, 4, 2, 1, 6, 3, 4, 5][r],
}));
const zone = (x, y) => clamp(round(y / DY), -1, 1) * 3 + clamp(round(x / DX), -1, 1) + 4;
const region = () => zone(S.x, S.y);
// Straighten each short reach under the arches, then blend the bends
// back in. Traversal, land clearances, terrain and the atlas all use it.
function crossingOffset(y) {
  const street = y - round(y / 1000) * 1000,
    rail = y - (round((y + 727) / DY) * DY - 727);
  return abs(street - 36) < abs(rail - 36) ? street : rail;
}
function bankSpan(y) {
  const u = clamp((abs(crossingOffset(y) - 36) - 82) / 106, 0, 1);
  return 161 - 30 * u * u * (3 - 2 * u);
}
function river(col, y) {
  const d = crossingOffset(y),
    z = clamp((abs(d - 36) - 62) / 145, 0, 1);
  // A railway bridge follows the north road bridge just 273 units later.
  // Use a single smooth curve between the two closely spaced spans.
  const street = round((y + 1000) / DY) * DY - 1000;
  if (y >= street + 98 && y <= street + 247) {
    const u = (y - street - 98) / 149;
    y = street + 273 * u * u * (3 - 2 * u);
  } else y -= d * (1 - z * z * (3 - 2 * z));
  let v = col * DX + [635, 475, 744][col + 1] + sin(y * 0.003) * 63 + sin(y * 0.007) * 27;
  if (!col && abs(y) < 1000) {
    let bank = 535 + 77 * sin(-y * 0.004) + 25 * sin(y * 0.009);
    v += clamp((1000 - abs(y)) / 350, 0, 1) * (bank - v);
  }
  return v;
}
const bridgeY = (y) => round(y / 1000) * 1000;
const track = (y) => round((y + 727) / DY) * DY - 727;
const stream = (x, y) => x - river(clamp(round(x / DX), -1, 1), y);
const trainX = (row, t) => WX + 380 - mod(t * 209 + row * 2940 + WX + 220, WX * 2 + 1320);
const grid = new Map(),
  props = [],
  sites = [],
  roads = [],
  towns = [],
  foes = [],
  civilians = [],
  caches = [],
  bosses = [],
  jobs = [];
const cell = (x, y) => floor(x / 320) + floor(y / 320) * 100;
function nearby(x, y, rx, ry = rx) {
  if (chamber) return chamber.props.filter((p) => abs(p.x - x) < rx && abs(p.y - y) < ry);
  const result = [];
  for (let j = floor((y - ry) / 320); j <= floor((y + ry) / 320); j++)
    for (let i = floor((x - rx) / 320); i <= floor((x + rx) / 320); i++) {
      const row = grid.get(i + j * 100);
      if (row) for (const p of row) if (abs(x - p.x) < rx && abs(y - p.y) < ry) result.push(p);
    }
  return result;
}
function prop(id, x, y, w, r = 0, extra = {}) {
  // Keep the whole root flare and the paving underneath it on land.
  const rooted = /^n[0-3]$/.test(id) || ['s11', 's7'].includes(id);
  if (!extra.marine && !['s0', 's1', 's2', 's3'].includes(id)) {
    const side = Math.sign(stream(x, y)) || 1;
    for (let dy = -w * 0.25; dy <= w * 0.13; dy += 5) {
      const clearance = side * stream(x, y + dy);
      x += side * max(0, bankSpan(y + dy) + 15 + w * 0.5 - clearance);
    }
  }
  if (rooted && roadDistance(x, y) < w * 0.4 + 12) return;
  const treeBed = rooted && plazaDistance(x, y) < w * 0.4;
  const o = { id, x, y, w, r, treeBed, ...extra },
    k = cell(x, y);
  if (o.hp) o.startHP = o.hp;
  if (!grid.has(k)) grid.set(k, []);
  grid.get(k).push(o);
  props.push(o);
  if (o.action) sites.push(o);
  return o;
}
function house(id, x, y, w, action, title, flip = false) {
  if (id === 'b2') {
    action = 'forge';
    title = 'Blacksmith';
  }
  const p = prop(id, x, y, w, 0, { action, title, flip, house: true });
  p.door = { x: p.x + (flip ? -1 : 1) * w * threshold(id)[0], y: y + 21 };
  return p;
}
// The front corners of freestanding houses recede from the central step.
const sceneryDepth = (p) => (p.house && p.id[0] === 'b' ? p.y - 0.12 * p.w : p.y);
function contains(p, x, y, r = 0) {
  if (p.broken) return false;
  const dx = x - p.x,
    dy = y - p.y;
  if (p.house) {
    const w = p.w,
      a = dx * (p.flip ? -1 : 1);
    if (abs(a) > 0.425 * w + r) return false;
    if (p.id[0] === 'b')
      return dy < r - 0.19 * abs(a + 0.09 * w) && dy > -0.39 * w - r + 0.24 * abs(a - 0.09 * w);
    return dy < r && dy > -0.3 * w - r;
  }
  if (p.box) return abs(dx) < p.box[0] + r && abs(dy + p.box[1]) < p.box[1] + r;
  return p.r > 0 && dx * dx + dy * dy < (r + p.r) ** 2;
}
function obstacle(x, y, r = 0, shot = false, plotting = false, surfaceOnly = false) {
  if (chamber && !surfaceOnly) return belowWall(x, y, r);
  if (abs(x) > WX - r || abs(y) > WY - r) return true;
  const surveyed = surveyCollision(x, y, r, shot);
  if (surveyed) return true;
  if (
    !shot &&
    abs(stream(x, y)) < bankSpan(y) - 7 + r &&
    abs(y - bridgeY(y)) > 56 - r &&
    abs(y - track(y)) > 41 - r
  )
    return true;
  const ty = track(y),
    tx = trainX(round((ty + 727) / DY), S.seconds);
  if (!plotting && abs(y - ty) < 29 + r && x > tx - 97 - r && x < tx + 485 + r) return true;
  for (let j = floor((y - 180) / 320); j <= floor((y + 180) / 320); j++)
    for (let i = floor((x - 180) / 320); i <= floor((x + 180) / 320); i++) {
      const row = grid.get(i + j * 100);
      if (row) for (const p of row) if (contains(p, x, y, r)) return p;
    }
  return false;
}
function clearLine(a, b, r = 1, shot = true, spacing = shot ? 10 : 16) {
  const n = Math.ceil(dist(a, b) / spacing);
  for (let i = 1; i <= n; i++)
    if (obstacle(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n, r, shot)) return false;
  return true;
}
function slide(o, x, y, r = 13) {
  const n = Math.ceil(max(abs(x), abs(y)) / 7);
  for (let i = 0; i < n; i++) {
    if (!obstacle(o.x + x / n, o.y, r)) o.x += x / n;
    if (!obstacle(o.x, o.y + y / n, r)) o.y += y / n;
  }
}
function safeAt(x, y, r = 15, survey = false) {
  if (!obstacle(x, y, r, false, survey, survey)) return { x, y };
  for (let d = 12; d <= 400; d += 12)
    for (let a = 0; a < TAU; a += 0.39) {
      const u = x + cos(a) * d,
        v = y + sin(a) * d;
      if (!obstacle(u, v, r, false, survey, survey)) return { x: u, y: v };
    }
  return { x: 0, y: 0 };
}
const townNames = [
  ['Essen', 'Kessel', 'Duisburg', 'Bochum'],
  ['Hafenstadt', 'Altona', 'Finkenwerder', 'Bergedorf'],
  ['Lübeck', 'Kiel', 'Travemünde', 'Wismar'],
  ['Koblenz', 'Bingen', 'Bacharach', 'Loreley'],
  ['Whisker Crossing', 'Spandau', 'Köpenick', 'Potsdam'],
  ['Oder Gate', 'Birch Post', 'Eastwatch', 'Hollow Ridge'],
  ['Freiburg', 'Triberg', 'Wolfach', 'Calw'],
  ['Garmisch', 'Alpenhof', 'Füssen', 'Mittenwald'],
  ['Dresden', 'Meissen', 'Pirna', 'Königstein'],
];
const contracts = [
  'Find the western outpost',
  'Open two supply caches',
  'Disrupt four patrol guards',
  'Find the southern village',
  'Unlock the hillside safe',
  'Defeat a field captain',
  'Free the district',
];
const landmarks = [
  'Steelworks',
  'Old Docks',
  'Signal Pier',
  'Vineyard',
  'Rail Yard',
  'East Barricade',
  'Hunting Lodge',
  'Frozen Pass',
  'Radio Tower',
];
const species = [
  'Sapper',
  'Marine',
  'Smuggler',
  'Shade',
  'Guard',
  'Grenadier',
  'Ranger',
  'Skater',
  'Signaller',
];
const routes = [
  [-1270, -1000],
  [1235, 1000],
  [-1190, 1000],
];
function makeWorld() {
  const rng = seed(15798),
    choose = (arr) => arr[floor(rng() * arr.length)];
  for (const z of zones) {
    const { x: X, y: Y, r } = z;
    const addP = (id, x, y, w, rad, more) => prop(id, X + x, Y + y, w, rad, more);
    const home = (id, x, y, w, a, t, flip) => house(id, X + x, Y + y, w, a, t, flip);
    const plant = (x, y, w = 60) => addP(choose(['n5', 'n6', 'n7']), x, y, w);
    const lamp = (x, y) => addP('n8', x, y, 46, 11);
    const box = (x, y, id = 'n10') =>
      addP(id, x, y, id === 'v8' ? 105 : 47, 0, { box: id === 'v8' ? [49, 15] : [20, 13], hp: 42 });
    const civilian = (x, y, art, lib = false) =>
      civilians.push({ x: X + x, y: Y + y, hx: X + x, hy: Y + y, id: 'a' + art, lib, r, phase: rng() * 6 });
    const cache = (x, y, type = 'Cache') => {
      const code = caches.length;
      caches.push(addP('n12', x, y, 53, 15, { code, action: 'chest', title: type, rgn: r }));
    };
    const path = (x, y, u, v, w = 105) => roads.push({ x: X + x, y: Y + y, u: X + u, v: Y + v, w, r });
    path(-1800, 0, 1800, 0, 151);
    path(0, -1500, 0, 1500, 143);
    for (let yy of [-1000, 1000]) path(-1800, yy, 1800, yy);
    path(-1190, -1000, -1190, 1000, 85);
    path(1235, -1000, 1235, 1000, 84);
    for (const [i, [x, y]] of [[0, 0], ...routes].entries()) {
      const town = { x: X + x, y: Y + y, r, i, name: townNames[r][i], code: towns.length };
      towns.push(town);
      if (!i) continue;
      const locals = [
        ['t7', 'b8', 'b3'],
        ['b1', 't3', 'b0'],
        ['b4', 't0', 'b6'],
        ['b7', 'b5', 't3'],
        ['t0', 'b7', 't8'],
        ['t6', 'b2', 't7'],
        ['l6', 't8', 'b6'],
        ['b6', 't8', 't0'],
        ['b5', 't4', 'b4'],
      ][r];
      // Set both shopfronts back from the crossing, facing a shared lane.
      const config = (r + i) % 3;
      const lx = x - 167 - (r % 2) * 17,
        rx = x + 167 + config * 18;
      const ly = y - [105, 132, 89][config],
        ry = y - [141, 101, 122][config];
      const left = home(locals[i - 1], lx, ly, 218, 'inn', town.name + ' • Rest');
      const eastShop = ['b8', 'b6', 't3', 't8', 'b2', 'b0', 'b5', 'b1', 'b4'][r];
      const right = home(
        ['', eastShop, r % 2 ? 'b4' : 't2', 'v5'][i],
        rx,
        ry,
        i === 3 ? 165 : 197,
        i === 3 ? 'mill' : 'shop',
        i === 3 ? 'Mill loft' : 'Quartermaster',
        true,
      );
      for (const [p, edge] of [
        [left, -1],
        [right, 1],
      ]) {
        const mx = p.x - X,
          my = p.y - Y;
        lamp(mx + edge * p.w * 0.46, my + 33);
        addP('portico' + (p === left ? 7 : 6), mx + edge * p.w * 0.33, my + 22, p === left ? 44 : 63);
        if (p === left && ['t0', 'b0'].includes(p.id)) addP('portico5', mx + p.w * 0.31, my + 25, 46);
        else if (p.id === 'b2') addP('portico8', mx - 47, my + 23, 52);
        else addP('portico4', mx - edge * p.w * 0.21, my + 31, 24);
      }
      lamp(x + 237, y + 89);
      lamp(x - 256, y + 61);
      plant(x + 205, y + 85);
      plant(x - 272, y - 42);
      civilian(x + 71, y + 28, 9 + (i % 2));
      civilian(lx + 49, ly + 77, 8 + (r % 3), true);
      cache(x - 197, y + 90);
      if (i === 2) box(x - 151, y + 100);
      const stallX = x + (i === 2 ? 138 : -110) - config * 9,
        stallY = y + 162 + (r % 3) * 9;
      addP('vendor' + r, stallX, stallY, 119, 0, {
        box: [46, 14],
        stall: true,
        action: 'shop',
        title: shopTitles[r],
      });
      plant(stallX + (i === 2 ? 62 : -62), stallY - 6, 42);
      if (i === 1) {
        addP('t5', x + 139, y + 160, 109, 0, { box: [41, 20], action: 'board', title: 'Courier office' });
        lamp(x + 83, y + 171);
      } else if (i === 2) addP('n9', x - 242, y + 188, 88, 0, { box: [35, 9] });
      else {
        addP('farm8', x + 151, y + 174, 96, 0, { box: [41, 16] });
        addP('n11', x + 211, y + 165, 48, 15, { hp: 31 });
      }
      if (i !== 1) addP(r === 3 ? 's9' : r === 7 ? 's5' : 's15', x + 259, y + 208, 93, 0, { box: [39, 9] });
      if (i === 3) addP('s8', x + 270, ry - 11, 69, 14);
    }
    if (r === 4) {
      marketLife();
      boathouse();
    } else {
      cityMarket(z);
      cache(178, 154);
    }
    buildCamp(r);
    // Regional scenery and a guarded east bank.
    if (r !== 4)
      home(
        r === 7 ? 'b7' : r === 2 ? 't6' : r === 1 ? 'b8' : 'l' + r,
        1187,
        -236,
        345,
        'vault',
        landmarks[r] + ' • Bunker',
      );
    home(r === 0 ? 't7' : 't6', 1475, -455, 181, 'roof', 'Rooftop cache');
    home('l5', -874, 718, 205, 'vault', 'Hillside bunker');
    for (let [dx, dy, sz] of [
      [-125, -14, 93],
      [121, -6, 88],
      [-84, -80, 86],
      [97, -91, 110],
    ])
      addP(r === 7 ? 's5' : 's0', -874 + dx, 718 + dy, sz, 16);
    plant(-973, 736);
    plant(-766, 727);
    addP('v2', 1583, -121, 145, 0, { box: [62, 24] });
    for (let x of [888, 1460])
      for (let y of [-220, 210]) {
        lamp(x, y);
        plant(x + 35, y);
      }
    for (let k = 0; k < 6; k++) box(k < 3 ? 903 : 1490, [-153, 165, 275][k % 3], k % 2 ? 'v8' : 'n10');
    for (let x of r === 4 ? [-882, -815, -733] : [-860, -695, -535]) {
      box(x, -348);
      plant(x - 38, -367);
    }
    cache(1385, 346, 'Locked safe');
    cache(-788, -844);
    cache(829, -1116);
    cache(-405, 1195, 'Sealed strongbox');
    for (let k = 0; k < 7; k++) jobs.push({ r, k, id: r * 7 + k, name: contracts[k] });
    const spots = [
      [1255, 0],
      [-746, 290],
      [1220, -1010],
      [-804, -1318],
      [729, 1183],
    ];
    // Place the last encounter clear of this region's river.
    spots[4][0] = r % 3 === 2 ? 994 : 889;
    for (let [j, [x, y]] of spots.entries()) {
      let id = j === 0 ? r : j === 1 && r < 6 ? 9 + r : 15 + bosses.filter((b) => b.id >= 15).length;
      let name =
        bossNames[id] ||
        ['Captain', 'Warden', 'Lieutenant', 'Major'][j - 1] +
          ' ' +
          ['Briar', 'Russet', 'Copper', 'Flint', 'Ember', 'Ash', 'Sable', 'Beryl', 'Slate'][r];
      bosses.push({
        id,
        x: X + x,
        y: Y + y,
        r,
        name,
        site: j === 0 ? landmarks[r] : name,
        mode: id < 15 ? id : (r + j) % 9,
        major: id < 15,
      });
    }
    for (let k = 0; k < 340; k++) {
      let x = rng() * 3520 - 1760,
        y = rng() * 2910 - 1455,
        wx = X + x,
        wy = Y + y;
      if (
        dist(camps[r], { x: wx, y: wy }) < 350 ||
        (r === 4 &&
          ((x > -752 && x < 1700 && y > -651 && y < 614) || (y < -520 && abs(x - northLane(y)) < 135))) ||
        abs(y) < 105 ||
        abs(x) < 102 ||
        abs(y + 727) < 92 ||
        abs(abs(y) - 1000) < 78 ||
        abs(abs(x) - 1210) < 67 ||
        abs(stream(wx, wy)) < 143 ||
        (x > -655 && x < 368 && abs(y) < 540) ||
        towns.some((t) => dist(t, { x: wx, y: wy }) < 247) ||
        bosses.some((b) => dist(b, { x: wx, y: wy }) < 222)
      )
        continue;
      let t = rng(),
        art =
          t < 0.22 + (r === 6 ? 0.22 : 0)
            ? r === 7
              ? 3
              : r === 6
                ? 2
                : choose([0, 1, 2])
            : t < 0.37
              ? 4
              : choose([5, 6, 7, 7]);
      const width = art < 4 ? 122 + rng() * 95 : 33 + rng() * 66;
      if (
        plazaDistance(wx, wy) < width * 0.45 + 28 ||
        roadDistance(wx, wy) < width * 0.38 + 9 ||
        (r === 4 && x > -562 && x < 508 && y < -731)
      )
        continue;
      if (!nearby(wx, wy, width * 0.48).some((p) => p.r || p.house || p.box)) {
        if (r === 7 && art >= 4) addP('s' + choose([4, 5, 6, 7]), x, y, width * 1.26, width * 0.23);
        else if (art >= 4 && t > 0.63) {
          let s = choose(
            [
              [13, 14, 15],
              [2, 13, 14],
              [0, 13, 15],
              [9, 9, 11],
              [8, 10, 11],
              [14, 15, 13],
              [11, 1, 2],
              [4, 7, 6],
              [8, 10, 9],
            ][r],
          );
          addP('s' + s, x, y, width * (s === 11 ? 1.6 : 1), s === 10 ? 0 : width * 0.21);
        } else addP('n' + art, x, y, width, art < 4 ? 16 : art === 4 ? width * 0.32 : 0);
      }
    }
    for (let y = -1460; y < 1500; y += 33 + rng() * 27) {
      if (abs(y + 727) < 153 || abs(bridgeY(y) - y) < 125) continue;
      for (let side of [-1, 1]) {
        let x = river(round(X / DX), Y + y) - X + side * (bankSpan(Y + y) + 4 + rng() * 12);
        if (!nearby(X + x, Y + y, 83).some((p) => p.house || p.action || p.r))
          addP('s' + choose([0, 1, 2, 0]), x, y, 54 + rng() * 43);
        if (rng() < 0.19 && abs(bridgeY(y) - y) > 232 && !(r === 2 && abs(y + 317) < 160))
          addP('s3', x - side * 78, y, 41);
      }
    }
  }
  bosses.sort((a, b) => a.id - b.id);
  tuneDropTiers();
}
function jobValue(j, s = S) {
  const r = j.r;
  return [
    +s.seen.includes(r * 4 + 1),
    caches.filter((c) => c.rgn === r && s.opened.includes(c.code)).length,
    s.kills[r],
    +s.seen.includes(r * 4 + 3),
    +caches.some((c) => c.rgn === r && c.title === 'Locked safe' && s.opened.includes(c.code)),
    +bosses.some((b) => b.r === r && b.id >= 15 && s.dead.includes(b.id)),
    +s.dead.includes(r),
  ][j.k];
}
const targets = [1, 2, 4, 1, 1, 1, 1];
function jobTarget(j) {
  let r = j.r,
    cache = caches.find(
      (c) => c.rgn === r && !S.opened.includes(c.code) && (j.k !== 4 || c.title === 'Locked safe'),
    );
  return (
    [
      towns[r * 4 + 1],
      cache,
      zones[r],
      towns[r * 4 + 3],
      cache,
      bosses.find((b) => b.r === r && b.id >= 15 && !S.dead.includes(b.id)),
      bosses[r],
    ][j.k] || zones[r]
  );
}

// Threshold center along the front, grade, base offset and width of step,
// all in units of facade width. Reflected for the opposite side of the road.
const thresholds = {
  'inn-exterior': [-0.11, 0, -0.135, 0],
  b0: [0.19, -0.18, -0.041, 0.245],
  b1: [0.133, -0.17, -0.038, 0.188],
  b2: [0.083, -0.17, -0.028, 0.23],
  b3: [-0.044, -0.19, -0.023, 0.24],
  b4: [0.173, -0.15, -0.054, 0.23],
  b5: [0.05, -0.16, -0.016, 0],
  b6: [0.118, -0.21, -0.045, 0.235],
  b7: [0.094, -0.196, -0.023, 0.32],
  b8: [0.17, -0.144, -0.033, 0.258],
  t0: [0, 0, -0.019, 0.2],
  t1: [0, 0, -0.017, 0.265],
  t2: [0.249, 0, -0.011, 0.211],
  t3: [0, 0, 0, 0],
  t4: [0, 0, -0.015, 0.217],
  t6: [0, 0, -0.016, 0.218],
  t7: [-0.116, 0, -0.012, 0.144],
  t8: [-0.125, 0, 0, 0],
  l4: [-0.044, -0.185, -0.034, 0.24],
  v5: [-0.065, 0, -0.05, 0.231],
};
function threshold(id) {
  return thresholds[id] || [0, 0, 0, 0];
}
