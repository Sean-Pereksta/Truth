'use strict';
let keys = new Set(),
  mouse = null,
  held = false,
  stick = { x: 0, y: 0 },
  padAxis = { x: 0, y: 0 },
  stickId = null,
  touchMode = matchMedia('(pointer:coarse)').matches;
let elapsed = 0,
  acc = 0,
  prev = 0,
  saveTimer = 0,
  audio = null,
  music = null,
  wasRegion = 4,
  saveError = false;
const keysToAction = {
  KeyI: 'bag',
  KeyN: 'growth',
  KeyJ: 'journal',
  KeyM: 'map',
  KeyE: 'use',
  KeyQ: 'skill',
  KeyC: 'special',
  KeyV: 'reserve',
  KeyH: 'heal',
  KeyR: 'reload',
  KeyF: 'use',
  Space: 'dash',
  Tab: 'swap',
  Digit1: 'one',
  Digit2: 'two',
  Escape: 'pause',
  KeyP: 'pause',
  KeyK: 'attack',
  KeyX: 'attack',
};
// The street entrance is a safe checkpoint, even during an expedition.
function checkpoint() {
  if (operation?.rehearse) return operation.memory.patrol;
  if (!chamber) return S;
  const { x, y } = chamber.surface;
  return { ...S, x, y, second: mate() ? { ...S.second, x: x + 54, y } : S.second };
}
function parseSave(raw) {
  try {
    let d = JSON.parse(raw);
    if (d?.format !== key || d.version !== 1) return;
    const obj = fresh();
    for (let [k, v] of Object.entries(obj)) {
      if (!Object.hasOwn(d, k)) continue;
      let value = d[k];
      if (
        v !== null &&
        (typeof value !== typeof v || Array.isArray(value) !== Array.isArray(v) || value === null)
      )
        return;
      if (
        typeof v === 'number' &&
        (!Number.isFinite(value) || (value < 0 && !['x', 'y', 'ally'].includes(k)))
      )
        return;
      obj[k] = value;
    }
    if (
      abs(obj.x) > WX ||
      abs(obj.y) > WY ||
      (obj.active !== 0 && obj.active !== 1) ||
      obj.load.length !== 2 ||
      obj.load[0] === obj.load[1] ||
      (!obj.hp && !(obj.second?.joined && obj.second.hp))
    )
      return;
    for (const a of [obj.bag, obj.fav, obj.found])
      if (!a.every((id) => typeof id === 'string' && Object.hasOwn(items, id))) return;
    if (!obj.load.every((id) => obj.bag.includes(id) && items[id].group === 'Weapons')) return;
    for (const [slot, id] of Object.entries(obj.kit))
      if (!obj.bag.includes(id) || items[id].slot !== slot) return;
    if (
      !validLessons(obj.orchard) ||
      !obj.opponents.every((role) => roles.includes(role)) ||
      new Set(obj.opponents).size !== obj.opponents.length
    )
      return;
    if (!validTraits(obj) || (obj.second && !validTraits(obj.second))) return;
    if (!validateOrder(obj, 'airstrike') || (obj.second && !validateOrder(obj.second, 'medic_drop'))) return;
    const legacy = !Object.hasOwn(d, 'rpg');
    if (legacy) {
      if (obj.second) obj.second.rpg = newBuild(0, 'medic_drop');
      for (const p of [obj, obj.second]) if (p && !p.rpg.free.includes(p.special)) p.rpg.free.push(p.special);
    }
    if (!validBuild(obj, 'airstrike', obj) || (obj.second && !validBuild(obj.second, 'medic_drop', obj)))
      return;
    if (!validBook(obj.minnow) || (obj.second !== null && !validScout(obj.second, obj.bag))) return;
    if (
      !obj.kit.gadget ||
      (obj.mark !== null &&
        (!Number.isFinite(obj.mark.x) || !Number.isFinite(obj.mark.y) || typeof obj.mark.name !== 'string'))
    )
      return;
    if (
      !validRanks(obj, legacy) ||
      !Object.values(obj.ammo).every((n) => Number.isInteger(n) && n >= 0 && n <= 1000)
    )
      return;
    for (let v of [obj.parts, obj.kills, obj.dead, obj.missions, obj.opened, obj.seen])
      if (!v.every((n) => Number.isSafeInteger(n) && n >= 0)) return;
    if (
      !Number.isInteger(obj.ally) ||
      obj.ally < -1 ||
      obj.ally > 6 ||
      !obj.camps.every((n) => Number.isInteger(n) && n >= 0 && n <= 8)
    )
      return;
    for (const [list, limit] of [
      [obj.snow, 1],
      [obj.thaw, 9],
    ])
      if (list.length !== 9 || list.some((n) => !Number.isFinite(n) || n < 0 || n > limit)) return;
    if (!Number.isInteger(obj.weatherZone) || obj.weatherZone > 8 || obj.weatherStart > obj.seconds) return;
    for (const cleared of [obj.trials, obj.passages])
      if (
        cleared.some((n) => !Number.isInteger(n) || !keepers[n]) ||
        new Set(cleared).size !== cleared.length
      )
        return;
    if (obj.clears.length !== 18 || obj.clears.some((n) => !Number.isSafeInteger(n) || n < 0)) return;
    if (
      obj.parts.length !== 9 ||
      obj.kills.length !== 9 ||
      obj.zoom < 0.65 ||
      obj.zoom > 1.65 ||
      !weatherList.includes(obj.weather)
    )
      return;
    if (!Object.hasOwn(d, 'story')) migratePatrol(obj);
    if (!validStory(obj)) return;
    if (obj.second && !uniqueGear(obj)) {
      issueKit(obj, obj.second);
      const p = obj.second;
      p.hp = min(p.hp, life(p, obj));
      p.stamina = min(p.stamina, maxStamina(p));
      if (!uniqueGear(obj)) return;
    }
    return obj;
  } catch {
    return;
  }
}
// Stream the existing score in both builds. A short hold keeps brief breaks
// in sight lines from repeatedly restarting the combat cue.
let cue = 'exploration',
  holdCue = 0,
  noiseBuffer = null,
  scoreSuspended = false;
