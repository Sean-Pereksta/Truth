'use strict';
let menu = '',
  focusItem = 'saber',
  category = 'Weapons',
  filter = -1,
  confirmId = '',
  pageRegion = 4,
  station = 'Workbench',
  gearQuery = '',
  gearSort = 'Kit first',
  noticeTime = 0,
  reward = null,
  site = null;
const panel = $('panel'),
  hud = $('hud');
const icon = (id, alt = '', hue = 0) =>
  '<img alt="' + alt + '" src="' + url(id) + '" style="filter:hue-rotate(' + hue + 'deg)" draggable="false">';
const btn = (action, title, cls = '', disabled = false) =>
  '<button class="' +
  cls +
  '" data-do="' +
  action +
  '" ' +
  (disabled ? 'disabled' : '') +
  '>' +
  title +
  '</button>';
const hudButton = (id, k, title, a) =>
  '<button class="round" aria-label="' +
  title +
  '" data-do="' +
  a +
  '" id="' +
  id +
  '"><span></span><kbd>' +
  k +
  '</kbd></button>';
function toast(s, duration = 2800) {
  $('toast').textContent = s;
  $('toast').classList.add('on');
  clearTimeout(noticeTime);
  noticeTime = setTimeout(() => $('toast').classList.remove('on'), duration);
}
function setupHUD() {
  hud.innerHTML =
    '<div id="vitals"><button class="portrait" data-do="bag" aria-label="Inventory">' +
    icon('a0') +
    '</button><div class="gauge hp"><i>♥</i><div id="hp"></div></div><div class="gauge st"><i>ϟ</i><div id="st"></div></div></div>' +
    '<div id="links">' +
    btn('bag', 'Items <kbd>I</kbd>') +
    btn('journal', 'Journal <kbd>J</kbd>') +
    btn('pause', 'Ⅱ', 'pause') +
    '</div>' +
    '<div id="boss"></div><button id="minimap" data-do="map" aria-label="World map"><canvas id="radar" width="300" height="300"></canvas><i>N</i><b id="district"></b></button>' +
    '<button id="lessonStrip" data-do="journal" hidden><strong></strong><span></span></button><div id="task"></div><button id="held" data-do="swap" aria-label="Switch weapon"></button>' +
    '<div id="actions">' +
    hudButton('potion', 'H', 'Heal', 'heal') +
    hudButton('blade', 'LMB', 'Attack', 'attack') +
    hudButton('dodge', 'Space', 'Dash', 'dash') +
    hudButton('power', 'Q', 'Gadget', 'skill') +
    hudButton('orderKey', 'C', 'Special', 'special') +
    hudButton('reserveKey', 'V', 'Second ability', 'reserve') +
    '</div>' +
    '<div id="prompts"><button id="interact" data-do="use"></button><button id="use2" data-do="usePearl"></button></div><div id="intro"></div><div id="tip"></div><div id="hit"></div>';
  setupScouts();
  addMeters();
  setupPadHints();
  $('dodge').querySelector('span').innerHTML = icon('a3');
  $('potion').querySelector('span').innerHTML = icon('e10');
  $('touch').innerHTML = '<div id="stick"><i></i></div>' + btn('reload', 'R', 'reload');
}
// Draw the same branching lanes, bridges and roof footprints the player
// walks through. Terrain and decorative marks only need to be inked once.
let inkedMap;
function inkMap() {
  const sheet = document.createElement('canvas'),
    s = 0.24;
  sheet.width = WX * 2 * s;
  sheet.height = WY * 2 * s;
  const g = sheet.getContext('2d');
  g.translate(sheet.width / 2, sheet.height / 2);
  g.scale(s, s);
  paintSurvey(g);
  return sheet;
}
function paintSurvey(g, view = null, w = 0, h = 0) {
  const roll = seed(922384);
  const inBounds = (p) =>
    !view || (abs(p.x - view.x) < w / (2 * view.s) + 800 && abs(p.y - view.y) < h / (2 * view.s) + 650);
  g.fillStyle = '#afad68';
  g.fillRect(-WX, -WY, WX * 2, WY * 2);
  const base = [
    '#b39364',
    '#82aa7d',
    '#78ac8b',
    '#d0b554',
    '#a2ac56',
    '#ac9963',
    '#4f895e',
    '#c9dfdb',
    '#bab274',
  ];
  for (const z of zones) {
    const m = g.createRadialGradient(z.x, z.y, 480, z.x, z.y, 2350);
    m.addColorStop(0, base[z.r]);
    m.addColorStop(0.71, base[z.r] + 'f0');
    m.addColorStop(1, base[z.r] + '00');
    g.fillStyle = m;
    g.fillRect(z.x - 2350, z.y - 2350, 4700, 4700);
  }
  g.save();
  g.globalAlpha = 0.38;
  g.fillStyle = patterns[1];
  g.fillRect(-WX, -WY, WX * 2, WY * 2);
  g.restore();
  for (let i = 0; i < (view ? 2200 : 6200); i++) {
    let x = (roll() * 2 - 1) * WX,
      y = (roll() * 2 - 1) * WY;
    g.fillStyle = ['#f3dc6b61', '#142d2e3b', '#537b3d67', '#f2ce7a44'][i % 4];
    g.beginPath();
    g.ellipse(x, y, 5 + roll() * 59, 3 + roll() * 20, roll() * PI, 0, TAU);
    g.fill();
  }
  const ribbon = (path, colors, sizes) => {
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let i = 0; i < colors.length; i++) {
      g.strokeStyle = colors[i];
      g.lineWidth = sizes[i];
      g.stroke(path);
    }
  };
  for (const town of towns) {
    const w = town.i ? 277 : 548;
    g.fillStyle = '#d4b780';
    g.beginPath();
    g.ellipse(town.x, town.y, w, w * 0.71, 0, 0, TAU);
    g.fill();
  }
  for (let col = -1; col <= 1; col++) {
    let p = new Path2D();
    for (let y = -WY; y <= WY; y += 30) p.lineTo(river(col, y), y);
    ribbon(
      p,
      ['#455339', '#d5bd80', '#17404c', '#327b8e', patterns[2], '#7bcbbb52'],
      [316, 293, 264, 249, 218, 98],
    );
    for (let y = -WY; y <= WY; y += 44) {
      let x = river(col, y) + sin(y * 5.1) * 76;
      g.fillStyle = '#d9f7ddab';
      g.fillRect(x, y, 29, 6);
    }
  }
  const paths = [];
  for (const road of roads) {
    const p = new Path2D(),
      along = road.y === road.v;
    const n = Math.ceil(hypot(road.x - road.u, road.y - road.v) / 26);
    for (let j = 0; j <= n; j++) {
      let x = road.x + ((road.u - road.x) * j) / n,
        y = road.y + ((road.v - road.y) * j) / n;
      if (along) y += 27 * sin(x * 0.005) * sin((x - river(clamp(round(x / DX), -1, 1), y)) * 0.002);
      else x += x % DX ? 33 * cos(y * 0.006) : 37 * sin(y * 0.004);
      p.lineTo(x, y);
    }
    paths.push([p, road.w * 0.8]);
  }
  const walk = new Path2D();
  for (let y = -1000; y < 50; y += 24) walk.lineTo(northLane(y), y);
  paths.push([walk, 112]);
  for (const [p, w] of paths) ribbon(p, ['#68462e'], [w + 18]);
  for (const [p, w] of paths) ribbon(p, ['#edcf90', patterns[3], '#f8daa994'], [w, w * 0.89, w * 0.89]);
  for (let col = -1; col <= 1; col++) {
    for (let y = -4000; y <= 4000; y += 1000) {
      const x = river(col, y);
      g.fillStyle = '#543026';
      g.fillRect(x - 176, y - 77, 352, 154);
      g.fillStyle = patterns[6];
      g.fillRect(x - 171, y - 60, 342, 120);
      for (let k = -152; k <= 164; k += 37) {
        g.fillStyle = '#896c4d';
        g.fillRect(x + k, y - 56, 5, 110);
      }
    }
  }
  for (let y = -3727; y <= 2273; y += 3000) {
    g.fillStyle = '#6c5342';
    g.fillRect(-WX, y - 23, WX * 2, 46);
    for (let x = -WX; x <= WX; x += 39) {
      g.fillStyle = '#322533';
      g.fillRect(x, y - 29, 12, 58);
    }
    g.fillStyle = '#edcd93';
    g.fillRect(-WX, y - 15, WX * 2, 6);
    g.fillRect(-WX, y + 9, WX * 2, 6);
  }
  for (const o of props) {
    if (!inBounds(o) || !art[o.id] || o.broken || o.action === 'chest') continue;
    const tree = /^n[0-3]$|^s(7|11)$/.test(o.id);
    if (!tree && !o.house && o.w < 50 && !view) continue;
    const image = art[o.id];
    const size = o.w * (tree ? 0.78 : 1);
    const height = min(size * 1.42, (size * image.height) / image.width);
    g.save();
    g.translate(o.x, o.y);
    if (o.flip) g.scale(-1, 1);
    g.drawImage(image, -size / 2, -height * 0.84, size, height);
    g.restore();
  }
  for (let row of rows) {
    g.save();
    g.translate(row.x, row.base);
    g.transform(1, row.slope, 0, 1, 0, 0);
    g.drawImage(art[row.id], 0, -row.h * 0.86, row.w, row.h * 0.97);
    g.restore();
  }
}
function radar(g, w, h, full = false) {
  if (chamber && !full) return vaultMap(g, w, h);
  if (full) updateTrail(fieldGoal(), true);
  if (full && !localAtlas && !streetRegion) return worldPlate(g, w, h);
  const view = full ? atlasView(w, h) : { x: S.x, y: S.y, s: w / 1750 };
  const s = view.s;
  const close = full;
  g.save();
  g.fillStyle = '#44322b';
  g.fillRect(0, 0, w, h);
  g.translate(w / 2, h / 2);
  g.scale(s, s);
  g.translate(-view.x, -view.y);
  if (close) paintSurvey(g, view, w, h);
  else {
    inkedMap ??= inkMap();
    g.drawImage(inkedMap, -WX, -WY, WX * 2, WY * 2);
  }
  if (!full)
    for (const o of caches) {
      if (!S.opened.includes(o.code) && dist(S, o) < 990) g.drawImage(art.n12, o.x - 65, o.y - 76, 130, 105);
    }
  const dot = (o, color, size) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(o.x, o.y, size / s, 0, TAU);
    g.fill();
    g.lineWidth = 2 / s;
    g.strokeStyle = '#172137';
    g.stroke();
  };
  if (close) streetSymbols(g, s);
  else {
    for (let f of foes)
      if (f.hp > 0 && dist(f, S) < 908) dot(f, f.boss ? '#ff5542' : '#d61b23', f.boss ? 12 : 6);
    for (let h of camps) if (dist(h, S) < 902) g.drawImage(art.camp0, h.x - 106, h.y - 106, 212, 212);
  }
  if (lesson()) dot(lesson(), '#6cffe5', full ? 10 : 14);
  drawRouteOnMap(g, s, full);
  if (mate()) {
    dot(S.second, '#912c24', full ? 11 : 10);
    dot(S.second, '#fffbef', full ? 7 : 6);
  }
  if (full) dot(S, '#ffedb9', 21);
  dot(S, '#122032', full ? 18 : 41 / 4);
  dot(S, '#69fff9', full ? 11 : 7);
  g.restore();
}
const setText = (el, s) => {
  if (el.textContent !== s) el.textContent = s;
};
let lastGun = '',
  lastBoss = '',
  lastRad = -1;
