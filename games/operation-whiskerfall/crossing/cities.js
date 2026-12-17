// Each market block, square and station apron is surveyed independently.
// Coordinates are local to the capital of the district. The collision and
// rendering code use the same baseline along the street.
const cityPlans = [
  // x, y, width, height, grade, storefront fractions, fountain, rail office
  [-741, -92, 716, 282, -0.043, [0.215, 0.526, 0.866], -277, 131, 213, -525],
  [-701, -23, 679, 259, -0.253, [0.209, 0.492, 0.852], -442, 167, -309, -524],
  [-754, -114, 786, 282, 0.042, [0.213, 0.524, 0.782], -193, 90, -380, -535],
  [-688, 16, 664, 241, -0.241, [0.224, 0.55, 0.869], -392, 134, 172, -531],
  null,
  [-760, -103, 784, 286, -0.027, [0.293, 0.58, 0.768], -432, 110, -282, -523],
  [-762, -32, 731, 275, -0.174, [0.2, 0.517, 0.881], -305, 147, -339, -515],
  [-744, -103, 696, 258, -0.136, [0.244, 0.546, 0.863], -352, 126, -334, -515],
  [-685, -97, 695, 278, 0.026, [0.223, 0.516, 0.872], -110, 110, 158, -532],
];
const shopTitles = [
  'Foundry provisions',
  'Fischmarkt',
  'Sailmaker’s shop',
  'Vineyard stall',
  'Pretzel market',
  'Garrison provisions',
  'Clockmaker',
  'Mountain dairy',
  'Chimes and curios',
];
const forgeTitles = [
  'Blast furnace',
  'Shipwright’s forge',
  'Coppersmith',
  'Cellar smith',
  'Resistance workshop',
  'Garrison armory',
  'Forest forge',
  'Bell foundry',
  'Royal brassworks',
];
const innTitles = [
  'The Iron Flue',
  'The Captain’s Table',
  'Lighthouse rooms',
  'Vintner’s rest',
  'Safe house',
  'The Last Tower',
  'The Copper Stag',
  'Alpine lodge',
  'The Golden Organ',
];
function cityMarket(z) {
  const { x: X, y: Y, r } = z;
  const [x, y, w, h, slope, doors, fx, fy, sx, sy] = cityPlans[r];
  const row = frontage('town' + r, X + x, Y + y, w, h, slope, [
    [doors[0], 'shop', shopTitles[r]],
    [doors[1], 'forge', forgeTitles[r]],
    [doors[2], 'inn', innTitles[r]],
  ]);
  row.district = r;
  const put = (id, u, v, width, rad, more) => prop(id, X + u, Y + v, width, rad, more);
  const lamp = (x, y) => put('n8', x, y, 49, 11);
  const plant = (x, y, width = 61) => put(r === 7 ? 's6' : r === 6 ? 'n7' : 'n6', x, y, width);
  const local = (u, v, id, lib = false) =>
    civilians.push({ x: X + u, y: Y + v, hx: X + u, hy: Y + v, id: 'a' + id, lib, r, phase: u * 0.17 });
  const facade = (u, d) => [x + u * w, y + u * w * slope + d];
  for (const u of [0.069, 0.36, 0.699, 0.953]) {
    const [a, b] = facade(u, 35);
    lamp(a, b);
    if (u > 0.1 && u < 0.89) plant(a - 29, b + 6, 47);
  }
  for (const [f, off, id, width] of [
    [0.011, 14, 6, 78],
    [0.97, 17, 7, 46],
    [doors[1] + 0.103, 17, 8, 52],
  ]) {
    const [px, py] = facade(f, off);
    put('portico' + id, px, py, width, 0, { trim: true });
  }
  // The paving turns behind both corners. Leave a body-wide walk
  // between the planters along the facade and the lip of the gutter.
  for (let [u, v, flip] of [
    [-7, -62, true],
    [w + 8, -58, false],
  ]) {
    const px = x + u,
      py = y + u * slope + v;
    put('portico6', px, py, 78, 0, { flip, trim: true });
    put('portico7', px + (flip ? -21 : 21), py - 32, 52, 0, { trim: true });
  }
  const size = [129, 116, 126, 121, 144, 104, 134, 127, 145][r];
  put('plinth' + r, fx, fy, size, size * 0.37, { monument: true });
  const side = fx < -290 ? 1 : -1;
  lamp(fx + side * 127, fy + 42);
  plant(fx + side * 105, fy + 55);
  // Keep the station and its service doors readable behind the square.
  house(
    ['b3', 't1', 't1', 'b3', null, 't1', 'b3', 't1', 'l4'][r],
    X + sx,
    Y + sy,
    r === 8 ? 311 : 274,
    'station',
    'Railway station',
  );
  lamp(sx - 134, sy + 31);
  lamp(sx + 147, sy + 25);
  put('n9', sx - 94, sy + 92, 99, 0, { box: [44, 12] });
  put('n10', sx + 128, sy + 68, 50, 0, { box: [20, 13], hp: 42 });
  const [annex, ax, ay, bx, by, mx, my, cx, cy] = promenades[r];
  house(annex, X + ax, Y + ay, 224, 'inn', innTitles[r] + ' • Annex', r === 6 || r === 8);
  put('t5', bx, by, 116, 0, { box: [46, 25], action: 'board', title: 'Courier office' });
  put('vendor' + r, mx, my, 140, 0, { box: [56, 19], stall: true, action: 'shop', title: shopTitles[r] });
  plant(mx - 64, my + 9, 43);
  lamp(mx + 66, my + 4);
  put('n9', cx, cy, 99, 0, { box: [44, 11] });
  plant(cx + 69, cy + 12);
  put('n11', -624, -405, 45, 18, { hp: 32 });
  // Street lamps and beds are paired at the corners of each approach.
  for (const [a, b] of lampWalks[r]) {
    lamp(a, b);
    plant(a - 25, b + 13, 53);
  }
  for (const [a, b, id, width, rx, ry] of districtProps[r]) {
    if (/^n[0-3]$/.test(id)) {
      put(id, a, b, width, 19);
      continue;
    }
    put(id, a, b, width, 0, rx ? { box: [rx, ry] } : {});
  }
  if (r === 1 || r === 2) portLandmark(z);
  for (let j = 0; j < 3; j++) {
    const [a, b] = facade(doors[j], 76);
    local(a, b, 8 + ((j + r) % 3));
    if (j === 1) local(a + 51, b + 39, 10, true);
  }
  local(fx + 104, fy + 73, 9);
  local(102, 99, 10, true);
  local(sx, sy + 71, 8);
  local(mx - 53, my + 44, 9, true);
}
function stationApron(x, y) {
  const col = round(x / DX),
    row = round(y / DY),
    p = cityPlans[4 + col + row * 3];
  if (!p) return 1e4;
  const X = x - col * DX,
    Y = y - row * DY;
  const [a, b, w, h, s, , , , sx, sy] = p;
  const yard = (hypot((X - sx) / 238, (Y - sy) / 157) - 1) * 164;
  const front = max(abs(X - a - w / 2) - w / 2 - 119, abs(Y - b - (X - a) * s) - 211);
  return junction(yard, front, 56);
}
// Inn, bulletin kiosk, trading stall and bench. All are offset from the
// carriageway, deliberately opening a different side of each square.
const promenades = [
  ['t7', -318, 545, 252, 435, -576, 235, 123, 197],
  ['b0', -227, 542, -605, 370, 146, 328, -443, 321],
  ['b1', 315, 451, -247, 415, -535, 174, 136, -211],
  ['t4', -522, 540, 101, 416, -199, 317, 185, -88],
  null,
  ['b7', -488, 507, 209, -354, 205, 345, -274, 258],
  ['l6', -295, 555, -611, 281, -482, 368, 149, 195],
  ['t8', -557, 475, -332, 385, 155, 321, -387, 210],
  ['b5', -188, 533, 324, 300, -556, 216, -369, 215],
];
const lampWalks = [
  [
    [-705, 126],
    [-418, 371],
    [-195, 329],
    [150, -53],
    [170, -288],
    [-94, -410],
  ],
  [
    [-695, 162],
    [-119, 293],
    [188, -55],
    [-355, 375],
    [128, -253],
    [-114, -329],
  ],
  [
    [-301, 275],
    [157, -57],
    [379, -59],
    [391, 138],
    [-636, 293],
    [-135, -312],
  ],
  [
    [-611, 221],
    [82, -188],
    [150, 164],
    [-175, -308],
    [-397, 341],
    [-714, 329],
  ],
  [],
  [
    [-583, 176],
    [214, -78],
    [401, -66],
    [-373, 312],
    [128, -288],
    [-51, -414],
  ],
  [
    [-481, 211],
    [-166, 272],
    [137, -181],
    [-614, 352],
    [253, 112],
    [107, 462],
  ],
  [
    [-535, 185],
    [98, -161],
    [-102, 378],
    [-619, 305],
    [-206, -357],
    [152, 212],
  ],
  [
    [-670, 116],
    [-388, 338],
    [169, -114],
    [241, 342],
    [-178, -369],
    [128, 153],
  ],
];
const districtProps = [
  [
    [-694, 347, 's13', 85, 34, 11],
    [233, -126, 's14', 108, 42, 12],
    [192, -404, 'n0', 174],
    [-603, 458, 'n1', 156],
    [-468, 431, 's15', 99, 33, 9],
  ],
  [
    [-693, 253, 's13', 76, 33, 12],
    [250, -176, 's13', 102, 41, 15],
    [145, -418, 's14', 98, 33, 12],
    [-760, 442, 'n1', 155],
    [178, 525, 'n0', 171],
  ],
  [
    [381, 253, 's13', 123, 45, 12],
    [198, -369, 'n1', 186],
    [-691, 427, 'n1', 171],
    [-566, 413, 's15', 147, 59, 14],
    [-91, -395, 's14', 102, 41, 12],
  ],
  [
    [-669, 331, 's14', 89, 32, 11],
    [201, 296, 's9', 114, 46, 19],
    [256, 324, 's9', 104, 42, 17],
    [188, 487, 'n0', 192],
    [-736, 424, 'n1', 182],
    [-332, 420, 's9', 114, 46, 19],
    [-123, -360, 'n1', 163],
  ],
  [],
  [
    [318, 192, 'v8', 137, 53, 16],
    [463, 194, 'v2', 152, 64, 15],
    [356, -283, 's15', 147, 60, 14],
    [-652, 320, 's15', 139, 49, 13],
    [-713, 459, 'n1', 197],
    [-129, 421, 's14', 113, 41, 12],
  ],
  [
    [184, 399, 'n2', 190],
    [264, 469, 'n2', 152],
    [214, -391, 'n2', 192],
    [-683, 486, 'n2', 202],
    [-529, 513, 'n2', 179],
    [-720, 157, 's14', 106, 43, 13],
    [166, -303, 's15', 120, 47, 13],
  ],
  [
    [182, -348, 'n2', 165],
    [231, -416, 'n2', 143],
    [-709, 185, 'n2', 196],
    [-644, 238, 's14', 104, 40, 12],
    [-176, 458, 'n2', 195],
    [146, 506, 'n2', 176],
    [-119, -437, 's15', 110, 48, 13],
  ],
  [
    [-660, 432, 'n1', 170],
    [-511, 468, 's15', 130, 48, 13],
    [265, -270, 'n1', 178],
    [376, -179, 'n0', 162],
    [338, 453, 'n1', 181],
    [-622, -441, 's14', 111, 44, 12],
  ],
];
function portLandmark(z) {
  const harbour = z.r === 1,
    y = z.y + (harbour ? -276 : -317),
    bank = river(z.r - 1, y);
  const p = prop(harbour ? 'l1' : 'l2', bank - (harbour ? 177 : 0), y, harbour ? 222 : 172, 0, {
    marine: true,
    house: harbour,
  });
  if (harbour) {
    Object.assign(p, { action: 'shop', title: 'Quayside chandlery', door: { x: p.x - 37, y: y + 25 } });
    sites.push(p);
  }
}
