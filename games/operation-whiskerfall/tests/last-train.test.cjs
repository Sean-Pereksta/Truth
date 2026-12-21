'use strict';
// Run the shipped classic scripts in their release order, including the real
// save reader. Only browser I/O is replaced.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path'),
  vm = require('node:vm');
const read = (name) => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const scripts = [...read('crossing.html').matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
function fieldTest(name, run, ...args) {
  test(name, () => {
    const box = vm.createContext({ assert, console, matchMedia: () => ({ matches: false }) });
    vm.runInContext('window=globalThis', box);
    for (const src of scripts) {
      if (/(paint|paving|life|telegraphs|menus)\.js$/.test(src)) continue;
      const script = src.endsWith('game.js') ? read(src).split('boot().catch')[0] : read(src);
      vm.runInContext(script, box, { filename: src });
    }
    vm.runInContext(
      `
      Math.random = seed(8105);
      let menu='',pageRegion=4,lastRad=0,site = null;
      save=()=>{};tone=()=>{};
      const toast=()=>{},reveal=()=>{},show=name=>{menu=name;}, weather=()=>climate(region(),S.seconds).wx;
      function roundTrip(s=S) {
        const saved = parseSave(JSON.stringify(s));
        assert(saved,'save rejected at '+s.story?.chapter+'/'+s.story?.step+' '+JSON.stringify(s.story?.side));
        return saved;
      }
      makeWorld();populate();
    `,
      box,
    );
    vm.runInContext('(' + run.toString() + ')(...' + JSON.stringify(args) + ')', box, { filename: name });
  });
}
fieldTest('Pawprints stay still, appear ahead, dissolve underfoot and retire on a turn', () => {
  const cat = { x: 0, y: 0 },
    goal = { x: 1010, y: 0 },
    trail = new Pawprints(48, 1);
  const path = [{ x: 0, y: 0 }, { x: 410, y: 0 }, goal];
  const frameAt = (t) => trail.follow(cat, goal, t, path);
  const history = new Map();
  for (let i = 0; i < 180; ++i) {
    if (i > 32) cat.x += 3;
    const list = frameAt(i / 60);
    if (i === 32) assert(list.length > 0 && list.length <= 4);
    if (i === 99) assert(list.length > 4 && list.length <= 7);
    for (const print of list) {
      assert(print.x >= cat.x);
      assert(print.alpha > 0 && print.alpha <= 1);
      if (!history.has(print.at)) history.set(print.at, []);
      history.get(print.at).push({ ...print });
    }
  }
  const record = history.get(48 * 13.25);
  assert(record.length > 35);
  assert(record.every((p) => p.x === record[0].x && p.y === record[0].y));
  assert(record[0].alpha < 0.06 && record.at(-1).alpha < 0.06);
  assert(Math.max(...record.map((mark) => mark.alpha)) > 0.89);
  assert(record.slice(-10).every((m, i, list) => i === 0 || m.alpha < list[i - 1].alpha));
  const point = { x: cat.x, y: 400 };
  assert(trail.follow(cat, point, 3).some((m) => m.x > cat.x + 20));
  for (let i = 1; i <= 90; i++) trail.follow(cat, point, 3 + i / 60);
  const idle = trail.follow(cat, point, 4.5);
  assert(idle.length > 0 && idle.length <= 4 && idle.every((m) => Math.abs(m.x - cat.x) < 6));
  assert.deepEqual(trail.follow(cat, point, 4.5), idle);
  trail.follow(cat, null, 4.6);
  assert.equal(trail.follow(cat, null, 4.9).length, 0);
});
fieldTest('A legacy patrol keeps ranks, both builds and paid work. Only unpaid work can be collected', () => {
  S.second = newScout();
  S.rank = { saber: 5, woodland_carbine: 2, armor_0: 4 };
  S.dead = [4, 13];
  S.seen = [17, 19];
  S.missions = [28];
  S.special = 'bomber';
  S.second.special = 'artillery';
  for (const p of [S, S.second]) delete p.rpg;
  delete S.story;
  delete S.workbench;
  S = roundTrip();
  assert.deepEqual(S.rank, { saber: 44, woodland_carbine: 12, armor_0: 4 });
  assert(S.rpg.xp > 0 && S.second.rpg.xp === S.rpg.xp);
  assert.equal(S.special, 'bomber');
  assert.equal(S.second.special, 'artillery');
  assert.deepEqual(S.rpg.free, ['airstrike', 'bomber']);
  assert.deepEqual(S.second.rpg.free, ['medic_drop', 'artillery']);
  assert(!redeemLegacy(28));
  nextStage('s31', 3);
  S.story.rooms['s31.3'] = 1;
  S = roundTrip();
  assert(redeemLegacy(31));
  assert.equal(S.story.rooms['s31.3'], undefined);
  assert(redeemLegacy(34));
  const paid = S.coins,
    xp = S.rpg.xp;
  S = roundTrip();
  assert(!redeemLegacy(34));
  assert.equal(S.coins, paid);
  assert.equal(S.rpg.xp, xp);
  assert.equal(S.rank.saber, 44);
});
fieldTest('The album remembers the race and the neighbors present on the first showing', () => {
  S.story.visit = newVisit('home');
  S.story.visit.finish = 0;
  S.story.films = ['opening'];
  rememberFilm('opening');
  S.story.visit = null;
  S.story.chapter = 31;
  S.missions = [35];
  for (const id of ['armband', 'rollcall', 'homecoming']) {
    S.story.films.push(id);
    rememberFilm(id);
  }
  const script = (id) =>
    screenplay(id)
      .map((b) => b.text)
      .join(' ');
  assert.match(script('opening'), /Our champion/);
  assert.match(script('rollcall'), /A whole company/);
  assert.match(script('rollcall'), /One call answered/);
  const atDinner = recordedScenes.map(script);
  S.missions.push(16, 28, 31, 50);
  S.dead.push(14);
  S.story.bosses[14] = 0;
  S = roundTrip();
  assert.deepEqual(atDinner, recordedScenes.map(script));
  assert.deepEqual(S.story.memories.homecoming, { neighbors: [35], mercy: 0 });
  const altered = JSON.parse(JSON.stringify(S));
  altered.story.memories.rollcall.neighbors.push(201);
  assert(!parseSave(JSON.stringify(altered)));
  delete S.story.memories;
  S = roundTrip();
  assert.match(script('opening'), /Two champions/);
  assert.match(script('armband'), /Tell the doctor/);
  assert.deepEqual(S.story.memories.homecoming, { neighbors: S.missions, mercy: 1 });
});
fieldTest(
  'Both scouts can answer or leave all 21 camp conversations and keep the replies in their journal',
  () => {
    const initial = S;
    assert.equal(new Set(campMoments.map((m) => m.id)).size, 21);
    for (let i = 0; i < 7; i++) assert(!pendingMoment(i));
    for (const choice of [0, 1]) {
      S = roundTrip(initial);
      if (choice) S.second = newScout();
      S.story.chapter = 31;
      S.story.films = filmList.slice();
      S.dead = zones.map((z) => z.r);
      S.story.choices = { pearl: choice, fritz: choice, rain: choice, evidence: choice };
      S.missions = sideStories.filter((q) => q.ally != null).map((q) => q.id);
      const xp = S.rpg.xp,
        coins = S.coins;
      for (let n = 0; n < 7; n++) {
        playerMenu = choice;
        for (let k = 0; k < 3; k++) {
          const m = pendingMoment(n);
          assert(m);
          fireTalk(n);
          assert.equal(encounter.who, friendNames[n]);
          if (n === 3 || n > 4 || !choice) assert.equal(encounter.campScene.listener, 'Nyx');
          if (choice && n === 4) assert.equal(encounter.campScene.listener, 'Pearl');
          assert.equal(encounter.answers.length, 2);
          respond('close');
          assert.equal(menu, 'camp');
          assert.equal(pendingMoment(n), m);
          fireTalk(n);
          respond('reply', choice);
          assert.equal(encounter.text, m.replies[choice][1]);
          respond('reply', 0);
          assert.equal(menu, 'camp');
          S = roundTrip();
          assert.equal(S.story.conversations[m.id], choice);
          assert(savedConversations(n).includes(m.replies[choice][0]));
          assert(savedConversations(n).includes(m.replies[choice][1]));
        }
        assert(!pendingMoment(n));
        assert(!wantsToTalk(n));
      }
      assert.equal(S.coins, coins);
      assert.equal(S.rpg.xp, xp);
      assert(S.story.meals > S.seconds);
      assert.equal(Object.keys(S.story.conversations).length, 21);
      S.story.conversations.inquiry = 2;
      assert(!parseSave(JSON.stringify(S)));
      delete S.story.conversations;
      S = roundTrip();
      assert.equal(pendingMoment(3).id, 'dishes');
    }
  },
);
fieldTest('Switching tracked quests preserves both numbered pins through the credits', () => {
  S.story.chapter = 30;
  for (const k of ['s28', 's29']) assert(pinQuest(k, false));
  assert(pinQuest('s29', true));
  assert.deepEqual(roundTrip().story.pins, ['s28', 'main']);
  assert(pinQuest('main', true));
  assert.deepEqual(roundTrip().story.pins, ['s28', 's29']);
  assert(pinQuest('s29', true));
  assert(finishChapter('main', campaign[30]));
  S = roundTrip();
  assert.equal(questFocus(), 's29');
  assert.deepEqual(S.story.pins, ['s28']);
  assert(pinQuest('s28', true));
  assert.deepEqual(roundTrip().story.pins, ['s29']);
});
fieldTest(
  'All 97 weapons reach level 50. Costs, perks and fractional damage match the combat figures',
  () => {
    const gear = all.filter(isArm);
    assert.equal(gear.length, 97);
    S.bag = all.map((i) => i.id);
    S.found = [...S.bag];
    S.scrap = 100000;
    S.parts.fill(2000);
    const armor = items.armor_0,
      gun = items.woodland_carbine,
      saber = items.saber;
    assert.equal(maxRank(armor), 5);
    assert(Math.abs(rankScale(armor, 5) - 1.64) < 1e-10);
    assert(!improveWeapon(armor, 1));
    assert(!pickWeaponPerk(gun, 20, 0));
    const dummy = {};
    const hitPower = weaponPower(gun, S, 2);
    const total = Array.from({ length: 20 }, () => damageDealt(dummy, hitPower)).reduce((a, b) => a + b);
    assert.equal(total, Math.round(hitPower * 20));
    assert(total > 20 * weaponPower(gun, S, 1));
    for (const [index, item] of gear.entries()) {
      const start = weaponPower(item, S, 1),
        cost = weaponCost(item, 49);
      const before = S.scrap,
        parts = S.parts[item.region];
      for (const count of [1, 8, 10, 10, 10, 10]) {
        const prior = level(item.id);
        assert(improveWeapon(item, count));
        const n = level(item.id);
        assert.equal(n, prior + count);
        assert(Math.abs(weaponPower(item, S) - start * (1 + 0.015 * (n - 1))) < 1e-8);
        if (n === 20 || n === 40) {
          const choice = item === saber ? 1 : item === gun ? 0 : index % 2;
          assert(pickWeaponPerk(item, n, choice));
          assert(!pickWeaponPerk(item, n, 1 - choice));
        }
      }
      assert.equal(before - S.scrap, cost.scrap);
      assert.equal(parts - S.parts[item.region], cost.parts);
      assert.equal(reclaimParts(item), Math.floor(cost.parts / 2));
      assert.equal(weaponStage(item), 5);
      assert(!improveWeapon(item, 1));
    }
    assert.equal(weaponReload(gun), gun.reload * 0.76);
    assert.equal(weaponReach(saber), saber.range + 17);
    assert(bladeInterval(saber) < 1 / saber.rate);
    assert.equal(weaponSpread(gun, S), gun.spread * 0.86);
    assert.deepEqual(roundTrip().workbench, S.workbench);
  },
);
fieldTest('Every authored location lands on walkable ground in the right region', () => {
  assert.equal(campaign.length, 31);
  assert.equal(sideStories.length, 63);
  assert.equal(new Set(sideStories.map((q) => q.title)).size, 63);
  const sites = new Set();
  for (const q of [...campaign, ...sideStories])
    for (const step of q.steps) {
      for (const place of [step.place, step.to].filter(Boolean)) {
        assert(places[place] || Array.isArray(place), q.title + ' / ' + place);
        const p = storySpot(step.r, place);
        assert.equal(zone(p.x, p.y), step.r, q.title + ' / ' + place);
        assert(!obstacle(p.x, p.y, 13, false, true), q.title + ' / ' + place);
        sites.add(p);
      }
      if (step.type === 'collect')
        for (const p of pickupSites(step)) {
          assert(!obstacle(p.x, p.y, 13, false, true));
          assert.equal(zone(p.x, p.y), step.r, q.title + ' ' + JSON.stringify(p));
        }
    }
  assert(sites.size > 100);
});

fieldTest(
  'Each item has one owner in co-op, even after a trade, rejoin, automatic hat or legacy import',
  () => {
    S = newPatrol();
    S.second = newScout();
    assert(uniqueGear(S));
    assert.deepEqual(S.load, ['saber', 'woodland_carbine']);
    assert.deepEqual(mate().load, ['field_pistol', 'melee_0']);
    assert.equal(S.bag.filter((id) => isArm(items[id])).length, 4);
    assert(!manageGear(S, 'field_pistol', 0));
    assert(manageGear(S, 'field_pistol', 0, true));
    assert.equal(mate().load[0], 'saber');
    assert(uniqueGear(S));
    grant('armor_4');
    assert(manageGear(S, 'helmet_4'));
    assert(manageGear(mate(), 'armor_4'));
    assert(!mate().kit.helmet);
    assert(!manageGear(mate(), 'helmet_4'));
    assert(manageGear(mate(), 'helmet_4', 0, true));
    assert(uniqueGear(S));
    assert(manageGear(mate(), 'smoke', 0, true));
    assert.equal(S.kit.gadget, 'signal_ruby');
    assert(uniqueGear(roundTrip()));
    mate().load = [...S.load].reverse();
    mate().kit = { ...S.kit };
    S = roundTrip();
    assert(uniqueGear(S));
    const oldBag = S.bag.length;
    S = roundTrip();
    assert.equal(S.bag.length, oldBag);
    S.orchard = null;
    Object.assign(S, { x: bosses[4].x - 128, y: bosses[4].y });
    muster();
    const major = foes.find((f) => f.boss?.id === 4);
    hit(major, 100000, 0, 0, true, mate());
    assert(uniqueGear(S));
    assert.equal(mate().kit.gadget, 'hook');
    assert(uniqueGear(roundTrip()));
  },
);

fieldTest(
  'All 32 abilities can be mastered both ways. Payloads expire and slots keep separate recharge clocks',
  () => {
    assert.equal(allOrders.length, 32);
    assert.equal(Object.keys(paths).length, 32);
    for (const alt of [0, 1])
      for (const a of allOrders) {
        S = fresh();
        S.story.chapter = 31;
        S.missions = [17, 31];
        S.rpg.xp = maxExperience;
        clearScene();
        P = hero();
        S.second = newScout();
        muster();
        const p = mate();
        S.x = 0;
        S.y = 143;
        p.x = 28;
        p.y = 150;
        P.aim = secondBody.aim = 0;
        const target = spawn(S.x + 116, S.y, 4, 'guard');
        target.hp = target.max = 500000;
        if (a.id === S.special) assert(investOrder(S, 'medic_drop') && slotOrder(S, 'medic_drop', false));
        else assert(investOrder(S, a.id));
        assert(slotOrder(S, a.id, true), a.id);
        for (let rank = 2; rank <= 10; rank++) {
          if ([5, 10].includes(rank)) assert(!investOrder(S, a.id));
          assert(investOrder(S, a.id, alt), a.id);
          assert.equal(orderRank(S, a.id), rank);
        }
        assert(!investOrder(S, a.id, alt));
        assert.equal(unspent(S).mastery, 15);
        assert.equal(unspent(p).mastery, 25);
        const boosted = orderBoost(S, a);
        assert(boosted.potency > 1 && boosted.spread > 1 && boosted.cooldown < a.cooldown);
        if (a.id === 'medics_call') p.hp = 0;
        assert(useSpecial(S, true), a.id);
        assert(!useSpecial(S, true));
        assert(chargeReserve(S) > 0);
        assert.equal(chargeLeft(S), 0);
        assert.equal(chargeReserve(p), 0);
        if (a.id === 'airstrike') assert.equal(payloads.length, alt ? 7 : 3);
        if (a.id === 'nine_lives') {
          P.inv = 0;
          hurt(100000, null, S);
          assert(S.hp > 0 && !P.lifeAt && P.inv > 1);
        }
        const restored = roundTrip();
        assert.equal(orderRank(restored, a.id), 10);
        assert.equal(chargeReserve(restored), chargeReserve(S));
        for (let frame = 0; frame < 1400; frame++) {
          S.seconds += 1 / 30;
          stepSpecials(1 / 30);
          projectiles(1 / 30);
        }
        if (a.id === 'medics_call') assert(p.hp > 0);
        assert.equal(fields.length + payloads.length + sorties.length, 0, a.id);
      }
  },
);

fieldTest(
  'Mastery buys ranks and unlocks independently. Protected slots cannot cast unpaid abilities',
  () => {
    S = newPatrol();
    S.orchard = null;
    S.second = newScout();
    for (const p of squad()) {
      assert.equal(allOrders.filter((a) => canOrder(a, p)).length, 1);
      assert.equal(orderRank(p, p.special), 1);
      assert.equal(unspent(p).mastery, 0);
      assert(!investOrder(p, 'bomber'));
      assert(!slotOrder(p, 'bomber', false));
    }
    S.special = 'bomber';
    assert(!useSpecial());
    assert(!parseSave(JSON.stringify(S)));
    S.special = 'airstrike';
    S.rpg.xp = xpFloor(2);
    assert(!investOrder(S, 'invention'));
    assert(investOrder(S, 'bomber'));
    assert(!investOrder(S, 'bomber'));
    assert(!slotOrder(S, 'bomber', true));
    assert(slotOrder(S, 'bomber', false));
    assert(!canOrder(orders.bomber, mate()));
    S = roundTrip();
    assert.equal(orderRank(S, 'bomber'), 1);
    S.rpg.xp = xpFloor(6);
    assert(investOrder(S, 'bomber'));
    assert(slotOrder(S, 'airstrike', true));
    assert(investOrder(S, 'thunderpaw'));
    assert.equal(unspent(S).mastery, 0);
    S = roundTrip();
    const forged = structuredCopy(S);
    function structuredCopy(p) {
      return JSON.parse(JSON.stringify(p));
    }
    forged.rpg.mastery.aegis_field = { rank: 1 };
    assert(!parseSave(JSON.stringify(forged)));
    S.coins = 100;
    Object.assign(S, { x: camps[4].x, y: camps[4].y });
    S.specialAt = S.seconds + 5;
    S.rpg.reserveAt = S.seconds + 8;
    assert(resetBuild(S));
    assert.equal(S.special, 'airstrike');
    assert.equal(S.rpg.reserve, null);
    assert.equal(chargeLeft(S), 5);
    assert.equal(chargeReserve(S), 8);
    assert.equal(unspent(S).mastery, 3);
    assert.equal(orderRank(S, 'bomber'), 0);
    assert(!slotOrder(S, 'thunderpaw', false));
    assert(roundTrip());
  },
);

fieldTest(
  'Solo and co-op campaigns, every branch, 63 regional stories, credits, replays and checkpoints',
  () => {
    // No rendering or waiting for real-time travel in this suite. Exercise each
    // trigger, challenge and reward with the shipped state machine.
    globalThis.performance = { now: () => S.seconds * 1000 };
    globalThis.cam = {};
    camera = () => {};
    filmOverlay = () => {};
    readEncounter = () => {};
    openJournalTab = () => {};
    globalThis.refresh = () => {};
    const report = () => [stamped('main'), operation?.token, menu, encounter?.title].join('/');
    drawRoomBoard = () => {};
    function reply(option = 0) {
      const e = encounter;
      assert(e, report());
      if (e.sheet) {
        assert(!worksheetDone(e.sheet));
        respond('reply', 0);
        assert.equal(encounter, e);
        for (let i = 0; i < 12 && !worksheetDone(e.sheet); i++) respond('boardHint');
        assert(worksheetDone(e.sheet));
      }
      if (e.signal) {
        respond('reply', 0);
        assert.equal(encounter, e);
        respond('tapTone', (+e.signal.pattern[0] + 1) % 3);
        assert(e.signal.open);
        for (const n of e.signal.pattern) respond('tapTone', n);
      }
      if (e.clues) for (const i of e.clues.keys()) respond('inspect', i);
      if (e.board) {
        for (let n = 0; n < 9; n++)
          for (let k = 0; k < 3 && e.board.parts[n] !== e.board.answer[n]; k++) respond('rotate', n);
        assert(e.board.solved);
      }
      if (e.correct != null) {
        respond('reply', (e.correct + 1) % e.answers.length);
        assert.equal(encounter, e);
      }
      respond('reply', e.correct ?? option);
    }
    function storyRun(choice) {
      S = newPatrol();
      P = hero();
      S.orchard = null;
      S.muted = true;
      S.second = choice ? newScout() : null;
      clearScene();
      populate();
      muster();
      resetVisit();
      menu = '';
      const mainDone = new Set(),
        sideDone = new Set();
      const press = () => (mate() && S.story.step % 2 ? mate() : S);
      function advanceInside() {
        const v = S.story.visit;
        if (v.kind === 'boat') {
          for (let j = 0; j < 3100 && S.story.visit; j++) {
            if (!(visitFX.reload > 0)) transitAction(v, 0, 'dash');
            const near = patrolLights(v)
              .filter((l) => l.x > 201)
              .sort((a, b) => a.x - b.x)[0];
            visitFX.motion[0].goal = { x: 301, y: near?.y > 500 ? 290 : 757 };
            v.age += 0.04;
            steerLaunch(v, 0.04);
          }
          assert(!S.story.visit, 'boat never docked');
          return;
        }
        if (raceOn(v)) {
          v.age = 3;
          for (let i = 0; i < raceRoute.length; i++) {
            Object.assign(v.players[choice], { x: raceRoute[i][0], y: raceRoute[i][1] });
            raceStep(v);
          }
          assert.equal(v.phase, 5);
          return;
        }
        const g = visitGoal(v, choice);
        v.players[choice].x = g.x;
        v.players[choice].y = g.y;
        if (v.kind === 'train') {
          v.players[1 - choice].x = 432;
          v.age = PI / 2.29;
        }
        visitAction('use', choice);
      }
      function action(op) {
        const p = missionPlayer(op);
        switch (op.step.type) {
          case 'team': {
            const [kind] = teamPlan(op);
            for (let i = 0; i < 760 && operation; i++) {
              const post = op.locked ? op.pair : op.posts[op.phase] || op.base;
              Object.assign(p, { x: post.x, y: post.y });
              if (mate()) Object.assign(companionOf(p), { x: op.pair.x, y: op.pair.y });
              stepActivity(0.04);
              if (!operation || !op.ready || !teamButton(op, p)) continue;
              if (['lift', 'drive'].includes(kind) && !onGreen(op).ready) continue;
              useActivity(p);
              if (encounter) reply();
            }
            break;
          }
          case 'escort':
          case 'stealth':
            for (let i = 0; i < 8 && operation; i++) {
              const p = missionPlayer(op),
                dest = op.destination;
              if (op.step.type === 'stealth') {
                stepActivity(0.04);
                useActivity(p);
                assert(op.divert > 0);
              }
              Object.assign(p, { x: dest.x, y: dest.y });
              if (mate()) Object.assign(companionOf(p), { x: dest.x, y: dest.y });
              if (op.walker) Object.assign(op.walker, { x: p.x - 12, y: p.y });
              for (let j = 0; j < 20 && operation; j++) stepActivity(0.04);
              if (!operation) break;
              assert.equal(activityPrompt(p)?.title, op.stop.action);
              useActivity(p);
              reply();
              assert(!encounter, report());
              const saved = roundTrip();
              assert.equal(saved.story.stops[op.token], i + 1);
              assert.equal(lastMeeting(op.token, op.step, saved).x, dest.x);
            }
            break;
          case 'defend':
            for (let i = 0; i < 500 && operation; i++) {
              stepActivity(0.05);
              for (const f of op.units) if (f.hp > 0) hit(f, 1e6, 0, 0, true, p);
            }
            assert.equal(op.wave, op.step.waves);
            break;
          case 'general':
            for (let i = 0; i < 3; i++) {
              const f = op.boss,
                before = f.hp;
              hit(f, 1e6, 0, 0, true, p);
              assert.equal(f.hp, before);
              Object.assign(p, { x: op.relay.x, y: op.relay.y });
              useActivity(p);
              hit(f, 1e6, 0, 0, true, p);
              assert(f.hp < before);
              stepActivity(0.05);
            }
            break;
          default:
            assert.fail(report());
        }
        assert(!operation, report());
      }
      function workThrough(key) {
        const q = questSeed(key);
        assert(q);
        assert(pinQuest(key, true), report());
        let count = 0;
        while (
          (trackedStep(key) && questSeed(key) === q) ||
          encounter ||
          filmRun ||
          S.story.visit ||
          operation
        ) {
          assert(++count < 150, report() + ' ' + key + ' ' + S.story.visit?.phase);
          roundTrip();
          if (encounter) {
            const s = trackedStep(key);
            reply(
              ((s?.choice && !encounter.live) || encounter.choice) && encounter.answers.length === 2
                ? choice
                : 0,
            );
          } else if (filmRun) {
            skipFilm(filmRun);
            if (filmRun) {
              assert(mustAnswer(filmRun));
              filmAction('filmChoice', choice);
            }
            assert(!filmRun);
          } else if (S.story.visit) advanceInside();
          else if (operation) action(operation);
          else {
            syncObjectives();
            const s = trackedStep(key);
            if (!s || questSeed(key) !== q) break;
            const point = locateQuest(key);
            assert(point, key + ' ' + JSON.stringify(s));
            for (const p of squad()) Object.assign(p, { x: point.x, y: point.y });
            if (handOffs.has(s.type)) {
              if (s.type === 'boss' || s.type === 'captain') {
                const id = s.type === 'boss' ? s.boss : point.id;
                const f = foes.find((f) => f.boss?.id === id && f.hp > 0);
                assert(f, 'Missing boss ' + id);
                Object.assign(f, { x: S.x + 25, y: S.y });
                hit(f, 1e6, 0, 0, true, press());
                assert(S.dead.includes(id));
                victory = null;
              } else {
                S.keys++;
                assert(point.code != null);
                interact(press());
                assert(S.opened.includes(point.code), report());
                P.drop = 0;
              }
              syncObjectives();
            } else {
              const o = sitesNear(press());
              assert.equal(o?.key, key, [key, report(), o?.title, s.text].join(' '));
              interact(press());
            }
          }
        }
        assert(count > 0, report());
        roundTrip();
        if (key === 'main') mainDone.add(q.id);
        else sideDone.add(q.id);
      }
      // In the final portion of chapter 24 workThrough carries on into 25
      // until the train stops. The remaining escort is a normal field step.
      while (S.story.chapter < 31) workThrough('main');
      assert.equal(mainDone.size, 31);
      assert.equal(familyStage(0), 4);
      assert.equal(familyStage(1), 4);
      assert(Object.values(S.story.choices).every((k) => k === choice));
      assert.equal(S.story.choices.confide, choice);
      assert(scoutLevel() >= 40 && scoutLevel() <= 43, scoutLevel());
      assert.equal(S.story.films.length, 13);
      assert(gameWon() && S.story.films.includes('reunion'));
      assert.equal(liberated(), 9);
      assert.deepEqual(Object.keys(S.story.memories).sort(), recordedScenes.slice().sort());
      assert.equal(S.story.memories.homecoming.neighbors.length, 0);
      assert.equal(S.story.memories.opening.winner >= 0, true);
      const originalScene = recordedScenes.map((id) => screenplay(id));
      const receipt = JSON.stringify(S);
      for (const id of filmList) {
        assert(playMemory(id));
        skipFilm(filmRun);
        assert.equal(JSON.stringify(S), receipt);
      }
      menu = '';
      for (let id = 0; id < 63; id++) workThrough('s' + id);
      assert.equal(sideDone.size, 63);
      assert.equal(S.missions.length, 63);
      assert.deepEqual(
        originalScene,
        recordedScenes.map((id) => screenplay(id)),
      );
      assert.equal(scoutLevel(), 50);
      if (mate()) assert.equal(scoutLevel(mate()), 50);
      const coins = S.coins;
      S = roundTrip();
      syncObjectives();
      assert.equal(S.coins, coins);
      assert(!stepForward('main', 'c30.3'));
      for (let n = 0; n < 63; n++) assert(!stepForward('s' + n, 's' + n + '.0'));
      assert.equal(S.coins, coins);
    }
    storyRun(0);
    storyRun(1);
  },
);

fieldTest('The paw trail is walkable on every escort and stealth leg, alone and together', () => {
  // Step through the path and collision system at 60 Hz. A passing train may
  // temporarily block an otherwise valid route. Re-plan when stalled.
  let events = 0,
    done = 0,
    fail = [],
    legs = 0;
  readEncounter = () => {};
  let duo = false;
  for (duo of [false, true])
    for (const [qs, prefix] of [
      [campaign, 'main'],
      [sideStories, 's'],
    ])
      for (const q of qs)
        for (const [index, step] of q.steps.entries()) {
          if (!['stealth', 'escort'].includes(step.type)) continue;
          S = fresh();
          S.orchard = null;
          S.ally = -1;
          P = hero();
          S.story.chapter = prefix === 'main' ? q.id : 31;
          const key = prefix === 'main' ? 'main' : 's' + q.id;
          if (key === 'main') S.story.step = index;
          else S.story.side[key] = index;
          if (step.when) S.story.choices[step.when[0]] = step.when[1];
          let here = storySpot(step.r, step.place);
          Object.assign(S, { x: here.x, y: here.y });
          S.muted = true;
          S.story.main = key;
          S.seconds = 9;
          if (duo) {
            S.second = newScout();
            Object.assign(S.second, { x: S.x, y: S.y });
          }
          const token = stamped(key);
          if (!beginActivity(key, S)) throw Error('Cannot begin ' + token);
          const op = operation;
          let z = 1,
            waiting = 0,
            x = 0,
            y = 0,
            route,
            stage = -1;
          for (let iter = 0; iter < 6200 && operation; ++iter) {
            if (stage !== op.stage || op.legAge === 0 || waiting > 50) {
              if (stage !== op.stage) legs++;

              route = new PawRoute(S, op.destination);
              route.advance(8501);
              z = 1;
              waiting = 0;
              stage = op.stage;
            }
            if (step.type === 'stealth' && op.lamps.some((l) => dist(S, l) < 133) && !atStop(op, S))
              useActivity(S);
            const next = route.path[z];
            let d = next ? dist(S, next) : 0;
            let moving = next && (!op.walker || dist(S, op.walker) < 180);
            let axis = moving
              ? { x: (next.x - S.x) / max(1, d), y: (next.y - S.y) / max(1, d), run: false }
              : { x: 0, y: 0 };
            for (const p of squad()) moveScout(1 / 60, axis, false, p);
            if (d < 5) z++;
            if (moving && S.x === x && S.y === y) waiting++;
            else waiting = 0;
            x = S.x;
            y = S.y;
            S.seconds += 1 / 60;
            stepActivity(1 / 60);
            if (operation && atStop(op, S)) {
              useActivity(S);
              if (!encounter) throw Error('Cannot speak ' + token);
              if (encounter.signal) for (const n of encounter.signal.pattern) respond('tapTone', n);
              respond('reply', encounter.correct || 0);
            }
          }
          events++;
          if (stamped(key) === token) {
            fail.push([
              duo,
              token,
              op.stage,
              step.type,
              step.to,
              round(op.time),
              step.limit,
              [round(S.x), round(S.y)],
              op.walker && [round(op.walker.x), round(op.walker.y)],
              round(dist(S, op.destination)),
              op.alarm,
              op.prompt,
            ]);
            endOperation();
          } else done++;
        }
  assert.equal(events, 94);
  assert.equal(legs, 274);
  assert.equal(done, events, JSON.stringify(fail));
});

fieldTest(
  'Both cats can use the mechanisms on every field assignment, and assistants reach their posts',
  () => {
    readEncounter = () => {};
    let tasks = 0,
      covered = 0,
      bad = [];
    for (const coop of [false, true])
      for (const [token, plan] of Object.entries(teamOrders)) {
        // The cab uses the dedicated pressure needle.
        if (token === 'c25.0') continue;
        S = fresh();
        P = hero();
        S.orchard = null;
        S.muted = true;
        const [id, num] = token.split('.'),
          side = id.startsWith('s'),
          step = stepFromStamp(token);
        const key = side ? id : 'main';
        S.story.chapter = side ? 31 : +id.slice(1);
        if (side) S.story.side[id] = +num;
        else S.story.step = +num;
        if (step.when) S.story.choices[step.when[0]] = step.when[1];
        const start = storySpot(step.r, step.place);
        S.x = start.x;
        S.y = start.y;
        S.seconds = 22;
        if (coop) {
          S.second = newScout();
          S.second.x = S.x;
          S.second.y = S.y;
        }
        assert(beginActivity(key, S), token);
        const op = operation;
        function moveToward(p, target) {
          const m = motionOf(p);
          if (dist(p, target) < 21) return;
          if (!m.goal || m.goal !== target || !m.follow?.length || m.blocked > 0.5) {
            const route = new PawRoute(p, target);
            route.advance(8501);
            m.follow = route.path.slice(1);
            m.goal = target;
            m.blocked = 0;
          }
          const next = m.follow[0] || target,
            d = dist(p, next);
          const axis = { x: (next.x - p.x) / max(1, d), y: (next.y - p.y) / max(1, d) };
          const { x, y } = p;
          moveScout(1 / 60, axis, false, p);
          if (p.x === x && p.y === y) m.blocked += 1 / 60;
          else m.blocked = 0;
          if (d < 6) m.follow.shift();
        }
        tasks++;
        for (let i = 0; i < 1500 && operation; i++) {
          const dest = op.locked ? op.pair : op.posts[op.phase] || op.base;
          moveToward(S, dest);
          if (coop) moveToward(S.second, op.pair);
          S.seconds += 1 / 60;
          stepActivity(1 / 60);
          const p = coop ? mate() : S;
          if (!operation || !op.ready || !teamButton(op, p)) continue;
          if (['drive', 'lift'].includes(plan[0]) && !onGreen(op).ready) continue;
          useActivity(p);
          if (encounter?.signal) {
            for (const n of encounter.signal.pattern) respond('tapTone', n);
            respond('reply', 0);
          }
        }
        if (operation) {
          bad.push([token, coop, op.phase, op.prompt, op.helper.x, op.helper.y]);
          endOperation();
        } else if (stamped(key) !== token) covered++;
      }
    assert.equal(tasks, 68);
    assert.equal(covered, tasks, JSON.stringify(bad));
  },
);

fieldTest(
  'Connecting paw routes lead to the next objective on both story paths and all 63 side quests',
  () => {
    let segments = 0;
    for (const [qs, tag] of [
      [campaign, 'c'],
      [sideStories, 's'],
    ]) {
      const main = tag === 'c';
      for (const answer of main ? [0, 1] : [0]) {
        S = fresh();
        P = hero();
        S.story.chapter = 31;
        S.story.choices = Object.fromEntries(choiceList.map((k) => [k, answer]));
        let start = storySpot(4, 'camp');
        for (const q of qs) {
          if (main) S.story.chapter = q.id;
          else start = storySpot(q.r, 'plaza');
          const k = main ? 'main' : tag + q.id;
          for (const [j, step] of q.steps.entries()) {
            if (!takesBranch(step)) continue;
            nextStage(k, j);
            const stamp = stamped(k);
            // Between boarding and the junction the party has a separate train map.
            if (stamp === 'c24.4' || (main && q.id === 25 && j < 4)) continue;
            if (stamp === 'c25.4') start = storySpot(8, 'south');
            Object.assign(S, { x: start.x, y: start.y });
            const list = step.type === 'collect' ? pickupSites(step) : [locateQuest(k)];
            for (const dest of list) {
              const route = new PawRoute(start, dest);
              route.advance(8501);
              const last = route.path.at(-1);
              const gap = last ? dist(last, dest) : Infinity;
              assert(gap <= 55, stamp + ' · ' + step.text + ' missed by ' + gap);
              assert(!route.live);
              segments++;
              // Caches are solid. The next path starts on its actual walkable
              // approach, never from inside the collision footprint of the lid.
              start = last;
            }
            if (step.to) start = storySpot(step.r, step.to);
          }
        }
      }
    }
    assert.equal(segments, 775);
  },
);

fieldTest(
  'Room clues survive leaving and rejoining with either scout. Every location and desk can be finished without hints',
  () => {
    globalThis.performance = { now: () => S.seconds * 1000 };
    camera = () => {};
    readEncounter = () => {};
    drawRoomBoard = () => {};
    let stops = 0,
      boards = 0;
    for (const paired of [false, true])
      for (const [token, room] of Object.entries(interiors)) {
        S = fresh();
        P = hero();
        S.muted = true;
        S.ally = -1;
        const key = roomOwner(token);
        S.story.chapter = key === 'main' ? +token.split('.')[0].slice(1) : 31;
        nextStage(key, +token.split('.')[1]);
        const step = trackedStep(key);
        assert.equal(step, stepFromStamp(token));
        if (step.when) S.story.choices[step.when[0]] = step.when[1];
        if (paired) S.second = newScout();
        assert(enterInterior(key, token), token);
        const initial = S.rpg.xp;
        for (const [who] of room.cast) assert(localCostume(who) || actorColors[who], who);
        for (const [n, task] of room.tasks.entries()) {
          const receipt = token + ' ' + n + ' ' + task.action;
          const i = paired ? (n + 1) % 2 : 0;
          const v = S.story.visit;
          assert.equal(n, v.phase, receipt);
          assert.equal(!!task.final, n === room.tasks.length - 1, receipt);
          assert(!task.object || objectNames.includes(task.object), receipt);
          if (task.who) assert(localCostume(task.who) || actorColors[task.who], task.who);
          visitAction('use', i);
          for (let t = 0; t < 600 && !menu; t++) moveVisit(1 / 60);
          assert.equal(menu, 'encounter', receipt);
          assert(encounter, receipt);
          if (task.voice) assert.equal(encounter.who, task.voice, receipt);
          if (task.aloneIf) assert.equal(privateMoment(task), paired, receipt);
          assert.equal(roundTrip().story.visit.phase, n);
          assert.equal(S.rpg.xp, initial);
          if (n === 1) {
            respond('close');
            leaveInterior(v);
            assert(!S.story.visit);
            S = roundTrip();
            assert(enterInterior(key, token));
            assert.equal(S.story.visit.phase, n);
            visitAction('use', i);
            for (let t = 0; t < 600 && !menu; t++) moveVisit(1 / 60);
          }
          for (let visit = 0; encounter && visit < 3; visit++) {
            const e = encounter,
              s = e.sheet;
            if (s) {
              boards++;
              assert(!worksheetDone(s), receipt);
              if (s.kind === 'sort') {
                const { order, pairs } = s.plan;
                assert.deepEqual(
                  [...order].sort(),
                  pairs.map((_, i) => i),
                  receipt,
                );
                for (const k of order) {
                  respond('filePick', k);
                  respond('shelfPick', k);
                }
              } else {
                assert.equal(s.plan.solution.length, s.bits.length, receipt);
                assert(/^[12]+$/.test(s.plan.switches));
                for (const [k, on] of s.plan.solution.split('').entries())
                  if (on === '1') respond('turnout', k);
              }
              assert(worksheetDone(s), receipt);
            }
            if (e.board) {
              for (let j = 0; j < 9; j++)
                for (let k = 0; k < 3 && e.board.parts[j] !== e.board.answer[j]; k++) respond('rotate', j);
              assert(e.board.solved, receipt);
            }
            respond('reply', e.correct ?? Number(paired && e.answers.length > 1));
          }
          assert(!menu, receipt);
          stops++;
        }
        assert(!S.story.visit, token);
        assert(!S.story.rooms[token], token);
        assert.notEqual(stamped(key), token);
        const after = S.rpg.xp;
        assert(!stepForward(key, token));
        assert.equal(S.rpg.xp, after);
        assert(roundTrip());
      }
    assert(stops >= 332);
    assert(boards >= 20);
  },
);

fieldTest(
  'Berlin starts with one rifle guard. Chapters and liberations advance the front in either order',
  () => {
    S = newPatrol();
    S.orchard = null;
    S.story.chapter = 1;
    P = hero();
    populate();
    const market = storySpot(4, 'market');
    const early = foes.filter((f) => f.r === 4).sort((a, b) => dist(market, a) - dist(market, b));
    const starter = early[0];
    assert.equal(starter.role, 'guard');
    assert.equal(starter.max, 46);
    assert.equal(enemyForce(starter), 8);
    assert.equal(Math.ceil(starter.hp / weaponPower(items.woodland_carbine, S)), 3);
    assert.equal(Math.ceil(starter.hp / weaponPower(items.saber, S)), 2);
    for (const role of roles) {
      const baseline = enemyHealth(false, role, zoneThreat(4));
      assert(zones.every((z) => z.r === 4 || enemyHealth(false, role, zoneThreat(z.r)) > baseline));
    }
    const locksmith = early.find((f) => f.boss?.id === 13);
    Object.assign(S, groundPoint(market));
    for (let i = 0; i < 60 * 22; i++) {
      S.seconds += 1 / 60;
      think(locksmith, 1 / 60);
      assert(!locksmith.aggro);
    }
    think(starter, 1 / 60);
    assert(starter.aggro);
    const stats = (f) => [f.hp, enemyForce(f), projectilePace(f), -warningPace(f), -recoveryPace(f)];
    const initial = stats(starter);
    const sample = (r) => stats(spawn(-40, 200, r, 'guard'));
    let previous = initial;
    for (let c = 2; c <= 29; c++) {
      S.story.chapter = c;
      const r = campaign[c].steps[0].r;
      const current = sample(r);
      assert(
        current.every((v, i) => v > previous[i]),
        'chapter ' + c,
      );
      previous = current;
      for (const step of campaign[c].steps) if (step.type === 'boss') S.dead.push(step.boss);
      reinforceFront();
      assert.deepEqual(stats(starter), initial, 'boosted a live encounter');
    }
    assert(!marketWatch(locksmith));
    for (const route of [
      [4, 3, 1, 0, 6, 7, 2, 8, 5],
      [5, 3, 7, 2, 1, 6, 8, 0, 4],
    ]) {
      S.story.chapter = 1;
      S.dead = [13, 43];
      let prev = 0;
      for (const r of route) {
        const level = zoneThreat(r);
        assert(level > prev && level < threatLimit);
        prev = level;
        S.dead.push(r);
      }
      for (const z of zones) assert.equal(zoneThreat(z.r), threatLimit);
    }
    const cap = sample(4);
    S.rpg.xp = maxExperience;
    S.rank.saber = 50;
    assert.deepEqual(sample(4), cap);
    assert.equal(threatLabel(4), '10 / 10');
  },
);

fieldTest('Every regional banner is required, including on a save from the old final fight', () => {
  S = newPatrol();
  S.orchard = null;
  S.story.chapter = 29;
  for (const stage of [3, 4]) {
    S.story.step = stage;
    S.story.films = stage === 4 ? ['general'] : [];
    for (const missing of zones) {
      // Optional commanders and captains must never substitute for the last region.
      S.dead = bosses.filter((b) => b.id !== missing.r).map((b) => b.id);
      S = roundTrip();
      const key = stamped('main');
      assert(!gameWon() && !generalReady());
      assert(!fieldMarkers(4).some((o) => o.final));
      assert.equal(locateQuest('main').id, missing.r);
      assert.equal(taskLine('main').includes('8/9'), true);
      assert(!launchFilm('general', 'duel'));
      assert(!stepForward('main', key));
      syncObjectives();
      assert.equal(stamped('main'), key);
      S.dead.push(missing.r);
      assert(generalReady());
      assert.equal(fieldMarkers(4).filter((o) => o.final).length, 1);
      assert.deepEqual(groundPoint(locateQuest('main')), { x: 0, y: 0 });
    }
  }
  S.dead = [];
  S.story.step = 5;
  assert(gameWon(roundTrip()), 'legacy victory lost');
  S.story.step = 4;
  S.story.films.push('reunion');
  assert(!parseSave(JSON.stringify(S)), 'accepted an impossible victory receipt');
});

fieldTest(
  'The square opens before or during chapter 29. Retries, replays and the epilogue never duplicate a win',
  () => {
    globalThis.performance = { now: () => S.seconds * 1000 };
    globalThis.cam = {};
    camera = () => {};
    filmOverlay = () => {};
    readEncounter = () => {};
    openJournalTab = () => {};
    globalThis.refresh = () => {};
    for (const paired of [false, true])
      for (const early of [true, false]) {
        S = newPatrol();
        P = hero();
        S.orchard = null;
        S.muted = true;
        S.story.chapter = early ? 6 : 29;
        S.story.step = early ? 0 : 4;
        if (!early) S.story.films = ['general'];
        S.rpg.xp = xpFloor(39);
        S.dead = zones.map((z) => z.r);
        S.story.pins = ['s28', 's29'];
        Object.assign(S, { x: -5, y: 34 });
        if (paired) S.second = newScout();
        clearScene();
        populate();
        muster();
        menu = '';
        const player = () => mate() || S;
        const field = foes.slice();
        const goal = stamped('main');
        const earnings = S.rpg.xp;
        const live = fieldMarkers(4).find((o) => o.final);
        assert(live);
        const launch = () => {
          for (const p of squad()) Object.assign(p, { x: 0, y: 52 });
          assert(sitesNear(player()).final);
          interact(player());
          assert.equal(encounter.title, generalName);
        };
        launch();
        respond('reply', 1);
        assert(!operation && !filmRun);
        launch();
        respond('reply', 0);
        if (early) {
          assert.equal(filmRun.id, 'general');
          skipFilm(filmRun);
        }
        assert.equal(operation.lead, +paired);
        assert.equal(operation.key, early ? 'showdown' : 'main');
        assert.equal(stamped('main'), goal);
        assert(!gameWon(roundTrip()));
        assert.equal(togglePartner(), false);
        const initialHP = operation.boss.hp;
        assert(initialHP > (paired ? 53728 : 29200));
        assert.equal(foes.length, 1);
        // Cross the old edge with a relay up. Only an extended withdrawal
        // should end the fight. The introductory scene plays once.
        for (const p of squad()) Object.assign(p, { x: -1330, y: 120 });
        stepActivity(1 / 60);
        assert(operation && !operation.boss.away);
        for (const p of squad()) Object.assign(p, { x: -3200, y: 120 });
        for (let i = 0; i < 70; i++) stepActivity(0.1);
        assert(operation && operation.boss.away > 6);
        for (let i = 0; i < 13; i++) stepActivity(0.1);
        assert(operation.boss.returning);
        for (let i = 0; i < 130; i++) stepActivity(0.1);
        assert(!operation && !gameWon());
        assert(field.every((f) => foes.includes(f)));
        launch();
        respond('reply', 0);
        assert(!filmRun);
        const op = operation,
          b = op.boss;
        assert.equal(b.hp, initialHP);
        assert.equal(nearestEnemy(S, 700), undefined);
        for (let i = 1; i <= 3; i++) {
          assert.equal(i, op.phase);
          const before = b.hp;
          assert(!obstacle(op.relay.x, op.relay.y, 13));
          hit(b, 2e6, 0, 1, true, S);
          assert.equal(before, b.hp);
          assert.equal(op.target, op.relay);
          if (i === 2) {
            op.clock = 0.01;
            stepActivity(1 / 60);
          } else {
            Object.assign(player(), groundPoint(op.relay));
            interact(player());
          }
          assert.equal(op.relay, null);
          if (i === 2) {
            // Even a phase-two retreat can be interrupted by a long shot.
            // It mustn't bring the shield or any of the lost HP back.
            withdrawBoss(b);
            for (const p of squad()) Object.assign(p, { x: b.x - 1030, y: b.y });
            hit(b, 60, 0, 0, true, S);
            assert(b.aggro && !b.returning && b.hp < before);
            assert.equal(op.phase, 2);
            assert(!op.relay);
          }
          hit(b, 2e6, 0, 1, true, player());
          assert.equal(b.hp, Math.floor((initialHP * (3 - i)) / 3));
          stepActivity(1 / 60);
        }
        assert(!operation);
        assert.equal(filmRun.id, 'reunion');
        assert.equal(filmBeat(filmRun).action, 'surrender');
        assert.equal(stamped('main'), early ? goal : 'c29.5');
        assert(gameWon(roundTrip()));
        assert.deepEqual(S.story.pins, ['s28', 's29']);
        assert.equal(familyStage(0), 4);
        assert.equal(familyStage(1), 4);
        for (const p of squad()) assert.equal(p.rpg.xp, earnings + 4900);
        winGeneral(op);
        assert.equal(S.rpg.xp, earnings + 4900);
        skipFilm(filmRun);
        assert(!generalReady() && !fieldMarkers(4).some((o) => o.final));
        assert(playMemory('reunion'));
        skipFilm(filmRun);
        menu = '';
        const receipt = JSON.stringify(S);
        assert(startPractice(-2));
        assert.equal(JSON.stringify(checkpoint()), receipt);
        for (let i = 0; i < 3; i++) {
          cutRelay(operation);
          hit(operation.boss, 2e6, 0, 0, true, S);
          stepActivity(1 / 60);
        }
        assert(!operation && !filmRun);
        assert.equal(JSON.stringify(S), receipt);
        if (early) {
          S.story.chapter = 29;
          S.story.step = 3;
          syncObjectives();
          assert.equal(stamped('main'), 'c29.5');
          assert.equal(S.rpg.xp, earnings + 4900);
        }
        roundTrip();
      }
  },
);

fieldTest(
  'Boss pursuit uses both living scouts and keeps damage through a detour, retreat and re-engagement',
  () => {
    S = newPatrol();
    S.orchard = null;
    S.story.chapter = 5;
    S.muted = true;
    S.second = newScout();
    clearScene();
    P = hero();
    muster();
    const home = bosses[4];
    const f = spawn(home.x, home.y, 4, 'boss', home);
    Object.assign(f, { hp: Math.floor(f.hp * 0.4), phase: 2, aggro: true, intro: true, stun: 90, shield: 0 });
    const position = (a, b = a) => {
      Object.assign(S, { x: home.x - a, y: home.y });
      Object.assign(S.second, { x: home.x - b, y: home.y });
    };
    const advance = (seconds) => {
      for (let i = 0; i < seconds * 60; i++) {
        S.seconds += 1 / 60;
        think(f, 1 / 60);
      }
    };
    position(1660);
    const hp = f.hp;
    hit(f, 41, 0, 0, true, S);
    assert.equal(f.hp, hp - 41);
    P.locked = f;
    assert.equal(lockedEnemy(S), f);
    // Pearl remains in pursuit range when Nyx crosses the boundary.
    position(2560, 2130);
    advance(12);
    assert(f.aggro && !f.returning && !f.away);
    S.second.hp = 0;
    advance(6);
    assert(f.aggro && f.away > 5);
    position(2150);
    advance(1);
    assert(f.aggro && !f.away);
    // Stay close to the boss a long way from the old home limit.
    f.x = home.x - 1930;
    advance(12);
    assert(f.aggro && !f.returning && f.hp === hp - 41 && f.phase === 2);
    position(3120);
    advance(9);
    assert(!f.aggro && f.returning && f.hp === hp - 41);
    position(2100);
    advance(1);
    assert(f.aggro && !f.returning && f.hp === hp - 41 && f.phase === 2);
    Object.assign(f, groundPoint(home));
    position(3170);
    advance(16);
    assert(f.returning && f.hp === hp - 41, 'healed on arrival');
    position(1150);
    hit(f, 7, 0, 0, true, S);
    assert(f.aggro && !f.returning && f.hp === hp - 48);
    position(3170);
    advance(21);
    assert(!f.aggro && !f.returning && f.hp === f.max && f.phase === 1);
    // The starter lessons still give sanctuary at the orchard.
    S.orchard = { stage: 1, hits: 0 };
    Object.assign(S, groundPoint(camps[4]));
    Object.assign(S.second, { hp: 30, x: home.x - 656, y: home.y });
    Object.assign(f, { aggro: true, attack: 'fan', targetIndex: 0, cast: 0.2 });
    advance(1);
    assert(f.aggro && !f.returning && guardTarget(f) === S.second);
    Object.assign(S.second, groundPoint(camps[4]));
    f.aggro = true;
    advance(1);
    assert(f.returning && !f.aggro);
  },
);
fieldTest('Captains navigate around narrow posts after a 211 metre pursuit', () => {
  S = newPatrol();
  S.orchard = null;
  S.muted = true;
  S.story.chapter = 5;
  for (const [id, i] of [
    [36, 5],
    [43, 6],
    [20, 2],
  ])
    for (const dt of [1 / 20, 1 / 60]) {
      const b = bosses[id];
      clearScene();
      P = hero();
      const f = spawn(b.x, b.y, b.r, 'boss', b);
      f.aggro = true;
      P.inv = 999;
      const p = atPoint(b, 2110, (i * TAU) / 8);
      Object.assign(S, safeAt(p.x, p.y, 20));
      S.seconds = 0;
      while (S.seconds < 16 && f.aggro && !f.count) {
        S.seconds += dt;
        think(f, dt);
      }
      assert(f.aggro && f.count > 0, b.name + ' lost pursuit');
      assert(!obstacle(f.x, f.y, f.rad));
    }
});

// Exercise the normal cooldowns, collision, damage and manual relay controls
// with a legal late-game build. No direct hits or invulnerability after setup.
for (const duo of [false, true])
  fieldTest(
    (duo ? 'Paired scouts' : 'Solo scout') + ' can defeat the General using field controls',
    playFinal,
    duo,
  );
function playFinal(paired) {
  globalThis.performance = { now: () => S.seconds * 1000 };
  globalThis.cam = {};
  globalThis.lastGun = globalThis.lastHudHints = '';
  globalThis.lastBoss = null;
  globalThis.hint = (i, action, key) => key;
  globalThis.refresh = () => {};
  camera = filmOverlay = readEncounter = openJournalTab = () => {};
  S = newPatrol();
  P = hero();
  S.orchard = null;
  S.muted = true;
  S.story.chapter = 29;
  S.story.step = 4;
  S.story.films = ['general'];
  S.rpg.xp = xpFloor(43);
  S.dead = zones.map((z) => z.r);
  S.seen = [16];
  Object.assign(S, { x: 0, y: 51, med: 4, ally: -1 });
  Math.random = seed(443);
  if (paired) S.second = newScout();
  clearScene();
  populate();
  muster();
  for (const p of squad()) {
    const gun = p === S ? 'freedoms_echo' : 'forgeheart';
    const armor = p === S ? 'vest_5' : 'armor_6';
    p.rpg.attributes = { precision: 30, vitality: 30, focus: 18, agility: 27, endurance: 13 };
    p.rpg.skills = { guard: 8, aim: 8, medicine: 8, charge: 8, kit: 8 };
    for (const id of [gun, armor]) {
      if (!S.bag.includes(id)) S.bag.push(id);
      if (!S.found.includes(id)) S.found.push(id);
    }
    p.active = 1;
    p.load[1] = gun;
    p.kit.armor = armor;
    S.rank[gun] = 46;
    S.rank[armor] = 4;
  }
  partyRest();
  roundTrip();
  enterSquare(0);
  const op = operation;
  let manual = 0,
    dodges = 0;
  for (let i = 0; i < 60 * 180 && operation && !menu; i++) {
    if (i % 3 === 0)
      for (const p of squad()) {
        if (!p.hp) continue;
        const b = op.boss,
          m = motionOf(p),
          a = angle(b, p),
          d = dist(b, p);
        const input = p === S ? stick : secondStick;
        const foe = nearestEnemy(p, 650);
        const detour = op.relay || (!clearLine(p, b) || d > 350 ? op.base : null);
        // Circle in opposite directions. Step out of a marked lane or blast.
        const side = p === S ? 1 : -1;
        const turnTo = detour ? angle(p, detour) : a + side * (PI / 2 + clamp((d - 195) * 0.018, -0.9, 1.2));
        if (op.relay && dist(p, op.relay) < 86) {
          interact(p);
          manual++;
        }
        const dodge = op.targets.length && op.timer < 0.16 && op.targets.some((t) => abs(turn(t, a)) < 0.22);
        const impact = hazards.some((h) => h.t < 0.28 && dist(p, h) < h.r + 20);
        if ((dodge || impact) && !m.roll && p.stamina >= 22) {
          dash(cos(a + side * 1.56), sin(a + side * 1.56), p);
          dodges++;
        }
        input.x = cos(turnTo);
        input.y = sin(turnTo);
        if (p === S) held = !!foe;
        else secondHeld = !!foe;
        if (p.hp < life(p) * 0.6 && S.med > 0) heal(p);
        if (!op.relay && p.specialAt <= S.seconds) useSpecial(p);
      }
    simulate(1 / 60);
  }
  assert.equal(manual, 3);
  assert(op.rounds > 5 && dodges > 3);
  assert(gameWon(roundTrip()));
  assert.equal(filmRun.id, 'reunion');
}
