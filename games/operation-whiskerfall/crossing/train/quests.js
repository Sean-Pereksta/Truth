'use strict';
// Quest scripts describe situations. This is the only authority for advancing
// them. Every delayed action presents the exact step it was started on.
const questLocations = new Map();
const jobChecks = { captain: 5, safe: 4, caches: 1 };
const allyGates = [2, 3, 11, 2, 17, 20, 25];
const stamped = (key, s = S) => (key === 'main' ? 'c' + s.story.chapter : key) + '.' + stageOf(key, s);
const takesBranch = (step, s = S) => !step.when || s.story.choices[step.when[0]] === step.when[1];
const offeredAt = (q) => (q.ally == null ? 0 : allyGates[q.ally]);
function available(key, s = S) {
  if (key === 'showdown') return generalReady(s) && !atFinalGate(s);
  const q = questSeed(key, s);
  return (
    !!q &&
    (key === 'main' ||
      !offeredAt(q) ||
      mainFinished(offeredAt(q), s) ||
      s.story.credits.includes(q.id) ||
      sideFinished(q.id, s))
  );
}
const benefit = (kind, s = S) => s.missions.some((n) => sideStories[n]?.benefit === kind);
const benefitAt = (kind, r, s = S) =>
  s.missions.some((n) => sideStories[n]?.r === r && sideStories[n].benefit === kind);
const familyNames = [
  ['Distant', 'Secretly communicating', 'Conflicted', 'Helping the resistance', 'Reunited'],
  ['Hostile', 'Suspicious', 'Questioning orders', 'Helping the resistance', 'Reunited'],
];
function familyStage(parent, s = S) {
  const { chapter: c, choices: a, films } = s.story;
  if (gameWon(s)) return 4;
  if (parent === 0) {
    if (c > 17 || (c > 10 && (a.promise === 0 || benefit('doctor', s) || benefit('shelter', s)))) return 3;
    if (c > 8 || films.includes('hospital') || (c > 6 && a.informant === 0)) return 2;
    return c > 1 || films.includes('letter') ? 1 : 0;
  }
  if (c > 19 || (c > 15 && (a.bridge === 0 || benefit('tools', s) || a.drawing === 0))) return 3;
  if (c > 14 || (c > 12 && a.drawing === 0)) return 2;
  return c > 10 || (c > 5 && benefit('tools', s)) ? 1 : 0;
}
function restoration(r, s = S) {
  const stories = s.missions.filter((id) => sideStories[id]?.r === r).length;
  const major = +s.dead.includes(r);
  const victory = s.dead.filter((id) => id !== r && bosses[id]?.r === r).length;
  const projects = Object.keys(s.story.marks).filter((id) => s.story.marks[id] === r).length;
  // A military victory alone cannot supply the town with beds or food.
  const work = stories === 7 ? 12 : min(12, projects * 3);
  return stories * 8 + major * 20 + (s.camps.includes(r) ? 6 : 0) + min(6, victory * 2) + work;
}
const keepsakes = {
  watch: ['Pocket watch', 'A little more time to dodge. +5 stamina.', (s) => mainFinished(0, s)],
  bell: ['Basket bell', 'Maja’s good-luck charm. +8% weapon damage.', (s) => benefit('kittens', s)],
  cap: ['Paul’s cap', 'A sailor’s cap with his name inside. +32 health.', (s) => benefit('chair', s)],
  compass: ['Father’s compass', 'Home is due east. +8% movement speed.', (s) => mainFinished(23, s)],
  boots: [
    'Felt-lined boots',
    'Walk through deep snow at full speed.',
    (s) => benefit('snow', s) || benefit('boots', s),
  ],
  picture: ['Sunday photograph', 'Pearl’s family. +15% companion strength.', (s) => benefit('photo', s)],
  medal: ['Orchard medal', 'A bandage stitched with a lamp. +20% healing.', (s) => mainFinished(18, s)],
  dinner: [
    'The family photograph',
    'No one out of frame. +20 stamina and health.',
    (s) => mainFinished(30, s),
  ],
};
let operation = null;
function storySpot(r, place) {
  const label = r + '-' + place;
  if (questLocations.has(label)) return questLocations.get(label);
  const [x, y, title] = Array.isArray(place) ? place : places[place],
    z = zones[r];
  const village = { west: 1, east: 2, south: 3, plaza: 0 }[place];
  const pos = {
    ...safeAt(z.x + x, z.y + y, 19, true),
    name: title || townNames[r][village] || regionNames[r],
  };
  questLocations.set(label, pos);
  return pos;
}
function pickupSites(step) {
  const base = storySpot(step.r, step.place);
  const result = [];
  for (let i = 0; i < step.count; ++i) {
    const phi = i * 2.39996 + step.r * 0.7;
    const radius = i === 0 ? 0 : (i + 2) * (step.item === 'kitten' ? 44 : 39);
    let p;
    for (let attempt = 0; attempt < 9; attempt++) {
      const angle = phi + attempt * 0.58;
      p = storySpot(step.r, [
        round(base.x - zones[step.r].x + cos(angle) * radius),
        round(base.y - zones[step.r].y + sin(angle) * radius),
        step.item,
      ]);
      if (!result.some((q) => dist(q, p) < 92)) break;
    }
    result.push({ ...p, index: i });
  }
  return result;
}
const remainingSites = (key) =>
  pickupSites(trackedStep(key)).filter((p) => !(S.story.checkpoint?.[stamped(key)] || []).includes(p.index));
