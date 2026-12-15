import test from 'node:test';
import assert from 'node:assert/strict';
import {Seats,stick} from './pads.js';
import {Match} from './match.js';
import {getMap} from './maps.js';
import {presetCode} from './loadouts.js';

const dt=1/60;
const pad=index=>({index,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))});
const controls=()=>({weapon:0,look:{yaw:0,pitch:0},read(){return {...this.look,weapon:this.weapon,forward:1}}});

test('four sparse controller slots give independent movement, aim, equipment, interaction and attacks',()=>{
  const inputs=[0,2,4,7].map(pad),actions=[];
  const seats=new Seats([0,1,2,3],false,{sensitivity:1},controls(),(...a)=>actions.push(a));
  assert.equal(seats.bind(inputs),'');
  seats.read(dt,true,inputs);
  inputs[0].axes=[1,0,1,0];
  inputs[1].axes=[0,-1,0,-1];inputs[1].buttons[0].pressed=true;
  inputs[2].buttons[3].pressed=true;inputs[2].buttons[2].pressed=true;
  inputs[3].buttons[7].value=.71;inputs[3].buttons[5].pressed=true;
  const a=seats.read(dt,true,inputs);
  assert.equal(a[0].right,1);assert.ok(a[0].yaw<0);assert.equal(a[0].pitch,0);
  assert.ok(a[1].pitch>0);assert.equal(a[1].yaw,0);assert.ok(a[1].jump);
  assert.equal(a[2].weapon,1);assert.ok(a[2].use);assert.equal(a[3].weapon,0);
  assert.ok(a[3].fire&&a[3].ability);assert.ok(!a[0].fire&&!a[3].use);
  const match=new Match({mode:'zombies',humans:4,map:getMap(),count:4,kits:[0,0,presetCode(1),0]});
  match.step(dt,a);
  assert.ok(match.players[1].y>0);
  assert.equal(match.players[3].shots,1);
  assert.equal(match.players[2].shots,0);
  assert.equal(seats.read(dt,true,inputs)[2].weapon,1,'hold does not repeat');
  inputs[1].buttons[9].pressed=true;
  assert.equal(seats.read(dt,true,inputs),null);assert.equal(actions.at(-1)[0],'pause');
});

test('keyboard takes seat one, and releasing a quick press between steps keeps a single jump',()=>{
  const pad2=pad(1),s=new Seats([0,1],true,{sensitivity:1},controls(),()=>{});
  assert.match(s.bind([]),/Player 2/);
  assert.equal(s.bind([pad2]),'');
  s.read(dt,true,[pad2]);
  pad2.buttons[0].pressed=true;
  s.read(.005,false,[pad2]);
  pad2.buttons[0].pressed=false;
  const input=s.read(.012,true,[pad2]);
  assert.equal(input[0].forward,1);assert.equal(input[1].jump,true);
  assert.equal(s.read(dt,true,[pad2])[1].jump,false);
  assert.deepEqual(stick(.02,-.05),[0,0]);
  assert.ok(Math.hypot(...stick(1,1))<=1);
});

test('a disconnected controller pauses locally without hijacking the remaining seats',()=>{
  const a=pad(1),b=pad(3),c=pad(4),events=[];
  const seats=new Seats([0,1,2],false,{sensitivity:1},controls(),(...args)=>events.push(args));
  seats.bind([a,b,c]);
  assert.equal(seats.read(dt,true,[a,c]),null);
  assert.deepEqual(events,[['lost',2]]);
  assert.match(seats.bind([c,a]),/Player 2/);
  assert.equal(seats.bind([c,pad(0),a]),'');
  assert.deepEqual(seats.seats.map(s=>s.index),[1,0,4]);
});
