import test from 'node:test';
import assert from 'node:assert/strict';
import {loadProfile} from './lobby.js';
import {abilities,talents,masteryLevel,rank,rankName,recordMatch,prestige,refreshDay,buildFor,restoreCareer} from './career.js';
import {modes,chooseMode,gameSettings,validGame,setupIssue,restoreSetup} from './setup.js';
import {cleanBuild} from './build.js';
import {pollMenu} from './menu-pad.js';
import {Armory} from './armory.js';
import {perkIndex} from './loadouts.js';

test('every mode has a valid setup, including split and private party limits',()=>{
  const p=restoreSetup({locals:2,keyboard:false,localSlots:[4,1,5],layout:'horizontal',companions:3});
  for(const mode of Object.keys(modes)){
    chooseMode(p,mode);
    const s={...gameSettings(p),seed:1};
    assert.equal(s.humans,2);
    assert.equal(s.count,mode==='duel'?2:mode==='zombies'?4:8);
    assert.equal(validGame(s),true);
    assert.equal(setupIssue(p),'');
    assert.equal(validGame({...s,bots:[...s.bots.slice(1),null]}),false);
    assert.equal(validGame({...s,mode:'constructor'}),false);
    assert.equal(validGame({...s,duration:99999}),false);
    assert.equal(validGame({...s,humans:s.count+1}),false);
  }
  const copy=restoreSetup(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(copy,p);
  assert.equal(gameSettings(copy,{roster:[{}, {}, {}]}).humans,3);
  assert.match(setupIssue(p,{roster:Array(5).fill({})}),/4 players/);
  chooseMode(p,'last');
  p.bots.forEach(b=>b.team=0);
  assert.match(setupIssue(p),/each team/);
  chooseMode(p,'duel');
  assert.match(setupIssue(p,{roster:[{}, {}, {}]}),/2 players/);
  const solo=gameSettings(restoreSetup({mode:'zombies'}));
  assert.equal(solo.count,1);
  assert.equal(solo.timeOfDay,'night');
});

test('build selections travel separately from the kit and cannot stack passives',()=>{
  const p=loadProfile();
  const arm=Object.create(Armory.prototype);
  arm.profile=p;
  arm.slot=0;
  arm.changed=()=>{};
  const second=buildFor(p,1);
  arm.apply('perk',2);
  assert.equal(perkIndex(arm.code),2);
  for(const [i,k] of Object.keys(talents).entries()){
    arm.apply('perk',4+i);
    assert.equal(perkIndex(arm.code),0);
    assert.equal(buildFor(p).perk,k);
    assert.deepEqual(cleanBuild(buildFor(p)),buildFor(p));
  }
  arm.apply('perk',1);
  assert.equal(buildFor(p).perk,'');
  assert.equal(perkIndex(arm.code),1);
  for(const [i,k] of Object.keys(abilities).entries()){
    arm.apply('ability',i);
    assert.equal(buildFor(p).ability,k);
  }
  assert.deepEqual(buildFor(p,1),second);
  const bad=restoreCareer({builds:[{armor:3,warrior:8,perk:'toString',ability:'__proto__'}]},[],[]);
  assert.deepEqual(bad.builds[0],{armor:0,warrior:0,perk:'',ability:'wind'});
});

test('arena, undead and daily records are independent, daily rewards only pay once',()=>{
  const p=loadProfile(), day=new Date(2026,1,10,23,50);
  const world={mode:'zombies',difficulty:'veteran',map:{id:'valley'},zstate:{wave:11}};
  const me={kit:p.loadouts[0].code,kills:50,deaths:1,waves:10,bosses:1,revives:3,weaponKills:[50],shots:102,hits:85};
  const first=recordMatch(p,world,me,false,day);
  assert.equal(first.bonus,500);
  assert.equal(recordMatch(p,world,me,false,day).bonus,0);
  assert.equal(p.matches,0);
  assert.equal(p.undead.matches,2);
  assert.equal(p.undead.visits.valley,2);
  assert.equal(p.undead.difficulties.veteran,2);
  assert.equal(p.undead.highWave,11);
  assert.equal(p.undead.weaponKills[0],100);
  assert.equal(p.undead.shots,204);
  assert.equal(buildFor(p).mastery,10);
  for(let i=0;i<3;i++)recordMatch(p,{...world,mode:'team',zstate:null},{kit:p.loadouts[i].code,deaths:1},true,day);
  assert.equal(p.wins,3);
  assert.equal(p.daily.variety,3);
  assert.equal(p.undead.wins,0);
  refreshDay(p,new Date(2026,1,11));
  assert.equal(p.daily.variety,0);
  assert.equal(p.daily.waves,0);
  assert.equal(p.undead.waves,20);
  assert.equal(prestige(p),false);
  p.xp=60000;
  assert.equal(rank(p),55);
  assert.equal(rankName(p),'Legend');
  assert.equal(prestige(p),true);
  assert.equal(rank(p),1);
  assert.equal(p.prestige,1);
  assert.equal(masteryLevel(1000),25);
  assert.equal(buildFor(p).mastery,10);
});

test('controller menus handle sparse device IDs, held Start, and return from pause',t=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'document');
  const prev=Object.getOwnPropertyDescriptor(navigator,'getGamepads');
  t.after(()=>{
    if(old)Object.defineProperty(globalThis,'document',old);else delete globalThis.document;
    if(prev)Object.defineProperty(navigator,'getGamepads',prev);else delete navigator.getGamepads;
  });
  let clicks=0,resumes=0;
  const p={connected:true,buttons:[],axes:[0,0]};
  const lobby={tab:'play',dismiss(){resumes++;}};
  globalThis.document={getElementById:id=>id==='start'?{click(){clicks++;}}:null};
  Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[null,null,p,null]});
  p.buttons[9]={pressed:true};
  pollMenu(lobby,0);pollMenu(lobby,900);
  assert.equal(clicks,1);
  lobby.dialog='pause';
  pollMenu(lobby,950);
  assert.equal(resumes,0);
  p.buttons[9].pressed=false;pollMenu(lobby,1000);
  p.buttons[9].pressed=true;pollMenu(lobby,1150);
  assert.equal(resumes,1);
});
