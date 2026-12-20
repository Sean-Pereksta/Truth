'use strict';
// The tents operate from the first night. Their permanent buildings appear
// when the people who run them come home.
let campPlot = 9;
const plots = [
  ['Cottage', 'Family cottage', 334, 304, 211, 20, 'family'],
  ['Workshop', 'Cinder’s workshop', 1265, 295, 218, 11, 'cinder'],
  ['Hospital', 'Marta’s hospital', 625, 260, 201, 20, 'lumi'],
  ['Rail yard', 'Otto’s engineering yard', 954, 241, 201, 25, 'yard'],
  ['Kitchen', 'Community kitchen', 1260, 762, 222, 2, 'kitchen'],
  ['Radio', 'Radio station', 198, 537, 174, 4, 'radio'],
  ['Barracks', 'Barracks', 308, 789, 196, 2, 'pearl'],
  ['Garden', 'Memorial garden', 637, 778, 187, 18, 'garden'],
  ['Training', 'Training grounds', 972, 799, 193, 0, 'range'],
  ['Command', 'Saffron’s command tent', 1410, 529, 181, 0, 'saffron'],
].map(([short, name, x, y, w, gate, site], i) => ({ i, short, name, x, y, w, gate, site }));
function built(i) {
  return (
    !plots[i].gate ||
    mainFinished(plots[i].gate) ||
    (i === 7 && S.story.garden > 0) ||
    (i === 4 && benefit('kitchen')) ||
    (i === 6 && S.camps.includes(4))
  );
}
const staffed = (i) => built(i) || [0, 1, 2, 6].includes(i);
const mealCost = () => (benefit('apples') || benefit('bread') ? 0 : benefit('kitchen') ? 1 : 3);
const campDay = () => floor((S.seconds + 180) / 360) + 1;
const readyToday = (id) => (S.story.greetings[id] || 0) < campDay();
const usedToday = (id) => {
  S.story.greetings[id] = campDay();
};
const clinicCost = () => max(9, 20 + 15 * S.story.clinic - (benefit('doctor') ? 10 : 0));
const frozenState = () => !!(chamber || defense || operation || activeBoss());
function squadList() {
  return friends
    .map(([name, role], n) => {
      const present = S.ally === n,
        other = n === 3 && mate(),
        ready = availableFriend(n);
      return btn(
        'join:' + n,
        portrait(name) +
          '<span>' +
          name +
          '<small>' +
          role +
          ' · ' +
          (other
            ? 'Player 2'
            : present
              ? 'On patrol'
              : ready
                ? 'Recruit'
                : 'After “' + campaign[allyGates[n]].title + '”') +
          '</small></span>' +
          (present ? '✓' : ''),
        'crewSlot' + (present ? ' selected' : ''),
        present || !ready || other || frozenState(),
      );
    })
    .join('');
}
function radioContact() {
  const active = (q) => available('s' + q.id) && !sideFinished(q.id) && !S.story.side['s' + q.id];
  const ids = S.story.offered,
    prev = ids.at(-1),
    q = sideStories[prev];
  return q && active(q) ? q : sideStories.find(active);
}
function radioTune() {
  const select = sideStories.filter(
    (q) => available('s' + q.id) && !sideFinished(q.id) && !S.story.side['s' + q.id],
  );
  if (!select.length) return;
  const last = radioContact(),
    ids = S.story.offered;
  const next =
    select.find((q) => q !== last && !ids.includes(q.id)) ||
    select[(select.indexOf(last) + 1) % select.length];
  S.story.offered = ids.filter((n) => n !== next.id).concat(next.id);
  tone('click');
}
function fireTalk(n) {
  if (!availableFriend(n)) return;
  const moment = pendingMoment(n);
  if (moment) return talkAtCamp(moment, campPlot);
  const after = mainFinished(29),
    at = campPlot;
  const chats = [
    [
      'If the map gets any more pins I’m afraid we’ll have to surrender the table. We can eat on our laps.',
      'The first pin was a place we lost. I changed it to the first family we got out.',
    ],
    [
      'Whenever the first patient wakes up I ask if they’re hungry. It’s my favorite question.',
      'We lost count of the spare beds. First time in months I’ve been happy about bad bookkeeping.',
    ],
    [
      'Here. Put your paw on the gearbox. That little bump every fourth turn? Your dad would notice it from the next room.',
      'We drew up a plan for a lift at the school. He made me put my name first.',
    ],
    [
      'I ate half the apples, you know. Before the race. That’s why I ran so slowly.',
      'I was frightened there wouldn’t be a seat for me. Your father made me one. My feet even touch the floor.',
    ],
    [
      'I spent my first night here standing watch outside my own tent. I wasn’t sure I was allowed in.',
      'My brother lets me read the brave parts out loud. He still does all the voices.',
    ],
    [
      'I couldn’t find the cinnamon. Your father had put it with his tools. Of course he labeled the drawer. Here, try a dumpling.',
      'I wrote to the people we turned away. Some have answered. Some never will. I’ll keep the address book open.',
    ],
    [
      'I found Pearl beside the old motorcycle at dawn. Hand me that little wrench, will you? I missed having you next to me.',
      'There is a public inquiry on Thursday. I’m taking every drawing. You don’t have to go with me, but I’d like you there.',
    ],
  ];
  const t = S.story,
    g = t.greetings,
    serial = 'chat' + n,
    meeting = g[serial] || 0;
  const extra =
    n === 3
      ? t.choices.confide === 0
        ? 'I still have the envelope you handed me. I’ll keep it until you’re ready.'
        : 'I didn’t mind waiting to hear the rest of her letter.'
      : n === 5 && t.choices.promise === 0
        ? 'You promised we’d be the last two out of the ward. You stood there until the very last stretcher.'
        : n === 6 && t.choices.bridge === 0
          ? 'You saved the bridge I nearly signed away. I went back yesterday to hear the footsteps on it.'
          : null;
  const lines = [
    ...new Set(
      [chats[n][Number(after)], extra, companionRemark(n), bonded(n) ? personalQuest(n).after : null].filter(
        Boolean,
      ),
    ),
  ];
  const msg = lines[meeting % lines.length],
    q = personalQuest(n);
  speak(
    friendNames[n],
    plots[at].name,
    msg,
    ['Stay a while', sideFinished(q.id) ? 'Remember together' : 'Personal quest'],
    (i) => {
      g[serial] = min(1000000, meeting + 1);
      if (n === 5 && meeting === 0) shareMeal(true);
      save();
      if (i === 1) {
        show('journal');
        openJournalTab(1, q.id);
        refresh();
      } else show('camp', at);
    },
    { aside: bonded(n) ? 'Confidant · ' + q.title : q.title, cancel: () => show('camp', at) },
  );
}
function shareMeal(free = false) {
  const cost = free ? 0 : mealCost();
  if (S.coins < cost) return false;
  S.coins -= cost;
  S.story.meals = floor(S.seconds) + 180 + (benefit('kitchen') ? 60 : 0);
  for (const p of squad()) medic(p, 38);
  tone('heal');
  return true;
}

