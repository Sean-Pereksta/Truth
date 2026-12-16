import test from "node:test";
import assert from "node:assert/strict";
import {SoloArena} from "../source/Mobile/solo.js";
import {SeatControls} from "../source/Mobile/local-play.js";

function field() {
  const game=new SoloArena({seed:412,secondName:"Blue"});
  game.clock=10;
  game.map.heightAt=()=>0;
  game.map.canOccupy=game.map.clearSight=()=>true;
  game.map.surfaceAt=()=>-Infinity;
  game.wildlife=game.map.nodes=[];
  game.actors=game.seats.map(s=>s.player);
  game.alive=2;
  for(const [i,a] of game.actors.entries()) Object.assign(a,{x:0,y:0,z:i*2,yaw:0,weapon:"hatchet",bag:{hatchet:1},cooldown:0});
  return game;
}

test("hatchet strikes actual trees from the near face in each biome",()=>{
  for(let arena=0;arena<5;arena++){
    const g=new SoloArena({seed:441,arena});
    g.clock=12;
    const a=g.player;
    g.actors=[a];g.wildlife=[];
    const tree=g.map.nodes.find(n=>n.type==="tree");
    const z=tree.z-g.nodeRadius(tree)-1.35;
    Object.assign(a,{x:tree.x,z,y:g.map.heightAt(tree.x,z),yaw:0,weapon:"hatchet",bag:{hatchet:1}});
    for(let i=0;i<7;i++){
      a.cooldown=0;g.attack(a);
      assert.equal(g.nodeHealth.get(tree.propIndex),6-i);
      assert.equal(g.frame().contacts.at(-1).kind,"wood");
    }
    assert.equal(a.bag.branch,14);
    assert.ok(g.falling.has(tree.propIndex));
    g.harvest(tree);assert.equal(a.bag.branch,14);
  }
});
test("no harvesting behind the player, through obstructions, or outside reach",()=>{
  const g=field(),p=g.player;
  const rock={x:0,z:4,type:"stone",propIndex:g.world.props.length};
  g.world.props.push(["rock",0,0,4,1,0,4,3,4]);
  g.map.nodes=[rock];
  g.actors=[p];
  assert.equal(g.resourceContact(p,2.5,0),rock);
  assert.equal(g.resourceContact(p,2,0),undefined);
  p.yaw=Math.PI;assert.equal(g.resourceContact(p,2.5,0),undefined);
  p.yaw=0;g.map.clearSight=()=>false;assert.equal(g.resourceContact(p,2.5,0),undefined);
});
test("a single hit moves the defender and keeps split HUD feedback independent",()=>{
  const g=field(),[a,b]=g.actors;
  g.attack(a);
  assert.equal(b.health,70);
  assert.equal(g.seatFrame(0).hud.impact,0);
  assert.ok(g.seatFrame(0).hud.confirmed>0);
  assert.ok(g.seatFrame(1).hud.impact>0);
  assert.equal(g.seatFrame(1).hud.confirmed,0);
  for(let i=0;i<10;i++)g.withSeat(g.seats[1],()=>g.updateActor(b,.02));
  assert.ok(Math.abs(b.z-2.4)<.01);
  assert.equal(g.contacts.length,1);
});
test("make, make and equip and maximum batches pay once",()=>{
  const g=field(),p=g.player;
  Object.assign(p.bag,{branch:7,stone:7,fiber:7});
  g.command("craft:spear");assert.equal(p.weapon,"hatchet");
  g.command("makeEquip:spear");assert.equal(p.weapon,"spear");
  g.command("craft:arrows:max");assert.equal(p.bag.arrows,15);
  g.command("craft:arrows:max");assert.equal(p.bag.arrows,15);
});
test("reinforce and salvage require an owned, aimed piece and are not repeatable",()=>{
  const g=field(),p=g.player;
  p.bag.branch=6;
  const wall={id:"wall",owner:55,x:0,y:0,z:2,w:3,h:2.3,d:.27,angle:0,health:20,propIndex:g.nextProp++};
  g.pieces.push(wall);
  const id=wall.propIndex;
  g.command("reinforce:"+id);assert.equal(p.bag.branch,6);
  wall.owner=p.id;
  g.command("reinforce:"+id);assert.equal(p.bag.branch,4);assert.ok(wall.health>20);
  g.clock++;g.command("reinforce:"+id);assert.equal(p.bag.branch,4);
  g.command("salvage:"+id);assert.ok(g.removed.has(id));
  const held=p.bag.branch;
  g.clock++;g.command("salvage:"+id);assert.equal(p.bag.branch,held);
});
test("tap Y cycles and hold Y picks with the right stick without consuming a neutral release",()=>{
  const g=field(),c=new SeatControls(0),f=g.frame();
  const poll=(down,y=0)=>c.poll({buttons:Array.from({length:16},(_,i)=>({pressed:i===3&&down})),axes:[0,0,0,y]},f,.1,()=>{});
  poll(false);poll(true);poll(false);assert.ok(c.actions.includes("weapon:1"));
  poll(true);poll(true);poll(true,-1);assert.equal(c.menu,"wheel");
  poll(false);assert.ok(c.actions.includes("pack:hatchet"));
  poll(true);poll(true);poll(true);poll(false);assert.deepEqual(c.actions,["unfocus"]);
});