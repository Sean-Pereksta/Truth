'use strict';
// One railway diagram has three trains. A switch either lets its two lines
// run straight, or swaps them. At a scheduled stop the indicated train must
// also pass the correct platform before it reaches its terminus.
const railPaint = ['#ffd075', '#8ee5cf', '#f7a499'];
const trainCode = (i) => 'ABC'[i];
function sketchLine(plan, bits) {
  const n = plan.switches.length;
  const paths = [[], [], []];
  let lanes = [0, 1, 2];
  const order = [];
  for (let i = 0; i < n; i++) {
    const top = Number(plan.switches[i]) - 1;
    const after = lanes.slice();
    if (bits[i]) [after[top], after[top + 1]] = [after[top + 1], after[top]];
    const x = 96 + ((i + 0.5) * 608) / n,
      w = 225 / n;
    lanes.forEach((id, row) => {
      const y = 50 + 94 * row,
        ey = 50 + 94 * after.indexOf(id);
      const d = `L${x - w},${y} C${x},${y} ${x},${ey} ${x + w},${ey}`;
      paths[id].push(d);
    });
    order.push(after);
    lanes = after;
  }
  return {
    order,
    tracks: paths.map((way, i) => `M60,${50 + 94 * i}${way.join('')}L740,${50 + 94 * lanes.indexOf(i)}`),
  };
}
function railSheet(plan) {
  const bits = plan.switches.split('').map(() => false);
  const goal = sketchLine(
    plan,
    plan.solution.split('').map((n) => n === '1'),
  ).order;
  const checks = plan.stops.map(([after, row]) => [after - 1, row, goal[after - 1][row]]);
  for (let row = 0; row < 3; row++) checks.push([goal.length - 1, row, goal.at(-1)[row]]);
  return { kind: 'rail', plan, bits, goal, checks };
}
function sortSheet(plan) {
  return { kind: 'sort', plan, active: 0, assign: plan.pairs.map(() => -1), checked: false };
}
function openRoomBoard(plan, title, done) {
  const sheet = plan.pairs ? sortSheet(plan) : railSheet(plan);
  speak(plan.who, title, plan.prompt, null, done, { sheet });
}
function worksheetDone(s) {
  if (s.kind === 'sort') return s.assign.every((n, i) => n === i);
  const { order } = sketchLine(s.plan, s.bits);
  return s.checks.every(([k, row, id]) => order[k][row] === id);
}
function railView(s) {
  const plan = s.plan,
    n = s.bits.length;
  const { tracks, order } = sketchLine(plan, s.bits);
  const badge = (id, x, y, r, ok = true) => `<g transform="translate(${x},${y})">
    <circle r="${r + 4}" fill="#101d24" stroke="${ok ? '#e5d8ae' : '#e26f5b'}" stroke-width="2.5"/>
    <circle r="${r}" fill="${railPaint[id]}"/><text text-anchor="middle" font-family="Georgia" font-weight="bold" fill="#142432" font-size="${r * 1.24}" y="${r * 0.42}">${trainCode(id)}</text></g>`;
  const switches = s.bits
    .map((on, i) => {
      const x = 96 + ((i + 0.5) * 608) / n,
        y = 97 + 94 * (Number(plan.switches[i]) - 1);
      return `<button class="turnout ${on ? 'swapped' : ''}" data-do="turnout:${i}" aria-label="Switch ${i + 1} · ${on ? 'crossed' : 'straight'}" aria-pressed="${on}" style="left:${x / 8}%;top:${(100 * y) / 288}%">${i + 1}</button>`;
    })
    .join('');
  const checks = s.checks
    .map(([k, row, id]) => {
      const ready = order[k][row] === id,
        terminal = k === n - 1;
      const x = terminal ? 758 : 96 + ((k + 1) * 608) / n;
      return badge(id, x, 50 + 94 * row, terminal ? 25 : 17, ready);
    })
    .join('');
  return `<div class="crewNames">${plan.jobs.map((job, i) => `<span style="color:${railPaint[i]}"><b>${trainCode(i)}</b> ${job}</span>`).join('')}</div>
    <div class="dispatchPlot"><svg viewBox="0 0 800 288" role="img" aria-label="Trains enter at left. Routes end at the three lettered stations on the right.">
    ${tracks
      .map(
        (d, i) => `<path d="${d}" fill="none" stroke="#18252c" stroke-width="19"/>
    <path d="${d}" fill="none" stroke="${railPaint[i]}" stroke-width="11"/>
    <path d="${d}" fill="none" stroke="#493231" stroke-width="4" stroke-dasharray="3 9"/>`,
      )
      .join('')}
    ${tracks
      .map(
        (d, i) =>
          badge(i, 42, 50 + 94 * i, 25) +
          `<g>
      <rect x="-19" y="-11" width="38" height="22" rx="6" stroke="#172934" stroke-width="3" fill="${railPaint[i]}"/>
      <rect x="-11" y="-6" width="10" height="12" rx="2" fill="#253e43"/><circle cx="8" cy="0" r="5" fill="#fff9c8"/>
      <animateMotion path="${d}" dur="6s" rotate="auto" repeatCount="indefinite" /></g>`,
      )
      .join('')}
    ${checks}</svg>${switches}</div>
    <div class="dispatchNote">From left to right, connect each train to its letter${plan.stops.length ? ', including the small stops' : ''}. Select a number to change the tracks.</div>`;
}
function sortView(s) {
  const { pairs, order } = s.plan;
  return `<div class="parcelGrid"><div>${pairs
    .map(([face, title, line], i) => {
      const placed = s.assign.indexOf(i),
        active = i === s.active;
      return `<button class="filePick ${active ? 'lit' : ''}" data-do="filePick:${i}" aria-pressed="${active}">
      ${objectNames.includes(face) ? cluePicture(face) : portrait(face)}
      <span><strong>${placed === i && s.checked ? '✓ ' : ''}${title}</strong><small>${line}</small></span>
      </button>`;
    })
    .join('')}</div><div>${order
    .map((i) => {
      const target = pairs[i][3],
        id = s.assign[i],
        match = id === i;
      const cls = s.checked ? (match ? 'done' : id >= 0 ? 'wrong' : '') : '';
      return `<button class="shelfPick ${cls}" data-do="shelfPick:${i}">
      <span><strong>${target}</strong><small>${id < 0 ? 'Place here' : (match && s.checked ? '✓ ' : '') + pairs[id][1]}</small></span>
      </button>`;
    })
    .join('')}</div></div>
    <div class="dispatchNote">Choose a card on the left, then its place on the right. You can change any pair.</div>`;
}

