'use strict';
// Each sheet is two rows of complete drawings. Anchor the uniform by the
// boots, so a lifted knee or a flying cape doesn't shift the contact point.
// Values are in the 376px source grid, except for the large cinematic poses.
const officerSheets = {
  watch: { feet: 363, pivot: 186, body: 352 },
  speech: { feet: 361, pivot: 204, body: 350 },
  march: { feet: [352, 352, 352, 351, 353, 355, 355, 355], pivot: 158, body: 339, reverse: true },
  order: { feet: 360, pivot: 207, body: 350 },
  fire: { feet: 361, pivot: [210, 206, 200, 200, 206, 201], body: 350 },
  stagger: { feet: 359, pivot: 204, body: 348 },
  fall: { feet: 359, pivot: [205, 201, 185, 185, 185, 185], body: 346 },
  pose: { feet: [504, 504, 504, 501, 501, 501], pivot: [248, 207, 201, 242, 229, 248], body: 492 },
};
function whiskersSprite(clip, index, x, y, h, facing) {
  const sheet = officerSheets[clip];
  const pic = art[clip === 'pose' ? 'whiskers' : 'whiskers-' + clip];
  const cols = clip === 'march' ? 4 : 3;
  const side = pic.width / cols,
    scale = h / sheet.body;
  const anchor = (field) => sheet[field][index] ?? sheet[field];
  const flip = sheet.reverse ? -facing : facing;
  c.save();
  c.translate(x, y);
  c.scale(scale * flip, scale);
  c.drawImage(
    pic,
    (index % cols) * side,
    floor(index / cols) * side,
    side,
    side,
    -anchor('pivot'),
    -anchor('feet'),
    side,
    side,
  );
  c.restore();
}
function watchFrame(t) {
  const v = mod(t, 2.52);
  return v < 0.56 ? 0 : v < 0.95 ? 1 : v < 1.28 ? 2 : v < 1.39 ? 3 : v < 1.82 ? 4 : v < 2.12 ? 5 : 0;
}
const chargeOf = (op) => clamp(1 - op.timer / barrageWind(op.phase), 0, 1);
function officerFrame(op, t) {
  const b = op.boss;
  if (!b.hp) return ['fall', 0];
  if (b.stun > 0 && op.discharge && op.time - op.discharge.at < op.stagger) {
    const u = (op.time - op.discharge.at) / op.stagger;
    return ['stagger', u < 0.1 ? 0 : u < 0.2 ? 1 : u < 0.33 ? 2 : u < 0.66 ? 3 : u < 0.87 ? 4 : 5];
  }
  if (op.targets.length) {
    const u = chargeOf(op);
    if (op.timer < 0.062) return ['fire', 1];
    if (op.timer < 0.12) return ['fire', 0];
    return ['order', min(5, floor(u * 8))];
  }
  const release = op.fireTime == null ? Infinity : op.time - op.fireTime;
  if (release < 0.39) return ['fire', release < 0.12 ? 2 : release < 0.21 ? 3 : release < 0.3 ? 4 : 5];
  if (b.walk) return ['march', floor(b.step) % 8];
  if (b.hurt > 0) return ['stagger', 0];
  return ['watch', watchFrame(t)];
}

