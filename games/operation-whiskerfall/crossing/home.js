'use strict';
const onCover = (name) =>
  ['title', 'saves', 'playMode', 'fileInfo', 'replace', 'settings', 'leaveRun'].includes(name);
let shelfMode = 'load',
  chosen = 0,
  pendingRun = null,
  pendingPair = false,
  startLesson = false,
  confirmSlot = null,
  setupReturn = 'pause';
let coverClock = 0,
  coverLast = 0,
  titleFocus = '';
const padNumber = (n) => String(n).padStart(2, '0');
const stampText = (stamp) =>
  stamp
    ? new Date(stamp).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : 'Earlier autosave';
const gameTime = (seconds) =>
  seconds < 3600
    ? floor(seconds / 60) + 'm ' + padNumber(floor(seconds) % 60) + 's'
    : floor(seconds / 3600) + 'h ' + padNumber(floor(seconds / 60) % 60) + 'm';
const lastRegion = (s) => regionNames[zone(s.x, s.y)];
const savedPlace = (s) =>
  s.story.visit?.kind === 'room'
    ? interiors[s.story.visit.token].title
    : s.story.visit
      ? visitNames[s.story.visit.kind]
      : dist(s, camps[4]) < 389
        ? 'Orchard Camp'
        : lastRegion(s);
