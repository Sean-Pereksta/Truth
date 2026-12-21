'use strict';
// Play the campaign entry and exercise its UI offline. Pass the standalone HTML
// file as argv[2] to run exactly the same checks against the exported game.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const game = path.resolve(process.argv[2] || path.join(__dirname, '../crossing.html'));
const errors = [];

async function screen(browser, phone = false) {
  const size = phone ? { width: 390, height: 844 } : { width: 1366, height: 768 };
  const page = await browser.newPage({ viewport: size, hasTouch: phone });
  await page.context().setOffline(true);
  page.on('pageerror', (err) => errors.push(err.stack));
  page.on('requestfailed', (request) => {
    if (request.resourceType() === 'media' && request.failure()?.errorText === 'net::ERR_ABORTED') return;
    errors.push([request.url().slice(0, 180), request.failure()?.errorText]);
  });
  await page.addInitScript(() => {
    // Allow the terrain worker to run normally. Drive logic on a repeatable
    // clock, independent of focus, GPU and screenshot capture speed.
    window.requestAnimationFrame = () => 1;
    window.driveTestFrames = (n = 1, d = 1 / 60) => {
      for (let i = 0; i < n; i++) frame(prev + 1000 * d);
    };
    window.pads = [];
    Object.defineProperty(navigator, 'getGamepads', { value: () => window.pads });
    window.connectCat = (index) => {
      pads[index] = {
        id: 'Xbox Wireless Controller',
        index,
        connected: true,
        mapping: 'standard',
        axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
      };
      gamepad();
    };
    window.button = (n, held, index = 0) => {
      pads[index].buttons[n] = { pressed: held, value: Number(held) };
      gamepad();
    };
    window.tapPad = (n, index = 0) => {
      button(n, true, index);
      button(n, false, index);
    };
    window.testSlot = () => {
      const restored = parseSave(localStorage.getItem(key));
      if (!restored) throw Error('Invalid save · ' + stamped('main'));
      return restored;
    };
  });
  await page.goto(pathToFileURL(game).href);
  await page.waitForFunction(() => window.ready, null, { polling: 100, timeout: 90000 });
  const run = (fn, arg) => page.evaluate(fn, arg);
  // Use the topmost visible element at the button's center. A hidden menu,
  // overlay or clipped button must fail even when its click handler works.
  const hit = async (action) => {
    const result = await run((action) => {
      const target = [...document.querySelectorAll('[data-do="' + action + '"]')].find(
        (el) => el.offsetWidth && el.offsetHeight && !el.disabled,
      );
      if (!target) throw Error('Missing action ' + action + ' in ' + menu + ' · ' + (encounter?.title || ''));
      target.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
      const { x, y, width, height } = target.getBoundingClientRect();
      const mx = x + width / 2,
        my = y + height / 2;
      const top = document.elementFromPoint(mx, my);
      if (!target.contains(top))
        throw Error('Covered action ' + action + ' in ' + menu + ' by ' + top?.outerHTML?.slice(0, 110));
      return [mx, my];
    }, action);
    if (phone) await page.touchscreen.tap(...result);
    else await page.mouse.click(...result);
  };
  const key = (code) => page.keyboard.press(code);
  return { page, run, hit, key };
}
async function enter({ run, hit }, duo = false) {
  for (const action of ['newRun', 'slot:0', 'play:' + Number(duo)]) await hit(action);
  assert.deepEqual(
    await run(() => {
      S.muted = true;
      driveTestFrames(2);
      return [S.story.visit.kind, testSlot().story.visit.phase, !!mate()];
    }),
    ['home', 0, duo],
  );
}
async function skip({ page, run }) {
  await page.keyboard.down('Escape');
  await run(() => driveTestFrames(10, 0.1));
  await page.keyboard.up('Escape');
  await run(() => driveTestFrames(2));
}
async function prologue(test) {
  const { run, key, hit } = test;
  await enter(test);
  const walk = async () => {
    await key('e');
    await run(() => {
      for (let i = 0; i < 300 && !menu && visitFX.motion[0].goal; i++) simulate(1 / 60);
      driveTestFrames();
    });
  };
  const ok = () => hit('reply:0');
  await walk();
  await ok();
  assert.ok(await run(() => encounter.board && !encounter.board.solved));
  for (let i = 0; i < 3; i++) {
    await hit('rotate:1');
    await hit('rotate:5');
  }
  assert.ok(await run(() => encounter.board.solved));
  await ok();
  await ok();
  await walk();
  await ok();
  for (let j = 0; j < 3; j++) await walk();
  assert.equal(await run(() => testSlot().story.visit.phase), 3);
  await ok();
  await walk();
  await ok();
  await run(() => {
    for (let i = 0; i < 1500 && !menu; i++) {
      if (i % 5 === 0) act('goVisit');
      simulate(1 / 60);
    }
    driveTestFrames();
  });
  assert.equal(await run(() => S.story.visit.phase), 5);
  await ok();
  await walk();
  await walk();
  await ok();
  assert.ok(await run(() => encounter.feedback && S.story.visit.phase === 6));
  await hit('reply:1');
  await walk();
  assert.deepEqual(await run(() => [menu, filmRun.id, filmRun.auto]), ['cinema', 'opening', true]);
  await key('p');
  assert.ok(
    await run(() => {
      const t = filmRun.elapsed;
      driveTestFrames(3, 0.1);
      return t === filmRun.elapsed && filmRun.paused;
    }),
  );
  await key('p');
  await key('t');
  await key('r');
  await key('Space');
  assert.deepEqual(await run(() => [filmRun.index, filmRun.speed, filmRun.auto]), [1, 1.4, false]);
  await key('h');
  assert.ok(await run(() => filmRun.history));
  await key('h');
  await key('t');
  await skip(test);
  assert.deepEqual(await run(() => [menu, S.story.visit, S.story.chapter, testSlot().story.films]), [
    '',
    null,
    1,
    ['opening'],
  ]);
  await key('e');
  assert.equal(await run(() => filmRun.id), 'letter');
  await skip(test);
  assert.ok(await run(() => mustAnswer(filmRun)));
  await key('ArrowRight');
  await key('Space');
  assert.deepEqual(
    await run(() => {
      driveTestFrames(3);
      return [menu, S.story.step, testSlot().story.choices.confide];
    }),
    ['', 1, 1],
  );
  console.log('PASS · Motorcycle, apples, race, supper, cinema controls, mandatory choice and save');
}

