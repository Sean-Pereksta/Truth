'use strict';
// Run against either the repository entry or the self-contained HTML build.
// Use the real input handlers and renderer. The test drives its own frame
// clock so the outcome never depends on wall-clock scheduling or the GPU.
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const file = process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(__dirname, '../crossing.html');
const target = pathToFileURL(file).href;
const failures = [];
async function boot(browser, touch = false) {
  const context = await browser.newContext({
    hasTouch: touch,
    viewport: touch ? { width: 844, height: 390 } : { width: 1280, height: 720 },
  });
  await context.setOffline(true);
  const page = await context.newPage();
  page.on('pageerror', (e) => failures.push(e.stack));
  page.on('requestfailed', (r) => {
    // Pausing an HTML audio element can cancel a pending byte-range request.
    if (r.resourceType() === 'media' && r.failure()?.errorText === 'net::ERR_ABORTED') return;
    if (!r.url().startsWith('data:')) failures.push([r.url().slice(0, 180), r.failure()?.errorText]);
  });
  await page.addInitScript(() => {
    window.requestAnimationFrame = (fn) => {
      window.frameCallback = fn;
      return 1;
    };
    window.pads = [];
    Object.defineProperty(navigator, 'getGamepads', { value: () => window.pads });
    window.advanceTestTime = (n = 1) => {
      for (let i = 0; i < n && !menu; i++) simulate(1 / 60);
      camera(n / 60);
      render(S.seconds);
      updateHUD(S.seconds);
    };
  });
  await page.goto(target);
  await page.waitForFunction(() => window.ready, null, { polling: 100, timeout: 90000 });
  return page;
}
// Exercise both versions of the Blob worker. Local file images have opaque
// origins, so only compare pixels for the packed version. Canvas rasterizers
// can differ slightly on strokes and texture interpolation.
async function terrain(page) {
  const mode = await page.evaluate(async () => {
    const finish = async () => {
      const start = performance.now();
      while (terrainBusy || terrainIdle || pendingTerrain.some(([i, j]) => !tiles.has(i + ':' + j))) {
        if (performance.now() - start > 20000) throw Error('Terrain did not finish');
        await new Promise((done) => setTimeout(done, 25));
      }
      if (!terrainWorker) throw Error('Terrain worker exited');
    };
    await finish();
    const town = towns.find((t) => t.i === 1),
      row = rows.find((r) => r.district != null);
    const cells = [
      [-1, -1],
      [0, 0],
      [1, -1],
      [0, -3],
      [floor(row.x / 512), floor((row.base * D) / 512)],
      [floor(town.x / 512), floor((town.y * D) / 512)],
    ];
    for (const [i, j] of cells) {
      const id = i + ':' + j;
      tiles.get(id)?.close?.();
      tiles.delete(id);
    }
    pendingTerrain = cells;
    lastTileView = '';
    nextTerrain();
    await finish();
    const g = terrainSurface(514, 514).getContext('2d', { willReadFrequently: true });
    function pixels(a) {
      g.clearRect(0, 0, 514, 514);
      g.drawImage(a, 0, 0);
      return g.getImageData(0, 0, 514, 514).data;
    }
    for (const [i, j] of cells) {
      const a = tiles.get(i + ':' + j);
      if (a.width !== 514 || a.height !== 514) throw Error('Unexpected tile size');
      if (localTextures) continue;
      if (!(a instanceof ImageBitmap)) throw Error('Missing transferred terrain bitmap');
      const first = pixels(a),
        second = pixels(drawTerrainTile(i, j, tileProps(i, j)));
      let delta = 0;
      for (let n = 0; n < first.length; n++) delta += abs(first[n] - second[n]);
      if (delta / first.length > 2) throw Error('Terrain mismatch at ' + i + ',' + j);
    }
    return localTextures ? 'local masks' : 'rendered tiles and pixel parity';
  });
  console.log('PASS · background scenery, ' + mode);
}

