const assert=require('node:assert/strict');
global.window=global;
const noop=()=>{};
const ctx=new Proxy({},{get:(t,k)=>t[k]??noop});
global.document={createElement:()=>({getContext:()=>ctx})};
global.Foes={blast:noop,interceptLine:noop};
for(const name of ['creature-gear','mythic-gear','combat','progression','weapon-art','sprites'])require('../'+name+'.js');
assert.equal(Combat.guns[55].forgeId,'god-gun');
assert.equal(Progress.suits[21].creatureId,'unicorn-armor');
function encounter(id,suit=0,hp=1000){
  const p=Progress.newPlayer(),w=Combat.makeGun(id);
  p.guns=[w];p.suit=suit;p.shield=0;
  const e={x:p.x+48,y:p.y,r:18,hp,maxHp:hp};
  const g={player:p,enemies:[e],aim:e,time:0,stage:1,hostile:[],rng:()=>.5,blocked:()=>false,
    hurtEnemy:(e,n)=>{e.hp-=n},sound:noop,fx:noop};
  Progress.recalc(g);
  return {g,e,w,p,run(n=60,shoot=true){for(let i=0;i<n;i++){g.time+=1/60;Combat.update(g,1/60,{firePressed:shoot&&i===0});}}};
}
for(let id=56;id<=61;id++){
  const t=encounter(id);
  t.w.shots=id===60?5:3;
  t.run(20);Combat.draw(ctx,t.g);t.run(40,false);
  assert(t.e.hp<1000,Combat.guns[id].name);
  if(id===56)assert(t.e.marked>0);
  if(id===57)assert(t.e.frost>0);
  if(id===59)assert.equal(t.e.hp,910);
  if(id===60)assert(t.e.burn>0);
  Combat.drawGun(ctx,id,0,0,1,0,{flash:.05});
  assert(Combat.makeGun(id,()=>.95,true).rarity);
}
for(let i=22;i<=25;i++)Art.portrait(ctx,'suit',i,0,0,40);
const a=encounter(58,22);a.p.hp=20;a.e.hp=250;a.run();
assert.equal(a.p.maxHp,118);assert(Combat.rateFor(a.g,a.w)>2.5);assert(a.e.hp<181);
const b=encounter(58,23);b.e.marked=2;b.run();assert(b.e.hp<943);
const c=encounter(61,24,5);c.run();assert.equal(c.p.shield,4);assert(c.g.combat.entities.some(v=>v.kind==='sentry'));
const d=encounter(56,25);d.p.dashTime=.1;d.run(1,false);assert(d.e.frost>.8);
console.log('Six weapon attacks, four armor effects, equipment drawing and legacy IDs passed');