async function journalAndRoute({ run, key, hit }) {
  await key('j');
  assert.deepEqual(
    await run(() => [...document.querySelectorAll('.mainTabs button')].map((e) => e.textContent.trim())),
    ['Level', 'Items', 'Journal'],
  );
  await hit('togglePaws');
  assert.equal(await run(() => testSlot().story.paws), false);
  await hit('togglePaws');
  await hit('bookTab:1');
  for (const i of [28, 29]) {
    await hit('bookSide:' + i);
    await hit('bookPin:s' + i);
  }
  assert.deepEqual(await run(() => testSlot().story.pins), ['s28', 's29']);
  await hit('bookTab:0');
  await hit('bookMap:main');
  await hit('mapFocus');
  assert.ok(await run(() => menu === 'map' && localAtlas && !!$('atlas') && currentTrail?.path.length > 0));
  await hit('atlasStreets');
  assert.ok(await run(() => streetRegion && !localAtlas));
  await hit('atlasWorld');
  await hit('focusQuest:s28');
  assert.deepEqual(await run(() => [testSlot().story.main, S.story.pins]), ['s28', ['main', 's29']]);
  await key('m');
  await hit('focusQuest:main');
  assert.deepEqual(await run(() => testSlot().story.pins), ['s28', 's29']);
  assert.ok(
    await run(() => {
      driveTestFrames(6);
      return !menu && S.story.paws && !!fieldGoal() && S.story.main === 'main';
    }),
  );
  await key('j');
  await hit('bookTab:2');
  await hit('bookFilms');
  assert.ok(await run(() => keptPhotos().length >= 1));
  const first = await run(() => keptPhotos()[0]);
  await hit('bookPrint:' + first);
  await hit('bookFilms');
  const before = await run(() => [S.rpg.xp, S.coins, S.story.choices, S.story.step, S.story.films]);
  await hit('filmReplay:letter');
  assert.ok(
    await run(() => {
      connectCat(0);
      tapPad(9);
      const paused = filmRun.paused;
      tapPad(9);
      tapPad(8);
      const history = filmRun.history;
      tapPad(8);
      tapPad(3);
      tapPad(0);
      const changed = !filmRun.auto && filmRun.index === 1;
      button(1, true);
      driveTestFrames(10, 0.1);
      button(1, false);
      return paused && history && changed && menu === 'journal' && !filmRun;
    }),
  );
  assert.deepEqual(
    await run(() => [S.rpg.xp, S.coins, S.story.choices, S.story.step, S.story.films]),
    before,
  );
  await run(() => {
    window.pads = [];
    gamepad();
  });
  await key('Escape');
  console.log('PASS · Journal, two side pins, golden paws, street and route views, album, gamepad replay');
}

