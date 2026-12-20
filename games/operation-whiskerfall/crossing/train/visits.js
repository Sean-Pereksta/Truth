'use strict';
const visitNames = {
  home: 'Before the War',
  return: 'The Road Home',
  boat: 'Across the Water',
  train: 'The Midnight Express',
  room: 'Investigation',
};
const porchJobs = [
  [384, 525, 'Repair the motorcycle with Dad', 'Help Otto'],
  [1190, 520, 'Join Mama under the apple tree', 'Talk to Marta'],
  [0, 0, 'Pick three apples', 'Pick apple'],
  [595, 720, 'Challenge Pearl to a race', 'Race Pearl'],
  [0, 0, 'Race through the gold flags', 'Run'],
  [733, 393, 'Take the apples into the house', 'Go inside'],
  [585, 764, 'Help Mama prepare supper', 'Cook together'],
  [1070, 716, 'See what Dad has made for you', 'Join the family'],
];
const backHome = [
  [762, 414, 'Reconnect the porch light', 'Repair the lamp'],
  [527, 415, 'Mend the broken windows', 'Fit the panes'],
  [0, 0, 'Clear the overgrown path', 'Clear brush'],
  [319, 527, 'Look through the old tool chest', 'Open the chest'],
  [1166, 503, 'Visit the old apple tree', 'Read the carving'],
  [736, 399, 'Open the front door', 'Go inside'],
  [1334, 715, 'Stand beside the radio', 'Listen'],
  [777, 772, 'Come to the table', 'Sit down'],
];
const orchardFruit = [
  [1347, 497],
  [1068, 694],
  [1421, 795],
];
const briars = [
  [887, 526],
  [661, 642],
  [911, 767],
];
const raceRoute = [
  [356, 758],
  [206, 593],
  [628, 460],
  [1128, 477],
  [1418, 657],
  [961, 798],
  [741, 446],
];
function newVisit(kind) {
  return {
    kind,
    phase: 0,
    age: 0,
    meter: 0,
    grabs: [],
    finish: -1,
    players: [
      { x: 756, y: 635, look: -0.65, flag: 0 },
      { x: 596, y: 724, look: 0.72, flag: 0 },
    ],
  };
}
function validVisit(s) {
  const v = s.story.visit,
    step = trackedStep(v?.kind === 'room' ? v.key : 'main', s);
  if (!recordObject(v) || !Object.hasOwn(visitNames, v.kind) || !step) return false;
  if (v.kind === 'room') {
    if (
      !validRoomPhase(s, v.token, v.phase) ||
      v.key !== roomOwner(v.token) ||
      v.phase !== (s.story.rooms[v.token] || 0)
    )
      return false;
  } else if (v.kind === 'train' ? !aboardTrain(s) || !validCarriage(v, step) : v.kind !== step.type)
    return false;
  const finite = (n) => Number.isFinite(n) && n >= 0 && n < 1e8;
  return (
    integerWithin(v.phase, 0, { home: 7, return: 7, boat: 2, train: 13, room: 49 }[v.kind]) &&
    finite(v.age) &&
    finite(v.meter) &&
    integerWithin(v.finish, -1, 1) &&
    Array.isArray(v.grabs) &&
    v.grabs.length < 3 &&
    v.grabs.every((n) => integerWithin(n, 0, 2)) &&
    new Set(v.grabs).size === v.grabs.length &&
    Array.isArray(v.players) &&
    v.players.length === 2 &&
    v.players.every(
      (p) =>
        recordObject(p) &&
        finite(p.x) &&
        p.x <= 1600 &&
        finite(p.y) &&
        p.y <= 900 &&
        Number.isFinite(p.look) &&
        abs(p.look) <= 1 &&
        integerWithin(p.flag, 0, raceRoute.length),
    )
  );
}
let visitFX = null;
function resetVisit() {
  visitFX = {
    hud: '',
    cam: null,
    pointer: 0,
    after: 0,
    motion: [0, 1].map(() => ({ goal: null, hop: 0, walk: 0, dash: 0, pace: 0 })),
  };
}
function startVisit(kind) {
  if (chamber || defense || operation || !['home', 'return', 'train', 'boat'].includes(kind)) return false;
  const step = trackedStep('main');
  if (step?.type !== kind && !(kind === 'train' && aboardTrain(S))) return false;
  S.story.visit = newVisit(kind);
  if (kind === 'train' || kind === 'boat') initTransit(S.story.visit);
  resetVisit();
  show('');
  save();
  return true;
}
function endVisit(next, complete = true) {
  const token = stamped('main');
  S.story.visit = null;
  resetVisit();
  if (complete) stepForward('main', token);
  if (next) travel(next);
  else {
    for (const p of squad()) motionOf(p).inv = 2;
    show('');
    save();
  }
  camera(0, true);
}
function setVisitPhase(v, phase, relocate) {
  v.phase = phase;
  v.age = 0;
  v.meter = 0;
  v.grabs = [];
  for (const m of visitFX.motion) {
    m.goal = null;
    m.walk = m.dash = m.hop = 0;
  }
  if (relocate) {
    v.players.forEach((p, i) =>
      Object.assign(p, { x: relocate[0] + i * 101, y: relocate[1] + i * 27, flag: 0 }),
    );
    visitFX.cam = null;
  }
  tone('click');
  save();
}
const inYard = (v) => v.kind === 'home' || v.kind === 'return';
const atSupper = (v) => inYard(v) && v.phase >= 6;
const raceOn = (v) => v.kind === 'home' && v.phase === 4;
const jobAtHome = (v) => (v.kind === 'home' ? porchJobs : backHome)[v.phase];
function visitGoal(v, i = 0) {
  if (v.kind === 'room') return interiorGoal(v, i);
  if (!inYard(v)) return transitGoal(v, i);
  const p = v.players[i],
    old = v.kind === 'return';
  const [x, y, text, verb] = jobAtHome(v);
  if (v.phase === 2) {
    const list = (old ? briars : orchardFruit).map(([x, y], id) => ({
      x,
      y,
      id,
      text: text + ' · ' + v.grabs.length + '/3',
      verb,
    }));
    return list.filter((a) => !v.grabs.includes(a.id)).sort((a, b) => dist(a, p) - dist(b, p))[0];
  }
  if (raceOn(v)) {
    const index = min(p.flag, raceRoute.length - 1),
      [x, y] = raceRoute[index];
    return { x, y, text: text + ' · ' + index + '/' + raceRoute.length, verb };
  }
  if (!old && v.phase === 3 && !i) return { ...v.players[1], text, verb };
  if (!old && v.phase === 3 && i) return { ...v.players[0], text, verb };
  return { x, y, text, verb };
}
function atGoal(v, i = 0) {
  const goal = visitGoal(v, i);
  return goal && dist(v.players[i], goal) < (goal.radius || (v.phase === 2 && inYard(v) ? 91 : 134));
}
function visitAction(a, index) {
  const v = S.story.visit;
  if (!v) return;
  if (a === 'partner') return togglePartner();
  if (a === 'pause') {
    show('pause');
    return;
  }
  if (a === 'usePearl' && mate()) {
    a = 'use';
    index = 1;
  }
  if (a === 'toggleWalker') {
    visitFX.pointer = mate() ? 1 - visitFX.pointer : 0;
    return;
  }
  if (a === 'lookPath') {
    S.story.paws = !S.story.paws;
    save();
    return;
  }
  if (a === 'goVisit') {
    const i = mate() ? visitFX.pointer : 0;
    if (v.kind === 'boat') return;
    visitFX.motion[i].goal = { ...visitGoal(v, i), act: true };
    return;
  }
  if (v.kind === 'room' && a === 'exitRoom') return leaveInterior(v);
  if ((v.kind === 'train' || v.kind === 'boat') && transitAction(v, index, a)) return;
  if (a === 'use' || a === 'attack') {
    if (raceOn(v)) return;
    if (!atGoal(v, index)) {
      visitFX.motion[index].goal = { ...visitGoal(v, index), act: true };
      return;
    }
    if (v.kind === 'room') useInterior(v, index);
    else if (inYard(v)) useHome(v, index);
  }
  if (a === 'dash') {
    const m = visitFX.motion[index];
    if (m.hop <= 0) {
      m.hop = 0.82;
      m.dash = 0.23;
      tone('click');
    }
  }
  if (['bag', 'peerBag', 'growth', 'journal', 'map', 'profile0', 'profile1'].includes(a)) {
    if (a === 'map' && inYard(v)) {
      const tasks = v.kind === 'home' ? porchJobs : backHome;
      speak(
        'Nyx',
        visitNames[v.kind],
        'Today in the orchard',
        ['Show the way'],
        () => {
          S.story.paws = true;
          save();
        },
        {
          aside: tasks
            .map((r, i) => (i <= v.phase ? (i === v.phase ? '◆ ' : '✓ ') + r[2] : ''))
            .filter(Boolean)
            .join('<br>'),
        },
      );
    } else {
      playerMenu = index;
      show(a === 'peerBag' ? 'bag' : a === 'map' ? 'journal' : a.startsWith('profile') ? 'growth' : a);
    }
  }
}
function pointVisit(e) {
  const v = S.story.visit,
    cam = visitFX.cam;
  if (!cam) return;
  const x = (e.clientX - W * 0.5) / cam.z + cam.x,
    y = (e.clientY - H * 0.5) / cam.z + cam.y;
  const i = mate() ? visitFX.pointer : 0;
  if (v.kind === 'boat') {
    visitFX.motion[i].goal = { x, y };
    return;
  }
  if (
    mate() &&
    v.players.some((a, j) => {
      if (abs(a.x - x) < 49 && y < a.y && a.y - y < 142) {
        visitFX.pointer = j;
        return true;
      }
    })
  )
    return;
  const target = visitGoal(v, i);
  const near =
    target && abs(x - target.x) < 144 && y > target.y - (v.kind === 'room' ? 583 : 250) && y < target.y + 77;
  const m = visitFX.motion[i];
  m.goal = near ? { ...target, act: true } : { x, y };
  if (near && !raceOn(v) && atGoal(v, i)) {
    m.goal = null;
    visitAction('use', i);
  }
}
function useHome(v, i) {
  const old = v.kind === 'return',
    n = v.phase,
    goal = visitGoal(v, i);
  const advance = () => setVisitPhase(v, n + 1);
  const item = (who, line) => speak(who, visitNames[v.kind], line, null, advance);
  if (n === 2) {
    if (!goal || v.grabs.includes(goal.id)) return;
    v.grabs.push(goal.id);
    visitFX.motion[i].hop = 0.27;
    tone('heal');
    if (v.grabs.length === 3) {
      advance();
      speak(
        old ? 'Otto' : 'Marta',
        visitNames[v.kind],
        old
          ? 'I used to count the minutes it took the trains to pass here. Today I counted the new shoots. Twelve.'
          : 'Two for the dumplings. One for my favorite apple thief. Don’t tell your father.',
      );
    } else save();
    return;
  }
  if (old) {
    if (n === 0) return fixMachine('Otto', 'The porch light', 'lamp', 'homecoming', advance);
    if (n === 1)
      return speak(
        'Marta',
        'A pane of glass',
        'The frame is sound. Which panes did we save for the window over the stove?',
        ['The two frosted ones', 'The clear ones facing the orchard'],
        advance,
        { correct: 1, again: 'Mama likes to see the trees while she washes up.' },
      );
    if (n === 3)
      return item(
        'Nyx',
        'A motorbike key wrapped in my first drawing of a train. On the back, in Dad’s writing, “Keep this one.”',
      );
    if (n === 4)
      return item(
        'Pearl',
        filmFacts('opening').winner === 0
          ? 'Look there. Two crooked initials. I tried to tell you the first race didn’t count. You made me wash every last plate.'
          : 'Look there. Two crooked initials. We promised our first race would never count. I still think that’s because you lost.',
      );
    if (n === 5) return setVisitPhase(v, 6, [402, 698]);
    if (n === 6)
      return item('Otto', 'I unplugged it. I’d rather hear you two arguing over the last dumpling.');
    if (n === 7) return launchFilm('homecoming', 'visit');
  }
  switch (n) {
    case 0:
      return speak(
        'Otto',
        'The old motorcycle',
        'My little engineer. The spark has to get all the way from the battery to the plug. Can you see where it stops?',
        ['Try the ignition'],
        () =>
          fixMachine('Otto', 'The old motorcycle', 'cycle', 'cycle', () => {
            advance();
            speak(
              'Otto',
              'The engine catches',
              'Hear that? A machine can tell you what it needs. Give it time to finish speaking.',
            );
          }),
      );
    case 1:
      return item(
        'Marta',
        'Find three rosy apples for supper. And leave the ones that already have somebody living in them, please.',
      );
    case 3:
      return speak(
        'Pearl',
        'The orchard cup',
        'Round the flags, then back to the porch. Last one home washes the dishes!',
        ['On your marks'],
        () => {
          // Put both racers the same distance from the first flag, in separate lanes.
          setVisitPhase(v, 4, [555, 616]);
          Object.assign(v.players[1], { x: 598, y: 790, look: -0.76 });
          save();
        },
        {
          aside: mate()
            ? 'Nyx and Pearl each have a trail. Either cat can finish.'
            : 'Run with Shift. Use Space for a little extra leap.',
        },
      );
    case 5:
      return setVisitPhase(v, 6, [454, 715]);
    case 6:
      return speak(
        'Marta',
        'Apple dumplings',
        'The dough is ready. I’ve left the pot on the stove. What do we do with the apples?',
        ['Boil them whole', 'Wrap a slice in each ball of dough', 'Feed them to Pearl'],
        advance,
        { correct: 1, again: 'Pearl already had three. Try putting a piece inside each dumpling.' },
      );
    case 7:
      return launchFilm('opening', 'visit');
  }
}
function raceStep(v) {
  if (v.age < 2.2) return;
  for (const [i, p] of v.players.entries()) {
    if (p.flag >= raceRoute.length || dist(p, visitGoal(v, i)) > 69) continue;
    p.flag++;
    tone('click');
    visitFX.motion[i].goal = null;
    if (p.flag === raceRoute.length && v.finish < 0) v.finish = i;
  }
  if (v.finish < 0 || (!mate() && !v.players[0].flag)) return;
  if (!mate() && v.finish === 1 && v.players[0].flag < raceRoute.length) return;
  setVisitPhase(v, 5);
  speak(
    'Pearl',
    'The orchard cup',
    v.finish === 0
      ? 'You win. I’ll do the dishes. You’ll dry, though, won’t you?'
      : 'I win! I’ll dry the plates anyway. You always leave the paw marks on.',
  );
}