function locateQuest(key) {
  const step = trackedStep(key);
  if (!step || !available(key)) return;
  if (operation?.key === key) return operation.target;
  if (step.type === 'boss') return bosses[step.boss];
  if (Object.hasOwn(jobChecks, step.type)) {
    const site = jobTarget({ r: step.r, k: jobChecks[step.type] });
    return { ...site, name: site.name || site.title || 'Cargo' };
  }
  if (step.type === 'collect') {
    const list = remainingSites(key);
    return list.sort((a, b) => teamDistance(a) - teamDistance(b))[0];
  }
  // Leave the approach to the command circle clear. Current and pinned
  // quests at the plaza share this same nearby meeting point on every map.
  const site =
    step.r === 4 && step.place === 'plaza' && generalReady() && !S.story.stops[stamped(key)]
      ? storySpot(4, [-155, 122, 'Whisker Crossing'])
      : lastMeeting(stamped(key), step);
  return { ...site, name: step.who || site.name };
}
function taskLine(key) {
  const step = trackedStep(key);
  if (!step) return '';
  if (operation?.key === key) return operation.prompt || step.text;
  const n = S.story.stops?.[stamped(key)];
  if (n)
    return (
      'Resume at ' +
      lastMeeting(stamped(key), step).name +
      ' · ' +
      n +
      '/' +
      stopsFor(stamped(key)).length +
      ' stops'
    );
  if (step.type === 'collect')
    return step.text + '  ·  ' + (step.count - remainingSites(key).length) + '/' + step.count;
  if (step.type === 'caches') return step.text + '  ·  ' + min(2, jobValue({ r: step.r, k: 1 })) + '/2';
  if (step.type === 'safe' && !S.keys) return 'Find a key · defeat guards or a captain';
  return step.text;
}
function alreadyDone(step, s = S) {
  if (step.type === 'general' || step.scene === 'general') return gameWon(s);
  if (step.type === 'boss') return s.dead.includes(step.boss);
  const k = jobChecks[step.type];
  return k !== undefined && jobValue({ r: step.r, k }, s) >= targets[k];
}
const nextStage = (key, n) => {
  if (key === 'main') S.story.step = n;
  else S.story.side[key] = n;
};
// A veteran can claim an old assignment even after starting its new story.
// Release that step's partial progress just as a normal completion would.
function clearQuestProgress(token) {
  const t = S.story;
  if (t.checkpoint) delete t.checkpoint[token];
  delete t.stops[token];
  delete t.rooms[token];
}
function finishChapter(key, q) {
  const t = S.story;
  if (key === 'main') {
    t.chapter++;
    t.step = 0;
    reinforceFront();
    if (q.id === 0 && S.second?.rpg.keepsake !== 'watch') S.rpg.keepsake ||= 'watch';
    if (q.id === 2 && S.ally < 0) S.ally = 0;
    if ([3, 10, 20, 27].includes(q.id)) S.med += 3;
    if ([4, 13, 24].includes(q.id)) S.keys++;
    if (q.id === 5 && !S.found.includes('hook')) grant('hook');
    if (q.id === 14 && t.choices.bridge === 1) {
      S.scrap += 24;
      S.med += 3;
    }
    if (q.id === 17 && t.choices.fritz === 0) S.med += 2;
    if (q.id === 11 || q.id === 21) S.scrap += 30;
    if (q.id === 23) S.parts[7] += 5;
    if (q.id === 30) {
      t.garden = 1;
      t.pins = t.pins.filter((k) => k !== 'main');
      if (t.main === 'main') t.main = t.pins.shift() || 'main';
    }
  } else {
    if (sideFinished(q.id)) return false;
    S.missions.push(q.id);
    delete t.side[key];
    t.credits = t.credits.filter((n) => n !== q.id);
    t.pins = t.pins.filter((p) => p !== key);
    if (t.main === key) t.main = trackedStep('main') ? 'main' : t.pins.shift() || 'main';
    t.pins = t.pins.filter((p) => p !== t.main);
    S.scrap += 5;
    S.parts[q.r] += 2;
    if (q.benefit === 'tools') t.tools = true;
    if (q.benefit === 'clinic' || q.benefit === 'doctor') S.med += 3;
    if (q.benefit === 'supply') {
      S.keys++;
      S.scrap += 12;
    }
    if (q.benefit === 'chair') t.garden = 1;
    if (q.benefit === 'shelter') S.med += 2;
  }
  S.coins += q.coins;
  partyXP(q.xp);
  tone('heal');
  toast(q.title + '  ✓' + (q.xp ? '   ·   +' + q.xp + ' XP   ·   +' + q.coins + ' crowns' : ''));
  return true;
}
function stepForward(key, token, answer) {
  const q = questSeed(key),
    step = trackedStep(key),
    t = S.story;
  if (!q || !step || !available(key) || token !== stamped(key)) return false;
  if (key === 'showdown' || (key === 'main' && atFinalGate() && liberationTask())) return false;
  if (step.type === 'general' && !gameWon()) return false;
  if (step.choice) {
    if (!integerWithin(answer, 0, step.answers.length - 1)) return false;
    t.choices[step.choice] = answer;
  }
  if (step.type === 'puzzle' && answer !== step.answer) return false;
  if ((step.type === 'boss' || Object.hasOwn(jobChecks, step.type)) && !alreadyDone(step)) return false;
  if (step.type === 'collect' && remainingSites(key).length) return false;
  if (step.scene && !t.films.includes(step.scene)) t.films.push(step.scene);
  clearQuestProgress(token);
  if (['escort', 'repair', 'team', 'defend', 'collect', 'boat', 'return'].includes(step.type))
    t.marks[token] = step.r;
  if (['find', 'puzzle', 'talk', 'repair', 'escort', 'team'].includes(step.type)) t.notes.push(token);
  const xp =
    { puzzle: 200, repair: 350, escort: 220, team: 160, boat: 300, train: 450, defend: 250 }[step.type] || 0;
  if (xp) partyXP(xp);
  if (step.type === 'escort') t.extractions++;
  if (step.type === 'repair') t.recovery++;
  let index = stageOf(key) + 1;
  while (q.steps[index] && (!takesBranch(q.steps[index]) || alreadyDone(q.steps[index]))) index++;
  if (operation?.token === token) endOperation();
  if (key === t.main) S.mark = null;
  if (index === q.steps.length) finishChapter(key, q);
  else nextStage(key, index);
  clearTrail();
  save();
  return true;
}
function syncObjectives() {
  const t = S.story;
  for (const key of ['main', ...Object.keys(t.side)]) {
    const step = trackedStep(key);
    if (step && alreadyDone(step)) stepForward(key, stamped(key));
  }
}
function redeemLegacy(id) {
  if (operation || S.story.visit || !S.story.credits.includes(id) || sideFinished(id)) return false;
  const q = sideStories[id];
  clearQuestProgress(stamped('s' + id));
  finishChapter('s' + id, q);
  clearTrail();
  save();
  return true;
}
function migratePatrol(s) {
  const t = s.story;
  // Paid contracts are receipts. Unpaid but met conditions get a one-use
  // turn-in option, leaving the authored quest available until claimed.
  t.credits = jobs.filter((j) => !sideFinished(j.id, s) && jobValue(j, s) >= targets[j.k]).map((j) => j.id);
  t.tools = benefit('tools', s);
  t.garden = Number(benefit('chair', s));
  const xp =
    s.seen.length * 120 +
    s.missions.reduce((sum, n) => sum + (sideStories[n]?.xp || 0), 0) +
    s.dead.reduce((sum, n) => sum + (n < 15 ? 2350 : 1500), 0) +
    s.trials.length * 2600;
  for (const player of [s, s.second].filter(Boolean)) {
    const amt = Math.min(xp, maxExperience);
    player.rpg.xp = amt;
    if (player.hp) player.hp += (scoutLevel(player) - 1) * 5;
    player.stamina = Math.min(maxStamina(player), player.stamina + (scoutLevel(player) - 1) * 2);
  }
}