async function loadouts({ run, key, hit }) {
  await key('F2');
  assert.deepEqual(
    await run(() => {
      driveTestFrames(3);
      return [
        uniqueGear(testSlot()),
        new Set(squad().flatMap((p) => p.load)).size,
        ...squad().map((p) => allOrders.filter((a) => !canOrder(a, p)).length),
      ];
    }),
    [true, 4, 31, 31],
  );
  await key('i');
  assert.deepEqual(
    await run(() => [...panel.querySelectorAll('.slotTabs button')].map((e) => e.textContent.trim())),
    ['Ranged', 'Melee', 'Armor', 'Caps', 'Boots', 'Trinkets', 'Gadgets', 'Supplies', 'Collection'],
  );
  await hit('category:Ranged');
  await hit('pick:field_pistol');
  assert.ok(await run(() => panel.querySelector('.ownership')?.innerText.includes('Pearl')));
  await hit('trade:1');
  assert.deepEqual(await run(() => [S.load[1], mate().load[0], uniqueGear(testSlot())]), [
    'field_pistol',
    'woodland_carbine',
    true,
  ]);
  await hit('otherScout');
  assert.ok(await run(() => currentScout() === mate() && menu === 'bag'));
  await hit('category:Armor');
  await hit('pick:armor_0');
  await hit('trade');
  assert.ok(await run(() => mate().kit.armor === 'armor_0' && !S.kit.armor && uniqueGear(testSlot())));
  await key('Escape');
  // Stand in for several quest rewards. All spending, slot changes and
  // casting go through actual menu, keyboard and gamepad actions.
  await run(() => {
    for (const p of squad()) giveXP(p, xpFloor(6) - p.rpg.xp);
    driveTestFrames(3);
  });
  await hit('profile1');
  await hit('raise:vitality');
  await hit('study:1');
  await hit('raise:guard');
  await hit('study:2');
  assert.equal(await run(() => panel.querySelectorAll('.orderTile.sealed').length), 31);
  await hit('order:guardian');
  assert.ok(await run(() => panel.querySelector('[data-do="master"]').disabled));
  await hit('order:thunderpaw');
  await hit('master');
  await hit('master');
  await hit('reserve:thunderpaw');
  await hit('order:medic_drop');
  await hit('master');
  assert.deepEqual(
    await run(() => {
      const p = testSlot().second;
      return [
        p.rpg.attributes.vitality,
        p.rpg.skills.guard,
        p.special,
        p.rpg.reserve,
        orderRank(p, 'medic_drop'),
        orderRank(p, 'thunderpaw'),
        unspent(p).mastery,
        unspent(S).mastery,
      ];
    }),
    [1, 1, 'medic_drop', 'thunderpaw', 2, 2, 0, 3],
  );
  await hit('otherScout');
  await hit('order:shockwave');
  await hit('master');
  await hit('assign:shockwave');
  await hit('order:airstrike');
  await hit('reserve:airstrike');
  await key('Escape');
  for (const code of ['v', 'o', 'c', 'l']) {
    await key(code);
    await run(() => driveTestFrames(4));
  }
  assert.ok(await run(() => squad().every((p) => chargeReserve(p) > 0 && chargeLeft(p) > 0)));
  await key('F4');
  assert.deepEqual(await run(() => [menu, playerMenu]), ['growth', 1]);
  await key('Escape');
  await key('F2');
  await key('F2');
  assert.ok(await run(() => orderRank(mate(), 'thunderpaw') === 2 && uniqueGear(testSlot())));
  console.log(
    'PASS · Distinct weapons, armor trade, attributes, skills, paid ability ranks and four live cooldowns',
  );
}