// Walk a brand new campaign with the actual standard gamepad handlers.
// Keyboard and touch are exercised by the rest of this suite.
async function profiles(page) {
  const run = (fn, arg) => page.evaluate(fn, arg);
  const click = (id) =>
    page
      .locator('#panel [data-do="' + id + '"]:not([disabled])')
      .first()
      .dispatchEvent('click');
  const at = () => run(() => [menu, activeSlot, S.orchard?.stage, S.orchard?.hits]);
  const state = await run(() => {
    const check = (ok, text) => {
      if (!ok)
        throw Error(
          text +
            ' • ' +
            menu +
            ' • ' +
            (document.activeElement?.dataset?.do || '') +
            ' • ' +
            round(S.x) +
            ',' +
            round(S.y),
        );
    };
    const focus = () => document.activeElement?.dataset?.do;
    const pad = {
      id: 'Xbox Wireless Controller',
      index: 0,
      mapping: 'standard',
      connected: true,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    };
    window.pads = [pad];
    gamepad();
    const press = (n) => {
      for (let on of [true, false]) {
        Object.assign(pad.buttons[n], { pressed: on, value: +on });
        gamepad();
      }
    };
    const stroll = (x, y) => {
      for (let j = 0; j < 179 && hypot(x - S.x, y - S.y) > 6; j++) {
        const dx = x - S.x,
          dy = y - S.y,
          len = max(12, hypot(dx, dy));
        pad.axes = [dx / len, dy / len, 0, 0];
        gamepad();
        simulate(1 / 60);
      }
      pad.axes = [0, 0, 0, 0];
      gamepad();
      check(hypot(x - S.x, y - S.y) <= 6, 'blocked walk to ' + x + ',' + y);
    };
    const meet = (step) => {
      check(!menu && lesson()?.step === step, 'Expected lesson ' + step);
      press(0);
      check(menu === 'lesson' && focus() === 'acceptLesson', 'Talk ' + step);
      press(0);
      check(!menu && restore().orchard.stage === step + 1, 'Saved assignment ' + step);
    };
    check(
      menu === 'title' && activeSlot < 0 && !stored(key) && !save() && focus() === 'newRun',
      'An unsaved main menu',
    );
    press(0);
    check(
      menu === 'saves' &&
        focus() === 'slot:0' &&
        $('previousFile').textContent.includes('LB') &&
        $('nextFile').textContent.includes('RB'),
      'Slot prompts',
    );
    press(5);
    check(focus() === 'slot:1', 'Right bumper');
    press(4);
    check(focus() === 'slot:0', 'Left bumper');
    press(0);
    press(15);
    check(focus() === 'play:1', 'Two-player option');
    press(1);
    check(menu === 'saves', 'Back');
    press(0);
    // Exercise the original optional deployment tutorial with the pad.
    press(13);
    check(focus() === 'lessonFirst', 'Combat training option');
    press(0);
    press(12);
    check(focus() === 'play:0', 'Back to solo');
    press(0);
    check(activeSlot === 0 && S.bag.length === 4 && !mate() && campSafety(S), 'Orchard solo start');
    advanceTestTime(152);
    meet(0);
    stroll(-488, 926);
    stroll(-568, 932);
    meet(1);
    stroll(-481, 912);
    stroll(-481, 816);
    stroll(-510, 806);
    meet(2);
    stroll(-478, 831);
    stroll(-265, 817);
    stroll(-172, 810);
    meet(3);
    stroll(-161, 901);
    stroll(-246, 1020);
    stroll(-276, 1142);
    press(7);
    advanceTestTime(37);
    check(S.orchard.hits === 1, 'First saber strike');
    const mid = restore();
    check(mid.orchard.hits === 1, 'Saved target health');
    startState(mid);
    advanceTestTime(2);
    check(
      foes.filter((f) => f.practice).length === 1 && foes.find((f) => f.practice).hp === 2,
      'Restored practice target',
    );
    press(3);
    advanceTestTime(21);
    check(weapon().gun, 'Switched to carbine');
    press(7);
    advanceTestTime(26);
    press(7);
    advanceTestTime(26);
    check(lesson()?.step === 5 && S.orchard.hits === 3, 'Ranged strikes');
    stroll(-289, 966);
    stroll(-425, 918);
    stroll(-427, 867);
    meet(5);
    check(
      S.mark?.name === 'Berlin market' &&
        S.hp === life() &&
        !S.kills.some(Boolean) &&
        questCount(S) === 3 &&
        S.ally === 0,
      'Campaign handoff',
    );
    const stateName = S.mark.name;
    let remaining = waypointDistance(S.mark);
    for (const p of marketLane.slice(1)) {
      stroll(p.x, p.y);
      if (S.mark) {
        check(waypointDistance(S.mark) < remaining, 'Market waypoint should follow the road');
        remaining = waypointDistance(S.mark);
      }
      check(
        !activeBoss() && S.hp === life() && partner && dist(S, partner) < 300,
        'Safe route to market with Saffron',
      );
    }
    check(!S.mark && !lesson() && dist(S, marketLane.at(-1)) < 12, 'Market reached');
    const crate = props.find((p) => p.startHP);
    breakProp(crate, 500);
    check(crate.broken, 'Broken prop');
    press(9);
    check(menu === 'pause', 'Pause');
    window.pads = [];
    gamepad();
    return [stateName, S.orchard.stage, questCount(S)];
  });
  assert.deepEqual(state, ['Berlin market', 6, 3]);
  await click('saveCopy');
  await click('slot:1');
  assert.ok(
    await run(() => activeSlot === 0 && menu === 'pause' && readSlot(1).data?.orchard.stage === 6),
    'Save a copy',
  );
  await click('toTitle');
  await click('newRun');
  await click('slot:1');
  await click('play:1');
  assert.ok(
    await run(
      () =>
        menu === 'replace' &&
        document.activeElement.dataset.do === 'cancelReplace' &&
        readSlot(1).data.orchard.stage === 6,
    ),
    'Replace defaults to cancel',
  );
  await page.keyboard.press('Escape');
  assert.equal(await run(() => menu), 'playMode');
  await click('play:1');
  await click('confirmReplace');
  assert.ok(
    await run(
      () =>
        mate() && dist(S, mate()) > 40 && readSlot(1).data?.second?.joined && props.every((p) => !p.broken),
    ),
    'Team spawn, independent props and saved co-op',
  );
  await page.keyboard.press('Escape');
  await click('toTitle');
  await click('loadRun');
  await click('slot:1');
  await click('prior');
  await click('confirmReplace');
  assert.ok(await run(() => activeSlot === 1 && !mate() && S.orchard.stage === 6), 'Recover replaced patrol');
  await page.keyboard.press('Escape');
  await click('toTitle');
  await click('loadRun');
  await click('slot:1');
  const [file] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), click('exportSlot')]);
  const exported = await require('node:fs/promises').readFile(await file.path());
  assert.equal(JSON.parse(exported).orchard.stage, 6);
  await page.keyboard.press('Escape');
  await page.setInputFiles('#import', { name: 'test.json', mimeType: 'application/json', buffer: exported });
  await page.waitForFunction(() => menu === 'saves' && shelfMode === 'import', null, {
    polling: 60,
    timeout: 4500,
  });
  await click('slot:2');
  assert.deepEqual(await at(), ['', 2, 6, 3]);
  const result = await run(() => {
    S.coins += 3;
    save();
    S.coins += 13;
    save();
    const n = activeSlot,
      expected = S.coins - 13;
    goHome();
    localStorage.setItem(slotKey(n), 'broken');
    const s = readSlot(n);
    if (!s.recovered || s.data?.coins !== expected) return 'missing backup';
    menuAct('loadRun');
    menuAct('slot:2');
    menuAct('openSlot');
    if (activeSlot !== 2 || S.coins !== expected || readSlot(2).recovered) return 'failed to resume backup';
    const old = stored(slotKey(n));
    localStorage.setItem(slotKey(n), old + ' ');
    if (save() || stored(slotKey(n)) !== old + ' ') return 'overwrite from another tab';
    goHome();
    // Pre-title editions used the original key with no slot metadata.
    const d = fresh();
    delete d.orchard;
    delete d.opponents;
    d.coins = 157;
    d.x = 31;
    localStorage.clear();
    localStorage.setItem(key, JSON.stringify(d));
    return true;
  });
  assert.equal(result, true);
  await page.reload();
  await page.waitForFunction(() => window.ready, null, { polling: 100, timeout: 90000 });
  assert.ok(
    await run(
      () =>
        menu === 'title' &&
        activeSlot === -1 &&
        latest().stamp === 0 &&
        !stored(key + '.bak') &&
        document.activeElement.dataset.do === 'continueGame',
    ),
    'Original autosave detected without changing it',
  );
  await page.keyboard.press('Enter');
  assert.ok(
    await run(
      () =>
        !menu &&
        activeSlot === 0 &&
        S.coins === 157 &&
        S.x === 31 &&
        !S.orchard &&
        !S.opponents.length &&
        S.bag.includes('field_pistol'),
    ),
    'Legacy save keeps gear and location',
  );
  await run(() => startState(fresh()));
  console.log(
    'PASS · title, gamepad camp walk, melee / ranged training, 3 slots, co-op, import / export, recovery and legacy saves',
  );
}

