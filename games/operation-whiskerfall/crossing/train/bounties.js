'use strict';
// Commanders, captains and the original vault keepers use one journal index.
// A keeper rematch still belongs to its original vault challenge.
const fieldFiles = new Map();
function fieldEvidence(b) {
  if (!fieldFiles.has(b.id)) {
    const spot = workingPoint(b, 452, PI * (b.id < 9 ? 1 : 0.5));
    fieldFiles.set(b.id, { ...spot, id: b.id, r: b.r, action: 'dossier', name: 'Evidence · ' + b.name });
  }
  return fieldFiles.get(b.id);
}
function nearbyFile(p) {
  if (chamber || defense || operation || lesson() || S.story.visit) return;
  for (const b of bosses) {
    if (!b.major || dist(p, b) > 620) continue;
    const point = fieldEvidence(b);
    if (dist(p, point) < 78)
      return { ...point, title: S.dead.includes(b.id) ? 'Read the news' : 'Examine evidence' };
  }
}
function paintEvidence(q, t) {
  if (lesson()) return;
  for (const b of bosses) {
    if (
      !b.major ||
      abs(b.x - cam.x) > (W * 0.5) / cam.z + 580 ||
      abs(b.y - cam.y) > (H * 0.5) / cam.z / D + 660
    )
      continue;
    const o = fieldEvidence(b),
      x = o.x,
      y = o.y * D;
    const liberated = S.dead.includes(b.id);
    q.push({
      x,
      y: o.y,
      render: () => {
        oval(x, y, 25, 6, '#281c2457');
        c.save();
        c.translate(x, y);
        line(0, 0, 0, -64, '#533225', 6);
        pen('M-23 -52H22V-18H-23Z', '#be803f', '#53261a', 2);
        pen('M-19 -48L17 -50L20 -23L-17 -21Z', '#fff2bc', '#715631', 1);
        for (let i = 0; i < 3; i++) line(-12, -42 + i * 6, 9 - i * 2, -43 + i * 6, '#745031', 1.5);
        oval(9, -30, 4, 4, liberated ? '#29816a' : '#c84331');
        if (liberated) {
          line(-21, -6, -21, -91, '#593c27', 4);
          c.translate(-21, -91);
          c.rotate(sin(t * 2) * 0.055);
          pen('M0 0Q12 -5 23 0T47 1L38 12L48 21Q36 26 23 21T0 21Z', '#177967', '#e5b567', 1.6);
          oval(15, 10, 4, 4, '#ffda75');
        } else if (!S.story.seenBoss.includes(b.id)) brightPin(0, -64, t, '?', true, 0.55);
        c.restore();
      },
    });
  }
}
function examineFile(id) {
  const file = commanderFiles[id],
    won = S.dead.includes(id);
  if (!file) return;
  if (!S.story.seenBoss.includes(id)) {
    S.story.seenBoss.push(id);
    save();
  }
  speak(
    'Saffron',
    bosses[id].name,
    won ? file.after : file.clue,
    ['Read dossier', 'Keep walking'],
    (n) => {
      if (n === 0) showDossier(id);
    },
    { aside: won ? 'Filed at resistance headquarters' : 'Evidence added to Journal · Bounties' },
  );
}
function showDossier(id) {
  show('journal');
  pageRegion = bosses[id].r;
  openJournalTab(5, id);
  refresh();
}
function surrender(id) {
  if (!commanderFiles[id] || !S.dead.includes(id) || S.story.bosses[id] != null || operation?.rehearse)
    return;
  speak(
    'Saffron',
    bosses[id].name,
    'They want to lay down their arms. We can offer a safe escort to anyone who testifies, or put the evidence in the hands of the town council.',
    ['Accept surrender', 'Send the case to the council'],
    (n) => {
      if (S.story.bosses[id] != null) return;
      S.story.bosses[id] = n;
      save();
      tone('heal');
      toast(
        n
          ? 'Local witnesses will be heard in ' + regionNames[bosses[id].r] + '.'
          : 'Fritz will tell other units they can stand down.',
        4200,
      );
    },
    { aside: commanderFiles[id].after },
  );
}
function bountyBook() {
  const b = bosses[journal.boss] || keepers.find((k) => k.id === journal.boss) || bosses[pageRegion];
  const r = b.r,
    category = (o) => (o.keeper ? 'Vault keeper' : o.major ? 'Commander' : 'Captain');
  const group = [...bosses, ...keepers].filter((o) => o.r === r);
  const index =
    '<div class="bookRegion">' +
    atlasRegionButtons(r) +
    '</div>' +
    group
      .map((o) =>
        bookLine(
          'bookBoss:' + o.id,
          o.name,
          category(o) + (trophyWon(o) ? ' · Defeated' : ''),
          o === b,
          '<b>' + (trophyWon(o) ? '✓' : o.keeper ? '⚿' : o.major ? '◆' : '◇') + '</b>',
        ),
      )
      .join('');
  const won = trophyWon(b),
    item = items[b.keeper ? b.item : bossDrops[b.id]],
    file = commanderFiles[b.id];
  const sprite = b.keeper ? 'keeper' + b.index + '-0' : 'stance' + b.mode;
  const seen = won || S.story.seenBoss.includes(b.id);
  const notes = file
    ? seen
      ? file.clue
      : 'Look for the little noticeboard on the approach. The mark on your map will take you there.'
    : b.keeper
      ? 'Reach the vault and speak to the warden. Replays use the same entrance.'
      : 'Break the patrol line to protect the next evacuation. Watch for the red attack arcs before countering.';
  const location = b.keeper ? vaultEntrance(b.v).title : b.site === b.name ? regionNames[r] : b.site;
  const state = S.story.bosses[b.id];
  const page = `<div class="fileTop"><div>${photo(sprite, location)}</div><div>
    <small>${category(b)} &nbsp; · &nbsp; ${won ? 'DEFEATED' : 'AT LARGE'}</small><h2>${b.name}</h2>
    <p>${file?.history || (b.keeper ? 'Guards the inner vault in ' + regionNames[r] + '.' : 'An officer of the ' + regionNames[r] + ' garrison.')}</p>
    </div></div>
    <div class="evidence"><small>${file ? 'Evidence' : 'Field notes'}</small><p>${notes}</p></div>
    ${file && won ? '<p>' + file.after + '</p>' : ''}
    ${state == null ? '' : '<small>' + (state === 0 ? 'Surrender accepted · Fritz notified' : 'Case filed with the town council') + '</small>'}
    <div class="fileDrop">${icon(item.icon, '', item.hue)}<div><small>${won ? 'REWARD RECOVERED' : 'UNIQUE REWARD'}</small><h3>${item.name}</h3>
    <p>${item.info}</p></div></div>`;
  const blocked = !!(operation || defense || chamber || S.story.visit || activeBoss() || lesson() || victory);
  let actions = b.keeper
    ? btn('vaultPin:' + b.v, won ? 'Return for rematch' : 'Track vault', 'primary', blocked)
    : won
      ? btn('rematch:' + b.id, 'Replay · no loot', 'primary', blocked)
      : btn('boss:' + b.id, 'Track bounty', 'primary', blocked);
  if (file && !seen) actions += btn('lead:' + b.id, 'Track evidence', '', blocked);
  if (file && won && state == null) actions += btn('surrender:' + b.id, 'Hear surrender', '', blocked);
  if (won && S.bag.includes(item.id)) actions += btn('inspectDrop:' + item.id, 'Inspect gear');
  return [index, page, actions];
}

