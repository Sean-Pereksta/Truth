'use strict';
// The right-hand leaf always has one job. Region / chapter browsers and
// tracked companions live on the dark left leaf and never obscure the text.
const portraitOrder = ['Nyx', 'Marta', 'Otto', 'Pearl', 'Saffron', 'Lumi', 'Cinder', 'Fritz', 'General'];
const localPortraits = [
  'Ilse',
  'Alois',
  'Kurt',
  'Greta',
  'Solveig',
  'Erika',
  'Ansel',
  'Emil',
  'Else',
  'Mina',
  'Ruth',
  'Hanna',
  'Grete',
  'Anke',
  'Matthias',
  'Ottilie',
  'Werner',
  'Ada',
  'Rika',
  'Joris',
  'Hugo',
  'Bruno',
  'Inge',
  'Henrik',
  'Mert',
  'Lotte',
  'Helmut',
  'Frida',
  'Evi',
  'Tilda',
  'Dr. Falk',
  'Maja',
  'Finn',
  'Dora',
  'Bo',
  'Frieda',
  'Agathe',
  'Walter',
  'Till',
  'Wilma',
  'Udo',
  'Emmy',
  'Ida',
  'Günter',
  'Mikkel',
  'Rosa',
  'Karl',
  'Anja',
  'Petra',
  'Ernst',
  'Lisel',
  'Jutta',
  'Pavel',
  'Klara',
  'Viktor',
  'Oskar',
  'Heidi',
  'Hilda',
  'Albin',
  'Alma',
  'Linus',
  'Berta',
  'Otmar',
  'Magda',
  'Anton',
  'Gerda',
  'Josef',
  'Leni',
  'Sofia',
  'Rainer',
  'Ines',
  'Max',
  'Nele',
  'Valentin',
  'Sabine',
  'Moritz',
  'Pepper',
  'Biscuit',
  'Cloud',
  'Mittens',
];
const friendNames = ['Saffron', 'Lumi', 'Cinder', 'Pearl', 'Fritz', 'Marta', 'Otto'];
const bookTabs = [
  'Main Story',
  'Side Quests',
  'Family',
  'Companions',
  'Restoration',
  'Bounties',
  'Completed',
];
const actNumerals = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];
const storyFaces = [
  0, 1, 3, 5, 3, 6, 4, 5, 3, 4, 1, 6, 6, 2, 6, 2, 5, 7, 1, 2, 1, 4, 3, 2, 7, 2, 1, 5, 6, 8, 0,
];
const filmTitles = {
  opening: 'Before the war',
  letter: 'The letter',
  lanterns: 'In the margin',
  hospital: 'The hospital',
  tower: 'Thirty seconds',
  armband: 'No more uniforms',
  letters: 'A letter never sent',
  lever: 'The last train',
  table: 'Around the same table',
  rollcall: 'The roll call',
  general: 'The General',
  reunion: 'Together in Berlin',
  homecoming: 'Dinner at home',
};
const journal = { tab: 0, side: 28, person: 0, region: 4, boss: 4, archive: '', history: false, film: false };
function portrait(who, size = '') {
  const n = typeof who === 'number' ? who : portraitOrder.indexOf(who);
  const name = portraitOrder[n] || who;
  const k = localPortraits.indexOf(name);
  if (k >= 0)
    return `<span role="img" aria-label="${name}" class="faceFrame ${size}"
    style="background-image:var(--residents-${floor(k / 16)});background-size:403% 403%;background-position:${((k % 4) * 100) / 3}% ${(floor((k % 16) / 4) * 100) / 3}%"></span>`;
  return n < 0
    ? `<span class="monogram ${size}">${name.slice(0, 1)}</span>`
    : `<span role="img" aria-label="${name}" class="faceFrame ${size}" style="background-image:var(--faces);background-position:${(n % 3) * 50}% ${floor(n / 3) * 50}%"></span>`;
}
function photo(id, caption, extra = '') {
  return `<figure class="paperPhoto ${extra}">${typeof id === 'number' || localPortraits.includes(id) ? portrait(id) : icon(id)}<figcaption>${caption}</figcaption></figure>`;
}
function regionalPlate(r, subtitle) {
  return `<div class="postcard" style="background-image:linear-gradient(180deg,transparent 29%,#1a110770 69%,#16150bd6),var(--atlas-world);background-position:center,${[4, 50, 96][r % 3]}% ${[9, 47, 88][floor(r / 3)]}%">
    <small>${subtitle}</small><h3>${regionNames[r]}</h3></div>`;
}
function bookLine(action, title, note, selected = false, lead = '') {
  return btn(
    action,
    lead + `<span>${title}<small>${note}</small></span>`,
    'bookLine' + (selected ? ' selected' : ''),
  );
}
function openJournalTab(n, id) {
  const r = pageRegion;
  Object.assign(journal, { tab: n, history: false, film: false });
  if (n === 1) {
    journal.side = id ?? sideStories.find((q) => q.r === r && !sideFinished(q.id))?.id ?? 7 * r;
    pageRegion = floor(journal.side / 7);
  }
  if (n === 2 || n === 3) journal.person = id ?? 0;
  if (n === 4) journal.region = id ?? r;
  if (n === 5) journal.boss = id ?? r;
  if (n === 6)
    journal.archive =
      id ??
      (S.story.chapter ? 'c' + (S.story.chapter - 1) : S.missions.length ? 's' + S.missions.at(-1) : '');
}
function bookChips() {
  const t = S.story;
  return `<div class="paperPins"><small>ON THE MAP</small>
    ${[t.main, t.pins[0], t.pins[1]]
      .map((k, i) =>
        k && questSeed(k)
          ? bookLine(
              'bookFocus:' + k,
              questSeed(k).title,
              i ? 'Secondary ' + i : 'Primary',
              false,
              '<b>' + (i || '◆') + '</b>',
            )
          : btn('bookTab:1', (i || '◆') + ' &nbsp; Choose a quest', 'openPin'),
      )
      .join('')}</div>`;
}
function mainIndex() {
  const q = questSeed('main');
  const step = trackedStep('main');
  const art =
    q?.id === 0 || q?.id === 30 || step?.place === 'camp'
      ? `<div class="postcard" style="background-image:linear-gradient(transparent,#18110478),url('${url('porch')}');background-size:cover"><small>BERLIN</small><h3>${step?.place === 'camp' && q.id !== 0 ? 'Orchard Camp' : 'The farmhouse'}</h3></div>`
      : regionalPlate(step?.r ?? 4, 'CURRENT REGION');
  return (
    art +
    `<div class="bookGroup"><small>THE LAST TRAIN HOME &nbsp; · &nbsp; ${max(0, S.story.chapter - 1)}/30</small>
    <div class="actRail">${acts
      .slice(1)
      .map(
        (a, i) =>
          `<span class="${i + 1 < (q?.act || 0) || !q ? 'done' : i + 1 === q?.act ? 'now' : ''}">${actNumerals[i + 1]}</span>`,
      )
      .join('')}</div>
    <h3>${q ? acts[q.act][0] : 'The road is open'}</h3>
    <p>${q ? (q.id === 0 ? 'Several summers ago' : 'Act ' + actNumerals[q.act] + '  ·  ' + acts[q.act][1]) : 'Free exploration'}</p>
    </div>${bookChips()}${lesson() ? lessonJournal() : generalReady() || atFinalGate() || gameWon() ? liberationCard() : ''}`
  );
}
function questButtons(k, done, locked) {
  const t = S.story,
    active = t.main === k && !S.mark;
  if (done) return btn('bookEvidence', 'Read notes', 'primary');
  if (locked) return '';
  const pinned = t.pins.includes(k);
  const can = !t.visit && !operation;
  return `${btn('bookTrack:' + k, active ? '◆  Tracking' : '◆  Track quest', 'primary', active || !can)}
    ${k !== t.main ? btn('bookPin:' + k, pinned ? 'Remove pin' : '+ Side pin', '', !can || (!pinned && t.pins.length >= 2)) : ''}
    ${btn('bookMap:' + k, 'View map', '', !!chamber || !!t.visit || (!!operation && operation.key !== k))}
    ${btn('bookEvidence', 'Review evidence', '')}`;
}
function questLeaf(q, main, done = false) {
  if (!q) return freeLeaf();
  const t = S.story,
    key = main ? 'main' : 's' + q.id;
  const stage = done ? q.steps.length : stageOf(key);
  const step = (!done && trackedStep(key)) || q.steps[stage] || q.steps.at(-1),
    r = step.r;
  const locked = !done && !available(key);
  const released = takesBranch(step) && !locked;
  const face = main ? storyFaces[q.id] : portraitOrder.includes(q.who) ? portraitOrder.indexOf(q.who) : q.who;
  const label = main
    ? q.id === 0
      ? 'Prologue'
      : 'Act ' + actNumerals[q.act] + '  /  ' + String(q.id).padStart(2, '0')
    : 'Side quest';
  const heading = `<small>${done ? 'COMPLETED &nbsp; · &nbsp; ' : ''}${label.toUpperCase()} &nbsp; · &nbsp; LV. ${q.lv} &nbsp; · &nbsp; ${regionNames[r].toUpperCase()}</small>`;
  const credited = !main && S.story.credits.includes(q.id);
  const notes = q.steps.flatMap((s, n) => (t.notes.includes((main ? 'c' : 's') + q.id + '.' + n) ? [s] : []));
  const reward = `<div class="questPay"><small>${done ? 'EARNED' : 'REWARDS'}</small>
    <span>${q.xp ? q.xp.toLocaleString('en-US') + ' XP &nbsp; · &nbsp; ' + q.coins + ' crowns &nbsp; · &nbsp; ' : ''}${q.reward}</span></div>`;
  const lead = `<div class="leafIntro">${photo(face, portraitOrder[face] || q.who)}
    ${heading}<h2>${q.title}</h2><p>${q.summary}</p>${journal.history ? '' : reward}</div>`;
  if (journal.history)
    return [
      lead +
        `<h3>Field notes</h3>
    ${
      notes
        .map(
          (s) =>
            `<div class="evidence"><small>${s.who || storySpot(s.r, s.place).name}</small><p>${s.detail}</p>${filedClues((main ? 'c' : 's') + q.id + '.' + q.steps.indexOf(s))}${s.choice ? '<i>“' + s.answers[t.choices[s.choice]] + '”</i>' : ''}</div>`,
        )
        .join('') || '<p>No written notes yet.</p>'
    }
    ${q.steps
      .filter((s) => t.films.includes(s.scene))
      .map((s) => btn('filmReplay:' + s.scene, '▶ ' + filmTitles[s.scene]))
      .join(' ')}`,
      btn('bookEvidence', 'Back to quest', 'primary'),
    ];
  const rows = q.steps.map((s, n) => {
    if (!takesBranch(s) || (n > stage && n > stage + 2 && !done)) return '';
    const current = n === stage;
    const line = current && released ? taskLine(key) : s.text;
    return `<li class="${n < stage ? 'complete' : current ? 'current' : ''}"><b>${n < stage ? '✓' : current ? '◆' : '○'}</b>
      <span>${line}${current ? `<small>${locateQuest(key)?.name || storySpot(s.r, s.place).name} &nbsp; · &nbsp; ${regionNames[r]}</small>` : ''}</span></li>`;
  });
  // Keep the current instruction above the fold, even near the end of a
  // long quest. Keep prior steps in the order the player completed them.
  const past = rows.slice(0, stage).filter(Boolean);
  const upcoming = rows.slice(stage).join('');
  const log = `${upcoming ? '<h3>Next steps</h3><ol class="bookList">' + upcoming + '</ol>' : ''}
    ${past.length ? '<h3>' + (done ? 'Filed objectives' : 'Completed') + '</h3><ol class="bookList">' + past.join('') + '</ol>' : ''}`;
  const who = [...new Set(q.steps.map((s) => s.who).filter((s) => s && s !== 'Nyx'))].slice(0, 5);
  return [
    lead +
      (locked
        ? `<p>Opens after “${campaign[offeredAt(q)].title}”.</p>`
        : `${credited ? `<p>Earlier patrol credited. Collect the reward now or play this story.</p>${btn('claim:' + q.id, 'Collect previous service reward')}` : ''}
    ${log}${who.length ? '<p class="bookCast">With ' + who.join('  ·  ') + '</p>' : ''}`),
    questButtons(key, done, locked) +
      (done && main && q.id === 29 ? btn('rematch:-2', 'Replay battle', '', !rehearsalReady()) : ''),
  ];
}
function freeLeaf() {
  return [
    `${photo('porch', 'Our house at sunset', 'widePhoto')}<small>IN THE ORCHARD</small><h2>${S.story.chapter > 30 ? 'Home at last' : 'A fresh page'}</h2>
    <p>${S.story.chapter > 30 ? 'The radio is quiet. There are still people to find, lanes to clear and a village to rebuild. Tonight I know where I’ll be sleeping.' : 'Completed stories and the things we learned will be kept here.'}</p>`,
    btn('bookTab:1', 'Browse side quests', 'primary'),
  ];
}
function sideIndex() {
  return (
    `<div class="bookRegion">${atlasRegionButtons(pageRegion)}</div>` +
    sideStories
      .filter((q) => q.r === pageRegion)
      .map((q) => {
        const k = 's' + q.id,
          pin = S.story.pins.indexOf(k);
        return bookLine(
          'bookSide:' + q.id,
          q.title,
          q.who + ' · Lv. ' + q.lv,
          journal.side === q.id,
          '<b>' +
            (sideFinished(q.id)
              ? '✓'
              : !available(k)
                ? '–'
                : S.story.main === k
                  ? '◆'
                  : pin >= 0
                    ? pin + 1
                    : stageOf(k)
                      ? '◐'
                      : '○') +
            '</b>',
        );
      })
      .join('')
  );
}
function completedIndex() {
  const line = (q, k, sub) => bookLine('archive:' + k, q.title, sub, journal.archive === k, '<b>✓</b>');
  return (
    `<small>STORIES &nbsp; · &nbsp; ${S.story.chapter + S.missions.length}</small>` +
    campaign
      .slice(0, S.story.chapter)
      .reverse()
      .map((q) => line(q, 'c' + q.id, q.id ? 'Act ' + actNumerals[q.act] : 'Prologue'))
      .join('') +
    S.missions
      .slice()
      .reverse()
      .map((n) => line(sideStories[n], 's' + n, regionNames[sideStories[n].r]))
      .join('') +
    (S.orchard ? lessonJournal() : '')
  );
}