async function touchJourney(test) {
  const { hit, run, page } = test;
  await enter(test, true);
  assert.deepEqual(await run(() => [S.bag.filter((id) => isArm(items[id])).length, uniqueGear(testSlot())]), [
    4,
    true,
  ]);
  await hit('toggleWalker');
  await run(() => driveTestFrames());
  await hit('goVisit');
  assert.ok(
    await run(() => {
      const x = S.story.visit.players[1].x;
      for (let i = 0; i < 440 && !menu; i++) simulate(1 / 60);
      driveTestFrames();
      return S.story.visit.players[1].x !== x && menu === 'encounter' && encounter.who === 'Otto';
    }),
  );
  await hit('reply:0');
  for (let tries = 0; tries < 10 && (await run(() => !encounter.board.solved)); tries++)
    await hit('hintWire');
  await hit('reply:0');
  await hit('reply:0');
  await run(() => {
    setVisitPhase(S.story.visit, 7, [608, 715]);
    launchFilm('opening', 'visit');
    driveTestFrames(2);
  });
  await hit('filmPause');
  await hit('filmPause');
  await hit('filmAuto');
  await hit('filmSpeed');
  await page.touchscreen.tap(183, 400);
  assert.deepEqual(await run(() => [filmRun.index, filmRun.auto, filmRun.speed]), [1, false, 1.4]);
  const hold = async () => {
    const r = await page.locator('.skipHold').boundingBox();
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: r.x + r.width / 2, y: r.y + r.height / 2 }],
    });
    await run(() => driveTestFrames(10, 0.1));
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await session.detach();
    await run(() => driveTestFrames(2));
  };
  await hold();
  assert.deepEqual(await run(() => [S.story.chapter, menu]), [1, '']);
  await hit('use');
  await hold();
  await hit('filmChoice:0');
  assert.equal(
    await run(() => {
      driveTestFrames(2);
      return testSlot().story.choices.confide;
    }),
    0,
  );
  await hit('profile1');
  await hit('study:2');
  await hit('order:airstrike');
  assert.ok(await run(() => playerMenu === 1 && panel.querySelectorAll('.sealed').length >= 31));
  await hit('bag');
  await hit('category:Trinkets');
  await hit('journal');
  await hit('bookTab:2');
  await hit('person:1');
  await page.setViewportSize({ width: 844, height: 390 });
  await run(() => driveTestFrames(2));
  await hit('bookTab:0');
  await hit('bookMap:main');
  await hit('mapFocus');
  await hit('close');
  assert.ok(
    await run(() => {
      driveTestFrames();
      return !!mate() && !menu && uniqueGear(testSlot());
    }),
  );
  console.log(
    'PASS · Portrait and landscape touch, Pearl’s interaction, scene tap and hold, both menu levels',
  );
}

async function returnToCamp({ run, hit }, touch = false) {
  await run(() => {
    const d = newPatrol();
    d.orchard = null;
    d.muted = true;
    d.story.chapter = 31;
    d.story.films = filmList.slice();
    d.dead = zones.map((z) => z.r);
    d.story.choices = { pearl: 0, rain: 0, future: 1 };
    d.missions = [31];
    startState(d, true);
    playerMenu = 1;
    show('camp', 0);
    driveTestFrames(4);
  });
  await hit('fireTalk:5');
  await run(() => driveTestFrames(5));
  assert.equal(await run(() => encounter.campScene.m.id), 'supper');
  await hit('close');
  assert.deepEqual(await run(() => [menu, pendingMoment(5).id, playerMenu]), ['camp', 'supper', 1]);
  await hit('fireTalk:5');
  await hit('reply:1');
  assert.deepEqual(
    await run(() => [
      encounter.campScene.answer,
      testSlot().story.conversations.supper,
      S.story.meals > S.seconds,
    ]),
    [1, 1, true],
  );
  await hit('reply:0');
  await hit('facility:9');
  await hit('fireTalk:0');
  assert.equal(
    await run(() => {
      driveTestFrames(8);
      return encounter.campScene.listener;
    }),
    'Pearl',
  );
  await hit('reply:0');
  await hit('reply:0');
  await hit('facility:0');
  await hit('houseBook:2');
  assert(await run(() => panel.innerText.includes('Extra cinnamon, please.')));
  await hit('bookFilms');
  const snapshot = await run(() => JSON.stringify(testSlot()));
  await hit('filmReplay:homecoming');
  assert.deepEqual(
    await run(() => {
      const f = filmRun;
      driveTestFrames(8, 0.1);
      const picture = filmBeat(f).picture;
      const actions = [];
      for (const a of ['read', 'arrive', 'stool', 'hands', 'crash', 'sunset', 'credits']) {
        f.index = f.beats.findIndex((b) => b.action === a);
        enterBeat(f);
        f.elapsed = f.duration * 0.65;
        driveTestFrames(3);
        actions.push(filmBeat(f).action);
      }
      skipFilm(f);
      return [picture, actions, menu];
    }),
    [1, ['read', 'arrive', 'stool', 'hands', 'crash', 'sunset', 'credits'], 'journal'],
  );
  assert.equal(await run(() => JSON.stringify(testSlot())), snapshot);
  console.log(
    'PASS · ' +
      (touch ? 'Touch' : 'Desktop') +
      ' camp conversations, second scout, journal and personalized dinner replay',
  );
}

