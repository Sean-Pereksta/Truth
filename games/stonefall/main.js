import {getMap} from './maps.js';
import {activeCode,startSlot} from './loadouts.js';
import {Match} from './match.js';
import {ArenaView} from './render.js';
import {Soundscape} from './audio.js';
import {Controls} from './input.js';
import {Lobby,loadProfile,validGame} from './lobby.js';
import {HUD} from './hud.js';
import {Party} from './party.js';
import {pack,Replica} from './sync.js';

const $=id=>document.getElementById(id);
const profile=loadProfile();
const sound=new Soundscape();
const lobby=new Lobby(profile,act);
const controls=new Controls(profile,act);
const hud=new HUD();
const view=new ArenaView($('view'),profile);
const step=1/60;
let party=null,joining=null,round=null,previous=0,menuTime=0;
sound.setVolume(profile.volume);
$('pause').onclick=()=>act('pause');
$('scores').onclick=()=>act('scores');

function leave(){
  const old=party||joining;
  joining=party=null;
  old?.close();
  lobby.refresh(null);
}

function home(){
  round=null;
  controls.enable(false);
  lobby.close();
  $('hud').hidden=true;
  $('menu').hidden=false;
  lobby.show();
  view.lobby(profile.map);
  sound.scene(profile.map,'menu');
  menuTime=1;
}

function hostSettings(){
  const {map,mode,difficulty}=profile;
  const count=Math.max(profile.count,Math.ceil((party?.roster.length||1)/2)*2);
  return {map,mode,difficulty,count,seed:crypto.getRandomValues(new Uint32Array(1))[0]};
}

function start(settings){
  const kits=[];
  for(const member of party?.roster||[])kits[member.id]=member.kit;
  kits[party?.id||0]=activeCode(profile);
  const match=new Match({...settings,kits,map:getMap(settings.map),name:profile.name});
  for(const member of party?.roster||[]) match.players[member.id].name=member.name;
  const names=new Set();
  for(const p of match.players){
    const base=[...p.name].slice(0,14).join('');
    let n=2;
    while(names.has(p.name)) p.name=base+' '+n++;
    names.add(p.name);
  }
  const me=match.players[party?.id||0];
  const replica=party && !party.isHost?new Replica(match):null;
  round={match,me,replica,countdown:3,paused:false,done:false,elapsed:0,foot:0,previousY:0,
    lastCount:4,network:0,events:[],lastFrame:performance.now()};
  lobby.close();
  $('menu').hidden=true;
  $('hud').hidden=false;
  controls.gun=match.mode==='gun';
  controls.weapon=startSlot(me.kit);
  controls.look.yaw=me.yaw; controls.look.pitch=0;
  controls.enable(true);
  view.start(match,me);
  hud.reset(match,me);
  sound.scene(settings.map,'match');
  previous=performance.now();
}

function receive(e){
  if(e.type==='closed'){
    leave();home();lobby.toast(e.message);
  } else if(e.type==='roster'){
    if(!party) return;
    if(!round) {
      if(party.isHost) profile.count=Math.max(profile.count,2*Math.ceil(party.roster.length/2));
      lobby.refresh(party);
    } else if(party.isHost) {
      for(const p of round.match.players) {
        if(p.human && !party.roster.some(m=>m.id===p.id)) {
          p.name='Bot '+p.id;
          p.human=false;
        }
      }
    }
  } else if(e.type==='start'){
    if(!validGame(e.settings)||!party || party.roster.some(p=>p.id>=e.settings.count)) {
      leave(); home(); lobby.toast('Invalid match. Please join another room.');
      return;
    }
    start(e.settings);
  } else if(e.type==='frame'){
    if(!round?.replica || round.done) return;
    const first=!round.replica.seq;
    const wasAlive=round.me.hp>0;
    if(round.replica.receive(e.snapshot)){
      round.countdown=round.replica.countdown;
      round.lastFrame=performance.now();
      if(first || !wasAlive && round.me.hp) {
        if(!first) controls.weapon=startSlot(round.me.kit);
        controls.look.yaw=round.me.yaw;
        controls.look.pitch=round.me.pitch;
      }
    }
  } else if(e.type==='menu') {
    lobby.refresh(party);home();
  }
}

async function connect(kind,code){
  if(party || joining)return;
  const link=joining=new Party(receive);
  try {
    link.setKit(activeCode(profile));
    await link[kind](profile.name,code);
    if(joining!==link)return;
    joining=null;party=link;
    lobby.refresh(party);
    lobby.friends();
  } catch(e) {
    if(joining!==link)return;
    leave();
    lobby.friends();lobby.toast(e.message);
  }
}

