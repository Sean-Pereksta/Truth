import assert from "node:assert/strict";
import test from "node:test";
import { SoloArena } from "../source/Mobile/solo.js";
import { fortGround, extraFortRecipes, extraFortHealth } from "../source/Mobile/solo-forts.js";

function field() {
  const game = new SoloArena({ seed: 11338 });
  game.clock = 18;
  Object.assign(game.map, { heightAt: () => 0, groundBelow: () => 0, surfaceAt: () => -Infinity,
    canOccupy: () => true, clearSight: () => true });
  for (const actor of game.actors) Object.assign(actor, { x: -55, y: 0, z: 12 });
  Object.assign(game.player, { x: 0, y: 0, z: 0, yaw: 0,
    bag: { branch: 100, fiber: 100, stone: 100, cloth: 100, scrap: 100 } });
  return game;
}

test("ten walls form a continuous run then snap a corner, and holding still costs nothing", () => {
  const game = field();
  game.command("build:wall");
  for (let i = 0; i < 10; i++) {
    game.player.x = 3 * i;
    game.command("repeat");
    assert.equal(game.pieces.length, i + 1);
    const wall = game.pieces[i];
    assert.equal(wall.x, 3 * i);
    assert.equal(wall.z, 3.5);
    game.command("repeat");
    assert.equal(game.pieces.length, i + 1);
    assert.equal(game.player.bag.branch, 99 - i);
  }
  game.player.yaw = Math.PI / 2;
  game.command("repeat");
  const corner = game.pieces.at(-1);
  assert.equal(corner.angle, Math.PI / 2);
  assert.equal(corner.x, 28.5);
  assert.equal(corner.z, 2);
  game.command("repeat");
  assert.equal(game.pieces.length, 11);
});

test("a walking player can chain ramps, switch to decks and lose only unsupported pieces", () => {
  const game = field();
  game.command("build:ramp");
  for (let i = 0; i < 3; i++) {
    game.command("repeat");
    assert.equal(game.pieces.length, i + 1, game.blueprint()?.error);
    const ramp = game.pieces[i];
    assert.equal(ramp.y, 2.3 * i);
    assert.equal(ramp.z, 3.5 + 3 * i);
    for (let tick = 0; tick < 10; tick++) game.move(game.player, 0, 1, 0.1, 3);
  }
  game.command("build:floor");
  game.command("repeat");
  assert.equal(game.pieces.length, 4, game.blueprint()?.error);
  for (let tick = 0; tick < 12; tick++) game.move(game.player, 0, 1, 0.1, 3);
  assert.ok(Math.abs(game.player.y - 6.9) < 0.001);
  game.command("repeat");
  assert.equal(game.pieces.length, 5, game.blueprint()?.error);
  game.remove(game.pieces[1]);
  assert.ok(!game.removed.has(game.pieces[0].propIndex));
  assert.ok(game.pieces.slice(1).every(piece => game.removed.has(piece.propIndex)));
});

test("bridges can cross water from solid ground, blocked footprints are never charged", () => {
  const game = field();
  game.map.heightAt = (x, z) => z > 5 ? -1 : 0;
  game.map.surfaceAt = (x, z) => z > 5 ? 0 : -Infinity;
  game.command("build:bridge");
  game.command("repeat");
  game.player.z = 3;
  game.map.canOccupy = () => false;
  game.command("repeat");
  assert.equal(game.player.bag.fiber, 97);
  game.map.canOccupy = () => true;
  game.command("repeat");
  assert.equal(game.player.bag.fiber, 94);
  assert.equal(fortGround(game, 0, 6.5, 0.42), 0.16);
  game.remove(game.pieces[0]);
  assert.ok(game.removed.has(game.pieces[1].propIndex));
});

test("holding repeat on an oblique run never starts disconnected ramps underneath the player", () => {
  const game = field();
  game.player.yaw = 0.2;
  game.command("build:ramp");
  let next = 0;
  for (let tick = 0; tick < 360; tick++) {
    if (tick >= next && game.blueprint()?.fits) {
      game.command("repeat");
      next = tick + 21;
    }
    game.move(game.player, 0, 1, 1 / 60, 5.4);
  }
  assert.ok(game.pieces.length >= 10);
  assert.ok(game.player.y > 22);
  for (const [index, ramp] of game.pieces.entries()) {
    assert.ok(Math.abs(ramp.y - index * 2.3) < 0.001);
    if (index) assert.equal(ramp.supports[0], game.pieces[index - 1]);
  }
});

test("an actual bank supports an overhang while a midair jump cannot fake a ledge", () => {
  const game = field();
  game.map.heightAt = game.map.groundBelow = (x, z) => z <= 0.8 ? 2 : -3;
  game.player.y = 2;
  game.command("build:balcony");
  game.player.jump = 1;
  assert.equal(game.blueprint().fits, false);
  game.player.jump = 0;
  const balcony = game.blueprint();
  assert.ok(balcony.fits, balcony.error);
  assert.ok(balcony.ledge);
  assert.equal(balcony.y, 2);
});

test("new blueprints place, consume the displayed bill and have destructible components", () => {
  const game = field();
  for (const [id] of extraFortRecipes) {
    assert.ok(game.fortRecipe(id));
    assert.ok(extraFortHealth[id] > 0);
  }
  for (const kind of ["cabin", "cliff", "canopy", "riverside", "tower", "courtyard", "refuge"]) {
    const arena = field();
    arena.command("build:blueprint_" + kind);
    const bill = arena.build[2];
    const count = arena.frame().fortGuide.total;
    for (let i = 0; i < count; i++) {
      if (i) {
        const [, x, y, z] = arena.frame().fortGhosts[0];
        for (let n = 0; n < 16 && !arena.frame().ghostFits; n++) {
          const yaw = n * Math.PI / 8;
          Object.assign(arena.player, { x: x + Math.sin(yaw) * 2, z: z + Math.cos(yaw) * 2,
            y: y >= 4 ? 2.3 : 0, yaw: yaw + Math.PI });
        }
      }
      const frame = arena.frame();
      assert.ok(frame.ghostFits, kind + " #" + i + " " + frame.fortGuide.error);
      arena.command("repeat");
    }
    assert.equal(arena.pieces.length, count);
    assert.equal(arena.frame().fortGuide, null);
    for (const [key, cost] of Object.entries(bill)) assert.equal(arena.player.bag[key], 100 - cost);
    if (kind === "tower" || kind === "canopy") {
      const ladder = arena.pieces.find(piece => piece.id === "ladder");
      const direction = kind === "tower" ? 1 : -1;
      Object.assign(arena.player, { x: ladder.x, z: ladder.z + direction * 0.8,
        y: ladder.y, yaw: direction === 1 ? Math.PI : 0 });
      arena.command("+Jump");
      assert.ok(arena.player.mantle, kind + " ladder reachable");
      for (let step = 0; step < 10; step++) arena.updateActor(arena.player, 0.08);
      assert.ok(Math.abs(arena.player.y - (ladder.y + ladder.h)) < 0.001, kind + " climbed");
    }
  }
});
