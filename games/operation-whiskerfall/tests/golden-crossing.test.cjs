'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const file = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const sources = [...file('crossing.html').matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
function simulation(name, fn) {
  test(name, () => {
    const box = vm.createContext({
      assert,
      console,
      asset: (id) =>
        fs.existsSync(
          path.join(
            root,
            id.startsWith('inn-') ? 'assets/tavern/' + id.slice(4) + '.webp' : 'crossing/art/' + id + '.webp',
          ),
        ),
    });
    vm.runInContext('window=globalThis', box);
    for (const name of sources) {
      if (/(paint|paving|life|telegraphs|menus|game)\.js$/.test(name)) continue;
      vm.runInContext(file(name), box, { filename: name });
    }
    vm.runInContext(
      `
   Math.random=seed(8105);
   save=()=>{};const tone=()=>{},reveal=()=>{},toast=()=>{},show=()=>{},weather=()=>climate(region(),S.seconds).wx;
   let mouse=null,lastRad=0;
   function camera(){}
   function travel(o){Object.assign(S,{x:o.x,y:o.y})}
   makeWorld();populate();
  `,
      box,
    );
    vm.runInContext('(' + fn.toString() + ')()', box, { filename: name });
  });
}
simulation('Roads, trees, buildings, bridges and landing points agree with collision geometry', () => {
  assert.equal(zones.length, 9);
  assert.equal(towns.length, 36);
  assert.equal(bosses.length, 45);
  assert.equal(camps.length, 9);
  assert.equal(jobs.length, 63);
  assert.equal(caches.length, 72);
  for (const p of props) {
    if (p.marine) {
      assert(['l1', 'l2'].includes(p.id));
      assert.equal(abs(stream(p.x, p.y)), p.id === 'l1' ? 177 : 0);
      continue;
    }
    if (['s0', 's1', 's2', 's3'].includes(p.id)) continue;
    for (let dy = -p.w * 0.24; dy <= p.w * 0.13; dy += 4)
      assert(abs(stream(p.x, p.y + dy)) >= 131 + p.w * 0.48, p.id + ' crosses water');
    if (/^n[0-3]$|^s(7|11)$/.test(p.id)) {
      assert(roadDistance(p.x, p.y) >= p.w * 0.39 + 8, p.id + ' on road');
      if (plazaDistance(p.x, p.y) < 0) assert(p.treeBed, p.id + ' on cobbles without planter');
    }
    assert(abs(p.y - track(p.y)) >= 50, p.id + ' on rail');
    assert(asset(p.id), p.id);
  }
  for (const o of sites) if (o.door) assert(!obstacle(o.door.x, o.door.y, 13), o.title + ' door blocked');
  for (const f of foes.filter((o) => o.boss)) assert(!obstacle(f.x, f.y, f.rad), f.boss.name);
  for (let col = -1; col <= 1; col++)
    for (let y = -4000; y <= 4000; y += 1000) {
      const x = river(col, y);
      for (let u = x - 200; u <= x + 200; u += 8)
        assert(!obstacle(u, y, 13), 'blocked bridge ' + col + ' ' + y);
      assert(obstacle(river(col, y + 176), y + 176, 13), 'river allows walking between crossings');
    }
  assert(rows.some((r) => r.id === 'rear'));
  assert(!props.some((o) => o.id === 's12' && props.some((p) => p.id === 'n13' && dist(o, p) < 185)));
});
simulation(
  'Every boss has committed windup, contact, recovery, phase behavior and a unique guaranteed item',
  () => {
    assert.equal(bossDrops.length, bosses.length);
    assert.equal(new Set(bossDrops).size, 45);
    for (const [i, b] of bosses.entries()) {
      assert.equal(i, b.id);
      const f = foes.find((o) => o.boss === b);
      assert(f);
      assert(asset('stance' + arts(f)));
      assert(captainTactics[b.mode].length >= 3);
      Object.assign(S, safeAt(f.x - 156, f.y));
      P.inv = 100;
      for (const kind of captainTactics[b.mode]) {
        Object.assign(f, { cast: 0, rush: 0, recovery: 0, flash: 0, vanish: 0 });
        assert.equal(pose(f), 0);
        telegraph(f, kind);
        assert.equal(pose(f), 1);
        assert(f.wind > 0);
        f.cast = 0;
        execute(f);
        assert.equal(pose(f), 2);
        f.flash = f.rush = 0;
        assert.equal(pose(f), 3);
      }
      f.vanish = 0;
      Object.assign(S, safeAt(f.x - 117, f.y));
      hit(f, f.max * 40, PI, 0, true);
      assert(S.bag.includes(bossDrops[i]), b.name);
      assert(S.dead.includes(i));
      assert(!stock.includes(bossDrops[i]));
    }
    assert(S.bag.includes('hook'));
    assert(!S.bag.includes('coat_6'), 'Ash Marshal trophy is exclusive to the inner vault');
  },
);
simulation(
  'A majority of equipment is exclusive to encounters and all 54 vault floors can be cleared and exited',
  () => {
    const ids = [...bossDrops, ...keepers.flatMap((k) => k.drops), ...elitePool.flat().map((i) => i.id)];
    assert(new Set(ids).size > all.length / 2);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ids) {
      assert(items[id]);
      assert(!starter.includes(id));
      assert(!stock.includes(id));
    }
    assert(all.every((i) => ids.includes(i.id) || stock.includes(i.id) || starter.includes(i.id)));
    assert(all.every((i) => asset(i.icon)));
    assert.equal(new Set(all.map((i) => i.icon)).size, all.length, 'every item has distinct art');
    let entries = new Set();
    for (let v = 0; v < 18; v++) {
      const gate = vaultEntrance(v);
      entries.add(gate);
      assert.equal(entryNumber(gate), v);
      const xy = gate.door || gate;
      Object.assign(S, { x: xy.x, y: xy.y });
      for (let lap = 0; lap < 2; lap++) {
        enterDepth(v);
        for (let j = 0; j < 3; j++) {
          assert.equal(chamber.depth, j);
          const elite = foes.find((f) => f.elite);
          assert(elite);
          assert(!obstacle(elite.x, elite.y, elite.rad));
          assert(!obstacle(S.x, S.y, 13));
          const door = chamber.door;
          assert(!obstacle(door.x, door.y, 13));
          assert(route({ ...S, rad: 13 }, door, 70).length, 'no walkable route to stairs');
          const i = vaultLoot(v, j);
          assert.equal(originFor(i.id).v, v);
          useStairs();
          assert.equal(chamber.depth, j);
          hit(elite, 100000, 0, 0, true);
          assert(chamber.won);
          assert(S.bag.includes(i.id));
          useStairs();
        }
        assert.equal(chamber, null);
        assert.equal(S.x, xy.x);
        assert.equal(S.y, xy.y);
      }
      assert.equal(S.clears[v], 2);
      assert.equal(unclaimed(v), 0);
    }
    assert.equal(entries.size, 18);
    assert(elitePool.flat().every((i) => S.found.includes(i.id)));
  },
);
simulation('Weather stays in its district, builds snow, holds, thaws, then leaves dry roofs', () => {
  S.weather = 'Snow';
  S.weatherZone = 4;
  S.weatherStart = 0;
  S.seconds = 0;
  snowfall(2);
  let d = S.snow[4];
  assert(d > 0 && d < 1);
  assert.equal(snowStep(1), 0);
  S.seconds = 34;
  snowfall(32);
  assert.equal(snowStep(4), 16);
  S.seconds = 53;
  snowfall(19);
  assert.equal(snowStep(4), 16);
  assert(S.thaw[4] > 0);
  S.seconds = 70;
  snowfall(17);
  assert(snowStep(4) > 0 && snowStep(4) < 10);
  S.seconds = 78.9;
  snowfall(8.9);
  assert.equal(snowStep(4), 0);
  S.weather = 'Clear';
  S.snow[4] = 1;
  assert.equal(snowStep(4), 0);
  snowfall(1);
  assert.equal(S.snow[4], 0);
  for (let t = 0; t < 460; t++) {
    S.seconds = t;
    snowfall(1);
    for (let r = 0; r < 9; r++) if (climate(r, t).wx !== 'Snow') assert.equal(snowStep(r), 0);
  }
});
simulation('Weapon catalog fires, swings, spends ammunition and checks cover', () => {
  const weapons = all.filter((i) => i.group === 'Weapons');
  assert(weapons.length >= C.weapons.length + C.melee.length);
  for (const i of weapons) {
    S.load = [i.id, 'saber'];
    P = hero();
    bullets.length = 0;
    if (i.gun) {
      fire(i);
      assert.equal(S.ammo[i.id], i.magazine - 1);
      assert(bullets.length > 0);
      for (let b of bullets) assert([b.a, b.n, b.v, b.range].every(Number.isFinite), i.id);
      projectiles(1 / 60);
    } else {
      S.stamina = 100;
      swing(i, true);
      assert(P.swing > 0);
      assert(S.stamina < 100);
    }
  }
  const fountain = props.find((o) => o.id === 'n13');
  assert(!clearLine({ x: fountain.x - 100, y: fountain.y }, { x: fountain.x + 100, y: fountain.y }));
});
simulation('The Locksmith routes around the market furniture and can fight from all sides', () => {
  for (const [x, y] of [
    [-400, 140],
    [-395, 16],
    [-733, 98],
    [-890, 105],
    [-440, 330],
    [-585, 432],
    [-280, 121],
    [-719, -134],
    [-230, 15],
    [-720, 438],
    [-240, 0],
    [-505, -148],
    [-394, -210],
  ]) {
    const b = bosses[13],
      f = spawn(b.x, b.y, 4, 'boss', b);
    Object.assign(S, safeAt(x, y));
    f.aggro = true;
    P.inv = 100;
    for (let i = 0; i < 600; i++) think(f, 1 / 60);
    assert(f.count >= 3, 'stuck aiming at ' + x + ',' + y);
    assert(!obstacle(f.x, f.y, f.rad));
    Object.assign(S, { x: 520, y: 1000 });
    f.returning = true;
    for (let i = 0; i < 740 && f.returning; i++) {
      S.x = f.x + 590;
      S.y = f.y;
      think(f, 1 / 60);
    }
    assert(!f.returning, 'failed to get home');
  }
});