function act(kind,argument){
  switch(kind){
    case 'leave':leave();break;
    case 'host':case 'join':connect(kind,argument);break;
    case 'exit':
      if(party?.isHost) party.menu();
      else if(party) leave();
      home();
      break;
    case 'map':view.lobby(profile.map);sound.scene(profile.map,'menu');menuTime=1;break;
    case 'start':{
      if(party && !party.isHost)return;
      const s=hostSettings();
      party?.start(s);
      start(s);
      for(const m of party?.roster||[])round.match.players[m.id].human=true;
      break;
    }
    case 'pause':case 'scores':
      if(!round || round.done)return;
      round.paused=true;
      controls.enable(false);
      sound.scene(round.match.map.id,'paused');
      lobby.pause(round.match,round.me,kind==='scores',!!party);
      break;
    case 'resume':
      if(!round || round.done)return;
      lobby.close();
      controls.enable(true);
      sound.scene(round.match.map.id,'match');
      round.paused=false;
      previous=performance.now();
      break;
    case 'kit':
      party?.setKit(activeCode(profile));
      if(round && !round.done && round.countdown>0)controls.weapon=startSlot(activeCode(profile));
      break;
    case 'switch':sound.play('switch');break;
    case 'volume':sound.setVolume(profile.volume);break;
  }
}

function handleEvents(r) {
  const {match,me}=r;
  for(const e of match.events) {
    hud.event(e,match,me);
    view.effect(e,me);
    const self=e.by===me.id;
    const dx=e.x-me.x,dz=e.z-me.z,distance=Math.hypot(dx,dz);
    const pan=(dx*Math.cos(me.yaw)-dz*Math.sin(me.yaw))/Math.max(1,distance);
    if(e.type==='spawn' && self) {
      controls.look.yaw=me.yaw;controls.look.pitch=me.pitch;
      if(match.time>0) controls.weapon=startSlot(me.kit);
      controls.focus=false;
      if(match.time>0)sound.play('spawn');
    }
    if(e.type==='shot'||e.type==='impact')sound.play(e.type,{weapon:e.weapon,distance,pan});
    if(e.type==='hit' || e.type==='kill'){
      if(self)sound.play(e.type,{headshot:e.headshot});
      if(e.target===me.id)sound.play(e.type==='hit'?'hurt':'death',{pan});
    }
  }
  if(party?.isHost) r.events.push(...match.events);
  match.events.length=0;
}

function advance(r,dt){
  const {match,me,replica}=r;
  r.network-=dt;
  if(replica){
    replica.advance(dt);
    if(performance.now()-r.lastFrame>20000) {
      leave();home();lobby.toast('The host stopped responding.');return;
    }
    const send=r.network<=0;
    const input=controls.read(dt,send);
    if(send && replica.seq) {
      party.sendInput(input);
      r.network=1/30;
    }
  } else {
    if(r.countdown>0) r.countdown=Math.max(0,r.countdown-dt);
    else {
      r.elapsed+=dt;
      const input=controls.read(dt,r.elapsed>=step);
      const inputs={...party?.inputs,0:input};
      while(r.elapsed>=step && !match.over){
        match.step(step,inputs);
        r.elapsed-=step;
      }
    }
  }
  handleEvents(r);
  if(party?.isHost && (r.network<=0 || match.over)){
    party.sendFrame(pack(match,r.events,r.countdown));
    r.events.length=0;r.network=1/15;
  }
  const count=Math.ceil(r.countdown);
  if(count!==r.lastCount){
    r.lastCount=count;
    sound.play(count?'count':'start');
  }
  if(me.y>0 && !r.previousY)sound.play('jump');
  r.previousY=me.y;
  r.foot+=me.speed*dt;
  if(r.foot>1.95 && !me.y && me.hp){sound.play('step');r.foot=0;}
  hud.update(match,me,controls.look,r.countdown,dt);
  view.play(match,me,controls.look,dt);
  if(match.over) {
    r.done=true;controls.enable(false);
    $('hud').hidden=true;
    const win=lobby.end(match,me);
    sound.scene(match.map.id,'result');
    sound.play(win?'win':'loss');
  }
}

function frame(now) {
  const dt=Math.max(0,Math.min((now-previous)/1000,.14));
  previous=now;
  if(!round){
    if(!lobby.dialog || view.repaint) menuTime+=dt;
    if(menuTime>=1/30-.001) {
      view.showHero(Math.min(.14,menuTime),lobby.heroWeapon,lobby.heroKit,lobby.tab==='armory');
      menuTime=0;
    }
  } else if(!round.done && (!round.paused||party))advance(round,dt);
  requestAnimationFrame(frame);
}

addEventListener('resize',()=>{
  view.resize();
  if(round?.paused || round?.done)view.play(round.match,round.me,controls.look,0);
});
addEventListener('pointerdown',e=>{
  sound.unlock();
  if(e.target.closest('button')&&!e.target.closest('#hud'))sound.play('click');
},{capture:true});
addEventListener('keydown',()=>sound.unlock(),{once:true});
addEventListener('pointerover',e=>{
  if(!round && e.pointerType==='mouse' && e.target.closest('button'))sound.play('hover');
});
addEventListener('pagehide',()=>{if(party||joining){leave();home();}});
$('view').addEventListener('webglcontextlost',e=>{
  e.preventDefault();
  $('status').textContent='Graphics paused. Waiting for your device…';
  $('loading').hidden=false;
});
$('view').addEventListener('webglcontextrestored',()=>location.reload());
home();
view.showHero(0,lobby.heroWeapon,lobby.heroKit,lobby.tab==='armory');
$('loading').hidden=true;
if(new URLSearchParams(location.search).has('online'))lobby.friends();
requestAnimationFrame(frame);
