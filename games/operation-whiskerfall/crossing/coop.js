'use strict';
// The campaign ledger, discoveries, loot and supply bag belong to the team.
// Combat state, ammunition, position and what each cat wears are personal.
const scoutNames = ['Nyx', 'Pearl'];
let secondBody = hero(),
  playerMenu = 0;
const mate = () => (S.second?.joined ? S.second : null);
const squad = () => (mate() ? [S, S.second] : [S]);
const motionOf = (player) => (player === S ? P : secondBody);
const companionOf = (player) => (player === S ? mate() : S);
const currentScout = () => (playerMenu && mate() ? S.second : S);
const teamDistance = (o) => (mate() ? min(dist(S, o), dist(S.second, o)) : dist(o, S));
const totalThreat = () => (mate() ? 1.61 : 1);
const outfit = (player) => player.kit.armor || 'base';
function newScout() {
  const p = {
    joined: true,
    rpg: newBuild(S.rpg.xp, 'medic_drop'),
    perks: {},
    x: S.x,
    y: S.y,
    load: [null, null],
    active: 0,
    kit: {},
    special: 'medic_drop',
    specialAt: 0,
    specialDuration: 20,
    stamina: 100,
    ammo: {},
  };
  issueKit(S, p);
  p.hp = life(p);
  p.stamina = maxStamina(p);
  return p;
}
function validScout(p, bag) {
  return (
    p &&
    typeof p.joined === 'boolean' &&
    Number.isFinite(p.x) &&
    abs(p.x) <= WX &&
    Number.isFinite(p.y) &&
    abs(p.y) <= WY &&
    Number.isFinite(p.hp) &&
    p.hp >= 0 &&
    p.hp <= 2000 &&
    Number.isFinite(p.stamina) &&
    p.stamina >= 0 &&
    p.stamina <= maxStamina(p) &&
    (p.active === 0 || p.active === 1) &&
    Array.isArray(p.load) &&
    p.load.length === 2 &&
    p.load[0] !== p.load[1] &&
    p.load.every((id) => bag.includes(id) && items[id].group === 'Weapons') &&
    p.kit?.gadget &&
    Object.entries(p.kit).every(([slot, id]) => bag.includes(id) && items[id].slot === slot) &&
    p.ammo &&
    typeof p.ammo === 'object' &&
    !Array.isArray(p.ammo) &&
    Object.values(p.ammo).every((n) => Number.isInteger(n) && n >= 0 && n <= 1000)
  );
}
function muster(restore = false) {
  secondBody = hero();
  const p = mate();
  if (!p) return;
  secondBody.inv = 1.3;
  if (restore && dist(S, p) < 710 && !obstacle(p.x, p.y, 13)) return;
  for (let dx of [68, -68, 42, -42, 0])
    for (let dy of [14, 61, -51]) {
      const spot = { x: S.x + dx, y: S.y + dy };
      if (!obstacle(spot.x, spot.y, 14) && clearLine(S, spot, 13, false)) {
        Object.assign(p, spot);
        return;
      }
    }
  Object.assign(p, { x: S.x, y: S.y });
}
function togglePartner() {
  if (victory || chamber || defense || operation || activeBoss() || !S.hp || (mate() && !S.second.hp)) {
    toast('Regroup on the street with both scouts safe first.');
    return false;
  }
  if (mate()) {
    S.second.joined = false;
    playerMenu = 0;
    toast('Pearl returned to camp. Reunite from Pause.');
  } else {
    S.second ??= newScout();
    S.second.joined = true;
    if (S.ally === 3) {
      S.ally = -1;
      partner = null;
    }
    muster();
    toast(
      gameDevices().length
        ? 'Pearl joined • Pause to check each controller.'
        : 'Pearl joined • Arrows move · Enter attacks · Right Shift dodges · F3 gear',
      4200,
    );
  }
  for (const f of foes)
    if (f.boss) {
      const hp = round(f.baseHealth * totalThreat());
      if (f.hp > 0) f.hp = max(1, round((f.hp * hp) / f.max));
      f.max = hp;
    }
  resetControls();
  save();
  lastRad = -1;
  return true;
}
function fallenNear(player) {
  const other = companionOf(player);
  return !!(player.hp && other && !other.hp && dist(player, other) < 102 && clearLine(player, other));
}
function raiseScout(player) {
  const ally = companionOf(player);
  if (!fallenNear(player)) return;
  const m = motionOf(ally);
  ally.hp = round(life(ally) * (S.med ? 0.54 : 0.27) * commandBonus(player));
  ally.stamina = round(maxStamina(ally) * 0.65);
  if (S.med) S.med--;
  Object.assign(m, hero(), { inv: 1.85, healing: 5 });
  burst(23, ally, 112, 0.71, 22, true);
  word(ally, 'Up again!', '#87ffdc');
  tone('heal');
  save();
}
function scoutDown(player) {
  const m = motionOf(player);
  Object.assign(m, hero());
  m.down = true;
  if (!squad().some((a) => a.hp > 0)) {
    show('down');
    return;
  }
  const other = companionOf(player);
  word(player, 'Down!', '#ffa092');
  toast(
    'Move close and press ' +
      hint(Number(other !== S), 'use', other === S ? 'E' : '/') +
      ' to revive ' +
      scoutNames[Number(player !== S)] +
      '.',
    5000,
  );
}
function guardTarget(f) {
  const b = mate();
  if (!b) return S;
  // Never redirect the last instant of a warning when the nearer cat changes.
  if (f.attack || f.rush) return f.targetIndex === 1 ? b : S;
  if (!S.hp) return b;
  if (!b.hp) return S;
  if (f.boss && campSafety(S) !== campSafety(b)) return campSafety(S) ? b : S;
  const weight = (p, m) => dist(f, p) + (m.hide || m.roof ? 1550 : 0);
  const keep = f.targetIndex === 1 ? -36 : 36;
  let second = weight(b, secondBody) + keep < weight(S, P);
  const near = second ? b : S,
    far = second ? S : b;
  if (
    dist(f, near) < 700 &&
    !clearLine(f, near) &&
    dist(f, far) < 510 &&
    !motionOf(far).hide &&
    !motionOf(far).roof &&
    clearLine(f, far)
  )
    second = !second;
  f.targetIndex = Number(second);
  return second ? b : S;
}
function partyRest() {
  for (let a of squad()) {
    a.hp = life(a);
    a.stamina = maxStamina(a);
    Object.assign(motionOf(a), { down: false, skill: 0 });
  }
}

