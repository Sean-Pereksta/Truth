import {getMap} from './maps.js';
import {activeCode,startSlot,weaponSlot} from './loadouts.js';
import {Match} from './match.js';
import {ArenaView} from './render.js';
import {Soundscape} from './audio.js';
import {Controls} from './input.js';
import {Lobby,loadProfile,validGame} from './lobby.js';
import {Views} from './hud.js';
import {gameSettings,haunted} from './setup.js';
import {buildFor} from './career.js';
import {Seats} from './pads.js';
import {fallenSound} from './fallenaudio.js';
import {Party} from './party.js';
import {ManagedRoom} from './managed.js';
import {pack,Replica} from './sync.js';

const $=id=>document.getElementById(id);
const profile=loadProfile();
const sound=new Soundscape();
const lobby=new Lobby(profile,act);
const controls=new Controls(profile,act);
const hud=new Views();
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
  if(round?.opening)$('loading').hidden=true;
  round=null;
  controls.enable(false);
  lobby.close();
  $('hud').hidden=true;
  $('menu').hidden=false;
  lobby.show();
  view.lobby(profile.map);
  sound.scene(profile.map,profile.mode==='zombies'?'haunted':'menu');
  menuTime=1;
}

function hostSettings(){
  return {...gameSettings(profile,party),seed:crypto.getRandomValues(new Uint32Array(1))[0]};
}

function makeSeats(){
  const count=party?1:profile.locals;
  const ids=Array.from({length:count},(_,i)=>party?.id??i);
  return new Seats(ids,party?true:profile.keyboard,profile,controls,act);
}

function start(settings,seats=makeSeats()){
  if(party)seats.bind();
  const kits=[],builds=[];
  seats.ids.forEach((id,i)=>{
    const slot=i?profile.localSlots[i-1]:profile.selected;
    kits[id]=profile.loadouts[slot].code;
    builds[id]=buildFor(profile,slot);
  });
  for(const member of party?.roster||[]){
    kits[member.id]=member.kit;
    if(member.build)builds[member.id]=member.build;
  }
  kits[party?.id||0]=activeCode(profile);
  const match=new Match({...settings,kits,builds,quality:profile.quality,map:getMap(settings.map,settings),name:profile.name});
  for(const member of party?.roster||[]) match.players[member.id].name=member.name;
  if(!party)for(const id of seats.ids.slice(1))match.players[id].name='Player '+(id+1);
  const names=new Set();
  for(const p of match.players){
    const base=[...p.name].slice(0,14).join('');
    let n=2;
    while(names.has(p.name)) p.name=base+' '+n++;
    names.add(p.name);
  }
  const me=match.players[party?.id||0];
  const replica=party && (party.managed || !party.isHost)?new Replica(match):null;
  round={match,me,replica,seats,countdown:3,paused:false,done:false,elapsed:0,foot:0,previousY:0,
    lastCount:4,network:0,events:[],feedback:[],lastFrame:performance.now()};
  lobby.close();
  $('menu').hidden=true;
  $('hud').hidden=false;
  controls.gun=['gun','race'].includes(match.mode)||match.restriction>=0;
  controls.padOnly=!seats.keyboard;
  for(const id of seats.ids)seats.reset(match.players[id],weaponSlot(match.players[id].weapon));
  controls.enable(true);
  view.start(match,seats.ids.length>1);
  hud.reset(match,seats.ids,profile.layout,seats.keyboard);
  sound.scene(settings.map,'match');
  previous=performance.now();
}

