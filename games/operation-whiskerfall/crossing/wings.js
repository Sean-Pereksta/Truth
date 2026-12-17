'use strict';
// Optional rooms in vaults use the same coordinates, enemies and camera as
// the nave. The world never swaps scenes when crossing a threshold.
function buildWings(u, add) {
  u.wings = [];
  const { v, r, depth } = u;
  const primary = (v + depth) % 2 ? 1 : -1;
  for (const s of depth === 2 ? [-1, 1] : [primary]) {
    const index = (r + depth + v + Number(s > 0)) % 6;
    const offsets = [-111, 94, 0, -76, 105, 16];
    const mid = offsets[index],
      port = mid * 0.62;
    const x0 = u.w + 149,
      x1 = x0 + [452, 485, 409, 468, 421, 502][index];
    const h = [254, 284, 249, 253, 284, 241][index];
    const width = [88, 97, 83, 112, 93, 84][index];
    const x = (x0 + x1) * 0.5;
    const secret = depth === 2 ? s === primary : depth === 1;
    const slot = 600 + v * 6 + depth * 2 + Number(s > 0),
      opened = S.opened.includes(slot);
    u.wings.push({ s, x0, x1, x, h, mid, port, width, secret, slot });
    add(5, s * (x0 + 37), mid - h + 41, 53, { r: 13, fire: true });
    add(5, s * (x1 - 38), mid + h - 25, 60, { r: 14, fire: true });
    add(6, s * (x0 + 72), mid + h - 31, 97, { r: 26, hp: 57, id: 'detail8' });
    add(4, s * (x1 - 69), mid - h + 49, 116, { r: 32, id: 'relic' + r });
    for (let j = 0; j < 2; j++)
      add(6, s * (x0 + (x1 - x0) * (j ? 0.73 : 0.31)), mid - h + 65, 154 + 17 * j, {
        id: 'talus' + (r + 9 * ((depth + j + v) % 3)),
        flip: s < 0,
        talus: true,
        box: [70, 14],
      });
    const y = mid - 52;
    if (secret) {
      add(8, s * x, y, 92, {
        title: opened ? 'Empty side vault' : 'Sealed supply chest',
        id: opened ? 'v7' : 'detail7',
        action: 'sideLoot',
        slot,
        opened,
      });
    } else {
      add(4, s * x, y, 104, {
        title: 'Disable the floor traps',
        id: 'detail6',
        action: 'switch',
        slot,
        switch: true,
      });
    }
  }
}
function outsideVault(x, y, r) {
  const u = chamber;
  if (u.routeTo) return passageOutside(u, x, y, r);
  let dx = abs(x - u.x),
    dy = y - u.y;
  if (dx <= u.w - r) return abs(dy) > u.h - r;
  const wing = u.wings.find((room) => Math.sign(x - u.x) === room.s);
  if (!wing || dx > wing.x1 - r) return true;
  if (dx >= wing.x0 + r) return abs(dy - wing.mid) > wing.h - r;
  return abs(dy - wing.port) > wing.width - r;
}
function useAnnex(o) {
  if (o.opened) {
    toast(o.switch ? 'Floor traps disarmed' : 'This supply chest is empty.');
    return;
  }
  if (o.switch) {
    o.opened = o.flip = true;
    chamber.disarmed = true;
    o.title = 'Floor traps disarmed';
    for (let j = hazards.length - 1; j >= 0; j--)
      if (hazards[j].source === chamber.door) hazards.splice(j, 1);
    word(o, 'Disarmed', '#96fff4');
    burst(22, o, 144, 0.51, 23);
    tone('craft');
    toast('Floor traps disarmed • north gate still guarded');
    return;
  }
  if (!S.keys) {
    toast('Bring a key from a captain or a patrol.');
    return;
  }
  S.keys--;
  S.opened.push(o.slot);
  o.opened = true;
  o.id = 'v7';
  o.title = 'Empty side vault';
  S.coins += 29;
  S.parts[chamber.r] += 4;
  S.scrap += 18;
  S.med++;
  burst(19, o, 106, 0.42, 36);
  fx(o.x, o.y, '#efaa21', 31, 181);
  save();
  tone('heal');
  toast('Side vault • 29 crowns, 18 scrap, 4 ' + resources[chamber.r] + ' and a medkit');
}
function wingFloor(u, room) {
  const { s, x0, x1, x, h, mid, port, width, secret } = room;
  const top = (mid - h) * D,
    bot = (mid + h) * D,
    cy = mid * D,
    low = (port - width) * D,
    high = (port + width) * D;
  c.save();
  c.scale(s, 1);
  const rgb = vaultTones[u.r];
  galleryWall(x1, top - 77, bot + 28, u.r, null, s);
  c.save();
  c.translate(x0, 0);
  c.scale(-1, 1);
  galleryWall(0, top - 56, bot + 24, u.r, room, -s);
  c.restore();
  galleryCurb(x0 - 49, x1 + 53, bot + 19, 54);
  c.fillStyle = patterns[[6, 7, 7, 6, 0, 7, 8, 9, 9][u.r]];
  c.fillRect(x0, top, x1 - x0, bot - top);
  c.fillStyle = '#10112465';
  c.fillRect(x0, top, x1 - x0, bot - top);
  c.strokeStyle = '#f5c58491';
  c.lineWidth = 2;
  c.strokeRect(x0 + 19, top + 9, x1 - x0 - 38, bot - top - 22);
  const xw = x1 - x0;
  pic('alcove' + u.r, x, top + 31, xw + 25, 181);
  for (let a of [x0, x1]) pic('support' + u.r, a, top + 42, 67, 166);
  glow(x, cy, 235, rgb, 0.44, 0.7);
  c.save();
  c.globalAlpha = 0.49;
  pic('tell' + (secret ? 8 : vaultSigns[u.r]), x, cy + 41, 213, 156);
  c.restore();
  sideSpan(u, room, low, high);
  c.restore();
}