simulation(
  'Every vault side room has an unbroken passage in both directions with a usable switch or coffer',
  () => {
    let rooms = 0,
      slots = new Set();
    for (let v = 0; v < 18; v++)
      for (let d = 0; d < 3; d++) {
        enterDepth(v, d);
        const u = chamber;
        assert.equal(u.wings.length, d === 2 ? 2 : 1);
        for (const room of u.wings) {
          rooms++;
          slots.add(room.slot);
          const act = u.sites.find((o) => o.slot === room.slot);
          assert(act);
          assert(asset(act.id));
          assert(!obstacle(act.x, act.y, 13));
          const y = u.y + room.port;
          const p = { x: u.x + (u.w - 79) * room.s, y };
          const x = p.x;
          const width = room.x0 - u.w + 159;
          assert.equal(obstacle(p.x, p.y, 13), false);
          slide(p, room.s * width, 0);
          assert(Math.abs(p.x - x - room.s * width) < 0.1);
          assert(route({ ...p, rad: 13 }, act, 70).length > 0);
          slide(p, -room.s * width, 0);
          assert(Math.abs(p.x - x) < 0.1);
          assert(obstacle(u.x + room.s * (u.w + 37), y - room.width - 1, 13));
          assert(obstacle(u.x + room.s * (u.w + 37), y + room.width + 1, 13));
          const keys = (S.keys = 2);
          useAnnex(act);
          assert(act.opened);
          useAnnex(act);
          assert.equal(S.keys, keys - Number(room.secret));
          if (!room.secret) assert(u.disarmed);
        }
        surface();
      }
    assert.equal(rooms, 72);
    assert.equal(slots.size, rooms);
  },
);

