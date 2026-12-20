'use strict';
// The classic game's deck, hand ranking, dealer decisions, tell system and
// dart geometry are shared. The Golden Crossing wallet and save are separate.
const minnowArt = [
  'exterior',
  'room',
  'barkeep',
  'angler',
  'mouse',
  'dealer',
  'card-back',
  'chips',
  'faces',
  'target',
  'table-easy',
  'table-regular',
  'table-expert',
];
const tableRules = OW.TavernRules;
let minnowHouse, visit;
function boathouse() {
  minnowHouse = house('inn-exterior', 249, 805, 238, 'minnow', 'Copper Minnow • Cards & darts');
  prop('n8', 132, 831, 51, 11);
  prop('portico7', 153, 848, 49);
  prop('n8', 329, 850, 53, 11);
  prop('s13', 339, 829, 80, 0, { box: [33, 11] });
  prop('n9', 94, 703, 96, 0, { box: [42, 11] });
  prop('portico6', 124, 702, 63);
  prop('n6', 146, 698, 53);
  prop('n11', 85, 739, 42, 15, { hp: 43 });
  civilians.push({ id: 'a9', x: 105, y: 904, hx: 105, hy: 904, r: 4, phase: 8 });
}
const rooms = [
  {
    x: 481,
    y: 211,
    id: 'barkeep',
    title: 'Mae Saltpaw',
    w: 107,
    approach: 54,
    lines: [
      'I keep a spare lantern lit for the last courier over the bridge.',
      'There are three tables. At the little green one, five crowns cover your whole hand.',
      'You can leave a game and finish your hand when you return.',
    ],
  },
  {
    x: 181,
    y: 243,
    id: 'angler',
    title: 'Netmaker Lark',
    w: 94,
    approach: 33,
    lines: [
      'A low pair? I’d keep both cards and trade the rest.',
      'Wait for my ears to twitch. I never could keep a straight face.',
      'The dice are ornamental. It’s five-card draw here.',
    ],
  },
  {
    x: 814,
    y: 231,
    id: 'mouse',
    title: 'Pipkin',
    w: 81,
    approach: 37,
    lines: [
      'A double sits on the rim. The triple is a little over halfway out.',
      'The red bull pays fifty points, but a treble twenty is worth sixty.',
      'You can’t tell a bluff from a grin. At least, I hope you can’t.',
    ],
  },
  ...tableRules.tables.map(({ name, id }, i) => ({
    x: [220, 526, 810][i],
    y: [486, 473, 481][i],
    id: 'table-' + id,
    title: name,
    w: 201,
    approach: 27,
    table: i,
  })),
  { x: 1013, y: 426, id: 'darts', title: 'Darts with Pipkin', w: 119, approach: 39 },
  { x: 581, y: 631, id: 'exit', title: 'Return to Berlin', approach: -34 },
];
function enterMinnow() {
  visit = {
    scene: 'room',
    x: 583,
    y: 563,
    focus: 7,
    aim: -1,
    walk: false,
    step: 0,
    t: 0,
    goal: null,
    line: 0,
    discards: [],
    ai: 0,
  };
  show('minnow');
}
function closestSeat() {
  let best = 129,
    n = -1;
  for (const [i, p] of rooms.entries()) {
    const d = hypot(visit.x - p.x, visit.y - p.y - p.approach);
    if (d < best) {
      best = d;
      n = i;
    }
  }
  return n;
}
function toSeat(i) {
  const a = visit,
    p = rooms[i];
  const x = p.x,
    y = p.y + p.approach;
  a.focus = i;
  a.goal = { x, y, id: i };
  // A free aisle crosses the entire room below the tables. Walk to it
  // first when crossing a seating area, then approach from the open side.
  a.waypoints = [];
  const lane = 345;
  if (a.y > 399 && y > 399) {
    a.waypoints.push({ x: a.x, y: 554 }, { x, y: 554 });
  } else if (a.y > 399 !== y > 399) {
    const gaps = [87, 368, 668, 934];
    const gap = gaps.sort((u, v) => abs(a.x - u) + abs(u - x) - abs(a.x - v) - abs(v - x))[0];
    a.waypoints.push(
      { x: a.x, y: a.y > 399 ? 554 : lane },
      { x: gap, y: a.y > 399 ? 554 : lane },
      { x: gap, y: y > 399 ? 554 : lane },
      { x, y: y > 399 ? 554 : lane },
    );
  } else a.waypoints.push({ x: a.x, y: lane }, { x, y: lane });
  a.waypoints.push(a.goal);
}
function seatScene(scene) {
  visit.scene = scene;
  visit.goal = null;
  visit.ai = 0.61;
  visit.discards = [];
  resetControls();
  refresh();
}
function sit(i) {
  const p = rooms[i];
  if (!p) return;
  visit.focus = i;
  if (p.id === 'exit') {
    visit = null;
    show('');
    for (const a of squad()) motionOf(a).inv = max(motionOf(a).inv, 1.25);
    save();
    return;
  }
  if (p.table != null) {
    const ongoing = readHand(S.minnow);
    if (ongoing && ongoing.phase !== 'done') {
      if (ongoing.table !== p.table) {
        toast('Finish your hand at ' + tableRules.tables[ongoing.table].name + '.');
        toSeat(3 + ongoing.table);
        return;
      }
      seatScene('cards');
    } else seatScene('lobby');
  } else if (p.id === 'darts') newDarts();
  else {
    visit.line = 0;
    if (!S.minnow.talked.includes(i)) {
      S.minnow.talked.push(i);
      save();
    }
    seatScene('conversation');
  }
}
function walkInn(dt) {
  const a = visit;
  let { x, y } = direction();
  let len = hypot(x, y),
    dest;
  if (len > 0.15) a.goal = null;
  if (a.goal) {
    dest = a.waypoints[0];
    if (!dest) {
      a.goal = null;
      return;
    }
    const dist = hypot(a.x - dest.x, a.y - dest.y);
    x = (dest.x - a.x) / max(10, dist);
    y = (dest.y - a.y) / max(10, dist);
    if (dist < 7) {
      a.waypoints.shift();
      if (dest === a.goal) {
        a.goal = null;
        a.walk = false;
        if (dest.enter) sit(dest.id);
        return;
      }
    }
  }
  a.walk = hypot(x, y) > 0.1;
  if (a.walk) {
    const free = (x, y) =>
      x >= 62 &&
      x <= 1093 &&
      y > 216 &&
      y <= 600 &&
      !rooms.some((p) => p.table != null && ((x - p.x) / 102) ** 2 + ((y - p.y + 53) / 64) ** 2 < 1);
    const step = min(14, dt * 352);
    a.step += dt * 1.25;
    a.aim = atan2(y, x);
    if (free(a.x + x * step, a.y)) a.x += x * step;
    if (free(a.x, a.y + y * step)) a.y += y * step;
  }
}
function paintRoom() {
  const canvas = $('taproom');
  if (!canvas) return;
  const a = visit;
  c = canvas.getContext('2d');
  c.drawImage(art['inn-room'], 0, 0, 1152, 648);
  const near = closestSeat();
  const q = rooms
    .filter((p) => p.id !== 'exit')
    .concat(a)
    .sort((a, b) => a.y - b.y);
  for (const p of q) {
    if (p === a) {
      oval(p.x, p.y, 43, 11, '#0d0c20a3');
      c.save();
      c.translate(p.x, p.y);
      c.scale(1.36, 1.36);
      cat(0, 0, p.t, { ...hero(), walk: a.walk, aim: a.aim, step: a.step }, false, currentScout());
      c.restore();
      continue;
    }
    oval(p.x, p.y - 4, p.w * 0.48, p.w * 0.119, '#13091388');
    if (p.id === 'table-regular') {
      c.drawImage(art['inn-table-regular'], 0, 0, 460, 324, p.x - p.w / 2, p.y - 142, p.w, 142);
    } else if (p.id === 'barkeep') {
      pic('inn-barkeep', p.x, p.y, p.w);
      c.drawImage(
        art['inn-room'],
        0,
        (158 * art['inn-room'].height) / 648,
        art['inn-room'].width,
        (66 * art['inn-room'].height) / 648,
        0,
        158,
        1152,
        66,
      );
    } else
      pic(
        'inn-' + (p.id === 'darts' ? 'target' : p.id),
        p.x,
        p.y + sin(p.x + a.t * 2) * (p.table != null ? 0 : 1.7),
        p.w,
      );
    if (p.table != null) label([1, 3, 5][p.table] + ' ♛', p.x, p.y - 107, '#ffe194', 22);
  }
  for (let u of [173, 565, 963]) glow(u, 73, 139, '255,153,35', 0.24 + 0.034 * sin(u + 6 * a.t));
  if (a.goal) oval(a.goal.x, a.goal.y, 23, 9, '#ffd3654d', '#ffe2a9', 2);
  if (near >= 0) oval(a.x, a.y, 43, 14, null, '#ffdd88', 2.4);
  const next = $('sitDown');
  if (next) {
    setText(next, near < 0 ? 'Approach a table' : 'E   •   ' + rooms[near].title);
    next.disabled = near < 0;
  }
  c = ctx;
}
// Store only a shuffled-deck seed and a bounded list of committed inputs.
// Replay through the original rule engine to validate every saved move.
// Cards and payout strings from imported files never enter the DOM.
function readHand(book) {
  if (!book.hand) return null;
  const t = book.hand;
  if (
    !Number.isInteger(t.table) ||
    !tableRules.tables[t.table] ||
    !Number.isSafeInteger(t.seed) ||
    !Array.isArray(t.moves) ||
    t.moves.length > 28
  )
    throw Error('Invalid card table');
  let state = tableRules.deal([0], book.serial, seed(t.seed), t.table);
  state.seats[0].name = 'You';
  for (const move of t.moves) {
    if (!Array.isArray(move) || move.length > 4 || state.phase === 'done') throw Error('Invalid move');
    const id = state.seats[state.turn].id;
    const cmd = id === 2 ? tableRules.computer(state) : { action: move[0], cards: move.slice(1) };
    state = tableRules.act(state, id, cmd.action, cmd.cards);
    if (!state) throw Error('Illegal move');
  }
  return state;
}
function validBook(b) {
  if (
    !b ||
    ![b.serial, b.high, b.wins].every((q) => Number.isSafeInteger(q) && q >= 0) ||
    b.high > 180 ||
    b.wins > b.serial ||
    !Array.isArray(b.talked) ||
    !b.talked.every((n) => Number.isInteger(n) && n >= 0 && n <= 2)
  )
    return false;
  try {
    readHand(b);
    return true;
  } catch {
    return false;
  }
}
function commitHand(next, reserve = 0) {
  const prev = S.minnow,
    coins = S.coins,
    h = readHand(next);
  S.coins -= reserve;
  if (h.phase === 'done') {
    S.coins += h.unit * 5 - h.seats[0].paid + h.payout[0];
    if (h.winners.length === 1 && h.winners[0] === 0) next.wins++;
  }
  S.minnow = next;
  if (!save()) {
    S.coins = coins;
    S.minnow = prev;
    toast('Could not save the hand. Your wallet is unchanged.');
    return false;
  }
  return true;
}
function beginDraw() {
  const t = rooms[visit.focus].table,
    old = readHand(S.minnow);
  if (t == null || (old && old.phase !== 'done')) return;
  const reserve = tableRules.tables[t].unit * 5;
  if (S.coins < reserve) return;
  const book = {
    ...S.minnow,
    serial: S.minnow.serial + 1,
    hand: { table: t, seed: floor(Math.random() * 4294967296), moves: [] },
  };
  if (commitHand(book, reserve)) seatScene('cards');
}
function drawMove(move, cpu = false) {
  const h = readHand(S.minnow);
  if (!h || h.phase === 'done' || (h.seats[h.turn].id === 2) !== cpu) return;
  if (!cpu && !tableRules.legal(h).includes(move)) return;
  const book = structuredClone(S.minnow);
  book.hand.moves.push(cpu ? [] : [move, ...visit.discards]);
  if (commitHand(book)) {
    visit.discards = [];
    visit.ai = 0.69;
    refresh(true);
    tone('swap');
  }
}