async function workbench({ run, hit }) {
  await run(() => {
    const d = newPatrol();
    d.orchard = null;
    d.muted = true;
    d.story.chapter = 8;
    d.scrap = 190;
    d.parts.fill(40);
    d.rpg.xp = xpFloor(9);
    startState(d, true);
    increaseBuild(mate(), 'attributes', 'precision', 4);
    show('forge');
    driveTestFrames(2);
  });
  await hit('pick:woodland_carbine');
  await hit('upgrade:9');
  await hit('upgrade:10');
  assert.deepEqual(
    await run(() => [
      testSlot().rank.woodland_carbine,
      panel.querySelector('.benchHero p').textContent.includes('21.85'),
    ]),
    [20, true],
  );
  await hit('otherScout');
  // A 17-damage carbine at level 20, four points of Precision and Pearl's
  // Acorn Charm give 17 × 1.285 × 1.06 × 1.13 = 26.17 after rounding.
  assert.deepEqual(
    await run(() => [
      menu,
      focusItem,
      currentScout() === mate(),
      panel.querySelector('.benchHero p').textContent.includes('26.17'),
    ]),
    ['forge', 'woodland_carbine', true, true],
  );
  await hit('armPerk:20-0');
  await hit('upgrade:10');
  await hit('upgrade:10');
  await hit('armPerk:40-1');
  await hit('upgrade:10');
  await hit('favorite');
  assert.deepEqual(
    await run(() => {
      driveTestFrames(2);
      const s = testSlot(),
        id = 'woodland_carbine',
        spent = s.workbench[id];
      return [
        s.rank[id],
        spent[20],
        spent[40],
        spent.scrap,
        spent.parts,
        s.fav.includes(id),
        canScrap(items[id]),
        panel.querySelectorAll('.benchTrack .reached').length,
        !!panel.querySelector('.costRow'),
        s.load[1],
        s.second.load[0],
      ];
    }),
    [50, 0, 1, 129, 16, true, false, 5, false, 'woodland_carbine', 'field_pistol'],
  );
  await hit('close');
  console.log('PASS · Workbench preview, scout switch, permanent perks, material spending and level 50');
}