const familyWords = [
  [
    'I haven’t had a letter since I left. I wonder if she still works nights.',
    'She used to draw a lamp if she’d be late getting home. Now she uses it to tell us where the patients are.',
    'Mama is risking her post for people she was told to turn away. I need to find a way out for every bed in her ward.',
    'We received twelve clean sheets and a route through the barricade. She’s stopped putting a return address on the parcels.',
    'Mama ran across the square and took me in her arms. I’d forgotten the little squeak her medical bag makes when she hugs you.',
  ],
  [
    'Dad said I’d made my choice. I haven’t stopped carrying the watch he made me.',
    'Cinder says somebody in the engineering office has been asking which bridges we use. I know that handwriting.',
    'For the first time, he’s checking what the trains carry. He always taught me to check twice.',
    'The maintenance door was unlocked. He doesn’t know how to say it yet, but he let me go.',
    'Dad waited a few steps behind Mama. I held out my paw. He hasn’t let go of it yet.',
  ],
];
function familyIndex() {
  return (
    photo('porch', 'The house outside Berlin', 'widePhoto') +
    [0, 1]
      .map((n) =>
        bookLine(
          'person:' + n,
          portraitOrder[n + 1],
          familyNames[n][familyStage(n)],
          !journal.film && journal.person === n,
          portrait(n + 1),
        ),
      )
      .join('') +
    bookLine(
      'bookFilms',
      'Memory album',
      keptPhotos().length + ' / 9 photos · ' + S.story.films.length + ' scenes',
      journal.film,
      '<b>▷</b>',
    )
  );
}
function familyLeaf() {
  const n = journal.person,
    who = portraitOrder[n + 1],
    state = familyStage(n),
    t = S.story;
  if (journal.film) return memoryAlbum();
  const q = sideStories.find((q) => q.ally === 5 + n);
  const events = n
    ? ['drawing', 'model', 'bridge', 'fritz', 'evidence', 'letterroom', 'letter', 'father', 'future']
    : ['informant', 'pearl', 'birthday', 'promise', 'rain', 'evac'];
  const replies = [...campaign.flatMap((q) => q.steps), ...Object.values(interiors).flatMap((r) => r.tasks)];
  const answers = events.flatMap((choice) => {
    const step = replies.find((s) => s.choice === choice);
    return step && Object.hasOwn(t.choices, choice) ? [step.answers[t.choices[choice]]] : [];
  });
  return [
    `<div class="leafIntro">${photo(n + 1, n ? 'Dad' : 'Mama')}<small>FAMILY &nbsp; · &nbsp; ${n ? 'ENGINEER' : 'NURSE'}</small>
    <h2>${who}</h2><h3>${familyNames[n][state]}</h3><p>${familyWords[n][state]}</p></div>
    ${
      answers.length
        ? `<h3>What I chose</h3>${answers.map((answer) => `<p class="written">“${answer}”</p>`).join('')}`
        : ''
    }
    ${!n && t.films.includes('letter') ? `<div class="evidence"><small>MARTA’S LETTER</small><p class="written">My little Nyx,<br>Your father says I shouldn’t write to you anymore. He believes you have made your choice.<br>I still leave the porch light on.<br>Wherever you are, please be safe.<br>Love, Mama.</p></div>` : ''}
    <div class="bookReward"><small>PERSONAL QUEST</small><p>${q.title} · ${sideFinished(q.id) ? 'Complete' : available('s' + q.id) ? 'Available' : 'After ' + campaign[offeredAt(q)].title}</p></div>
    ${conversationNotes(n + 5)}`,
    btn('bookSide:' + q.id, 'Personal quest', 'primary') + btn('bookFilms', 'Memory album'),
  ];
}
const helperTitles = [
  'Commander',
  'Medic',
  'Engineer',
  'Scout',
  'Infiltrator',
  'Head nurse',
  'Railway engineer',
];
const helperField = [
  'Marks enemy patrols and directs precision strikes.',
  'Treats injured civilians and keeps a medkit for the weakest scout.',
  'Works the second half of a generator and breaks shields.',
  'Fits through windows and follows up a strike at close range.',
  'Reads the guard schedule and buys time under a searchlight.',
  'Runs a mobile field hospital and organises evacuations.',
  'Works the points and interrupts hostile machinery.',
];
const helperRoad = [
  'I thought we were losing two scouts on a private errand. Half the camp came here because of it.',
  'Your mother sews a tiny lamp on her dressings. Tonight I sewed my first one.',
  'I still line my tools up the way your dad taught me. Big ones nearest the door.',
  'I don’t know if I’d be able to forgive them. I know I’m coming with you.',
  'My little brother thinks I was in a band. I might tell him the truth this time.',
  'A woman I treated in the ward brought us her wedding china. We use the saucers for pills.',
  'Would you mind holding the lamp? My hands aren’t quite steady yet.',
];
const personalQuest = (n) => sideStories.find((q) => q.ally === n);
const availableFriend = (n) =>
  mainFinished(allyGates[n]) || n === 0 || (n < 3 && S.camps.length > 0) || (n >= 5 && gameWon());