function drawRoomBoard(e, focus) {
  const s = e.sheet,
    train = s.kind === 'rail',
    done = worksheetDone(s);
  const old = panel.querySelector('.dispatchBody');
  const past = old?.scrollTop || 0;
  const count = train
    ? s.checks.filter(([i, r, id]) => sketchLine(s.plan, s.bits).order[i][r] === id).length
    : s.assign.filter((n) => n >= 0).length;
  const status = train
    ? count + ' / ' + s.checks.length + ' stops'
    : count + ' / ' + s.assign.length + ' placed';
  panel.innerHTML = `<article class="encounter dispatchDesk">
    <div class="conversation">${portrait(e.who)}
      <div><small>${e.title}</small><h2>${s.plan.title}</h2></div>
      <b class="checkCount" role="status">${done ? '✓ Ready' : status}</b>${btn('close', '×', 'close')}</div>
    <div class="scroll dispatchBody"><p>${e.text}</p>
      ${train ? railView(s) : sortView(s)}
      <div class="boardStatus" role="status">${e.feedback || ''}</div>
    </div>
    <div class="dispatchActions">
    ${btn('boardHint', 'Hint', '', done)}${btn('boardReset', 'Start over')}
    ${btn('reply:0', done ? s.plan.finish || (train ? 'Send trains' : 'Hand over') : 'Check', 'primary')}</div>
    </article>`;
  const body = panel.querySelector('.dispatchBody');
  body.scrollTop = past;
  const target =
    focus && [...panel.querySelectorAll('button')].find((el) => el.dataset.do === focus && !el.disabled);
  const first = panel.querySelector('.filePick.lit, .turnout');
  const el = done ? panel.querySelector('.primary') : target || first;
  el?.focus({ preventScroll: true });
  if (el && focus && body.contains(el)) el.scrollIntoView({ block: 'nearest' });
}
function boardResponse(e, op, n) {
  const s = e.sheet,
    train = s.kind === 'rail';
  let focus = globalThis.document?.activeElement?.dataset?.do;
  e.feedback = '';
  if (op === 'turnout' && train && integerWithin(n, 0, s.bits.length - 1)) s.bits[n] = !s.bits[n];
  else if (op === 'filePick' && !train && integerWithin(n, 0, s.assign.length - 1)) s.active = n;
  else if (op === 'shelfPick' && !train && integerWithin(n, 0, s.assign.length - 1)) {
    const old = s.assign.indexOf(s.active);
    if (old !== -1) s.assign[old] = -1;
    s.assign[n] = s.active;
    s.checked = false;
    const next = s.assign.findIndex((_, i) => !s.assign.includes(i));
    if (next >= 0) {
      s.active = next;
      focus = 'filePick:' + next;
    }
  } else if (op === 'boardHint' && !worksheetDone(s)) {
    if (train) {
      const k = s.bits.findIndex((on, i) => on !== (s.plan.solution[i] === '1'));
      if (k >= 0) {
        s.bits[k] = !s.bits[k];
        focus = 'turnout:' + k;
        e.feedback = 'Switch ' + (k + 1) + ' set. Follow the route from the left.';
      }
    } else {
      const k = s.assign.findIndex((v, i) => v !== i);
      const old = s.assign.indexOf(k);
      if (old !== -1) s.assign[old] = -1;
      s.assign[k] = k;
      s.checked = true;
      e.feedback = s.plan.pairs[k][1] + ' → ' + s.plan.pairs[k][3];
      s.active = max(
        0,
        s.assign.findIndex((v, i) => i !== v),
      );
      focus = 'filePick:' + s.active;
    }
  } else if (op === 'boardReset') {
    e.sheet = train ? railSheet(s.plan) : sortSheet(s.plan);
    focus = '';
  } else if (op === 'reply' && n === 0) {
    if (worksheetDone(s)) {
      encounter = null;
      show('');
      tone('craft');
      e.choose?.(0);
      return;
    }
    if (train) {
      const { order } = sketchLine(s.plan, s.bits);
      const [i, row, id] = s.checks.find(([a, r, j]) => order[a][r] !== j);
      e.feedback =
        'Train ' +
        trainCode(id) +
        ' needs the ' +
        ['top', 'middle', 'bottom'][row] +
        (i === s.bits.length - 1 ? ' platform at the end.' : ' track after switch ' + (i + 1) + '.');
    } else {
      s.checked = true;
      const count = s.assign.filter((v, i) => i === v).length;
      e.feedback = count + ' correct. Keep the marked pairs and check the others.';
    }
    focus = '';
  } else return;
  tone('click');
  drawRoomBoard(e, focus);
}
