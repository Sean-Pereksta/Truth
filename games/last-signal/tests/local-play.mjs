import test from "node:test";
import assert from "node:assert/strict";
import { SoloArena } from "../source/Mobile/solo.js";
import { SeatControls, validDevices } from "../source/Mobile/local-play.js";
import { rivalFortCandidate, stepRivalFort } from "../source/Mobile/solo-forts.js";

function field(difficulty = 3) {
  const game = new SoloArena({ seed: 91, name: "Red", secondName: "Blue", difficulty });
  game.clock = 28;
  game.map.heightAt = () => 0;
  game.map.surfaceAt = () => -Infinity;
  game.map.canOccupy = game.map.clearSight = () => true;
  game.map.caches = game.map.nodes = game.wildlife = [];
  for (const actor of game.actors) Object.assign(actor, { x: -95, z: 60 + actor.id, y: 0, decision: 60 });
  for (const [i, seat] of game.seats.entries()) Object.assign(seat.player, {
    x: 40 + i * 10, y: 0, z: 0, yaw: 0, cooldown: 0, bag: { branch: 6, fiber: 5 }
  });
  return game;
}

function pad(index = 0) {
  return { index, id: "Twin", axes: [0,0,0,0], buttons: Array.from({ length:17 }, () => ({ pressed:false })) };
}

test("two distinct slots, sparse device indices, neutral on connect and reconnect", () => {
  const a = pad(), b = pad(3);
  assert.ok(validDevices(["0","3"], [a,b]));
  assert.ok(validDevices(["keys","3"], [b]));
  for (const pair of [["3","3"],["0","2"],["0","keys"]]) assert.ok(!validDevices(pair, [a,b]));
  const c = new SeatControls(0), f = field().seatFrame(1);
  b.axes[1] = -1; b.buttons[7].pressed = true;
  c.poll(b,f,.04);
  assert.deepEqual(c.sample().actions, ["unfocus"]);
  assert.equal(c.forward, 0);
  c.poll(pad(3),f,.04);
  c.poll(b,f,.04);
  assert.equal(c.forward, 1);
  assert.deepEqual(c.sample().actions, ["+Attack"]);
  c.reset();
  assert.deepEqual(c.sample().actions, ["unfocus"]);
  assert.equal(c.forward, 0);
});

test("one arena tick, two independent live cameras, actions and damage feedback", () => {
  const g = field(), [one, two] = g.seats;
  assert.equal(g.actors.length, 24);
  assert.equal(g.actors.filter(a => !g.seatOf(a)).length, 22);
  g.setSeatInput(0,{ yaw:0, pitch:.4, forward:1, actions:["+Guard"] });
  g.setSeatInput(1,{ yaw:1.25, pitch:-.6, forward:0, actions:["build:wall","rotate:1"] });
  g.step(.04);
  assert.equal(g.clock,28.04);
  assert.ok(one.player.z > 0 && two.player.z === 0);
  assert.equal(g.seatFrame(0).camera.pitch,.4);
  assert.equal(g.seatFrame(1).camera.pitch,-.6);
  assert.equal(g.seatFrame(1).hud.buildId,"wall");
  assert.equal(g.seatFrame(0).hud.buildId,"");
  assert.ok(one.player.guard && !two.player.guard);
  assert.notEqual(one.playerFortPlans,two.playerFortPlans);
  g.damage(two.player,10,one.player);
  assert.ok(g.seatFrame(0).hud.confirmed > 0);
  assert.ok(g.seatFrame(1).hud.impact > 0);
  assert.equal(g.seatFrame(1).hud.confirmed,0);
  g.damage(one.player,999,two.player);
  g.setSeatInput(1,{yaw:0,forward:1,actions:["cancel"]});
  g.step(.05);
  assert.ok(two.player.z > 0 && !g.winner);
  assert.equal(g.player,one.player);
});