const companyRank = (n) => S.story.company[n] || 0;
const companyCost = (n) => [18, 36, 54][companyRank(n)];
function companionIndex() {
  return friendNames
    .map((nm, i) =>
      bookLine(
        'person:' + i,
        nm,
        helperTitles[i] + '  ·  ' + (S.ally === i ? 'On patrol' : availableFriend(i) ? 'Available' : 'Later'),
        journal.person === i,
        portrait(nm),
      ),
    )
    .join('');
}
function companionLeaf() {
  const n = journal.person,
    q = personalQuest(n),
    name = friendNames[n],
    ready = availableFriend(n),
    rank = companyRank(n);
  const title = !ready
    ? 'Not yet at camp'
    : sideFinished(q.id)
      ? 'Confidant'
      : rank
        ? 'Trusted friend'
        : 'On your side';
  return [
    `<div class="leafIntro">${photo(portraitOrder.indexOf(name), name)}<small>${helperTitles[n].toUpperCase()} &nbsp; · &nbsp; ${title.toUpperCase()}</small>
    <h2>${name}</h2><p>${helperField[n]}</p></div><p class="written">${ready ? '“' + companionRemark(n) + '”' : 'Joins after “' + campaign[allyGates[n]].title + '”.'}</p>
    <h3>Field training</h3><ol class="bookList">${['Stronger assistance', 'Quicker response', 'Signature technique · ' + ['Double signal', 'Group dressing', 'Arc welder', 'Twin strike', 'Diversion', 'Triage', 'Blackout'][n]].map((s, i) => `<li class="${rank > i ? 'complete' : i === rank ? 'current' : ''}"><b>${rank > i ? '✓' : '○'}</b>${s}</li>`).join('')}</ol>
    <div class="bookReward"><small>PERSONAL QUEST</small><p>${sideFinished(q.id) ? '✓ ' : ''}${q.title} · ${q.reward}</p></div>
    ${conversationNotes(n)}`,
    btn('bookSide:' + q.id, 'Personal quest', 'primary') +
      btn(
        'trainAlly:' + n,
        rank === 3 ? 'Fully trained' : 'Train · ' + companyCost(n) + ' crowns',
        '',
        !ready || rank === 3 || S.coins < companyCost(n),
      ) +
      btn(
        'joinAlly:' + n,
        n === 3 && mate() ? 'Player 2' : S.ally === n ? 'In squad' : 'Invite to squad',
        '',
        !ready ||
          S.ally === n ||
          !!defense ||
          !!chamber ||
          !!operation ||
          !!activeBoss() ||
          (n === 3 && mate()),
      ),
  ];
}
function companionRemark(n) {
  if (sideFinished(personalQuest(n).id)) return personalQuest(n).after;
  if (gameWon())
    return [
      'Tomorrow we count beds instead of bullets.',
      'Someone brought a violin into the ward.',
      'I’m fixing the milk cart. No deadline.',
      'Leave the motorcycle to me. I mean it.',
      'I’m going to teach my brother the trumpet.',
      'Come by the kitchen. I’m making enough for everyone.',
      'I brought the old blueprints for the school. We can start tomorrow.',
    ][n];
  if (n === 3 && !mainFinished(8))
    return 'If you’re going after that train, you’d better have a second pair of paws.';
  if (n === 2 && !mainFinished(11)) return 'I can fix a radio in my sleep. I’ve had to.';
  if (n === 1 && !mainFinished(10))
    return 'I keep seeing the same neat row of stitches. Someone’s helping us.';
  if (n === 0 && !mainFinished(5))
    return 'A place to sleep first. We’ll look at that timetable in the morning.';
  return helperRoad[n];
}
function restorationLeaf(r) {
  const locals = sideStories.filter((q) => q.r === r && sideFinished(q.id)),
    b = bosses[r];
  return [
    regionalPlate(r, 'REGIONAL RESTORATION') +
      `<h2>${restoration(r)}% restored</h2>
    <div class="railProgress"><i style="width:${restoration(r)}%"></i></div>
    <p>${S.dead.includes(r) ? 'Liberated · the resistance is raising its flags.' : b.name + ' still holds ' + b.site + '.'} &nbsp; · &nbsp; ${locals.length}/7 local stories</p>
    <h3>News from the district</h3>
    ${locals.map((q) => `<div class="evidence"><small>${q.who} &nbsp; · &nbsp; ${q.reward}</small><p>${q.after}</p></div>`).join('') || '<p>Help residents restore workshops and reopen shops. Rescue families, secure the camp and confront the commanders.</p>'}
    <p>Threat ${threatLabel(r)} &nbsp; · &nbsp; ${towns.filter((v) => v.r === r && S.seen.includes(v.code)).length} towns visited &nbsp; · &nbsp; ${S.kills[r]} patrol guards defeated</p>`,
    btn('bookSide:' + 7 * r, 'Local quests', 'primary') +
      btn('camp:' + r, 'Find camp') +
      btn('bookBoss:' + r, 'Bounties'),
  ];
}
function bookContent() {
  const n = journal.tab;
  if (n === 0) return [mainIndex(), ...questLeaf(questSeed('main'), true)];
  if (n === 1)
    return [sideIndex(), ...questLeaf(sideStories[journal.side], false, sideFinished(journal.side))];
  if (n === 2) return [familyIndex(), ...familyLeaf()];
  if (n === 3) return [companionIndex(), ...companionLeaf()];
  if (n === 4)
    return [
      zones
        .map((z) =>
          bookLine(
            'bookPlace:' + z.r,
            z.name,
            restoration(z.r) + '% restored · ' + (S.dead.includes(z.r) ? 'Liberated' : 'Occupied'),
            journal.region === z.r,
            '<b>⚑</b>',
          ),
        )
        .join(''),
      ...restorationLeaf(journal.region),
    ];
  if (n === 5) return bountyBook();
  const key = journal.archive,
    main = key[0] === 'c';
  return [
    completedIndex(),
    ...questLeaf(key ? (main ? campaign : sideStories)[+key.slice(1)] : null, main, true),
  ];
}
function questJournal() {
  const [index, leaf, buttons] = bookContent();
  return `<div class="binding">
    <nav class="bookNav">${bookTabs.map((name, i) => tab('bookTab', i, name, journal.tab)).join('')}</nav>
    <div class="leaves"><section class="scroll bookIndex">${index}</section>
    <div class="bookPage"><article class="scroll leafBody">${leaf}</article>
    <div class="bookFeet">${buttons}</div></div></div></div>`;
}