// Split-keyboard play and up to two standard pads. One controller plus a
// keyboard is supported as well. The left stick and trigger stay independent.
const peerKeys = {
  KeyO: 'reserve',
  Numpad7: 'reserve',
  F4: 'growth',
  KeyL: 'special',
  Numpad6: 'special',
  Enter: 'attack',
  Numpad0: 'attack',
  ShiftRight: 'dash',
  Numpad1: 'dash',
  Period: 'skill',
  Numpad2: 'skill',
  Comma: 'swap',
  Numpad3: 'swap',
  Slash: 'use',
  NumpadEnter: 'use',
  Quote: 'reload',
  Numpad4: 'reload',
  Semicolon: 'heal',
  Numpad5: 'heal',
  F3: 'bag',
};
let secondHeld = false,
  secondStick = { x: 0, y: 0 };
function secondInput() {
  const x = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft')) + secondStick.x;
  const y = Number(keys.has('ArrowDown')) - Number(keys.has('ArrowUp')) + secondStick.y;
  const len = max(1, hypot(x, y));
  return { x: x / len, y: y / len, run: keys.has('ControlRight') || padDown(1, 'run') };
}
function otherAction(a) {
  const p = mate();
  if (!p || !a || victory) return;
  if (S.story.visit && !menu) return visitAction(a, 1);
  if (['growth', 'bag', 'peerBag', 'pause', 'map', 'journal'].includes(a)) {
    playerMenu = 1;
    show(a === 'peerBag' ? 'bag' : a);
    return;
  }
  if (menu || !p.hp) return;
  const m = secondBody;
  if (a === 'attack') {
    secondHeld = true;
    m.buffer = 0.13;
    m.held = 0;
    if (weapon(p).blade || weapon(p).mechanic === 'charge') {
      m.charge = 0.001;
      m.buffer = 0;
    }
    aim(secondInput(), p);
  }
  if (a === 'dash') {
    const axis = secondInput();
    dash(axis.x, axis.y, p);
  }
  if (a === 'swap') swap(undefined, p);
  if (a === 'one' || a === 'two') swap(a === 'one' ? 0 : 1, p);
  if (a === 'reload') reload(p);
  if (a === 'skill') skill(p);
  if (a === 'special' || a === 'reserve') {
    aim(secondInput(), p);
    useSpecial(p, a === 'reserve');
  }
  if (a === 'heal') heal(p);
  if (a === 'use') interact(p);
}
function keepTogether(origin) {
  const b = mate();
  if (!b || dist(S, b) <= 655) return;
  // Both cats stay on legal ground. Undo only the step that increased
  // separation, never tug the other cat through a building or a river.
  const [a0, b0] = origin;
  if (dist(S, b) > dist(a0, b)) Object.assign(S, a0);
  if (dist(S, b) > dist(S, b0)) Object.assign(b, b0);
  if (!P.tetherNote || P.tetherNote < S.seconds) {
    toast('Stay together to keep both scouts in view.');
    P.tetherNote = S.seconds + 5;
  }
}
function keepInView(x, y, scale, focus) {
  const b = mate();
  if (!b) return { x, y, scale };
  const left = min(S.x, b.x, focus?.x ?? S.x),
    right = max(S.x, b.x, focus?.x ?? S.x);
  const top = min(S.y, b.y, focus?.y ?? S.y),
    bottom = max(S.y, b.y, focus?.y ?? S.y);
  const pairX = (S.x + b.x) * 0.5,
    pairY = (S.y + b.y) * 0.5 - 41;
  const tx = focus ? pairX * 0.72 + focus.x * 0.28 : pairX,
    ty = focus ? pairY * 0.72 + focus.y * 0.28 : pairY;
  scale = min(scale, W / (right - left + 282), H / ((bottom - top) * D + (focus ? 421 : 337)));
  return {
    x: clamp(tx, right - (W * 0.5) / scale + 92, left + (W * 0.5) / scale - 92),
    y: clamp(ty, bottom - ((H * 0.5) / scale - 96) / D, top + ((H * 0.5) / scale - 151) / D),
    scale,
  };
}