const areaCount = (s) => s.dead.filter((n) => n < 9).length;
const questCount = (s) => s.missions.length + completedLessons(s) + max(0, s.story.chapter - 1);
const questTotal = (s) => questCount(s) + (questCount(s) === 1 ? ' quest' : ' quests');
function crest() {
  const wing =
    '<path d="M3 4 Q40 8 68 5 L75 11 Q33 16 11 12 Z M18 16 Q47 21 74 14 L69 20 Q38 26 26 22 Z M34 25 L68 23 Q57 34 39 30 Z"/>';
  return (
    '<svg class="feather" viewBox="0 0 196 46" aria-hidden="true"><defs><linearGradient id="foil" x1="0%" x2="0%" y1="0%" y2="100%"><stop stop-color="#fffbd0"/><stop offset=".53" stop-color="#ffc75c"/><stop offset="1" stop-color="#c26715"/></linearGradient></defs><g stroke="#462108" stroke-width="1.6" fill="url(#foil)">' +
    wing +
    '<g transform="translate(196) scale(-1 1)">' +
    wing +
    '</g><path d="M98 1 118 10 115 27 98 43 81 27 78 10Z"/><path d="M98 6 113 13 110 25 98 36 86 25 83 13Z" fill="#103243"/><path d="M98 8 102 17 111 18 104 24 106 32 98 27 90 32 92 24 85 18 94 17Z"/></g></svg>'
  );
}
function homeScreen() {
  const recent = latest();
  let actions = recent
    ? btn(
        'continueGame',
        'Continue<small>' +
          slotLabel(recent.n) +
          ' &nbsp;·&nbsp; ' +
          savedPlace(recent.data) +
          ' &nbsp;·&nbsp; ' +
          gameTime(recent.data.seconds) +
          '</small>',
        'coverPrimary',
      )
    : '';
  actions +=
    btn('newRun', 'New Game', recent ? '' : 'coverPrimary') +
    btn('loadRun', 'Load Game') +
    btn('controlsHome', 'Controller Setup') +
    btn('options', 'Settings');
  return (
    '<div class="coverArt">' +
    icon('title-heroes', 'Nyx and Pearl') +
    '</div>' +
    '<section class="splash" aria-label="Main menu"><div class="wordmark">' +
    crest() +
    '<p>Operation</p><h1>Whiskerfall</h1><div><i></i> The Last Train Home <i></i></div></div>' +
    '<div class="splashButtons">' +
    actions +
    '</div></section>'
  );
}
function cardInfo(s) {
  const d = s.data;
  if (!d)
    return (
      '<div class="saveEmblem">' +
      icon(s.occupied ? 'e11' : 'camp0') +
      '</div><strong>' +
      (s.occupied ? 'Unreadable save' : 'Empty slot') +
      '</strong><small>' +
      (s.occupied ? 'Export a copy before replacing' : 'Begin at Orchard Camp') +
      '</small>'
    );
  const progress = areaCount(d);
  const cats = ['nyx', ...(d.second?.joined ? ['pearl'] : [])]
    .map((who, i) => {
      const person = i ? d.second : d,
        armor = person.kit.armor || 'base';
      const extra = person.kit.helmet && matchingHelm(armor) === person.kit.helmet ? '-worn' : '';
      return (
        '<i class="previewCat" style="background-image:url(&quot;' +
        url(who + '-' + armor + extra) +
        '&quot;)"></i>'
      );
    })
    .join('');
  const note =
    lessonLabel(d) ||
    (progress === 9 ? 'All regions free' : d.dead.includes(4) ? 'Resistance patrol' : 'The road to Berlin');
  return (
    '<div class="saveEmblem">' +
    cats +
    '</div><strong>' +
    savedPlace(d) +
    '</strong>' +
    '<small>' +
    (d.second?.joined ? 'Nyx &amp; Pearl' : 'Nyx') +
    ' &nbsp;·&nbsp; ' +
    gameTime(d.seconds) +
    '</small><div class="saveStats">' +
    '<span>' +
    progress +
    ' / 9 regions free</span><span>' +
    questTotal(d) +
    '</span><span>' +
    d.found.length +
    ' items</span></div>' +
    '<span class="saveQuest">' +
    note +
    '</span><small class="saveStamp">' +
    (s.recovered ? 'Backup available' : stampText(s.stamp)) +
    '</small>'
  );
}
function folder(body, title, caption = '', extra = '') {
  return (
    '<section class="folder ' +
    extra +
    '"><div class="folderHead"><div><small>Golden Crossing</small><h1>' +
    title +
    '</h1></div>' +
    btn('close', 'Back', 'fileBack') +
    '</div>' +
    (caption ? '<p class="fileNote">' + caption + '</p>' : '') +
    body +
    '</section>'
  );
}
function shelfScreen() {
  const list = stories(),
    recent = latest(list),
    load = shelfMode === 'load';
  const title = { load: 'Load Game', new: 'New Game', import: 'Import Save', copy: 'Save a Copy' }[shelfMode];
  const desc = load
    ? 'Choose a saved game or open an exported file.'
    : shelfMode === 'new'
      ? 'Choose a slot for a new adventure at Orchard Camp.'
      : 'Choose a destination. Existing games require confirmation.';
  const cards = list
    .map((s) =>
      btn(
        'slot:' + s.n,
        '<div class="slotTop"><span>Slot ' +
          padNumber(s.n + 1) +
          '</span>' +
          (activeSlot === s.n ? '<b>Playing</b>' : s.n === recent?.n ? '<b>Latest</b>' : '') +
          '</div>' +
          cardInfo(s),
        'slotCard' + (s.data ? ' filled' : ' vacant'),
        load && !s.occupied,
      ),
    )
    .join('');
  return folder(
    '<div class="slotShelf"><span id="previousFile"></span><div class="files">' +
      cards +
      '</div><span id="nextFile"></span></div>' +
      '<div class="fileActions">' +
      (load ? btn('fileImport', 'Import save') + btn('newRun', 'New game') : '') +
      '</div>',
    title,
    desc,
    'wide',
  );
}
function fileScreen() {
  const s = readSlot(chosen);
  const prior = parseSave(stored(slotKey(chosen) + '.prior'));
  return folder(
    '<div class="fileReview"><div class="slotCard filled">' +
      cardInfo(s) +
      '</div><div class="saveChoices">' +
      (s.data ? btn('openSlot', s.recovered ? 'Load backup' : 'Load game', 'primary') : '') +
      btn('exportSlot', 'Export save') +
      (s.backup && !s.recovered ? btn('recover', 'Previous autosave') : '') +
      (prior ? btn('prior', 'Recover replaced game') : '') +
      btn('replaceNew', 'Start over in this slot', 'warn') +
      '</div></div>',
    slotLabel(chosen),
    s.recovered
      ? 'The current save could not be read. The last good backup is available.'
      : s.occupied && !s.data
        ? 'Export the unreadable file for safekeeping.'
        : '',
    'info',
  );
}
function playScreen() {
  return folder(
    '<div class="modes">' +
      btn('play:0', icon('a0') + '<strong>Solo</strong><small>Scout Nyx</small>') +
      btn(
        'play:1',
        '<span class="teamPics"><i class="previewCat" style="background-image:url(&quot;' +
          url('nyx-armor_0') +
          '&quot;)"></i><i class="previewCat" style="background-image:url(&quot;' +
          url('pearl-armor_0') +
          '&quot;)"></i></span><strong>Local co-op</strong><small>Nyx &amp; Pearl</small>',
      ) +
      '</div><div class="lessonStart">' +
      btn(
        'lessonFirst',
        startLesson ? 'Begin at the farmhouse instead' : 'Begin with combat training instead',
      ) +
      '</div>',
    'Choose your team',
    slotLabel(chosen) +
      ' &nbsp;·&nbsp; ' +
      (startLesson ? 'Orchard Camp · Learn combat first' : 'Before the War · Start at the farmhouse'),
    'modeSelect',
  );
}
function confirmScreen() {
  const d = confirmSlot?.data;
  const hint = d
    ? savedPlace(d) + ' · ' + gameTime(d.seconds) + ' · ' + questTotal(d)
    : 'A previously saved file';
  return folder(
    '<div class="saveChoices">' +
      btn('cancelReplace', 'Keep existing save', 'primary') +
      btn('confirmReplace', 'Replace save', 'warn') +
      '</div>',
    'Replace ' + slotLabel(chosen) + '?',
    hint + ' is already here. The replaced game will be kept as a recovery copy.',
    'question',
  );
}
function settingsScreen() {
  return folder(
    '<div class="saveChoices">' +
      btn('menuSound', 'Sound <b>' + (S.muted ? 'Off' : 'On') + '</b>') +
      btn('menuShake', 'Screen shake <b>' + (S.shake ? 'On' : 'Off') + '</b>') +
      btn('controlsHome', 'Controller Setup') +
      (document.fullscreenEnabled ? btn('full', 'Toggle full screen') : '') +
      (!window.crossingArt ? '<a href="index.html">Original campaign</a>' : '') +
      '</div>',
    'Settings',
    'Audio and shake preferences apply to new games. Change a saved game’s settings from Pause.',
    'question',
  );
}
function renderCover(keep) {
  const before = document.activeElement?.dataset?.do;
  const body =
    menu === 'title'
      ? homeScreen()
      : menu === 'saves'
        ? shelfScreen()
        : menu === 'fileInfo'
          ? fileScreen()
          : menu === 'playMode'
            ? playScreen()
            : menu === 'replace'
              ? confirmScreen()
              : menu === 'settings'
                ? settingsScreen()
                : folder(
                    '<div class="saveChoices">' +
                      btn('close', 'Stay in game', 'primary') +
                      btn('exportSlot', 'Export save') +
                      btn('discardRun', 'Leave without saving', 'warn') +
                      '</div>',
                    'Save unavailable',
                    'The current progress could not be saved. Export it before leaving.',
                    'question',
                  );
  panel.innerHTML =
    '<div class="coverPage ' +
    (menu === 'title' ? 'homePage' : 'filePage') +
    '">' +
    body +
    '<footer id="padHelp"></footer></div>';
  const all = coverControls();
  const key = keep ? before : titleFocus;
  titleFocus = '';
  const first =
    all.find((b) => b.dataset.do === key) ||
    panel.querySelector(
      '.coverPrimary,.slotCard:not(:disabled)[data-do],.modes button,.saveChoices button:not(:disabled),.fileActions button',
    ) ||
    all[0];
  first?.focus({ preventScroll: true });
  lastPanelHints = '';
  menuHints();
  if (first?.classList.contains('slotCard')) first.scrollIntoView({ block: 'nearest' });
}

