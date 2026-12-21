'use strict';
// Glyphs are generated from the same player profile as the input reader.
// Labels from external devices are never interpolated as HTML.
const getPrompt = (i, action, fallback) => {
  if (!seats[i].using) return fallback;
  const k = buttonIndex(i, action);
  return (
    '<kbd data-scout="' + i + '" class="padKey ' + padStyle(i) + ' key' + k + '">' + glyph(i, k) + '</kbd>'
  );
};
const zoneName = (i) => Math.round(controls.profiles[i].deadzone * 100) + '%';
function changeKey(node, i, action, fallback) {
  if (!node) return;
  node.dataset.scout = i;
  node.textContent = hint(i, action, fallback);
  node.className = seats[i].using ? 'padKey ' + padStyle(i) + ' key' + buttonIndex(i, action) : '';
}
function activateKeyboard(e) {
  const keycode = e.code;
  if (mate() && (peerKeys[keycode] || keycode?.startsWith('Arrow') || keycode === 'ControlRight'))
    useInput(1, false);
  else if (!['F2', 'F3'].includes(keycode)) useInput(0, false);
}
function usePointer(e) {
  if (e.type === 'pointermove' && ((!e.movementX && !e.movementY) || e.pointerType !== 'mouse')) return;
  const peer = e.target.closest?.('#secondScout,.scoutChange');
  useInput(peer && mate() ? 1 : 0, false);
}
function promptUse(i, title) {
  if (!title) return '';
  if (touchMode && !seats[i].using) return (mate() ? (i ? 'Pearl' : 'Nyx') : 'Tap') + '  •  ' + title;
  const control = hint(i, 'use', i ? '/' : 'E');
  return (mate() ? (i ? 'Pearl  ' : 'Nyx  ') : '') + control + '  •  ' + title;
}
function updatePadHints() {
  const paired = !!mate(),
    one = seats[0].using,
    two = paired && seats[1].using;
  const stamp = [
    one,
    two,
    paired,
    weapon().id,
    paired && weapon(S.second).id,
    !!P.locked,
    !!secondBody.locked,
  ].join('/');
  if (stamp === lastHudHints) return;
  lastHudHints = stamp;
  hud.classList.toggle('padNyx', one);
  hud.classList.toggle('padPearl', two);
  document.body.classList.toggle('padField', one);
  for (const [selector, cmd, key] of [
    ['#blade', 'attack', 'LMB'],
    ['#potion', 'heal', 'H'],
    ['#power', 'skill', 'Q'],
    ['#orderKey', 'special', 'C'],
    ['#dodge', 'dash', 'Space'],
    ['#links [data-do="bag"]', 'bag', 'I'],
    ['#links [data-do="journal"]', 'journal', 'J'],
    ['#held', 'swap', 'Tab'],
  ])
    changeKey(hud.querySelector(selector + ' kbd'), 0, cmd, key);
  const pause = hud.querySelector('.pause');
  pause.innerHTML = getPrompt(0, 'pause', 'Ⅱ');
  pause.title = 'Pause';
  if (paired) {
    changeKey(hud.querySelector('#orderKey2 kbd'), 1, 'special', 'L');
    changeKey(hud.querySelector('#held2 kbd'), 1, 'bag', 'F3');
  }
  for (const i of [0, 1]) {
    const node = $('padShortcuts' + i);
    node.hidden = !(i ? two : one);
    if (node.hidden) continue;
    const p = i ? S.second : S,
      m = motionOf(p);
    const named = (action, label) => '<span>' + getPrompt(i, action) + ' ' + label + '</span>';
    node.innerHTML = i
      ? named('attack', 'Attack') +
        named('dash', 'Dodge') +
        named('skill', 'Gadget') +
        named('heal', 'Heal') +
        named('swap', 'Swap') +
        named('lock', m.locked ? 'Release' : 'Lock')
      : named('run', 'Sprint') + named('lock', m.locked ? 'Release' : 'Lock');
  }
}
function setupPadHints() {
  $('held').insertAdjacentHTML(
    'afterend',
    '<div id="padShortcuts0" class="padShortcuts" hidden></div><div id="padShortcuts1" class="padShortcuts" hidden></div>',
  );
  lastHudHints = '';
}
function padGuide(i) {
  if (!seats[i].using)
    return touchMode
      ? 'Drag to move   ·   Tap the sword to attack   ·   Tap your weapon to switch'
      : 'WASD   Move      •      Click   Attack      •      Space   Dash      •      E   Interact';
  const swap = controls.profiles[i].swap;
  return (
    (swap ? 'Right stick to move   •   Left to aim' : 'Left stick to move   •   Right to aim') +
    '   •   ' +
    binding(i, 'use') +
    ' to interact'
  );
}
function updateInnHints() {
  const i = activeInput >= 0 ? activeInput : 0,
    pad = activeInput >= 0;
  const help = $('innHints');
  if (help)
    help.textContent = pad
      ? 'Left stick to walk   ·   ' +
        glyph(i, 4) +
        ' / ' +
        glyph(i, 5) +
        ' next seat   ·   ' +
        glyph(i, 0) +
        ' to sit'
      : 'WASD to walk   ·   Tab to visit the next seat   ·   E to sit';
  const dart = $('dartKey');
  if (dart) dart.textContent = pad ? glyph(i, 0) : 'Space or the board';
}
function padArrows() {
  return '<svg class="dpadHint" aria-label="D-pad" viewBox="0 0 40 40"><path fill="#233952" stroke="#f0bd64" stroke-width="1.5" d="M13 2h14v11h11v14H27v11H13V27H2V13h11z"/><g stroke="white" fill="none" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path data-dir="12" d="M17 10l3-3 3 3"/><path data-dir="13" d="M23 30l-3 3-3-3"/><path data-dir="14" d="M10 17l-3 3 3 3"/><path data-dir="15" d="M30 17l3 3-3 3"/></g></svg>';
}
function menuHints() {
  if (!menu) return;
  const bar = $('padHelp');
  if (!bar) return;
  const connected = seats.find((s) => s.device !== null && (!s.index || mate()));
  const i = activeInput >= 0 ? activeInput : (connected?.index ?? -1),
    scene = menu === 'minnow' ? visit?.scene : '';
  const stamp = [
    i,
    menu,
    scene,
    configScout,
    captureAction,
    testButtons,
    category,
    station,
    padStyle(max(0, i)),
  ].join('/');
  if (stamp === lastPanelHints) return;
  lastPanelHints = stamp;
  if (onCover(menu)) {
    coverHints(i);
    return;
  }
  if (menu === 'minnow') updateInnHints();
  const active = i !== -1 && seats[i].device !== null;
  panel.classList.toggle('padMenu', active);
  bar.hidden = !active;
  const exit = panel.querySelector('header .close');
  if (!active) {
    if (exit) exit.textContent = '×';
    if ($('atlasGuide'))
      $('atlasGuide').textContent =
        localAtlas || streetRegion
          ? 'Click the survey to place a waypoint. Red marks enemy posts.'
          : 'Choose a ribbon to inspect a region. Click elsewhere to place a pin.';
    const row = panel.querySelector('.tabBumpers');
    if (row) row.replaceWith(row.querySelector('nav'));
    return;
  }
  const keycap = (n) =>
    '<kbd data-scout="' + i + '" class="padKey ' + padStyle(i) + ' key' + n + '">' + glyph(i, n) + '</kbd>';
  const legend = (key, text) =>
    '<span>' + (Array.isArray(key) ? key.map(keycap).join(' ') : keycap(key)) + ' ' + text + '</span>';
  const nextTab = ['forge', 'bag', 'growth', 'shop', 'journal'].includes(menu)
    ? 'Tabs'
    : ['map', 'journal'].includes(menu)
      ? 'Region'
      : menu === 'controls'
        ? 'Scout'
        : '';
  const back = menu === 'controls' || (scene && scene !== 'room') ? 'Back' : 'Exit';
  if (exit)
    exit.innerHTML = atlasCursor
      ? keycap(1) + ' Cancel'
      : menu === 'controls' && (captureAction || testButtons)
        ? keycap(9) + ' ' + (captureAction ? 'Cancel' : 'Finish test')
        : keycap(1) + ' ' + back;
  const nav = panel.querySelector('nav');
  if (nav) {
    let row = nav.closest('.tabBumpers');
    if (!row) {
      row = document.createElement('div');
      row.className = 'tabBumpers';
      nav.replaceWith(row);
      row.append(document.createElement('span'), nav, document.createElement('span'));
    }
    row.firstElementChild.innerHTML = keycap(4) + ' ‹';
    row.lastElementChild.innerHTML = '› ' + keycap(5);
    nav.querySelector('.selected')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  let html = legend(0, 'Select');
  if (nextTab) html += legend([4, 5], nextTab === 'Tabs' ? 'Switch tab' : nextTab);
  if (isCharacterPage(menu)) html += legend([6, 7], 'Page');
  if (panel.querySelector('.grid,.orderGrid')) html += legend(2, 'Items');
  if (menu === 'map' || menu === 'journal') {
    if (!atlasCursor) html += legend(2, 'Set waypoint') + (S.mark ? legend(3, 'Clear') : '');
    const label = $('atlasGuide');
    if (label)
      label.textContent = atlasCursor
        ? 'Left stick to move   •   D-pad for precision'
        : 'Use the bumpers to choose a region.';
  }
  if (menu === 'pause') html += legend(2, 'Controller');
  if (mate() && (menu === 'bag' || menu === 'growth')) html += legend(3, 'Switch scout');
  if (atlasCursor)
    html =
      '<span>Left stick &nbsp; Move</span><span>D-pad &nbsp; Fine aim</span>' +
      legend(0, 'Place waypoint') +
      legend([4, 5], 'Region');
  else if (menu === 'controls' && (captureAction || testButtons))
    html = legend(9, captureAction ? 'Cancel assignment' : 'Finish test');
  else if (scene === 'room') html = legend(0, 'Visit') + legend([4, 5], 'Seats') + legend(1, 'Leave');
  else if (scene === 'darts') html = legend(0, 'Hold & release') + legend(1, 'Stand up');
  else
    html =
      '<span>' + padArrows() + ' Move</span><span class="scrollKey">Right stick &nbsp; Scroll</span>' + html;
  bar.innerHTML = html;
}
function selectPadConfig(n) {
  configScout = n;
  captureAction = '';
  testButtons = false;
  refresh();
}
function controlChange(op, arg) {
  const i = configScout,
    p = controls.profiles[i];
  switch (op) {
    case 'selectPad':
      selectPadConfig(+arg);
      return;
    case 'legend': {
      const names = Object.keys(legendNames);
      p.glyphs = names[mod(names.indexOf(p.glyphs) + 1, names.length)];
      break;
    }
    case 'deadzone': {
      const values = [0.08, 0.13, 0.18, 0.23, 0.28, 0.33, 0.38];
      p.deadzone = values.find((z) => z > p.deadzone + 0.001) ?? values[0];
      break;
    }
    case 'assist':
      p.assist = !p.assist;
      break;
    case 'altBinding':
      p.reserve = reserveCommands[mod(reserveCommands.indexOf(p.reserve) + 1, reserveCommands.length)];
      break;
    case 'swapSticks':
      p.swap = !p.swap;
      break;
    case 'singlePad':
      controls.single = 1 - controls.single;
      pairedBefore = !mate();
      break;
    case 'resetPad':
      controls.profiles[i] = defaultPad();
      break;
    case 'bind':
      if (arg !== 'pause' && buttonActions.includes(arg) && seats[i].device !== null) {
        captureAction = arg;
        testButtons = false;
      }
      break;
    case 'padTest':
      testButtons = !testButtons;
      captureAction = '';
      break;
    case 'close':
      if (testButtons || captureAction) {
        testButtons = false;
        captureAction = '';
        refresh(true);
        return;
      }
      if (activeSlot < 0) {
        titleFocus = 'controlsHome';
        show(setupReturn === 'settings' ? 'settings' : 'title');
      } else show('pause');
      return;
    default:
      return;
  }
  saveControllers();
  refresh(true);
}
function controllerPanel() {
  const i = configScout,
    s = seats[i],
    p = controls.profiles[i],
    ready = s.device !== null;
  const label = legendNames[p.glyphs] + (p.glyphs === 'auto' ? ' · ' + legendNames[padStyle(i)] : '');
  const actions = buttonActions
    .map((cmd) => {
      const n = buttonIndex(i, cmd),
        armed = captureAction === cmd;
      return (
        '<button data-do="bind:' +
        cmd +
        '" data-pad-key="' +
        n +
        '" class="bindRow' +
        (armed ? ' armed' : '') +
        '" ' +
        (!ready || cmd === 'pause' ? 'disabled' : '') +
        '><kbd class="padKey ' +
        padStyle(i) +
        ' key' +
        n +
        '">' +
        glyph(i, n) +
        '</kbd><span>' +
        actionNames[cmd] +
        '</span></button>'
      );
    })
    .join('');
  const state = !ready
    ? 'Press a button on a connected controller.'
    : captureAction
      ? 'Press the new button for ' + actionNames[captureAction] + '. ' + glyph(i, 9) + ' cancels.'
      : testButtons
        ? 'Test mode is on. Press ' + glyph(i, 9) + ' to finish.'
        : 'Choose an action and press its new button to swap assignments.';
  return (
    '<div class="padTitle"><div>' +
    [0, 1]
      .map((n) =>
        tab('selectPad', n, scoutNames[n] + ' · ' + (seats[n].device !== null ? 'Connected' : 'Offline'), i),
      )
      .join('') +
    '</div><small>Local settings · saved on this device</small></div>' +
    '<div class="padLayout scroll"><section class="padIllustration"><div class="padDiagram">' +
    padDiagram(i) +
    '</div>' +
    '<div class="stickCaptions"><span>' +
    (p.swap ? 'Aim' : 'Move') +
    '</span><span>' +
    (p.swap ? 'Move' : 'Aim') +
    '</span></div>' +
    '<p class="assignment" role="status">' +
    state +
    '</p><div class="padOptions">' +
    btn('legend', 'Icons · ' + label) +
    btn('deadzone', 'Dead zone · ' + zoneName(i)) +
    btn('swapSticks', p.swap ? 'Sticks · Swapped' : 'Sticks · Standard') +
    btn('assist', 'Auto aim · ' + (p.assist ? 'On' : 'Off')) +
    btn('singlePad', 'One pad in co-op · ' + scoutNames[controls.single]) +
    btn('altBinding', 'Second ability · ' + reserveBinding(i)) +
    btn('padTest', testButtons ? 'Finish test' : 'Test buttons', testButtons ? 'selected' : '', !ready) +
    '</div></section>' +
    '<section class="bindList"><div class="controlHeader"><h2>Field controls</h2>' +
    btn('resetPad', 'Reset bindings') +
    '</div><div class="bindings">' +
    actions +
    '</div><p>Hold ' +
    binding(i, 'attack') +
    ' to charge a melee attack. Press ' +
    binding(i, 'lock') +
    ' to lock onto one opponent while you move. Press again to release.</p></section></div>'
  );
}

function padDiagram(i) {
  const face = (n, x, y, r = 19) =>
    '<g data-pad-key="' +
    n +
    '" transform="translate(' +
    x +
    ' ' +
    y +
    ')" class="key' +
    n +
    '"><circle r="' +
    r +
    '" cy="3" fill="#060e1b"/><circle class="keyPlate" r="' +
    r +
    '"/><text y="5">' +
    glyph(i, n) +
    '</text></g>';
  const keyBox = (n, x, y, w = 72, h = 26, round = 9) =>
    '<g data-pad-key="' +
    n +
    '" transform="translate(' +
    x +
    ' ' +
    y +
    ')" class="key' +
    n +
    '"><rect class="keyPlate" x="' +
    -w / 2 +
    '" y="' +
    -h / 2 +
    '" width="' +
    w +
    '" height="' +
    h +
    '" rx="' +
    round +
    '"/><text y="5">' +
    glyph(i, n) +
    '</text></g>';
  const thumb = (n, x) =>
    '<g transform="translate(' +
    x +
    ' 203)"><circle r="38" fill="#102235" stroke="#95693c" stroke-width="3"/><circle r="32" fill="#010a14" stroke="#354150" stroke-width="2"/><g id="thumb' +
    n +
    '">' +
    face(n, 0, 0, 24) +
    '</g></g>';
  const edge =
    'M30 240 Q45 117 73 77 Q92 50 140 57 Q259 70 380 57 Q428 50 447 77 Q475 117 490 240 Q497 284 459 287 Q432 291 393 228 Q378 210 357 213 Q260 238 163 213 Q142 210 127 228 Q88 291 61 287 Q23 284 30 240Z';
  return (
    '<svg class="consoleArt ' +
    padStyle(i) +
    '" aria-label="Controller diagram for ' +
    scoutNames[i] +
    '" viewBox="0 0 520 302" role="img">' +
    '<defs><linearGradient id="grip" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#45617a"/><stop offset=".15" stop-color="#284058"/><stop offset=".8" stop-color="#102235"/><stop offset="1" stop-color="#0a1523"/></linearGradient><linearGradient id="rim" x2="0" y2="1"><stop stop-color="#ffe7a5"/><stop offset=".46" stop-color="#c18c45"/><stop offset="1" stop-color="#72512b"/></linearGradient><radialGradient id="keyTop" cx="42%" cy="18%" r="82%"><stop stop-color="#35526b"/><stop offset=".7" stop-color="#132236"/><stop offset="1" stop-color="#0a1423"/></radialGradient></defs>' +
    keyBox(6, 123, 19, 75) +
    keyBox(7, 397, 19, 75) +
    keyBox(4, 123, 48, 97) +
    keyBox(5, 397, 48, 97) +
    '<path d="' +
    edge +
    '" fill="url(#grip)" stroke="#080c17" stroke-width="9"/><path d="' +
    edge +
    '" fill="none" stroke="url(#rim)" stroke-width="3"/>' +
    '<path d="M39 236 Q47 282 73 269 L119 211 M481 236 Q473 282 447 269 L401 211" fill="none" stroke="#ffda89" stroke-width="2" opacity=".54"/>' +
    '<circle cx="260" cy="145" r="28" fill="url(#keyTop)" stroke="url(#rim)" stroke-width="2"/><g fill="#eac27d" transform="translate(260 145)"><circle cx="-13" cy="-3" r="4"/><circle cx="-5" cy="-11" r="4.5"/><circle cx="5" cy="-11" r="4.5"/><circle cx="13" cy="-3" r="4"/><path d="M0 -3 C-5 -3 -15 8 -10 12 Q-7 15 0 12 Q7 15 10 12 C15 8 5 -3 0 -3Z"/></g>' +
    keyBox(8, 210, 93, 74) +
    keyBox(9, 310, 93, 74) +
    '<circle cx="116" cy="134" r="55" fill="#132237" stroke="#2d4355" stroke-width="3"/>' +
    keyBox(12, 116, 101, 27, 32, 5) +
    keyBox(13, 116, 167, 27, 32, 5) +
    keyBox(14, 83, 134, 31, 27, 5) +
    keyBox(15, 149, 134, 31, 27, 5) +
    face(0, 404, 172) +
    face(1, 442, 134) +
    face(2, 366, 134) +
    face(3, 404, 96) +
    thumb(10, 185) +
    thumb(11, 335) +
    '</svg>'
  );
}
function paintController() {
  const s = seats[configScout];
  for (const el of panel.querySelectorAll('[data-pad-key]'))
    el.classList.toggle('pressed', !!s.buttons[Number(el.dataset.padKey)]);
  for (const [n, axis] of [
    [10, s.left],
    [11, s.right],
  ]) {
    $('thumb' + n)?.setAttribute('transform', 'translate(' + axis.x * 10 + ' ' + axis.y * 10 + ')');
  }
}

let buttonFrame = '';
function reflectButtons() {
  // Keep feedback in the same place as the legend, even when an input
  // rebuilds the tab row or replaces the currently equipped weapon.
  if (!seats[0].using && !seats[1].using) return;
  const flags = seats.map((s) => s.buttons.reduce((bits, down, n) => bits | (down ? 1 << n : 0), 0));
  const token = [menu, lastHudHints, lastPanelHints, ...flags].join(':');
  const root = menu ? panel : hud;
  if (token === buttonFrame && root.dataset.pressed === token) return;
  buttonFrame = token;
  root.dataset.pressed = token;
  for (const key of root.querySelectorAll('kbd.padKey[data-scout]')) {
    const n = Number(key.className.match(/key(\d+)/)?.[1]);
    key.classList.toggle('lit', Boolean(flags[key.dataset.scout] & (1 << n)));
  }
  const arrows = panel.querySelector('.dpadHint');
  if (arrows) {
    const n = activeInput < 0 ? 0 : activeInput;
    for (const p of arrows.querySelectorAll('[data-dir]'))
      p.classList.toggle('lit', !!(flags[n] & (1 << Number(p.dataset.dir))));
  }
}
