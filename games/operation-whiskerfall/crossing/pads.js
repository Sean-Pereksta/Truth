'use strict';
// Standard Gamepad button order. The same binding drives both the action
// and its prompt. Device settings live independently of campaign saves.
const buttonActions = [
  'use',
  'dash',
  'reload',
  'swap',
  'heal',
  'skill',
  'special',
  'attack',
  'map',
  'pause',
  'run',
  'lock',
  'bag',
  'journal',
  'one',
  'two',
];
const actionNames = {
  use: 'Interact / revive',
  dash: 'Dodge',
  reload: 'Reload',
  swap: 'Swap weapon',
  heal: 'Medkit',
  skill: 'Gadget',
  special: 'Special',
  attack: 'Attack / charge',
  map: 'Map',
  pause: 'Pause',
  run: 'Sprint',
  lock: 'Target lock',
  bag: 'Inventory',
  journal: 'Journal',
  one: 'Weapon 1',
  two: 'Weapon 2',
};
const padLabels = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS', '↑', '↓', '←', '→'],
  ps: ['×', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', '↑', '↓', '←', '→'],
  switch: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'LS', 'RS', '↑', '↓', '←', '→'],
};
const legendNames = { auto: 'Auto', xbox: 'Xbox', ps: 'PlayStation', switch: 'Nintendo' };
const padStore = 'whiskerfall.crossing.controls.1';
const reserveCommands = ['special', 'skill', 'swap', 'one', 'two', 'lock', 'reload'];
const reserveBinding = (i) => binding(i, 'run') + ' + ' + binding(i, controls.profiles[i].reserve);
const reserveHint = (i) => (seats[i].using ? reserveBinding(i) : i ? 'O' : 'V');
const defaultPad = () => ({
  reserve: 'special',
  bindings: [...buttonActions],
  glyphs: 'auto',
  deadzone: 0.18,
  swap: false,
  assist: true,
});
function loadControllers() {
  let raw, old;
  try {
    raw = JSON.parse(localStorage.getItem(padStore));
    old = JSON.parse(localStorage.getItem('whiskerfall.padProfiles'));
  } catch {}
  const profiles = [0, 1].map((i) => {
    const p = defaultPad(),
      saved = raw?.profiles?.[i] || old?.[i];
    if (!saved) return p;
    const b = saved.bindings;
    if (Array.isArray(b) && b.length === 16 && b[9] === 'pause' && buttonActions.every((a) => b.includes(a)))
      p.bindings = b;
    if (typeof saved.glyphs === 'string' && Object.hasOwn(legendNames, saved.glyphs)) p.glyphs = saved.glyphs;
    if (Number.isFinite(saved.deadzone)) p.deadzone = clamp(saved.deadzone, 0.05, 0.45);
    p.swap = saved.swap === true || saved.sticks === 'swap';
    if (typeof saved.assist === 'boolean') p.assist = saved.assist;
    if (reserveCommands.includes(saved.reserve)) p.reserve = saved.reserve;
    return p;
  });
  return { profiles, single: raw?.single === 0 ? 0 : 1 };
}
const controls = loadControllers();
const seats = [0, 1].map((index) => ({
  index,
  device: null,
  deviceId: '',
  using: false,
  buttons: [],
  left: { x: 0, y: 0 },
  right: { x: 0, y: 0 },
  repeatDir: -1,
  repeatAt: 0,
  attack: false,
}));
let configScout = 0,
  captureAction = '',
  testButtons = false,
  activeInput = -1,
  pairedBefore = false,
  disconnected = -1,
  deviceOrder = '',
  lastHudHints = '',
  lastPanelHints = '';