async function desktop(page) {
  const run = (fn, arg) => page.evaluate(fn, arg);
  const check = async (fn, message) => assert.ok(await run(fn), message);
  const click = async (id) =>
    page
      .locator('#panel [data-do="' + id + '"]:not([disabled])')
      .first()
      .dispatchEvent('click');
  await check(
    () =>
      !menu &&
      Object.keys(art).length > 380 &&
      Object.values(art).every((i) =>
        i instanceof HTMLCanvasElement ? i.width > 0 : i.complete && i.naturalWidth > 0,
      ),
    'decoded game art',
  );
  const at = await run(() => S.x);
  await page.keyboard.down('d');
  await run(() => advanceTestTime(8));
  await page.keyboard.up('d');
  assert.ok((await run(() => S.x)) > at + 8);
  await page.keyboard.down('k');
  await run(() => advanceTestTime(26));
  await page.keyboard.up('k');
  await run(() => advanceTestTime(2));
  await check(() => P.swing > 0 && S.stamina < 100, 'melee release');
  await page.waitForFunction(() => music?.exploration.readyState >= 2 && !music.exploration.error, null, {
    polling: 80,
    timeout: 15000,
  });
  await run(() => {
    advanceTestTime(50);
    S.muted = true;
    pauseScore();
  });
  await page.keyboard.press('Tab');
  await run(() => advanceTestTime(9));
  await page.keyboard.down('k');
  await run(() => advanceTestTime(2));
  await page.keyboard.up('k');
  await check(() => S.active === 1 && S.ammo[weapon().id] < weapon().magazine, 'carbine fire');
  await page.keyboard.press('r');
  await page.keyboard.press('Space');
  await check(() => P.reload > 0 && P.dash > 0 && P.inv > 0, 'dodge during reload');
  await run(() => advanceTestTime(160));
  await check(() => !P.reload && S.ammo[weapon().id] === weapon().magazine, 'reload finish');
  await page.keyboard.press('i');
  await page.locator('#gearQuery').fill('carbine');
  await check(
    () =>
      menu === 'bag' &&
      focusItem === 'woodland_carbine' &&
      panel.querySelectorAll('.grid .pick').length === 1,
    'inventory search',
  );
  await click('equip:0');
  await check(
    () => S.active === 0 && S.load.join(',') === 'woodland_carbine,saber',
    'move an equipped weapon',
  );
  await click('favorite');
  await check(
    () => S.fav.includes(weapon().id) && panel.querySelector('[data-do="salvage"]').disabled,
    'protected weapon',
  );
  await page.locator('#gearQuery').fill('Field pistol');
  await click('salvage');
  await check(
    () => S.bag.includes('field_pistol') && confirmId === 'field_pistol',
    'first salvage click must only ask',
  );
  await click('salvage');
  await check(
    () => !S.bag.includes('field_pistol') && S.scrap > 18 && parseSave(localStorage.getItem(key)),
    'second salvage click',
  );
  await click('category:Collection');
  await check(() => panel.querySelectorAll('.grid .pick').length === all.length, 'full collection');
  await page.locator('#gearQuery').fill('grappling');
  await check(
    () => panel.querySelector('.detail').textContent.includes('The Marshal'),
    'boss source points to the right target',
  );
  await click('close');
  await run(() => {
    travel(forgeNearby().door || forgeNearby());
    interact();
  });
  await check(() => menu === 'forge', 'workbench');
  await click('upgrade');
  await check(
    () => level(weapon().id) === 2 && parseSave(localStorage.getItem(key)).rank[weapon().id] === 2,
    'persist upgrade',
  );
  await click('station:Trophies');
  await check(
    () => panel.innerText.includes('Queen Hoarfrost') && panel.querySelectorAll('.trophy').length === 14,
    'keeper collection',
  );
  await click('trophy:Commanders');
  await check(
    () => !panel.innerText.includes('undefined') && panel.innerText.includes('The Marshal'),
    'trophies',
  );
  await click('close');
  await page.keyboard.press('m');
  await click('atlasTab:Places');
  await click('minnowPin');
  await check(
    () => !menu && S.mark.name === 'Copper Minnow' && dist(S.mark, minnowHouse.door) < 1,
    'tavern tracking',
  );
  await run(() => {
    const pad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
    window.pads = [pad];
    window.pressPad = (n) => {
      pad.buttons[n].pressed = true;
      gamepad();
      pad.buttons[n].pressed = false;
      gamepad();
    };
    pressPad(12);
  });
  await check(() => menu === 'bag', 'controller inventory');
  await run(() => pressPad(1));
  await check(() => !menu, 'controller close');
  await run(() => {
    pressPad(3);
    advanceTestTime(12);
    pressPad(1);
  });
  await check(() => S.active === 1 && P.dash, 'controller swap and roll');
  await run(() => {
    window.pads = [];
    gamepad();
    startState({ ...fresh(), muted: true, guide: false });
  });
  console.log(
    'PASS · keyboard and simulated controller, equipment, crafting, protected salvage and tracking',
  );
}