function updateHUD(t) {
  updateScouts();
  updateOrderIcon(S, $('orderKey'));
  updateOrderIcon(S, $('reserveKey'), true);
  if (mate()) updateOrderIcon(S.second, $('reserveKey2'), true);
  if (mate()) updateOrderIcon(S.second, $('orderKey2'));
  const i = weapon(),
    general = operation?.boss?.director ? operation.boss : null,
    b = general || activeBoss(),
    z = zones[region()];
  $('hp').style.width = (100 * S.hp) / life() + '%';
  $('st').style.width = (100 * S.stamina) / maxStamina() + '%';
  $('hit').style.opacity = max(P.hit, mate() ? secondBody.hit : 0) * 3;
  $('vitals').title = round(S.hp) + ' / ' + life() + ' health • ' + round(S.stamina) + ' stamina';
  if (lastGun !== i.id + S.kit.gadget) {
    lastGun = i.id + S.kit.gadget;
    $('held').innerHTML =
      icon(i.icon) + '<div><strong>' + i.name + '</strong><small id="ammo"></small></div><kbd>Tab</kbd>';
    $('blade').firstChild.innerHTML = icon(i.icon);
    $('power').firstChild.innerHTML = icon(items[S.kit.gadget].icon);
    $('power').title = items[S.kit.gadget].name;
  }
  updatePadHints();
  setText(
    $('ammo'),
    i.gun
      ? P.reload
        ? 'Reloading…'
        : (S.ammo[i.id] ?? i.magazine) + ' / ' + i.magazine + '    ·    ' + hint(0, 'reload', 'R') + ' reload'
      : P.counter
        ? 'Counter ready'
        : P.charge > 0.42
          ? 'Charged'
          : P.chain
            ? 'Combo   ' + P.combo + ' / 3'
            : 'Hold to charge',
  );
  for (const [id, n] of [
    ['blade', P.cd * i.rate],
    ['dodge', P.roll / 0.72],
    ['power', P.skill / (P.skillMax || 9)],
    ['potion', P.healing / 4],
  ]) {
    $(id).style.setProperty('--cool', clamp(n, 0, 1) * 360 + 'deg');
  }
  $('potion').setAttribute('data-count', S.med);
  if (t < lastRad || t - lastRad > 0.12) {
    radar($('radar').getContext('2d'), 300, 300);
    lastRad = t;
  }
  setText(
    $('district'),
    chamber?.routeTo
      ? 'Guard halls'
      : chamber?.trial
        ? 'Inner vault'
        : chamber
          ? 'Vault ' + (chamber.depth + 1) + ' / 3'
          : z.name + '  ·  ' + hint(0, 'map', 'M'),
  );
  const bossName = general ? generalName : b?.boss.name || '';
  if (lastBoss !== bossName) {
    lastBoss = bossName;
    $('boss').classList.toggle('lastStand', !!general);
    $('boss').innerHTML = b
      ? '<strong>' +
        lastBoss +
        '</strong><div class="gauge"><div id="bhp"></div></div><small id="phase"></small>'
      : '';
  }
  if (b) {
    $('bhp').style.width = (100 * b.hp) / b.max + '%';
    const status = general
      ? generalStatus(operation)
      : 'PHASE ' + ['', 'I', 'II', 'III'][b.phase] + (b.shield > 0 ? '   •   ARMORED' : '');
    const small = W <= 650 || (mate() && (W <= 920 || H <= 650));
    const warning = b.away > 0;
    const caption = warning
      ? 'RETURN' + (small ? '' : ' TO BATTLE') + '  ·  ' + Math.ceil(pursuit.grace - b.away) + ' s'
      : status;
    setText(
      $('phase'),
      small && (warning || teamDistance(b) > 580) ? caption + '  ·  ' + pursuitBearing(b, true) : caption,
    );
    if (general) $('boss').classList.toggle('shielded', !!operation.relay);
  }
  const intro = $('intro');
  intro.classList.toggle('active', !!b && !general && P.intro > 0);
  if (b && !general && P.intro > 0)
    setText(
      intro,
      P.shortcut
        ? 'Shortcut unlocked   ◆   ' + b.boss.name
        : commanderFiles[b.boss.id]
          ? b.boss.name + '    “' + commanderFiles[b.boss.id].voice + '”'
          : b.boss.site + '   ◆   ' + b.boss.name,
    );
  const next = sitesNear();
  $('interact').hidden = !S.hp || (!next && !P.roof && !fallenNear(S));
  setText($('interact'), promptUse(0, fallenNear(S) ? 'Revive Pearl' : P.roof ? 'Descend' : next?.title));
  storyStrip(b);
  const goal = fieldGoal();
  setText(
    $('task'),
    chamber
      ? chamber.won
        ? 'North stairs open'
        : chamber.routeTo
          ? 'Honor guard  •  ' + foes.filter((f) => f.hp > 0 && f.sentry).length + ' left'
          : chamber.trial
            ? 'Inner vault  •  Extreme'
            : 'Defeat ' + eliteName(chamber.v, chamber.depth)
      : defense
        ? 'Wave ' + defense.wave + ' / 3 • Supplies ' + defense.health + '%'
        : b && (b.away > 0 || teamDistance(b) > 580)
          ? pursuitBearing(b)
          : general
            ? operation.relay
              ? 'Disable relay  ·  ' + round(teamDistance(operation.relay) / 10) + ' m'
              : 'Strike the General'
            : goal && !b
              ? ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'][
                  mod(round((angle(S, nextBearing(goal)) * 4) / PI), 8)
                ] +
                '  ' +
                (goal.name || 'Waypoint') +
                '   ' +
                round(waypointDistance(goal) / 10) +
                ' m'
              : '',
  );
  $('tip').hidden = !!mate() || !!chamber || !S.guide || !!menu || !!b || S.seconds > 23 || !!next;
  if (!$('tip').hidden) setText($('tip'), padGuide(0));
}