simulation('Each commander style has four separate action strips and every field role has two', () => {
  const sheets = new Set();
  function checkActions(f, orders, count) {
    const variants = new Set();
    for (const action of new Set(orders)) {
      Object.assign(f, { cast: 0, flash: 0, rush: 0, recovery: 0, stun: 0 });
      telegraph(f, action);
      const sheet = attackStrip(f);
      assert(asset(sheet), sheet);
      sheets.add(sheet);
      variants.add(sheet);
      f.cast = f.wind * 0.56;
      assert.equal(drawingFrame(f), 1, sheet + ' windup');
      f.cast = 0;
      execute(f);
      assert.equal(attackStrip(f), sheet);
      assert.equal(drawingFrame(f), 2, sheet + ' contact');
      f.flash = 0;
      f.rush = 0;
      assert.equal(attackStrip(f), sheet);
      assert.equal(drawingFrame(f), 3, sheet + ' recovery');
      f.recovery = 0;
      assert.equal(drawingFrame(f), 0);
    }
    assert.equal(
      variants.size,
      count,
      'missing distinct action in ' + arts(f) + ' ' + [...variants].join(', '),
    );
  }
  P.inv = 100;
  for (const b of bosses) {
    const actions = [...captainTactics[b.mode], bossCloser[b.mode]];
    if (b.mode === 4 || b.mode === 5) actions.push('signal');
    checkActions(
      foes.find((f) => f.boss === b),
      actions,
      4,
    );
  }
  for (const role of roles) {
    const f = spawn(0, 140, 4, role);
    checkActions(f, patrolMoves[role], 2);
  }
  assert.equal(sheets.size, 15 * 4 + 9 * 2);
});
simulation('The bugler warns and fires the same three lines, even without allies', () => {
  foes.length = 0;
  const f = spawn(0, 141, 4, 'officer');
  Object.assign(S, { x: 20, y: 230 });
  telegraph(f, 'rally');
  const warnings = angles(f);
  assert.equal(warnings.length, 3);
  assert.equal(new Set(warnings).size, 3);
  S.x = 140;
  execute(f);
  assert.deepEqual(
    bullets.map((b) => b.a),
    warnings,
  );
  assert(bullets.every((b) => b.enemy && b.kind === 'rally'));
});
simulation(
  'Each road and railway crossing provides a clear deck, attached banks and a continuous channel',
  () => {
    // The south train is on the viaduct at boot. Let all three trains
    // clear the decks before testing the full pedestrian corridor.
    assert(obstacle(trainX(1, 0), 2273, 13));
    S.seconds = 9.8;
    for (const col of [-1, 0, 1]) {
      let last;
      for (let y = -WY; y <= WY; y += 2) {
        const mid = river(col, y);
        if (last != null) assert(abs(mid - last) < 4, 'channel step at ' + col + ' ' + y);
        last = mid;
      }
      for (const y of [-4000, -3000, -2000, -1000, 0, 1000, 2000, 3000, 4000, -3727, -727, 2273]) {
        const x = river(col, y);
        for (let dy = 0; dy < 110; dy += 7) {
          assert(abs(river(col, y + dy) - x) < 3);
          assert(bankSpan(y + dy) >= 155);
        }
        for (let u = -205; u <= 205; u += 5)
          assert(!obstacle(x + u, y, 13), 'blocked span ' + col + ' ' + y + ' ' + u);
      }
    }
  },
);

simulation(
  'All 68 wearable pieces can be earned in combat. The 14 trophies stay behind their guardians',
  () => {
    const gear = all.filter((i) => i.group === 'Armor');
    assert.equal(gear.length, 68);
    const rewards = new Set([
      ...bossDrops,
      ...vaultRoster.flat(2).map((i) => i.id),
      ...guardGear.flat(2).map((i) => i.id),
    ]);
    const outfits = gear.filter((i) => i.slot === 'armor');
    assert.equal(outfits.length, 43);
    for (const k of keepers) {
      assert(k.need >= 5 && k.need <= 9);
      for (const id of k.drops) {
        assert(
          !stock.includes(id) && !starter.includes(id) && !rewards.has(id),
          id + ' leaked into an earlier pool',
        );
        assert.equal(originFor(id).keeper, k);
        rewards.add(id);
      }
    }
    for (const a of gear) assert(rewards.has(a.id), a.id);
    for (const who of ['nyx', 'pearl']) {
      for (const fit of ['base', ...outfits.map((o) => o.id)]) {
        assert(asset(who + '-' + fit));
        if (matchingHelm(fit)) assert(asset(who + '-' + fit + '-worn'));
      }
    }
    assert.equal(keeperOf('armor_7').need, 9);
    assert.equal(keeperOf('armor_6').need, 7);
  },
);