// Floor warnings are in world space. They stop at cover and stay locked
// on the painted lines through the last frame of the baton swing.
function barrageLanes(op) {
  if (!op.targets.length) return;
  const u = chargeOf(op);
  c.save();
  c.translate(op.boss.x, op.boss.y * D);
  c.scale(1, D);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const penumbra = c.createLinearGradient(0, -19, 0, 19);
  penumbra.addColorStop(0, '#e0183115');
  penumbra.addColorStop(0.5, '#fc163eb0');
  penumbra.addColorStop(1, '#e0183115');
  for (const [i, a] of op.targets.entries()) {
    const r = op.reach[i];
    if (r < 32) continue;
    c.save();
    c.rotate(a);
    c.globalAlpha = 0.7 + 0.3 * u;
    c.fillStyle = penumbra;
    c.fillRect(15, -19, r - 15, 38);
    const end = 16 + (r - 16) * u;
    line(16, 0, r, 0, '#470d25bc', 7);
    line(16, 0, r, 0, '#ff645a', 3.6);
    line(16, 0, end, 0, '#ffeb9e', 2.2);
    // Spaced chevrons on the live lane show the direction of travel.
    for (let offset = 42 + u * 94; offset < r - 9; offset += 94) {
      c.save();
      c.translate(offset, 0);
      pen('M-9 -9L6 0L-9 9L-5 0Z', offset < end ? '#ffefa5' : '#ff8671', '#761d32', 1.6);
      c.restore();
    }
    if (r === barrageRange) {
      c.translate(r, 0);
      pen('M-10 -8L3 0L-10 8', null, '#ffdda1', 3);
    }
    c.restore();
  }
  c.restore();
}
function commandBolt(b) {
  const u = clamp(hypot(b.x - b.sx, b.y - b.sy) / 54, 0, 1);
  c.save();
  c.translate(b.x, b.y * D);
  oval(0, 0, 9, 4, '#4a071ca8');
  c.translate(0, -16);
  c.rotate(atan2(D * sin(b.a), cos(b.a)));
  glow(0, 0, 25, '255,59,13', 0.68);
  pen('M-42 0L-4 -7Q12 0 -4 7Z', '#ff431b', '#77172c', 1.8);
  oval(0, 0, 7, 6, '#fff4bd', '#ffb852', 2.5);
  line(-26 * u, 0, 2, 0, '#fff2a6', 2.5);
  c.restore();
  return true;
}
function commandMark(h, u) {
  const spark = h.kind === 'spark',
    r = h.r;
  // The outside is the damage radius. The inner disc and rim both fill
  // towards it, making the countdown legible even with sound turned off.
  const tint = spark ? '#c596ff' : '#ff634f',
    dark = spark ? '#411651' : '#6f1429';
  c.save();
  c.translate(h.x, h.y * D);
  c.scale(1, D);
  oval(0, 0, r, r, dark + '90', dark, 7);
  oval(0, 0, r, r, null, tint, 3);
  c.globalAlpha = 0.25 + 0.34 * u;
  oval(0, 0, max(1, u * r), max(1, u * r), tint);
  c.globalAlpha = 1;
  c.beginPath();
  c.arc(0, 0, r - 3, -PI / 2, TAU * u - PI / 2);
  c.strokeStyle = '#fff3c0';
  c.lineWidth = 4;
  c.stroke();
  c.save();
  for (let i = 0; i < 4; i++) {
    c.rotate(PI * 0.5);
    const y = -r;
    line(0, y - 7, 0, y + 10, dark, 6);
    line(0, y - 6, 0, y + 8, '#fff1c7', 2.8);
  }
  c.restore();
  c.scale(1, 1 / D);
  if (spark) pen('M-1 -19L-13 3H-2L-8 20L14 -6H3L10 -19Z', '#fff5d8', dark, 2.7);
  else {
    oval(0, 2, 12, 12, dark, '#ffecc7', 2.3);
    thread(1, -10, -4, -21, 10, -16, '#fff0ba', 2.3);
    oval(10, -16, 3, 3, '#ffca4e');
  }
  c.restore();
}