async function taproom(page) {
  const run = (fn) => page.evaluate(fn);
  assert.equal(
    await run(() => {
      Math.random = seed(271);
      travel(minnowHouse.door);
      interact();
      return menu;
    }),
    'minnow',
  );
  for (let i = 3; i <= 6; i++) {
    const scene = await page.evaluate((i) => {
      toSeat(i);
      visit.goal.enter = true;
      for (let step = 0; step < 475 && visit.scene === 'room'; step++) innStep(1 / 60);
      return visit.scene;
    }, i);
    if (i === 6) {
      assert.equal(scene, 'darts');
      assert.equal(
        await run(() => {
          for (let j = 0; j < 3; j++) {
            holdDart();
            innStep(0.799);
            releaseDart();
          }
          return visit.game.throws.length;
        }),
        3,
      );
    } else {
      assert.equal(scene, 'lobby');
      const saved = await run(() => {
        const before = S.coins;
        innAction('deal');
        const hand = readHand(S.minnow),
          r = restore();
        return (
          before - r.coins === 5 * hand.unit &&
          r.coins === S.coins &&
          JSON.stringify(hand) === JSON.stringify(readHand(r.minnow))
        );
      });
      assert.ok(saved, 'one stake reserve and reproducible draw');
      if (i === 3) {
        const before = await run(() => [S.coins, S.minnow.hand]);
        await page.reload();
        await page.waitForFunction(() => window.ready, null, { polling: 100, timeout: 90000 });
        const after = await run(() => {
          menuAct('continueGame');
          interact();
          sit(3);
          innAction('deal');
          return [S.coins, S.minnow.hand];
        });
        assert.deepEqual(after, before, 'resume after a real page reload without charging twice');
      }
      const ended = await run(() => {
        let h = readHand(S.minnow);
        for (let k = 0; k < 24 && h.phase !== 'done'; k++) {
          if (h.seats[h.turn].id === 2) innStep(1);
          else drawMove(tableRules.legal(h).find((m) => ['check', 'call', 'draw'].includes(m)));
          h = readHand(S.minnow);
        }
        return h.phase === 'done' && S.coins === restore().coins && S.coins >= 0;
      });
      assert.ok(ended, 'settled draw ' + i);
    }
    await run(() => innAction('stand'));
  }
  await run(() => innAction('close'));
  assert.ok(
    await run(
      () =>
        !menu && validBook(S.minnow) && !validBook({ ...S.minnow, hand: { table: 8, seed: 0, moves: [] } }),
    ),
  );
  console.log('PASS · Copper Minnow walk, three stakes, reload and settlement, darts and exit');
}
async function world(page) {
  const run = (fn) => page.evaluate(fn);
  assert.deepEqual(
    await run(() => {
      startState({ ...fresh(), muted: true, guide: false });
      const broken = [];
      for (let o of sites)
        if (o.door) {
          Object.assign(S, o.door);
          if (sitesNear() !== o) broken.push(o.title);
        }
      return broken;
    }),
    [],
  );
  assert.ok(
    await run(() => {
      Math.random = seed(615);
      travel(camps[4]);
      interact();
      if (menu !== 'camp') return false;
      menuAct('join:0');
      menuAct('defend');
      swap(1);
      const waves = new Set();
      for (let k = 0; k < 4000 && defense && !menu; k++) {
        const dx = -236 - S.x,
          dy = 915 - S.y,
          d = max(8, hypot(dx, dy));
        stick = { x: dx / d, y: dy / d };
        held = true;
        waves.add(defense.wave);
        simulate(1 / 60);
      }
      held = false;
      return waves.has(3) && S.camps.includes(4) && S.ally === 0 && partner && S.hp > 0;
    }),
    'defend Orchard Camp with Saffron',
  );
  assert.ok(
    await run(() => {
      const gate = vaultEntrance(8),
        p = gate.door || gate;
      travel(p);
      interact();
      if (menu !== 'vault') return false;
      menuAct('delve');
      if (!chamber) return false;
      advanceTestTime(1);
      save();
      const below = restore();
      const side = chamber.sites.find((o) => o.action === 'switch' || o.action === 'sideLoot');
      Object.assign(S, { x: side.x, y: side.y });
      interact();
      camera(0, true);
      render(S.seconds);
      surface();
      return side.opened && !chamber && dist(S, p) < 2 && dist(below, p) < 2;
    }),
    'dungeon, side room and surface checkpoint',
  );
  assert.deepEqual(
    await run(() => {
      startState({ ...fresh(), muted: true, guide: false });
      const counts = [0, 0];
      for (const i of all) {
        if (!i.gun && !i.blade && i.slot !== 'gadget') continue;
        P = hero();
        bullets.length = bursts.length = trails.length = 0;
        if (i.slot === 'gadget') {
          S.kit.gadget = i.id;
          const dummy = spawn(S.x + 91, S.y, 4, 'shield');
          skill();
          if (!P.skill) throw Error('inactive ' + i.id);
          foes.splice(foes.indexOf(dummy), 1);
          counts[1]++;
        } else {
          S.load = [i.id, i.id === 'saber' ? 'spade' : 'saber'];
          if (i.gun) {
            fire(i);
            projectiles(1 / 60);
          } else {
            S.stamina = 100;
            swing(i, true);
          }
          counts[0]++;
        }
        render(S.seconds);
        updateHUD(S.seconds);
      }
      return counts;
    }),
    [97, 11],
  );
  console.log('PASS · all doors, camp defense, dungeon entry, side room, all 97 weapons and 11 gadgets');
}

async function mobile(page) {
  await page.evaluate(() => {
    S.muted = true;
    S.guide = false;
    advanceTestTime();
  });
  const tap = async (sel) => {
    const b = await page.locator(sel).first().boundingBox();
    assert.ok(
      b &&
        b.width > 10 &&
        b.height > 10 &&
        b.x >= -1 &&
        b.y >= -1 &&
        b.x + b.width <= 845 &&
        b.y + b.height <= 391,
      sel + ' on screen ' + JSON.stringify(b),
    );
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  };
  await tap('[data-do="newRun"]');
  await tap('[data-do="slot:0"]');
  await tap('[data-do="lessonFirst"]');
  await tap('[data-do="play:0"]');
  await page.evaluate(() => {
    S.muted = true;
    advanceTestTime(2);
  });
  await tap('#interact');
  await tap('[data-do="acceptLesson"]');
  assert.equal(await page.evaluate(() => S.orchard.stage), 1);
  await tap('#stick');
  await tap('#blade');
  assert.ok(
    await page.evaluate(() => {
      advanceTestTime(2);
      return P.swing > 0;
    }),
    'touch attack',
  );
  await tap('#dodge');
  assert.ok(await page.evaluate(() => P.dash > 0), 'touch dodge');
  await tap('.portrait');
  assert.equal(await page.evaluate(() => menu), 'bag');
  await tap('.close');
  await page.evaluate(() => {
    travel(minnowHouse.door);
    advanceTestTime();
  });
  await tap('#interact');
  assert.equal(await page.evaluate(() => menu), 'minnow');
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth));
  console.log('PASS · landscape touch controls and tavern entrance');
}
(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROME_PATH || undefined,
  });
  try {
    const page = await boot(browser);
    await terrain(page);
    await profiles(page);
    await desktop(page);
    await controllerMenus(page);
    await team(page);
    await taproom(page);
    await world(page);
    await duel(page);
    await page.context().close();
    const phone = await boot(browser, true);
    await mobile(phone);
    await phone.context().close();
    assert.deepEqual(failures, []);
    console.log('PASS · ' + path.basename(file) + ' fully offline');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  console.error(failures.slice(0, 4));
  process.exitCode = 1;
});

