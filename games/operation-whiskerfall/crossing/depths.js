'use strict';
// Each fortress and hillside bunker has its own three-floor descent. Combat,
// allies, movement and equipment carry through the stairs. The surface stays
// in memory so leaving the vault does not revive a guard or a broken crate.
function clearScene() {
  clearFalls();
  clearSpecials();
  for (const a of [foes, hazards, trails, echoes, calls, bullets, dust, bursts, impacts]) a.length = 0;
  partner = null;
  P = hero();
  P.inv = 1.3;
}
function entryNumber(o) {
  return zone(o.x, o.y) * 2 + Number(o.title === 'Hillside bunker');
}
function vaultMenu(entry) {
  const v = entryNumber(entry);
  return (
    '<h2>' +
    entry.title +
    '</h2><p>Three floors beneath ' +
    regionNames[floor(v / 2)] +
    '. Defeat each elite to open the stairs. Return for a different relic until the collection is complete.</p>' +
    vaultRoster[v]
      .map(
        (pool, j) =>
          '<article class="lootLine"><h3>' +
          ['I', 'II', 'III'][j] +
          ' &nbsp; ' +
          eliteName(v, j) +
          '</h3>' +
          pool
            .concat(guardGear[v][j])
            .map(
              (i) =>
                '<p style="color:' +
                colors[i.rarity] +
                '">' +
                (S.found.includes(i.id) ? '✓ ' : '◇ ') +
                i.name +
                '</p>',
            )
            .join('') +
          '</article>',
      )
      .join('') +
    '<p>' +
    unclaimed(v) +
    ' undiscovered • ' +
    S.clears[v] +
    ' vaults cleared</p>' +
    btn('delve', defense ? 'Finish defending camp' : 'Enter the vault', 'primary', !!defense) +
    trialCard(v, true)
  );
}
const vaultPatterns = [
  [
    [-264, -201],
    [242, 194],
    [40, 81],
    [-92, -95],
  ],
  [
    [-303, 6],
    [276, 12],
    [-54, 183],
    [56, -195],
  ],
  [
    [-177, 140],
    [174, 140],
    [-222, -183],
    [222, -183],
  ],
  [
    [-345, 149],
    [356, -130],
    [145, 10],
    [-152, 11],
  ],
  [
    [-185, -172],
    [157, 127],
    [-330, 72],
    [355, -50],
  ],
  [
    [-320, -93],
    [321, 146],
    [-44, -151],
    [50, 166],
  ],
];
// Geometry has no combat or save side effects. The next floor can be painted
// during the prize screen without moving a scout or revealing unopened loot.
function vaultLayout(v, depth, trial = null) {
  const r = floor(v / 2),
    z = zones[r],
    X = z.x,
    Y = z.y;
  const u = {
    v,
    depth,
    trial,
    r,
    x: X,
    y: Y,
    w: 597,
    h: 414,
    props: [],
    sites: [],
    won: false,
    pulse: 4.6,
    cycle: 0,
  };
  const add = (art, x, y, w, extra = {}) => {
    const p = { x: X + x, y: Y + y, w, id: 'crypt' + art, ...extra };
    u.props.push(p);
    if (p.action) u.sites.push(p);
    return p;
  };
  installTalus(u, add);
  if (trial) u.wings = [];
  else buildWings(u, add);
  const idx = (v * 5 + floor(v / 2) * 2 + depth) % vaultPatterns.length;
  for (let [j, [x, y]] of vaultPatterns[idx].entries()) {
    if (trial) continue;
    const debris = j === 3 || (j === 2 && depth < 2);
    add(debris ? 6 : 2, x, y, debris ? 102 : 78, {
      id: 'support' + r,
      r: debris ? 37 : 33,
      hp: debris ? 49 : 0,
      ...(debris ? { id: 'relic' + r } : {}),
    });
  }
  for (let side of [-1, 1]) {
    for (let y of [-276, 258]) add(5, side * 507, y, 66, { r: 18, fire: true });

    add(6, side * 494, 373, 96, { r: 33, id: side === 1 ? 'relic' + r : 'crypt6' });
  }
  add(7, 0, 333, 118, { title: 'Return to the street', action: 'surface' });
  u.door = add(1, 0, -373, 218, { id: 'gate' + r, title: 'Sealed stairs', action: 'stairs' });
  if (depth === 2 && !trial) add(8, 273, -219, 83, { r: 24, action: 'vaultChest', title: 'Vault treasury' });
  return u;
}
function enterDepth(v, depth = 0, trial = null) {
  if (trial && (trial !== keeperAt(v) || !trialOpen(trial) || !hasShortcut(trial) || depth !== 2)) return;
  if (defense || v < 0 || v >= 18 || depth < 0 || depth >= 3) return;
  const u = vaultLayout(v, depth, trial);
  const { x: X, y: Y, r } = u;
  u.surface = chamber?.surface || { x: S.x, y: S.y, foes: foes.filter((f) => f.hp > 0) };
  u.floor = takeVaultFloor(v, depth, trial);
  clearScene();
  chamber = u;
  Object.assign(S, { x: X, y: Y + 222 });
  muster();
  mouse = null;
  if (trial) {
    spawnKeeper(u);
    lastRad = -1;
    camera(0, true);
    show('');
    tone('boss');
    return;
  }
  const f = spawn(
    X,
    Y - 224,
    r,
    ['bomber', 'shield', 'coil', 'tracker', 'knife', 'frost', 'sniper', 'guard', 'bomber'][
      (v + 3 * r + depth) % 9
    ],
  );
  f.elite = true;
  f.threat = min(threatLimit, zoneThreat(r) + depth);
  f.hp = f.max = round((365 + depth * 194) * (1 + 0.34 * pressure(f)) * totalThreat());
  f.rad = 22;
  f.title = eliteName(v, depth);
  f.aggro = true;
  f.cool = 1.49;
  f.shield = depth === 2 ? 80 : 0;
  for (let i = 0; i <= depth; i++) {
    let e = spawn(
      X + (i % 2 ? 1 : -1) * (i === 2 ? 427 : 268),
      Y - (i === 2 ? 310 : 123),
      r,
      ['guard', 'shield', 'knife', 'coil', 'frost', 'tracker'][(v + i * 3 + depth) % 6],
    );
    e.cool = 1.1 + 0.47 * i;
    e.aggro = true;
  }
  lastRad = -1;
  camera(0, true);
  show('');
  tone('boss');
}
function belowWall(x, y, r) {
  const u = chamber;
  if (outsideVault(x, y, r)) return true;
  return u.props.find((p) => contains(p, x, y, r)) || false;
}
function winElite(f) {
  const u = chamber;
  if (!u || u.won) return;
  unlockGate(u);
  u.door.title = u.depth === 2 ? 'Claim the vault and return' : 'Descend to floor ' + (u.depth + 2);
  const i = vaultLoot(u.v, u.depth);
  S.scrap += 9;
  S.coins += 27;
  S.med++;
  S.parts[u.r] += 3;
  const duplicate = grant(i.id);
  const bonus = guardGear[u.v][u.depth].filter((i) => !S.bag.includes(i.id));
  for (const gear of bonus) grant(gear.id);
  for (const p of squad()) motionOf(p).inv = 2;
  hazards.length = bullets.length = 0;
  clearSpecials();
  save();
  afterVictory(
    f,
    i.id,
    f.title + ' defeated' + (bonus.length ? ' · Also recovered ' + bonus.map((i) => i.name).join(', ') : ''),
    null,
    duplicate,
  );
}
function useStairs() {
  if (chamber.routeTo) {
    claimPassage(chamber);
    return;
  }
  if (chamber.trial) {
    if (chamber.won) surface();
    else toast('Defeat ' + chamber.trial.name + ' first.');
    return;
  }
  if (!chamber.won) {
    toast('Defeat ' + eliteName(chamber.v, chamber.depth) + ' to open the stairs.');
    return;
  }
  if (chamber.depth < 2) {
    enterDepth(chamber.v, chamber.depth + 1);
    return;
  }
  S.clears[chamber.v]++;
  S.keys += 2;
  S.coins += 51;
  S.parts[chamber.r] += 4;
  const k = keeperAt(chamber.v);
  if (k && trialOpen(k) && !hasShortcut(k)) {
    enterPassage(k);
    toast('Vault cleared • Defeat the honor guard along the northern passage');
    return;
  }
  surface();
  toast('Vault cleared • 2 keys and 51 crowns');
}
function surface() {
  const outside = chamber.surface;
  releaseVaultFloor();
  chamber = null;
  if (typeof lastTileView !== 'undefined') lastTileView = '';
  clearScene();
  foes.push(...outside.foes);
  lastRad = -1;
  travel(outside);
}
const vaultTones = [
  '255,102,23',
  '53,183,222',
  '24,214,218',
  '215,88,122',
  '255,179,49',
  '195,95,231',
  '106,234,87',
  '118,205,255',
  '213,133,247',
];
const vaultSigns = [0, 8, 4, 7, 1, 6, 7, 2, 3];
const vaultTraps = ['fire', 'anchor', 'tide', 'snare', 'traps', 'bomb', 'snare', 'ice', 'spark'];
function vaultPulse(dt) {
  const u = chamber;
  if (!u || u.won || u.disarmed) return;
  u.pulse -= dt;
  if (u.pulse > 0) return;
  if (u.trial) {
    keeperPulse(u);
    return;
  }
  u.pulse = 5.4 - u.depth * 0.59;
  const m = vaultTraps[u.r];
  let count = 1 + u.depth;
  for (let j = 0; j < count; j++) {
    let a = u.cycle * 1.9 + j * PI * 0.67;
    const target = mate()?.hp && (!S.hp || (u.cycle + j) % 2) ? S.second : S;
    const x = clamp(target.x + j * 111 * cos(a), u.x - u.w + 31, u.x + u.w - 31),
      y = clamp(target.y + j * 111 * sin(a), u.y - u.h + 32, u.y + u.h - 32);
    hazard(x, y, 75, 18 + 3 * u.depth, 0.98 + j * 0.15, m, u.door);
  }
  u.cycle++;
}
// One current floor and at most one prepared floor. Release the canvas
// backing store immediately, including when an expedition is abandoned.
let nextFloor = null;
function releaseLayer(layer) {
  if (!layer) return;
  if (layer.close) layer.close();
  else layer.width = layer.height = 0;
}
function cancelVaultPrep() {
  releaseLayer(nextFloor?.layer);
  nextFloor = null;
}
function releaseVaultFloor() {
  if (chamber) {
    releaseLayer(chamber.floor);
    chamber.floor = null;
  }
  cancelVaultPrep();
}
function takeVaultFloor(v, depth, trial) {
  let layer = null;
  if (!trial && nextFloor?.v === v && nextFloor.depth === depth) {
    layer = nextFloor.layer;
    nextFloor = null;
  }
  releaseVaultFloor();
  return layer;
}
function prepareVaultFloor(v, depth) {
  if (nextFloor?.v === v && nextFloor.depth === depth) return;
  cancelVaultPrep();
  const job = (nextFloor = { v, depth, layer: null });
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 60));
  idle(
    async () => {
      if (nextFloor !== job || !menu) return;
      try {
        const layer = (job.layer = paintVaultFloor(vaultLayout(v, depth)));
        // A canvas can defer rasterisation to its very first drawImage. A
        // snapshot resolves this work before the players use the stairs.
        if (window.createImageBitmap) {
          const bitmap = await createImageBitmap(layer);
          if (nextFloor === job) {
            job.layer = bitmap;
            releaseLayer(layer);
          } else bitmap.close();
        }
      } catch (error) {
        // The job might already have been used or cancelled. A missing
        // snapshot is fine, the original layer can still be drawn.
        if (nextFloor === job && !job.layer) console.warn('Floor preview unavailable', error);
      }
    },
    { timeout: 300 },
  );
}
function paintVaultFloor(u) {
  const left = u.wings.some((room) => room.s < 0) ? 1416 : 756;
  const right = u.wings.some((room) => room.s > 0) ? 1416 : 756;
  const layer = terrainSurface(left + right, 1104);
  const saved = c;
  try {
    c = layer.getContext('2d', { alpha: false });
    if (!c || c.isContextLost?.()) throw Error('Vault canvas unavailable');
    c.translate(left - u.x, 552 - u.y * D);
    vaultMasonry(u);
    return layer;
  } catch (error) {
    releaseLayer(layer);
    throw error;
  } finally {
    c = saved;
  }
}
function simpleVaultFloor(u) {
  // Under graphics memory pressure, keep every corridor and doorway
  // visible and playable without allocating another full-size texture.
  c.fillStyle = '#584942';
  if (u.routeTo) {
    for (const b of u.path) c.fillRect(b.x - b.w, b.y0 * D, 2 * b.w, (b.y1 - b.y0) * D + 1);
  } else {
    c.fillRect(-u.w, -u.h * D, u.w * 2, u.h * 2 * D);
    for (const w of u.wings) {
      c.fillRect(w.s * u.w, (w.port - w.width) * D, w.s * (w.x0 - u.w), 2 * w.width * D);
      c.fillRect(w.s * w.x0, (w.mid - w.h) * D, w.s * (w.x1 - w.x0), 2 * w.h * D);
    }
    c.fillStyle = '#802f3c';
    c.fillRect(-88, -u.h * D, 176, u.h * 2 * D);
    oval(0, 0, 171, 125, '#352638', '#e8b465', 6);
  }
}
function vaultGround() {
  const u = chamber;
  if (!u.floor && !u.simple) {
    const saved = c;
    try {
      u.floor = u.routeTo ? passageStone(u) : paintVaultFloor(u);
    } catch (error) {
      console.warn('Using the vault floor plan', error);
      u.simple = true;
    } finally {
      c = saved;
    }
  }
  if (u.routeTo && !u.simple) return passageGround(u);
  c.save();
  c.translate(u.x, u.y * D);
  c.fillStyle = '#070815';
  c.fillRect(-4200, -2600, 8400, 5200);
  if (u.simple) simpleVaultFloor(u);
  else c.drawImage(u.floor, u.wings.some((room) => room.s < 0) ? -1416 : -756, -552);
  glow(0, 0, 244, u.trial?.hue || vaultTones[u.r], 0.155, 0.71);
  c.restore();
}
function vaultMasonry(u) {
  const { x, y, w, h, r, depth } = u,
    cy = y * D;
  c.save();
  c.translate(x, cy);
  c.fillStyle = '#070815';
  c.fillRect(-3800, -2600, 7600, 5200);
  const b = h * D;
  const hue = u.trial?.hue || vaultTones[r];
  c.save();
  c.scale(0.72, 0.72);
  c.fillStyle = patterns[5];
  c.fillRect((-w - 34) / 0.72, (-b - 96) / 0.72, (w * 2 + 68) / 0.72, (b * 2 + 137) / 0.72);
  c.restore();
  c.fillStyle = 'rgba(' + hue + ',.105)';
  c.fillRect(-w - 34, -b - 40, w * 2 + 68, b * 2 + 77);
  // The coloured marble runner leads from the entrance to the sealed gate.
  const fabric = [
    '#84273999',
    '#0c376590',
    '#18595d8c',
    '#9c324778',
    '#901e3399',
    '#401c6d86',
    '#2f480e99',
    '#26698d81',
    '#55237992',
  ][r];
  c.fillStyle = fabric;
  c.fillRect(-95, -b, 190, b * 2);
  for (let s of [-1, 1]) {
    for (let [color, wid, offset] of [
      ['#3e2028bb', 5, 0],
      ['#d9a257b0', 2, 3],
      ['#e2c49a94', 1, 9],
    ]) {
      line(s * (94 - offset), -b, s * (94 - offset), b, color, wid);
      line(-w + 12, s * (b - 15 - offset), w - 12, s * (b - 15 - offset), '#be8e5570', wid);
    }
    for (let y = -b + 21; y < b - 18; y += 21) {
      for (let d of [-1, 1]) line(s * 91, y, s * 84, y + d * 8, '#deb979ba', 1.2);
    }
  }
  // Stone inlay and profile-specific metal tracery.
  oval(0, 0, 184, 126, '#1b1326ad', '#493026', 8);
  for (let j = 0; j < 36; j++) {
    c.save();
    c.scale(1, 0.685);
    c.strokeStyle = j % 3 ? '#916957' : '#e5b569';
    c.lineWidth = 11;
    c.beginPath();
    c.arc(0, 0, 177, (j * TAU) / 36, ((j + 1) * TAU) / 36 - 0.012);
    c.stroke();
    c.restore();
  }

  c.save();
  c.globalAlpha = 0.83;
  c.scale(1, 0.685);
  pic('seal' + (u.trial?.index ?? 14 + (depth % 2)), 0, 172, 344, 344);
  c.restore();
  const rng = seed(4130 + r * 12 + depth);
  for (let j = 0; j < 320; j++) {
    let s = rng() > 0.5 ? 1 : -1,
      a = s * (w - 10 - 116 * rng() ** 3),
      y = (rng() * 2 - 1) * b;
    oval(a, y, 1 + rng() * 5, 0.6 + rng() * 3, j % 3 ? '#100c1994' : '#ceab7961');
  }
  for (let side of [-1, 1]) {
    const gap = u.wings.find((p) => p.s === side);
    c.save();
    c.scale(side, 1);
    galleryWall(w, -b - 79, b + 30, r, gap, side);
    c.restore();
    pic('alcove' + r, side * 343, -b + 27, 497, 190, side === -1);
    pic('support' + r, side * 104, -b + 31, 64, 193);
    pic('support' + r, side * 588, -b + 31, 72, 201);
  }
  galleryCurb(-w - 64, w + 64, b + 23, 60);
  wallFoot(r, w, -b + 31, u.v * 3 + depth);
  for (const room of u.wings) wingFloor(u, room);
  glow(0, -b, 272, hue, 0.46, 0.88);
  glow(0, b + 103, 739, '7,6,17', 0.95, 0.16);
  c.restore();
}
function vaultLight(t) {
  const u = chamber,
    hue = u.trial?.hue || vaultTones[u.r];
  cavernAir(u, t);
  for (const p of u.props) {
    if (p.broken) continue;
    if (p.fire) {
      glow(p.x, p.y * D - 30, 223, '255,116,17', 0.46 + sin(t * 11 + p.x) * 0.04, 0.93);
      for (let i = 0; i < 8; i++) {
        let a = mod(i * 0.178 + t * 0.77, 1);
        oval(p.x + sin(t * 4 + i) * 13, p.y * D - 53 - a * 79, 1.6, 2, 'rgba(255,211,57,' + (1 - a) + ')');
      }
    } else if (p.action)
      glow(p.x, p.y * D, 127, p.action === 'stairs' ? gateTints[u.r] : '255,179,52', 0.32, 0.57);
  }
  for (let j = 0; j < 104; j++) {
    const x = u.x + sin(j * 8.82) * u.w * 0.94 + sin(t + j) * 15,
      y = u.y * D + mod(j * 3784 - t * 22, 724) - 389;
    oval(x, y, 1.2, 1.5, 'rgba(' + hue + ',' + (0.4 + 0.39 * sin(t * 2 + j)) + ')');
  }
}
function vaultMap(g, w, h) {
  const u = chamber;
  if (u.routeTo) {
    passageMap(g, u, w, h);
    return;
  }
  g.save();
  g.fillStyle = '#121829';
  g.fillRect(0, 0, w, h);
  g.translate(w / 2, h / 2);
  g.scale(w / 2750, h / 1525);
  g.translate(-u.x, -u.y);
  g.fillStyle = '#746252';
  g.strokeStyle = '#edbf6d';
  g.lineWidth = 12;
  g.fillRect(u.x - u.w, u.y - u.h, u.w * 2, u.h * 2);
  g.strokeRect(u.x - u.w, u.y - u.h, u.w * 2, u.h * 2);
  for (const { s, x0, x1, mid, h, port, width } of u.wings) {
    g.fillRect(u.x + s * u.w, u.y + port - width, s * (x0 - u.w), 2 * width);
    g.fillRect(u.x + s * x0, u.y + mid - h, s * (x1 - x0), 2 * h);
    g.strokeRect(u.x + s * x0, u.y + mid - h, s * (x1 - x0), 2 * h);
  }
  for (let p of u.props) if (!p.broken && p.action) g.drawImage(art[p.id], p.x - 92, p.y - 106, 184, 199);
  for (let p of [...foes, ...squad()]) {
    if (p.hp <= 0) continue;
    g.fillStyle = p === S ? '#61fff6' : p === mate() ? '#fef8ea' : p.elite ? '#ffb438' : '#e4333b';
    g.strokeStyle = '#251422';
    g.lineWidth = 7;
    g.beginPath();
    g.arc(p.x, p.y, p.elite || p === S || p === mate() ? 64 : 42, 0, TAU);
    g.fill();
    g.stroke();
  }
  g.restore();
}