simulation(
  'Three floors, three linked halls and four honor guards precede each trial. Returning unlocks a direct retry',
  () => {
    const freed = Array.from({ length: 9 }, (_, i) => i);
    const signet = new Set();
    for (const k of keepers) {
      const v = k.v,
        r = k.r;
      S.dead = freed.slice(0, k.need - 1);
      S.clears[v] = 1;
      tryPassage(k);
      assert.equal(chamber, null, 'premature entrance');
      S.dead.push(13, 17, 19, 42);
      assert(!trialOpen(k), 'a minor boss counts toward liberation');
      S.dead = freed.slice(0, k.need);
      S.clears[v] = 0;
      tryPassage(k);
      assert.equal(chamber, null, 'uncleared vault');
      const start = groundPoint(S);
      enterDepth(v);
      for (let depth = 0; depth < 3; depth++) {
        assert.equal(chamber.depth, depth);
        assert(!chamber.trial);
        const id = chamber.door.id;
        assert.equal(id, 'gate' + r);
        assert.equal(gateTravel(chamber, S.seconds), 0);
        hit(
          foes.find((f) => f.elite),
          1e6,
          0,
          0,
          true,
        );
        assert.equal(chamber.door.id, id, 'archway changed material');
        assert.equal(gateTravel(chamber, S.seconds), 0);
        assert(gateTravel(chamber, S.seconds + 0.47) > 0.3 && gateTravel(chamber, S.seconds + 0.47) < 0.7);
        assert.equal(gateTravel(chamber, S.seconds + 1), 1);
        useStairs();
      }
      const u = chamber;
      assert.equal(u.routeTo, k);
      assert(!hasShortcut(k));
      enterDepth(v, 2, k);
      assert.equal(chamber, u, 'shortcut works before reaching door');
      assert.equal(u.path.length, 5);
      assert.equal(foes.length, 4);
      assert(!obstacle(S.x, S.y, 13));
      // Check the entire route at the playable radius, through both joins
      // in each direction. Check rails from the same geometry as drawing.
      const spots = [groundPoint(S)];
      for (let i = 4; i >= 0; i--) {
        const b = u.path[i];
        if (i % 2) {
          const y = u.y + (b.y0 + b.y1) * 0.5;
          spots.push({ x: u.x + b.x, y: u.y + b.y1 + 77 }, { x: u.x + b.x, y: u.y + b.y0 - 88 });
          for (let s of [-1, 1]) {
            assert(!obstacle(u.x + b.x + s * (b.w - 15), y, 13));
            assert(obstacle(u.x + b.x + s * (b.w - 8), y, 13));
          }
        } else if (i) spots.push({ x: u.x, y: u.y + (b.y0 + b.y1) * 0.5 });
      }
      spots.push(u.door);
      for (let i = 1; i < spots.length; i++) {
        assert(clearLine(spots[i - 1], spots[i], 13, false), k.name + ' blocked span');
        assert(clearLine(spots[i], spots[i - 1], 13, false));
      }
      for (const guard of foes) {
        assert(guard.retainer && guard.sentry && guard.hp > 900);
        assert(!obstacle(guard.x, guard.y, guard.rad));
        passageStep(u);
        assert(!u.won);
        useStairs();
        assert.equal(chamber, u);
        hit(guard, 1e6, 0, 0, true);
      }
      passageStep(u);
      assert(u.won);
      assert.equal(u.door.id, 'gate' + r);
      assert(!hasShortcut(k));
      const med = S.med;
      useStairs();
      assert(hasShortcut(k));
      assert.equal(S.med, med + 2);
      assert.equal(chamber.trial, k);
      assert(!obstacle(S.x, S.y, 13));
      const f = chamber.guardian;
      assert(!obstacle(f.x, f.y, f.rad));
      assert(f.hp >= 15400);
      assert(keeperDamage(f) >= 87);
      assert.equal(f.boss, k);
      assert.equal(new Set(k.moves).size, 4);
      assert(k.moves.includes('rush'));
      assert.equal(attackStrip(f), 'keeper' + k.index + '-0');
      for (const [j, kind] of k.moves.entries()) {
        telegraph(f, kind);
        const strip = attackStrip(f);
        signet.add(strip);
        assert.equal(strip, 'keeper' + k.index + '-' + j);
        assert(asset(strip));
        assert(f.cast <= 0.501 && f.cast >= 0.33);
        f.cast = 0;
        execute(f);
        assert.equal(pose(f), 2);
        f.rush = f.flash = f.recovery = 0;
      }
      assert.equal(gateTravel(chamber, S.seconds), 0);
      useStairs();
      assert.equal(chamber.trial, k);
      if (f.vanish > 0) {
        hit(f, 1e6, 0, 0, true);
        assert(!chamber.won, 'disappearing oracle can still be hit');
        timer(f, 1, enemyTimers);
      }
      hit(f, 1e6, 0, 0, true);
      assert(chamber.won, k.name);
      assert.equal(chamber.door.id, 'gate' + r);
      assert(foes.every((e) => !e.hp));
      assert(k.drops.every((id) => S.bag.includes(id)));
      assert(S.trials.includes(k.index));
      assert.equal(victory.id, k.item);
      assert(fallen.some((d) => d.actor === f));
      useStairs();
      assert.equal(chamber, null);
      assert.equal(dist(start, S), 0);
      tryPassage(k);
      assert.equal(chamber.trial, k);
      assert.equal(S.med, med + 5, 'shortcut duplicated free supplies');
      const before = S.scrap,
        rematch = chamber.guardian;
      hit(rematch, 1e6, 0, 0, true);
      assert.equal(victory.id, k.item);
      assert.equal(victory.duplicate, 4 + items[k.item].rarity * 2);
      assert.equal(S.scrap, before + 34 + victory.duplicate);
      assert.equal(S.bag.filter((id) => id === k.item).length, 1);
      winTrial(rematch);
      assert.equal(S.scrap, before + 34 + victory.duplicate, 'repaid the same win');
      surface();
    }
    assert.equal(signet.size, 56);
    assert.equal(S.passages.length, 14);
    assert.equal(S.trials.length, 14);
  },
);

