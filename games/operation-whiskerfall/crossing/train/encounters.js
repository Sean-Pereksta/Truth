'use strict';
// Prompts are temporary. The journal receipt is only written on success, so
// putting down a puzzle, closing the book or reloading is always safe.
let encounter = null;
function speak(who, title, text, answers, choose, options = {}) {
  encounter = { who, title, text, answers: answers || ['Continue'], choose, ...options };
  show('encounter');
}
function readEncounter(keep = false) {
  const { who, title, text, answers, aside, board, required, feedback } = encounter;
  const target = keep && document.activeElement?.dataset?.do;
  if (encounter.sheet) return drawRoomBoard(encounter, target);
  if (encounter.live) {
    panel.innerHTML = `<article class="encounter roomLine"><div class="scroll">
      <div class="lineHead"><strong>${who}</strong><small>${title}</small>${btn('close', '×', 'close')}</div>
      <p>${text}</p>
      ${feedback || aside ? '<div class="tipLine" role="status">' + (feedback || aside) + '</div>' : ''}
      <div class="replies ${answers.length > 1 ? 'several' : ''}">${answers
        .map((answer, i) => btn('reply:' + i, answer, !i ? 'primary' : ''))
        .join('')}</div>
      </div></article>`;
    (
      (target && [...panel.querySelectorAll('.replies button')].find((el) => el.dataset.do === target)) ||
      panel.querySelector('.replies button')
    )?.focus({ preventScroll: true });
    return;
  }
  const desk = encounter.clues,
    signal = encounter.signal;
  const waiting = signal && signal.heard !== signal.pattern;
  const chapter = !board && !signal && !desk && (portraitOrder.includes(who) || localPortraits.includes(who));
  panel.innerHTML = `<article class="encounter ${board ? 'repairCard' : desk ? 'deskCard' : signal ? 'signalCard' : 'talkCard'}${chapter ? ' illustrated' : ''}">
    ${chapter ? `<div class="listener">${portrait(who)}${sticker(2)}</div>` : ''}
    <div class="conversation">
      ${chapter ? '' : who ? portrait(who) : sticker(4)}
      <div><small>${title}</small><h2>${who || 'Field notes'}</h2></div>
      ${required ? '' : btn('close', '×', 'close')}</div>
    <div class="scroll">
      <div class="spokenLine">${encounter.object ? cluePicture(encounter.object) : ''}<p>${text}</p></div>
      ${desk ? deskView(encounter) : ''}
      ${aside ? '<div class="tipLine">' + aside + '</div>' : ''}
      ${board ? boardView(board) : ''}
      ${signal ? signalView(signal) : ''}
      ${feedback ? '<div class="tipLine" role="status">' + feedback + '</div>' : ''}
      <div class="replies ${answers.length > 1 ? 'several' : ''}">${answers
        .map((answer, i) =>
          btn(
            'reply:' + i,
            answer,
            answers.length === 1 || (!desk && i === 0) ? 'primary' : '',
            waiting || (board && !board.solved),
          ),
        )
        .join('')}</div>
    </div></article>`;
  const b = board?.solved || (signal && !waiting) ? panel.querySelector('.primary') : null;
  (
    b ||
    (target &&
      [...panel.querySelectorAll('[data-do]')].find((el) => el.dataset.do === target && !el.disabled)) ||
    panel.querySelector('.junctions button, .clueShelf button, .signalKeys button, .replies button')
  )?.focus({ preventScroll: true });
}
function respond(op, arg) {
  const e = encounter;
  if (!e) return;
  if (op === 'close') {
    if (e.required) return;
    encounter = null;
    show('');
    e.cancel?.();
    return;
  }
  const b = e.board,
    index = +arg;
  if (e.sheet) return boardResponse(e, op, index);
  if (e.signal && (op === 'tapTone' || op === 'signalHint')) return answerSignal(e, op, index);
  if (e.signal && e.signal.pattern !== e.signal.heard) return;
  if (e.clues && op === 'inspect' && integerWithin(index, 0, e.clues.length - 1)) {
    e.clue = index;
    if (!e.seen.includes(index)) e.seen.push(index);
    e.feedback = null;
    tone('click');
    readEncounter(true);
    return;
  }
  if (b && (op === 'rotate' || op === 'hintWire')) {
    if (op === 'rotate') {
      if (!integerWithin(index, 0, b.parts.length - 1)) return;
      b.parts[index] = turnWire(b.parts[index]);
      b.turns++;
    } else {
      // One connection at a time. A less experienced player can always work
      // through the entire repair with their partner's help.
      const k = b.path.find((n) => b.parts[n] !== b.answer[n]);
      if (k != null) b.parts[k] = b.answer[k];
    }
    lightCircuit(b);
    tone(b.solved ? 'craft' : 'click');
    readEncounter(true);
    return;
  }
  if (op !== 'reply' || !integerWithin(index, 0, e.answers.length - 1) || (b && !b.solved)) return;
  if (e.correct != null && e.correct !== index) {
    e.feedback = e.again || 'That doesn’t fit the clue. Try another answer.';
    tone('click');
    readEncounter(true);
    return;
  }
  encounter = null;
  show('');
  tone(b ? 'craft' : 'click');
  e.choose?.(index);
}
const wireEnds = [
  [0, -1, 1, 4],
  [1, 0, 2, 8],
  [0, 1, 4, 1],
  [-1, 0, 8, 2],
];
const turnWire = (mask) => ((mask << 1) & 15) | (mask >> 3);
const wirePaths = [
  [0, 1, 4, 5, 8],
  [3, 0, 1, 4, 7, 8, 5, 2],
  [6, 7, 4, 3, 0, 1, 2, 5, 8],
  [0, 3, 4, 1, 2],
  [3, 6, 7, 4, 1, 2, 5, 8],
  [6, 3, 0, 1, 4, 7, 8, 5],
  [0, 1, 4, 3, 6, 7, 8, 5, 2],
];
function makeCircuit(stage, help = 0) {
  const simple = stage === 'cycle',
    hash = [...stage].reduce((n, ch) => (n * 17 + ch.charCodeAt(0)) >>> 0, 5);
  const path = wirePaths[simple ? 0 : 1 + (hash % (wirePaths.length - 1))],
    rand = seed(hash);
  const sockets = Array.from({ length: 9 }, () => [10, 5, 3, 6, 9, 12][floor(rand() * 6)]);
  const port = (d) => ({ 1: 2, 3: 4, '-1': 8, '-3': 1 })[d];
  for (const [i, n] of path.entries())
    sockets[n] = (i === 0 ? 8 : port(path[i - 1] - n)) | (i === path.length - 1 ? 2 : port(path[i + 1] - n));
  const parts = sockets.slice();
  let changed = 0;
  for (const n of path) {
    const off = simple ? [1, 5].includes(n) : rand() < 0.82;
    if (!off || changed >= path.length - min(help, 4)) continue;
    do {
      parts[n] = turnWire(parts[n]);
    } while (!simple && parts[n] !== sockets[n] && rand() < 0.33);
    if (parts[n] !== sockets[n]) changed++;
  }
  const b = { parts, answer: sockets, path, turns: 0 };
  lightCircuit(b);
  if (b.solved) {
    parts[path[0]] = turnWire(sockets[path[0]]);
    lightCircuit(b);
  }
  return b;
}
function lightCircuit(b) {
  const first = b.path[0],
    last = b.path.at(-1);
  const on = b.parts[first] & 8 ? [first] : [];
  for (const n of on)
    for (const [x, y, a, d] of wireEnds) {
      const m = n + x + 3 * y;
      if (b.parts[n] & a && b.parts[m] & d && integerWithin((n % 3) + x, 0, 2) && !on.includes(m)) on.push(m);
    }
  b.solved = !!(on.includes(last) && b.parts[last] & 2);
  b.lit = on;
}
function boardView(b) {
  const points = [
    [0, -20],
    [20, 0],
    [0, 20],
    [-20, 0],
  ];
  const body = b.parts
    .map((mask, n) => {
      const ends = points.filter((_, i) => mask & (1 << i));
      const d = 'M' + ends[0] + ' Q0,0 ' + ends[1];
      const lit = b.lit.includes(n);
      return `<button data-do="rotate:${n}" aria-label="Turn connector ${n + 1}, ${wireEnds
        .map((port, i) => (port[2] & mask ? ['up', 'right', 'down', 'left'][i] : ''))
        .filter(Boolean)
        .join(' and ')}${lit ? ', lit' : ''}"
      class="${lit ? 'conducts' : ''} ${n === b.path[0] ? 'startWire' : ''} ${n === b.path.at(-1) ? 'endWire' : ''}">
      <svg viewBox="-20 -20 40 40" aria-hidden="true"><path d="${d}" stroke="#08181d" stroke-width="12" fill="none"/>
        <path d="${d}" stroke="currentColor" stroke-width="8" fill="none"/>
        <path d="${d}" stroke="${lit ? '#fff8bc' : '#dbc595'}" stroke-width="2" fill="none"/></svg></button>`;
    })
    .join('');
  return `<div class="repairBox ${b.solved ? 'fullyLit' : ''}"><div class="junctions">${body}</div>
    <div class="wiringCall">${b.solved ? '✓ Connection restored' : btn('hintWire', 'Hint · fit one piece')}</div></div>`;
}
function fixMachine(who, title, device, salt, done, cancel) {
  const names = {
    cycle: 'ignition',
    lamp: 'lamp',
    motor: 'starter',
    boiler: 'heating pipes',
    switch: 'track',
    relay: 'relay',
    door: 'door lock',
  };
  const help = mainFinished(11) ? 1 + (S.story.company[2] || 0) : 0;
  const board = makeCircuit(salt, help);
  speak(
    who,
    title,
    'Turn the tiles to connect the gold bolt on the left to the star on the right.',
    ['Test the ' + (names[device] || 'connection')],
    done,
    { board, cancel },
  );
}