function walkVisit(v, i, dt) {
  const p = v.players[i],
    m = visitFX.motion[i],
    racing = raceOn(v),
    soloPearl = i && !mate();
  let axis = i ? secondInput() : direction();
  if (soloPearl) {
    axis = { x: 0, y: 0 };
    if (racing && p.flag < raceRoute.length) {
      const flag = visitGoal(v, i);
      m.goal = { ...flag, y: flag.y + (flag.y > 770 ? -43 : 42) };
    } else if (!racing) m.goal = null;
  }
  if (racing && v.age < 2.2) {
    m.walk = 0;
    return;
  }
  const sprint = axis.run || (racing && m.goal),
    pace = (soloPearl ? 212 : sprint ? 366 : 254) * (m.dash > 0 ? 1.58 : 1);
  m.dash = max(0, m.dash - dt);
  m.hop = max(0, m.hop - dt);
  if (axis.x || axis.y) m.goal = null;
  if (m.goal) {
    const d = dist(p, m.goal);
    if (d < 9 || (m.goal.act && !racing && atGoal(v, i))) {
      const use = m.goal.act;
      m.goal = null;
      if (use && !racing) {
        visitAction('use', i);
        return;
      }
    } else axis = { x: (m.goal.x - p.x) / d, y: (m.goal.y - p.y) / d };
  }
  const x0 = p.x,
    y0 = p.y;
  const bounds = !inYard(v) ? cabinBounds(v) : atSupper(v) ? [106, 1494, 674, 854] : [97, 1503, 389, 836];
  p.x = clamp(p.x + axis.x * pace * dt, bounds[0], bounds[1]);
  p.y = clamp(p.y + axis.y * pace * dt * 0.79, bounds[2], bounds[3]);
  if (m.goal && x0 === p.x && y0 === p.y) m.goal = null;
  const stride = hypot(x0 - p.x, y0 - p.y);
  m.walk += ((stride > 0.1 ? 1 : 0) - m.walk) * min(1, 16 * dt);
  m.pace += stride / 23;
  if (abs(axis.x) > 0.05) p.look += (Math.sign(axis.x) * 0.76 - p.look) * min(1, dt * 16);
}
function moveVisit(dt) {
  const v = S.story.visit;
  v.age += dt;
  if (v.kind === 'boat') return steerLaunch(v, dt);
  walkVisit(v, 0, dt);
  if (menu || !S.story.visit) return;
  if (mate() || raceOn(v)) walkVisit(v, 1, dt);
  if (menu || !S.story.visit) return;
  if (raceOn(v)) raceStep(v);
  else if (v.kind === 'train') stepCarriage(v, dt);
}
function visitHUD(v) {
  const index = mate() ? visitFX.pointer : 0;
  const task = visitGoal(v, index),
    racing = raceOn(v),
    boat = v.kind === 'boat';
  const nearer = racing || boat ? -1 : atGoal(v, 0) ? 0 : mate() && atGoal(v, 1) ? 1 : -1;
  const pad = seats[index].using;
  const move = pad ? 'Left stick' : touchMode ? 'Tap to walk' : mate() ? 'WASD · Arrows' : 'WASD or click';
  const prompt = boat
    ? 'Steer clear of the searchlights'
    : racing
      ? 'Run through each flag'
      : move +
        ' &nbsp;·&nbsp; ' +
        (touchMode
          ? 'Tap to interact'
          : pad
            ? binding(index, 'use') + ' to interact'
            : mate()
              ? 'E or / to interact'
              : 'E to interact');
  const room = v.kind === 'room' ? interiors[v.token] : null;
  const level = room
    ? regionNames[trackedStep(v.key).r].toUpperCase() + ' · ' + (v.phase + 1) + ' / ' + room.tasks.length
    : boat
      ? 'BALTIC REACH'
      : v.kind === 'train'
        ? 'ELBE HIGHLANDS'
        : v.kind === 'home'
          ? 'OUTSIDE BERLIN &nbsp; · &nbsp; 1938'
          : 'THE ORCHARD &nbsp; · &nbsp; 1943';
  const text = `<div class="episodeHead">
    <div class="season">${sticker(v.kind === 'home' ? 0 : 1)}<span><small>${level}</small><strong>${room ? room.title : v.kind === 'train' && S.story.chapter === 25 ? campaign[25].title : visitNames[v.kind]}</strong></span></div>
    <div class="visitLinks">${mate() && !boat ? btn('toggleWalker', portrait(scoutNames[index]) + scoutNames[index]) : ''}
      ${!boat ? btn('lookPath', pawIcon(), 'trailButton ' + (S.story.paws ? 'lit' : '')) : ''}${btn('pause', 'Ⅱ', 'visitPause')}</div>
    </div>
    <div class="episodeTask ${v.kind === 'train' || room ? 'aboard' : ''}">
      ${v.kind === 'train' || room ? '' : '<small>' + prompt + '</small>'}
      ${
        boat
          ? btn('dash', task.text, 'guide')
          : btn(
              nearer < 0 ? 'goVisit' : nearer ? 'usePearl' : 'use',
              pawIcon() +
                (nearer < 0
                  ? task.text
                  : (touchMode ? '' : '<kbd>' + hint(nearer, 'use', nearer ? '/' : 'E') + '</kbd> ') +
                    task.verb),
              nearer < 0 ? 'guide' : 'primary',
            )
      }
      ${mate() && racing ? '<small>Nyx &nbsp; ' + v.players[0].flag + '/7 &nbsp; · &nbsp; Pearl &nbsp; ' + v.players[1].flag + '/7</small>' : ''}
    </div>`;
  if (visitFX.hud !== text) {
    $('visitHUD').innerHTML = text;
    $('visitHUD').querySelector('.visitPause').setAttribute('aria-label', 'Pause');
    $('visitHUD').querySelector('.trailButton')?.setAttribute('aria-label', 'Toggle guiding paws');
    visitFX.hud = text;
  }
}
function placeStage(v) {
  const p = v.players[0],
    q = mate() ? v.players[1] : p;
  const z =
    v.kind === 'boat'
      ? min(H / 900, W / 1150)
      : W / H > 2.12
        ? W / 1600
        : min(max(W / 1600, min(H / 900, W / 825)), W / (abs(p.x - q.x) + 260));
  const h = min(450, H / 2 / z),
    w = min(800, W / 2 / z);
  const goal = visitGoal(v);
  const x = v.kind === 'boat' ? w : clamp((p.x + q.x) * 0.4 + 0.2 * (goal?.x ?? p.x), w, 1600 - w);
  const y = H / z >= 898 ? 450 : clamp((p.y + q.y) / 2 - 132, h, 900 - h);
  const cam = (visitFX.cam ??= { x, y, z });
  cam.x += (x - cam.x) * 0.12;
  cam.y += (y - cam.y) * 0.12;
  cam.z += (z - cam.z) * 0.12;
  setStage(cam.x, cam.y, cam.z);
}
function visitSteps(a, b, t, blue = false) {
  if (!S.story.paws || !b || dist(a, b) < 120) return;
  const dir = angle(a, b),
    dx = cos(dir),
    dy = sin(dir);
  for (let d = 56, i = 0; d < dist(a, b) - 40 && i < 12; i++, d += 48) {
    const offset = i % 2 ? 7 : -7;
    const x = a.x + d * dx + dy * offset,
      y = a.y + d * dy - dx * offset;
    if (blue) oval(x, y, 11, 11, '#87f7f8', feltInk, 2);
    else goldenPaw(x, y, dir, 0.78 + 0.21 * sin(t * 4.8 - i * 0.7), 1.46);
  }
}
function brightPin(x, y, t, text = '!', aqua = false, scale = 1) {
  c.save();
  c.translate(x, y + sin(t * 3.6) * 6);
  c.scale(scale, scale);
  glow(0, -37, 58, aqua ? '115,255,245' : '255,184,40', 0.51);
  pen(
    'M0 0Q-4 -8 -16 -19C-43 -48 -14 -69 1 -66C25 -66 36 -42 17 -20Q6 -9 0 0Z',
    velour(aqua ? '#baf9f1' : '#fff198', aqua ? '#44c5bf' : '#fc9827', 0, -66, 2, -10),
    feltInk,
    3.5,
  );
  oval(0, -42, 17.7, 17.7, '#ffeeb771', '#93562c91', 1.8);
  c.fillStyle = '#4a251e';
  c.font = 'bold 28px Georgia';
  c.textAlign = 'center';
  c.fillText(text, 0, -32);
  c.restore();
}
function drawWalkers(v, t, draw, action) {
  for (let i = 0; i < 2; i++) {
    if (i && !mate() && v.kind !== 'home') break;
    if (i && !mate() && atSupper(v)) break;
    const p = v.players[i],
      m = visitFX.motion[i],
      isChild = v.kind === 'home';
    const size =
      (0.68 + (p.y - 620) * 0.00034) *
      (isChild ? 0.84 : 1) *
      (atSupper(v) ? 1.54 : v.kind === 'train' || v.kind === 'room' ? 1.3 : 1);
    const y = p.y;
    draw(y, () => {
      const mood =
        v.kind === 'return' && v.phase < 3 ? 'worried' : raceOn(v) && m.walk > 0.3 ? 'laugh' : 'joy';
      if (mate() || !i) {
        const a = i ? '#92ffff' : '#ffd563';
        oval(p.x, y + 3, size * 73, size * 17, i ? '#004a4c73' : '#5e2d1359', a, 3.4);
      }
      actor(scoutNames[i], p.x, y, size, t, {
        child: isChild,
        look: p.look,
        walk: m.walk,
        pace: m.pace,
        hop: m.hop > 0.59 ? -31 * sin((PI * (m.hop - 0.59)) / 0.23) : 0,
        mood,
        plain: true,
        ...action?.(i, p, m),
      });
      if (mate() || !i)
        label(
          scoutNames[i],
          p.x,
          y > (v.kind === 'train' ? 779 : 704) ? y - size * 262 : y + 31,
          i ? '#b9ffff' : '#fff3b9',
          21,
        );
    });
  }
}
function porchWear(v) {
  const j = v.phase;
  if (j < 2) {
    for (const [x, y] of [
      [566, 257],
      [879, 258],
      [650, 136],
    ]) {
      c.save();
      c.translate(x, y);
      pen('M-16 -21L4 -17L6 -11L10 -12L11 23L-7 13L-19 22L-11 -4Z', '#1b2330', '#a07756', 2);
      pen('M-22 2L16 -14 M-24 -9L21 12 M-4 -18L-5 20', null, '#ac7c4e', 5);
      c.restore();
    }
  }
  if (j < 3) {
    for (const [i, [x, y]] of briars.entries()) {
      if (v.grabs.includes(i)) continue;
      for (let a = -6; a <= 6; a++) {
        c.save();
        c.translate(x + a * 7, y);
        c.rotate(a * 0.16);
        pen('M0 0Q-23 -34 3 -67Q18 -27 0 0Z', a % 2 ? '#687134' : '#425521', '#50512b', 1.8);
        c.restore();
      }
    }
  }
}
function stageApple(x, y, t) {
  oval(x, y, 24, 8, '#4827146b');
  glow(x, y - 16, 46, '255,181,68', 0.65);
  c.save();
  c.translate(x, y - 18 + sin(3 * t + x) * 2);
  c.scale(1.22, 1.22);
  pen(
    'M0 -8C-23 -22 -18 17 -5 15 L0 14C19 23 24 -22 0 -8Z',
    polish(0, 0, 18, '#ffac40', '#da3c1e', '#731924'),
    '#622020',
    2,
  );
  thread(0, -6, -1, -14, 6, -19, '#5e2917', 3);
  pen('M2 -11Q6 -26 20 -19Q15 -7 2 -11Z', '#9ec541', '#513f20', 1);
  oval(-7, -4, 3, 4, '#ffe5a1');
  c.restore();
}