function pauseScore() {
  if (music)
    for (const track of Object.values(music)) {
      track.pause();
      track.volume = 0;
    }
}
function playScore(name) {
  const song = music[name];
  if (song.paused && !song.error) song.play().catch(() => {});
}
function updateScore(dt) {
  if (!music || S.muted || document.hidden || scoreSuspended) return;
  const boss = operation?.boss?.director || activeBoss();
  const fighting = defense || foes.some((f) => f.hp > 0 && f.aggro && teamDistance(f) < 530);
  const next = menu === 'minnow' ? 'exploration' : boss ? 'boss' : fighting ? 'combat' : 'exploration';
  holdCue = max(0, holdCue - dt);
  if (next !== 'exploration') holdCue = 1.8;
  if (next !== cue && (next !== 'exploration' || !holdCue || menu)) {
    cue = next;
    playScore(cue);
  }
  for (const name of ['exploration', 'combat', 'boss']) {
    const song = music[name],
      target = name === cue && menu !== 'cinema' ? (menu && menu !== 'minnow' ? 0.056 : 0.125) : 0;
    if (song.volume === target) continue;
    song.volume = clamp(target, song.volume - dt * 0.115, song.volume + dt * 0.115);
    if (!song.volume) {
      song.pause();
      if (menu !== 'cinema') song.currentTime = 0;
    }
  }
}
function sound() {
  if (S.muted) {
    pauseScore();
    return;
  }
  if (!audio)
    try {
      audio = new AudioContext();
    } catch {
      return;
    }
  if (audio.state === 'suspended') audio.resume().catch(() => {});
  if (!music) {
    music = {};
    for (const name of ['exploration', 'combat', 'boss']) {
      const song = (music[name] = new Audio());
      song.loop = true;
      song.volume = 0;
      song.preload = 'none';
      song.src = window.crossingTracks?.[name] || 'assets/music/' + name + '.wav';
    }
  }
  scoreSuspended = false;
  playScore(cue);
}
function tone(id) {
  if (S.muted || !audio) return;
  let sounds = {
    bugle: 598,
    wind: 176,
    swing: 410,
    heavy: 213,
    hit: 132,
    hurt: 111,
    kill: 271,
    wood: 90,
    parry: 936,
    heal: 705,
    dash: 560,
    swap: 314,
    reload: 398,
    boss: 102,
    boom: 69,
    enemy: 203,
    craft: 860,
    click: 480,
  };
  let n = sounds[id] || [220, 153, 95, 189, 120, 118, 71, 643, 149][guns.indexOf(id)] || 220;
  let noise = guns.includes(id) || ['boom', 'dash', 'swing', 'heavy', 'hit', 'hurt', 'enemy'].includes(id);
  const duration = id === 'boss' ? 0.98 : id === 'boom' ? 0.44 : noise ? 0.155 : 0.18;
  let start = audio.currentTime,
    gain = audio.createGain(),
    osc = audio.createOscillator();
  osc.type = noise ? 'triangle' : 'sine';
  osc.frequency.setValueAtTime(n, start);
  osc.frequency.exponentialRampToValueAtTime(n * (noise ? 0.19 : 0.84), start + duration);
  gain.gain.setValueAtTime(0.09, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(start + duration);
  if (noise) {
    // Reuse one noise sample. Audio settings must not change combat rolls.
    if (!noiseBuffer) {
      noiseBuffer = audio.createBuffer(1, round(audio.sampleRate * 0.48), audio.sampleRate);
      const data = noiseBuffer.getChannelData(0),
        rng = seed(0x5abcd);
      for (let i = 0; i < data.length; i++) data[i] = rng() * 2 - 1;
    }
    let src = audio.createBufferSource(),
      lp = audio.createBiquadFilter();
    lp.frequency.value = n * 12;
    src.buffer = noiseBuffer;
    src.connect(lp).connect(gain);
    src.start(start, 0, duration);
  }
}
function resetControls() {
  keys.clear();
  held = secondHeld = false;
  secondStick = { x: 0, y: 0 };
  secondBody.charge = secondBody.buffer = 0;
  stick.x = stick.y = 0;
  padAxis = { x: 0, y: 0 };
  stickId = null;
  P.charge = P.buffer = 0;
  const dot = document.querySelector('#stick i');
  if (dot) dot.style.transform = '';
}
function direction() {
  let x =
    +keys.has('KeyD') -
    keys.has('KeyA') +
    (mate() ? 0 : +keys.has('ArrowRight') - keys.has('ArrowLeft')) +
    stick.x +
    padAxis.x;
  let y =
    +keys.has('KeyS') -
    keys.has('KeyW') +
    (mate() ? 0 : +keys.has('ArrowDown') - keys.has('ArrowUp')) +
    stick.y +
    padAxis.y;
  const len = max(1, hypot(x, y));
  return {
    x: x / len,
    y: y / len,
    run: keys.has('ShiftLeft') || (!mate() && keys.has('ShiftRight')) || padDown(0, 'run'),
  };
}
function aim(axis, player = S) {
  const motion = motionOf(player);
  if (player === S && mouse) {
    motion.aim = atan2(
      (mouse.y - H * 0.5 + 21 * cam.z) / cam.z / D + cam.y - S.y,
      (mouse.x - W * 0.5) / cam.z + cam.x - S.x,
    );
    return;
  }
  const i = Number(player !== S);
  const target = lockedEnemy(player);
  if (target) {
    motion.aim = angle(player, target);
    return;
  }
  const manual = controllerAim(player);
  if (manual !== null) {
    motion.aim = manual;
    return;
  }
  if (seats[i].using && !controls.profiles[i].assist) {
    if (hypot(axis.x, axis.y) > 0.18) motion.aim = atan2(axis.y, axis.x);
    return;
  }
  const item = weapon(player),
    f = nearestEnemy(player, item.gun ? min(660, item.range) : 197);
  if (f) motion.aim = angle(player, f);
  else if (hypot(axis.x, axis.y) > 0.18) motion.aim = atan2(axis.y, axis.x);
}
function act(a) {
  if (!window.ready || (victory && a !== 'pause' && !menu)) return;
  if (menu) {
    menuAct(a);
    return;
  }
  if (!a) return;
  if (S.story.visit) return visitAction(a, 0);
  if (a === 'profile0' || a === 'profile1') {
    playerMenu = Number(a === 'profile1' && !!mate());
    show('growth');
    return;
  }
  if (a === 'inspectArmor0' || a === 'inspectArmor1') {
    playerMenu = Number(a === 'inspectArmor1' && !!mate());
    show('bag', currentScout().kit.armor);
    return;
  }
  if (a === 'partner') {
    togglePartner();
    return;
  }
  if (a === 'usePearl') {
    otherAction('use');
    return;
  }
  if (a === 'peerBag' || a === 'special2' || a === 'reserve2') {
    otherAction(a === 'special2' ? 'special' : a === 'reserve2' ? 'reserve' : a);
    return;
  }
  if (!S.hp && !['map', 'pause', 'bag', 'journal'].includes(a)) return;
  playerMenu = 0;
  if (a === 'attack') {
    held = true;
    P.buffer = 0.13;
    P.held = 0;
    if (weapon().blade || weapon().mechanic === 'charge') {
      P.charge = 0.001;
      P.buffer = 0;
    }
    aim(direction());
  }
  if (a === 'dash') {
    let { x, y } = direction();
    dash(x, y);
  }
  if (a === 'swap') swap();
  if (a === 'one') swap(0);
  if (a === 'two') swap(1);
  if (a === 'reload') reload();
  if (a === 'skill') skill();
  if (a === 'special' || a === 'reserve') {
    aim(direction());
    useSpecial(S, a === 'reserve');
  }
  if (a === 'heal') heal();
  if (a === 'use') interact();
  if (['growth', 'bag', 'pause', 'map', 'journal'].includes(a)) show(a);
}
function menuMove(dir) {
  if (onCover(menu)) {
    coverMove(dir);
    return;
  }
  const controls = [...panel.querySelectorAll('button:not(:disabled),select,a,summary')].filter(
    (e) => e.offsetWidth,
  );
  if (!controls.length) return;
  const el = document.activeElement;
  if (!controls.includes(el)) {
    focusControl(
      panel.querySelector('.grid .selected,.orderTile.active,button.primary:not(:disabled)') || controls[0],
    );
    return;
  }
  // Move by actual columns, including across rows outside the scroll window.
  // The adjacent details column is deliberately entered from the right edge.
  const grid = el.closest('.grid,.orderGrid,.bindings,.padOptions,.cards,.junctions');
  if (grid) {
    const cards = Array.from(grid.children);
    const current = cards.indexOf(el.closest('article') || el);
    const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    if (current >= 0 && cols > 0) {
      const pos = current % cols;
      const offset = [-cols, cols, -1, 1][dir];
      const next =
        (dir === 2 && pos === 0) || (dir === 3 && pos === cols - 1) ? null : cards[current + offset];
      const candidate = next?.matches('button') ? next : next?.querySelector('button:not(:disabled)');
      if (candidate && !candidate.disabled) {
        focusControl(candidate);
        return;
      }
      if (grid.matches('.grid,.orderGrid')) {
        if (dir === 3) {
          focusControl(
            panel.querySelector('.detail button.primary:not(:disabled)') ||
              panel.querySelector('.detail button:not(:disabled)'),
          );
          return;
        }
        if (dir === 1) return;
        if (dir === 0) {
          focusControl(panel.querySelector('#gearSort') || panel.querySelector('nav .selected'));
          return;
        }
      }
    }
  }
  if (el.closest('.detail') && dir === 2 && !el.previousElementSibling?.matches('button')) {
    const item = panel.querySelector('.grid .pick.selected,.orderTile.active');
    if (item) {
      focusControl(item);
      return;
    }
  }
  if (dir === 1 && el.matches('nav button,#gearSort')) {
    const item =
      panel.querySelector('.grid .pick.selected,.orderTile.active') ||
      panel.querySelector('.trophyTabs .selected,.cards button:not(:disabled)');
    if (item) {
      focusControl(item);
      return;
    }
  }
  const center = (e) => {
    let b = e.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  let best,
    least = Infinity,
    p = center(el);
  for (let e of controls) {
    if (e === el) continue;
    let q = center(e),
      dx = q.x - p.x,
      dy = q.y - p.y;
    let along = [-dy, dy, -dx, dx][dir],
      across = abs(dir < 2 ? dx : dy);
    if (along < 5) continue;
    let v = along + across * 2.4;
    if (v < least) {
      least = v;
      best = e;
    }
  }
  focusControl(best);
}
function input() {
  addEventListener('keydown', activateKeyboard, { capture: true });
  addEventListener('pointerdown', usePointer, { capture: true });
  addEventListener('pointermove', usePointer, { capture: true });
  addEventListener('resize', resize);
  document.body.classList.toggle('touch', touchMode);
  for (let e of ['pointerdown', 'keydown']) addEventListener(e, sound, { capture: true });
  addEventListener('keydown', (e) => {
    if (e.altKey || e.metaKey) return;
    if (
      e.ctrlKey &&
      !(mate() && e.getModifierState('Control') && (e.code === 'ControlRight' || keys.has('ControlRight')))
    )
      return;
    if (menu === 'minnow' && innKey(e)) return;
    if (menu === 'cinema') {
      readFilmKey(e);
      return;
    }
    if (e.target.id === 'gearQuery') {
      if (e.code === 'Enter') {
        e.preventDefault();
        panel.querySelector('.pick.selected')?.focus();
      }
      if (e.code === 'Escape') {
        e.preventDefault();
        e.target.value = gearQuery = '';
        refineGear();
        e.target.blur();
      }
      return;
    }
    if (menu) {
      if (isCharacterPage(menu) && ['KeyN', 'KeyI', 'KeyJ'].includes(e.code)) {
        const page = { KeyN: 'growth', KeyI: 'bag', KeyJ: 'journal' }[e.code];
        e.preventDefault();
        if (!e.repeat) menuAct(page === menu ? 'close' : page);
        return;
      }
      if (e.code === 'Escape' || e.code === { bag: 'KeyI', map: 'KeyM', journal: 'KeyJ' }[menu]) {
        e.preventDefault();
        if (!e.repeat) menuAct('close');
        return;
      }
      let d = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code);
      if (d >= 0 && e.target.tagName !== 'SELECT') {
        e.preventDefault();
        menuMove(d);
      }
      return;
    }
    if (e.code === 'F2') {
      e.preventDefault();
      if (!e.repeat) togglePartner();
      return;
    }
    if (mate() && peerKeys[e.code]) {
      e.preventDefault();
      if (!e.repeat) otherAction(peerKeys[e.code]);
      return;
    }
    const a = keysToAction[e.code];
    if (a || e.code.startsWith('Arrow')) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (a === 'attack') mouse = null;
    if (a) act(a);
  });
  addEventListener('keyup', (e) => {
    keys.delete(e.code);
    if (filmRun && e.code === 'Escape') filmRun.key = false;
    if (menu === 'minnow' && ['Space', 'Enter', 'KeyE'].includes(e.code)) releaseDart();
    if (keysToAction[e.code] === 'attack') held = false;
    if (peerKeys[e.code] === 'attack') secondHeld = false;
  });
  field.oncontextmenu = (e) => e.preventDefault();
  field.onpointermove = (e) => {
    if (!menu && !seats[0].using && e.pointerType === 'mouse') mouse = { x: e.clientX, y: e.clientY };
  };
  field.onpointerdown = (e) => {
    if (menu) return;
    if (S.story.visit) return pointVisit(e);
    mouse = { x: e.clientX, y: e.clientY };
    act(e.button === 2 ? 'dash' : 'attack');
  };
  const up = (e) => {
    if (e.pointerId === stickId) {
      stickId = null;
      stick.x = stick.y = 0;
      $('stick').firstChild.style.transform = '';
    } else held = false;
  };
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  hud.onpointerdown = (e) => {
    if (e.target.closest('#blade')) {
      e.preventDefault();
      mouse = null;
      act('attack');
    }
  };
  hud.onclick = (e) => {
    let a = e.target.closest('button')?.dataset.do;
    if (a !== 'attack') act(a);
  };
  $('visitHUD').onclick = (e) => act(e.target.closest('button')?.dataset.do);
  $('touch').onclick = (e) => {
    if (e.target.closest('.reload')) act('reload');
  };
  const pad = $('stick');
  pad.onpointerdown = (e) => {
    stickId = e.pointerId;
    mouse = null;
    pad.setPointerCapture(stickId);
    pad.onpointermove(e);
  };
  pad.onpointermove = (e) => {
    if (e.pointerId !== stickId) return;
    const b = pad.getBoundingClientRect();
    let x = e.clientX - b.x - b.width / 2,
      y = e.clientY - b.y - b.height / 2,
      d = max(hypot(x, y), b.width * 0.33);
    stick = { x: x / d, y: y / d };
    pad.firstChild.style.transform = 'translate(' + stick.x * 32 + 'px,' + stick.y * 32 + 'px)';
  };
  panel.onclick = (e) => {
    let b = e.target.closest('[data-do]');
    if (b && !b.disabled) menuAct(b.dataset.do);
  };
  panel.oninput = (e) => {
    if (e.target.id === 'gearQuery') {
      gearQuery = e.target.value;
      refineGear();
    }
  };
  panel.onchange = (e) => {
    if (e.target.id === 'filter') {
      filter = +e.target.value;
      refineGear();
    }
    if (e.target.id === 'gearSort') {
      gearSort = e.target.value;
      refineGear();
    }
  };
  addEventListener('blur', () => {
    resetControls();
    save();
    if (menu === 'cinema' && filmRun) {
      filmRun.key = filmRun.finger = false;
      filmRun.paused = true;
      filmOverlay();
    }
    if (!menu && window.ready) show('pause');
    scoreSuspended = true;
    pauseScore();
  });
  addEventListener('pagehide', save);
}
function sitesNear(player = S) {
  const task = lessonPoint(player);
  if (task) return task;
  let best,
    d = 96;
  for (let o of chamber ? chamber.sites : sites) {
    const n = dist(player, o.door || o);
    if (n >= d || (o.action === 'chest' && S.opened.includes(o.code))) continue;
    d = n;
    best = o;
  }
  const contact = nearQuest(player, best);
  return contact || (operation ? null : nearService(player, best) || best || nearbyFile(player));
}
function travel(o) {
  if (operation) endOperation();
  Object.assign(S, safeAt(o.x, o.y));
  P = hero();
  P.inv = 2;
  S.mark = null;
  muster();
  cam.x = S.x;
  cam.y = S.y;
  bullets.length = hazards.length = 0;
  clearSpecials();
  show('');
  save();
}
function descend(player = S) {
  const m = motionOf(player);
  if (!m.roof) return;
  m.roof = 0;
  m.inv = 0.5;
  ring(player, '#ffe49a');
  m.leap = 0.44;
}
function interact(player = S) {
  if (victory || !player.hp) return;
  playerMenu = Number(player !== S);
  const motion = motionOf(player);
  if (motion.roof) {
    descend(player);
    return;
  }
  if (fallenNear(player)) {
    raiseScout(player);
    return;
  }
  let o = sitesNear(player);
  if (!o) {
    toast('Move closer to a door, chest or stall.');
    return;
  }
  site = o;
  if (o.action === 'quest') return tryQuest(o, player);
  if (o.action === 'dossier') return examineFile(o.id);
  if (o.action === 'facility') {
    show('camp', o.index);
    return;
  }
  if (o.camp === 4 && o.door) {
    show('camp', { camp0: 9, camp1: 2, camp2: 1 }[o.id]);
    return;
  }
  if (o.action === 'resident') return visitNeighbor(o, player);
  if (o.action === 'activity') return useActivity(player);
  let r = zone(o.x, o.y);
  if (o.action === 'switch' || o.action === 'sideLoot') {
    useAnnex(o);
    return;
  }
  if (o.action === 'minnow') {
    enterMinnow();
    return;
  }
  if (o.action === 'vaultChest') {
    if (!chamber.won) {
      toast('Defeat the elite guarding the treasury.');
      return;
    }
    if (chamber.looted) {
      toast('Treasury emptied');
      return;
    }
    S.coins += 43;
    S.scrap += 11;
    S.med++;
    chamber.looted = true;
    o.id = 'v7';
    save();
    tone('heal');
    toast('Treasury • 43 crowns, 11 scrap and a medkit');
    return;
  }
  if (o.action === 'surface') {
    surface();
    return;
  }
  if (o.action === 'stairs') {
    useStairs();
    return;
  }
  if (o.action === 'chest') {
    if (o.title === 'Locked safe' && !S.keys) {
      toast('You need a key. Defeat a captain or five guards.');
      return;
    }
    if (o.title === 'Sealed strongbox' && !S.dead.includes(r)) {
      toast('Defeat ' + bossNames[r] + ' to break this seal.');
      return;
    }
    if (o.title === 'Locked safe') S.keys--;
    S.opened.push(o.code);
    S.scrap += 8;
    S.med++;
    S.coins += 17;
    S.parts[r] += 2;
    // Safes draw the best remaining regular equipment in the district.
    // Berlin has no Rare market gear, so a hard-coded minimum would
    // always pay out the same boots, even while most stock is undiscovered.
    const id = supplyItem(o, r);
    P.duplicate = grant(id);
    fx(o.x, o.y, '#ffcf58', 36, 175);
    ring(o, '#ffe49d');
    tone('heal');
    save();
    P.drop = 0.42;
    P.prize = id;
    return;
  }
  if (o.action === 'roof') {
    if (!S.bag.includes('hook') && S.ally !== 3 && !(mate() && mainFinished(2))) {
      toast('Ask Pearl to scout the roof or recover the Marshal’s grappling hook.');
      return;
    }
    motion.roof = 148;
    motion.inv = 1;
    motion.charge = 0;
    tone('dash');
    if (!S.opened.includes(500 + r)) {
      S.opened.push(500 + r);
      S.parts[r] += 6;
      S.coins += 50;
      S.keys++;
      toast('Rooftop cache • Key, 50 crowns and 6 ' + resources[r]);
      save();
    }
    return;
  }
  if (o.action === 'board') show('journal');
  else show(o.action);
}
function walkCivilians(dt) {
  for (let o of civilians)
    if (dist(S, o) < 1150 && (!o.lib || S.dead.includes(o.r))) {
      let a = S.seconds * 0.61 + o.phase,
        stationed = o.r === 4 && o.crew != null,
        dx = o.hx + sin(a) * (stationed ? 7 : 33) - o.x,
        dy = o.hy + cos(a * 0.89) * (stationed ? 4 : 13) - o.y;
      o.left = dx < 0;
      slide(o, dx * dt * 2, dy * dt * 2, 10);
    }
}
function simulate(dt) {
  S.seconds += dt;
  if (S.story.visit) {
    if ((saveTimer += dt) > 8) {
      saveTimer = 0;
      save();
    }
    moveVisit(dt);
    return;
  }
  snowfall(dt);
  elapsed += dt;
  saveTimer += dt;
  advanceSigils(dt);
  stepFalls(dt);
  if (victoryBeat(dt)) return;
  if (P.drop > 0) {
    P.drop -= dt;
    if (P.drop <= 0) {
      reveal(P.prize, 'Supply cache', null, P.duplicate);
      return;
    }
  }
  if (chamber) {
    if (chamber.routeTo) passageStep(chamber);
    else vaultPulse(dt);
    const axis = direction();
    aim(axis);
    updateCombat(dt, axis, held);
    if (saveTimer > 8) {
      saveTimer = 0;
      save();
    }
    return;
  }
  for (const p of squad()) {
    if (!p.hp) continue;
    const ty = track(p.y),
      tx = trainX(round((ty + 727) / DY), S.seconds);
    if (abs(p.y - ty) < 42 && p.x > tx - 110 && p.x < tx + 499) {
      hurt(24, null, p);
      Object.assign(p, safeAt(p.x, ty + (p.y > ty ? 65 : -65)));
    }
  }
  walkCivilians(dt);
  stepDistrict(dt);
  const axis = direction();
  aim(axis);
  updateCombat(dt, axis, held);
  const rehearsing = operation?.rehearse;
  if (operation) stepActivity(dt);
  if (rehearsing) return;
  const z = region();
  if (wasRegion !== z) {
    wasRegion = z;
    toast(regionNames[z] + '    •    Threat ' + threatLabel(z));
  }
  if (S.seconds >= (P.syncAt || 0)) {
    P.syncAt = S.seconds + 0.4;
    syncObjectives();
  }
  for (let o of towns)
    if (!S.seen.includes(o.code) && teamDistance(o) < 242) {
      S.seen.push(o.code);
      partyXP(o.i ? 140 : 200);
      if (o.code !== 16) toast('Discovered   •   ' + o.name);
    }
  if (S.mark && teamDistance(S.mark) < 64) {
    S.mark = null;
    toast('Waypoint reached');
  }
  if (saveTimer > 8) {
    saveTimer = 0;
    save();
  }
}
function camera(dt, snap = false) {
  const b = activeBoss() || (victory?.boss ? victory.focus?.actor : null),
    focus = b && dist(b, S) < 482 ? b : null;
  const z = clamp(max(W / 1375, H / 797), 0.58, 1.75) * S.zoom;
  let tx = S.x,
    ty = S.y - 42,
    scale = z;
  if (focus) {
    const distX = abs(focus.x - S.x),
      distY = abs(focus.y - S.y) * D;
    tx += (focus.x - S.x) * 0.43;
    ty += (focus.y - S.y) * 0.43;
    scale = min(z * 1.37, W / (distX * 1.35 + 300), H / (distY * 1.45 + 415));
  } else if (foes.some((f) => f.aggro && dist(f, S) < 295)) scale *= 1.15;
  if (!chamber && !focus && abs(S.x) < 510 && S.y < 405 && S.y > -380) {
    let blend = clamp(1 - abs(S.x) / 500, 0, 1) * clamp(1 - abs(S.y - 130) / 335, 0, 1);
    tx += min(90, W * 0.07) * blend;
    ty -= 42 * blend;
    scale *= 1 + 0.09 * blend;
  }
  if (chamber) {
    const k = clamp(min(W / 1226, H / 814), 0.53, 1.54);
    scale = k * S.zoom;
    const x = S.x - chamber.x,
      wing = clamp((abs(x) - 220) / 550, 0, 1);
    tx = chamber.x + x * (0.49 + wing * 0.46);
    ty = chamber.y - 84 + (S.y - chamber.y) * (0.42 + wing * 0.32);
    if (chamber.routeTo) {
      tx = chamber.x + (S.x - chamber.x) * 0.48;
      ty = S.y - 82;
      scale = clamp(max(W / 1285, H / 756), 0.51, 1.51) * S.zoom;
    }
    if (chamber.trial && b) {
      const rise = min(S.y, b.y) - 236,
        low = max(S.y, b.y) + 85;
      scale = min(k * S.zoom * 1.14, (H * 0.77) / ((low - rise) * D), W / (abs(S.x - b.x) + 333));
      tx = clamp(S.x * 0.65 + b.x * 0.35, chamber.x - 145, chamber.x + 145);
      ty = (rise + low) / 2 - (H * 0.027) / scale / D;
    }
  }
  if (mate()) ({ x: tx, y: ty, scale } = keepInView(tx, ty, scale, focus));
  if (operation && withPartner(operation) && !chamber && !focus) {
    const { post } = takePosts(operation);
    const points = [...squad(), post, operation.pair];
    const xs = points.map((p) => p.x),
      ys = points.map((p) => p.y);
    const w = max(...xs) - min(...xs),
      h = max(...ys) - min(...ys);
    if (w < 790 && h < 790) {
      tx = (max(...xs) + min(...xs)) * 0.5;
      ty = (max(...ys) + min(...ys)) * 0.5 - 58;
      scale = min(scale, W / (w + 258), H / (h * D + 392));
    }
  }
  // Leave room above the fighters to follow the bomb bay and the fall.
  if (sorties.length) {
    const screenTop = min(...sorties.map((run) => run.y * D - run.height - (run.model === 1 ? 96 : 139)));
    const bottom = max(...squad().map((p) => p.y * D), focus?.y * D || -Infinity) + 69;
    const top = min(ty * D - 155, max(screenTop, ty * D - 645));
    const flyScale = min(scale, max(0.47, (H * 0.72) / max(1, bottom - top)));
    const middle = (bottom + top) * 0.5 - (H * 0.036) / flyScale;
    const amount = min(1, max(...sorties.map((run) => min(run.time * 3, (run.life - run.time) * 2))));
    ty += (middle / D - ty) * amount;
    scale += (flyScale - scale) * amount;
  }
  if (operation?.boss?.director) {
    const op = operation;
    // A long pursuit must not shrink a portrait viewport to a whole city.
    // Frame nearby threats, leaving the arrow to guide longer detours.
    const points = squad();
    if (teamDistance(op.boss) < 690) points.push(op.boss);
    if (op.relay && teamDistance(op.relay) < 555) points.push(op.relay);
    const left = min(...points.map((p) => p.x)) - 95;
    const right = max(...points.map((p) => p.x)) + 95;
    const top = min(...points.map((p) => p.y * D - (p === op.boss ? 185 : 141)));
    const bottom = max(...points.map((p) => p.y * D)) + 88;
    // Keep the cats, the attack warning and the active relay together
    // even in portrait, where the radar covers the top-right corner.
    scale = min(scale, W / (right - left), (H * 0.68) / (bottom - top));
    tx = (left + right) / 2;
    ty = (top + bottom) / 2 / D;
  }
  const a = snap ? 1 : 1 - Math.exp(-dt * 8);
  cam.x += (tx - cam.x) * a;
  cam.y += (ty - cam.y) * a;
  cam.z += (scale - cam.z) * (snap ? 1 : 1 - Math.exp(-dt * 4));
  if (chamber) return;
  cam.x = clamp(cam.x, -WX + (W * 0.5) / cam.z, WX - (W * 0.5) / cam.z);
  cam.y = clamp(cam.y, -WY + (H * 0.5) / cam.z / D, WY - (H * 0.5) / cam.z / D);
}
function frame(now) {
  try {
    playFrame(now);
  } catch (error) {
    // A failed vault frame must never strand the party without another
    // animation tick. Restore the canvas stack before retrying this room.
    if (!chamber || menu) throw error;
    console.error('Vault interrupted', chamber.v, chamber.depth + 1, error);
    c = ctx;
    resize();
    acc = 0;
    releaseVaultFloor();
    if (chamber.simple) {
      surface();
      toast('Returned safely to the street. Your recovered gear is saved.', 5000);
    } else {
      chamber.simple = true;
      for (const p of squad()) motionOf(p).inv = 2;
      toast('Using a simpler vault floor. Your progress is safe.');
    }
  }
  requestAnimationFrame(frame);
}
function playFrame(now) {
  let d = min(0.1, (now - prev) / 1000);
  prev = now;
  gamepad();
  updateScore(d);
  if (!menu) {
    acc += d;
    while (acc >= 1 / 60 && !menu) {
      simulate(1 / 60);
      acc -= 1 / 60;
    }
    if (S.story.visit) renderVisit();
    else {
      camera(d);
      render(S.seconds);
      updateHUD(S.seconds);
    }
  } else if (menu === 'cinema') {
    reelStep(d);
  } else if (menu === 'encounter' && encounter?.rod) {
    moveFloat(d);
  } else if (menu === 'encounter' && encounter?.campScene) {
    drawCampTalk(encounter, d);
  } else if (menu === 'encounter' && encounter?.live) {
    drawInteriorSpeech(d);
  } else if (activeSlot < 0) {
    renderTitle(now);
  } else if (menu === 'minnow') {
    innStep(d);
  } else if (menu === 'camp' && $('common')) {
    commonStep(d);
  } else if ($('model')?.offsetWidth) {
    c = $('model').getContext('2d');
    c.clearRect(0, 0, 420, 350);
    c.save();
    c.translate(184, 302);
    c.scale(3.5, 3.5);
    const preview = menu === 'forge' && isArm(items[focusItem]) ? items[focusItem] : null;
    cat(0, 0, now / 1000, hero(), true, currentScout(), preview);
    c.restore();
    c = ctx;
  }
}
async function boot() {
  makeWorld();
  S = fresh();
  snowfall(0);
  await loadPaint();
  await startTerrainWorker();
  resize();
  setupHUD();
  input();
  $('import').onchange = importFile;
  goHome();
  window.ready = true;
  $('loading').hidden = true;
  prev = performance.now();
  requestAnimationFrame(frame);
}
boot().catch((e) => {
  console.error(e);
  $('loadLabel').textContent =
    'Unable to enter Berlin. ' + (e.asset ? 'Missing illustration · ' + e.asset : 'Please reload the game.');
});