function journalAction(op, arg) {
  const n = Number(arg);
  switch (op) {
    case 'bookTab':
      openJournalTab(n);
      break;
    case 'region':
      if (journal.tab === 1) openJournalTab(1, n * 7);
      else if (journal.tab === 5) {
        pageRegion = n;
        openJournalTab(5, n);
      } else return false;
      break;
    case 'bookPlace':
      journal.region = n;
      break;
    case 'bookBoss':
      pageRegion = (bosses[n] || keepers.find((k) => k.id === n)).r;
      openJournalTab(5, n);
      break;
    case 'lead':
      mark(fieldEvidence(bosses[n]));
      return true;
    case 'rematch':
      startPractice(n);
      return true;
    case 'bookSide':
      openJournalTab(1, n);
      break;
    case 'bookFocus':
      openJournalTab(arg === 'main' ? 0 : 1, Number(arg.slice(1)));
      break;
    case 'bookTrack':
      if (pinQuest(arg, true)) {
        save();
        show('');
        toast('Tracking · ' + questSeed(arg).title);
      }
      return true;
    case 'bookPin':
      if (pinQuest(arg, false)) save();
      break;
    case 'bookMap':
      if (operation?.key !== arg && !pinQuest(arg, true)) return true;
      save();
      show('map');
      pageRegion = trackedStep(arg).r;
      refresh();
      return true;
    case 'bookEvidence':
      journal.history = !journal.history;
      break;
    case 'archive':
      openJournalTab(6, arg);
      break;
    case 'bookFilms':
      journal.film = true;
      journal.print = null;
      break;
    case 'bookPrint':
      if (!keptPhotos().includes(n)) return true;
      journal.film = true;
      journal.print = n;
      break;
    case 'bookReels':
      panel.querySelector('.movieList button')?.focus();
      return true;
    case 'filmReplay':
      if (S.story.films.includes(arg)) playMemory(arg);
      return true;
    case 'person':
      journal.person = n;
      journal.film = false;
      break;
    case 'trainAlly':
      if (availableFriend(n) && companyRank(n) < 3 && S.coins >= companyCost(n)) {
        S.coins -= companyCost(n);
        S.story.company[n] = companyRank(n) + 1;
        save();
        tone('craft');
      }
      break;
    case 'joinAlly':
      if (availableFriend(n) && !defense && !chamber && !activeBoss() && !operation) {
        if (n < 3 || friends[n]) {
          recruit(n);
          save();
        }
      }
      break;
    default:
      return false;
  }
  const top = panel.querySelector('.bookIndex')?.scrollTop;
  refresh();
  const list = panel.querySelector('.bookIndex');
  if (list && top && !['bookTab', 'region'].includes(op)) list.scrollTop = top;
  list?.querySelector('.selected')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  return true;
}