// This is a repeatable movement-and-input script, using the actual weapon
// timings, pathing, collisions, stamina and health of a new character.
async function duel(page) {
  const outcomes = await page.evaluate(() => {
    function pilot(f, plan, tick) {
      held = true;
      if (!plan) return;
      if (S.hp < life() - 64 && !P.healing) heal();
      if (!f || !f.hp) return;
      const d = dist(S, f),
        a = angle(S, f);
      let side = tick % 477 < 240 ? 1 : -1;
      const resolve = (x, y) => clearLine(S, { x: S.x + 158 * x, y: S.y + 158 * y }, 14, false);
      let v = a + side * (d > 340 ? 0.8 : d > 230 ? 1.42 : d < 157 ? 2.26 : 1.68);
      let hx = S.x - f.hx,
        hy = S.y - f.hy;
      if (hypot(hx, hy) > 347) v = atan2(-hy, -hx) + side * 0.47;
      if (!resolve(cos(v), sin(v)))
        for (const offset of [1.35, -1.35, 2.33, -2.33, 3.1]) {
          if (resolve(cos(v + offset), sin(v + offset))) {
            v += offset;
            break;
          }
        }
      stick = { x: cos(v), y: sin(v) };
      if (plan === 1) return;
      let danger =
        (f.cast > 0 && f.cast < 0.14) ||
        (f.rush && d < 190) ||
        hazards.some((h) => h.t < 0.138 && dist(h, S) < h.r + 10) ||
        bullets.some((b) => b.enemy && dist(b, S) < 71);
      if (danger && P.inv < 0.05) {
        if (P.roll <= 0 && S.stamina >= 22) {
          const bearing = f.aim + (side * PI) / 2;
          if (resolve(cos(bearing), sin(bearing))) dash(cos(bearing), sin(bearing));
          else dash(stick.x, stick.y);
        } else if (!P.skill) skill();
      }
    }
    const street = [0, 2].map((plan) => {
      Math.random = seed(145 + plan);
      startState({ ...fresh(), guide: false, muted: true, active: 1, x: 922, y: 0 });
      let f = foes.find((o) => o.boss?.id === 4),
        evades = 0,
        phases = new Set();
      mouse = null;
      for (let tick = 0; tick < 3400 && !menu; tick++) {
        if (!(tick % 3)) pilot(f, plan, tick);
        const counter = P.counter;
        simulate(1 / 60);
        if (!counter && P.counter) evades++;
        phases.add(f.phase);
      }
      return [menu, S.dead.includes(4), S.bag.includes('hook'), phases.size, evades];
    });
    // Arrive outside a previously cleared vault. Traverse the halls without
    // teleporting or modifying a foe. Stairs must not skip the four guards.
    const k = keeperOf('armor_rimeheart');
    const gate = vaultEntrance(k.v),
      spot = gate.door || gate;
    startState({
      ...fresh(),
      guide: false,
      muted: true,
      active: 1,
      med: 7,
      special: 'aegis_field',
      x: spot.x,
      y: spot.y,
      dead: [0, 1, 2, 3, 4, 5, 6, 7, 8],
    });
    S.clears[k.v] = 1;
    S.load = ['saber', 'freedoms_echo'];
    S.kit = {
      armor: 'armor_5',
      helmet: 'helmet_5',
      gadget: 'pulse',
      boots: 'boots2',
      accessory: 'accessory_8',
    };
    for (let id of [...S.load, ...Object.values(S.kit)]) {
      grant(id);
      S.rank[id] = 5;
    }
    // This is a returning patrol. Feed the old five-rank loadout through
    // the actual importer so that its damage and perks survive the update.
    const legacy = { ...S };
    delete legacy.rpg;
    delete legacy.story;
    delete legacy.workbench;
    const upgraded = parseSave(JSON.stringify(legacy));
    if (
      !upgraded ||
      upgraded.rank.freedoms_echo !== 44 ||
      upgraded.rank.armor_5 !== 5 ||
      !canOrder(orders.aegis_field, upgraded)
    )
      throw Error('Legacy vault gear was not restored');
    startState(upgraded);
    S.hp = life();
    interact();
    if (menu !== 'vault') throw Error('Vault entrance out of reach');
    menuAct('challenge:' + k.v);
    if (!chamber?.routeTo || foes.filter((f) => f.sentry).length !== 4) throw Error('Missing honor guard');
    const stops = [];
    let doneAt = 0,
      born = 0,
      chief,
      evades = 0;
    const phases = new Set();
    Math.random = seed(735);

    for (let i = 4; i >= 0; i--) {
      const b = chamber.path[i];
      if (i % 2)
        stops.push(
          { x: chamber.x + b.x, y: chamber.y + b.y1 + 77 },
          { x: chamber.x + b.x, y: chamber.y + b.y0 - 88 },
        );
      else if (i) stops.push({ x: chamber.x, y: chamber.y + (b.y0 + b.y1) * 0.5 });
    }
    stops.push({ x: chamber.x, y: chamber.y - 897 });

    for (let n = 0; n < 1800 && !menu; n++) {
      const counter = P.counter;

      if (!menu && chamber.routeTo) {
        let p = stops[0],
          f = nearestEnemy(S, 614);
        if (p) {
          let a = angle(S, p);
          stick = { x: cos(a), y: sin(a) };
          if (dist(S, p) < 23) stops.shift();
        } else stick = { x: 0, y: 0 };
        const room = chamber.path.find(
          (b, i) => !(i % 2) && S.y - chamber.y >= b.y0 && S.y - chamber.y <= b.y1,
        );
        const sentry =
          room && foes.find((e) => e.hp > 0 && e.y >= room.y0 + chamber.y && e.y <= room.y1 + chamber.y);
        if (sentry && S.y - 100 < room.y0 + chamber.y) stick = { x: 0, y: 1 };
        else if (f && clearLine(S, f) && (dist(S, f) < 276 || (sentry && S.y - chamber.y < room.y0 + 218))) {
          const v = angle(S, f) + (S.x > f.x ? -1 : 1) * 1.65;
          if (clearLine(S, atPoint(S, 92, v), 18, false) && dist(S, f) < 175)
            stick = { x: cos(v) * 0.62, y: sin(v) * 0.62 };
          else stick = { x: 0, y: 0 };
        }
        held = !!f;
        if (f && dist(S, f) < 175 && !P.skill) skill();
        if (f && S.hp < 145 && !chargeLeft(S)) useSpecial();
        if (S.hp < life() - 65 && !P.healing) heal();
        if (chamber.won && dist(S, chamber.door) < 76) {
          if (!doneAt) doneAt = n;
          if (n > doneAt + 31) {
            interact();
            chief = chamber.guardian;
            born = n;
          }
        }
      } else if (!menu && chief?.hp) {
        pilot(chief, 2, (n - born) * 3);
        if (n % 6 === 0 && S.hp < life() * 0.79 && !chargeLeft(S)) useSpecial();
      }
      for (let i = 0; i < 3 && !menu; i++) simulate(1 / 60);

      if (!counter && P.counter) evades++;
      if (chief) phases.add(chief.phase);
    }
    return {
      street,
      trial: [
        menu,
        chief?.hp,
        phases.size,
        hasShortcut(k),
        S.trials.includes(k.index),
        S.bag.includes(k.item),
        evades,
      ],
    };
  });
  assert.equal(outcomes.street[0][0], 'down');
  assert.deepEqual(outcomes.street[1].slice(0, 4), ['prize', true, true, 3]);
  assert.ok(outcomes.street[1][4] >= 3, 'fewer than three timed dodges');
  console.log(
    'PASS · rank-one carbine, lethal stationary run and three-phase victory with ' +
      outcomes.street[1][4] +
      ' timed dodges',
  );
  assert.deepEqual(
    outcomes.trial.slice(0, -1),
    ['prize', 0, 3, true, true, true],
    JSON.stringify(outcomes.trial),
  );
  assert.ok(outcomes.trial.at(-1) > 5);
  await page.locator('[data-do="inspect"]').click();
  await page.locator('[data-do="equip"]').click();
  const shelf = await page.evaluate(() => {
    const saveData = parseSave(localStorage.getItem(key));
    if (saveData?.kit.armor !== 'armor_rimeheart') throw Error('Rimeheart was not saved');
    startState(saveData);
    show('forge');
    menuAct('station:Trophies');
    const counts = ['Commanders', 'Captains', 'Keepers'].map((s) => {
      menuAct('trophy:' + s);
      return panel.querySelectorAll('.trophy').length;
    });
    panel.querySelector('[data-do="inspectDrop:armor_rimeheart"]').click();
    return [counts, menu, focusItem, panel.querySelector('.trait strong')?.innerText];
  });
  assert.deepEqual(shelf, [[15, 30, 14], 'bag', 'armor_rimeheart', 'Winter’s answer']);
  const rematch = await page.evaluate(() => {
    show('');
    const k = keeperOf('armor_rimeheart');
    tryPassage(k);
    const oldScrap = S.scrap;
    hit(chamber.guardian, 1e6, 0, 0, true);
    advanceTestTime(100);
    return [menu, S.scrap - oldScrap, panel.innerText.includes('Duplicate recycled')];
  });
  assert.deepEqual(rematch, ['prize', 46, true]);
  console.log(
    'PASS · four guards, three Hoarfrost phases, ' +
      outcomes.trial.at(-1) +
      ' perfect dodges, trophy, equip and reload',
  );
}

