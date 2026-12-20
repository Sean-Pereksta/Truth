'use strict';
// The three introductory assignments are separate from the nine regional
// checklists. A missing prologue in an older save means it stays optional.
const orchardStart = { x: -421, y: 876 };
const rangePost = { x: -205, y: 1173 };
const lessonNames = ['Roll call', 'A bag for Lumi', 'Cinder’s range'];
const lessonSteps = [
  ['Saffron', -380, 801, 'Report to Saffron at the map table'],
  ['Medical bag', -583, 913, 'Recover the medical bag by the cart'],
  ['Lumi', -574, 795, 'Deliver the medical bag to Lumi'],
  ['Cinder', -147, 780, 'Meet Cinder by the workshop tent'],
  ['Practice target', rangePost.x, rangePost.y, 'Land three hits on the straw target'],
  ['Saffron', -437, 805, 'Meet Saffron at the map table'],
].map(([name, x, y, line], step) => ({ action: 'lesson', name, x, y, title: name, line, step }));
function validLessons(data) {
  return (
    data === null ||
    (!!data &&
      Number.isInteger(data.stage) &&
      data.stage >= 0 &&
      data.stage <= 6 &&
      Number.isInteger(data.hits) &&
      data.hits >= 0 &&
      data.hits <= 3 &&
      (data.stage < 4 ? data.hits === 0 : data.stage === 4 ? data.hits < 3 : data.hits === 3))
  );
}
function newPatrol() {
  const s = { ...fresh(), ...orchardStart };
  s.orchard = { stage: 0, hits: 0 };
  s.bag = [...s.load, s.kit.armor, s.kit.gadget];
  s.found = [...s.bag];
  s.coins = 12;
  s.med = 2;
  s.keys = 0;
  s.scrap = 4;
  return s;
}
function completedLessons(s) {
  if (!s.orchard) return 0;
  const n = s.orchard.stage;
  return n === 6 ? 3 : n >= 3 ? 2 : n >= 1 ? 1 : 0;
}
function lessonLabel(s) {
  return s.orchard ? lessonNames[completedLessons(s)] : null;
}
const lesson = () => lessonSteps[S.orchard?.stage];
function campSafety(p) {
  return !chamber && !defense && !!lesson() && region() === 4 && dist(p, camps[4]) < 430;
}
function lessonPoint(p) {
  const target = lesson();
  if (!target || chamber || defense || target.step === 4 || dist(p, target) > 96) return null;
  return target;
}
function finishLesson() {
  const stage = lesson()?.step;
  if (stage == null || stage === 4) return;
  if (stage === 0) {
    S.ally = 0;
    partner = null;
    S.coins += 5;
  } else if (stage === 1) {
    fx(-583, 913, '#f7dc74', 16);
  } else if (stage === 2) {
    S.med += 2;
    S.coins += 6;
  } else if (stage === 3) {
    setUpRange();
  } else if (stage === 5) {
    S.coins += 10;
    S.scrap += 6;
    S.mark = { ...marketLane.at(-1), name: 'Berlin market', fromCamp: true };
  }
  S.orchard.stage++;
  show('');
  save();
  tone('heal');
  toast(
    [
      'Saffron joined • 5 crowns',
      'Medical bag recovered',
      '2 medkits • 6 crowns',
      'Follow the marker to the straw target',
      '',
      'Training complete • 10 crowns and 6 scrap',
    ][stage],
  );
}
function setUpRange() {
  if (foes.some((f) => f.practice && f.hp)) return;
  const f = spawn(rangePost.x, rangePost.y, 4, 'guard');
  Object.assign(f, { practice: true, rad: 23, hp: 3 - S.orchard.hits, max: 3, hitAt: -1 });
}
function strikeTarget(f, attacker) {
  if (!f.hp || lesson()?.step !== 4 || S.seconds < f.hitAt || !attacker || !squad().includes(attacker))
    return;
  f.hitAt = S.seconds + 0.23;
  const strikes = ++S.orchard.hits;
  f.hp = 3 - strikes;
  f.hurt = 0.16;
  fx(f.x, f.y - 32, '#ffc649', 13, 115);
  tone('wood');
  word(f, strikes + ' / 3', '#fff2ac');
  if (!f.hp) {
    S.orchard.stage = 5;
    toast('Three clean hits! Return to Saffron.');
    tone('heal');
  }
  save();
}

