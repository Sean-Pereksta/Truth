import assert from 'node:assert/strict';
import {BattleAudio} from '../../battle-audio.js';
import {SOUNDBANK} from '../../soundbank.js';
import {readSoundSettings} from '../../sound-settings.js';

const param=()=>({value:1,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
const node=()=>({connect(target){return target;},disconnect(){},start(){},stop(){},gain:param(),frequency:param(),pan:param(),playbackRate:param()});
const context={state:'running',currentTime:0,sampleRate:8000,destination:node(),createGain:node,createOscillator:node,
  createBiquadFilter:node,createBufferSource:node,createStereoPanner:node,
  createBuffer:(_channels,samples)=>({getChannelData:()=>new Float32Array(samples)})};
const audio=new BattleAudio(context);
for(const kind of ['block','volley','siege','hooves'])assert.equal(audio.play(kind,.5),true);
assert.equal(audio.play('siege'),false);assert.equal(audio.play('click'),true);assert.equal(audio.play('click'),true);
assert.equal(audio.play('click'),false);assert.equal(audio.voices.size,6);
for(const voice of audio.voices)voice.onended();
audio.mute(true);assert.equal(audio.play('click'),false);audio.mute(false);
const heard=[],view={x:0,y:560,w:800,h:440,zoom:1};
audio.play=(kind,pan,level)=>heard.push({kind,pan,level});
const event=(x,type)=>({type,x,y:20,life:.18,maxLife:.2,team:0});
const g={playerTeam:0,config:{fogOfWar:true},units:new Proxy([],{get(){throw Error('Army scan');}}),
  isVisibleTo:(_team,p)=>p.team===0||p.x<25,
  effects:[event(18,'blockImpact'),event(24,'explosion'),event(26,'blockImpact'),event(-70,'explosion')],
  projectiles:[{type:'arrow',sx:21,sy:20,t:.05},{type:'bolt',sx:26,sy:20,t:.08}],
  hash:{visit(_x,_y,r,fn){assert.equal(r,6);fn({x:22,y:20,hp:25,charging:true});}}};
audio.update(g,view,1000);
assert.deepEqual(heard.map(e=>e.kind),['siege','block','volley','hooves']);
assert.ok(heard.find(e=>e.kind==='block').pan<0);assert.ok(heard.find(e=>e.kind==='siege').pan>0);
audio.update(g,view,1120);assert.equal(heard.length,4,'No replay or second hoofbeat');
g.effects.push(event(26,'explosion'));g.projectiles.push({type:'arrow',sx:26,sy:20,t:.03});
audio.update(g,view,1240);assert.equal(heard.length,4,'Friendly projectiles and impacts also obey location-only fog');
g.paused=true;audio.update(g,view,1600);assert.equal(heard.length,4);
console.log('PASS six-voice ceiling, order feedback reservation, stereo positioning, event deduplication, paused time, mute and coordinate-based fog.');

// Visibility must govern the score and the ambient mix as well as one-shots.
// A hostile player under fog must not be detectable by a musical change.
const mix=new BattleAudio(context);
const soundLog=[],beds={},score=[];
mix.play=(cue,pan,level)=>{soundLog.push({cue,pan,level});return true;};
mix.bed=(cue,level)=>{beds[cue]=level;};
mix.score.schedule=(_,intensity)=>score.push(intensity);
const world={
  config:{fogOfWar:true},time:10,playerTeam:0,isVisibleTo:g.isVisibleTo,
  teams:[{companies:[]},{companies:[{id:17,x:20,y:20,routing:true,routedAt:10}]}],
  buildings:[{type:'keep',x:26,y:20,hp:500,maxHp:2000,stage:4},{type:'keep',x:20,y:20,hp:500,maxHp:2000,remembered:true}],
  effects:[event(26,'explosion')],projectiles:[{type:'rock',sx:26,sy:20,t:.05}],
  fireZones:[{x:26,y:20}],hash:{visit(){}}
};
mix.update(world,view,10000);
assert.equal(beds.fire,0);assert.equal(beds.crowd,0);
assert.equal(score.at(-1),0);assert.equal(soundLog.length,0);
world.time=10.5;
world.teams[0].companies=[{id:1,x:17,y:20,routing:true,routedAt:10.45}];
world.buildings[0].x=20;world.buildings[0].stage=1;
world.projectiles.push({type:'rock',sx:21,sy:20,t:.01});
mix.update(world,view,10500);
assert.ok(score.at(-1)>.6);
const outpost=beds.crowd;
assert.ok(outpost>0);
assert.ok(soundLog.some(e=>e.cue==='launch'&&e.pan>0));
assert.ok(soundLog.some(e=>e.cue==='recall'&&e.pan<0));
world.time=10.98;
world.teams[0].companies=structuredClone(world.teams[0].companies);
world.buildings[0].stage=4;
world.effects.push({type:'explosion',x:20,y:20,life:1.08,maxLife:1.1});
mix.update(world,view,11000);
assert.ok(soundLog.some(e=>e.cue==='collapse'));
assert.equal(soundLog.filter(e=>e.cue==='recall').length,1);
assert.ok(beds.crowd>outpost);assert.ok(score.at(-1)>.85);
const capital=beds.crowd;
mix.update(world,{...view,zoom:.25},11500);
assert.ok(beds.crowd<capital*.5);
console.log('PASS camera attenuation, stage-dependent city sounds, company rout, siege music, collapse, and silent hidden contacts.');

// An older saved mix preserves its levels and opt-out on the first run.
const storage=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
try{
  const saved={voices:false,music:35,command:70,muted:true};
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>JSON.stringify(saved)}});
  assert.deepEqual(readSoundSettings(),{music:35,combat:80,ambient:62,command:70,muted:true,bugles:false});
  saved.bugles=true;
  assert.equal(readSoundSettings().bugles,true);
}finally{
  if(storage)Object.defineProperty(globalThis,'localStorage',storage);
  else delete globalThis.localStorage;
}