// Imported saves only select data by id. Never render arbitrary saved text as markup.
const filmList = [
  'opening',
  'reunion',
  'homecoming',
  ...campaign.flatMap((q) => q.steps.filter((s) => s.scene).map((s) => s.scene)),
];
const choiceList = [
  'confide',
  ...campaign.flatMap((q) => q.steps.filter((s) => s.choice).map((s) => s.choice)),
];
// The race result disappears when the prologue ends. Rescue and surrender
// counts continue changing even after dinner. Keep only the facts that each
// scene actually uses, alongside the receipt for the first showing.
const recordedScenes = ['opening', 'armband', 'rollcall', 'homecoming'];
function filmFacts(id, s = S) {
  const prior = s.story.memories?.[id];
  if (prior) return prior;
  if (id === 'opening') return { winner: s.story.visit?.kind === 'home' ? s.story.visit.finish : -1 };
  if (id === 'armband') return { doctor: benefit('doctor', s) };
  if (id === 'rollcall' || id === 'homecoming')
    return {
      neighbors: s.missions.slice(),
      mercy: Object.values(s.story.bosses).filter((choice) => choice === 0).length,
    };
  return {};
}
function rememberFilm(id, s = S) {
  if (recordedScenes.includes(id) && !s.story.memories[id]) s.story.memories[id] = filmFacts(id, s);
}
function stepFromStamp(stamp) {
  const res = typeof stamp === 'string' && /^([cs])(\d{1,2})\.(\d{1,2})$/.exec(stamp);
  if (res) return (res[1] === 'c' ? campaign : sideStories)[+res[2]]?.steps[+res[3]];
}
function validStory(s) {
  const t = s.story;
  const unique = (a, ok) => Array.isArray(a) && new Set(a).size === a.length && a.every(ok);
  const dict = (v, ok) => recordObject(v) && Object.entries(v).every(([key, n]) => ok(key, n));
  if (
    !recordObject(t) ||
    t.version !== 1 ||
    !integerWithin(t.chapter, 0, campaign.length) ||
    !integerWithin(t.step, 0, (campaign[t.chapter]?.steps.length || 1) - 1)
  )
    return false;
  if (
    !unique(s.missions, (n) => integerWithin(n, 0, 62)) ||
    !unique(s.dead, (n) => integerWithin(n, 0, 44)) ||
    !unique(
      t.credits,
      (n) => integerWithin(n, 0, 62) && !sideFinished(n, s) && jobValue(jobs[n], s) >= targets[n % 7],
    ) ||
    !unique(t.films, (id) => filmList.includes(id)) ||
    !unique(t.notes, stepFromStamp) ||
    !unique(t.seenBoss, (n) => integerWithin(n, 0, 14)) ||
    !unique(t.offered, (n) => integerWithin(n, 0, 62))
  )
    return false;
  if (
    !dict(
      t.choices,
      (k, v) => (choiceList.includes(k) || roomChoices.includes(k)) && integerWithin(v, 0, 1),
    ) ||
    !dict(
      t.side,
      (k, v) =>
        /^s(0|[1-9]\d?)$/.test(k) &&
        available(k, s) &&
        !sideFinished(+k.slice(1), s) &&
        integerWithin(v, 1, questSeed(k, s).steps.length - 1),
    ) ||
    !dict(t.company, (k, v) => /^[0-6]$/.test(k) && integerWithin(v, 0, 3)) ||
    !dict(t.bosses, (k, v) => /^(\d|1[0-4])$/.test(k) && s.dead.includes(+k) && integerWithin(v, 0, 1)) ||
    !dict(t.greetings, (k, v) => /^[a-z0-9]{1,20}$/.test(k) && integerWithin(v, 0, 1000000)) ||
    !dict(t.marks, (k, v) => stepFromStamp(k)?.r === v)
  )
    return false;
  if (t.films.includes('reunion') && (!t.films.includes('general') || remainingRegions(s).length))
    return false;
  if (t.memories === undefined) t.memories = {};
  if (
    !dict(t.memories, (id, facts) => {
      if (!recordedScenes.includes(id) || !t.films.includes(id) || !recordObject(facts)) return false;
      if (id === 'opening') return integerWithin(facts.winner, -1, 1);
      if (id === 'armband') return typeof facts.doctor === 'boolean';
      return unique(facts.neighbors, (id) => sideFinished(id, s)) && integerWithin(facts.mercy, 0, 15);
    })
  )
    return false;
  for (const id of t.films) rememberFilm(id, s);
  if (t.conversations === undefined) t.conversations = {};
  if (!dict(t.conversations, (id, r) => Object.hasOwn(momentById, id) && integerWithin(r, 0, 1)))
    return false;
  const legalPin = (k) =>
    typeof k === 'string' && /^(main|s(0|[1-9]\d?))$/.test(k) && available(k, s) && !!trackedStep(k, s);
  if (
    !(t.main === 'main' || legalPin(t.main)) ||
    !unique(t.pins, (k) => legalPin(k) && k !== t.main) ||
    t.pins.length > 2
  )
    return false;
  if (
    t.clinic > 3 ||
    t.garden > 1 ||
    (t.press && !mainFinished(25, s)) ||
    !['tools', 'auto', 'paws', 'press'].every((k) => typeof t[k] === 'boolean') ||
    ![0.7, 1, 1.4, 2].includes(t.speed) ||
    !['meals', 'clinic', 'garden', 'training', 'extractions', 'recovery'].every((k) =>
      integerWithin(t[k], 0, 1000000),
    )
  )
    return false;
  if (t.stops === undefined) t.stops = {};
  if (t.rooms === undefined) t.rooms = {};
  if (!dict(t.rooms, (token, n) => validRoomPhase(s, token, n))) return false;
  if (
    !dict(t.stops, (stamp, n) => {
      const k = stamp.startsWith('c') ? 'main' : stamp.split('.')[0];
      return (
        Object.hasOwn(waystations, stamp) &&
        stamped(k, s) === stamp &&
        integerWithin(n, 1, stopsFor(stamp).length)
      );
    })
  )
    return false;
  if (
    t.checkpoint !== null &&
    !dict(t.checkpoint, (stamp, list) => {
      const step = stepFromStamp(stamp);
      const k = stamp.startsWith('c') ? 'main' : stamp.split('.')[0];
      return (
        step?.type === 'collect' &&
        stamped(k, s) === stamp &&
        Array.isArray(list) &&
        list.length < step.count &&
        unique(list, (n) => integerWithin(n, 0, step.count - 1))
      );
    })
  )
    return false;
  for (const p of [s, s.second].filter(Boolean)) {
    const id = p.rpg.keepsake;
    if (typeof id !== 'string' || (id && (!Object.hasOwn(keepsakes, id) || !keepsakes[id][2](s))))
      return false;
  }
  if (t.visit !== null && !validVisit(s)) return false;
  return !trackedStep('main', s) || takesBranch(trackedStep('main', s), s);
}