// Continuous masonry facing the playable floor, split only at the pier.
function galleryWall(x, top, bottom, region, gap, side) {
  const materials = [
    [4, 3, 4],
    [3, 4, 3],
    [3, 3, 5],
    [5, 3, 5],
    [4, 3, 4],
    [4, 4, 3],
    [5, 3, 5],
    [3, 3, 3],
    [3, 5, 3],
  ][region];
  const intervals = gap
    ? [
        [top, (gap.port - gap.width) * D + 2],
        [(gap.port + gap.width) * D - 2, bottom],
      ]
    : [[top, bottom]];
  for (let [a, b] of intervals) {
    const length = b - a;
    if (length < 1) continue;
    const n = max(1, round(length / 164)),
      size = length / n;
    const shade = c.createLinearGradient(x - 56, 0, x + 86, 0);
    shade.addColorStop(0, '#0a061100');
    shade.addColorStop(0.36, '#0a0611be');
    shade.addColorStop(0.69, '#100914dc');
    shade.addColorStop(1, '#09061700');
    c.fillStyle = shade;
    c.fillRect(x - 56, a, 144, length);
    c.fillStyle = patterns[5];
    c.fillRect(x - 7, a, 72, length);
    c.fillStyle = '#211523ba';
    c.fillRect(x - 7, a, 76, length);
    for (let j = 0; j < n; j++) {
      const index = mod(j + Number(side > 0) + (a >= 0 ? 1 : 0), 3);
      const id = materials[index],
        y = a + j * size;
      if (region === 7) {
        pic('parapet0', x + 20, y + size + 3, 47, size + 5, side < 0);
        continue;
      }
      pic('detail' + id, x + 32, y + size + 2, 85, size + 4, side < 0);
      if (id === 4 || id === 5) {
        glow(x + 24, y + size * 0.29, 82, '255,149,39', 0.38, 0.96);
        if (id === 5) glow(x + 36, y + size * 0.68, 65, '255,156,49', 0.41, 0.91);
      }
    }
    const plane = c.createLinearGradient(x - 14, 0, x + 88, 0);
    plane.addColorStop(0, '#24111b95');
    plane.addColorStop(0.25, '#2912262c');
    plane.addColorStop(0.78, '#0b0c192e');
    plane.addColorStop(1, '#060c23e0');
    c.fillStyle = plane;
    c.fillRect(x - 11, a, 88, length);
    for (let v of [a + 8, b - 4])
      if (region === 7) newel(x + 19, v + 11, 7, 51);
      else pic('detail8', x + 23, v + 12, 61, 42, side > 0);
  }
}
function galleryCurb(a, b, y, width) {
  const length = b - a,
    n = Math.ceil(length / 133),
    step = length / n;
  c.save();
  c.translate(a, y);
  c.rotate(-PI / 2);
  for (let i = 0; i < n; i++) pic('detail3', 0, (i + 1) * step + 1, width, step + 3);
  c.fillStyle = '#17122972';
  c.fillRect(-width * 0.5, 0, width, length);
  c.restore();
}