simulation(
  'All enemy appearances play their own four defeat frames. Dead units lose collision, attacks and rewards immediately',
  () => {
    const ids = new Set();
    const check = (f) => {
      const sheet = 'fall' + defeatIndex(f);
      ids.add(sheet);
      assert(asset(sheet));
      f.cast = 1;
      f.attack = 'claw';
      f.aggro = true;
      const old = S.kills[f.r];
      hit(f, 1e6, 0, 0, true);
      hit(f, 1e6, 0, 0, true);
      assert.equal(f.hp, 0);
      assert(!f.cast && !f.attack);
      assert.equal(S.kills[f.r], old + 1);
      const d = fallen.find((o) => o.actor === f);
      assert(d);
      assert.equal(d.sheet, sheet);
      assert.equal(fallen.filter((o) => o.actor === f).length, 1);
      const frames = new Set();
      for (let i = 0; i < 94; i++) {
        frames.add(defeatPose(d));
        stepFalls(1 / 60);
        victoryBeat(1 / 60);
      }
      assert.equal(frames.size, 4);
      assert(!fallen.includes(d));
      assert(!victory);
    };
    for (let n = 0; n < 15; n++) {
      let f = foes.find((e) => e.boss?.mode === n);
      Object.assign(S, safeAt(f.x, f.y + 85));
      check(f);
    }
    for (const role of roles) check(spawn(S.x + 64, S.y, 4, role));
    S.dead = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    for (const k of keepers) {
      S.clears[k.v] = 1;
      S.passages.push(k.index);
      enterDepth(k.v, 2, k);
      if (k.index === 0)
        for (const { index } of retainers) {
          const g = addGuard(chamber, index, 50, 105);
          for (const kind of patrolMoves[g.role].slice(0, 2)) {
            telegraph(g, kind);
            assert(asset(attackStrip(g)));
          }
          check(g);
        }
      check(chamber.guardian);
      surface();
    }
    assert.equal(ids.size, 46);
  },
);

simulation(
  'All 24 special orders work independently from gadgets and expire, including the bomber flight and payloads',
  () => {
    assert.equal(abilityBook.length, 24);
    for (const a of abilityBook) {
      S = fresh();
      P = hero();
      clearScene();
      P.inv = 0;
      S.hp = 60;
      S.rpg.xp = xpFloor(2);
      if (a.id !== S.special) assert(investOrder(S, a.id) && slotOrder(S, a.id, false));
      P.aim = 0;
      const e = spawn(S.x + 101, S.y, 4, 'guard');
      e.hp = e.max = 3000;
      assert(asset(a.icon));
      assert(useSpecial(), a.id);
      assert.equal(chargeLeft(S), a.cooldown);
      assert(!P.skill);
      assert(!useSpecial(), 'repeated ' + a.id);
      if (a.id === 'bomber') {
        assert.equal(sorties.length, 3);
        assert.equal(payloads.length, 9);
        for (let i = 0; i < 9; i++) {
          const b = payloads[i],
            plane = sorties[floor(i / 3)];
          const start = flightPosition(plane, b.release);
          const released = payloadPosition({ ...b, time: b.release });
          const impact = payloadPosition({ ...b, time: b.release + b.fall });
          assert(dist(start, released) < 0.001 && abs(start.z - released.z) < 0.001);
          assert(dist(b, impact) < 0.001 && abs(impact.z) < 0.001);
        }
      }
      if (a.id === 'aegis_field') {
        const hp = S.hp,
          b = P.barrier;
        hurt(21, e);
        assert.equal(S.hp, hp);
        assert(P.barrier < b);
      }
      if (a.id === 'mirror_ward') {
        const b = { x: S.x + 31, y: S.y, a: PI, range: 90, enemy: true, n: 20, source: e };
        bounceShot(b);
        assert(!b.enemy && b.n > 20 && b.range >= 640);
      }
      if (a.id === 'dashstep') assert(P.inv > 0 && !obstacle(S.x, S.y, 13));
      if (a.id === 'venom_fan') assert.equal(bullets.filter((b) => b.toxic).length, 7);
      if (a.id === 'overdrive') assert(P.overdrive > 0);
      if (a.id === 'smoke_bomb') {
        stepSpecials(1 / 60);
        assert(P.hide > 0);
      }
      for (let j = 0; j < 951; j++) {
        S.seconds += 1 / 60;
        timer(P, 1 / 60, playerTimers);
        stepSpecials(1 / 60);
        if (bullets.length) projectiles(1 / 60);
      }
      assert.equal(
        payloads.length + fields.length + sorties.length + flashes.length,
        0,
        a.id + ' never cleared',
      );
      if (
        [
          'bomber',
          'airstrike',
          'artillery',
          'cluster',
          'venom_fan',
          'gravity_well',
          'flame_burst',
          'frost_nova',
          'lightning',
          'shockwave',
          'vital_siphon',
          'orbiting_blades',
          'grapple_hook',
          'rocket_rain',
          'minefield',
          'reinforcements',
        ].includes(a.id)
      )
        assert(e.hp < e.max, a.id + ' did no damage');
      if (['medic_drop', 'vital_siphon', 'revival_beacon'].includes(a.id))
        assert(S.hp > 60, a.id + ' did not heal');
      S.seconds += a.cooldown;
      assert.equal(chargeLeft(S), 0);
    }
    S = fresh();
    clearScene();
    P.inv = 0;
    S.second = newScout();
    muster();
    mate().hp = 0;
    S.rpg.xp = xpFloor(4);
    assert(investOrder(S, 'revival_beacon') && slotOrder(S, 'revival_beacon', false));
    useSpecial();
    for (let i = 0; i < 119; i++) stepSpecials(1 / 60);
    assert.equal(mate().hp, 0);
    stepSpecials(0.05);
    assert(mate().hp > 0);
    clearScene();
    airRun(S, 1, 'enemy', 30);
    P.inv = 0;
    for (let j = 0; j < 150; j++) stepSpecials(1 / 60);
    assert(S.hp < life(S), 'hostile bombs never reached the scouts');
    enterDepth(0);
    S.specialAt = 0;
    assert(investOrder(S, 'bomber') && slotOrder(S, 'bomber', false));
    assert(useSpecial());
    assert.equal(sorties.length, 0, 'plane flew through vault ceiling');
    assert.equal(payloads.length, 9, 'indoor bombardment still works');
  },
);

