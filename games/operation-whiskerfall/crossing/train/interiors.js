'use strict';
// A room borrows its field quest's current receipt. No indoor activity pays
// the chapter by itself. Only its normal last interaction advances the book.
const roomOwner = (token) => (token[0] === 'c' ? 'main' : token.split('.')[0]);
const roomChoices = Object.values(interiors).flatMap((room) =>
  room.tasks.flatMap((t) => (t.choice ? [t.choice] : [])),
);
function validRoomPhase(s, token, n) {
  if (typeof token !== 'string' || !Object.hasOwn(interiors, token)) return false;
  const owner = roomOwner(token);
  return (
    !!trackedStep(owner, s) &&
    available(owner, s) &&
    stamped(owner, s) === token &&
    integerWithin(n, 0, interiors[token].tasks.length - 1)
  );
}
function enterInterior(key, token) {
  const t = S.story;
  const phase = t.rooms[token] || 0;
  if (
    t.visit ||
    !validRoomPhase(S, token, phase) ||
    token !== stamped(key) ||
    operation ||
    defense ||
    chamber
  )
    return false;
  const visit = (t.visit = { ...newVisit('room'), key, token, phase });
  for (const [i, p] of visit.players.entries())
    Object.assign(p, { x: 170 + i * 177, y: 733 + i * 24, look: 0.72 });
  resetVisit();
  show('');
  save();
  return true;
}
function leaveInterior(v) {
  if (!v || v !== S.story.visit || v.kind !== 'room') return;
  endVisit(null, false);
}
function roomTask(v) {
  return interiors[v.token].tasks[v.phase];
}
const privateMoment = (task) => task.aloneIf && S.story.choices[task.aloneIf] === 1;
function interiorGoal(v, index = 0) {
  const task = roomTask(v);
  if (mate() && task.who === 'Pearl') {
    const other = v.players[1 - index];
    return {
      x: other.x,
      y: other.y,
      verb: index ? 'Talk to Nyx' : 'Talk to Pearl',
      text: 'Meet by the clue',
      radius: 178,
    };
  }
  return { x: task.x, y: 745, verb: task.action, text: task.target || task.action, radius: 117 };
}
function useInterior(v, index) {
  if (menu || v !== S.story.visit || !atGoal(v, index)) return;
  const { key, token, phase } = v;
  if (!validRoomPhase(S, token, phase)) return leaveInterior(v);
  const room = interiors[token],
    task = roomTask(v),
    step = trackedStep(key),
    q = questSeed(key);
  const person = index && mate() ? mate() : S;
  const next = (answer) => {
    if (S.story.visit !== v || v.phase !== phase) return;
    if (phase + 1 >= room.tasks.length) return;
    if (task.choice) {
      if (!integerWithin(answer, 0, 1)) return;
      S.story.choices[task.choice] = answer;
    }
    S.story.rooms[token] = phase + 1;
    setVisitPhase(v, phase + 1);
  };
  const done = (answer) => {
    if (S.story.visit !== v || v.phase !== phase || token !== stamped(key)) return;
    S.story.visit = null;
    if (!stepForward(key, token, answer)) {
      S.story.visit = v;
      return;
    }
    resetVisit();
    show('');
    for (const p of squad()) motionOf(p).inv = 2;
    camera(0, true);
    if (q === questSeed(key) && trackedStep(key)) toast(taskLine(key), 2800);
  };
  visitFX.speaker = index;
  for (const m of visitFX.motion) m.goal = null;
  if (task.final) return openFieldStep(key, token, step, q, person, done);
  if (task.machine)
    return fixMachine(task.who || 'Cinder', task.action, task.machine, token + '-' + phase, next);
  if (task.board) return openRoomBoard(task.board, room.title, next);
  const who = task.who || task.voice || scoutNames[index];
  const line = typeof task.line === 'function' ? task.line() : task.line;
  speak(who, room.title, line, task.answers, next, {
    live: true,
    choice: task.choice,
    object: task.object,
    correct: task.correct,
    again: task.again,
    aside: task.note,
  });
}

function roomBackdrop(stage, t) {
  const bg = art[['platforms', 'works', 'villages'][floor(stage / 4)]];
  const w = floor(bg.width / 2),
    h = floor(bg.height / 2),
    n = stage % 4;
  c.drawImage(bg, (n % 2) * w + 3, floor(n / 2) * h + 3, w - 6, h - 6, 0, 0, 1600, 900);
  const lamp = (x, y, r = 147) => glow(x, y, r, '255,186,50', 0.27 + sin(t * 5.1 + y) * 0.04);
  switch (stage) {
    case 0:
      steam(428, 282, t);
      steam(434, 285, t + 0.39);
      lamp(195, 195, 298);
      break;
    case 1:
      lamp(1237, 356);
      lamp(359, 117);
      break;
    case 2:
      lamp(1314, 346, 103);
      lamp(381, 343, 86);
      break;
    case 3:
      for (const x of [340, 723, 1131]) lamp(x, 103, 168);
      break;
    case 4:
      lamp(1447, 302);
      lamp(223, 88);
      for (const j of [0, 1, 2]) lamp(153 + j * 114, 219 + j * 39, 23 + sin(t * 5 + j) * 6);
      break;
    case 5:
      lamp(207, 288);
      break;
    case 6:
      lamp(1493, 517, 202);
      steam(1307, 273, t);
      lamp(226, 131);
      break;
    case 7:
      lamp(166, 534, 142);
      for (let n = 0; n < 84; n++) {
        const x = mathSnow(n, 15, t),
          y = mod(n * 169 + 107 * t, 889);
        if ((x > 471 && x < 1154 && y < 553) || n % 11 === 0) oval(x, y, 4, 4, '#fffdf6a3');
      }
      break;
    case 8:
      lamp(1088, 396, 210);
      lamp(980, 57);
      break;
    case 9:
      lamp(556, 501, 147);
      break;
    case 10:
      lamp(678, 324, 288);
      lamp(481, 205, 94);
      lamp(1510, 230, 64);
      break;
    case 11:
      lamp(1242, 369);
      break;
  }
  if ([3, 9, 11].includes(stage)) {
    const left = stage === 9 ? 0 : stage === 11 ? 1280 : 1246;
    for (let i = 0; i < 35; i++) {
      const x = left + mod(i * 67 + 22 * t, 351),
        y = 69 + mod(99 * i + t * 505, 343);
      line(x, y, x - 7, y + 30, '#c5d7ef52', 1.3);
    }
  } else if (stage !== 7)
    for (let i = 0; i < 32; i++) {
      const x = mod(i * 967 + 11 * t, 1600),
        y = mod(239 * i - 17 * t, 842);
      oval(x, y, 2, 2, '#fff3bd66');
    }
}
const mathSnow = (n, speed, t) => mod(n * 629 + speed * t + 43 * sin(t * 1.7 + n), 1600);