// Send a railway call back by ear or by reading the lantern marks. The
// pattern stays available on request, even with sound turned off.
const bellKeys = ['Low', 'Middle', 'High'];
function callSignal(who, title, text, pattern, done, cancel) {
  const signal = { pattern, heard: '', open: false };
  speak(who, title, text, ['Send signal'], done, { signal, cancel });
  ringCall(pattern);
}
function ringCall(pattern) {
  if (S.muted || !audio) return;
  for (const [i, n] of [...pattern].entries()) {
    const start = audio.currentTime + 0.28 * i,
      osc = audio.createOscillator(),
      gain = audio.createGain();
    osc.frequency.value = [293.66, 392, 493.88][+n];
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.08, start + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.29);
    osc.connect(gain).connect(audio.destination);
    osc.start(start);
    osc.stop(start + 0.3);
  }
}
function signalView({ pattern, heard, open }) {
  const n = heard.length,
    done = pattern === heard;
  const dots = [...pattern]
    .map((note, i) => {
      const show = i < n || open || n === 0;
      return `<span class="${i < n ? 'litNote' : ''}">${i < n ? '✓ ' : ''}${show ? bellKeys[note] : '· · ·'}</span>`;
    })
    .join('');
  return `<div class="signalBox">
    <div role="status">${done ? '✓ Ready to send' : 'Repeat the notes from left to right'}</div>
    <div class="signalCode">${dots}</div>
    ${
      done
        ? ''
        : `<div class="signalKeys">${bellKeys
            .map((label, i) => btn('tapTone:' + i, `<i>${'●'.repeat(i + 1)}</i>${label}`))
            .join('')}</div>
      ${btn('signalHint', 'Show and play the call again', 'callHint')}`
    }
    </div>`;
}
function answerSignal(e, op, index) {
  const s = e.signal;
  if (op === 'signalHint') {
    s.open = true;
    ringCall(s.pattern);
  } else if (op === 'tapTone' && integerWithin(index, 0, 2) && s.heard !== s.pattern) {
    if (index === +s.pattern[s.heard.length]) {
      s.heard += String(index);
      ringCall(String(index));
      e.feedback = '';
    } else {
      tone('wood');
      s.heard = '';
      s.open = true;
      e.feedback = 'One more try. The call will stay visible.';
    }
  } else return;
  readEncounter(true);
}