const orders=new BattleAudio(context);
orders.buffers.bugle={};
assert.equal('voice' in SOUNDBANK,false);
for(const kind of ['charge','hold','advance','regroup','move','attack','retreat','rally','siegeOrder','bombard','assault','blockade','withdraw','victory','defeat']){
  assert.equal(SOUNDBANK.bugle.clips[kind].length,2);
  assert.ok(orders.play(kind));
  assert.equal(orders.bugle.buffer,orders.buffers.bugle);
  assert.equal(orders.bugle._call,kind);
  orders.bugle.onended();
}
for(const kind of ['block','volley','siege','hooves','click','click'])assert.ok(orders.play(kind));
assert.ok(orders.play('move'));
assert.ok(orders.play('lay'));
assert.equal(orders.voices.size,6);
[...orders.voices].at(-1).onended();
const first=orders.bugle;
assert.equal(first._call,'siegeOrder');
assert.ok(orders.play('lay'));
assert.ok(!first._stopping);
for(let i=0;i<40;i++)assert.ok(orders.play(i%2?'withdraw':'attack'));
assert.equal(orders.voices.size,6);
assert.ok(first._stopping);
first.onended();
assert.equal(orders.bugle._call,'withdraw');
assert.equal(orders.voices.size,6);
orders.play('victory');
assert.equal(orders.bugle._call,'victory');
orders.play('rally');
orders.setMix({...orders.mix,bugles:false});
orders.bugle.onended();
assert.equal(orders.bugle,null);
assert.ok(orders.play('move'),'Ordinary click feedback remains available');
assert.equal(orders.bugle,null);
orders.mute(true);
assert.equal(orders.play('move'),false);
console.log('PASS bugle cues, legacy preferences, rapid orders with a full foreground pool, outcome priority and opt-out.');
