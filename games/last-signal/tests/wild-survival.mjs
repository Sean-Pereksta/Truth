import assert from "node:assert/strict";
import test from "node:test";
import { SoloArena } from "../source/Mobile/solo.js";
import { advanceNeeds, drinkBarrel, storedWater } from "../source/Mobile/solo-needs.js";
import { tryClimb, climbStep, canStand } from "../source/Mobile/solo-traversal.js";

function field(arena=0) {
  const g = new SoloArena({seed:88, arena});
  g.clock=10;
  const p=g.player;
  Object.assign(p,{x:0,y:g.map.heightAt(0,16),z:16,yaw:0,stamina:100,bag:{meal:1,waterskin:1,berries:2}});
  g.input.yaw=0;
  return [g,p];
}

test("food and water separately affect stamina, health and recovery within the solo storm cycle",()=>{
  for(const low of ["hunger","hydration"]){
    const [g,p]=field();
    p.stamina=10;
    p[low]=1;
    for(let i=0;i<100;i++)advanceNeeds(g,p,.1);
    assert.ok(p.strain>.7 && p.health<100);
    const hp=p.health;
    const before=p.stamina;
    g.updateActor(p,.1);
    assert.ok(p.stamina-before<1);
    p.water=42;
    g.usePack(low==="hunger"?"meal":"waterskin");
    p[low]=65;
    for(let i=0;i<50;i++)advanceNeeds(g,p,.1);
    assert.equal(p.strain,0);
    assert.ok(p.health>=hp-.3);
  }
  const [g,p]=field();
  for(let i=0;i<2300;i++)advanceNeeds(g,p,.1);
  assert.equal(p.alive,false);
});
test("sprinting, gorge heat and mountain cold drain reserves, cooked meals slow hunger",()=>{
  function measure(id,speed,fed){
    const [g,p]=field(id);
    p.speed=speed;
    p.hunger=52;
    if(fed)g.usePack("meal");
    else p.hunger=100;
    for(let i=0;i<250;i++){g.clock+=.1;advanceNeeds(g,p,.1)}
    return p;
  }
  const rest=measure(0,0);
  assert.ok(measure(1,0).hydration<rest.hydration);
  assert.ok(measure(2,0).hunger<rest.hunger);
  assert.ok(measure(0,6).hunger<rest.hunger);
  assert.ok(measure(0,0,true).hunger>rest.hunger);
});
test("rain collector accumulates only on match time, shares finite water with waterskin",()=>{
  const [,p]=field();
  const b={collectedAt:0};
  p.hydration=80;
  assert.equal(storedWater(b,100),80);
  assert.equal(drinkBarrel(p,b,40),50);
  assert.deepEqual([p.hydration,p.water],[100,30]);
  assert.equal(drinkBarrel(p,b,40),0);
  assert.equal(storedWater(b,48),10);
});
function platform(g,p) {
  const deck={id:"floor",propIndex:70000,x:p.x,z:p.z+2.12,y:p.y+1.54,w:3,d:3,h:.16,angle:0};
  g.pieces.push(deck);
  return deck;
}
test("Jump mantles onto a valid landing, charging stamina and suppressing attacks",()=>{
  const [g,p]=field(); platform(g,p);
  g.command("+Jump");assert.ok(p.mantle);
  g.command("+Attack");assert.ok(!g.hold.has("attack"));
  for(let i=0;i<15;i++)g.updateActor(p,.05);
  assert.ok(p.y>1.69 && p.stamina<100 && !p.mantle && !p.climb);
});
test("obstructed climbs and removed supports cannot embed the player",()=>{
  const [g,p]=field(), deck=platform(g,p);
  g.pieces.push({...deck,y:p.y+2.2,propIndex:70001,z:p.z});
  assert.ok(!tryClimb(g,p));
  g.pieces.pop();
  assert.ok(tryClimb(g,p));
  g.removed.add(deck.propIndex);
  while(p.mantle)climbStep(g,p,.05);
  assert.equal(p.y,0);
});
test("a short barricade can be vaulted but a full-height wall cannot be tunneled through",()=>{
  for(const [id,h] of [["barricade",1.2],["wall",2.3]]){
    const [g,p]=field();
    g.pieces.push({id,h,w:3,d:.28,x:0,z:16.7,y:0,angle:0,propIndex:70000});
    assert.equal(tryClimb(g,p),id==="barricade");
    while(p.mantle)climbStep(g,p,.04);
    if(id==="wall"){
      for(let i=0;i<60;i++)g.move(p,0,1,.1,10);
      assert.ok(p.z<16.7);
    }else assert.ok(p.z>16.7);
  }
});
test("all arenas recover actual stone overlaps and leave a valid footprint without changing resources",()=>{
  for(let i=0;i<5;i++){
    const [g,p]=field(i);
    const stone=g.map.nodes.find(n=>n.type==="stone" && g.map.bodiesAt(n.x,n.z).some(b=>b.type==="stone" && b.index===n.propIndex));
    assert.ok(stone);
    Object.assign(p,{x:stone.x,z:stone.z,y:g.map.heightAt(stone.x,stone.z)});
    assert.ok(!canStand(g,p.x,p.z,.28,p,p.y));
    g.move(p,0,0,.05,4);
    assert.ok(canStand(g,p.x,p.z,.28,p,p.y));
    assert.deepEqual([p.health,p.hunger,p.hydration,p.stamina],[100,100,100,100]);
  }
});
test("crouch on a high grab to hang, move sideways, then press jump to finish",()=>{
  const [g,p]=field(); platform(g,p); g.input.crouch=true;
  g.command("+Jump");
  for(let n=0;n<12;n++) g.updateActor(p,.05);
  assert.ok(p.hanging && p.climb);
  g.input.right=1;
  g.updateActor(p,.1);
  assert.ok(p.x>.08);
  g.input.right=0;
  g.command("+Jump");
  for(let n=0;n<12;n++) g.updateActor(p,.05);
  assert.ok(!p.hanging && !p.mantle && p.y>1.69);
});
test("ocean swimming keeps the camera above salt water and points the player to a spring",()=>{
  const [g,p]=field(4);
  Object.assign(p,{x:0,z:-169,y:g.map.heightAt(0,-169),hydration:20,water:0});
  g.updateActor(p,.05);g.refreshFocus();
  assert.ok(p.swimming && g.frame().camera.y>g.map.surfaceAt(0,-169));
  assert.ok(!g.focus.some(f=>f.kind==="water"));
  assert.match(g.frame().hud.supply,/^Spring /);
});
test("storage conserves materials through deposits, withdrawals and destruction",()=>{
  const [g,p]=field();
  const box={id:"storage",x:0,z:17,y:0,w:1.35,h:.95,d:1.05,angle:0,propIndex:90000};
  g.pieces.push(box);
  function use(){
    g.clock+=1;
    g.refreshFocus();g.focusChoice=g.focus.findIndex(f=>f.kind==="storage");
    g.use();
  }
  use();assert.equal(box.stash.meal,1);assert.ok(!p.bag.meal);
  use();assert.equal(p.bag.meal,1);assert.equal(box.stash,null);
  use();g.damageFort(box,99,p);
  assert.ok(g.removed.has(box.propIndex));assert.equal(g.dropped.at(-1).items.meal,1);
});
