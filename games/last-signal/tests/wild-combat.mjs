import test from "node:test";
import assert from "node:assert/strict";
import { SoloArena } from "../source/Mobile/solo.js";

function duel(weapon = "sword", seed = 8081) {
  const game = new SoloArena({ seed });
  game.clock = 20;
  game.map.heightAt = () => 0;
  game.map.surfaceAt = () => -Infinity;
  game.map.canOccupy = game.map.clearSight = () => true;
  game.map.nodes = [];
  game.wildlife = [];
  const [p, q] = game.actors;
  game.actors = [p, q];
  game.alive = 2;
  Object.assign(p, { x: 0, y: 0, z: 0, yaw: 0, cooldown: 0, bag: { [weapon]: 1 }, weapon });
  Object.assign(q, { x: 0, y: 0, z: 2, yaw: Math.PI, cooldown: 0, weapon: "sword", bag: { sword: 1 } });
  game.setInput({ yaw: 0, pitch: 0 });
  function advance(t, actor = p) {
    while (t > 1e-7) {
      const dt = Math.min(t, 0.025);
      game.clock += dt;
      game.updateActor(actor, dt);
      t -= dt;
    }
  }
  function tap() {
    game.command("+Attack");
    game.command("-Attack");
  }
  return { game, p, q, advance, tap };
}

test("taps hit at contact time, can miss during windup and buffer one follow-up", () => {
  const { game, p, q, advance, tap } = duel();
  tap();
  assert.equal(q.health, 100);
  assert.equal(p.stamina, 90);
  assert.ok(game.frame().player.windup > 0);
  q.z = 5;
  advance(0.55);
  assert.equal(q.health, 100);
  q.z = 2;
  tap();
  tap();
  advance(0.9);
  assert.equal(q.health, 66);
  p.stamina = 3;
  tap();
  assert.equal(p.strike, null);
});

test("charged melee has a distinct cost and guard cancels an uncommitted swing", () => {
  const { game, p, q, advance } = duel();
  game.command("+Attack");
  advance(0.35);
  assert.equal(game.frame().hud.charge, 1);
  assert.equal(q.health, 100);
  game.command("-Attack");
  assert.equal(p.stamina, 77);
  assert.equal(p.heavy, true);
  advance(0.45);
  assert.equal(q.health, 49);
  assert.ok(q.stagger > 0);
  advance(0.8);
  game.command("+Attack");
  game.command("+Guard");
  game.command("-Attack");
  advance(0.5);
  assert.equal(q.health, 49);
  assert.equal(p.guard, true);
});

test("timed weapon parry creates a counter, facing away and late guard do not", () => {
  const { game, p, q, advance, tap } = duel("warden");
  game.command("+Guard");
  advance(0.1);
  game.attack(q);
  assert.equal(p.health, 100);
  assert.ok(p.counterUntil > game.clock);
  tap();
  advance(0.2);
  assert.ok(q.health < 69);
  for (const [yaw, delay] of [[Math.PI, 0.1], [0, 0.52]]) {
    const other = duel();
    other.p.yaw = yaw;
    other.game.command("+Guard");
    other.advance(delay);
    other.game.attack(other.q);
    assert.equal(other.p.health, 66);
  }
});

test("a directional dodge moves over time, evades briefly and cannot stack", () => {
  const { game, p, q, advance } = duel();
  game.setInput({ right: 1, forward: 0, yaw: 0, actions: ["+Dodge", "+Dodge"] });
  assert.equal(p.stamina, 80);
  assert.equal(p.x, 0);
  game.attack(q);
  assert.equal(p.health, 100);
  advance(0.25);
  assert.ok(Math.abs(p.x - 1.55) < 0.005);
  assert.equal(p.evade, 0);
  assert.ok(p.dodge > 0);
});

test("shove interrupts a windup and temporary resistance prevents repeated stagger", () => {
  const { game, q, advance } = duel();
  game.prepareStrike(q, true);
  game.command("+Shove");
  advance(0.15);
  assert.equal(q.strike, null);
  assert.ok(q.z > 3);
  assert.ok(q.stagger > 0);
  game.updateCombat(q, 0.35);
  game.staggerActor(q, 1);
  assert.equal(q.stagger, 0);
});