// A rehearsal borrows the existing combat engine in a temporary patrol.
// Save/export always see the original. Keep the same live surface enemies,
// damage, inventory, cooldowns and quests when the drill ends.
const rehearsalReady = () =>
  !operation &&
  !chamber &&
  !defense &&
  !S.story.visit &&
  !activeBoss() &&
  !lesson() &&
  !victory &&
  !P.drop &&
  squad().every((p) => p.hp > 0);
function startPractice(id) {
  const range = id === -1,
    final = id === -2,
    b = bosses[id];
  if (!rehearsalReady() || (!range && (final ? !gameWon() : !b || !S.dead.includes(id)))) return false;
  const base = range ? rangePost : final ? storySpot(4, 'square') : b;
  const memory = {
    patrol: S,
    guards: foes.slice(),
    items: props.filter((p) => p.startHP).map((p) => [p, p.hp, p.broken]),
    first: P,
    second: secondBody,
    ally: partner,
  };
  S = JSON.parse(JSON.stringify(S));
  clearScene();
  const step = { type: final ? 'general' : 'practice', r: b?.r ?? 4 };
  const op = (operation = {
    step,
    rehearse: true,
    base,
    target: base,
    memory,
    token: 'drill' + id,
    units: [],
    time: 0,
    phase: 0,
    range,
    lead: 0,
    damage: 0,
    hits: 0,
    best: 0,
    final,
  });
  S.mark = null;
  if (range) {
    S.ally = -1;
    op.target = { ...base, name: 'Target' };
  }
  Object.assign(S, final ? base : workingPoint(base, range ? 133 : 262, PI));
  muster();
  partyRest();
  for (const p of squad()) {
    p.specialAt = p.rpg.reserveAt = 0;
    motionOf(p).aim = angle(p, base);
  }
  if (final) {
    op.people = reliefPlan();
    op.medicAt = 3;
    op.allyAt = 1.4;
    beginFinal(op);
  } else {
    const f = (op.boss = spawn(base.x, base.y, step.r, range ? 'guard' : 'boss', b));
    if (range) Object.assign(f, { practice: true, range: true, rad: 23, max: 1e7, hp: 1e7 });
    else f.aggro = true;
    f.sortieTag = op.token;
    op.units.push(f);
  }
  clearTrail();
  camera(0, true);
  show('');
  toast(range ? 'Test your attacks · interact to finish' : 'Rehearsal · Pause to leave · no loot', 3800);
  return true;
}
function scoreAttack(f, n) {
  const op = operation;
  if (!op?.range || op.boss !== f) return;
  const applied = damageDealt(f, n);
  op.damage += applied;
  op.hits++;
  op.best = max(op.best, applied);
  f.hp = f.max;
  f.hurt = 0.12;
  callout(f, applied, '#ffe291');
  tone('wood');
}
function stepPractice(op, dt) {
  op.time += dt;
  if (!squad().some((p) => p.hp)) return endOperation('Practice over · supplies restored');
  if (!op.boss.hp) return endOperation('Rehearsal won · ' + round(op.time) + ' s');
  if (op.final) return advanceFinal(op, dt);
  if (op.range ? teamDistance(op.base) > 480 : !op.boss.aggro && !op.boss.returning)
    return endOperation('Practice over');
  if (op.range) {
    for (const p of squad()) {
      p.specialAt = min(p.specialAt, S.seconds + 2);
      p.rpg.reserveAt = min(p.rpg.reserveAt, S.seconds + 2);
      p.stamina = maxStamina(p);
      motionOf(p).skill = min(2, motionOf(p).skill);
    }
  }
}
function finishPractice(op) {
  clearScene();
  const m = op.memory;
  for (const [p, hp, broken] of m.items) Object.assign(p, { hp, broken });
  foes.push(...m.guards);
  // Sound, screen shake and comfort options are preferences, not drill loot.
  const { muted, shake, weather, zoom } = S;
  S = m.patrol;
  Object.assign(S, { muted, shake, weather, zoom });
  P = m.first;
  secondBody = m.second;
  partner = m.ally;
  wasRegion = region();
  camera(0, true);
  for (const p of squad()) motionOf(p).inv = max(1, motionOf(p).inv);
  if (op.range) S.story.training = min(1000000, max(S.story.training, op.best));
  if (menu === 'down') show('');
}
function endTraining() {
  const op = operation;
  if (!op?.range) return;
  endOperation();
  speak(
    'Saffron',
    'Training report',
    op.hits + ' hits   ·   ' + op.damage + ' total damage   ·   ' + op.best + ' best hit',
    ['Return to camp', 'Try again'],
    (n) => {
      if (n === 1) startPractice(-1);
    },
    {
      aside:
        'Orchard record · ' + S.story.training + ' damage. Your ammunition and supplies have been restored.',
    },
  );
  save();
}
