'use strict';
// Contacts and mission markers share this proximity query. A numbered journal
// pin, HUD direction and in-world character always lead to the same action.
const handOffs = new Set(['boss', 'caches', 'safe', 'captain']);
const fieldVerbs = {
  talk: 'Talk to ',
  find: 'Inspect clue',
  puzzle: 'Investigate',
  film: 'Continue story',
  team: 'Work together',
  repair: 'Make repairs',
  collect: 'Collect ',
  home: 'Remember home',
  return: 'Return home',
  boat: 'Board launch',
  train: 'Board express',
  defend: 'Protect the convoy',
  stealth: 'Slip past guards',
  escort: 'Walk with ',
  general: 'Face the General',
};
function fieldKeys(r) {
  const t = S.story;
  const keys = [questFocus(), ...t.pins, 'main', ...Object.keys(t.side)];
  const order = keys.filter((k, i) => k && keys.indexOf(k) === i && trackedStep(k)?.r === r && available(k));
  if (r === 4 && available('showdown')) order.push('showdown');
  if (t.chapter || !lesson())
    for (let id = r * 7; id < r * 7 + 7; id++) {
      const k = 's' + id;
      if (!order.includes(k) && !sideFinished(id) && available(k)) order.push(k);
    }
  return order;
}
function fieldMarkers(r) {
  if (chamber || defense || S.story.visit || lesson()) return [];
  if (operation) return [];
  const result = [];
  for (const key of fieldKeys(r)) {
    const step = trackedStep(key);
    if (handOffs.has(step.type)) continue;
    const main = key === questFocus(),
      pin = S.story.pins.indexOf(key) + 1;
    const points = step.type === 'collect' ? remainingSites(key) : [locateQuest(key)];
    for (const p of points) {
      if (!p) continue;
      const final = step.type === 'general' || step.scene === 'general';
      const title = final
        ? 'Challenge ' + generalName
        : fieldVerbs[step.type] + (['talk', 'escort'].includes(step.type) ? step.who : step.item || '');
      result.push({ ...p, title, action: 'quest', key, step, main, pin, final, token: stamped(key) });
    }
  }
  return result;
}
function nearQuest(p, other) {
  if (operation) return activityPrompt(p);
  if (lesson() || chamber || defense || S.story.visit) return;
  const markers = fieldMarkers(zone(p.x, p.y));
  let best,
    closest = Infinity;
  for (const point of markers) {
    const d = dist(p, point);
    if (d > (point.main || point.final ? 93 : 77)) continue;
    if (!point.main && !point.final && !point.pin && other && d + 24 > dist(p, other.door || other)) continue;
    const score = d - (point.main ? 140 : point.pin ? 34 : 0);
    if (score < closest) {
      best = point;
      closest = score;
    }
  }
  return best;
}
function tryQuest(o, player) {
  const { key, token, step } = o,
    q = questSeed(key);
  if (!q || step !== trackedStep(key) || token !== stamped(key) || !available(key) || dist(o, player) > 101)
    return;
  if (operation || defense || S.story.visit || victory || P.drop > 0) return;
  if (o.final) return offerFinale(player);
  const start = key !== 'main' && stageOf(key) === 0;
  const done = (answer) => {
    if (stamped(key) !== token) return;
    if (start && S.story.main !== key) {
      if (!S.story.pins.includes(key) && S.story.pins.length < 2 && trackedStep(S.story.main))
        pinQuest(key, false);
    }
    if (!stepForward(key, token, answer)) return;
    const next = trackedStep(key);
    if (start && next) {
      if (!S.story.pins.includes(key) && !trackedStep(S.story.main)) pinQuest(key, true);
      toast(q.title + '   ·   Added to Journal');
    } else if (questSeed(key) === q && next) {
      toast(next.text, 2300);
    }
  };
  if (key === 'main' && aboardTrain()) return startVisit('train');
  if (Object.hasOwn(interiors, token)) return enterInterior(key, token);
  return openFieldStep(key, token, step, q, player, done, start, o);
}
function openFieldStep(key, token, step, q, player, done, start = false, o) {
  if (fieldDesks[token])
    return layOutDesk(fieldDesks[token], q.title, step, done, player === S ? 'Nyx' : 'Pearl');
  switch (step.type) {
    case 'home':
    case 'return':
    case 'boat':
    case 'train':
      startVisit(step.type);
      return;
    case 'film':
      return launchFilm(step.scene);
    case 'find':
      return speak(player === S ? 'Nyx' : 'Pearl', q.title, step.detail, ['Add to journal'], done, {
        aside: step.text,
        object: foundObject(step),
      });
    case 'puzzle':
      return speak(step.who || 'Nyx', q.title, step.detail, step.answers, done, { correct: step.answer });
    case 'repair':
      return fixMachine(availableFriend(2) ? 'Cinder' : 'Nyx', step.text, step.device, token, () => {
        speak('Nyx', q.title, step.detail, ['Continue'], done);
      });
    case 'talk': {
      const reply = step.answers || (start ? ['I’ll help', 'Maybe later'] : ['Continue']);
      const end = stageOf(key) === q.steps.length - 1;
      const aside = start
        ? '<b>Reward</b> &nbsp; ' + q.reward
        : end
          ? '✓ &nbsp; ' + q.reward + ' &nbsp; · &nbsp; ' + q.xp + ' XP'
          : '';
      return speak(
        step.who,
        q.title,
        step.detail,
        reply,
        (index) => {
          if (start && index === 1) return;
          done(index);
        },
        { aside },
      );
    }
    case 'collect': {
      const t = S.story;
      if (!remainingSites(key).some((p) => p.index === o.index)) return;
      const picked = ((t.checkpoint ??= {})[token] ??= []);
      picked.push(o.index);
      const rescued = ['kitten', 'villager'].includes(step.item);
      if (rescued) partyXP(120);
      tone('heal');
      fx(o.x, o.y, '#ffe585', 19, 88);
      ring(o, '#ffce5a', 56);
      word(o, (rescued ? 'Rescued  ' : '') + picked.length + ' / ' + step.count, '#fff3ba');
      if (picked.length === step.count) {
        done();
        if (step.detail && trackedStep(key)) toast(step.detail, 4200);
      } else {
        clearTrail();
        save();
      }
      return;
    }
    case 'team':
    case 'escort':
    case 'stealth':
    case 'defend':
      if (S.story.stops?.[token])
        return speak(
          step.who || 'Nyx',
          q.title,
          'We made it to ' + lastMeeting(token, step).name + '. ' + step.text + '.',
          ['Resume'],
          () => beginActivity(key, player),
          { aside: activityGuide(step, token) },
        );
      return speak(
        step.who || { defend: 'Saffron', stealth: 'Fritz' }[step.type] || 'Nyx',
        q.title,
        step.detail,
        ['Begin'],
        () => beginActivity(key, player),
        { aside: activityGuide(step, token) },
      );
  }
}
function fieldCast(name, x, y, t, pose = {}, size = 0.251) {
  if (localCostume(name)) return stageResident(name, x, y * D, size, t, pose);
  if (!Object.hasOwn(actorColors, name)) {
    const variant = ['Fritz', 'Lumi', 'Saffron', 'Marta', 'Otto', 'Pearl', 'Cinder'][name.charCodeAt(0) % 7];
    actor(variant, x, y * D, size, t, { plain: true, look: 0.58, ...pose });
  } else actor(name, x, y * D, size, t, { look: -0.62, ...pose });
}
function fieldContact(o, t) {
  const { step, main, pin } = o,
    x = o.x,
    y = o.y * D;
  const color = main ? '#ffdc73' : pin ? '#7efcde' : '#e1ebcb';
  const actorHere = step.who && step.who !== 'Nyx' && !(step.who === 'Pearl' && mate());
  const collect = step.type === 'collect';
  if (collect && ['kitten', 'villager'].includes(step.item)) {
    fieldCast(
      ['Saffron', 'Pearl', 'Nyx'][o.index % 3],
      x,
      o.y,
      t,
      { child: true, mood: 'worried', plain: true },
      0.17,
    );
  } else if (collect) {
    const images = {
      linen: 'medicine',
      flask: 'medicine',
      coupling: 'bench',
      tool: 'bench',
      stretcher: 'bed',
      kit: 'medicine',
      flour: 'basket',
      shoot: 'tree',
    };
    const id = images[step.item];
    if (id) stageProp(id, x, y, 48);
    else {
      oval(x, y, 22, 7, '#120f2068');
      c.save();
      c.translate(x, y - 16);
      c.rotate(-0.06);
      pen('M-17 -12H14L20 -6V12H-17Z', '#ad7440', '#44202a', 2);
      pen('M-17 -12H14L20 -6H-13Z', '#eed08b', '#44202a', 1);
      line(-11, -10, -11, 11, '#4f392a', 3);
      line(10, -10, 10, 11, '#4f392a', 3);
      oval(0, 1, 4.3, 3.5, '#ffdf9e');
      c.restore();
    }
  } else if (actorHere) {
    fieldCast(step.who, x, o.y, t, { mood: 'joy', look: S.x > x ? 0.71 : -0.71 });
  } else if (step.type === 'repair') stageProp(step.device === 'switch' ? 'lever' : 'bench', x, y, 54);
  else if (['find', 'puzzle'].includes(step.type))
    evidenceProp(foundObject(step), x, y + Math.sin(t * 2.4) * 2);
  else {
    c.save();
    c.translate(x, y - 15);
    c.rotate(-0.16);
    pen('M-16 -13H17V12H-16Z', '#f5e2b4', feltInk, 1.75);
    line(-14, -11, 1, 1, '#895236', 2);
    line(16, -11, 1, 1, '#895236', 2);
    oval(0, 1, 4, 4, '#b23c2e');
    c.restore();
  }
  if (main || pin) oval(x, y + 1, 27, 8, null, color, 2.2);
}
function paintContacts(q, t) {
  if (chamber || defense || S.story.visit) return;
  if (operation) {
    drawActivity(q, t);
    return;
  }
  paintEvidence(q, t);
  const occupied = [];
  for (const o of fieldMarkers(region())) {
    if (abs(cam.x - o.x) > (W * 0.5) / cam.z + 120 || abs(cam.y - o.y) > (H * 0.5) / cam.z / D + 184)
      continue;
    if (!o.main && !o.pin && o.step.type === 'collect') continue;
    if (occupied.some((p) => dist(p, o) < 50)) continue;
    occupied.push(o);
    if (o.final) {
      waitingGeneral(q, t, o);
      continue;
    }
    q.push({ x: o.x, y: o.y, render: () => fieldContact(o, t) });
    const item = o.step.type === 'collect',
      person = o.step.who && o.step.who !== 'Nyx';
    const name = item ? o.step.item : person ? o.step.who : o.step.type === 'repair' ? 'Repair' : '';
    q.push({
      x: o.x,
      y: o.y + 420,
      render: () => {
        const h = person ? 75 : item ? 57 : 56;
        const named = (o.main || o.pin) && name;
        if (named) label(name, o.x, o.y * D - h, o.main ? '#fff2bd' : '#bffff2', 15);
        brightPin(
          o.x,
          o.y * D - h - (named ? 23 : 6),
          t,
          o.pin ? String(o.pin) : o.main ? '!' : '?',
          !o.main,
          o.main ? 0.54 : 0.41,
        );
      },
    });
  }
}