function pursuitBearing(b, compact = false) {
  const home = { x: b.hx, y: b.hy };
  const scout = S.hp ? S : mate() || S;
  const goal = dist(scout, home) > pursuit.post ? home : b;
  const arrow = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'][mod(round((angle(scout, goal) * 4) / PI), 8)];
  return (
    arrow +
    '  ' +
    (compact ? '' : (goal === home ? 'Battle site' : 'Boss') + '  ·  ') +
    round(dist(scout, goal) / 10) +
    ' m'
  );
}
const names = {
  controls: 'Controller setup',
  minnow: 'The Copper Minnow',
  lesson: 'Orchard Camp',
  camp: 'Resistance camp',
  bag: 'Items',
  growth: 'Level up',
  map: 'Railway atlas',
  journal: 'Field journal',
  pause: 'Paused',
  forge: 'Resistance workshop',
  shop: 'Quartermaster',
  inn: 'The Lantern Inn',
  station: 'Railway office',
  mill: 'Mill loft',
  vault: 'Hidden bunker',
  roof: 'Watchtower',
  down: 'Rescue party',
  prize: 'Recovered equipment',
};
const groups = ['Ranged', 'Melee', 'Armor', 'Caps', 'Boots', 'Trinkets', 'Gadgets', 'Supplies', 'Collection'];
const stationNames = ['Workbench', 'Armory', 'Engineering', 'Salvage', 'Research', 'Trophies'];
const tab = (a, k, title, current) => btn(a + ':' + k, title, k === current ? 'selected' : '');
function show(next, selectedId = null) {
  atlasCursor = null;
  for (const s of seats) {
    s.repeatDir = -1;
    s.waitNeutral = !!next && (s.buttons.slice(12, 16).some(Boolean) || hypot(s.left.x, s.left.y) > 0.41);
  }
  if (next !== 'controls') {
    captureAction = '';
    testButtons = false;
  }
  if (next !== 'pause') disconnected = -1;
  if (next === 'down' || next === 'prize') save();
  if (next) {
    clearTimeout(noticeTime);
    $('toast').classList.remove('on');
  }
  // Put notifications above the current prompts. A shop or camp can
  // have different actions in range of the two scouts at the same time.
  (next ? document.body : $('prompts')).append($('toast'));
  if (menu === 'vault' && next !== 'vault' && !chamber) cancelVaultPrep();
  menu = next;
  $('visitHUD').hidden = !!next || !S.story.visit;
  document.body.classList.toggle('inVisit', !!S.story.visit && !next);
  panel.classList.toggle('onCover', onCover(next));
  if (!menu || !mate()) playerMenu = 0;
  confirmId = '';
  gearQuery = '';
  resetControls();
  if (!menu) {
    panel.hidden = true;
    hud.hidden = false;
    $('touch').hidden = false;
    panel.innerHTML = '';
    field.focus();
    prev = performance.now();
    return;
  }
  if (menu === 'camp') campPlot = selectedId != null ? +selectedId : 9;
  if (menu === 'vault' && site?.action === 'vault') prepareVaultFloor(entryNumber(site), 0);
  if (menu === 'prize' && chamber?.won && !chamber.trial && chamber.depth < 2)
    prepareVaultFloor(chamber.v, chamber.depth + 1);
  if (menu === 'pause') pauseSection = 0;
  if (menu === 'bag') {
    focusItem = selectedId || weapon(currentScout()).id;
    category = itemTab(items[focusItem]);
    filter = -1;
  }
  if (menu === 'growth') {
    studyTab = selectedId === 'abilities' ? 2 : 0;
    studyOrder = currentScout().special;
    focusItem = studyTab === 2 ? studyOrder : '';
  }
  if (menu === 'forge') {
    station = 'Workbench';
    focusItem = weapon(currentScout()).id;
    filter = -1;
  }
  if (menu === 'shop') {
    category = 'Weapons';
    filter = -1;
    focusItem = '';
  }
  if (menu === 'map' || menu === 'journal') pageRegion = region();
  if (menu === 'journal') {
    const k = questFocus() || 'main';
    if (k === 'main' || k === 'showdown') openJournalTab(0);
    else openJournalTab(1, +k.slice(1));
  }
  if (menu === 'map') {
    localAtlas = streetRegion = false;
    atlasTab = 'Route';
    updateTrail(fieldGoal(), true);
  }
  hud.hidden = true;
  $('touch').hidden = true;
  panel.hidden = false;
  refresh();
}
function reveal(id, origin, boss, duplicate = 0) {
  reward = { id, origin, boss, duplicate };
  show('prize');
  for (const [j, n] of [0, 1, 2, 3].entries())
    setTimeout(() => tone(['swap', 'heal', 'craft', 'parry'][n]), 120 * j);
}
function resourcesBar() {
  return (
    '<div class="purse"><i>◈</i> ' +
    S.coins +
    ' <span>crowns</span> ' +
    icon('e11') +
    S.scrap +
    ' <span>scrap</span> ' +
    icon('e15') +
    S.keys +
    '</div>'
  );
}
function refresh(keep) {
  if (menu === 'cinema') return;
  if (menu === 'encounter') return readEncounter(keep);
  if (onCover(menu)) {
    renderCover(keep);
    return;
  }
  atlasCursor = null;
  const old = panel.querySelector('.scroll')?.scrollTop || 0,
    focus = document.activeElement?.dataset?.do;
  let body;
  if (['bag', 'shop'].includes(menu)) body = inventory();
  else if (menu === 'growth') body = growthMenu();
  else if (menu === 'forge') body = workshop();
  else if (menu === 'controls') body = controllerPanel();
  else if (menu === 'map') body = railwayAtlas();
  else if (menu === 'journal') body = questJournal();
  else if (menu === 'prize') body = prize();
  else if (menu === 'minnow') body = tapMenu();
  else body = service();
  panel.innerHTML =
    '<main class="' +
    menu +
    '"><header>' +
    (isCharacterPage(menu)
      ? itemsHeader()
      : menu === 'forge' || menu === 'shop'
        ? merchantHeader()
        : '<div><small>OPERATION WHISKERFALL &nbsp; / &nbsp; ' +
          regionNames[region()].toUpperCase() +
          '</small><h1>' +
          (menu === 'camp' ? campNames[region()] : names[menu]) +
          '</h1></div>' +
          resourcesBar() +
          (menu === 'down' ? '' : btn('close', '×', 'close'))) +
    '</header>' +
    body +
    '<footer id="padHelp" hidden></footer></main>';
  lastPanelHints = '';
  menuHints();
  if (menu === 'minnow') seatView();
  if (menu === 'camp' && $('common')) drawCommon();
  if (['bag', 'growth', 'forge', 'shop'].includes(menu))
    panel.querySelector('nav .selected')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if (menu === 'journal') {
    panel.querySelector('.bookList .current')?.scrollIntoView({ block: 'nearest' });
    panel.querySelector('.bookIndex .selected')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    panel.querySelector('.bookNav .selected')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  if ($('gearQuery')) $('gearQuery').value = gearQuery;
  if ($('atlas')) {
    const cv = $('atlas');
    radar(cv.getContext('2d'), cv.width, cv.height, true);
    cv.onclick = (e) => {
      const b = cv.getBoundingClientRect(),
        view = atlasView(cv.width, cv.height),
        x = view.x + (((e.clientX - b.left) / b.width - 0.5) * cv.width) / view.s,
        y = view.y + (((e.clientY - b.top) / b.height - 0.5) * cv.height) / view.s;
      if (atlasLabelHit((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height)) return;
      pageRegion = zone(x, y);
      S.mark = { x, y, name: 'Waypoint' };
      save();
      refresh(true);
    };
  }
  if (keep && panel.querySelector('.scroll')) panel.querySelector('.scroll').scrollTop = old;
  const target =
    keep && [...panel.querySelectorAll('[data-do]')].find((b) => b.dataset.do === focus && !b.disabled);
  const first =
    target ||
    panel.querySelector('.grid .pick.selected,.orderTile.active') ||
    panel.querySelector('.statPlus:not(:disabled)') ||
    panel.querySelector('button.primary:not(:disabled)') ||
    panel.querySelector('nav button.selected,.bookIndex button.selected,button.selected') ||
    panel.querySelector('button');
  first?.focus({ preventScroll: true });
  if (activeInput !== -1) first?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
function selectedGroup() {
  let list;
  if (menu === 'forge') {
    list = S.bag
      .map((id) => items[id])
      .filter(
        (i) =>
          station === 'Salvage' ||
          (station === 'Workbench' && i.group === 'Weapons') ||
          (station === 'Armory' && ['Armor', 'Charms'].includes(i.group)) ||
          (station === 'Engineering' && i.group === 'Gadgets'),
      );
    if (station === 'Research') list = shopPool.filter((i) => !S.bag.includes(i.id) && canResearch(i));
  } else if (menu === 'shop') list = shopPool.filter((i) => i.region === region() && i.group === category);
  else
    list =
      category === 'Collection' ? all : S.bag.map((id) => items[id]).filter((i) => itemTab(i) === category);
  const query = gearQuery.trim().toLowerCase().split(/\s+/);
  const label = (i) => [i.name, i.kind, i.group, regionNames[i.region], i.slot].join(' ').toLowerCase();
  return list
    .filter((i) => (filter < 0 || i.rarity === filter) && query.every((word) => label(i).includes(word)))
    .sort((a, b) => {
      const alpha = a.name.localeCompare(b.name);
      if (gearSort === 'Name') return alpha;
      if (gearSort === 'Rank') return level(b.id) - level(a.id) || alpha;
      if (gearSort === 'Rarity') return b.rarity - a.rarity || alpha;
      return (
        Number(S.fav.includes(b.id)) - Number(S.fav.includes(a.id)) ||
        Number(equipped(currentScout(), b.id)) - Number(equipped(currentScout(), a.id)) ||
        b.rarity - a.rarity ||
        alpha
      );
    });
}
function pick(i) {
  const id = i.id,
    locked = category === 'Collection' && menu === 'bag' && !S.found.includes(id);
  return (
    '<button class="pick ' +
    (focusItem === id ? 'selected' : '') +
    '" title="' +
    (locked ? 'Undiscovered' : i.name + (itemOwner(id) ? ' · ' + itemOwner(id) : '')) +
    '" style="--rare:' +
    colors[i.rarity] +
    '" data-do="pick:' +
    id +
    '">' +
    (locked ? '<b>?</b>' : icon(i.icon, '', i.hue)) +
    (equipped(currentScout(), id)
      ? '<em>' + (i.group === 'Weapons' ? currentScout().load.indexOf(id) + 1 : '✓') + '</em>'
      : heldByOther(currentScout(), id)
        ? '<em class="loaned">' + itemOwner(id) + '</em>'
        : '') +
    (S.fav.includes(id) ? '<i>★</i>' : '') +
    (level(id) > 1 ? '<small>' + (isArm(i) ? 'Lv. ' + level(id) : '+' + (level(id) - 1)) + '</small>' : '') +
    '</button>'
  );
}
function matchingGear() {
  const list = selectedGroup();
  if (!list.some((i) => i.id === focusItem)) focusItem = list[0]?.id;
  return list;
}
function gearGrid(list) {
  return (
    '<div class="grid">' +
    list.map(pick).join('') +
    '</div>' +
    (!list.length ? '<p>No matching gear. Try another filter or category.</p>' : '')
  );
}
function refineGear() {
  const list = matchingGear(),
    grid = panel.querySelector('.shelf .scroll');
  confirmId = '';
  grid.innerHTML = gearGrid(list);
  grid.scrollTop = 0;
  panel.querySelector('.sort small').textContent = list.length;
  panel.querySelector('.detail').innerHTML = details(items[focusItem]);
}
function roster() {
  let list = matchingGear();
  const bench = menu === 'forge' && station === 'Workbench';
  const label = bench ? 'Weapons' : menu === 'forge' ? station : category;
  return (
    '<section class="shelf">' +
    (menu === 'bag' && category === 'Trinkets'
      ? btn('category:Memories', 'View keepsakes', 'keepButton')
      : '') +
    '<div class="sort"><h2>' +
    label +
    ' <small>' +
    list.length +
    '</small></h2><select id="filter" aria-label="Rarity"><option value="-1">All rarities</option>' +
    ranks
      .map((r, n) => '<option value="' + n + '" ' + (n === filter ? 'selected' : '') + '>' + r + '</option>')
      .join('') +
    '</select></div><div class="gearSearch"><input type="search" id="gearQuery" aria-label="Search equipment" maxlength="60" placeholder="Name, type or region…" autocomplete="off"><select id="gearSort" aria-label="Sort equipment">' +
    ['Kit first', 'Name', 'Rank', 'Rarity']
      .map((s) => '<option ' + (gearSort === s ? 'selected' : '') + '>' + s + '</option>')
      .join('') +
    '</select></div><div class="scroll">' +
    gearGrid(list) +
    '</div>' +
    (bench
      ? '<div class="benchModel"><canvas id="model" width="420" height="350" aria-label="Weapon preview"></canvas><small>PREVIEW &nbsp; · &nbsp; ' +
        scoutNames[playerMenu].toUpperCase() +
        '</small></div>'
      : '') +
    '</section><section class="detail">' +
    details(items[focusItem]) +
    '</section>'
  );
}
function itemStats(i) {
  if (!i) return {};
  if (i.group === 'Weapons')
    return {
      Damage: power(i, currentScout()),
      ...(i.pellets > 1 ? { Pellets: i.pellets } : {}),
      Reach: weaponReach(i),
      Rate: +(i.blade ? 1 / bladeInterval(i) : i.rate).toFixed(2),
      ...(i.gun
        ? {
            Magazine: i.magazine,
            'Reload (s)': +weaponReload(i).toFixed(2),
            'Spread (°)': +((weaponSpread(i, currentScout()) * 180) / PI).toFixed(2),
          }
        : {}),
    };
  if (i.slot === 'gadget') return { Rank: level(i.id), 'Cooldown (s)': +(9 - level(i.id) * 0.62).toFixed(2) };
  return Object.fromEntries(
    [
      ['Health', 'health'],
      ['Defense %', 'armor'],
      ['Speed %', 'speed'],
      ['Power %', 'bonus'],
    ]
      .filter(([, k]) => i[k])
      .map(([n, k]) => [n, round(stats(i, k) * (k === 'health' ? 1 : 100))]),
  );
}
function card(i, compare = true) {
  const alt = isArm(i)
    ? currentScout()
        .load.map((id) => items[id])
        .find((j) => itemTab(i) === itemTab(j)) || weapon(currentScout())
    : items[currentScout().kit[i.slot]];
  const vs = compare && alt && alt.id !== i.id ? itemStats(alt) : {};
  return (
    '<div class="itemArt" style="--rare:' +
    colors[i.rarity] +
    '">' +
    icon(i.icon, '', i.hue) +
    '</div><small style="color:' +
    colors[i.rarity] +
    '">' +
    ranks[i.rarity].toUpperCase() +
    '  ◆  ' +
    (i.kind || i.slot).toUpperCase() +
    '  •  ' +
    (isArm(i) ? 'LV. ' + level(i.id) : ['', 'I', 'II', 'III', 'IV', 'V'][level(i.id)]) +
    '</small><h2>' +
    i.name +
    '</h2><p>' +
    i.info +
    (matchingHelm(i.id) ? ' Comes with the ' + items[matchingHelm(i.id)].name + '.' : '') +
    '</p>' +
    traitDetails(i, currentScout()) +
    (Object.keys(vs).length ? '<small>Against ' + alt.name + '</small>' : '') +
    '<dl>' +
    Object.entries(itemStats(i))
      .map(([k, v]) => {
        const diff = vs[k] != null ? +(v - vs[k]).toFixed(2) : 0;
        return (
          '<dt>' +
          k +
          '</dt><dd>' +
          v +
          (diff
            ? '<span class="' +
              ((['Cooldown (s)', 'Reload (s)', 'Spread (°)'].includes(k) ? diff < 0 : diff > 0)
                ? 'up'
                : 'low') +
              '">' +
              (diff > 0 ? ' ↑ ' : ' ↓ ') +
              abs(diff) +
              '</span>'
            : '') +
          '</dd>'
        );
      })
      .join('') +
    '</dl>'
  );
}
function cost(i) {
  if (isArm(i)) return weaponCost(i, 1);
  const l = level(i.id);
  return { scrap: 4 * l + 2, parts: l < 2 ? 0 : l - 1, r: i.region };
}
function modText(i) {
  const l = level(i.id);
  if (l === 5) return 'Fully upgraded';
  if (i.id === 'hook')
    return ['', 'Remove shields', 'Reel in enemies', 'Chain up to four pulls', 'Aerial finisher'][l];
  return i.gun
    ? [
        '',
        'Tighter spread',
        'Quicker reload',
        ['rocket', 'homing', 'explosive'].includes(i.mechanic) ? 'Larger blast' : 'Piercing rounds',
        'Incendiary shots',
      ][l]
    : i.blade
      ? ['', 'Sharper edge', 'Extended reach', 'Tempered edge', 'Ignite on hit'][l]
      : i.slot === 'gadget'
        ? 'Greater reach and faster recovery'
        : 'Improve worn bonuses';
}
function canScrap(i) {
  return (
    !worn(i.id) &&
    !S.fav.includes(i.id) &&
    i.rarity < 4 &&
    i.id !== 'smoke' &&
    i.id !== 'signal_ruby' &&
    bossOwner(i.id) < 0 &&
    !keeperOf(i.id)
  );
}
function details(i) {
  if (!i) return '<p>Select equipment to inspect it.</p>';
  const id = i.id,
    owned = S.bag.includes(id),
    fav = S.fav.includes(id),
    market = menu === 'shop',
    forge = menu === 'forge';
  if (menu === 'bag' && category === 'Collection' && !S.found.includes(id))
    return (
      '<small>' +
      ranks[i.rarity] +
      ' • ' +
      i.slot +
      '</small><h2>' +
      i.name +
      '</h2><p>' +
      source(i) +
      '</p>' +
      traitDetails(i, currentScout()) +
      huntButton(i)
    );
  let actions = '';
  if (market)
    actions = btn(
      'buy',
      owned ? 'Owned' : 'Buy  •  ' + salePrice(i) + ' crowns',
      'primary',
      owned || S.coins < salePrice(i),
    );
  else if (forge && station === 'Research')
    actions = btn(
      'make',
      'Build  •  ' + (9 + i.rarity * 3) + ' scrap',
      'primary',
      S.scrap < 9 + i.rarity * 3,
    );
  else if (forge && station !== 'Salvage' && isArm(i)) {
    return weaponBench(i);
  } else if (forge && station !== 'Salvage') {
    const l = level(id),
      a = cost(i);
    actions =
      '<p class="next">' +
      modText(i) +
      '</p>' +
      (l < 5
        ? btn(
            'upgrade',
            'Upgrade  •  ' + a.scrap + ' scrap' + (a.parts ? ' + ' + a.parts + ' ' + resources[a.r] : ''),
            'primary',
            S.scrap < a.scrap || S.parts[a.r] < a.parts,
          ) +
          (a.parts
            ? '<small>Held   ' + S.parts[a.r] + ' ' + resources[a.r] + '  •  ' + regionNames[a.r] + '</small>'
            : '')
        : '');
  } else if (owned) {
    if (!forge) {
      actions += equipping(i);
      actions += btn('favorite', fav ? '★  Favorite' : '☆  Favorite');
      actions += btn('trackForge', 'Upgrade at workshop');
    }
    actions += btn(
      'salvage',
      canScrap(i)
        ? (confirmId === id ? 'Confirm salvage' : 'Salvage') +
            '  •  +' +
            salvageValue(i) +
            ' scrap' +
            (reclaimParts(i) ? ' + ' + reclaimParts(i) + ' ' + resources[i.region] : '')
        : 'Salvage protected',
      confirmId === id ? 'warn' : '',
      !canScrap(i),
    );
  } else actions = '<p>' + source(i) + '</p>' + huntButton(i);
  const route =
    owned && menu === 'bag' && category === 'Collection' && i.group === 'Armor'
      ? '<p>' + source(i) + '</p>' + huntButton(i)
      : '';
  return card(i) + '<div class="actions">' + actions + route + '</div>';
}
const salvageValue = (i) =>
  3 + i.rarity * 2 + (isArm(i) ? floor((S.workbench[i.id]?.scrap || 0) / 2) : (level(i.id) - 1) * 3);
const localRate = (r) => 1 - (S.dead.includes(r) ? 0.3 : 0) - (benefitAt('market', r) ? 0.1 : 0);
const salePrice = (i) => round(i.price * localRate(region()));
function source(i) {
  return originFor(i.id).text;
}
const abilityHelp = {
  airstrike: 'A twin-engine bomber drops three charges across your aim.',
  bomber: 'Three aircraft sweep nine blast zones. Aim ahead of a moving target.',
  shockwave: 'A gold shock front shatters guards and hurls enemies back.',
  medic_drop: 'A parachute brings a medical kit. Allies near the landing recover up to 65 health.',
  field_supply: 'A supply chute restores stamina, refills both equipped guns and adds one team medkit.',
  gravity_well:
    'Draw ordinary enemies into a vortex for five seconds. Bosses resist the pull and take pulse damage.',
  grapple_hook: 'Aim at a guard. Reel them in until the chain reaches cover. Bosses resist this hook.',
  dashstep: 'Surge forward with a moment of protection. Walls, water and locked gates stop the dash.',
  venom_fan: 'Seven piercing darts stack up to five doses of poison for three seconds.',
  overdrive: 'For six seconds, shots recover 45% faster. Watch ammunition and heat.',
  reinforcements: 'Call two rifle scouts for eight seconds of covering fire.',
  minefield: 'Arm six proximity mines around you. Each lasts up to 15 seconds.',
  vital_siphon: 'Drain up to three enemies in front of you. Recover 30% of the damage dealt.',
  orbiting_blades:
    'For eight seconds, four blades cut through enemies they touch. Keep moving to land more hits.',
  revival_beacon:
    'Heal nearby allies for five seconds. A downed scout recovers after two seconds inside the circle.',
};
// Ability selection and upgrades share the Level page.
function updateArmorPin(p, node) {
  const trait = traitFor(p);
  if (!trait) {
    if (!node.hidden) node.hidden = true;
    return;
  }
  if (node.hidden) node.hidden = false;
  if (node.dataset.id !== p.kit.armor) {
    const item = items[p.kit.armor];
    node.dataset.id = item.id;
    node.innerHTML = icon(item.icon, '', item.hue);
    node.title = item.name + ' • ' + trait.name + '\n' + trait.info;
    node.style.setProperty('--light', traitColors[trait.row] || '251,207,118');
    node.removeAttribute('data-left');
  }
  const left = Math.ceil(traitTime(p));
  if (node.dataset.left !== String(left)) {
    node.dataset.left = left;
    node.setAttribute(
      'aria-label',
      trait.name +
        ' · ' +
        (left ? left + ' seconds left' : trait.cooldown ? 'Ready' : 'Passive') +
        ' · Inspect armor',
    );
  }
}
function updateOrderIcon(p, node, second = false) {
  const a = orders[second ? p.rpg.reserve : p.special];
  node.hidden = !a;
  if (!a) return;
  if (second) setText(node.querySelector('kbd'), reserveHint(Number(p !== S)));
  if (node.dataset.order !== a.id) {
    node.dataset.order = a.id;
    node.firstElementChild.innerHTML = orderImage(a);
    node.title = a.name + ' · ' + orderBoost(p, a).cooldown + 's';
    node.setAttribute('aria-label', node.title);
  }
  const left = second ? chargeReserve(p) : chargeLeft(p);
  node.style.setProperty(
    '--cool',
    clamp(left / (second ? p.rpg.reserveDuration : p.specialDuration || a.cooldown), 0, 1) * 360 + 'deg',
  );
  if (left > 0) node.dataset.left = Math.ceil(left);
  else if (node.hasAttribute('data-left')) delete node.dataset.left;
}
function inventory() {
  const market = menu === 'shop',
    tabs = market ? ['Weapons', 'Armor', 'Charms', 'Provisions'] : groups;
  if (!tabs.includes(category) && !['Memories', 'Materials'].includes(category)) category = tabs[0];
  let main;
  if (category === 'Memories') main = memoryShelf(currentScout());
  else if (category === 'Supplies' || category === 'Materials' || category === 'Provisions') {
    main =
      '<section class="wide scroll"><h2>' +
      category +
      '</h2>' +
      (market
        ? ''
        : btn(
            'category:' + (category === 'Materials' ? 'Supplies' : 'Materials'),
            category === 'Materials' ? 'Show supplies' : 'View materials',
          )) +
      '<div class="cards">' +
      (category === 'Materials'
        ? resources
            .map(
              (r, n) =>
                '<article>' +
                icon('e11', '', n * 34) +
                '<h3>' +
                r +
                ' × ' +
                S.parts[n] +
                '</h3>' +
                btn('resource:' + n, regionNames[n]) +
                '</article>',
            )
            .join('')
        : '<article>' +
          icon('e10') +
          '<h3>Medkits × ' +
          S.med +
          '</h3>' +
          btn(
            market ? 'buyMed' : 'heal',
            market ? 'Buy • 8 crowns' : 'Heal 65 HP',
            'primary',
            market
              ? S.coins < 8
              : !S.med || currentScout().hp >= life(currentScout()) || motionOf(currentScout()).healing > 0,
          ) +
          '</article><article>' +
          icon('e15') +
          '<h3>Safe keys × ' +
          S.keys +
          '</h3>' +
          (market ? btn('buyKey', 'Buy • 15 crowns', '', S.coins < 15) : '<p>Use at a locked safe.</p>') +
          '</article>') +
      '</div></section>';
  } else main = roster();
  const tabsBar = market
    ? '<nav>' + tabs.map((k) => tab('category', k, k, category)).join('') + '</nav>'
    : itemNav();
  const side = market
    ? '<aside>' +
      icon('a10') +
      '<h2>' +
      regionNames[region()] +
      '</h2><p>' +
      (localRate(region()) < 1
        ? 'Local goods • ' + round(100 * (1 - localRate(region()))) + '% off'
        : 'Local goods and supplies') +
      '</p></aside>'
    : scoutCard(currentScout());
  return tabsBar + '<div class="layout">' + side + main + '</div>';
}
let trophyGroup = 'Keepers';
const trophyGroups = {
  Keepers: keepers,
  get Commanders() {
    return bosses.filter((b) => b.major);
  },
  get Captains() {
    return bosses.filter((b) => !b.major);
  },
};
const trophyWon = (b) => (b.keeper ? S.trials.includes(b.index) : S.dead.includes(b.id));
function trophyShelf() {
  const tabs = Object.entries(trophyGroups)
    .map(([name, list]) =>
      tab('trophy', name, name + '  ' + list.filter(trophyWon).length + ' / ' + list.length, trophyGroup),
    )
    .join('');
  const cards = trophyGroups[trophyGroup]
    .map((b) => {
      const won = trophyWon(b),
        item = items[b.keeper ? b.item : bossDrops[b.id]];
      const sprite = b.keeper ? 'keeper' + b.index + '-0' : 'stance' + b.mode;
      const hint = b.keeper ? '<small>' + armorTraits[b.item].name + '</small>' : '';
      const destination = b.keeper ? 'vaultPin:' + b.v : 'boss:' + b.id;
      const button =
        won && S.bag.includes(item.id)
          ? btn('inspectDrop:' + item.id, 'Inspect gear')
          : btn(destination, won ? 'Defeated' : 'Track', '', won);
      return (
        '<article class="' +
        (won ? '' : 'locked') +
        '"><div class="trophy">' +
        icon(sprite, b.name) +
        icon(item.icon, '', item.hue) +
        '</div>' +
        '<small>' +
        regionNames[b.r] +
        (won ? '  ✓' : '') +
        '</small><h3>' +
        b.name +
        '</h3><p>' +
        item.name +
        '</p>' +
        hint +
        button +
        '</article>'
      );
    })
    .join('');
  return (
    '<section class="wide scroll"><div class="wrap trophyTabs">' +
    tabs +
    '</div><div class="cards trophyShelf">' +
    cards +
    '</div></section>'
  );
}
function workshop() {
  const left =
    '<aside><div class="forgeView" style="background-image:url(' +
    url('shop') +
    ')"></div><h2>Bruno’s forge</h2><p>Workshop level ' +
    (1 + S.dead.filter((id) => id < 9).length) +
    '</p><div class="medals">' +
    bosses
      .slice(0, 9)
      .map((b) => '<i class="' + (S.dead.includes(b.id) ? 'earned' : '') + '">◆</i>')
      .join('') +
    '</div><p>' +
    (station === 'Research'
      ? 'Defeat a captain or commander for Uncommon plans. Free two regions for Rare plans.'
      : 'Collect district materials from chests, guards and supply crates.') +
    '</p></aside>';
  return (
    '<nav>' +
    stationNames.map((k) => tab('station', k, k, station)).join('') +
    '</nav><div class="layout">' +
    left +
    (station === 'Trophies' ? trophyShelf() : roster()) +
    '</div>'
  );
}

// The quest book and railway atlas live in train/journal.js and train/atlas.js.
function prize() {
  const i = items[reward.id],
    b = reward.boss;
  return (
    '<div class="reveal"><small>' +
    (b ? b.name + ' defeated' : reward.origin) +
    '</small>' +
    icon(i.icon, '', i.hue) +
    '<small style="color:' +
    colors[i.rarity] +
    '">' +
    ranks[i.rarity].toUpperCase() +
    '</small><h2>' +
    i.name +
    '</h2>' +
    (reward.duplicate
      ? '<p><strong>Duplicate recycled &nbsp; +' + reward.duplicate + ' scrap</strong></p>'
      : '') +
    '<p>' +
    i.info +
    (!reward.duplicate && matchingHelm(i.id)
      ? ' Comes with the ' + items[matchingHelm(i.id)].name + '.'
      : '') +
    '</p>' +
    traitDetails(i, currentScout()) +
    (b?.keeper
      ? '<p>Inner vault cleared. ' +
        (!reward.duplicate && b.drops.length > 1 && !matchingHelm(b.item)
          ? items[b.drops[1]].name + ' recovered. '
          : '') +
        'Two safe keys and 166 crowns recovered.</p>'
      : b
        ? '<p>' +
          (b.id < 9 ? regionNames[b.r] + ' liberated. Civilians return and local prices drop. ' : '') +
          (b.id === 4 ? 'Rail travel unlocked. Hook equipped. ' : '') +
          'Supply key and regional parts recovered.</p>'
        : '') +
    (b && b.id < 9 && generalReady()
      ? '<p><strong>All nine regions liberated!</strong> General Adolph Whiskers is waiting in central Berlin.</p>'
      : '') +
    '<div class="wrap">' +
    (b && b.id < 9 && generalReady() ? btn('trackGeneral', 'Track final battle', 'primary') : '') +
    (b && commanderFiles[b.id] && S.story.bosses[b.id] == null
      ? btn('surrender:' + b.id, 'Hear surrender')
      : '') +
    btn('inspect', 'Inspect gear') +
    btn('close', 'Continue', 'primary') +
    '</div></div>'
  );
}
function service() {
  let r = region(),
    content = '',
    artID = 'b6';
  switch (menu) {
    case 'pause':
      return patrolMenu();
    case 'down':
      artID = 'e10';
      content =
        '<h2>Back on your paws</h2><p>The medics can get you back to safety. You keep your equipment and discoveries.</p>' +
        btn('rescue', 'Return to safety', 'primary');
      break;
    case 'station':
      artID = 'b3';
      content =
        '<h2>Night express</h2><p>' +
        (S.dead.includes(4)
          ? 'All main stations are connected.'
          : 'Defeat the Marshal east of Whisker Crossing to reopen the railway.') +
        '</p><div class="wrap">' +
        (S.dead.includes(4)
          ? zones.map((z) => btn('train:' + z.r, z.name, '', r === z.r)).join('')
          : btn('boss:4', 'Track the Marshal', 'primary')) +
        '</div>' +
        (benefit('station')
          ? '<h3>Restored platforms</h3>' + btn('quietLine', 'Füssen · express', 'primary')
          : '') +
        (S.story.press
          ? '<h3>Otto’s camp line</h3><div class="wrap">' +
            campNames.map((name, i) => btn('campLine:' + i, name)).join('') +
            '</div>'
          : '');
      break;
    case 'inn':
      artID = 'b6';
      content =
        '<h2>A warm bed</h2><p>Rest until the next watch to restore health, stamina and gadget charge.</p>' +
        btn('rest', 'Rest here', 'primary');
      break;
    case 'vault':
      artID = 'gate' + r;
      content = vaultMenu(site);
      break;
    case 'mill': {
      let code = 1000 + sites.indexOf(site),
        used = S.opened.includes(code);
      artID = 'farm0';
      content =
        '<h2>' +
        site.title +
        '</h2><p>' +
        (used
          ? 'The supply compartment is empty.'
          : 'A courier left a key and a medkit behind the grain sacks.') +
        '</p>' +
        btn('search', used ? 'Recovered' : 'Search', 'primary', used);
      break;
    }
    case 'lesson':
      return lessonBrief();
    case 'camp':
      return campMenu(r);
  }
  return (
    '<div class="service"><div class="illustration ' +
    (menu === 'pause' ? 'fill' : '') +
    '" style="background-image:url(' +
    url(artID) +
    ')"></div><section class="scroll">' +
    content +
    '</section></div>'
  );
}
function mark(o, name) {
  S.mark = { x: o.x, y: o.y, name: name || o.name || o.title || 'Waypoint' };
  show('');
  save();
  toast('Tracking   •   ' + S.mark.name);
}
function forgeNearby() {
  return sites.filter((p) => p.action === 'forge').sort((a, b) => dist(a, S) - dist(b, S))[0];
}
function menuAct(a) {
  if (!a) return;
  const [op, arg] = a.split(':'),
    n = +arg,
    i = items[focusItem],
    id = focusItem;
  if (onCover(menu)) {
    coverAction(op, arg);
    return;
  }
  if (menu === 'encounter') return respond(op, arg);
  if (menu === 'cinema') return filmAction(op, arg);
  if (atlasCursor && op === 'close') {
    setPinCursor(false);
    return;
  }
  if (menu === 'controls') {
    controlChange(op, arg);
    return;
  }
  if (menu === 'minnow') {
    innAction(op, arg);
    return;
  }
  if (menu === 'down' && op !== 'rescue') return;
  if (menu === 'pause' && patrolAction(op, n)) return;
  if (menu === 'camp' && campAction(op, arg)) return;
  if ((menu === 'journal' || (menu === 'map' && op === 'rematch')) && journalAction(op, arg)) return;
  if (menu === 'growth' && studyAction(op, arg)) return;
  if (op !== 'salvage' && op !== 'new') confirmId = '';
  tone('click');
  if (['growth', 'bag', 'pause', 'journal', 'map', 'shop', 'forge'].includes(op)) {
    if (isCharacterPage(op) && menu === op) return;
    let r = pageRegion,
      keep = (menu === 'map' && op === 'journal') || (menu === 'journal' && op === 'map');
    show(op);
    if (keep) {
      pageRegion = r;
      refresh();
    }
    return;
  }
  switch (op) {
    case 'surrender':
      surrender(n);
      return;
    case 'endMission':
      if (operation?.range) return endTraining();
      if (operation) endOperation();
      show('');
      save();
      return;
    case 'acceptLesson':
      if (menu === 'lesson') finishLesson();
      return;
    case 'resumeLesson':
      if (lesson()) {
        S.mark = null;
        show('');
        save();
      }
      return;
    case 'controllers':
      setupReturn = 'pause';
      configScout = activeInput < 0 ? playerMenu : activeInput;
      show('controls');
      return;
    case 'partner':
      if (togglePartner()) show('');
      return;
    case 'otherScout': {
      if (!mate()) return;
      const old = category;
      playerMenu = 1 - playerMenu;
      if (['journal', 'forge', 'shop'].includes(menu)) {
        refresh(true);
        return;
      }
      if (menu === 'growth') {
        studyOrder = currentScout().special;
        focusItem = studyTab === 2 ? studyOrder : '';
        refresh();
        return;
      }
      show('bag');
      if ([...groups, 'Materials', 'Memories'].includes(old)) menuAct('category:' + old);
      return;
    }
    case 'close':
      show('');
      return;
    case 'category':
      category = arg;
      gearQuery = '';
      filter = -1;
      refresh();
      return;
    // Equipment and orders share a scout, but never an active selection.
    case 'inspectDrop':
      if (S.bag.includes(arg)) show('bag', arg);
      return;
    case 'trophy':
      if (Object.hasOwn(trophyGroups, arg)) {
        trophyGroup = arg;
        refresh();
      }
      return;
    case 'station':
      station = arg;
      gearQuery = '';
      filter = -1;
      refresh();
      return;
    case 'region':
      localAtlas = false;
      pageRegion = n;
      refresh();
      return;
    case 'atlasTab':
      atlasTab = arg;
      refresh();
      return;
    case 'atlasWorld':
    case 'atlasStreets':
    case 'mapFocus':
      localAtlas = op === 'mapFocus';
      streetRegion = op === 'atlasStreets';
      refresh(true);
      return;
    case 'togglePaws':
      S.story.paws = !S.story.paws;
      break;
    case 'focusQuest':
      if (pinQuest(arg, true)) {
        show('');
        save();
      }
      return;
    case 'pick':
      if (menu === 'bag' && !selectedGroup().some((j) => j.id === arg)) {
        category = itemTab(items[arg]);
        gearQuery = '';
        filter = -1;
      }
      focusItem = arg;
      refresh(true);
      return;
    case 'inspect':
      show('bag', reward.id);
      return;
    case 'favorite':
      S.fav = S.fav.includes(id) ? S.fav.filter((k) => k !== id) : [...S.fav, id];
      break;
    case 'memory':
      if (!wearMemory(currentScout(), arg)) return;
      tone('swap');
      break;
    case 'trade':
    case 'equip':
      if (!manageGear(currentScout(), id, n, op === 'trade')) return;
      tone('swap');
      break;
    case 'materialPin': {
      const source =
        caches.find((p) => p.rgn === n && !S.opened.includes(p.code) && p.title === 'Cache') || zones[n];
      mark(source, resources[n] + ' · ' + regionNames[n]);
      show('map');
      pageRegion = n;
      refresh();
      return;
    }
    case 'armPerk': {
      const [gate, choice] = arg.split('-').map(Number);
      if (menu !== 'forge' || !pickWeaponPerk(i, gate, choice)) return;
      tone('craft');
      break;
    }
    case 'upgrade': {
      if (isArm(i)) {
        if (menu !== 'forge' || !improveWeapon(i, arg == null ? 1 : n)) return;
        tone('craft');
        break;
      }
      let a = cost(i);
      if (!S.bag.includes(id) || level(id) >= 5 || S.scrap < a.scrap || S.parts[a.r] < a.parts) return;
      S.scrap -= a.scrap;
      S.parts[a.r] -= a.parts;
      S.rank[id] = level(id) + 1;
      tone('craft');
      toast(i.name + '  •  Rank ' + level(id));
      break;
    }
    case 'make': {
      if (!canResearch(i) || S.scrap < 9 + i.rarity * 3 || S.bag.includes(id)) return;
      S.scrap -= 9 + i.rarity * 3;
      grant(id);
      tone('craft');
      save();
      reveal(id, 'Research bench');
      return;
    }
    case 'salvage':
      if (!canScrap(i) || !S.bag.includes(id)) return;
      if (confirmId !== id) {
        confirmId = id;
        refresh(true);
        return;
      }
      S.bag = S.bag.filter((k) => k !== id);
      S.scrap += salvageValue(i);
      S.parts[i.region] += reclaimParts(i);
      delete S.workbench[id];
      delete S.rank[id];
      delete S.ammo[id];
      if (S.second) delete S.second.ammo[id];
      confirmId = '';
      toast('Salvaged ' + i.name);
      break;
    case 'buy':
      if (!stock.includes(id) || S.bag.includes(id) || S.coins < salePrice(i)) return;
      S.coins -= salePrice(i);
      grant(id);
      tone('swap');
      break;
    case 'buyMed':
      if (S.coins < 8) return;
      S.coins -= 8;
      S.med++;
      break;
    case 'buyKey':
      if (S.coins < 15) return;
      S.coins -= 15;
      S.keys++;
      break;
    case 'heal':
      heal(currentScout());
      break;
    case 'resource':
      mark(zones[n]);
      return;
    case 'job':
      mark(jobTarget(jobs[n]), jobs[n].name);
      return;
    case 'town':
      mark(towns[n]);
      return;
    case 'boss':
      mark(bosses[n]);
      return;
    case 'trackGeneral':
      if (generalReady() && !operation && !chamber && !S.story.visit) mark(squarePoint(), generalName);
      return;
    case 'vaultPin': {
      let o = vaultEntrance(n);
      mark(o.door || o, o.title);
      return;
    }
    case 'minnowPin':
      mark(minnowHouse.door, 'Copper Minnow');
      return;
    case 'camp':
      mark(camps[n], campNames[n]);
      return;
    case 'join':
      recruit(n);
      break;
    case 'defend':
      startDefense();
      return;
    case 'challenge':
      if (menu === 'vault' && site?.action === 'vault' && entryNumber(site) === n && trialOpen(keeperAt(n)))
        tryPassage(keeperAt(n));
      return;
    case 'delve':
      if (menu === 'vault' && site?.action === 'vault') enterDepth(entryNumber(site));
      return;
    case 'surface':
      if (chamber) surface();
      return;
    case 'leaveAlly':
      S.ally = -1;
      partner = null;
      break;
    case 'claim':
      redeemLegacy(n);
      break;
    case 'unmark':
      S.mark = null;
      break;
    case 'trackForge':
    case 'forgePin': {
      let o = forgeNearby();
      if (!chamber && dist(o.door || o, S) < 98) show('forge');
      else mark(o.door || o, 'Workshop');
      return;
    }
    case 'sound':
      S.muted = !S.muted;
      sound();
      break;
    case 'weather':
      chooseWeather();
      break;
    case 'shake':
      S.shake = !S.shake;
      break;
    case 'zoom':
      S.zoom = S.zoom >= 1.3 ? 0.85 : +(S.zoom + 0.15).toFixed(2);
      break;
    case 'rest':
      partyRest();
      S.seconds += 60;
      snowfall(60);
      show('');
      save();
      toast('Rested • Health restored');
      return;
    case 'search': {
      if (menu !== 'mill' || site?.action !== 'mill') return;
      let code = 1000 + sites.indexOf(site);
      if (S.opened.includes(code)) return;
      S.keys++;
      S.med++;
      toast('Recovered a key and a medkit');
      S.opened.push(code);
      save();
      show('');
      return;
    }
    case 'train':
      if (S.dead.includes(4)) travel({ ...zones[n], y: zones[n].y + 117 });
      return;
    case 'campLine':
      if (menu === 'station' && S.story.press && camps[n]) travel({ ...camps[n], y: camps[n].y + 90 });
      return;
    case 'quietLine':
      if (menu === 'station' && benefit('station')) travel(storySpot(7, 'south'));
      return;
    case 'returnLocal':
      if (sideFinished(n)) mark(localPost(sideStories[n]));
      return;
    case 'rescue':
      if (operation?.rehearse) {
        endOperation('Rehearsal over · supplies restored');
        return;
      }
      releaseVaultFloor();
      chamber = null;
      if (operation) endOperation();
      partyRest();
      S.med = max(2, S.med);
      cancelDefense();
      populate();
      travel(lesson() ? orchardStart : { ...zones[region()], y: zones[region()].y + 117 });
      return;
    case 'export':
      downloadSave(checkpoint(), activeSlot);
      return;
    case 'import':
      chooseImport();
      return;
    case 'saveNow':
      if (save()) toast('Game saved to ' + slotLabel(activeSlot));
      else toast('Use Export save to keep your progress.');
      return;
    case 'saveCopy':
      openShelf('copy');
      return;
    case 'new':
    case 'loadRun':
      if (!save()) {
        show('leaveRun');
        return;
      }
      openShelf(op === 'new' ? 'new' : 'load');
      return;
    case 'toTitle':
      if (save()) goHome();
      else show('leaveRun');
      return;
  }
  save();
  refresh(true);
  if (op === 'upgrade') panel.querySelector('.itemArt')?.classList.add('crafted');
}
function startState(d, paired = false) {
  if (activeSlot < 0) selectSlot(0);
  releaseVaultFloor();
  chamber = null;
  defense = null;
  visit = null;
  site = null;
  reward = null;
  // Props and residents are shared by the map renderer. Do not carry
  // a previous patrol's destructible scenery over to a different slot.
  for (const p of props)
    if (p.startHP) {
      p.hp = p.startHP;
      p.broken = false;
    }
  for (const o of civilians) {
    o.x = o.hx;
    o.y = o.hy;
  }
  S = d;
  operation = null;
  encounter = null;
  filmRun = null;
  resetVisit();
  clearTrail();
  if (paired) S.second = newScout();
  if (S.muted) pauseScore();
  P = hero();
  P.inv = 1.3;
  partner = null;
  playerMenu = 0;
  saveTimer = acc = 0;
  lastRad = -1;
  lastGun = lastHudHints = '';
  lastBoss = null;
  wasRegion = region();
  for (const s of seats) {
    s.attack = false;
    s.repeatDir = -1;
  }
  populate();
  Object.assign(S, safeAt(S.x, S.y));
  muster(!paired);
  snowfall(0);
  camera(0, true);
  show('');
  if (S.story.visit) renderVisit();
  else {
    render(S.seconds);
    updateHUD(S.seconds);
  }
  save();
}
