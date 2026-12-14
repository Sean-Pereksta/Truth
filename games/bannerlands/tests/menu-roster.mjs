import assert from 'node:assert/strict';
import test from 'node:test';
import {HOUSES,UNIT_DEFS,HOUSE_CONTENT,houseRoster} from '../core.js';
import {armyCatalog,installArmyCatalog} from '../army-catalog.js';
import {heroProfile} from '../heroes.js';

test('the commander and every available unit appear exactly once',()=>{
  for(const house of HOUSES){
    const {leader,field,train,specialty}=armyCatalog(house);
    const units=[...field,...train];
    assert.equal(leader,heroProfile(house.sigil));
    assert.equal(leader.sigil,house.sigil);
    assert.equal(field[0].label,leader.name);
    assert.equal(specialty,HOUSE_CONTENT[house.sigil].unit);
    assert.ok(field.some(u=>u.type===specialty));
    assert.deepEqual(units.map(u=>u.type).sort(),['hero',...houseRoster(house.sigil)].sort());
    assert.equal(new Set(units.map(u=>u.type)).size,units.length);
    for(const u of units){
      assert.ok(UNIT_DEFS[u.type]&&u.label&&u.role&&u.summary,house.name+' '+u.type);
      assert.doesNotMatch(u.summary,/NaN|undefined/);
      assert.equal(train.includes(u),!!UNIT_DEFS[u.type].train);
    }
  }
});

test('house-specific exceptions stay visible',()=>{
  const roster=sigil=>armyCatalog(HOUSES.find(h=>h.sigil===sigil));
  assert.ok(roster('dragon').field.some(u=>u.type==='dragon'));
  assert.ok(!roster('sun').field.some(u=>u.type==='siege'));
  assert.ok(roster('sun').field.some(u=>u.type==='sun_horse_archer'));
  assert.deepEqual(roster('bone').field.map(u=>u.type).sort(),['hero','freefolk_spear','freefolk_slinger','freefolk_archer','giant'].sort());
  assert.deepEqual(roster('bone').train,[]);
});

test('changing houses refreshes the model label, portraits and unit details',()=>{
  const elements={armyRosterDetail:{},armyRosterCount:{},commanderName:{},
    commanderModel:{getContext:()=>null,setAttribute(name,value){this[name]=value;}},
    armyRoster:{
      addEventListener(name,fn){this[name]=fn;},
      set innerHTML(value){
        this.buttons=Array.from(value.matchAll(/data-troop="(\w+)"/g),([,troop])=>({
          dataset:{troop},setAttribute(name,v){this[name]=v;},querySelector(){return this;},closest(){return this;}
        }));
      },
      querySelectorAll(){return this.buttons;}
    }};
  const saved=globalThis.document;
  globalThis.document={getElementById:id=>elements[id]};
  try{
    const view=installArmyCatalog({
      escapeHTML:String,paintTroop:(c,type,h)=>{c.painted=[type,h.sigil];},paintHero:(c,sigil)=>{c.painted=['hero',sigil];}
    });
    for(const h of [...HOUSES,HOUSES[0]]){
      view.select(h);
      view.paint();
      const {armyRoster:list,armyRosterDetail:details,commanderModel}=elements;
      assert.ok(commanderModel['aria-label'].includes(heroProfile(h.sigil).name));
      assert.equal(list.buttons.find(b=>b['aria-pressed']==='true').dataset.troop,HOUSE_CONTENT[h.sigil].unit);
      assert.equal(list.buttons.length,houseRoster(h.sigil).length+1);
      for(const button of list.buttons){
        assert.deepEqual(button.painted,[button.dataset.troop,h.sigil]);
        list.click({target:button});
        assert.equal(list.buttons.filter(b=>b['aria-pressed']==='true').length,1);
        assert.equal(button['aria-pressed'],'true');
        assert.ok(details.innerHTML.includes(button.dataset.troop==='hero'?heroProfile(h.sigil).name:UNIT_DEFS[button.dataset.troop].label));
      }
    }
  }finally{
    if(saved===undefined)delete globalThis.document;
    else globalThis.document=saved;
  }
});
