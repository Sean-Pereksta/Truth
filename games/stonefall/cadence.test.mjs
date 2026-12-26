import test from 'node:test';
import assert from 'node:assert/strict';
import {getMap} from './maps.js';
import {Match} from './match.js';
import {networkDelay,pack,Replica} from './sync.js';

test('private snapshots and input sends maintain cadence at common refresh rates',()=>{
  for(const fps of [30,45,50,59,60,75,90,100,120,144,165,240]){
    for(const rate of [15,30]){
      const interval=1/rate;
      let left=interval,count=0;
      for(let i=0;i<fps*10;i++){
        left-=1/fps;
        if(left<=1e-7){
          count++;
          left=networkDelay(left,interval);
        }
      }
      assert.equal(count,10*rate,rate+' Hz send at '+fps+' FPS');
    }
  }
});

test('a sub-frame remainder survives but a missed interval never creates a burst',()=>{
  const interval=1/15;
  assert.equal(networkDelay(-.003,interval),interval-.003);
  for(const late of [interval,interval*1.5,interval*30]){
    assert.equal(networkDelay(-late,interval),interval);
  }
});

test('horde animation time follows the displayed body between host snapshots',()=>{
  const opts={mode:'zombies',map:getMap('valley',{mode:'zombies'}),count:1,seed:347};
  const host=new Match(opts),guest=new Match(opts),remote=new Replica(guest);
  for(let i=0;i<36;i++)host.step(1/60,[{}]);
  const z=host.zombies[0];
  z.action='';z.actionUntil=0;
  function sample(time){
    host.time=time;
    z.x=time*4;
    assert.ok(remote.receive(pack(host,host.events.splice(0))));
    assert.equal(guest.time,time);
    assert.equal(host.displayTime,undefined);
  }
  function check(time){
    assert.ok(Math.abs(guest.displayTime-time)<1e-7);
    assert.ok(Math.abs(guest.zombies[0].x-time*4)<1e-7);
  }
  sample(1);check(1);
  sample(1.06);check(1);
  remote.advance(.03);check(1.03);
  sample(1.12);check(1.03);
  remote.advance(.03);check(1.075);
  remote.advance(.03);check(1.12);
  remote.advance(.5);check(1.12);
  sample(1.45);check(1.45);
  host.finish(0);
  sample(1.5);check(1.5);
});
