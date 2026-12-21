'use strict';
// Stable ids, never translated strings or copies of quest scripts, go into a save.
// The current chapter/step and the existing assignment ids are the receipt for
// completion. A replay and a slot preview have no authority to issue rewards.
function newStory() {
  return {
    version: 1,
    chapter: 0,
    step: 0,
    main: 'main',
    pins: [],
    side: {},
    choices: {},
    films: [],
    memories: {},
    notes: [],
    greetings: {},
    conversations: {},
    company: {},
    bosses: {},
    seenBoss: [],
    visit: null,
    checkpoint: null,
    stops: {},
    rooms: {},
    marks: {},
    tools: false,
    paws: true,
    credits: [],
    offered: [],
    press: false,
    extractions: 0,
    recovery: 0,
    auto: true,
    speed: 1,
    meals: 0,
    clinic: 0,
    garden: 0,
    training: 0,
  };
}
const keeps = (p, id) => p?.rpg?.keepsake === id;
function questSeed(key, s = S) {
  if (key === 'showdown') return berlinChallenge;
  if (key === 'main') return campaign[s.story.chapter];
  if (/^s\d+$/.test(key)) return sideStories[Number(key.slice(1))];
}
const stageOf = (key, s = S) => (key === 'main' ? s.story.step : s.story.side[key] || 0);
const mainFinished = (n, s = S) => s.story.chapter > n;
const sideFinished = (n, s = S) => s.missions.includes(n);
function trackedStep(key, s = S) {
  if (!key) return;
  const q = questSeed(key, s);
  if (!q || (key !== 'main' && sideFinished(q.id, s))) return;
  if (key === 'main' && atFinalGate(s)) return liberationTask(s) || q.steps[s.story.step];
  return q.steps[stageOf(key, s)];
}
function pinQuest(key, primary) {
  if (key === 'showdown') return false;
  if (!trackedStep(key) || !available(key) || S.story.visit || operation) return false;
  const t = S.story;
  if (primary) {
    // Promoting a numbered marker swaps the two routes in place. The other
    // numbered marker keeps its color, number and destination.
    const i = t.pins.indexOf(key);
    if (i >= 0) {
      if (trackedStep(t.main)) t.pins[i] = t.main;
      else t.pins.splice(i, 1);
    }
    t.main = key;
    S.mark = null;
  } else if (t.pins.includes(key)) t.pins = t.pins.filter((x) => x !== key);
  else if (key === t.main || t.pins.length >= 2) return false;
  else t.pins.push(key);
  clearTrail();
  return true;
}
function questFocus() {
  const t = S.story;
  if (operation?.rehearse) return;
  if (t.visit || (t.chapter === 0 && lesson() && t.main === 'main')) return;
  if (operation) return operation.key;
  return trackedStep(t.main) ? t.main : trackedStep('main') ? 'main' : t.pins[0];
}
function goalForJournal() {
  const key = questFocus();
  return key && locateQuest(key);
}
function journalPins() {
  const focus = questFocus();
  return S.story.pins.map((key) => (key === focus ? null : locateQuest(key)));
}
function storyStrip(boss) {
  const strip = $('lessonStrip');
  if (operation?.boss?.director) {
    strip.hidden = true;
    return;
  }
  if (operation?.rehearse) {
    const o = operation;
    strip.hidden = !o.range && !o.final;
    if (!strip.hidden) {
      setText(strip.firstElementChild, o.range ? 'Training · ' + o.hits + ' hits' : 'Rehearsal');
      setText(strip.lastElementChild, o.range ? o.damage + ' damage · best ' + o.best : o.prompt);
    }
    return;
  }
  const key = questFocus(),
    q = key && questSeed(key);
  if (!q && !S.mark) return updateLesson(boss);
  strip.hidden = !!chamber || !!boss || !!defense;
  if (strip.hidden) return;
  const pin = S.mark;
  setText(strip.firstElementChild, pin ? 'Waypoint' : q.title);
  setText(strip.lastElementChild, pin ? pin.name : taskLine(key));
}
