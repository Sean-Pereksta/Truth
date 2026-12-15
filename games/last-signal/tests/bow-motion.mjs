import assert from "node:assert/strict";
import test from "node:test";
import { ArenaRenderer } from "../source/Mobile/render.js";

// Exercise the same model matrices sent to WebGL, without a GPU or a browser.
function fixture(weapon = "bow") {
  const renderer = Object.create(ArenaRenderer.prototype);
  const arms = [];
  Object.assign(renderer, {
    archery: new Map(), box: { count: 36 }, rock: { count: 36 },
    makeMesh(vertices, material = 0) {
      assert.ok(vertices.length % 33 === 0 && vertices.every(Number.isFinite));
      return { vertices, material, count: vertices.length / 11 };
    },
    forearm(batch, origin, hand, left) { arms[left ? 0 : 1] = hand; }
  });
  const frame = { clock: 10, player: { weapon, id: 1 }, pack: [["arrows", "", 2],["stone", "", 3]] };
  function step(charge, swing = 0, dt = 1/30) {
    const batch = new Map();
    Object.assign(frame.player, {charge, swing});
    frame.clock += dt;
    renderer.hand(batch, frame, frame.clock);
    for (const transforms of batch.values()) assert.ok(transforms.every(Number.isFinite));
    return batch;
  }
  step(0);
  step(0,0,0.25);
  return {renderer, step, arms, frame};
}

function gap(a,b) {
  return Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);
}

test("the bow flexes continuously with both strands, shaft and draw hand joined", () => {
  const {renderer, step, arms} = fixture();
  const {bow, arrow} = renderer.archery.get("bow");
  assert.equal(bow.material, 12);
  for (let i = 0; i <= 30; ++i) {
    const draw = i / 30;
    const batch = step(draw);
    const arc = batch.get(bow), thread = batch.get(renderer.box), shaft = batch.get(arrow);
    assert.equal(arc[19], draw);
    assert.equal(thread.length, 40);
    const nock = shaft.slice(12,15);
    assert.ok(gap(arms[1],nock) < 0.06);
    for (const offset of [0,20]) {
      assert.ok(gap(nock,thread.slice(offset+12,offset+15)) < 1e-6);
      const tip = [0,1,2].map(i=>thread[offset+12+i]+thread[offset+4+i]);
      // Match the vertex-shader bend at each end to the end of the string.
      const v = bow.vertices;
      let nearest = Infinity;
      for (let j = 0; j < v.length; j += 11) {
        if (Math.abs(v[j+1]) < 0.71) continue;
        const x = v[j], y = v[j+1]+draw*v[j+6], z = v[j+2]+draw*v[j+7];
        const point = [0,1,2].map(k=>arc[k]*x+arc[k+4]*y+arc[k+8]*z+arc[k+12]);
        nearest = Math.min(nearest, gap(point,tip));
      }
      assert.ok(nearest < 0.022);
    }
  }
});

test("the shaft leaves on release, returns with available ammo and never reappears on empty", () => {
  const {renderer, step, frame} = fixture("whisperstring");
  const gear = renderer.archery.get("whisperstring");
  assert.ok(step(1).has(gear.arrow));
  assert.ok(!step(0,0.34).has(gear.arrow));
  assert.ok(!step(0,0.23).has(gear.arrow));
  assert.ok(step(0,0.08).has(gear.arrow));
  assert.ok(step(0).has(gear.arrow));
  frame.pack = [];
  assert.ok(!step(1).has(gear.arrow));
  assert.ok(!step(0).has(gear.arrow));
  frame.player.weapon = "stormcaller";
  assert.ok(!step(0).has(renderer.rock));
  frame.pack = [["stone","",1]];
  assert.ok(step(1).has(renderer.rock));
  assert.equal(renderer.archery.size, 2);
});