function setupScouts() {
  const face = (n, name, cmd) =>
    '<button class="portrait" data-do="' +
    cmd +
    '" aria-label="' +
    name +
    ' inventory"><canvas id="face' +
    n +
    '" width="132" height="132"></canvas></button><button class="gearPin" id="gearPin' +
    n +
    '" data-do="inspectArmor' +
    n +
    '" hidden></button>';
  $('vitals').querySelector('.portrait').outerHTML = face(0, 'Nyx', 'bag');
  $('vitals').querySelector('.hp').insertAdjacentHTML('beforeend', '<b id="name0"></b>');
  $('links').insertAdjacentHTML('beforeend', btn('partner', '+ P2', 'joinPair'));
  hud.insertAdjacentHTML(
    'beforeend',
    '<div id="secondScout">' +
      hudButton('orderKey2', 'L', 'Pearl special', 'special2') +
      hudButton('reserveKey2', 'O', 'Pearl second ability', 'reserve2') +
      face(1, 'Pearl', 'peerBag') +
      '<div class="gauge hp"><i>♥</i><div id="hp2"></div><b id="name1"></b></div><div class="gauge st"><i>ϟ</i><div id="st2"></div></div>' +
      '<button id="held2" data-do="peerBag" aria-label="Pearl equipment"></button></div>',
  );
}
function updateScouts() {
  const paired = !!mate();
  hud.classList.toggle('pairMode', paired);
  for (const p of squad()) {
    const i = Number(p !== S),
      face = $('face' + i);
    updateArmorPin(p, $('gearPin' + i));
    const gearKey = outfit(p) + '/' + (p.kit.helmet || '');
    if (face.dataset.gear !== gearKey) {
      const g = face.getContext('2d');
      g.clearRect(0, 0, 132, 132);
      drawScoutFrame(g, p, 0, -48, -2, 206);
      face.dataset.gear = gearKey;
    }
    updateMeter(p, i);
  }
  if (!paired) return;
  const b = S.second,
    m = secondBody,
    i = weapon(b),
    near = sitesNear(b);
  $('hp2').style.width = (100 * b.hp) / life(b) + '%';
  $('st2').style.width = (100 * b.stamina) / maxStamina(b) + '%';
  const held = $('held2');
  const key = i.id + ':' + b.kit.gadget;
  if (held.dataset.gear !== key) {
    held.dataset.gear = key;
    held.innerHTML =
      icon(i.icon) +
      '<span><strong>' +
      i.name +
      '</strong><small id="ammo2"></small></span>' +
      icon(items[b.kit.gadget].icon) +
      '<kbd>F3</kbd>';
  }
  const status = m.reload
    ? 'Reloading…'
    : i.gun
      ? (b.ammo[i.id] ?? i.magazine) + ' / ' + i.magazine
      : m.counter
        ? 'Counter'
        : m.charge > 0.42
          ? 'Charged'
          : 'Ready';
  setText(
    $('ammo2'),
    b.hp
      ? status +
          (m.skill
            ? '  •  ' + hint(1, 'skill', '.') + ' ' + Math.ceil(m.skill) + 's'
            : seats[1].using && i.gun
              ? '  •  ' + binding(1, 'reload') + ' reload'
              : '')
      : 'Revive with ' + hint(0, 'use', 'E'),
  );
  setText(
    $('use2'),
    promptUse(1, !b.hp ? '' : fallenNear(b) ? 'Revive Nyx' : m.roof ? 'Descend' : near?.title),
  );
}
