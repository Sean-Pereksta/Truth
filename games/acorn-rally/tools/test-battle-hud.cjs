'use strict';
const assert=require('node:assert/strict');
global.AcornBattle=require('../battle-sim.js');
require('../battle-hud.js');
const HUD=global.AcornBattleHUD;
const calls=[];
let depth=0;
const ctx={
  save(){depth++;},restore(){assert.ok(depth>0);depth--;},
  fillText(label,...args){assert.ok(args.every(Number.isFinite));calls.push(String(label));},
  createLinearGradient(){return {addColorStop(){}};},
  createRadialGradient(){return {addColorStop(){}};}
};
for(const name of ['beginPath','closePath','fill','stroke','clip','arc','rect','roundRect','moveTo','lineTo','translate','rotate','scale','setTransform','fillRect','strokeRect','drawImage']){
  ctx[name]=(...args)=>assert.ok((name==='drawImage'?args.slice(1):args).every(Number.isFinite),name+' received invalid coordinates');
}
global.document={createElement:()=>({getContext:()=>ctx})};
const world=new HUD.CanvasWorld(document.createElement('canvas'));
const st=AcornBattle.create({players:3,seed:123});
function frame(back=false){
  world.render(st,0,{x:240,y:135,w:240,h:135},1.25,back);
  HUD.draw(ctx,st,0,240,135,{multi:true,localIndex:0,lookBack:back});
  HUD.draw(ctx,st,0,390,840,{touch:true});
  HUD.board(ctx,st,240,135);
  assert.equal(depth,0);
}
frame();
assert.ok(calls.includes('3'));
st.countdown=0;st.time=4;st.racers[0].item=1;
st.shots.push({owner:0,x:4,z:3,yaw:.1});
st.pops.push({seat:1,owner:0,x:4,z:3,age:.23,color:st.racers[1].color});
frame(true);
assert.ok(calls.includes(AcornBattle.items[1]));
assert.ok(calls.includes('Pop!'));
st.racers[0].balloons=0;
frame();
assert.ok(calls.includes('Watching '+st.racers[AcornBattle.spectator(st,0)].name));
st.done=true;st.winner=1;
frame();
assert.ok(calls.includes('BATTLE OVER'));
world.dispose();
console.log('Battle HUD and canvas fallback smoke tests passed.');