const buttonIndex = (index, action) => controls.profiles[index].bindings.indexOf(action);
function padStyle(i) {
  const style = controls.profiles[i].glyphs;
  if (style !== 'auto') return style;
  const id = seats[i].deviceId;
  return /dualshock|dualsense|playstation|054c|sony/i.test(id)
    ? 'ps'
    : /nintendo|switch pro|joy-con|057e/i.test(id)
      ? 'switch'
      : 'xbox';
}
const glyph = (i, n) => padLabels[padStyle(i)][n];
const binding = (i, action) => glyph(i, buttonIndex(i, action));
const hint = (i, action, fallback) => (seats[i].using ? binding(i, action) : fallback);
const padDown = (i, action) => !!seats[i].buttons[buttonIndex(i, action)];
function saveControllers() {
  try {
    localStorage.setItem(padStore, JSON.stringify(controls));
  } catch {
    toast('Controller settings will last for this session.');
  }
  lastHudHints = lastPanelHints = '';
}
function bindButton(i, action, n) {
  const map = controls.profiles[i].bindings,
    old = map.indexOf(action);
  if (n < 0 || n >= 16 || old < 0 || old === 9 || n === 9) return;
  [map[n], map[old]] = [map[old], map[n]];
  saveControllers();
}
// Smooth radial dead zones retain a full diagonal and let a light touch
// move a scout slowly without snapping back and forth near the threshold.
function radial(axes, offset, zone) {
  const x = Number(axes[offset]) || 0,
    y = Number(axes[offset + 1]) || 0,
    len = hypot(x, y);
  if (!Number.isFinite(len) || len <= zone) return { x: 0, y: 0 };
  const scale = clamp((len - zone) / (1 - zone), 0, 1) / len;
  return { x: x * scale, y: y * scale };
}
const aimingStick = (i) => (controls.profiles[i].swap ? seats[i].left : seats[i].right);
const movingStick = (i) => (controls.profiles[i].swap ? seats[i].right : seats[i].left);
function controllerAim(player) {
  const n = Number(player !== S),
    seat = seats[n];
  if (!seat.using) return null;
  const r = aimingStick(n);
  if (hypot(r.x, r.y) < 0.062) return null;
  return atan2(r.y / D, r.x);
}
function lockedEnemy(player) {
  const m = motionOf(player),
    f = m.locked;
  if (!f) return;
  const leash = (f.boss || f.director) && f.aggro ? pursuit.gap : 935;
  if (!player.hp || !f.hp || !foes.includes(f) || dist(player, f) > leash || f.vanish) {
    m.locked = null;
    return;
  }
  return f;
}
function toggleLock(p) {
  const m = motionOf(p);
  if (lockedEnemy(p)) {
    m.locked = null;
    word(p, 'Target released');
    return;
  }
  const a = controllerAim(p);
  const pool = foes.filter((f) => f.hp > 0 && !f.vanish && dist(p, f) < 875 && clearLine(p, f));
  const weight = (f) => dist(p, f) + (a == null ? (f.boss ? -330 : 0) : abs(turn(a, angle(p, f))) * 500);
  m.locked = pool.sort((a, b) => weight(a) - weight(b))[0];
  if (m.locked) {
    m.aim = angle(p, m.locked);
    tone('click');
  } else word(p, 'No target in sight');
}
function paintLock(p) {
  const f = lockedEnemy(p);
  if (!f) return;
  const nyx = p === S;
  const x = f.x + (mate() ? (nyx ? -18 : 18) : 0),
    y = f.y * D - enemyHeight(f) - (f.boss ? 20 : 46) + sin(S.seconds * 5) * 2;
  c.save();
  c.translate(x, y);
  c.beginPath();
  c.moveTo(-10, -6);
  c.lineTo(0, -3);
  c.lineTo(10, -6);
  c.lineTo(0, 6);
  c.closePath();
  c.lineWidth = 3;
  c.strokeStyle = '#131324';
  c.stroke();
  c.fillStyle = nyx ? '#71fff5' : '#ffb3be';
  c.fill();
  if (mate()) label(nyx ? '1' : '2', 0, -8, c.fillStyle, 12);
  c.restore();
}
function useInput(i, pad) {
  if (pad && i === 0) mouse = null;
  const s = seats[i];
  if (pad === s.using && activeInput === (pad ? i : -1)) return;
  s.using = pad;
  activeInput = pad ? i : -1;
  if (!pad) motionOf(i ? S.second : S).locked = null;
  if (menu) menuHints();
}
function dropInputs(i) {
  const s = seats[i];
  s.buttons = [];
  s.repeatDir = -1;
  s.left = { x: 0, y: 0 };
  s.right = { x: 0, y: 0 };
  const m = i ? secondBody : P;
  if (s.attack) {
    if (i) secondHeld = false;
    else held = false;
    m.charge = m.buffer = m.burst = 0;
  }
  m.locked = null;
  s.attack = false;
  if (i) secondStick = { x: 0, y: 0 };
  else padAxis = { x: 0, y: 0 };
}
function gameDevices() {
  try {
    return Array.from(navigator.getGamepads?.() || [], (pad, n) =>
      pad && pad.connected !== false && pad.axes?.length >= 4 && pad.buttons?.length >= 16
        ? { id: pad.id || '', slot: pad.index ?? n, pad }
        : null,
    ).filter(Boolean);
  } catch {
    return [];
  }
}
// Retain a pad's scout when the other pad disappears. Array filtering
// alone would silently give Pearl control of Nyx on reconnect.
function assignDevices(devices, paired) {
  const change = paired !== pairedBefore;
  const previousBySlot = new Map(seats.map((s) => [s.device, s.buttons]));
  const list = [null, null];
  if (!change && paired) {
    for (const s of seats)
      list[s.index] = devices.find((d) => d.slot === s.device && d.id === s.deviceId) || null;
  }
  if (!paired) {
    list[0] = devices.find((d) => d.slot === seats[0].device) || devices[0] || null;
    list[1] = devices.find((d) => d !== list[0]) || null;
  } else if (devices.length === 1 && !list.some(Boolean)) list[controls.single] = devices[0];
  else for (const d of devices) if (!list.includes(d) && list.includes(null)) list[list.indexOf(null)] = d;
  for (const s of seats) {
    const i = s.index,
      d = list[i],
      lost = s.device !== null && !devices.some((v) => v.slot === s.device && v.id === s.deviceId);
    if ((d?.slot ?? null) === s.device && d?.id === s.deviceId && !change) continue;
    if (lost && s.using && !change && (paired || !i) && !victory) {
      disconnected = i;
      if (captureAction && i === configScout) captureAction = '';
      if (i === configScout) testButtons = false;
      if (atlasCursor) setPinCursor(false);
      if (!menu) show('pause');
    }
    const previous = previousBySlot.get(d?.slot);
    dropInputs(i);
    s.device = d?.slot ?? null;
    s.deviceId = d?.id || '';
    s.using = !!d && (paired || !i);
    if ((change || lost) && previous) s.buttons = previous;
    if (s.using) {
      activeInput = i;
      if (!i) mouse = null;
    }
    if (!d && activeInput === i) activeInput = -1;
  }
  pairedBefore = paired;
  lastHudHints = lastPanelHints = '';
  if (menu === 'controls') refresh(true);
  else if (menu) menuHints();
  return list;
}
function processField(s, pressed) {
  const i = s.index,
    p = i ? S.second : S,
    profile = controls.profiles[i];
  if (!p) return;
  const axis = movingStick(i);
  if (i) secondStick = axis;
  else padAxis = axis;
  // Release belongs to the seat that pressed attack. Never clear the
  // other scout's mouse button or a keyboard-only charge on a pad edge.
  if (s.attack && !padDown(i, 'attack')) {
    s.attack = false;
    if (i) secondHeld = false;
    else held = false;
  }
  for (let n = 0; n < 16; ++n) {
    if (!pressed(n)) continue;
    const action = profile.bindings[n];
    if (action === 'run') continue;
    if (action === profile.reserve && padDown(i, 'run') && p.rpg.reserve) {
      if (i) otherAction('reserve');
      else act('reserve');
      continue;
    }
    if (action === 'attack') s.attack = true;
    if (action === 'lock') {
      if (!victory && p.hp) toggleLock(p);
      continue;
    }
    if (i) otherAction(action);
    else act(action);
    if (menu) break;
  }
}