// A photograph belongs to an event. The save already contains its receipt,
// so a photo is also there on an older save with the corresponding discovery.
const photographs = [
  [
    'opening',
    'Apple season',
    'The photographer had a feather tied to his hat. I was watching it bob up and down. Mama and Dad were watching me.',
  ],
  [
    31,
    'Pearl’s family',
    '“Look at his neck. That knot is a complete disaster.” Pearl taught me how to tie it three times on the walk home.',
  ],
  [
    'letter',
    'Feet on the pegs',
    'Dad made engine noises all the way to the gate. It took me until the following summer to realise we were out of petrol.',
  ],
  [
    'lanterns',
    'After sunset',
    'Pearl kept a paw over the glass on our way down the pier. When we got to the end, there were twelve more lights.',
  ],
  [
    'hospital',
    'A night on the ward',
    'She held me so tightly that the little metal clasp of her bag left a mark on my coat. I wish it had stayed.',
  ],
  [
    1,
    'His first apprentice',
    'I asked Cinder why he keeps the bent spanner. “Your dad let me ruin the first one. The next one I had to make myself.”',
  ],
  [
    15,
    'One more verse',
    'Fritz knew all the verses. Even the one Saffron said wasn’t suitable for the kitchen. Especially that one.',
  ],
  ['lever', 'At the junction', 'Dad kept his paw on mine long after we’d made the turn. I let him.'],
  [
    'homecoming',
    'Four for supper',
    'There was an extra place at the table before anyone thought to ask Pearl. She’d already put her scarf on the chair.',
  ],
];
function keptPhotos() {
  return photographs.flatMap(([event], n) =>
    (typeof event === 'number' ? sideFinished(event) : S.story.films.includes(event)) ? [n] : [],
  );
}
function albumPrint(n) {
  const [, title] = photographs[n];
  return `<span class="memoryPrint" style="background-image:var(--album);background-position:${(n % 3) * 50}% ${floor(n / 3) * 50}%"></span><span>${title}</span>`;
}
function memoryAlbum() {
  const photos = keptPhotos(),
    films = S.story.films,
    n = journal.print,
    place = photos.indexOf(n);
  const back = btn('bookFilms', 'All photos', 'primary');
  if (place !== -1) {
    const [event, title, caption] = photographs[n];
    const prev = photos[(place + photos.length - 1) % photos.length],
      next = photos[(place + 1) % photos.length];
    return [
      `<small>MEMORY ${place + 1} OF ${photos.length} &nbsp; · &nbsp; ${(filmTitles[event] || sideStories[event].title).toUpperCase()}</small>
      <div class="framedMemory" role="img" aria-label="${title}">${albumPrint(n)}</div>
      <p class="written">${caption}</p>`,
      back +
        (photos.length > 1
          ? btn('bookPrint:' + prev, '‹ Previous') + btn('bookPrint:' + next, 'Next ›')
          : '') +
        (films.includes(event)
          ? btn('filmReplay:' + event, '▷ Replay scene')
          : btn('archive:s' + event, 'Read quest')),
    ];
  }
  const missing = photographs.findIndex((_, i) => !photos.includes(i));
  const next = photographs[missing]?.[0];
  const hint =
    missing === -1
      ? 'Every photograph is back in its place.'
      : typeof next === 'number'
        ? 'Look for “' + sideStories[next].title + '” in ' + regionNames[sideStories[next].r] + '.'
        : 'More photographs will turn up as you follow the railway.';
  return [
    `<small>${photos.length} OF 9 PHOTOGRAPHS &nbsp; · &nbsp; ${films.length} OF ${filmList.length} SCENES</small><h2>Memory album</h2>
    <div class="albumPhotos">${photos.map((i) => btn('bookPrint:' + i, albumPrint(i), 'framedMemory')).join('')}</div>
    <p class="written">${hint}</p>
    <h3>Revisit a scene</h3><div class="movieList">${
      Object.keys(filmTitles)
        .filter((id) => films.includes(id))
        .map((id) => btn('filmReplay:' + id, '▷ &nbsp; ' + filmTitles[id]))
        .join('') || '<p>Finish a scene to keep it here.</p>'
    }</div>`,
    btn('person:0', 'Family notes', 'primary') + (films.length ? btn('bookReels', '▷ Replay library') : ''),
  ];
}