function receive(e){
  if(e.type==='notice'){
    lobby.toast(e.message);
  } else if(e.type==='closed'){
    leave();home();lobby.toast(e.message);
  } else if(e.type==='roster'){
    if(!party) return;
    if(!round) {
      if(party.isHost&&profile.mode!=='zombies')profile.count=Math.max(profile.count,party.roster.length);
      lobby.refresh(party);
    } else if(party.isHost && !party.managed) {
      for(const p of round.match.players) {
        if(p.human && !party.roster.some(m=>m.id===p.id)) {
          p.name='Bot '+p.id;
          p.human=false;
        }
      }
    }
  } else if(e.type==='start'){
    if(!validGame(e.settings)||!party || e.settings.humans!==party.roster.length || party.roster.some(p=>p.id>=e.settings.count)) {
      leave(); home(); lobby.toast('Invalid match. Please join another room.');
      return;
    }
    start(e.settings);
  } else if(e.type==='frame'){
    if(!round?.replica || round.done) return;
    const first=!round.replica.seq;
    const wasAlive=round.me.hp>0;
    const before=round.match.state.round;
    if(round.replica.receive(e.snapshot)){
      round.countdown=round.replica.countdown;
      round.lastFrame=performance.now();
      if(round.match.crystals&&round.match.state.round!==before){
        // The packet with the spawn event can be missed during a side swap.
        round.seats.reset(round.me,weaponSlot(round.me.weapon));
      }else if(first || !wasAlive && round.me.hp) {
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
  const link=joining=kind==='joinServer'?new ManagedRoom(receive):new Party(receive);
  try {
    link.setKit(activeCode(profile),buildFor(profile));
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
    case 'joinServer':case 'host':case 'join':connect(kind,argument);break;
    case 'exit':
      if(party?.isHost && party.managed){party.menu();break;}
      if(party?.isHost) party.menu();
      else if(party) leave();
      home();
      break;
    case 'map':if(round)break;view.lobby(profile.map);sound.scene(profile.map,profile.mode==='zombies'?'haunted':'menu');menuTime=1;break;
    case 'start':{
      if(joining || (party && !party.isHost))return;
      if(!lobby.canStart())return;
      const seats=makeSeats(),issue=seats.bind();
      if(issue){lobby.toast(issue);return;}
      const s=hostSettings();
      party?.start(s);
      if(party?.managed)break; // Wait for the server to confirm seats and the round seed.
      start(s,seats);
      if(!party){
        // Keep pointer lock in the original input event. Allow the browser
        // to paint the cover before the first texture upload. A local
        // countdown only starts after the first play frame is presented.
        const night=s.mode==='zombies',cover=$('loading');
        cover.classList.toggle('night',night);
        $('status').textContent='Entering '+(night?haunted[s.map]:round.match.map.name);
        cover.hidden=false;
        round.opening=true;
      }
      for(const m of party?.roster||[])round.match.players[m.id].human=true;
      break;
    }
    case 'lost':
      act('pause');
      lobby.toast('Player '+argument+' disconnected. Reconnect the controller, then resume.');
      break;
    case 'pause':case 'scores':
      lobby.padKey='start';
      if(!round || round.done)return;
      if(round.opening){
        round.opening=false;
        $('loading').hidden=true;
      }
      round.paused=true;
      controls.enable(false);
      sound.scene(round.match.map.id,'paused');
      lobby.pause(round.match,round.me,kind==='scores',!!party);
      break;
    case 'resume':
      if(!round || round.done)return;
      {
        const issue=round.seats.bind();
        if(issue){lobby.toast(issue);return;}
      }
      lobby.close();
      controls.enable(true);
      sound.scene(round.match.map.id,'match');
      round.paused=false;
      previous=performance.now();
      break;
    case 'kit':
      party?.setKit(activeCode(profile),buildFor(profile));
      if(round&&!round.done&&round.countdown>0)round.seats.seats[0].weapon=controls.weapon=startSlot(activeCode(profile));
      break;
    case 'switch':sound.play('switch');break;
    case 'volume':sound.setVolume(profile.volume);break;
  }
}

// Replicate the simulation immediately. Present melee damage, impact
// sound and the kill feed at the contact frame of the local animation.
function handleEvents(r,dt=0) {
  const {match,me,feedback}=r;
  for(const e of match.events){
    const at=view.effect(e)||0;
    feedback.push({at,e});
  }
  if(party?.isHost && !party.managed)r.events.push(...match.events);
  match.events.length=0;
  let keep=0;
  for(const item of feedback){
    if(item.at>view.clock+dt){feedback[keep++]=item;continue;}
    const e=item.e;
    hud.event(e,match);
    fallenSound(sound,e,match,me);
    const self=r.seats.ids.includes(e.by);
    const ear=r.seats.ids.reduce((near,id)=>{
      const p=match.players[id];
      return Math.hypot(e.x-p.x,e.z-p.z)<Math.hypot(e.x-near.x,e.z-near.z)?p:near;
    },me);
    const dx=e.x-ear.x,dz=e.z-ear.z,distance=Math.hypot(dx,dz);
    const pan=(dx*Math.cos(ear.yaw)-dz*Math.sin(ear.yaw))/Math.max(1,distance);
    // start() has already aligned the seats. A queued opening spawn must
    // not overwrite a slot picked during the countdown before the first draw.
    if(e.type==='spawn' && self && match.time>0) {
      const player=match.actor(e.by);
      r.seats.reset(player,weaponSlot(player.weapon));
      sound.play('spawn');
    }
    if(e.type==='purchase'){
      if(self){
        const seat=r.seats.seats.find(s=>s.id===e.by);
        seat.weapon=weaponSlot(e.weapon);
        if(seat===r.seats.seats[0])controls.weapon=seat.weapon;
      }
      sound.play('crystal',{distance,pan});
    }
    if(match.crystals&&e.type==='impact'&&e.damage>0){
      // A crystal breaking is a team-wide cue, including at the far spawn.
      sound.play(e.hp?'crystal':'shatter',{distance:e.hp?distance:Math.min(6,distance),pan});
    }else if((e.type==='shot'&&(self||e.weapon!==13))||e.type==='impact')sound.play(e.type,{weapon:e.weapon,distance,pan});
    if(e.type==='hit'&&e.weapon>=6)sound.play('impact',{weapon:e.weapon,distance,pan});
    if(e.type==='hit' || e.type==='kill'){
      if(self)sound.play(e.type,{headshot:e.headshot});
      if(r.seats.ids.includes(e.target))sound.play(e.type==='hit'?'hurt':'death',{pan});
    }
  }
  feedback.length=keep;
}

function advance(r,dt){
  const {match,me,replica}=r;
  r.network-=dt;
  const send=r.network<=0;
  const inputs=r.paused?{[me.id]:{yaw:me.yaw,pitch:me.pitch}}:
    r.seats.read(dt,replica?send:r.elapsed+dt>=step);
  if(!inputs)return;
  if(!r.paused){
    inputs[me.id].kit=activeCode(profile);
    inputs[me.id].build=buildFor(profile);
  }
  if(replica){
    replica.advance(dt);
    if(performance.now()-r.lastFrame>20000) {
      leave();home();lobby.toast('The host stopped responding.');return;
    }
    const input=inputs[me.id];
    if(send && replica.seq && !(match.crystals&&match.state.intermission)) {
      party.sendInput(input);
      r.network=1/30;
    }
  } else {
    if(r.countdown>0) r.countdown=Math.max(0,r.countdown-dt);
    else {
      r.elapsed+=dt;
      if(party)Object.assign(inputs,party.inputs);
      const before=match.state.round;
      while(r.elapsed>=step && !match.over){
        match.step(step,inputs);
        r.elapsed-=step;
        if(match.crystals&&match.state.round!==before){
          // Align local seats to the new spawns before reading any more input.
          r.network=0;
          break;
        }
      }
    }
  }
  handleEvents(r,dt);
  if(party?.isHost && !party.managed && (r.network<=0 || match.over)){
    party.sendFrame(pack(match,r.events,r.countdown));
    r.events.length=0;r.network=1/15;
  }
  const count=Math.ceil(match.crystals&&match.state.intermission||r.countdown);
  if(count!==r.lastCount){
    r.lastCount=count;
    sound.play(count?'count':'start');
  }
  if(me.vy>2 && r.previousY<=0)sound.play('jump');
  r.previousY=me.vy;
  r.foot+=me.speed*dt;
  if(r.foot>1.95 && me.grounded && me.hp){sound.play('step');r.foot=0;}
  hud.update(match,r.seats.looks,r.countdown,dt);
  view.play(match,r.seats.ids,r.seats.looks,dt,profile.layout);
  if(match.over) {
    r.done=true;
    controls.enable(false);
    // Give the winning blow time to land even when it ends the match
    // on the wind-up tick. Never advance the finished simulation.
    if(match.crystals?.every(c=>!c.hp))r.outro=.87;
    else if(r.feedback.length||view.pulses.some(q=>q.body&&view.clock-q.born<.1))r.outro=.38;
    else results(r);
  }
}

function results({match,me}){
  $('hud').hidden=true;
  const win=lobby.end(match,me);
  sound.scene(match.map.id,'result');
  sound.play(win?'win':'loss');
}

function frame(now) {
  const dt=Math.max(0,Math.min((now-previous)/1000,.14));
  previous=now;
  if(!round||round.done||round.paused)lobby.pollPads(now);
  if(!round){
    if(!lobby.dialog || lobby.inspection || view.repaint) menuTime+=dt;
    if(menuTime>=1/30-.001&&!lobby.painted) {
      view.showHero(Math.min(.14,menuTime),lobby.heroWeapon,lobby.heroKit,lobby.tab==='armory',party?.roster,lobby.inspection);
      menuTime=0;
    }
  } else if(round.opening){
    if(round.opening==='draw'){
      advance(round,0);
      round.opening=false;
      $('loading').hidden=true;
      previous=performance.now();
    }else round.opening='draw';
  } else if(round.outro>0){
    handleEvents(round,dt);
    hud.update(round.match,round.seats.looks,0,dt);
    view.play(round.match,round.seats.ids,round.seats.looks,dt,profile.layout);
    round.outro-=dt;
    if(round.outro<=0)results(round);
  } else if(!round.done && (!round.paused||party))advance(round,dt);
  requestAnimationFrame(frame);
}

addEventListener('resize',()=>{
  view.resize();
  if(round?.paused || round?.done)view.play(round.match,round.seats.ids,round.seats.looks,0,profile.layout);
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
if(lobby.painted)view.prepare(profile.locals>1);
else view.showHero(0,lobby.heroWeapon,lobby.heroKit,lobby.tab==='armory',party?.roster);
$('loading').hidden=true;
const query=new URLSearchParams(location.search);
if(query.has('online')||query.has('server'))lobby.friends();
requestAnimationFrame(frame);