async function team(page) {
  const run = (fn, arg) => page.evaluate(fn, arg);
  const check = async (fn, text) => assert.ok(await run(fn), text);
  const keypress = (code) => page.keyboard.press(code);
  const click = async (id) =>
    page
      .locator('#panel [data-do="' + id + '"]:not([disabled])')
      .first()
      .dispatchEvent('click');
  await run(() => {
    startState({ ...fresh(), muted: true, guide: false });
    advanceTestTime();
  });
  await keypress('F2');
  await run(() => advanceTestTime(2));
  await check(
    () =>
      mate()?.joined &&
      scoutSheet(mate()) === art['pearl-base'] &&
      !mate().kit.armor &&
      uniqueGear(S) &&
      new Set([...S.load, ...mate().load]).size === 4 &&
      squad().every((p) => p.load.some((id) => items[id].gun) && p.load.some((id) => items[id].blade)) &&
      $('hp2').offsetWidth > 0 &&
      $('hp2').getBoundingClientRect().top < 90,
    'Pearl health on top, independent armor and four starting weapons',
  );
  const initial = await run(() => [S.x, S.second.x]);
  await page.keyboard.down('a');
  await page.keyboard.down('ArrowRight');
  await run(() => advanceTestTime(10));
  await page.keyboard.up('a');
  await page.keyboard.up('ArrowRight');
  const moved = await run(() => [S.x, S.second.x]);
  assert(moved[0] < initial[0] && moved[1] > initial[1], 'independent directions');
  await page.keyboard.down('Enter');
  await run(() => advanceTestTime(2));
  await page.keyboard.up('Enter');
  await check(
    () => mate().ammo[weapon(mate()).id] < weapon(mate()).magazine && !S.ammo[weapon(mate()).id],
    'independent magazines',
  );
  await keypress('ShiftRight');
  await check(() => !P.dash && secondBody.dash > 0, 'Pearl dodge');
  await run(() => {
    advanceTestTime(71);
    grant('armor_7');
    partyXP(xpFloor(2));
  });
  await keypress('F3');
  await check(() => menu === 'bag' && currentScout() === S.second, 'inventory owner');
  await click('category:Armor');
  await click('pick:armor_7');
  await check(
    () => panel.querySelector('.trait')?.innerText.includes('Solar wings'),
    'armor signature in inventory',
  );
  await click('equip');
  await check(
    () =>
      S.kit.armor === 'armor_0' &&
      mate().kit.armor === 'armor_7' &&
      mate().kit.helmet === 'helmet_7' &&
      scoutSheet(mate()) === art['pearl-armor_7-worn'],
    'matched helmet and personal kit',
  );
  await click('growth');
  await click('study:2');
  await click('order:bomber');
  await check(
    () => orderRank(mate(), 'bomber') === 0 && !panel.querySelector('[data-do="assign:bomber"]'),
    'bomber starts locked',
  );
  await click('master');
  await click('assign:bomber');
  await check(
    () =>
      S.special === 'airstrike' &&
      mate().special === 'bomber' &&
      panel.querySelectorAll('.orderTile').length === 32,
    'solo order choice',
  );
  await click('otherScout');
  await click('order:aegis_field');
  await click('master');
  await click('assign:aegis_field');
  await click('close');
  await keypress('l');
  await keypress('c');
  await run(() => advanceTestTime(3));
  await check(
    () => P.barrier > 0 && !secondBody.barrier && sorties.length === 3 && payloads.length === 9,
    'independent triggers',
  );
  await keypress('F3');
  await click('growth');
  await click('study:2');
  await click('order:medic_drop');
  await click('assign:medic_drop');
  await click('close');
  await keypress('l');
  await check(
    () => chargeLeft(mate()) > 35 && sorties.length === 3,
    'changing order must not clear cooldown',
  );
  await run(() => {
    S.second.perks.armor_7 = S.seconds + 3;
    save();
    const restored = parseSave(localStorage.getItem(key));
    startState(restored);
    advanceTestTime();
  });
  await check(
    () =>
      mate().kit.armor === 'armor_7' &&
      traitTime(S.second) > 2 &&
      chargeLeft(S.second) > 34 &&
      !sorties.length,
    'solo and duo kit persists',
  );
  await check(
    () => $('gearPin0').hidden && !$('gearPin1').hidden && $('gearPin1').dataset.left === '3',
    'only Pearl has an armor cooldown',
  );
  await page.locator('#gearPin1').click();
  await check(
    () => menu === 'bag' && currentScout() === mate() && focusItem === 'armor_7' && category === 'Armor',
    'armor shortcut owner',
  );
  await click('close');
  await run(() => {
    muster();
    secondBody.inv = 0;
    hurt(5000, null, S.second);
    advanceTestTime();
  });
  await check(() => !menu && !mate().hp && S.hp && fallenNear(S), 'one fallen scout can be rescued');
  await keypress('e');
  await check(() => mate().hp > 0 && secondBody.inv > 0, 'Nyx revive');
  await run(() => {
    P.inv = 0;
    hurt(5000, null, S);
    advanceTestTime();
  });
  await keypress('Slash');
  await check(() => S.hp > 0 && P.inv > 0, 'Pearl revive');
  await keypress('F2');
  await check(() => !mate() && S.second.kit.armor === 'armor_7', 'partner returns with kit');
  await run(() => {
    const pad = () => ({
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
    });
    window.pads = [pad(), pad()];
    window.edge = (i, n) => {
      pads[i].buttons[n].pressed = true;
      gamepad();
      pads[i].buttons[n].pressed = false;
      gamepad();
    };
    edge(1, 9);
    advanceTestTime();
  });
  await check(() => mate() && !menu, 'join via second controller');
  const before = await run(() => [S.active, mate().active]);
  await run(() => edge(1, 3));
  assert.deepEqual(await run(() => [S.active, mate().active]), [before[0], 1 - before[1]]);
  await run(() => {
    edge(0, 3);
    advanceTestTime(55);
    edge(1, 1);
  });
  await check(() => S.active === 1 && secondBody.dash && !P.dash, 'pads drive separate scouts');
  await run(() => {
    pads = [];
    gamepad();
    enterDepth(14);
    save();
  });
  await check(() => {
    const d = parseSave(localStorage.getItem(key));
    return d.second.joined && d.x === chamber.surface.x && d.y === chamber.surface.y && !togglePartner();
  }, 'dungeon save and party lock');
  await run(() => startState({ ...fresh(), muted: true, guide: false }));
  console.log(
    'PASS · two health bars, local keyboard and dual controllers, outfits, orders, cooldowns, revive, reload',
  );
}