function lessonInstruction(p = S) {
  const t = lesson();
  if (!t) return '';
  const alt = p === S ? 0 : 1;
  if (t.step === 4) {
    return (
      S.orchard.hits +
      ' / 3 hits   ·   ' +
      hint(alt, 'attack', touchMode ? 'Sword' : alt ? 'Enter' : 'Click') +
      ' attack   ·   ' +
      hint(alt, 'swap', touchMode ? 'Weapon' : alt ? ',' : 'Tab') +
      ' swap'
    );
  }
  return t.line;
}
function lessonBrief() {
  const step = lesson().step;
  const exchange = [
    [
      'camp3',
      'Saffron',
      'You made it! Welcome to Orchard Camp. Our supply cart lost a red medical bag near the west lamp. I’ll walk with you. Bring the bag to Lumi at the white tent.',
      'Find Lumi’s bag',
      '5 crowns &nbsp;·&nbsp; Saffron joins you',
    ],
    [
      'e10',
      'Medical bag',
      'The brass clasp is intact. A tag with a green cross bears Lumi’s name. Take the bag north to the white tent.',
      'Pick up the bag',
      'Deliver to Lumi',
    ],
    [
      'camp4',
      'Lumi',
      'That’s the last of our bandages! Take two kits for the road. Cinder is waiting at the east tent to show you the practice range.',
      'Hand over the bag',
      '2 medkits &nbsp;·&nbsp; 6 crowns',
    ],
    [
      'camp5',
      'Cinder',
      'Make three hits on the straw soldier south of my tent. Use your saber up close, or switch to your Woodland Carbine. A quick dodge will get you clear after a swing.',
      'Try the range',
      hint(playerMenu, 'attack', touchMode ? 'Sword' : playerMenu ? 'Enter' : 'Click') +
        ' attack &nbsp;·&nbsp; ' +
        hint(playerMenu, 'swap', touchMode ? 'Weapon' : playerMenu ? ',' : 'Tab') +
        ' switch weapons',
    ],
    null,
    [
      'camp3',
      'Saffron',
      'You’re ready. Follow the golden pawprints east, then north to Berlin market. Your journal lists seven assignments for this district. Watch the red warnings and dodge before the strike lands.',
      'Head to Berlin',
      '10 crowns &nbsp;·&nbsp; 6 scrap',
    ],
  ][step];
  const [image, name, dialog, action, bonus] = exchange;
  return (
    '<div class="lessonBrief"><div>' +
    icon(image) +
    '</div><section class="scroll"><small>Orchard Camp &nbsp; ◆ &nbsp; ' +
    lessonLabel(S) +
    '</small><h2>' +
    name +
    '</h2><p>' +
    dialog +
    '</p><p class="lessonPrize">' +
    bonus +
    '</p>' +
    btn('acceptLesson', action, 'primary') +
    '</section></div>'
  );
}
function lessonJournal() {
  const step = lesson();
  return (
    '<div class="lessonJournal"><h3>Orchard Camp</h3>' +
    lessonNames
      .map((name, k) => {
        const done = completedLessons(S);
        const note =
          done > k
            ? 'Complete'
            : done === k
              ? lessonInstruction()
              : k === 1
                ? 'Return the medical bag'
                : 'Learn to fight';
        return (
          '<div class="entry"><div>' +
          (done > k ? '✓ ' : '') +
          name +
          '<small>' +
          note +
          '</small></div>' +
          (k === done && step ? btn('resumeLesson', 'Track', 'primary') : '') +
          '</div>'
        );
      })
      .join('') +
    '</div>'
  );
}
function updateLesson(boss) {
  const hud = $('lessonStrip'),
    t = lesson();
  hud.hidden = !t || !!chamber || !!boss || !!defense || dist(S, camps[4]) > 600;
  if (hud.hidden) return;
  setText(hud.firstElementChild, 'Orchard Camp   ◆   ' + lessonLabel(S));
  setText(hud.lastElementChild, lessonInstruction());
}
function paintLesson(q, t) {
  if (
    chamber ||
    activeSlot < 0 ||
    abs(cam.x + 367) > W / cam.z + 320 ||
    abs(cam.y - 821) > H / cam.z / D + 380
  )
    return;
  const step = lesson();
  const dummy = step?.step === 4 ? foes.find((f) => f.practice) : null;
  const { x, y } = rangePost;
  q.push({
    x,
    y,
    render: () => {
      c.save();
      c.translate(x, y * D);
      oval(0, -2, 34, 9, '#160e20ab');
      if (squad().some((p) => abs(p.x - x) < 45 && p.y < y && p.y > y - 114)) c.globalAlpha = 0.48;
      if (dummy?.hurt) c.rotate(-0.18 * sin((dummy.hurt * PI) / 0.16));
      pic('target-dummy', 0, 1, 71);
      c.restore();
    },
  });
  if (!step || defense) return;
  if (step.step === 1) {
    q.push({
      ...step,
      render: () => {
        oval(step.x, step.y * D, 29, 9, '#1c1020bb');
        glow(step.x, step.y * D - 19, 51, '255,190,55', 0.66, 0.88);
        pic('e10', step.x, step.y * D, 48);
      },
    });
  }
  const top = [94, 80, 94, 94, 132, 99][step.step];
  q.push({
    x: step.x,
    y: step.y + 360,
    render: () => {
      const behind = squad().find((p) => abs(p.x - step.x) < 44 && p.y < step.y - 12 && p.y > step.y - 210);
      const X = step.x + (behind && behind.x <= step.x ? 53 : behind ? -53 : 0),
        Y = step.y * D - top + sin(t * 3) * 3;
      c.save();
      c.translate(X, Y);
      glow(0, 0, 35, '255,174,25', 0.66);
      c.beginPath();
      c.moveTo(0, -22);
      c.lineTo(17, -6);
      c.lineTo(14, 7);
      c.lineTo(0, 21);
      c.lineTo(-14, 7);
      c.lineTo(-17, -6);
      c.closePath();
      c.fillStyle = '#152432';
      c.fill();
      c.lineWidth = 6;
      c.strokeStyle = '#301812';
      c.stroke();
      c.lineWidth = 3;
      c.strokeStyle = '#ffce59';
      c.stroke();
      label(
        step.step === 2 || step.step === 5 ? '✓' : step.step === 4 ? String(3 - S.orchard.hits) : '!',
        0,
        7,
        '#fff2a3',
        23,
      );
      c.restore();
    },
  });
}

