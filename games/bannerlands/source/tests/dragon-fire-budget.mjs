// No browser or optional raster library needed. Count submitted draw commands,
// verify bounds on every atlas crop, and exercise dense fire in the real game.
import assert from 'node:assert/strict';
import {Game,HOUSES} from '../../core.js';
import {Renderer} from '../../render.js';
import {drawDragonBreath,drawPackedFlame,prepareFireArt} from '../../dragon-flame.js';

class Commands {
  globalAlpha=1; draws=0; transforms=0; stack=[];
  save(){this.stack.push(this.globalAlpha);}
  restore(){this.globalAlpha=this.stack.pop();}
  createRadialGradient(){return {addColorStop(){}};}
  transform(...args){assert.ok(args.every(Number.isFinite));this.transforms++;}
  beginPath(){} moveTo(){} lineTo(){} stroke(){} fillRect(){}
  drawImage(image,...args){
    assert.ok(args.every(Number.isFinite));
    if(args.length===8){
      const [x,y,w,h]=args;
      assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=image.width+.001&&y+h<=image.height+.001);
    }
    this.draws++;
  }
}
const canvas=()=>{const c=new Commands();return {getContext:()=>c};};
globalThis.document={createElement:canvas};
let snapshots=0;
globalThis.createImageBitmap=async ({width,height})=>{snapshots++;return {width,height};};
const renderer=new Renderer(canvas());
Object.assign(renderer,await prepareFireArt({width:1792,height:1760}));
assert.equal(snapshots,3);
assert.equal(renderer.compactFlame.width,896);
assert.equal(renderer.compactFlame.height,880);
const g={config:{fogOfWar:true},time:3,isVisibleTo:()=>false,
  fireZones:Array.from({length:24},(_,i)=>({x:i%6,y:i%4,radius:1.65,life:4,maxLife:5}))};
const bounds={left:-300,right:300,top:-300,bottom:300};
for(const compact of [true,false]){
  const sheet=compact?renderer.compactFlame:renderer.dragonFlame;
  renderer.compactFire=compact;
  const ground=new Commands();
  g.isVisibleTo=()=>false;
  renderer.fireZones(ground,g,bounds,1);
  assert.equal(ground.draws,0);
  g.isVisibleTo=()=>true;
  renderer.fireZones(ground,g,bounds,1);
  assert.equal(ground.draws,24,'Each visible patch gets exactly one draw.');
  assert.equal(ground.globalAlpha,1);
  for(let i=0;i<96;i++)assert.ok(drawPackedFlame(ground,sheet,i,i>>4,50,50,34,44));
  for(let row=0;row<8;row++)for(const age of [.04,.36,.65,.79,.86]){
    const jet=new Commands(),a=row*Math.PI/4;
    drawDragonBreath(jet,{x:10,y:11},{at:2,dx:Math.cos(a),dy:Math.sin(a),distance:5.5},row,age,compact,sheet,20);
    assert.ok(jet.draws<=(compact?4:9));
    assert.equal(jet.draws>0,age<.85);
    assert.ok(jet.transforms<=(compact?2:4));
    assert.equal(jet.stack.length,0);
    assert.equal(jet.globalAlpha,1);
  }
}
assert.equal(snapshots,3,'No texture rebuilds during combat.');
console.log('PASS Fire crops, fog, all directions, compact and full draw budgets');

const game=new Game({landscape:'open',scale:'standard',enemies:2,house:HOUSES.findIndex(h=>h.sigil==='dragon'),seed:44277});
game.units=[];game.buildings=[];game.byId.clear();
for(const s of game.teams){s.count=0;s.cap=2000;s.alive=true;}
const dragon=game.addUnit(0,'dragon',30,30);
const front=Array.from({length:96},(_,i)=>game.addUnit(1,'infantry',34.6+i%10*.1,29.6+Math.floor(i/10)*.1));
const rear=Array.from({length:1200},(_,i)=>game.addUnit(1,'infantry',70+i%20*.5,30+Math.floor(i/20)*.5));
for(const u of [...front,...rear]){u.maxHp=u.hp=1000000;u.order={mode:'expand'};}
dragon.attackVisual={at:0};game.hash.rebuild(game.units);
game.breatheFire(dragon,front[44],10);
assert.equal(game.dragonBurns.size,front.length);
assert.ok(front.every(u=>u.order.defending));
const t0=performance.now();
for(let i=1;i<=100;i++){game.time=i/30;game.updateHouseEffects(1/30);}
const elapsed=performance.now()-t0;
assert.ok(Math.abs(front[44].hp-(1000000-10-28*100/30))<1e-5,'Direct hit plus strongest burn only.');
assert.ok(rear.every(u=>!u.order.defending));
// A second remote fire should wake just its own region on the following tick.
game.addFireZone(0,rear[0].x,rear[0].y,1,2,10);
game.time+=1/30;game.updateHouseEffects(1/30);
assert.ok(rear[0].order.defending);
assert.ok(!rear.at(-1).order.defending);
console.log('PASS 96 burning units, 1,200 distant expanders, 100 effect ticks in '+elapsed.toFixed(1)+' ms');