async function controllerMenus(page) {
  const summary = await page.evaluate(() => {
    const check = (ok, text) => {
      if (!ok) throw Error(text + ' • ' + menu + ' • ' + (document.activeElement?.dataset?.do || ''));
    };
    const mock = (index, id = 'Xbox Wireless Controller') => ({
      id,
      index,
      connected: true,
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    });
    const hold = (n, on = true, i = 0) => {
      pads[i].buttons[n].pressed = on;
      pads[i].buttons[n].value = on ? 1 : 0;
      gamepad();
    };
    const tap = (n, i = 0) => {
      hold(n, true, i);
      hold(n, false, i);
    };
    const label = (selector) => document.querySelector(selector)?.innerText;
    const selected = () => document.activeElement?.dataset?.do;
    const hasHint = (...words) => words.every((word) => $('padHelp').innerText.includes(word));
    const focusVisible = () => {
      const box = document.activeElement.getBoundingClientRect();
      const view = document.activeElement.closest('.scroll,.detail')?.getBoundingClientRect();
      return !view || (box.top >= view.top - 1 && box.bottom <= view.bottom + 1);
    };
    startState({ ...fresh(), guide: false, muted: true });
    S.bag = all.map((i) => i.id);
    S.found = S.bag.slice();
    window.pads = [mock(0)];
    gamepad();
    advanceTestTime();
    check(
      label('#blade kbd') === 'RT' && label('#dodge kbd') === 'B' && label('#orderKey kbd') === 'LT',
      'Field controls',
    );
    pads[0].axes = [0.115, 0.08, -0.08, 0.12];
    gamepad();
    check(!direction().x && !direction().y && controllerAim(S) === null, 'Dead zone');
    pads[0].axes = [0.8, 0.8, -0.9, 0.8];
    gamepad();
    advanceTestTime();
    check(abs(hypot(direction().x, direction().y) - 1) < 1e-4 && P.aim > PI * 0.5, 'Independent sticks');
    pads[0].axes = [0, 0, 0, 0];
    gamepad();
    hold(12);
    for (let i = 0; i < 10; i++) gamepad();
    hold(12, false);
    check(selected() === 'pick:' + weapon().id, 'Opening D-pad must not move focus');
    check(
      menu === 'bag' &&
        hasHint('LB', 'RB', 'Switch tab') &&
        label('header .close').includes('B') &&
        label('header .close').includes('Exit'),
      'Exit and tab hints',
    );
    const left = panel.querySelector('.tabBumpers span:first-child'),
      right = panel.querySelector('.tabBumpers span:last-child');
    check(
      left.innerText.includes('LB') &&
        right.innerText.includes('RB') &&
        left.getBoundingClientRect().right < right.getBoundingClientRect().left,
      'Bumper prompt positions',
    );
    tap(5);
    check(category === 'Armor', 'RB starts on armor');
    const first = focusItem;
    tap(15);
    check(focusItem !== first && selected() === 'pick:' + focusItem, 'D-pad right updates the preview');
    tap(14);
    check(focusItem === first, 'D-pad left');
    tap(13);
    const below = focusItem;
    check(below !== first, 'D-pad down');
    tap(12);
    check(focusItem === first, 'D-pad up');
    for (let n = 0; n < 11; n++) tap(13);
    check(panel.querySelector('.shelf .scroll').scrollTop > 0 && focusVisible(), 'Scroll to a distant item');
    tap(0);
    check(selected() === 'equip' && focusVisible(), 'Confirm picks the primary action');
    const item = items[focusItem];
    tap(0);
    check(S.kit[item.slot] === item.id, 'Equip with the pad');
    tap(2);
    check(selected() === 'pick:' + item.id, 'X goes back to items');
    tap(4);
    check(category === 'Melee', 'LB returns to melee weapons');
    for (let n = 0; n < groups.length; n++) tap(5);
    check(category === 'Melee', 'All gear tabs wrap');
    tap(1);
    check(!menu, 'B closes the bag');
    tap(8);
    check(menu === 'map' && hasHint('Region', 'Set waypoint'), 'View opens the atlas');
    const previous = pageRegion;
    tap(5);
    check(pageRegion === mod(previous + 1, 9), 'Next region');
    tap(4);
    check(pageRegion === previous, 'Previous region');
    tap(2);
    tap(14);
    tap(1);
    check(!atlasCursor && !S.mark && menu === 'map', 'Cancel waypoint');
    tap(2);
    const point = atlasCursor.x;
    tap(15);
    check(atlasCursor.x > point, 'D-pad fine adjustment');
    tap(0);
    check(!atlasCursor && S.mark?.x > point, 'Confirm waypoint');
    tap(3);
    check(!S.mark, 'Clear waypoint');
    tap(1);
    tap(13);
    check(menu === 'journal', 'Journal');
    tap(1);
    // Test the actual movement and release edges for the tavern. A dismisses
    // a finished round, so the release must not act as another press.
    travel(minnowHouse.door);
    tap(0);
    check(
      menu === 'minnow' && visit.scene === 'room' && label('#innHints').includes('LB'),
      'Walkable taproom',
    );
    tap(4);
    for (let j = 0; j < 440 && visit.goal; j++) innStep(1 / 60);
    tap(0);
    check(visit.scene === 'darts', 'Take the darts seat');
    hold(0);
    innStep(0.79);
    hold(0, false);
    check(visit.game.throws.length === 1 && !visit.game.holding, 'One trigger release, one dart');
    tap(1);
    tap(1);
    check(!menu, 'Leave the tavern');
    tap(9);
    tap(2);
    check(menu === 'controls' && panel.querySelectorAll('.bindRow').length === 16, 'Controller setup');
    // Temporary discovery of the menu path, followed by real D-pad edges.
    function visitButton(command) {
      const origin = selected();
      const paths = new Map([[origin, []]]);
      const el = (id) => panel.querySelector('[data-do="' + id + '"]');
      for (const [name, path] of paths) {
        if (name === command) break;
        for (let j = 0; j < 4; j++) {
          el(name).focus({ preventScroll: true });
          menuMove(j);
          const next = selected();
          if (next && !paths.has(next)) paths.set(next, [...path, j + 12]);
        }
      }
      check(paths.has(command), 'Unreachable ' + command);
      el(origin).focus({ preventScroll: true });
      for (const n of paths.get(command)) tap(n);
      check(selected() === command, 'Navigate to ' + command);
      tap(0);
    }
    visitButton('padTest');
    hold(6);
    check(
      testButtons && panel.querySelector('.consoleArt [data-pad-key="6"].pressed'),
      'Live trigger diagram',
    );
    hold(6, false);
    tap(9);
    check(!testButtons, 'Finish test');
    visitButton('bind:dash');
    tap(2);
    check(
      binding(0, 'dash') === 'X' &&
        binding(0, 'reload') === 'B' &&
        loadControllers().profiles[0].bindings[2] === 'dash',
      'Swap and persist',
    );
    tap(1);
    tap(1);
    advanceTestTime();
    check(label('#dodge kbd') === 'X', 'Live remapped prompt');
    tap(2);
    check(P.dash > 0, 'Remapped dodge');
    tap(9);
    tap(2);
    visitButton('resetPad');
    tap(1);
    tap(1);
    check(binding(0, 'dash') === 'B', 'Reset profile');
    startState({ ...fresh(), guide: false, muted: true, active: 1, x: 989, y: 0 });
    advanceTestTime();
    tap(11);
    check(P.locked?.boss?.id === 4, 'Target lock acquired');
    pads[0].axes = [0, 1, -1, 0];
    gamepad();
    advanceTestTime(3);
    check(abs(turn(P.aim, angle(S, P.locked))) < 0.12, 'Track target while strafing');
    tap(11);
    check(!P.locked, 'Release target');
    pads[0].axes = [0, 0, 0, 0];
    pads[0].buttons[7].value = 0.4;
    gamepad();
    check(held, 'Partial trigger pull');
    pads[0].buttons[7].value = 0.23;
    gamepad();
    check(held, 'Trigger hysteresis');
    pads[0].buttons[7].value = 0.1;
    gamepad();
    check(!held, 'Trigger release');
    startState({ ...fresh(), muted: true, guide: false });
    pads.push(mock(1, 'DualSense 054c'));
    tap(9, 1);
    advanceTestTime();
    check(mate() && label('#orderKey2 kbd') === 'L2' && label('#orderKey kbd') === 'LT', 'Mixed pad glyphs');
    pads[0].axes = [0, 1, 0, 0];
    gamepad();
    tap(12, 1);
    check(
      currentScout() === mate() && hasHint('L1', 'R1', '△') && label('header .close').includes('○'),
      'Pearl prompts',
    );
    const focusWithPearl = selected();
    for (let n = 0; n < 5; n++) gamepad();
    check(
      activeInput === 1 && selected() === focusWithPearl && hasHint('L1', 'R1'),
      'Held partner stick cannot steal focus',
    );
    pads[0].axes = [0, 0, 0, 0];
    gamepad();
    tap(5);
    check(activeInput === 0 && hasHint('LB', 'RB'), 'Intentional transfer to the other controller');
    tap(3, 1);
    check(currentScout() === S, 'Switch scout');
    tap(1, 1);
    const primary = pads[0];
    hold(7);
    pads[0] = null;
    gamepad();
    check(
      menu === 'pause' && !held && !P.charge && seats[1].device === 1 && seats[0].device === null,
      'Disconnect stops input and preserves seat',
    );
    primary.buttons[7] = { pressed: false, value: 0 };
    pads[0] = primary;
    gamepad();
    tap(1);
    check(!menu && seats[0].device === 0 && seats[1].device === 1, 'Rejoin in the same seat');
    pads[0] = mock(0, 'Nintendo Switch Pro Controller');
    gamepad();
    if (menu) tap(1);
    check(binding(0, 'use') === 'B' && binding(0, 'special') === 'ZL', 'Nintendo detection');
    window.pads = [];
    gamepad();
    startState({ ...fresh(), muted: true, guide: false });
    advanceTestTime();
    check(label('#dodge kbd') === 'Space' && label('#blade kbd') === 'LMB', 'Keyboard fallback');
    return true;
  });
  assert.ok(summary);
  console.log(
    'PASS · D-pad navigation, bumpers, scrolling, waypoint, darts, diagram, rebinding, aim, dual disconnect and prompts',
  );
}
