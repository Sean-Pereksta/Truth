import assert from "node:assert/strict";
import { createSoloWorld, soloArenas } from "../source/Mobile/solo-world.js";
import { travel } from "../source/Mobile/solo-traversal.js";

const maps = new Set();
assert.equal(soloArenas.length, 5);
for (let arena = 0; arena < soloArenas.length; arena++) {
  for (const seed of [0, 1776, 32449, 948012]) {
    const m = createSoloWorld(seed, arena);
    if (!seed) maps.add(m.terrain.heights.join(","));
    assert.equal(m.arena, arena);
    assert.equal(m.spawns.length, 24);
    assert.ok(m.waterSources.length >= 10);
    assert.ok(m.landmarks.length >= 7);
    assert.ok(m.nodes.some(node => node.type === "berry"));
    assert.ok(m.terrain.waters.some(height => Number.isFinite(height)));
    assert.ok(m.props.some(prop => prop[0] === "wild_beacon"));
    assert.ok(m.props.every(prop => prop.slice(1, 9).every(Number.isFinite)));
    assert.ok(m.caches.length > 100);
    assert.ok(m.caches.some(site => site.y > m.heightAt(site.x, site.z) + 2));
    for (const { x, z, y } of [...m.spawns, ...m.waterSources, ...m.caches, ...m.wildlife]) {
      assert.ok(m.canOccupy(x, z, undefined, y), `Bad site, arena ${arena}, seed ${seed} at ${x},${z}`);
    }
    const rock = m.nodes.find(node => node.type === "stone");
    const { x, z, propIndex } = rock;
    const layers = m.bodiesAt(x, z).filter(b => b.index === propIndex);
    assert.equal(layers.length, 2);
    const top = Math.max(...layers.map(b => b.y + b.h));
    const shelf = Math.min(...layers.map(b => b.y + b.h));
    assert.equal(m.groundBelow(x, z, top - 0.05), shelf);
    assert.equal(m.canOccupy(x, z), false);
    assert.equal(m.groundBelow(x, z, top), top);
    assert.ok(m.canOccupy(x, z, undefined, top));
    assert.ok(m.canOccupy(x, z, new Set([propIndex])));
    assert.ok(m.groundBelow(x, z, top, new Set([propIndex])) < top);
  }
}
assert.equal(maps.size, 5);

// Exercise the real movement and collision loop through both offset stair flights.
function walkRoute(arena, landmark, yaw, route, elevation) {
  const map = createSoloWorld(1812, arena);
  const origin = map.landmarks.find(site => site.name === landmark);
  const point = (u, v) => ({
    x: origin.x + u * Math.cos(yaw) + v * Math.sin(yaw),
    z: origin.z - u * Math.sin(yaw) + v * Math.cos(yaw)
  });
  const start = point(...route[0]);
  const game = { map, removed: new Set(), pieces: [] };
  const actor = { ...start, y: map.heightAt(start.x, start.z), anim: 0 };
  for (const [u, v] of route.slice(1)) {
    const goal = point(u, v), dx = goal.x - actor.x, dz = goal.z - actor.z;
    actor.yaw = Math.atan2(dx, dz);
    const distance = Math.hypot(dx, dz), steps = Math.ceil(distance / 0.09);
    for (let i = 0; i < steps; i++) travel(game, actor, 0, 1, 0.02, distance / steps / 0.02);
    assert.ok(Math.hypot(actor.x - goal.x, actor.z - goal.z) < 0.12, `${landmark} blocked at ${u},${v}`);
  }
  assert.ok(Math.abs(actor.y - map.heightAt(origin.x, origin.z) - elevation) < 0.03, landmark + " floor");
}
walkRoute(4, "Beacon Point", 0.27, [[-1, -9], [-1, 3.6], [3.72, 3.6], [3.72, -1.83], [0, -1.83]], 6);
walkRoute(2, "Cirque signal lodge", 0.56, [[0, -7], [0, 7]], 0);
walkRoute(3, "Sunken Abbey", -1, [[1.94, 11], [1.94, 1]], 3.24);
walkRoute(0, "Old aqueduct", 1, [[6, 9], [6, 0], [-6, 0], [-6, -9]], 0);
walkRoute(1, "Dustfall Mines", -0.7, [[0, -10], [0, 10]], 0);
console.log("Five arenas, 20 scenarios, site clearance and landmark routes passed.");