function facility(i) {
  const p = plots[i],
    t = S.story,
    busy = frozenState(),
    full = built(i);
  const pick = (action, text, main = false, no = false) =>
    btn(action, text, main ? 'primary' : '', busy || no);
  const talk = (n) =>
    availableFriend(n)
      ? pick('fireTalk:' + n, (wantsToTalk(n) ? '✦ ' : '') + 'Talk to ' + friendNames[n])
      : '';
  const withCrew = (...ns) => '<div class="campChat">' + ns.map(talk).join('') + '</div>';
  const title = full
    ? p.name
    : { 0: 'Family letters', 1: 'Workshop tent', 2: 'Lumi’s medical tent', 6: 'Bedrolls' }[i] || p.name;
  let desc = '',
    actions = '',
    foot = '';
  if (!staffed(i)) {
    desc = 'Opens after “' + campaign[p.gate].title + '”.';
    actions = pick('journal', 'Read journal', true);
  } else
    switch (i) {
      case 0:
        desc = full
          ? 'There are four places at the table again.'
          : 'Marta’s letters hang beside the map. The family cottage opens when she comes home.';
        actions = pick('houseBook:2', 'Family journal', true) + pick('album', 'Memory album');
        foot = withCrew(5, 6, 3);
        break;
      case 1:
        desc = full
          ? 'Rebuild a favorite weapon, choose its perks or recover spare parts.'
          : 'Cinder has set up a workbench. His full workshop opens after “The Apprentice”.';
        actions = pick('forge', 'Open workbench', true) + pick('shop', 'Trade supplies');
        foot = withCrew(2);
        break;
      case 2: {
        const maxed = t.clinic >= 3;
        desc =
          'First aid restores ' +
          (65 + t.clinic * 6 + (benefit('doctor') ? 8 : 0)) +
          ' base health. ' +
          (full ? 'Marta can strengthen every medkit.' : 'Lumi keeps the cots ready.');
        actions =
          pick('infirmary', 'Heal both scouts', true) +
          pick(
            'bundle',
            readyToday('medicine') ? 'Take two medkits' : 'Supplies collected',
            '',
            !readyToday('medicine'),
          );
        if (full)
          actions += pick(
            'clinic',
            maxed ? 'Fully upgraded' : '+6 healing · ' + clinicCost() + ' crowns',
            false,
            maxed || S.coins < clinicCost(),
          );
        foot = withCrew(5, 1);
        break;
      }
      case 3:
        desc = t.press
          ? 'Otto has linked the camp sidings. Travel between all nine camps from a station.'
          : 'Build the switches to connect every outpost to the express.';
        actions =
          pick('engineering', 'Improve gadgets', true) +
          (t.press
            ? pick('station', 'Board a train')
            : pick('switchyard', 'Connect lines · 18 scrap', false, S.scrap < 18));
        foot = withCrew(6, 2);
        break;
      case 4: {
        const secs = max(0, Math.ceil(t.meals - S.seconds));
        desc = secs
          ? 'Well fed · ' + secs + ' s left.'
          : (['Crisp-edged apple dumplings', 'Double-cinnamon dumplings'][t.conversations.supper] ||
              'Fresh apple dumplings') +
            ' restore 38 health and give 28% faster stamina recovery for ' +
            (benefit('kitchen') ? 'four' : 'three') +
            ' minutes.';
        const cost = mealCost();
        actions = pick(
          'cook',
          'Share supper' + (cost ? ' · ' + cost + ' crowns' : ''),
          true,
          S.coins < cost || !!secs,
        );
        if (benefit('apples'))
          actions += pick(
            'harvest',
            readyToday('apples') ? 'Pick apples' : 'Harvested today',
            false,
            !readyToday('apples'),
          );
        foot = withCrew(5, 3);
        break;
      }
      case 5: {
        const q = radioContact();
        desc = q
          ? '<b>' + regionNames[q.r] + ' · ' + q.who + '</b><br>' + q.summary
          : 'No unclaimed calls. Check the journal for anyone still waiting.';
        if (q) actions = pick('radioLead:' + q.id, q.title, true) + pick('retune', 'Next call');
        foot = withCrew(4, 0);
        break;
      }
      case 6:
        desc = mate()
          ? 'Pearl is with player two. Invite one more companion.'
          : 'Choose one companion to help in the field.';
        actions =
          pick('companions', 'Training & personal quests', true) +
          pick('leaveAlly', 'Dismiss', false, S.ally < 0);
        foot = squadList() + withCrew(3, 4);
        break;
      case 7:
        desc = benefit('chair')
          ? 'For Paul, who loved the sea. His family left a little paper ship.'
          : 'For those who didn’t come home. One light for each name we carry.';
        actions = pick('candle', 'Light a candle', true) + pick('houseBook:6', 'Open the archive');
        foot = withCrew(1, 4);
        break;
      case 8:
        desc =
          'Try your equipment on the straw target. The best single hit is ' +
          t.training +
          '. Supplies return after practice.';
        actions =
          pick('training', 'Practice freely', true, !rehearsalReady()) + pick('growth', 'Level & abilities');
        if (mainFinished(29)) actions += pick('lastBattle', 'Replay the General');
        foot = withCrew(3, 0);
        break;
      case 9: {
        const held = S.camps.includes(4);
        desc = held
          ? 'The supplies are safe. The new paths are open.'
          : 'Hold the supply line through three waves to invite Lumi and Cinder early.';
        actions =
          pick('defend', held ? 'Replay defense' : 'Defend supplies', true) +
          pick('houseBook:0', 'Next objective') +
          pick('houseBook:5', 'Bounties');
        foot = withCrew(0, 4);
        break;
      }
    }
  return `<small>${staffed(i) ? 'ORCHARD CAMP' : 'BUILDING SITE'} &nbsp; · &nbsp; DAY ${campDay()}</small><h2>${title}</h2>
    <p>${busy ? 'Regroup once the fighting stops.' : desc}</p>
    <div class="amenities">${actions}</div>${foot}`;
}
function orchardMenu() {
  const builtCount = plots.filter((p) => built(p.i)).length;
  const next = [5, 6, 3, 4, 2, 1, 0].find((n) => availableFriend(n) && wantsToTalk(n));
  const invite =
    next != null && campPlot === 9 && next !== 0
      ? btn(
          'fireTalk:' + next,
          portrait(friendNames[next]) +
            '<span><small>AT THE FIRE</small>' +
            friendNames[next] +
            ' has a moment</span>',
          'campMoment',
          frozenState(),
        )
      : '';
  const labels = plots
    .map(
      ({ i, x, y, short }) =>
        `<button data-do="facility:${i}" style="left:${x / 16}%;top:${y / 9}%" class="plotLabel ${campPlot === i ? 'selected ' : ''}${staffed(i) ? '' : 'vacant'}"><span>${staffed(i) ? '' : '◇ '}${short}</span></button>`,
    )
    .join('');
  return `<div class="homestead"><section class="valley"><div class="campDrawing">
    <canvas id="common" width="1600" height="900" aria-label="Orchard Camp"></canvas>${labels}
    </div>
    <nav class="fireBar"><span>${builtCount} / 10 &nbsp; built</span>
    ${btn('rest', 'Rest', '', frozenState())}${btn('shop', 'Trade', '', frozenState())}
    ${btn('companions', 'Companions', '', frozenState())}</nav></section>
    <aside class="scroll campGuide">${facility(campPlot)}${invite}</aside></div>`;
}
function campAction(op, arg) {
  const n = Number(arg);
  if (op === 'facility' && plots[n]) {
    campPlot = n;
    refresh();
    tone('click');
    return true;
  }
  if (op === 'close' || op === 'pause') return false;
  if (frozenState()) return true;
  if (op === 'companions') {
    show('journal');
    openJournalTab(3, max(0, S.ally));
    refresh();
    return true;
  }
  if (region() !== 4) return false;
  const t = S.story;
  switch (op) {
    case 'fireTalk':
      fireTalk(n);
      return true;
    case 'album':
    case 'houseBook':
      show('journal');
      pageRegion = 4;
      openJournalTab(op === 'album' ? 2 : n);
      if (op === 'album') journal.film = true;
      refresh();
      return true;
    case 'engineering':
      if (built(3)) {
        show('forge');
        station = 'Engineering';
        focusItem = currentScout().kit.gadget;
        refresh();
      }
      return true;
    case 'infirmary':
      partyRest();
      toast('Everyone is well rested.');
      break;
    case 'clinic':
      if (!built(2) || t.clinic >= 3 || S.coins < clinicCost()) return true;
      S.coins -= clinicCost();
      t.clinic++;
      break;
    case 'bundle':
    case 'harvest': {
      const id = op === 'bundle' ? 'medicine' : 'apples';
      if (!readyToday(id) || (id === 'apples' && !benefit('apples'))) return true;
      usedToday(id);
      S.med += id === 'medicine' ? 2 : 1;
      toast(id === 'medicine' ? 'Two fresh medkits' : 'Apple preserves · one field dressing');
      break;
    }
    case 'cook':
      if (!built(4) || t.meals > S.seconds || !shareMeal()) return true;
      break;
    case 'radioLead':
      if (radioContact()?.id === n) {
        show('journal');
        openJournalTab(1, n);
        refresh();
      }
      return true;
    case 'retune':
      radioTune();
      break;
    case 'switchyard':
      if (!built(3) || t.press || S.scrap < 18) return true;
      S.scrap -= 18;
      t.press = true;
      break;
    case 'station':
      if (t.press) show('station');
      return true;
    case 'training':
      startPractice(-1);
      return true;
    case 'lastBattle':
      startPractice(-2);
      return true;
    case 'candle':
      if (!built(7)) return true;
      usedToday('candle');
      save();
      speak(
        'Nyx',
        'The memorial garden',
        benefit('chair')
          ? 'I’ll put the cap here for a moment, Paul. Your mother said you never left it on straight.'
          : 'I thought I knew all their names. There’s a fresh one here. I’ll sit with it a while.',
        null,
        () => show('camp', 7),
        { cancel: () => show('camp', 7) },
      );
      return true;
    default:
      return false;
  }
  tone('heal');
  save();
  refresh(true);
  return true;
}