function newDarts() {
  visit.game = {
    x: 0,
    y: -0.46,
    power: 0,
    holding: false,
    points: 0,
    other: 0,
    throws: [],
    note: 'Hold and release in the gold segment.',
  };
  seatScene('darts');
}
function holdDart() {
  const d = visit?.game;
  if (visit?.scene === 'darts' && d && d.throws.length < 3 && !d.holding) {
    d.holding = true;
    d.power = 0;
  }
}
function releaseDart() {
  const d = visit?.game;
  if (visit?.scene !== 'darts' || !d?.holding) return;
  const miss = abs(d.power - 0.74) * 0.54 + 0.01,
    a = Math.random() * TAU;
  const x = d.x + cos(a) * miss,
    y = d.y + sin(a) * miss;
  const hit = tableRules.dartScore(x, y);
  const spread = 0.17 + Math.random() * 0.56;
  const ai = tableRules.dartScore(cos(a) * spread, sin(a) * spread);
  d.throws.push({ x, y });
  d.holding = false;
  d.points += hit.points;
  d.other += ai.points;
  d.note = hit.label + '   •   ' + hit.points + ' points. Pipkin scores ' + ai.points + '.';
  if (d.throws.length === 3) {
    S.minnow.high = max(S.minnow.high, d.points);
    d.note += ' ' + (d.points === d.other ? 'Draw.' : d.points > d.other ? 'You win!' : 'Pipkin wins.');
    save();
  }
  tone('hit');
  refresh(true);
}
function paintBoard(dt) {
  const board = $('dartboard'),
    d = visit.game;
  if (!board) return;
  const axis = direction();
  d.x = clamp(d.x + axis.x * dt * 1.08, -1.1, 1.1);
  d.y = clamp(d.y + axis.y * dt * 1.08, -1.1, 1.1);
  if (d.holding) d.power = min(1, d.power + dt * 0.91);
  c = board.getContext('2d');
  c.save();
  c.clearRect(0, 0, 576, 576);
  c.translate(288, 288);
  oval(0, 0, 280, 280, '#2c1518', '#e7b45f', 5);
  oval(0, 0, 268, 268, '#121b28', '#7f4e27', 7);
  const R = 216;
  for (const [i, n] of tableRules.sequence.entries()) {
    const a = (i * PI) / 10 - PI * 0.5;
    const normal = i % 2 ? '#f0cf8e' : '#202235',
      special = i % 2 ? '#007459' : '#c73438';
    for (const [limit, color] of [
      [1, special],
      [0.92, normal],
      [0.63, special],
      [0.55, normal],
    ]) {
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, limit * R, a - PI / 20, a + PI / 20);
      c.closePath();
      c.fillStyle = color;
      c.fill();
      c.strokeStyle = '#a58857';
      c.lineWidth = 1.4;
      c.stroke();
    }
    label(n, cos(a) * 244, sin(a) * 244 + 8, '#f8dfa2', 25);
  }
  oval(0, 0, R * 0.12, R * 0.12, '#09705e', '#d1b37c', 1.5);
  oval(0, 0, R * 0.05, R * 0.05, '#c43435', '#e0cf97', 1.5);
  for (const hit of d.throws) {
    const x = hit.x * R,
      y = hit.y * R;
    line(x, y, x + 29, y - 32, '#1b0f19', 8);
    line(x, y, x + 30, y - 32, '#ebc883', 4);
    oval(x + 30, y - 32, 10, 8, '#23cecf', '#113847', 3);
    line(x + 23, y - 25, x + 36, y - 39, '#befbf7', 4);
  }
  if (d.throws.length < 3) {
    const x = d.x * R,
      y = d.y * R;
    oval(x, y, 14, 14, null, '#131321', 6);
    oval(x, y, 14, 14, null, '#fff8d4', 3);
    line(x - 21, y, x + 21, y, '#fff8d4', 1.5);
    line(x, y - 21, x, y + 21, '#fff8d4', 1.5);
  }
  c.restore();
  c = ctx;
  $('chargePin').style.left = 100 * d.power + '%';
}
function cardFan(cards, editable, hidden = false) {
  return (
    '<div class="hand">' +
    cards
      .map((card, j) => {
        if (hidden) return '<span class="playing back">' + icon('inn-card-back') + '</span>';
        const selected = editable && visit.discards.includes(j),
          red = [1, 2].includes(tableRules.suit(card));
        const face = tableRules.face(card);
        return (
          '<button class="playing ' +
          (red ? 'red ' : '') +
          (selected ? 'drop' : '') +
          '" data-do="discard:' +
          j +
          '" aria-pressed="' +
          selected +
          '" ' +
          (editable ? '' : 'disabled') +
          '><span>' +
          face +
          '</span><b>' +
          face.slice(-1) +
          '</b></button>'
        );
      })
      .join('') +
    '</div>'
  );
}
function cardsView() {
  const h = readHand(S.minnow),
    done = h.phase === 'done',
    own = !done && h.seats[h.turn].id === 0,
    drawing = own && h.phase === 'draw',
    t = tableRules.tables[h.table];
  const choices = {
    check: 'Check',
    bet: 'Bet ' + t.unit,
    fold: 'Fold',
    raise: 'Raise ' + t.unit,
    call: 'Call ' + (h.price - h.seats[0].street),
    draw: visit.discards.length ? 'Replace ' + visit.discards.length : 'Stand pat',
  };
  const actions = done
    ? btn('deal', 'Another hand', 'primary', S.coins < t.unit * 5)
    : !own
      ? '<span>Waiting for ' + t.player + '…</span>'
      : tableRules
          .legal(h)
          .map((m, i) => btn('play:' + m, choices[m], i ? '' : 'primary'))
          .join('');
  const hero = h.seats[0],
    cpu = h.seats[1];
  const banner = done
    ? h.winners.length === 2
      ? 'Split pot'
      : h.winners.includes(0)
        ? 'You win'
        : t.player + ' wins'
    : drawing
      ? 'Select up to three to replace'
      : h.phase === 'closing'
        ? 'Final round'
        : h.phase === 'draw'
          ? 'Draw'
          : 'Opening round';
  return (
    '<section class="tapTables scroll"><div class="felt"><small>' +
    t.name +
    '   ·   Pot ' +
    h.pot +
    ' crowns</small><div class="opponent"><div><canvas width="225" height="236" id="face"></canvas></div>' +
    cardFan(cpu.cards, false, !done || cpu.folded || hero.folded) +
    '</div><p>' +
    (done ? h.log : t.player + '   •   ' + h.tell.caption) +
    '</p><h2>' +
    banner +
    '</h2>' +
    cardFan(hero.cards, drawing) +
    '<p>' +
    tableRules.ranks[tableRules.rank(hero.cards)[0]] +
    '   ·   ' +
    hero.paid +
    ' committed   ·   ' +
    (done ? 'Hand settled' : h.log) +
    '</p><div class="tableActions">' +
    actions +
    btn('stand', done ? 'Stand up' : 'Save hand & stand') +
    '</div></div></section>'
  );
}
function tapMenu() {
  const v = visit,
    s = rooms[v.focus];
  if (v.scene === 'room') {
    const hand = readHand(S.minnow);
    const title =
      hand && hand.phase !== 'done'
        ? 'Resume at ' + tableRules.tables[hand.table].name
        : 'Five-card draw   •   Darts   •   Local stories';
    return (
      '<section class="tap"><canvas tabindex="0" id="taproom" width="1152" height="648" aria-label="Walk to a table with WASD or click on it"></canvas><div class="tapFoot"><span>' +
      title +
      '<small id="innHints">WASD to walk   ·   Tab to visit the next seat   ·   E to sit</small></span><button class="primary" data-do="sit" id="sitDown">Approach a table</button></div></section>'
    );
  }
  if (v.scene === 'cards') return cardsView();
  if (v.scene === 'darts') {
    const d = v.game;
    return (
      '<section class="pubGame scroll"><canvas width="576" height="576" id="dartboard" aria-label="Aim with pointer or movement keys, hold and release to throw"></canvas><div><small>THROW ' +
      min(3, d.throws.length + 1) +
      ' / 3   •   BEST ' +
      S.minnow.high +
      '</small><h2>Pipkin’s oche</h2><p>Move to aim. Hold <span id="dartKey">Space or the board</span> and release near the gold mark. Three darts each.</p><h3>You ' +
      d.points +
      ' &nbsp; · &nbsp; Pipkin ' +
      d.other +
      '</h3><div class="throwMeter"><i id="chargePin"></i></div><p>' +
      d.note +
      '</p>' +
      (d.throws.length === 3 ? btn('newDarts', 'Play again', 'primary') : '') +
      btn('stand', 'Stand up') +
      '</div></section>'
    );
  }
  const card = s.table != null,
    t = tableRules.tables[s.table];
  return (
    '<section class="pubGame scroll">' +
    icon('inn-' + s.id) +
    '<div><small>' +
    (card ? 'FIVE-CARD DRAW' : 'THE TAPROOM') +
    '</small><h2>' +
    s.title +
    '</h2>' +
    (card
      ? '<p>' +
        t.unit +
        ' per bet. Reserve ' +
        5 * t.unit +
        ' crowns from your pouch for this hand. Unspent crowns return at settlement.</p><p>Bet, swap up to three cards, then take the final betting round. The strongest hand wins the pot.</p>' +
        btn(
          'deal',
          S.coins < 5 * t.unit ? 'Need ' + 5 * t.unit + ' crowns' : 'Take a seat',
          'primary',
          S.coins < 5 * t.unit,
        )
      : '<p>“' +
        (v.line === 3 ? minnowReunion[v.focus] : s.lines[v.line]) +
        '”</p>' +
        btn('story', 'Ask more', 'primary') +
        (s.id === 'barkeep'
          ? btn(
              'chowder',
              benefit('minnow') ? 'House chowder · 2 crowns' : 'Chowder · 5 crowns',
              '',
              S.coins < (benefit('minnow') ? 2 : 5) || S.story.meals > S.seconds,
            )
          : '') +
        (s.id === 'angler' && benefit('rod') ? btn('fish', 'Use Henrik’s rod') : '')) +
    btn('stand', 'Back to taproom') +
    '</div></section>'
  );
}