function relayFeed(op, t) {
  const r = op.relay,
    b = op.boss;
  const x = r.x,
    y = r.y * D - 44;
  const dx = b.x - x,
    dy = b.y * D - 70 - y,
    d = hypot(dx, dy);
  if (d < 115) return;
  c.save();
  c.translate(x, y);
  c.rotate(atan2(dy, dx));
  // Current runs from the generator into the nearest side of the ward.
  const length = d - 81;
  const rise = min(32, length * 0.235);
  thread(0, 0, length * 0.5, -rise, length, 0, '#031c38cc', 7);
  thread(0, 0, length * 0.5, -rise, length, 0, '#147fabae', 5);
  thread(0, 0, length * 0.5, -rise, length, 0, '#81eeff', 1.8);
  const count = Math.ceil(length / 72);
  for (let i = 0; i < count; i++) {
    const k = (i + mod((t * 150) / length, 1)) / count;
    const xx = length * k,
      yy = -2 * rise * k * (1 - k);
    c.save();
    c.translate(xx, yy);
    c.rotate(atan2(2 * rise * (2 * k - 1), length));
    glow(0, 0, 15, '46,237,255', 0.72);
    pen('M-8 0L0 -3L8 0L0 3Z', '#e1fffb', null);
    c.restore();
  }
  c.restore();
}
function relayStation(op, t) {
  const r = op.relay;
  c.save();
  c.translate(r.x, r.y * D);
  const near = teamDistance(r) < 92;
  oval(0, 0, 50, 15, '#06121ce3', '#08273d', 5);
  oval(0, 0, 51, 16, null, near ? '#ffeb9f' : '#72ebff', 2.5);
  glow(0, -22, 84, '51,198,255', 0.39);
  pic('relay', 0, 6, 84);
  const charge = 0.54 + 0.24 * sin(t * 5);
  glow(-2, -44, 29, '73,255,253', charge);
  glow(-2, -44, 14, '199,255,255', charge);
  c.restore();
}
function relayTag(op) {
  const r = op.relay,
    lit = teamDistance(r) < 92;
  c.save();
  const scale = clamp(1 / cam.z, 0.88, 1.55);
  const screenX = W / 2 + (r.x - cam.x) * cam.z;
  if (screenX < 8 || screenX > W - 8) {
    c.restore();
    return;
  }
  const dx = (clamp(screenX, 56, W - 56) - screenX) / cam.z;
  c.translate(r.x + dx, r.y * D - 84 - 19 * scale);
  c.scale(scale, scale);
  const color = lit ? '#ffe297' : '#94f5ff';
  pen(
    'M-43 -13H43Q50 -13 50 -5V6Q50 13 43 13H7L0 20L-7 13H-43Q-50 13 -50 6V-5Q-50 -13 -43 -13Z',
    lit ? '#4e2811' : '#071b2c',
    color,
    1.6,
  );
  pen('M-30 -9L-39 1H-33L-36 9L-25 -2H-31L-28 -9Z', color, null);
  c.fillStyle = lit ? '#ffefbb' : '#e0faff';
  c.font = 'bold 14px system-ui';
  c.textAlign = 'center';
  c.fillText('Relay ' + op.phase, 9, 5);
  c.restore();
}
function shieldCrest() {
  pen('M0 -14Q7 -8 16 -8L15 2Q13 12 0 18Q-13 12 -15 2L-16 -8Q-7 -8 0 -14Z', '#063456', '#9af6ff', 2);
  pen('M0 -10L11 -5Q12 7 0 13Z', '#1c9aac', null);
  pen('M1 -8L-6 2H-1L-4 10L7 -2H2L5 -8Z', '#e8ffff', null);
}
function energyWard(op, t) {
  const up = !!op.relay;
  const collapse = op.discharge ? (op.time - op.discharge.at) / 0.47 : 1;
  if (!up && collapse >= 1) return;
  c.save();
  c.translate(op.boss.x, op.boss.y * D - 73);
  const pulse = sin(t * 3) * 0.5 + 0.5;
  const block = op.blocked == null ? 0 : clamp(1 - (op.time - op.blocked) / 0.21, 0, 1);
  const appear = steady((op.time - op.raised) / 0.32);
  const scale = up ? 0.83 + 0.17 * appear : 1 + 0.2 * collapse;
  c.scale(scale, scale * 1.11);
  c.globalAlpha = up ? appear : 1 - collapse;
  if (up) {
    const rim = c.createRadialGradient(0, 0, 28, 0, 0, 88);
    rim.addColorStop(0, '#31caff00');
    rim.addColorStop(0.66, '#20a2eb06');
    rim.addColorStop(0.87, '#228ee631');
    rim.addColorStop(1, block > 0.35 ? '#9efdffe8' : '#39d4f980');
    oval(0, 0, 88, 88, rim, '#002542db', 5.2);
    oval(0, 0, 88, 88, null, '#8eefff', 2.1 + block * 2);
    for (const a of [-2.72, 0.39]) {
      c.beginPath();
      c.arc(0, 0, 82, a, a + 0.55);
      c.strokeStyle = '#c5f8ffaa';
      c.lineWidth = 2.4;
      c.stroke();
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = i * PI * 0.25 + t * 0.13;
    c.save();
    c.rotate(a);
    c.translate(up ? 0 : collapse * 33, up ? 0 : collapse * i * 2);
    c.beginPath();
    c.arc(0, 0, 92, -0.255, 0.255);
    c.strokeStyle = up ? '#84dffca1' : '#dfffff';
    c.lineWidth = 1.8 + block;
    c.stroke();
    c.translate(88, 0);
    c.rotate((up ? 0 : collapse) * i * 0.81);
    const k = 0.83 + 0.28 * pulse + block * 0.33;
    c.scale(k, k);
    pen('M-4 0L0 -7L4 0L0 7Z', '#d6ffff', '#187cad', 1.2);
    c.restore();
  }
  if (up) {
    c.translate(0, -88);
    c.scale(1, 0.91);
    shieldCrest();
  }
  c.restore();
}
function officerArt(op, t) {
  const b = op.boss;
  const [clip, index] = officerFrame(op, t);
  c.save();
  c.translate(b.x, b.y * D);
  oval(0, 0, 58, 17, '#210e1bd4', op.relay ? '#4eceea' : '#fc6345', 2);
  if (op.relay) glow(0, -80, 107, '29,210,255', 0.35, 1.15);
  if (b.hurt) glow(0, -60, 102, '255,94,61', 0.64);
  if (!op.relay && op.phase === 3) glow(0, -50, 108, '246,59,28', 0.24 + 0.06 * sin(t * 4));
  whiskersSprite(clip, index, 0, 0, 151, b.facing);
  if (clip === 'order' || (clip === 'fire' && index < 4)) {
    // Socket coordinates on each drawing. The charge follows the ruby.
    const point = (
      clip === 'order'
        ? [
            [171, 425],
            [68, 287],
            [61, 181],
            [146, 120],
            [155, 78],
            [177, 22],
          ]
        : [
            [181, 33],
            [323, 239],
            [466, 239],
            [466, 242],
          ]
    )[index];
    const pivot = officerSheets[clip].pivot;
    const x = ((((point[0] * 376) / 512 - (pivot[index] ?? pivot)) * 151) / 350) * b.facing;
    const y = (point[1] - 490) * 0.317;
    const power = clip === 'order' ? chargeOf(op) : 1;
    glow(x, y, 14 + power * 27, '255,62,30', 0.92);
    glow(x, y, 6 + power * 8, '255,230,123', 0.98);
    oval(x, y, 2 + power * 1.6, 2 + power * 1.6, '#fffcc4');
  }
  c.restore();
  energyWard(op, t);
}

function officerDialogue(t, b, q) {
  const x = 1040,
    y = 736;
  oval(x, y, 181, 25, '#1d121b77');
  if (b.action === 'flash' || (b.action === 'alarm' && q > 0.68)) {
    const i = b.action === 'flash' ? 5 : min(5, floor((q - 0.68) * 25));
    return whiskersSprite('order', i, x, y, 508, -1);
  }
  if (b.who !== 'General') {
    return whiskersSprite('watch', watchFrame(t), x, y, 508, -1);
  }
  const part = clamp((q - 0.055) / 0.845, 0, 1);
  const phrase = b.text.toLowerCase();
  const offset = floor(part * phrase.length);
  const mark = phrase.charAt(offset);
  const shape =
    part === 1 && b.action === 'wait'
      ? 5
      : !part || !mark || /[mpb\s.,!?]/.test(mark)
        ? 0
        : /[ou]/.test(mark)
          ? 4
          : /[a]/.test(mark)
            ? 3
            : /[eis]/.test(mark)
              ? 2
              : 1;
  whiskersSprite('speech', shape, x, y, 508, -1);
}