simulation('Every keeper suit triggers its own animation, gameplay benefit and per-scout cooldown', () => {
  for (const k of keepers) {
    S = fresh();
    clearScene();
    P.inv = 0;
    P.aim = 0;
    grant(k.item);
    wear(S, items[k.item]);
    S.hp = life();
    S.second = newScout();
    muster();
    const n = k.index,
      t = spawn(S.x + 80, S.y, 4, 'guard');
    t.hp = t.max = 1200;
    const trait = armorTraits[k.item];
    assert(trait && asset('trait' + n));
    assert.equal(traitFor(S).row, n);
    assert(traitDetails(items[k.item], S).includes(trait.name));
    if (n === 0 || n === 6) swing(weapon(), true);
    if (n === 1 || n === 2 || n === 10) {
      dash(0, 1);
      hurt(35, t);
      assert.equal(S.hp, life());
      assert(P.counter);
      if (n === 1) assert.equal(bullets.length, 8);
      if (n === 2) assert(fields.some((s) => s.kind === 'frost_nova'));
      if (n === 10) assert(t.hp < 1200 && t.burn > 0);
    }
    if (n === 3) {
      S.hp -= 18;
      swing(weapon(), false);
      assert(t.poison > 0);
      assert.equal(armorGuard(S, 100, { kind: 'needle' }), 25);
      hit(t, t.hp * 2, 0, 0, false, S);
      assert.equal(S.hp, life() - 6);
    }
    if (n === 4) {
      dash(1, 0);
      assert.equal(armorGuard(S, 100, { kind: 'fire' }), 30);
      assert(fields.some((s) => s.kind === 'embers'));
    }
    if (n === 5) {
      dash(1, 0);
      assert(P.inv > 0.5);
      hit(t, 1e6, 0, 0, false, S);
      assert.equal(P.wardHP, 42);
      assert(!secondBody.wardHP);
    }
    if (n === 7) {
      S.active = 1;
      S.load[1] = 'trench_scattergun';
      for (let trigger = 1; trigger <= 3; trigger++) {
        fire(weapon());
        const batch = bullets.splice(0);
        assert(batch.length > 1);
        for (const b of batch) firearmTrait(b, t);
        if (trigger < 3) assert.equal(traitTime(S), 0, 'one shotgun volley triggered the kraken');
      }
      assert(t.chill >= 1.5 && t.hp < 1200);
      dash(1, 0);
      assert.equal(traitTime(S, 'ink'), 10);
      assert(fields.some((s) => s.kind === 'ink'));
    }
    if (n === 8 || n === 12 || n === 13) {
      S.stamina = 40;
      hurt(60, t);
      if (n === 8) assert.equal(S.stamina, 62);
      if (n === 12) {
        assert.equal(armorGuard(S, 100, t), 80);
        S.seconds += 2.1;
        assert.equal(armorGuard(S, 100, t), 100);
        S.seconds = 0;
      }
      if (n === 13) assert(bullets.length && armorGuard(S, 100, t) === 78);
    }
    if (n === 9) {
      P.chain = 1;
      P.combo = 2;
      swing(weapon(), false);
      assert(fields.some((s) => s.kind === 'star'));
    }
    if (n === 11) {
      mate().hp = 36;
      S.hp = 60;
      hurt(40, t);
      assert.equal(mate().hp, 72);
      assert(S.hp > 60);
    }
    assert(
      sigils.some((s) => s.row === n),
      k.name + ' missing drawn effect',
    );
    assert.equal(traitTime(S), trait.cooldown);
    assert(!spendTrait(S));
    assert.equal(traitTime(mate()), 0);
    assert(!spendTrait(mate()), 'Unequipped keeper suits cannot trigger');
    assert(manageGear(mate(), k.item, 0, true));
    assert(!equipped(S, k.item));
    assert(spendTrait(mate()));
    assert(manageGear(S, k.item, 0, true));
    assert(!equipped(mate(), k.item));
    wear(S, items[k.item]);
    wear(S, items[k.item]);
    assert(!spendTrait(S), 'equipment swap removed cooldown');
    S.seconds += trait.cooldown + 0.01;
    assert(spendTrait(S));
  }
});

simulation('Delayed kills, burning damage and reflected shots protect the scout who earned them', () => {
  for (const id of [
    'airstrike',
    'bomber',
    'artillery',
    'cluster',
    'minefield',
    'flame_burst',
    'mirror_ward',
  ]) {
    S = fresh();
    clearScene();
    S.second = newScout();
    muster();
    const p = mate();
    grant('armor_phaseweave');
    wear(p, items.armor_phaseweave);
    assert.equal(wear(S, items.armor_phaseweave), false, 'only one scout can wear the trophy');
    const t = spawn(p.x + 97, p.y, 4, 'guard');
    t.hp = t.max = 1;
    t.shield = 0;
    p.rpg.xp = xpFloor(2);
    assert(investOrder(p, id) && slotOrder(p, id, false));
    secondBody.aim = angle(p, t);
    assert(useSpecial(p), id);
    if (id === 'mirror_ward') shot(t, PI, 429, 13, 570, true, { source: t, kind: 'shot' });
    if (id === 'flame_burst') t.hp = orders[id].damage + 1;
    for (let tick = 0; tick < 240 && t.hp > 0; tick++) {
      stepSpecials(1 / 60);
      projectiles(1 / 60);
      if (t.burn) think(t, 1 / 60, p);
    }
    assert.equal(t.hp, 0, id + ' missed the target');
    assert.equal(secondBody.wardHP, 42, id + ' owner lost the ward');
    assert.equal(traitTime(S), 0, id + ' credited the wrong player');
    assert.equal(fallen.length, 1);
  }
  const source = { boss: keeperOf('armor_venomskin') };
  S.kit.armor = 'armor_venomskin';
  assert.equal(armorGuard(S, 80, { kind: 'knives', source }), 20);
  assert.equal(armorGuard(S, 80, { kind: 'knives' }), 80);
});