// Start just outside the door, then take the same route as a player.
async function interiorsAndPuzzles({ run, key, hit }, touch = false) {
  const frames = () => run(() => driveTestFrames(2));
  const enterDoor = async (chapter, step) => {
    await run(
      ({ chapter, step }) => {
        const d = newPatrol();
        d.orchard = null;
        d.muted = true;
        d.story.chapter = chapter;
        d.story.step = step;
        startState(d, true);
        const { x, y } = locateQuest('main');
        for (const p of squad()) Object.assign(p, { x, y });
        camera(0, true);
        driveTestFrames(2);
      },
      { chapter, step },
    );
    if (touch) await hit('use');
    else await key('e');
    await frames();
    assert.deepEqual(await run(() => [S.story.visit?.kind, testSlot().story.visit?.token]), [
      'room',
      'c' + chapter + '.' + step,
    ]);
  };
  const walk = async () => {
    await frames();
    if (touch) await hit(await run(() => $('visitHUD').querySelector('.episodeTask button').dataset.do));
    else await key('e');
    assert.equal(
      await run(() => {
        for (let i = 0; i < 480 && !menu; i++) simulate(1 / 60);
        driveTestFrames(2);
        return menu;
      }),
      'encounter',
    );
  };
  const reply = () => hit('reply:0');
  await enterDoor(1, 3);
  if (touch) await hit('toggleWalker');
  await walk();
  assert.equal(await run(() => encounter.who), 'Cinder');
  await reply();
  await frames();
  await hit('pause');
  await hit('exitRoom');
  await frames();
  assert.deepEqual(await run(() => [S.story.visit, testSlot().story.rooms['c1.3']]), [null, 1]);
  if (touch) await hit('use');
  else await key('e');
  assert.equal(await run(() => S.story.visit.phase), 1);
  await walk();
  await reply();
  await walk();
  await reply();
  assert.ok(await run(() => encounter.feedback && encounter.sheet.kind === 'rail'));
  await hit('turnout:2');
  await hit('boardReset');
  await hit('turnout:0');
  await hit('turnout:1');
  assert.ok(await run(() => worksheetDone(encounter.sheet)));
  await reply();
  await walk();
  await reply();
  await walk();
  await reply();
  assert.deepEqual(await run(() => [testSlot().story.visit, stamped('main'), !!S.story.rooms['c1.3']]), [
    null,
    'c1.4',
    false,
  ]);
  await enterDoor(8, 0);
  await walk();
  await reply();
  await walk();
  await reply();
  await walk();
  assert.equal(await run(() => encounter.sheet.kind), 'sort');
  await hit('filePick:0');
  await hit('shelfPick:1');
  await reply();
  assert.ok(await run(() => !!panel.querySelector('.shelfPick.wrong')));
  for (const i of [2, 1, 0]) {
    await hit('filePick:' + i);
    await hit('shelfPick:' + i);
  }
  await reply();
  assert.deepEqual(await run(() => [menu, testSlot().story.rooms['c8.0']]), ['', 3]);
  console.log(
    'PASS · ' +
      (touch ? 'Touch' : 'Desktop') +
      ' room entrance, live dialogue, exit and resume, railway switches and letter sorting',
  );
}

