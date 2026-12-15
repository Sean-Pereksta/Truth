import assert from "node:assert/strict";
import test from "node:test";
import { ArenaRenderer } from "../source/Mobile/render.js";
import { SoloArena } from "../source/Mobile/solo.js";

const camera = { x:0, y:0, z:0, right:[1,0,0], up:[0,1,0], forward:[0,0,1] };
const close = (x,y) => assert.ok(Math.abs(x-y) < 1e-5, x+" vs "+y);

for (const weapon of ["bow","whisperstring"]) {
  const forest = weapon === "whisperstring";
  test(weapon + " passes the last loaded mesh from the string into flight", () => {
    const player = { weapon, id:0, charge:1, swing:0 };
    const frame = { mode:"match", player, pack:[["arrows","",1]], clock:20 };
    const r = Object.assign(Object.create(ArenaRenderer.prototype), {
      frame, archery:new Map(), box:{count:36}, forearm(){},
      makeMesh(data,material) { return {count:data.length/11, material}; }
    });
    r.hand(new Map(),frame,frame.clock);
    frame.clock += 0.25;
    const drawn = new Map();
    r.hand(drawn,frame,frame.clock);
    const mesh = r.archery.get(weapon).arrow;
    const ready = drawn.get(mesh);
    assert.ok(ready);
    frame.pack = [];
    player.charge = 0;
    let oldZ = -Infinity;
    for (const age of [0,0.03,0.06,0.09,0.13,0.17,0.25]) {
      const hands = new Map(), world = new Map();
      frame.clock = 20.25 + age;
      player.swing = 0.36 - age;
      r.releasePose = null;
      r.hand(hands,frame,frame.clock);
      assert.ok(!hands.has(mesh));
      const row = ["arrow",0,-0.18,1+age*45,0,Math.PI/2,false,0,age,forest,false];
      r.flyingArrow(world,row,camera,0);
      const arrow = world.get(mesh);
      assert.equal(arrow.length,20);
      assert.ok(arrow.every(Number.isFinite));
      if (!age) {
        ready.slice(0,16).forEach((n,i) => close(n,arrow[i]));
        for (const [id,bounced] of [[1,false],[0,true]]) {
          const other = new Map();
          r.flyingArrow(other,[...row.slice(0,7),id,0,forest,bounced],camera,0);
          close(other.get(mesh)[14]+0.738, row[3]);
        }
      }
      assert.ok(arrow[14] > oldZ);
      oldZ = arrow[14];
      if (age >= 0.17) close(arrow[14]+arrow[10]*0.738,row[3]);
    }
  });

  test(weapon + " shows one real shot, followed by a temporary wall impact", () => {
    const g = new SoloArena({arena:0,seed:88});
    g.clock = 25;
    const a = g.player;
    Object.assign(a,{x:-7,z:11,y:0,yaw:Math.PI,bag:{branch:12,fiber:12,arrows:1,[weapon]:1}});
    Object.assign(g.input,{yaw:a.yaw,pitch:-0.02});
    g.command("build:wall");
    g.command("repeat");
    g.command("cancel");
    const wall = g.pieces[0], health = wall.health;
    a.z = 15;
    g.command("equip:"+weapon);
    a.cooldown = 0;
    g.command("+Attack");
    for (let i=0;i<10;i++) g.step(0.1);
    assert.equal(g.frame().shots.length,0);
    g.command("-Attack");
    g.step(0.03);
    const [shot] = g.frame().shots;
    assert.equal(shot[0],"arrow");
    assert.equal(shot[7],a.id);
    close(shot[8],0.03);
    assert.equal(shot[9],forest);
    assert.ok(!a.bag.arrows);
    for (let i=0;i<5;i++) g.step(0.05);
    const {shots,arrowMarks} = g.frame();
    assert.equal(shots.length,0);
    assert.equal(arrowMarks.length,1);
    close(arrowMarks[0][3],wall.z+wall.d/2);
    assert.equal(arrowMarks[0][9],forest);
    const afterHit = wall.health;
    assert.ok(afterHit < health);
    g.clock += 2.6;
    g.stepShots(0.01);
    assert.equal(g.frame().arrowMarks.length,0);
    assert.equal(g.dropped.length,1);
    assert.equal(wall.health,afterHit);
  });
}