function seatView() {
  const canvas = $('taproom'),
    board = $('dartboard'),
    face = $('face');
  function localCoords(node, e) {
    const rect = node.getBoundingClientRect(),
      k = min(rect.width / node.width, rect.height / node.height);
    return [
      (e.clientX - rect.x - rect.width / 2) / k + node.width / 2,
      (e.clientY - rect.y - rect.height / 2) / k + node.height / 2,
    ];
  }
  if (canvas) {
    paintRoom();
    canvas.onpointerdown = (e) => {
      e.preventDefault();
      const [x, y] = localCoords(canvas, e);
      const n = rooms.findIndex(
        (p) =>
          abs(p.x - x) < (p.w || 132) * 0.57 &&
          y > p.y - (p.id === 'darts' ? 201 : p.w || 69) &&
          y < p.y + 12,
      );
      if (n >= 0) {
        if (n === closestSeat()) sit(n);
        else {
          toSeat(n);
          visit.goal.enter = true;
        }
        return;
      }
      visit.goal = { x: clamp(x, 67, 1090), y: clamp(y, 222, 598) };
      visit.waypoints = [visit.goal];
    };
  }
  if (board) {
    paintBoard(0);
    const point = (e) => {
      const [x, y] = localCoords(board, e),
        d = visit.game;
      d.x = clamp((x - 288) / 216, -1.1, 1.1);
      d.y = clamp((y - 288) / 216, -1.1, 1.1);
    };
    board.onpointermove = point;
    board.onpointerdown = (e) => {
      e.preventDefault();
      board.setPointerCapture(e.pointerId);
      point(e);
      holdDart();
    };
    board.onpointerup = (e) => {
      point(e);
      releaseDart();
    };
    board.onpointercancel = () => {
      visit.game.holding = false;
    };
  }
  if (face) {
    const h = readHand(S.minnow),
      img = art['inn-faces'],
      g = face.getContext('2d');
    const w = img.width / 6,
      y = img.height / 4,
      idx = h.phase === 'done' ? (h.winners.includes(2) ? 2 : 3) : h.tell.frame;
    g.drawImage(img, w * idx, y * tableRules.tables[h.table].row, w, y, 0, 0, face.width, face.height);
  }
}
const minnowReunion = [
  'Hugo and Bruno have their old table back. I’ve put the house price beside your name, too.',
  'One brother ties a knot left-handed, one right. Between them those two can mend any net on the coast.',
  'Hugo waited all winter to finish that game. Bruno came home with the missing queen sewn into his pocket.',
];
function innAction(op, arg) {
  const v = visit;
  if (!v) return;
  if (op === 'close' || op === 'stand') {
    if (v.scene === 'room') {
      sit(7);
      return;
    }
    seatScene('room');
    return;
  }
  if (op === 'sit' && v.scene === 'room') sit(closestSeat());
  else if (op === 'deal' && (v.scene === 'lobby' || v.scene === 'cards')) beginDraw();
  else if (op === 'play' && v.scene === 'cards') drawMove(arg);
  else if (op === 'discard' && v.scene === 'cards' && readHand(S.minnow)?.phase === 'draw') {
    const n = Number(arg);
    if (v.discards.includes(n)) v.discards = v.discards.filter((p) => p !== n);
    else if (v.discards.length < 3) v.discards.push(n);
    refresh(true);
  } else if (op === 'chowder' && v.scene === 'conversation' && v.focus === 0) {
    const price = benefit('minnow') ? 2 : 5;
    if (S.coins < price || S.story.meals > S.seconds) return;
    S.coins -= price;
    shareMeal(true);
    save();
    refresh(true);
    toast('Chowder · stamina recovers faster');
  } else if (op === 'fish' && v.scene === 'conversation' && benefit('rod')) {
    visit = null;
    show('');
    castLine('Henrik');
  } else if (op === 'story') {
    v.line = (v.line + 1) % (benefit('minnow') ? 4 : 3);
    refresh(true);
  } else if (op === 'newDarts') newDarts();
}
function innStep(dt) {
  if (!visit) return;
  visit.t += dt;
  if (visit.scene === 'room') {
    walkInn(dt);
    if ($('taproom')) paintRoom();
  } else if (visit.scene === 'cards' && visit.ai > 0) {
    visit.ai -= dt;
    if (visit.ai <= 0) drawMove('', true);
  } else if (visit.scene === 'darts') paintBoard(dt);
}
function innKey(e) {
  const a = e.code;
  if (!['room', 'darts'].includes(visit.scene)) return false;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(a)) {
    e.preventDefault();
    keys.add(a);
    return true;
  }
  if (visit.scene === 'room' && a === 'Tab') {
    e.preventDefault();
    if (!e.repeat) toSeat(mod(visit.focus + (e.shiftKey ? -1 : 1), rooms.length));
    return true;
  }
  if (['KeyE', 'Enter', 'Space'].includes(a)) {
    if (visit.scene === 'darts' && visit.game.throws.length >= 3) return false;
    e.preventDefault();
    if (!e.repeat) {
      if (visit.scene === 'room') sit(closestSeat());
      else holdDart();
    }
    return true;
  }
  return false;
}
function controlInn(s, b, press, old) {
  if (!visit || !['room', 'darts'].includes(visit.scene)) return false;
  if (press(1) || press(9)) {
    innAction('close');
    return true;
  }
  padAxis = { x: s.left.x || +b[15] - b[14], y: s.left.y || +b[13] - b[12] };
  if (visit.scene === 'room') {
    if (press(0)) sit(closestSeat());
    else if (press(4) || press(5)) toSeat(mod(visit.focus + (press(4) ? -1 : 1), rooms.length));
  } else if (visit.game.throws.length === 3) {
    if (press(0)) newDarts();
  } else {
    if (press(0)) holdDart();
    if (!b[0] && old[0]) releaseDart();
  }
  return true;
}