function coverControls() {
  return [...panel.querySelectorAll('button:not(:disabled),a')].filter((b) => b.offsetWidth);
}
function coverMove(d) {
  const list = coverControls();
  if (!list.length) return;
  const current = document.activeElement;
  const step = d === 0 || d === 2 ? -1 : 1;
  if (menu === 'playMode' && d === 1 && current.closest('.modes')) {
    focusControl(panel.querySelector('[data-do="lessonFirst"]'));
    return;
  }
  if (menu === 'playMode' && d === 0 && current.closest('.lessonStart')) {
    focusControl(panel.querySelector('[data-do="play:0"]'));
    return;
  }
  const slots = list.filter((el) => el.matches('.slotCard'));
  const vertical =
    slots.length > 1 && slots[1].getBoundingClientRect().top > slots[0].getBoundingClientRect().bottom;
  if (slots.includes(current) && d >= 2) {
    focusControl(slots[mod(slots.indexOf(current) + step, slots.length)]);
    return;
  }
  if (!vertical && slots.includes(current) && d === 1) {
    focusControl(panel.querySelector('.fileActions button') || list[0]);
    return;
  }
  if (!vertical && slots.length && d === 0 && current.closest('.fileActions')) {
    focusControl(slots.find((el) => el.dataset.do === 'slot:' + chosen) || slots[0]);
    return;
  }
  focusControl(list[mod(list.indexOf(current) + step, list.length)]);
}
function coverBumper(delta) {
  if (menu !== 'saves') return;
  const list = coverControls().filter((b) => b.matches('.slotCard'));
  if (!list.length) return;
  const at = list.indexOf(document.activeElement);
  focusControl(list[at < 0 ? 0 : mod(at + delta, list.length)]);
}
function coverHints(i) {
  const active = i >= 0 && seats[i].device !== null;
  panel.classList.toggle('padMenu', active);
  const cap = (n, keyboard) =>
    active
      ? '<kbd class="padKey ' +
        padStyle(i) +
        ' key' +
        n +
        '" data-scout="' +
        i +
        '">' +
        glyph(i, n) +
        '</kbd>'
      : '<kbd>' + keyboard + '</kbd>';
  const back = panel.querySelector('.fileBack');
  if (back) back.innerHTML = cap(1, 'Esc') + ' Back';
  const slots = panel.querySelector('.files button:not(:disabled)');
  $('padHelp').hidden = touchMode && !active;
  if ($('previousFile')) {
    $('previousFile').innerHTML = active && slots ? cap(4, '') + ' ‹' : '';
    $('nextFile').innerHTML = active && slots ? '› ' + cap(5, '') : '';
  }
  $('padHelp').innerHTML =
    '<span>' +
    (active ? padArrows() : '<kbd>↑ ↓ ← →</kbd>') +
    ' Move</span><span>' +
    cap(0, 'Enter') +
    ' Select</span>' +
    (active && slots ? '<span>' + cap(4, '') + ' ' + cap(5, '') + ' Change slot</span>' : '') +
    (back ? '<span>' + cap(1, 'Esc') + ' Back</span>' : '');
}
function openShelf(mode) {
  shelfMode = mode;
  if (mode !== 'import') pendingRun = null;
  const list = stories();
  const first = mode === 'load' ? latest(list) : list.find((s) => !s.occupied);
  chosen = first?.n ?? 0;
  titleFocus = first ? 'slot:' + chosen : mode === 'load' ? 'fileImport' : 'slot:0';
  show('saves');
}
function goHome(focus = '') {
  // The menu has a separate, unsaved camera and actor list. World simulation
  // stays paused. The existing campaign is only read when it is selected.
  activeSlot = -1;
  expectedSave = null;
  saveError = false;
  releaseVaultFloor();
  chamber = null;
  defense = null;
  partner = null;
  visit = null;
  site = null;
  pendingRun = null;
  confirmSlot = null;
  const recent = latest();
  S = fresh();
  S.muted = recent?.data.muted ?? false;
  try {
    const o = JSON.parse(stored(key + '.defaults'));
    if (typeof o?.muted === 'boolean') S.muted = o.muted;
    if (typeof o?.shake === 'boolean') S.shake = o.shake;
  } catch {}
  S.guide = false;
  P = hero();
  secondBody = hero();
  clearScene();
  if (S.muted) pauseScore();
  cue = 'exploration';
  holdCue = 0;
  if (music && !S.muted) playScore(cue);
  coverClock = 0;
  coverLast = 0;
  titleFocus = focus;
  show('title');
  renderTitle(performance.now(), true);
}
function renderTitle(now, force = false) {
  if (!force && now - coverLast < 1000 / 30) return;
  const dt = force ? 0 : clamp((now - coverLast) / 1000, 0, 0.09);
  coverLast = now;
  coverClock += dt;
  S.seconds = 36 + coverClock;
  walkCivilians(dt);
  cam.x = 15 + sin(coverClock * 0.097) * 60;
  cam.y = -76 + sin(coverClock * 0.076) * 34;
  cam.z = max(W / 1550, H / 846);
  render(S.seconds);
}
function launchSlot(n, d, paired = false) {
  if (!d) return;
  selectSlot(n);
  titleFocus = '';
  pendingRun = null;
  confirmSlot = null;
  startState(d, paired);
  if (!S.muted) sound();
}
function applyDestination() {
  const s = readSlot(chosen);
  if (confirmSlot && s.primary !== confirmSlot.primary) {
    show('saves');
    toast('This slot changed. Select it again to review the new save.');
    return;
  }
  if (!archiveSlot(s)) return;
  if (shelfMode === 'copy') {
    try {
      const dest = slotKey(chosen);
      const stamp = Date.now();
      const copy = JSON.stringify({ ...checkpoint(), savedAt: stamp });
      if (s.data) localStorage.setItem(dest + '.bak', s.recovered ? s.rawBackup : s.primary);
      localStorage.setItem(dest, copy);
      show('pause');
      toast('Copied your game to ' + slotLabel(chosen));
    } catch {
      toast('Could not write this slot. Use Export save.');
    }
    return;
  }
  if (shelfMode === 'new') {
    const d = newPatrol();
    if (!startLesson) {
      d.orchard = null;
      d.story.visit = newVisit('home');
    }
    d.muted = S.muted;
    d.shake = S.shake;
    launchSlot(chosen, d, pendingPair);
  } else launchSlot(chosen, pendingRun);
}
function replaceOrPlay() {
  confirmSlot = readSlot(chosen);
  if (confirmSlot.occupied) {
    show('replace');
    return;
  }
  applyDestination();
}
function coverBack() {
  if (menu === 'title') return;
  if (menu === 'leaveRun') {
    show('pause');
    return;
  }
  if (menu === 'settings') {
    titleFocus = 'options';
    show('title');
    return;
  }
  if (menu === 'saves') {
    pendingRun = null;
    if (activeSlot >= 0) show('pause');
    else {
      titleFocus = shelfMode === 'new' ? 'newRun' : 'loadRun';
      show('title');
    }
    return;
  }
  if (menu === 'replace') {
    if (shelfMode === 'new') {
      show('playMode');
      return;
    }
    if (shelfMode === 'recover') {
      shelfMode = 'load';
      show('fileInfo');
      return;
    }
  }
  titleFocus = 'slot:' + chosen;
  show('saves');
}
function coverAction(op, arg) {
  tone('click');
  switch (op) {
    case 'close':
    case 'cancelReplace':
      coverBack();
      return;
    case 'continueGame': {
      const s = latest();
      if (s) launchSlot(s.n, s.data);
      else openShelf('load');
      return;
    }
    case 'controlsHome':
      setupReturn = menu;
      configScout = max(0, activeInput);
      show('controls');
      return;
    case 'options':
      show('settings');
      return;
    case 'menuSound':
    case 'menuShake':
      if (op === 'menuSound') {
        S.muted = !S.muted;
        sound();
      } else S.shake = !S.shake;
      try {
        localStorage.setItem(key + '.defaults', JSON.stringify({ muted: S.muted, shake: S.shake }));
      } catch {}
      renderCover(true);
      return;
    case 'full':
      (document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
      ).catch(() => toast('Full screen is unavailable.'));
      return;
    case 'newRun':
      openShelf('new');
      return;
    case 'loadRun':
      openShelf('load');
      return;
    case 'fileImport':
      chooseImport();
      return;
    case 'slot':
      chosen = Number(arg);
      if (shelfMode === 'load') {
        show('fileInfo');
        return;
      }
      if (shelfMode === 'new') {
        startLesson = false;
        show('playMode');
        return;
      }
      if (shelfMode === 'copy' && chosen === activeSlot) {
        if (save()) {
          show('pause');
          toast('Game saved to ' + slotLabel(activeSlot));
        }
        return;
      }
      replaceOrPlay();
      return;
    case 'lessonFirst':
      startLesson = !startLesson;
      renderCover(true);
      return;
    case 'play':
      pendingPair = arg === '1';
      replaceOrPlay();
      return;
    case 'openSlot': {
      const s = readSlot(chosen);
      if (s.data) launchSlot(chosen, s.data);
      else openShelf('load');
      return;
    }
    case 'prior':
    case 'recover':
      pendingRun = op === 'recover' ? readSlot(chosen).backup : parseSave(stored(slotKey(chosen) + '.prior'));
      if (pendingRun) {
        shelfMode = 'recover';
        replaceOrPlay();
      }
      return;
    case 'confirmReplace':
      applyDestination();
      return;
    case 'exportSlot': {
      if (menu === 'leaveRun') {
        downloadSave(checkpoint(), activeSlot);
        return;
      }
      const s = readSlot(chosen);
      downloadSave(s.data || s.primary || s.rawBackup, chosen);
      return;
    }
    case 'replaceNew':
      shelfMode = 'new';
      show('playMode');
      return;
    case 'discardRun':
      goHome();
      return;
  }
}