async function berlinFinal(test, touch = false) {
  const { run, key, hit } = test;
  const use = () => (touch ? hit('use') : key('e'));
  const pair = !touch;
  assert.deepEqual(
    await run((pair) => {
      window.pads = [];
      const d = newPatrol();
      d.muted = true;
      d.orchard = null;
      d.story.chapter = pair ? 29 : 6;
      d.story.step = pair ? 3 : 0;
      d.story.pins = ['s28', 's29'];
      d.rpg.xp = xpFloor(32);
      d.hp = life(d);
      d.dead = [4, 3, 6, 1, 2, 0, 7, 5, 10, 13];
      startState(d, pair);
      const f = foes.find((f) => f.boss?.id === 8);
      const wasReady = generalReady() || fieldMarkers(4).some((o) => o.final);
      Object.assign(S, groundPoint(f));
      muster();
      camera(0, true);
      hit(f, 1e6, 0, 1, true, S);
      driveTestFrames(16, 0.1);
      return [
        wasReady,
        menu,
        generalReady(),
        testSlot().dead.includes(8),
        fieldMarkers(4).filter((o) => o.final).length,
      ];
    }, pair),
    [false, 'prize', true, true, 1],
  );
  await hit('trackGeneral');
  const start = await run(() => {
    if (fieldGoal().name !== generalName) throw Error('missing final destination');
    Object.assign(S, { x: -21, y: 54 });
    muster();
    camera(0, true);
    driveTestFrames(2);
    return S.rpg.xp;
  });
  await use();
  await hit('reply:1');
  assert.equal(
    await run(() => {
      driveTestFrames(2);
      return generalReady() && !operation && !menu;
    }),
    true,
  );
  await use();
  await hit('reply:0');
  assert.deepEqual(
    await run(() => {
      for (let i = 0; i < 6; i++) {
        for (let j = 0; j < 6; ++j) driveTestFrames(1, 0.093);
        if (i < 5) advanceFilm(filmRun);
      }
      return [filmRun.id, filmBeat(filmRun).action];
    }),
    ['general', 'flash'],
  );
  await skip(test);
  assert.deepEqual(
    await run(() => {
      driveTestFrames(3);
      if (
        !Object.keys(officerSheets).every((k) => {
          const image = art[k === 'pose' ? 'whiskers' : 'whiskers-' + k];
          return image.naturalWidth === image.naturalHeight * (k === 'march' ? 2 : 1.5);
        })
      )
        throw Error('incomplete General sprite sheet');
      show('journal');
      const tab = journal.tab;
      show('');
      return [
        operation.key,
        tab,
        operation.boss.max,
        document.getElementById('boss').classList.contains('shielded'),
      ];
    }),
    [pair ? 'main' : 'showdown', 0, pair ? 67332 : 36200, true],
  );
  for (const phase of [1, 2, 3]) {
    assert.deepEqual(
      await run((phase) => {
        const op = operation,
          b = op.boss;
        if (op.phase !== phase || !op.relay) throw Error('missing relay ' + phase);
        for (const p of squad()) motionOf(p).inv = 8;
        const hp = b.hp;
        hit(b, 1e6, 0, 1, true, S);
        op.rounds = 0;
        op.timer = barrageWind(op.phase) + 0.03;
        const airborne = new Set(hazards);
        driveTestFrames(4, 0.05);
        const targets = op.targets.length;
        const active = hazards.filter((h) => h.source === b && !airborne.has(h)).length;
        const warn = officerFrame(op, S.seconds)[0];
        for (let i = 0; i < 70 && op.targets.length; i++) driveTestFrames(1);
        const fired = bullets.filter((s) => s.source === b).length;
        if (!fired || op.reach.length !== targets) throw Error('missing salvo ' + phase);
        Object.assign(S, groundPoint(op.relay));
        muster();
        camera(0, true);
        driveTestFrames(2);
        return [b.hp === hp, targets, active, warn, sitesNear()?.title];
      }, phase),
      [true, 3 + 2 * phase, (pair ? 2 : 1) * (phase - 1), 'order', 'Shut down relay'],
    );
    await use();
    assert.equal(
      await run(() => {
        driveTestFrames(5, 0.05);
        return (
          !operation.relay &&
          !document.getElementById('boss').classList.contains('shielded') &&
          officerFrame(operation, S.seconds)[0] === 'stagger'
        );
      }),
      true,
    );
    await run(() => {
      hit(operation.boss, 1e6, 0, 1, true, S);
      driveTestFrames(2);
    });
  }
  const win = await run(() => {
    const d = testSlot();
    const film = filmRun.id;
    for (let i = 0; i < filmRun.beats.length; i++) {
      driveTestFrames(14, 0.1);
      if (i + 1 < filmRun.beats.length) advanceFilm(filmRun);
    }
    return [
      film,
      filmBeat(filmRun).action,
      gameWon(d),
      d.rpg.xp,
      d.second?.rpg.xp ?? null,
      d.story.pins,
      stamped('main', d),
      familyStage(0, d),
      familyStage(1, d),
    ];
  });
  assert.deepEqual(win, [
    'reunion',
    'victory',
    true,
    start + 4900,
    pair ? start + 4900 : null,
    ['s28', 's29'],
    pair ? 'c29.5' : 'c6.0',
    4,
    4,
  ]);
  await skip(test);
  await run(() => {
    const d = testSlot();
    startState(d);
    driveTestFrames(2);
    show('map');
  });
  await hit('atlasTab:Threats');
  await hit('rematch:-2');
  assert.deepEqual(
    await run(() => {
      driveTestFrames(3);
      const result = [operation?.rehearse, operation?.phase, testSlot().rpg.xp];
      endOperation();
      driveTestFrames(2);
      return [...result, S.rpg.xp, generalReady()];
    }),
    [true, 1, start + 4900, start + 4900, false],
  );
  console.log(
    'PASS · ' +
      (touch ? 'touch' : 'paired') +
      ' liberation, final film, shield, three volleys, relay actions, victory save and replay',
  );
}