// Guide a new scout around the backs of the houses to the market. A
// straight bearing from the table would send the player into a wall.
const marketLane = [
  [orchardStart.x, orchardStart.y],
  [-366, 956],
  [-325, 989],
  [-270, 1000],
  [-106, 1000],
  [-55, 987],
  [-16, 953],
  [0, 901],
  [0, 515],
  [39, 423],
  [36, 315],
  [-11, 173],
  [-63, 35],
].map(([x, y]) => ({ x, y }));
function laneSteps() {
  const steps = [];
  let step = 0;
  for (let i = 1; i < marketLane.length; i++) {
    const a = marketLane[i - 1],
      b = marketLane[i],
      len = dist(a, b),
      dir = angle(a, b);
    while (step < len) {
      steps.push({ x: a.x + step * cos(dir), y: a.y + step * sin(dir), dir });
      step += 39;
    }
    step -= len;
  }
  let to = marketLane.at(-1),
    remaining = 0;
  for (let i = steps.length - 1; i >= 0; i--) {
    remaining += dist(steps[i], to);
    to = steps[i];
    to.remaining = remaining;
  }
  return steps;
}
const marketSteps = laneSteps();
function waypointDistance(goal) {
  const index = goal?.fromCamp ? laneIndex() : -1;
  if (index < 0 || index >= marketSteps.length - 2) return pawLength(goal);
  const next = marketSteps[index + 1];
  return dist(S, next) + next.remaining;
}
function laneIndex() {
  if (!S.mark?.fromCamp || chamber || defense || S.orchard?.stage !== 6) return -1;
  let index = -1,
    distance = 275;
  for (const [j, p] of marketSteps.entries()) {
    const d = dist(S, p);
    if (d < distance) {
      distance = d;
      index = j;
    }
  }
  return index;
}
function nextBearing(goal) {
  const i = goal?.fromCamp ? laneIndex() : -1;
  return i < 0 ? pawBearing(goal) : marketSteps[i + 2] || goal;
}
function paintRoute(t) {
  if (!S.story.paws) return;
  const index = laneIndex();
  if (index < 0) return;
  c.save();
  c.scale(1, D);
  for (let i = index + 1; i < min(index + 11, marketSteps.length); i++) {
    const p = marketSteps[i];
    const pulse = (1 + cos(t * 4 - i * 0.68)) * 0.5;
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.dir + PI / 2);
    c.translate(i % 2 ? 5 : -5, 0);
    c.globalAlpha = (0.42 + 0.49 * pulse) * min(1, (index + 11 - i) * 0.28);
    glow(0, 0, 23, '255,169,43', 0.54);
    oval(0, 3.5, 6, 5, '#ffde76', '#814118', 1.4);
    for (const [x, y] of [
      [-7, -2],
      [-2.7, -6],
      [2.7, -6],
      [7, -2],
    ])
      oval(x, y, 2.2, 3, '#fff4ae', '#864213', 0.7);
    c.restore();
  }
  c.restore();
}