function roomActor(name, x, y, size, t, pose) {
  if (localCostume(name)) stageResident(name, x, y, size, t, pose);
  else actor(name, x, y, size, t, pose);
}
function drawInterior(v, t) {
  const room = interiors[v.token],
    task = roomTask(v);
  roomBackdrop(room.stage, t);
  const actors = [];
  const draw = (y, fn) => actors.push({ y, fn });
  for (const [j, [who, pos, mood = 'worried']] of room.cast.entries()) {
    if (who === 'Pearl' && (mate() || privateMoment(task))) continue;
    const x = pos + sin(j + t * 0.82) * 6,
      y = 701 + (j % 2) * 23;
    const look = clamp((v.players[0].x - x) / 210, -0.7, 0.7);
    draw(y, () =>
      roomActor(who, x, y, 0.995, t, {
        mood: task.final ? 'joy' : mood,
        phase: j * 1.7,
        look,
        talk: task.who === who && v.age % 6 < 1.8,
        tilt: sin(t * 1.1 + j) * 0.04,
        cradle: j % 2 ? 0.44 : 0,
      }),
    );
  }
  if (task.object && !task.who) draw(709, () => evidenceProp(task.object, task.x, 699, 93));
  const g = interiorGoal(v);
  drawWalkers(v, t, draw, (id, p) => ({
    mood: 'calm',
    turn: abs(p.x - task.x) < 170 ? clamp((task.x - p.x) / 75, -0.7, 0.7) : p.look,
  }));
  visitSteps(v.players[0], g, t);
  actors.sort((a, b) => a.y - b.y).forEach((o) => o.fn());
  const height = task.who || room.cast.some(([, x]) => abs(x - task.x) < 133) ? 384 : 501;
  brightPin(g.x, height, t, task.final ? '!' : task.who ? '…' : '?', false, 1.13);
}
function drawInteriorSpeech(dt) {
  const v = S.story.visit;
  if (!v || v.kind !== 'room') return;
  const e = encounter;
  e.time = (e.time || 0) + dt;
  const t = S.seconds + e.time,
    task = roomTask(v),
    room = interiors[v.token];
  const speaker = e.who;
  const alone = privateMoment(task);
  const p = alone || task.who === 'Pearl' ? 'Nyx' : scoutNames[visitFX.speaker || 0];
  const q =
    speaker !== p
      ? speaker
      : room.cast.find(([name]) => name !== p)?.[0] || scoutNames[1 - (visitFX.speaker || 0)];
  const small = W / H < 0.95;
  const z = (small ? W / 797 : min(H / 902, W / 1296)) * (1 + 0.022 * min(1, e.time * 0.33));
  const look = clamp(task.x, 624, 976);
  const origin = clamp(look, Math.min(800, W / 2 / z), 1600 - Math.min(800, W / 2 / z));
  setStage(origin, small ? 510 : 450, z);
  roomBackdrop(room.stage, t);
  c.fillStyle = '#1d172b38';
  c.fillRect(0, 0, 1600, 900);
  const y = small ? 741 : 773;
  const distance = small ? 167 : 208;
  for (const [i, who] of (alone ? [p] : [p, q]).entries()) {
    const active = who === speaker,
      sign = i ? -1 : 1;
    const size = small ? 2.15 : 2.42;
    const x = alone ? origin - 46 : origin - sign * distance - sign * max(0, 0.54 - e.time) ** 2 * 129;
    const talk = active && e.time < min(12, e.text.length * 0.067) && e.time % 3 < 2.45;
    const mood = active ? task.mood || 'calm' : 'worried';
    const grip = who === p && e.object ? {} : null;
    roomActor(who, x, y, size, t, {
      mood,
      talk,
      look: sign * 0.78,
      turn: sign * 0.71,
      plain: true,
      tilt: 0.032 * sign,
      cradle: grip ? 0.55 : 0,
      stretch: grip ? 0.73 : talk ? 0.26 : 0.05,
      reach: grip ? 0.28 : talk ? 0.32 : 0,
      grip,
    });
    if (grip) evidenceProp(e.object, grip.x, grip.y + 9, 146);
  }
  c.restore();
  darkCorners(0.4);
}
