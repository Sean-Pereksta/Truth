import test from "node:test";
import assert from "node:assert/strict";
import { ArenaRenderer } from "../source/Mobile/render.js";
import { createSoloWorld } from "../source/Mobile/solo-world.js";

// Exercise the real tile generator and renderer queue without a browser or
// graphics driver. No player or game physics timer participates in placement.
function scene(arena = 0) {
  const world = createSoloWorld(88, arena);
  world.seed = 88;
  const renderer = Object.assign(Object.create(ArenaRenderer.prototype), {
    world, botany: new Map(), propChanges: new Map(), textures: new Map(), shadow: {},
    allocateShadows() {},
    makeMesh(data, material) {
      assert.ok(data.length > 0 && data.length % 33 === 0 && data.every(Number.isFinite));
      return { count: data.length / 11, material };
    }
  });
  renderer.setQuality("balanced");
  return renderer;
}

function draw(renderer, x, z, yaw = 0) {
  const camera = { x, z, y: renderer.world.heightAt(x,z) + 1.6,
    yawSin: Math.sin(yaw), yawCos: Math.cos(yaw) };
  const batch = new Map(), instances = [];
  renderer.groundCover(batch, new Map(), camera, 1.8);
  for (const data of batch.values()) {
    assert.ok(data.length % 20 === 0 && data.every(Number.isFinite));
    for (let i = 0; i < data.length; i += 20) instances.push(data.slice(i + 12, i + 15));
  }
  return instances;
}

test("all five arenas generate stable batches with fewer instances at low detail", () => {
  for (let map = 0; map < 5; map++) {
    const renderer = scene(map);
    const rows = draw(renderer, 47, 38);
    assert.ok(rows.length > 0);
    assert.ok(rows.every(([x,,z]) => x*x + z*z > 22**2));
    renderer.understory.tiles.clear();
    assert.deepEqual(draw(renderer, 47, 38), rows);
    renderer.setQuality("performance");
    const low = draw(renderer, 47, 38);
    assert.ok(low.length < rows.length);
    assert.ok(low.every(([x,,z]) => rows.some(([px,,pz]) => x === px && z === pz)));
  }
});

test("a new floor hides vegetation and removing it restores the identical patch", () => {
  const renderer = scene();
  const rows = draw(renderer, 47, 38);
  const [x,y,z] = rows[0];
  const floor = ["floor", x, y, z, 1, 0, 3, 0.1, 3, "structure"];
  renderer.propChanges = new Map([[4096, floor]]);
  const cleared = draw(renderer, 47, 38);
  assert.ok(cleared.length < rows.length);
  assert.ok(cleared.every(([px,,pz]) => Math.abs(x - px) > 1.5 || Math.abs(z - pz) > 1.5));
  renderer.propChanges = new Map([[4096, null]]);
  assert.deepEqual(draw(renderer, 47, 38), rows);
});

test("no growth on the central paving or a trail, even after a round changes", () => {
  const renderer = scene();
  assert.ok(draw(renderer, 47, 38).length > 0);
  renderer.world = createSoloWorld(91, 3);
  renderer.setQuality("performance");
  assert.deepEqual(draw(renderer, 0, 0), []);
  renderer.world.terrain = { ...renderer.world.terrain,
    paths: new Float32Array(renderer.world.terrain.size ** 2).fill(1) };
  renderer.understory.tiles.clear();
  assert.deepEqual(draw(renderer, 47, 38), []);
});
