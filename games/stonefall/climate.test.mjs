import test from 'node:test';
import assert from 'node:assert/strict';
import {ARENAS,arenaWeather,getMap} from './maps.js';
import {chooseArena,gameSettings,restoreSetup,validGame,weatherChoices} from './setup.js';
import {Match} from './match.js';

test('only Harbor and Gardens offer rain in the lobby and accept it in a match',()=>{
  const wet=['harbor','gardens'];
  for(const id of Object.keys(ARENAS)){
    const expected=wet.includes(id)?'rain':'clear';
    const p=restoreSetup({map:id});
    assert.equal(p.weather,expected,id);
    assert.equal('rain' in weatherChoices(id),wet.includes(id));
    assert.equal(restoreSetup({map:id,weather:'rain'}).weather,expected);
    assert.equal(arenaWeather(id,'storm'),expected);
    const room={...gameSettings({...p,weather:'rain'}),seed:15};
    assert.equal(room.weather,expected);
    assert.ok(validGame(room));
    // Old lobbies may still broadcast the old global rain flag.
    const m=new Match({...room,map:getMap(id),weather:'rain'});
    assert.equal(m.weather,expected);
    for(const choice of ['clear','fog','sand']){
      assert.equal(arenaWeather(id,choice),choice);
      assert.equal(restoreSetup({map:id,weather:choice}).weather,choice);
    }
  }
});

test('weather survives map changes and save reload without contaminating another arena',()=>{
  const p=restoreSetup({map:'harbor',weather:'fog'});
  chooseArena(p,'gardens');
  assert.equal(p.weather,'rain');
  p.weather='clear';
  chooseArena(p,'forge');
  p.weather='sand';
  const restored=restoreSetup(JSON.parse(JSON.stringify(p)));
  for(const [id,weather] of [['harbor','fog'],['gardens','clear'],['frost','clear'],['forge','sand']]){
    chooseArena(restored,id);
    assert.equal(restored.weather,weather);
  }
  const draft=restoreSetup(restored);
  draft.weather='fog';
  chooseArena(draft,'harbor');
  assert.equal(restored.weather,'sand');
  assert.notEqual(restored.weatherByMap.forge,'fog');
});

test('invalid keys, stale climates and cancelled setup changes do not alter defaults',()=>{
  const p=restoreSetup({weatherByMap:{foo:'fog',forge:'rain',harbor:'lightning',bazaar:'storm'}});
  assert.deepEqual(p.weatherByMap,{forge:'clear'});
  const before=structuredClone(p);
  chooseArena(p,'constructor');
  assert.deepEqual(p,before);
  assert.equal(p.weather,'rain');
});