function chooseDirection(s, press) {
  const x = s.left.x,
    y = s.left.y;
  // A D-pad shortcut that opened this menu may still be held.
  if (s.waitNeutral) {
    s.waitNeutral = s.buttons.slice(12, 16).some(Boolean) || hypot(x, y) > 0.41;
    if (s.waitNeutral) return -1;
  }
  let dir = s.buttons.slice(12, 16).findIndex(Boolean);
  if (dir < 0 && max(abs(x), abs(y)) > 0.48) dir = abs(x) > abs(y) ? (x < 0 ? 2 : 3) : y < 0 ? 0 : 1;
  if (dir < 0) {
    s.repeatDir = -1;
    return -1;
  }
  const now = performance.now(),
    fresh = dir !== s.repeatDir || press(12 + dir);
  if (fresh || now >= s.repeatAt) {
    s.repeatDir = dir;
    s.repeatAt = now + (fresh ? 320 : 115);
    return dir;
  }
  return -1;
}
function previewFocusedItem(el) {
  if (!el?.matches('.grid .pick,.orderTile')) return;
  const id = el.dataset.do.split(':')[1];
  if (id === focusItem) return;
  confirmId = '';
  focusItem = id;
  for (const b of panel.querySelectorAll('.kit .pick'))
    b.classList.toggle('selected', b.dataset.do === 'pick:' + id);
  const detail = panel.querySelector('.detail');
  if (!detail) return;
  if (el.matches('.orderTile')) {
    panel.querySelector('.orderTile.active')?.classList.remove('active');
    el.classList.add('active');
    studyOrder = id;
    detail.innerHTML = abilityDetails(orders[id], currentScout());
  } else {
    panel.querySelector('.grid .selected')?.classList.remove('selected');
    el.classList.add('selected');
    detail.innerHTML = details(items[id]);
  }
  detail.scrollTop = 0;
}
function focusControl(el) {
  if (!el || el.disabled) return;
  previewFocusedItem(el);
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function menuBumper(delta) {
  if (onCover(menu)) {
    coverBumper(delta);
    return;
  }
  if (menu === 'controls') {
    selectPadConfig(1 - configScout);
    return;
  }
  if (menu === 'journal') {
    menuAct('bookTab:' + mod(journal.tab + delta, bookTabs.length));
    return;
  }
  if (menu === 'map') {
    menuAct('region:' + mod(pageRegion + delta, zones.length));
    return;
  }
  const tabs = [...panel.querySelectorAll('nav [data-do]')];
  if (!tabs.length) return;
  const current = tabs.findIndex((b) => b.classList.contains('selected'));
  tabs[mod(current + delta, tabs.length)].click();
  focusControl(
    panel.querySelector(
      '.grid .pick.selected,.orderTile.active,.trophyTabs .selected,.cards button:not(:disabled)',
    ) || panel.querySelector('nav .selected'),
  );
}
function menuConfirm() {
  const el = document.activeElement;
  if (!panel.contains(el)) {
    focusControl(
      panel.querySelector('button.primary:not(:disabled), button.selected') || panel.querySelector('button'),
    );
    return;
  }
  if (el.tagName === 'SELECT') {
    el.selectedIndex = mod(el.selectedIndex + 1, el.options.length);
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  if (el.id === 'gearQuery') {
    focusControl(panel.querySelector('.grid button'));
    return;
  }
  const item = el.matches('.grid .pick,.orderTile');
  const command = el.dataset.do;
  if (el.matches('button,a,summary')) el.click();
  if (item) {
    const action =
      panel.querySelector('.detail button.primary:not(:disabled)') ||
      panel.querySelector('.detail button:not(:disabled)');
    // A selects an item, then hands focus to its action. A second release
    // and press is required for equip, purchase or upgrade.
    if (action && !action.matches('.warn')) focusControl(action);
    else
      focusControl(
        [...panel.querySelectorAll('.grid .pick,.orderTile')].find((b) => b.dataset.do === command),
      );
  }
}
function processMenu(s, pressed, old) {
  if (menu === 'cinema') return reelPad(s, pressed);
  const b = s.buttons,
    i = s.index;
  if (isCharacterPage(menu) && (pressed(6) || pressed(7))) {
    menuAct(characterPages[mod(characterPages.indexOf(menu) + (pressed(6) ? -1 : 1), 3)]);
    return;
  }
  if (menu === 'controls' && (captureAction || testButtons)) {
    if (pressed(9)) {
      captureAction = '';
      testButtons = false;
      refresh(true);
      return;
    }
    if (i === configScout && captureAction) {
      const n = b.findIndex((_, n) => pressed(n));
      if (n !== -1) {
        const cmd = captureAction;
        captureAction = '';
        bindButton(i, cmd, n);
        refresh(true);
        focusControl(panel.querySelector('[data-do="bind:' + cmd + '"]'));
      }
    }
    return;
  }
  if (menu === 'minnow' && (visit?.scene === 'room' || visit?.scene === 'darts')) {
    if (i === activeInput) controlInn(s, b, pressed, old);
    return;
  }
  if (menu === 'map' || menu === 'journal') {
    if (atlasCursor) {
      if (i === activeInput) movePin(s, pressed);
      return;
    }
    if (pressed(2)) {
      setPinCursor(true);
      return;
    }
    if (pressed(3) && S.mark) {
      menuAct('unmark');
      return;
    }
  }
  if (pressed(1) || pressed(9)) {
    menuAct('close');
    return;
  }
  if (pressed(0)) {
    menuConfirm();
    return;
  }
  if (pressed(4) || pressed(5)) {
    menuBumper(pressed(4) ? -1 : 1);
    return;
  }
  if (pressed(2) && menu === 'pause') {
    menuAct('controllers');
    return;
  }
  if (pressed(2) && (menu === 'forge' || menu === 'bag' || menu === 'shop' || menu === 'growth')) {
    const el =
      panel.querySelector('.grid .pick.selected,.orderTile.active') ||
      panel.querySelector('.grid button,.orderTile');
    focusControl(el);
    return;
  }
  if (pressed(3) && mate() && ['bag', 'growth', 'shop', 'forge'].includes(menu)) {
    menuAct('otherScout');
    return;
  }
  const dir = chooseDirection(s, pressed);
  if (dir !== -1) menuMove(dir);
  if (abs(s.right.y) > 0.1) {
    const panelBody =
      document.activeElement?.closest('.scroll,.detail,.book') ||
      panel.querySelector('.detail,.book,.scroll');
    if (panelBody) panelBody.scrollTop += s.right.y * 13;
  }
}
function gamepad() {
  const devices = gameDevices();
  const paired = !!mate();
  const stamp = devices.map((d) => d.slot + '/' + d.id).join('|');
  if (stamp !== deviceOrder || paired !== pairedBefore) {
    deviceOrder = stamp;
    assignDevices(devices, paired);
  }
  const startedIn = menu;
  for (const s of seats) {
    const i = s.index,
      device = devices.find((d) => d.slot === s.device);
    if (!device) continue;
    const pad = device.pad,
      profile = controls.profiles[i],
      old = s.buttons;
    // Hysteresis keeps analog triggers from double-firing near the threshold.
    const b = Array.from({ length: 16 }, (_, n) => {
      const v = pad.buttons[n];
      return !!v?.pressed || (v?.value || 0) > (old[n] ? 0.16 : 0.32);
    });
    const wasTilted = hypot(s.left.x, s.left.y) > 0.075 || hypot(s.right.x, s.right.y) > 0.075;
    s.buttons = b;
    s.left = radial(pad.axes, 0, profile.deadzone);
    s.right = radial(pad.axes, 2, profile.deadzone);
    const pressed = (n) => b[n] && !old[n];
    const tapped = b.some((_, n) => pressed(n));
    const tilted = hypot(s.left.x, s.left.y) > 0.075 || hypot(s.right.x, s.right.y) > 0.075;
    // A co-op partner may still be running or aiming when you open a panel.
    // Only a fresh tilt or press transfers menu focus to the other pad.
    const live = tapped || (tilted && (!menu || !wasTilted || activeInput === i));
    if (i === 1 && !paired && activeSlot >= 0 && menu !== 'controls') {
      if (!menu && pressed(9) && togglePartner()) {
        s.using = true;
        activeInput = 1;
      }
      continue;
    }
    if (startedIn !== menu) continue;
    if (live) {
      useInput(i, true);
      if ((!music || scoreSuspended) && document.hasFocus()) sound();
    }
    if (menu && activeInput !== i) {
      s.repeatDir = -1;
      if (!tilted && !b.slice(12, 16).some(Boolean)) s.waitNeutral = false;
      continue;
    }
    if (menu) processMenu(s, pressed, old);
    else processField(s, pressed);
  }
  if (menu === 'controls') paintController();
  if (menu) menuHints();
  reflectButtons();
}

// World-space cursor. Use the same projection as the inked atlas, including
// its 9 district boundaries. The first press only enters placement mode.
let atlasCursor = null;
function setPinCursor(active) {
  if (active) {
    localAtlas = streetRegion = false;
    if (menu === 'journal' && !$('atlas')) show('map');
  }
  atlasCursor = active
    ? { ...groundPoint(S.mark || zones[pageRegion]), stamp: performance.now(), region: pageRegion }
    : null;
  const cv = $('atlas');
  if (!cv) return;
  cv.classList.toggle('placing', active);
  if (active) cv.scrollIntoView({ block: 'nearest' });
  drawPinCursor(cv);
  lastPanelHints = '';
  menuHints();
}
function drawPinCursor(cv) {
  const g = cv.getContext('2d'),
    w = cv.width,
    h = cv.height;
  if (!atlasCursor?.base) {
    radar(g, w, h, true);
    if (!atlasCursor) return;
    const base = document.createElement('canvas');
    base.width = w;
    base.height = h;
    base.getContext('2d').drawImage(cv, 0, 0);
    atlasCursor.base = base;
  }
  const p = atlasCursor;
  g.drawImage(p.base, 0, 0);
  g.save();
  g.translate((1 + p.x / WX) * w * 0.5, (1 + p.y / WY) * h * 0.5);
  g.beginPath();
  g.arc(0, 0, 18, 0, TAU);
  for (let n = 0; n < 4; n++) {
    g.moveTo(0, -10);
    g.lineTo(0, -32);
    g.rotate(PI * 0.5);
  }
  g.lineWidth = 8;
  g.strokeStyle = '#07162a';
  g.stroke();
  g.lineWidth = 4;
  g.strokeStyle = '#fff093';
  g.stroke();
  g.beginPath();
  g.arc(0, 0, 5, 0, TAU);
  g.fillStyle = '#fb402e';
  g.fill();
  g.restore();
}
function movePin(s, pressed) {
  if (pressed(1) || pressed(2) || pressed(9)) {
    setPinCursor(false);
    return;
  }
  const pos = atlasCursor,
    now = performance.now();
  if (pressed(0)) {
    S.mark = { x: round(pos.x), y: round(pos.y), name: 'Waypoint' };
    pageRegion = zone(pos.x, pos.y);
    atlasCursor = null;
    save();
    refresh();
    return;
  }
  if (pressed(4) || pressed(5)) {
    pageRegion = mod(pageRegion + (pressed(4) ? -1 : 1), zones.length);
    refresh();
    setPinCursor(true);
    Object.assign(atlasCursor, groundPoint(zones[pageRegion]));
    drawPinCursor($('atlas'));
    return;
  }
  const b = s.buttons,
    t = clamp((now - pos.stamp) / 1000, 1 / 120, 0.05);
  pos.stamp = now;
  const x = s.left.x * 3820 + (+b[15] - b[14]) * 1080,
    y = s.left.y * 3820 + (+b[13] - b[12]) * 1080;
  if (x || y) {
    pos.x = clamp(pos.x + t * x, -WX + 10, WX - 10);
    pos.y = clamp(pos.y + t * y, -WY + 10, WY - 10);
    drawPinCursor($('atlas'));
  }
}