async function vaultStairs({ run, page }) {
  for (const pair of [false, true]) {
    await run((paired) => {
      window.pads = [];
      const d = newPatrol();
      d.orchard = null;
      d.story.chapter = 18;
      d.ally = 0;
      d.dead = zones.map((z) => z.r);
      d.muted = true;
      startState(d, paired);
      window.crossDoor = (o) => {
        Object.assign(S, { x: o.x, y: o.y + 40 });
        muster();
        driveTestFrames(1);
        if (sitesNear() !== o) throw Error('Door not available on floor ' + chamber.depth);
        interact();
      };
      window.winFloor = () => {
        hit(foes.find((f) => f.elite) || chamber.guardian, 1e7, 0, 0, true);
        driveTestFrames(15, 0.1);
        if (menu !== 'prize' || !chamber.won)
          throw Error('Missing reward on ' + chamber.v + '/' + chamber.depth);
      };
    }, pair);
    for (let v = 0; v < 18; v++) {
      await run((n) => {
        enterDepth(n);
        for (let i = 0; i < 2; i++) {
          driveTestFrames(2);
          if (chamber.depth !== i || chamber.simple) throw Error('Wrong or missing floor');
          winFloor();
          if (!i) {
            show('');
            crossDoor(chamber.door);
          }
        }
      }, v);
      // Exercise both a prepainted third floor and immediate dismissal,
      // before the idle job has had an opportunity to finish.
      if (v === 0)
        await page.waitForFunction(() => !!nextFloor?.layer, null, { polling: 50, timeout: 12000 });
      const passed = await run((n) => {
        const old = chamber.floor,
          prepared = nextFloor?.layer;
        show('');
        crossDoor(chamber.door);
        for (const p of squad()) motionOf(p).inv = 10;
        const start = S.seconds;
        keys.add('KeyW');
        driveTestFrames(3, 0.1);
        keys.clear();
        if (
          !chamber ||
          chamber.depth !== 2 ||
          chamber.v !== n ||
          !chamber.floor ||
          old.width ||
          (prepared && chamber.floor !== prepared)
        )
          return 'floor';
        if (S.y >= chamber.y + 222 || S.seconds - start < 0.23 || menu || chamber.simple) return 'movement';
        chamber.pulse = 0.03;
        driveTestFrames(4, 0.1);
        if (chamber.cycle !== 1) return 'traps';
        if (n === 0) {
          const original = vaultGround,
            log = console.error;
          let interrupted = 0;
          try {
            console.error = (_, v, d, error) => {
              if (error?.message !== 'simulated canvas failure') throw error;
              interrupted++;
            };
            vaultGround = () => {
              throw Error('simulated canvas failure');
            };
            driveTestFrames(1);
          } finally {
            vaultGround = original;
            console.error = log;
          }
          const then = S.seconds;
          driveTestFrames(2, 0.1);
          if (interrupted !== 1 || !chamber.simple || S.seconds <= then) return 'recovery';
        }
        winFloor();
        show('');
        crossDoor(chamber.sites.find((o) => o.action === 'vaultChest'));
        if (!chamber.looted) return 'treasury';
        crossDoor(chamber.door);
        if (keeperAt(n)) {
          if (!chamber.routeTo) return 'passage';
          driveTestFrames(1);
          for (const f of foes) if (f.sentry) hit(f, 1e7, 0, 0, true);
          driveTestFrames(2);
          crossDoor(chamber.door);
          driveTestFrames(3);
          if (!chamber.trial || chamber.simple) return 'keeper';
          winFloor();
          show('');
          crossDoor(chamber.door);
        }
        driveTestFrames(1);
        return !chamber && testSlot().clears[n] === 1;
      }, v);
      assert.equal(passed, true, 'vault ' + v + ' · ' + passed);
    }
  }
  console.log(
    'PASS · solo and co-op, 54 vault floors, 14 keepers, floor reuse and interrupted render recovery',
  );
}

(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROME_PATH || undefined,
  });
  try {
    const desktop = await screen(browser);
    await prologue(desktop);
    await journalAndRoute(desktop);
    await loadouts(desktop);
    await workbench(desktop);
    await interiorsAndPuzzles(desktop);
    await returnToCamp(desktop);
    await berlinFinal(desktop);
    await vaultStairs(desktop);
    await desktop.page.context().close();
    const phone = await screen(browser, true);
    await touchJourney(phone);
    await workbench(phone);
    await interiorsAndPuzzles(phone, true);
    await returnToCamp(phone, true);
    await berlinFinal(phone, true);
    await phone.page.context().close();
    assert.deepEqual(errors, []);
    console.log('PASS · ' + path.basename(game) + ' campaign offline');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
