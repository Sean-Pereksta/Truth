import test from 'node:test';
import assert from 'node:assert/strict';
import {Soundscape} from './audio.js';

// Run the actual synthesizer, replacing only the browser's output nodes.
function fixture() {
  const sound = new Soundscape(), played = [];
  const node = () => ({
    gain:{}, pan:{}, playbackRate:{},
    connect(destination) { this.next=destination; return destination; },
    disconnect() { this.next=null; },
    start() { played.push(this); },
    stop() { this.onended(); }
  });
  sound.ctx = {
    currentTime:1, createGain:node, createBufferSource:node, createStereoPanner:node,
    createBuffer(channels,length,rate) {
      assert.equal(channels,1);
      return {rate,copyToChannel(samples) {
        assert.equal(samples.length,length);
        this.samples = samples.slice();
      }};
    },
    async suspend() {}
  };
  sound.timer = true;
  sound.output = {gain:{setTargetAtTime(level) { this.value=level; }}};
  return {sound,played};
}

test('each extended release and impact has a distinct, bounded, reusable sample',()=>{
  const {sound,played} = fixture();
  for (const kind of ['shot','impact']) for (let weapon=6; weapon<=30; weapon++) {
    sound.play(kind,{weapon});
    const {buffer} = played.at(-1);
    const {samples,rate} = buffer;
    let energy=0;
    for (const value of samples) {
      assert.ok(Math.abs(value)<.941);
      energy+=value*value;
    }
    assert.ok(energy/rate>.0001 && energy/rate<.0071);
    assert.equal(samples[0],0);
    assert.ok(Math.abs(samples.at(-1))<.001);
    sound.ctx.currentTime+=1;
    sound.play(kind,{weapon});
    assert.equal(played.at(-1).buffer,buffer);
    played.at(-1).stop();played.at(-2).stop();
  }
  assert.equal(played.length,100);
  assert.equal(new Set(played.map(s=>s.buffer)).size,50);
});

test('Twin Comets uses one spatial voice, coexists with a second player and obeys mute',()=>{
  const {sound,played} = fixture();
  sound.play('shot',{weapon:10,pan:-.7,distance:6});
  sound.play('shot',{weapon:10});
  sound.play('shot',{weapon:6,pan:.8});
  assert.equal(played.length,2);
  assert.equal(played[0].next.gain.value,.5);
  assert.equal(played[0].next.next.pan.value,-.7);
  assert.equal(played[1].next.next.pan.value,.8);
  const previous=globalThis.document;
  globalThis.document={hidden:false};
  try {
    sound.setVolume(0);
    assert.equal(sound.output.gain.value,0);
    assert.equal(sound.voices.size,0);
    sound.ctx.currentTime+=1;
    sound.play('shot',{weapon:7});
    assert.equal(played.length,2);
  } finally {
    if (previous===undefined) delete globalThis.document;
    else globalThis.document=previous;
  }
});

test('the original six releases retain their shared impact and headshot cues',()=>{
  const {sound,played} = fixture();
  for (let weapon=0; weapon<6; weapon++) {
    sound.ctx.currentTime+=1;
    sound.play('shot',{weapon});
    sound.play('impact',{weapon});
  }
  sound.play('hit',{weapon:10,headshot:true});
  assert.equal(played.length,13);
  assert.equal(sound.cache.size,8);
  assert.equal(played.at(-1).buffer,sound.cache.get('hit/1'));
});