simulation('The 11 field specialties have distinct mechanics beyond the 14 trophy suits', () => {
  const equip = (id) => {
    S = fresh();
    clearScene();
    P.inv = 0;
    S.active = 1;
    grant(id);
    wear(S, items[id]);
    assert(traitDetails(items[id], S).includes(traitFor(S).name));
    S.ammo[weapon().id] = 0;
  };
  assert.equal(Object.keys(armorTraits).length, keepers.length + 11);
  equip('armor_lastwatch');
  dash(1, 0);
  hurt(19, { enemy: true, seen: new Set() });
  assert.equal(P.wardHP, 35);
  assert.equal(traitTime(S), 8);
  equip('armor_galeweave');
  loaded(S, P);
  assert.equal(traitSpeed(S, P), 1.15);
  assert.equal(armVolley(S), 1.2);
  assert.equal(armVolley(S), 1);
  equip('armor_rollshell');
  const guard = spawn(S.x + 43, S.y, 4, 'guard'),
    start = dist(S, guard);
  dash(1, 0);
  assert(dist(S, guard) > start);
  assert.equal(P.roll, 0.72 * 0.82);
  equip('armor_wayfarer');
  dash(1, 0);
  assert.equal(S.ammo[weapon().id], 3);
  assert.equal(traitSpeed(S, P), 1.14);
  equip('armor_blackglass');
  dash(1, 0);
  assert.equal(traitSpeed(S, P), 1.12);
  assert.equal(reloadFactor(S, P), 0.8);
  assert.equal(reloadFactor(S, P), 1);
  equip('armor_recon_reedrunner');
  assert.equal(traitSpeed(S, P), 1.15);
  equip('armor_recon_sluice');
  dash(1, 0);
  assert.equal(P.roll, 0.72 * 0.78);
  assert.equal(reloadFactor(S, P), 1.12);
  equip('armor_recon_railcoat');
  assert.equal(reloadFactor(S, P), 0.74);
  assert.equal(traitSpeed(S, P), 0.94);
  equip('armor_recon_lantern');
  dash(1, 0);
  assert.equal(S.ammo[weapon().id], 0);
  hurt(21, null);
  assert.equal(S.ammo[weapon().id], 3);
  equip('armor_recon_medic');
  S.second = newScout();
  muster();
  S.hp = mate().hp = 35;
  heal();
  assert.equal(mate().hp, 35 + round(0.24 * life(mate())));
  equip('armor_recon_rigger');
  dash(1, 0);
  assert.equal(P.roll, 0.72 * 1.15);
});