function paintHome(v, t) {
  const old = v.kind === 'return',
    inside = atSupper(v);
  backdrop(inside ? 'kitchen' : 'porch');
  const layers = [],
    draw = (y, fn) => layers.push({ y, fn });
  if (!inside) {
    if (old) porchWear(v);
    glow(731, 217, 72, '255,180,42', old && v.phase === 0 ? 0 : 0.45 + 0.1 * sin(t * 2.1));
    draw(443, () => stageProp('bench', 221, 443, 188));
    draw(509, () => stageProp('cycle', 277, 509, 252));
    draw(462, () => stageProp('tree', 1397, 462, 318));
    draw(484, () => stageProp('basket', 1101, 484, 83));
    draw(487, () =>
      actor('Otto', 451, 487, 0.7, t, {
        look: 0.6,
        mood: old ? 'tired' : 'joy',
        stretch: v.phase === 0 ? 0.55 : 0,
        reach: 0.2,
      }),
    );
    draw(476, () => actor('Marta', 1199, 476, 0.67, t, { look: -0.73, mood: 'joy', plain: true }));
    if (old && !mate())
      draw(615, () => actor('Pearl', 213, 615, 0.61, t, { look: 0.8, mood: 'worried', plain: true }));
    if (!old && v.phase < 3)
      for (const [i, [x, y]] of orchardFruit.entries())
        if (!v.grabs.includes(i)) draw(y, () => stageApple(x, y, t));
    if (!old && v.phase > 0)
      for (let i = 0; i < 3; i++) {
        const b = mod(0.9 * t + 0.33 * i, 1);
        oval(
          159 - b * 29,
          470 - 40 * b,
          b * 13 + 2,
          b * 9 + 3,
          'rgba(240,232,201,' + (0.43 - b * 0.43) + ')',
        );
      }
    if (raceOn(v))
      for (const [i, [x, y]] of raceRoute.entries()) {
        const past = v.players[0].flag > i,
          active = v.players[0].flag === i;
        oval(x, y, 33, 12, '#24132a52', past ? '#bee899' : '#ffec97', 3);
        line(x, y, x, y - 69, '#48251d', 6);
        c.save();
        c.translate(x, y - 68);
        pen('M0 0L56 0L44 15L56 31L0 31Z', past ? '#529575' : active ? '#ffda52' : '#e99c52', '#6b361f', 2);
        c.fillStyle = '#482525';
        c.font = 'bold 24px Georgia';
        c.textAlign = 'center';
        c.fillText(String(i + 1), 22, 24);
        c.restore();
      }
  } else {
    glow(902, 121, 310, '255,173,41', 0.18 + 0.04 * sin(4 * t));
    draw(676, () =>
      actor('Otto', 1100, 676, 1.14, t, { look: -0.7, reach: 0.57, stretch: 0.84, mood: 'joy' }),
    );
    draw(688, () => actor('Marta', 680, 688, 1.12, t, { look: -0.6, plain: true, mood: 'joy' }));
    draw(723, () => stageProp('table', 823, 723, 360));
    if (!old) draw(669, () => stageProp('basket', 523, 669, 123));
    if (!old && v.phase === 7) draw(690, () => stageProp('watch', 1017, 607, 68, false));
  }
  const target = visitGoal(v);
  visitSteps(v.players[0], target, t);
  if (mate() && raceOn(v)) visitSteps(v.players[1], visitGoal(v, 1), t, true);
  drawWalkers(v, t, draw);
  layers.sort((a, b) => a.y - b.y).forEach(({ fn }) => fn());
  if (!inside) daylight(t);
  if (v.phase === 2) {
    for (const [i, [x, y]] of (old ? briars : orchardFruit).entries())
      if (!v.grabs.includes(i)) brightPin(x, y - (old ? 68 : 42), t, '!', false, 0.78);
  } else {
    const lift = raceOn(v) ? 83 : inside ? 244 : !old && v.phase === 3 ? 164 : 182;
    brightPin(
      target.x,
      max(127, target.y - lift),
      t,
      raceOn(v) ? String(min(7, v.players[0].flag + 1)) : '!',
    );
  }
}
function renderVisit() {
  const v = S.story.visit;
  if (!v || !visitFX) return;
  const t = S.seconds;
  placeStage(v);
  if (inYard(v)) paintHome(v, t);
  else if (v.kind === 'boat') drawLaunch(v, t);
  else if (v.kind === 'room') drawInterior(v, t);
  else drawCarriage(v, t);
  c.restore();
  darkCorners(0.44);
  if (!menu) {
    if (raceOn(v) && v.age < 2.7)
      label(v.age > 2.2 ? 'Go!' : String(Math.ceil(2.2 - v.age)), W * 0.5, H * 0.42, '#ffe58e', 58);
    visitHUD(v);
  }
}
