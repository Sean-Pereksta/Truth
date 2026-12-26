import test from 'node:test';
import assert from 'node:assert/strict';
import {loadProfile} from './lobby.js';
import {WEAPONS,slotItems,PRESETS,PERKS,restoreLoadouts,activeCode,validKit,slotWeapon,startSlot,
  traits,attachments,weaponStats,change} from './loadouts.js';

test('all six presets are distinct, independent and survive a profile reload',()=>{
  const p=restoreLoadouts();
  assert.equal(p.loadouts.length,6);
  assert.equal(new Set(p.loadouts.map(k=>k.code)).size,6);
  assert.deepEqual(p.loadouts,PRESETS);
  assert.deepEqual(p.loadouts.map(k=>slotWeapon(k.code,startSlot(k.code))).sort(),[0,1,2,3,4,5]);
  p.selected=4;
  p.loadouts[4].name='Ravens';
  p.loadouts[4].code=change(activeCode(p),0,'start',0);
  assert.deepEqual(restoreLoadouts(JSON.parse(JSON.stringify(p))),p);
  assert.equal(startSlot(activeCode(p)),0);
  assert.equal(PRESETS[4].name,'Nightfall');
  assert.equal(startSlot(PRESETS[4].code),2);
});

test('old profiles retain XP and starting slot and drop the obsolete assist preference',t=>{
  const data=JSON.stringify({name:'Kora',weapon:2,quality:'low',xp:5042,wins:9,assist:true});
  const before=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:()=>data}});
  t.after(()=>before?Object.defineProperty(globalThis,'localStorage',before):delete globalThis.localStorage);
  const p=loadProfile();
  assert.equal(p.xp,5042);
  assert.equal(p.wins,9);
  assert.equal(startSlot(activeCode(p)),2);
  assert.equal('assist' in p,false);
  assert.equal('weapon' in p,false);
});

test('all slot combinations round trip without changing other choices',()=>{
  for(const {code} of PRESETS)for(let slot=0;slot<3;slot++)
  for(let variant=0;variant<slotItems[slot].length;variant++)for(let rune=0;rune<4;rune++)for(let charm=0;charm<4;charm++){
    const result=change(change(change(code,slot,'variant',variant),slot,'rune',rune),slot,'charm',charm);
    assert.ok(validKit(result));
    const weapon=slotWeapon(result,slot);
    assert.equal(weapon,slotItems[slot][variant]);
    assert.deepEqual(attachments(result,weapon),{rune,charm});
    assert.equal(startSlot(result),startSlot(code));
    assert.equal(traits(result),traits(code));
    for(let i=0;i<3;i++)if(i!==slot){
      assert.equal(slotWeapon(result,i),slotWeapon(code,i));
      assert.deepEqual(attachments(result,i),attachments(code,i));
    }
    const w=weaponStats(result,weapon);
    assert.equal(w.name,WEAPONS[weapon].name);
    assert.ok(w.damage>0 && w.cooldown>0 && w.range>0 && w.speed>=0);
  }
});

test('attachment tradeoffs match the editor and the Gun Game ladder stays fixed',()=>{
  const sun=change(0,0,'rune',1);
  const scarab=change(sun,0,'charm',2);
  assert.equal(weaponStats(sun,0).damage,35);
  assert.equal(weaponStats(scarab,0).damage,37);
  assert.equal(weaponStats(scarab,0).range,31.68);
  assert.equal(weaponStats(change(0,1,'rune',3),1).speed,57.6);
  assert.equal(weaponStats(change(0,2,'rune',3),2).range,2.96);
  assert.equal(weaponStats(change(0,2,'variant',1),5).damage,84);
  assert.equal(weaponStats(0,5).damage,100);
  for(let i=0;i<4;i++)assert.equal(traits(change(0,0,'perk',i)),PERKS[i]);
});

test('malformed saved choices are repaired independently',()=>{
  const p=restoreLoadouts({selected:19,loadouts:[{name:'<Kora>\n',code:0},{code:3<<15},null,{code:-1}]});
  assert.equal(p.selected,0);
  assert.deepEqual(p.loadouts[0],{name:'Kora',code:0});
  assert.deepEqual(p.loadouts.slice(1),PRESETS.slice(1));
  for(const [field,n] of [['variant',9],['perk',-1],['start',3],['rune',4],['charm',1.2],['aim',1]])
    assert.equal(change(57,0,field,n),57);
  assert.equal(change(57,2,'variant',14),57);
  assert.equal(validKit(1<<28),false);
  assert.equal(validKit((1<<21)|(1<<24)),true);
});