test("pad-only construction cycles ready pieces, rotates, extends and cancels without double spending", () => {
  const g=field(), c=new SeatControls(0), p=pad(3);
  function send(...buttons) {
    const f=g.seatFrame(1);
    p.buttons.forEach((b,i)=>b.pressed=buttons.includes(i));
    c.poll(p,f,.05);
    g.setSeatInput(1,c.sample());
  }
  send();
  send(15); send();
  assert.equal(g.seats[1].build[0],"wall");
  send(15); send();
  assert.equal(g.seats[1].build[0],"ramp");
  send(14); send();
  send(5); send();
  assert.notEqual(g.seats[1].buildAngle,0);
  send(4); send();
  assert.equal(g.seats[1].buildAngle,0);
  send(12); send();
  assert.ok(c.rows(g.seatFrame(1)).every(row=>row.id.startsWith("blueprint")));
  send(1); send();
  assert.equal(g.seatFrame(1).hud.buildId,"wall");
  send(7);
  assert.equal(g.pieces.length,1);
  g.setSeatInput(0,{yaw:0,actions:["build:wall","repeat"]});
  assert.equal(g.pieces.length,2);
  for(let n=0;n<20;n++)send(7);
  assert.equal(g.pieces.length,2);
  assert.equal(g.seats[1].player.bag.branch,5);
  g.seats[1].player.x+=3;
  for(let n=0;n<12;n++)send(7);
  assert.equal(g.pieces.length,3);
  assert.equal(g.seats[1].player.bag.branch,4);
  assert.equal(g.seats[0].player.bag.branch,5);
  send();send(1);
  assert.equal(g.seats[1].build,null);
  assert.equal(g.seats[0].build[0],"wall");
  assert.equal(g.seats[1].meleeStarted,null);
});

test("a champion pursues a visible retreat, searches from memory and respects depleted stamina", () => {
  const g=field(), rival=g.actors[1];
  Object.assign(g.seats[1].player,{x:120});
  Object.assign(rival,{ x:40,z:-11,yaw:0,weapon:"spear",bag:{spear:1},role:"duelist" });
  g.player.weapon="sword";
  g.thinkRival(rival);
  g.clock+=.4;
  g.player.z+=1.8;
  g.thinkRival(rival);
  assert.equal(rival.intent,"engage");
  assert.ok(rival.pressUntil>g.clock);
  g.moveRival(rival,rival.target,.04,"engage");
  assert.ok(rival.speed>5);
  rival.stamina=18;
  g.moveRival(rival,rival.target,.04,"engage");
  assert.ok(rival.speed<5);
  g.map.clearSight=()=>false;
  g.clock+=.3;
  Object.assign(g.player,{ x:80,z:52 });
  g.thinkRival(rival);
  assert.equal(rival.intent,"search");
  assert.equal(rival.target.x,40);
  assert.equal(rival.target.z,1.8);
  rival.stamina=70;
  g.thinkRival(rival);
  assert.ok(rival.target.z>1.8 && rival.target.z<6);
});

test("a builder returns to an affordable breach, spending only for the destroyed piece", () => {
  const g=field(), builder=g.actors[1];
  Object.assign(builder,{ x:90,z:0,yaw:0,buildBias:.67,weapon:"spear",bag:{spear:1,branch:12,fiber:12} });
  function complete() {
    for(let i=0;i<250;i++){
      g.clock+=.1;
      const choice=rivalFortCandidate(g,builder,{});
      if(!choice)continue;
      builder.target=choice.target;
      stepRivalFort(g,builder,.1);
      if(builder.fortWork?.next===builder.fortWork?.pieces.length)return;
    }
    assert.fail("did not complete fort");
  }
  complete();
  const work=builder.fortWork, first=work.pieces[0], survivor=work.pieces[1];
  assert.equal(work.kind,"camp");
  const before=builder.bag.branch;
  g.damageFort(first,999,g.player);
  assert.ok(g.removed.has(first.propIndex));
  complete();
  assert.equal(work.pieces[1],survivor);
  assert.notEqual(work.pieces[0].propIndex,first.propIndex);
  assert.equal(builder.bag.branch,before-1);
});