simulation(
  'The camp lessons give only basic supplies, allow either scout to practise and never farm kills',
  () => {
    S = newPatrol();
    P = hero();
    populate();
    assert.equal(region(), 4);
    assert.equal(lessonPoint(S)?.name, 'Saffron');
    assert.ok(campSafety(S));
    assert.equal(S.bag.length, 4);
    assert(S.bag.every((id) => items[id].rarity === 0));
    assert(foes.every((f) => dist(f, camps[4]) >= 430));
    const hp = S.hp;
    hurt(500);
    assert.equal(S.hp, hp);
    for (let i = 0; i < 4; i++) {
      const target = lesson();
      assert.equal(target.step, i);
      assert.equal(lessonPoint(target), target);
      assert(validLessons(S.orchard));
      finishLesson();
    }
    const f = foes.find((f) => f.practice);
    assert(f && dist(f, rangePost) < 1 && !obstacle(f.x, f.y, 15));
    assert.equal(S.ally, 0);
    assert.equal(S.med, 4);
    hit(f, 60, 0);
    assert.equal(S.orchard.hits, 0, 'An ally cannot finish training for the player');
    hit(f, 55, 0, 0, false, S);
    hit(f, 10, 0, 0, false, S);
    assert.equal(S.orchard.hits, 1, 'Only one credit per volley');
    S.second = newScout();
    S.seconds += 0.31;
    hit(f, 15, 0, 0, false, S.second);
    populate();
    const resumed = foes.find((f) => f.practice);
    assert.equal(resumed.hp, 1);
    hit(resumed, 13, 0, 0, false, S);
    assert.equal(lesson().step, 5);
    finishLesson();
    assert.equal(completedLessons(S), 3);
    assert.equal(S.coins, 33);
    assert.equal(S.scrap, 10);
    assert.equal(S.mark.name, 'Berlin market');
    assert.equal(S.kills[4], 0);
    assert.equal(S.opponents.length, 0);
    assert.equal(S.bag.length, 8);
    assert.equal(S.bag.filter((id) => isArm(items[id])).length, 4);
    assert(uniqueGear(S));
    assert(!campSafety(S));
    assert(!lesson());
    assert(validLessons(S.orchard));
    assert(!validLessons({ stage: 5, hits: 0 }));
    assert(!validLessons({ stage: 4, hits: 3 }));
    assert.equal(completedLessons(fresh()), 0);
  },
);
simulation('Front doors and full shop rows sort by depth across their whole sloped footprint', () => {
  assert(rows.length >= 9);
  for (const row of rows) {
    for (const count of [frontageSections(row), 66]) {
      const span = row.w / count;
      for (let k = 0; k < count; k++) {
        const x = row.x + (k + 0.5) * span,
          at = shopDepth(row, x, span);
        for (const edge of [x - span / 2 - 32, x, x + span / 2 + 32]) {
          const y = frontY(row, edge);
          assert(at < y + 1, 'Civilian on the doorstep must be visible');
          assert(at > y - 110, 'The rear lane must be behind the facade');
        }
      }
    }
  }
  for (const o of civilians)
    assert(!obstacle(o.hx, o.hy, 10), 'Civilian in an obstacle at ' + o.hx + ',' + o.hy);
});
simulation(
  'Legendary armor only comes from gated keepers. All early patrol rewards respect their tiers',
  () => {
    const legendary = all.filter((i) => i.rarity === 4);
    assert.equal(legendary.length, 14);
    for (const i of legendary) {
      const owner = keeperOf(i.id);
      assert(owner && owner.need >= 5 && owner.item === i.id);
      assert.equal(i.group, 'Armor');
      assert(!stock.includes(i.id));
    }
    assert(shopPool.every((i) => i.rarity <= 2));
    for (const b of bosses) {
      const i = items[bossDrops[b.id]];
      assert(i && i.rarity < 4);
      if (b.r === 4) assert.equal(i.rarity, b.major ? 2 : 1);
    }
    const lieutenant = bosses.find((b) => b.name === 'Lieutenant Ember');
    assert.equal(bossDrops[lieutenant.id], 'triplethunder');
    assert.equal(items.triplethunder.damage, 8);
    for (const floors of vaultRoster)
      for (const [depth, gear] of floors.entries()) for (const i of gear) assert.equal(i.rarity, depth + 1);
    S = newPatrol();
    for (const o of caches) {
      const i = items[supplyItem(o, o.rgn)];
      assert(stock.includes(i.id) && i.rarity < 3);
      if (o.title !== 'Cache' && o.rgn === 4) assert.equal(i.rarity, 1);
    }
    assert.deepEqual([...new Set(all.filter(canResearch).map((i) => i.rarity))], [0]);
    S.dead.push(lieutenant.id);
    assert.equal(max(...all.filter(canResearch).map((i) => i.rarity)), 1);
    S.dead.push(4, 3);
    assert.equal(max(...all.filter(canResearch).map((i) => i.rarity)), 2);
  },
);
simulation(
  'New patrol types add a small increase. Engaged opponents keep their HP and warning timing',
  () => {
    S = newPatrol();
    populate();
    const idle = foes.find((f) => !f.boss && f.r === 4 && f.role === 'guard');
    const casting = spawn(0, 124, 4, 'guard');
    casting.aggro = true;
    telegraph(casting, 'shot');
    const injured = spawn(0, 131, 4, 'guard');
    injured.hp--;
    const bare = { r: 4, role: 'guard' };
    assert.equal(zoneThreat(4), 1);
    assert.equal(idle.max, 46);
    for (let extra of [
      { boss: {} },
      { decoy: true },
      { retainer: {} },
      { practice: true },
      { raider: true },
      { source: 0 },
    ])
      patrolVictory({ ...bare, ...extra });
    assert.equal(S.opponents.length, 0);
    for (let i = 0; i < 14; i++) patrolVictory(bare);
    assert.equal(zoneThreat(4), 1);
    const wait = casting.wind;
    patrolVictory({ r: 5, role: 'knife' });
    assert.equal(threatLabel(4), '1.2 / 10');
    assert.equal(idle.max, 50);
    assert.equal(idle.threat, zoneThreat(4));
    assert.equal(injured.hp, 45);
    assert.equal(injured.max, 46);
    assert.equal(casting.wind, wait);
    assert.equal(casting.threat, 1);
    for (const role of ['officer', 'shield', 'sniper']) patrolVictory({ r: 4, role });
    assert.equal(threatLabel(4), '1.4 / 10');
    assert.equal(idle.max, 55);
    assert.equal(threatLabel(5), '6.4 / 10');
    assert.equal(idle.threat, zoneThreat(4));
    assert.equal(casting.max, 46);
    for (let t = 1; t < threatLimit; t++) {
      const first = { threat: t, phase: 1 },
        next = { threat: t + 1, phase: 1 };
      assert(enemyHealth(false, 'guard', t) < enemyHealth(false, 'guard', t + 1));
      assert(enemyForce(first) < enemyForce(next));
      assert(warningPace(first) > warningPace(next));
      assert(recoveryPace(first) > recoveryPace(next));
      assert(projectilePace(first) < projectilePace(next));
    }
    assert.equal(warningPace({ boss: { keeper: true }, threat: 6 }), 1);
    assert.equal(projectilePace({ retainer: {}, threat: 6 }), 1);
    populate();
    assert.equal(foes.find((f) => !f.boss && f.r === 4 && f.role === 'guard').max, idle.max);
  },
);
simulation('Tougher guards find a clear firing lane around cover and punish standing still faster', () => {
  const skirmish = (types, r) => {
    S = { ...fresh(), opponents: roles.slice(0, types), x: 0, y: 115 };
    clearScene();
    P = hero();
    const f = spawn(252, 115, r, 'guard');
    f.aggro = true;
    Math.random = seed(231);
    for (let k = 0; k < 60 * 12 && S.hp > 0; k++) {
      S.seconds += 1 / 60;
      updateCombat(1 / 60, { x: 0, y: 0 }, false);
    }
    return { hp: S.hp, elapsed: S.seconds };
  };
  const [a, b, c, d] = [skirmish(0, 4), skirmish(2, 4), skirmish(5, 4), skirmish(5, 5)];
  assert(a.hp > b.hp && b.hp > c.hp && c.hp > 0);
  assert.equal(d.hp, 0);
  assert(d.elapsed < 10);
});
