'use strict';
// A scene is a temporary view over one quest receipt. It never drives field
// physics. Manual advances, natural endings and skipping use the same exit.
let filmRun = null;
const filmRate = [0.7, 1, 1.4, 2];
const filmBeat = (f) => f.beats[f.index];
const isReading = (f) => f.history || f.paused;
const mustAnswer = (f) =>
  !!filmBeat(f)?.question && f.mode !== 'replay' && f.answers[filmBeat(f).question] == null;
function launchFilm(id, mode = 'field') {
  const t = S.story;
  if (filmRun || !filmList.includes(id)) return false;
  if (mode === 'replay') {
    if (!t.films.includes(id)) return false;
  } else if (mode === 'victory') {
    if (id !== 'reunion' || !gameWon()) return false;
  } else if (mode === 'duel') {
    if (id !== 'general' || !generalReady()) return false;
  } else if (mode === 'visit') {
    if (t.visit?.phase !== 7 || (t.visit.kind === 'home' ? 'opening' : 'homecoming') !== id) return false;
  } else if (trackedStep('main')?.scene !== id) return false;
  const beats = screenplay(id);
  if (!beats?.length) return false;
  filmRun = {
    id,
    mode,
    beats,
    token: stamped('main'),
    index: 0,
    elapsed: 0,
    playTime: 0,
    hold: 0,
    paused: false,
    history: false,
    answers: {},
    key: false,
    finger: false,
    skip: false,
    speed: t.speed,
    auto: t.auto,
    musicAt: 0,
    notes: 0,
    cam: null,
  };
  show('cinema');
  enterBeat(filmRun);
  return true;
}
function playMemory(id) {
  return launchFilm(id, 'replay');
}
function endFilm() {
  const f = filmRun;
  if (!f || mustAnswer(f)) return;
  filmRun = null;
  if (music && !S.muted) playScore(cue);
  if (f.mode === 'replay') {
    show('journal');
    openJournalTab(2);
    journal.film = true;
    refresh();
    return;
  }
  const t = S.story;
  if (stamped('main') !== f.token) {
    show('');
    return;
  }
  Object.assign(t.choices, f.answers);
  rememberFilm(f.id);
  t.speed = f.speed;
  t.auto = f.auto;
  show('');
  if (f.mode === 'duel') enterSquare(f.lead);
  else if (f.mode === 'victory') {
    save();
    toast('Victory  ·  Family reunited  ·  +4,900 XP', 5500);
  } else if (f.mode === 'visit') {
    if (!t.films.includes(f.id)) t.films.push(f.id);
    endVisit();
    if (f.id === 'opening') {
      toast('Handmade pocket watch  ·  Follow the paws to Mama’s letter', 4300);
    } else toast('The porch light is on. Explore freely or finish your journal.', 5000);
  } else if (f.id === 'lever' && t.visit?.kind === 'train') {
    endVisit(storySpot(8, 'south'));
  } else stepForward('main', f.token);
  for (const p of squad()) motionOf(p).inv = max(1.5, motionOf(p).inv);
  prev = performance.now();
}
function enterBeat(f) {
  const b = filmBeat(f);
  f.elapsed = 0;
  f.triggered = false;
  const count = b.text ? b.text.trim().split(/\s+/).length : 0;
  f.duration = b.hold || max(2.2, 1.4 + count * 0.275 + (b.text.match(/[.?!…,]/g)?.length || 0) * 0.19);
  f.transition = !f.index || b.room !== f.beats[f.index - 1].room;
  if (f.transition) {
    f.cam = null;
    f.cutTime = f.playTime;
  }
  filmOverlay();
  if (
    !f.skip &&
    ['alarm', 'crash', 'static', 'strike', 'pull', 'tray', 'desk', 'hand', 'pass', 'switch'].includes(
      b.action,
    )
  ) {
    f.sound = {
      alarm: 'bugle',
      crash: 'wood',
      static: 'swing',
      strike: 'heavy',
      pull: 'reload',
      tray: 'parry',
      desk: 'wood',
      hand: 'swap',
      pass: 'craft',
      switch: 'reload',
    }[b.action];
  } else f.sound = null;
}
function advanceFilm(f) {
  if (!f || f !== filmRun || isReading(f) || mustAnswer(f)) return;
  if (f.index === f.beats.length - 1) return endFilm();
  ++f.index;
  enterBeat(f);
}
function skipFilm(f) {
  if (!f || isReading(f) || mustAnswer(f)) return;
  f.hold = 0;
  f.finger = f.key = false;
  f.skip = true;
  const next =
    f.mode === 'replay'
      ? -1
      : f.beats.findIndex((b, i) => i > f.index && b.question && f.answers[b.question] == null);
  if (next < 0) endFilm();
  else {
    f.index = next;
    enterBeat(f);
  }
}
function filmOverlay() {
  const f = filmRun;
  if (!f) return;
  const b = filmBeat(f),
    ask = mustAnswer(f);
  const hint = touchMode ? 'Tap' : activeInput >= 0 ? 'A' : 'Space';
  let log = '';
  if (f.history)
    log = `<section class="transcript"><h2>${filmTitles[f.id]}</h2><div class="scroll">
    ${f.beats
      .slice(0, f.index + 1)
      .filter((b) => b.text)
      .map((b) => `<p><strong>${b.who || '·'}</strong> ${b.text}</p>`)
      .join('')}</div>${btn('filmHistory', 'Back to scene', 'primary')}</section>`;
  else if (f.paused)
    log = `<section class="transcript"><small>PAUSED</small><h2>${filmTitles[f.id]}</h2>
    ${btn('filmPause', 'Resume', 'primary')}</section>`;
  const isReplay = f.mode === 'replay';
  const answers = ask
    ? filmQuestions[b.question].map((str, i) => btn('filmChoice:' + i, str, i ? '' : 'primary')).join('')
    : '';
  panel.innerHTML = `<div class="movie" aria-label="${filmTitles[f.id]}">
    <div class="reelTop"><small>${isReplay ? 'REPLAY &nbsp; · &nbsp; ' : ''}${filmTitles[f.id]}</small>
      <div class="reelControls">
        ${btn('filmHistory', f.history ? 'Back' : 'History')}
        ${btn('filmAuto', f.auto ? 'Auto ✓' : 'Manual')}
        ${btn('filmSpeed', f.speed + '×')}
        ${btn('filmPause', f.paused ? 'Resume' : 'Pause')}
        <button class="skipHold" data-do="holdFilm" aria-label="Hold to skip scene" ${ask || isReading(f) ? 'disabled' : ''}>Hold Skip</button>
      </div>
    </div>
    ${
      !isReading(f)
        ? `${ask ? '' : '<div class="advanceFilm" data-do="filmNext"></div>'}
    <div class="cueLine" role="status" aria-live="polite"><div class="cueBox ${b.text ? '' : 'silent'}">
      ${b.who ? '<strong>' + b.who + '</strong>' : ''}${b.text ? '<span>' + b.text + '</span>' : ''}
      ${answers ? '<div class="filmOptions">' + answers + '</div>' : ''}
    </div>
    ${!ask ? btn('filmNext', hint + ' &nbsp; ›', 'movieNext') : ''}</div>`
        : log
    }
  </div>`;
  const hold = panel.querySelector('.skipHold');
  hold.onpointerdown = (e) => {
    e.preventDefault();
    hold.setPointerCapture(e.pointerId);
    f.finger = true;
  };
  hold.onlostpointercapture =
    hold.onpointerup =
    hold.onpointercancel =
      () => {
        f.finger = false;
      };
  if (ask || isReading(f)) panel.querySelector('.primary')?.focus({ preventScroll: true });
  if (f.history) {
    const el = panel.querySelector('.scroll');
    el.scrollTop = el.scrollHeight;
  }
}
function filmAction(op, arg) {
  const f = filmRun;
  if (!f) return;
  const b = filmBeat(f);
  switch (op) {
    case 'filmNext':
      return advanceFilm(f);
    case 'filmPause':
      if (f.history) f.history = false;
      else f.paused = !f.paused;
      break;
    case 'filmHistory':
      f.history = !f.history;
      break;
    case 'filmAuto':
      f.auto = !f.auto;
      break;
    case 'filmSpeed':
      f.speed = filmRate[mod(filmRate.indexOf(f.speed) + 1, filmRate.length)];
      break;
    case 'filmChoice':
      if (isReading(f) || !mustAnswer(f) || !integerWithin(+arg, 0, 1)) return;
      f.answers[b.question] = +arg;
      if (f.skip) skipFilm(f);
      else advanceFilm(f);
      return;
    default:
      return;
  }
  f.key = f.finger = false;
  f.hold = 0;
  filmOverlay();
}
function readFilmKey(e) {
  const f = filmRun;
  if (!f) return;
  const action = {
    KeyP: 'filmPause',
    KeyH: 'filmHistory',
    KeyT: 'filmAuto',
    KeyR: 'filmSpeed',
    Space: 'filmNext',
  }[e.code];
  if (e.code === 'Escape') {
    e.preventDefault();
    if (!e.repeat) {
      if (isReading(f)) filmAction('filmPause');
      else f.key = true;
    }
  } else if (action) {
    e.preventDefault();
    if (!e.repeat) {
      if (action === 'filmNext' && mustAnswer(f)) panel.querySelector('.filmOptions :focus')?.click();
      else filmAction(action);
    }
  } else if (e.code.startsWith('Arrow') && mustAnswer(f) && !isReading(f)) {
    e.preventDefault();
    panel.querySelectorAll('.filmOptions button')[+['ArrowRight', 'ArrowDown'].includes(e.code)]?.focus();
  }
}
function reelPad(s, pressed) {
  const f = filmRun;
  if (!f) return;
  if (pressed(8)) return filmAction('filmHistory');
  if (pressed(9) || (pressed(1) && isReading(f))) return filmAction('filmPause');
  if (pressed(3)) return filmAction('filmAuto');
  if (pressed(5)) return filmAction('filmSpeed');
  if (pressed(0)) {
    if (isReading(f)) return filmAction(f.history ? 'filmHistory' : 'filmPause');
    if (mustAnswer(f)) return panel.querySelector('.filmOptions :focus')?.click();
    return advanceFilm(f);
  }
  if (mustAnswer(f) && !isReading(f)) {
    const dir = chooseDirection(s, pressed);
    if (dir >= 0) panel.querySelectorAll('.filmOptions button')[dir % 2]?.focus();
  }
  if (f.history && s.right.y) panel.querySelector('.scroll').scrollTop += s.right.y * 14;
}
function reelStep(dt) {
  const f = filmRun;
  if (!f) return;
  const b = filmBeat(f);
  if (!isReading(f)) {
    f.playTime += dt;
    const held = f.key || f.finger || seats.some((s) => (!s.index || mate()) && s.buttons[1]);
    f.hold = held && !mustAnswer(f) ? f.hold + dt : 0;
    const skip = panel.querySelector('.skipHold');
    if (skip) skip.style.setProperty('--hold', min(100, f.hold * 125) + '%');
    if (f.hold >= 0.8) {
      skipFilm(f);
      return;
    }
    if (f.auto || f.elapsed < f.duration)
      f.elapsed = min(f.duration, f.elapsed + dt * (b.text ? f.speed : 1));
    if (f.sound && !f.triggered && f.elapsed > 0.19) {
      tone(f.sound);
      f.triggered = true;
    }
    playUnderscore(f, b);
  }
  paintShot(f, b, clamp(f.elapsed / f.duration, 0, 1));
  if (f.elapsed >= f.duration && f.auto) advanceFilm(f);
}
function playUnderscore(f, b) {
  if (S.muted || !audio || scoreSuspended || f.playTime < f.musicAt) return;
  const dark =
    ['fight', 'road', 'years', 'signal', 'office', 'surrender'].includes(b.room) || b.action === 'radio';
  const warm = [
    'mountains',
    'embrace',
    'together',
    'sunset',
    'credits',
    'laugh',
    'family',
    'victory',
  ].includes(b.action);
  const root = dark ? 146.83 : warm ? 220 : 196;
  const notes = dark
    ? [0, 7, 12, 3, 10, 7, 5, -2]
    : warm
      ? [0, 7, 11, 16, 14, 12, 11, 7]
      : [0, 7, 14, 12, 7, 9, 5, 2];
  const n = f.notes++ % 8;
  f.musicAt = f.playTime + (dark ? 0.51 : warm ? 0.64 : 0.85);
  for (const shift of n % 4 ? [notes[n]] : [notes[n], notes[n] - 12, notes[n] + 7]) {
    const time = audio.currentTime + 0.02,
      g = audio.createGain(),
      osc = audio.createOscillator();
    osc.type = n % 4 ? 'sine' : 'triangle';
    osc.frequency.value = root * 2 ** (shift / 12);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(n % 4 ? 0.028 : 0.015, time + 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 2.4);
    osc.connect(g).connect(audio.destination);
    osc.start(time);
    osc.stop(time + 2.42);
  }
}