test("all 12 new items appear at field sites and shields persist individually when dropped", () => {
  const { game, p, q } = duel();
  const ids = ["staff", "maul", "fangs", "warden", "stonebreaker", "thornhook", "emberbrand",
    "frostguard", "whisperstring", "stormcaller", "buckler", "tower_shield"];
  for (const id of ids) {
    const site = game.map.caches.find(c => c.items[id]);
    assert.ok(site, id);
    game.loot(p, site);
    const [, , , rarity, trait] = game.frame().pack.find(row => row[0] === id);
    assert.ok(rarity && trait, id);
  }
  game.command("pack:tower_shield");
  game.command("+Guard");
  game.attack(q);
  const worn = game.frame().player.shieldHealth;
  assert.ok(worn < 145 && worn > 100);
  game.command("pack:buckler");
  assert.equal(game.frame().player.shieldHealth, 75);
  game.command("drop:tower_shield");
  game.loot(p, game.dropped.at(-1));
  game.command("pack:tower_shield");
  assert.equal(game.frame().player.shieldHealth, worn);
});

test("a fully charged Stormcaller sends a stagger pulse and uses one stone", () => {
  const { game, p, q, advance } = duel("stormcaller");
  p.bag.stone = 2;
  game.command("+Attack");
  advance(0.84);
  game.command("-Attack");
  assert.equal(game.shots[0].pulse, true);
  game.stepShots(0.1);
  assert.equal(p.bag.stone, 1);
  assert.ok(q.stagger > 0);
});

test("advanced rivals react once per visible windup after a reaction delay", () => {
  const { game, p, q } = duel("maul");
  game.difficulty = 3;
  game.map.random = () => 0.1;
  game.prepareStrike(p, true);
  q.cooldown = 1;
  game.rivalFight(q, p, 0.02);
  assert.equal(q.dodge, 0);
  game.clock += 0.52;
  game.updateCombat(p, 0.52);
  game.rivalFight(q, p, 0.02);
  assert.ok(q.evade > 0);
  assert.equal(q.stamina, 80);
});

test("all seven specialties coexist with the four opening styles", () => {
  const roster = new SoloArena({ seed: 300 }).actors.slice(1);
  assert.equal(new Set(roster.map(actor => actor.style)).size, 4);
  assert.deepEqual(new Set(roster.map(actor => actor.role)),
    new Set(["survivor", "builder", "opportunist", "scavenger", "raider", "duelist", "mountaineer"]));
});

test("a thirsty survivor can use a visible barrel, refill a waterskin and spend it later", () => {
  const { game, p, q } = duel();
  p.x = 90;
  game.map.caches = [];
  game.map.waterSources = [];
  Object.assign(q, { hydration: 10, role: "survivor", bag: { sword: 1, waterskin: 1 } });
  const barrel = { id: "rain_barrel", propIndex: game.nextProp++, angle: 0, x: 0, y: 0, z: 0.5,
    w: 1.2, h: 1.15, d: 1.2, stored: 80, collectedAt: game.clock };
  game.pieces.push(barrel);
  game.thinkRival(q);
  assert.equal(q.intent, "drink");
  q.decision = 25;
  game.bot(q, 0.1);
  assert.equal(q.hydration, 65);
  assert.equal(q.water, 25);
  assert.equal(barrel.stored, 0);
  game.recoverRival(q);
  assert.equal(q.hydration, 89);
  assert.equal(q.water, 1);
});

test("a starving rival can eat away from immediate combat without gaining free food", () => {
  const { game, p, q } = duel();
  Object.assign(q, { role: "survivor", hunger: 12, bag: { sword: 1, meal: 1 } });
  p.z = -16;
  game.map.caches = [];
  game.thinkRival(q);
  assert.equal(q.intent, "recover");
  game.recoverRival(q);
  assert.equal(q.hunger, 60);
  assert.equal(q.bag.meal, undefined);
});
