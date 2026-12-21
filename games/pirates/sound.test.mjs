import test from 'node:test'
import assert from 'node:assert/strict'
import {Sound,voyageMusic} from './sound.js'
import {newGame,flagship} from './voyage.js'
import {fire} from './battle.js'

test('Combat includes grappling, distant cannon fire and boarding, and ends when clear',()=>{
 const g=newGame(),f=flagship(g),b=g.ships[1]
 g.ships=[f,b]
 assert.equal(voyageMusic(g,f,null,''),'peace')
 g.engaged=true
 assert.equal(voyageMusic(g,f,null,''),'battle')
 b.x=266;b.z=0
 assert.equal(voyageMusic(g,f,null,''),'peace')
 assert.equal(fire(g,f,1,b),'')
 assert.equal(voyageMusic(g,f,null,''),'battle')
 g.t+=5
 assert.equal(voyageMusic(g,f,null,''),'peace')
 g.link=b.id
 assert.equal(voyageMusic(g,f,null,''),'battle')
 assert.equal(voyageMusic(g,f,{},''),'boarding')
 assert.equal(voyageMusic(g,f,{},'Orders'),'pause')
 g.dock=0;g.link=null
 assert.equal(voyageMusic(g,f,null,''),'port')
})

function rig(t){
 const original=globalThis.Audio,context=globalThis.AudioContext
 t.after(()=>{globalThis.Audio=original;globalThis.AudioContext=context})
 globalThis.Audio=class{
  paused=true
  plays=0
  play(){this.plays++;this.paused=false;this.onplaying();return Promise.resolve()}
  pause(){this.paused=true;this.onpause()}
 }
 globalThis.AudioContext=class{
  currentTime=0
  state='running'
  createMediaElementSource(){return {connect(){}}}
 }
 const s=new Sound()
 s.setup=()=>{
  s.bus=()=>({gain:{setTargetAtTime(value,at,time){Object.assign(this,{value,at,time})}}})
  for(const key of ['calm','war','ambient','music','fx'])s[key]=s.bus()
  s.check=Infinity;s.bar=()=>{}
 }
 s.start()
 const step=(seconds,mode)=>{s.c.currentTime=seconds;s.update(seconds,mode,0,0)}
 return {s,step,a:s.theme.audio}
}

test('Battle theme fades smoothly, stays on the same stream during boarding and pauses after fading out',t=>{
 const {s,step,a}=rig(t)
 assert.ok(a.src.endsWith('/piratetheme.mp3')&&a.loop)
 step(0,'peace')
 assert.ok(a.paused)
 step(1,'battle')
 assert.equal(s.score,'theme')
 const plays=a.plays,gain=s.theme.bus.gain
 assert.ok(gain.value>0&&gain.time>.2)
 assert.equal(s.war.gain.value,0)
 assert.equal(s.calm.gain.value,0)
 step(3,'boarding')
 assert.equal(a.plays,plays)
 assert.equal(gain.at,1)
 step(4,'peace')
 assert.equal(gain.value,0)
 assert.ok(gain.time>.4&&!a.paused)
 assert.equal(s.calm.gain.value,1)
 step(5,'battle')
 assert.equal(a.plays,plays)
 assert.ok(gain.value>0)
 step(6,'peace')
 step(11,'peace')
 assert.ok(a.paused)
 step(12,'battle')
 assert.equal(a.plays,plays+1)
 s.volume(0,.75)
 assert.equal(s.music.gain.value,0)
 assert.equal(s.fx.gain.value,.75)
})
test('A failed MP3 falls back to the synthesized encounter track without overlapping music',t=>{
 const {s,step,a}=rig(t)
 step(1,'battle')
 a.onerror()
 step(2,'battle')
 assert.equal(s.war.gain.value,1)
 assert.equal(s.theme.bus.gain.value,0)
 assert.equal(s.calm.gain.value,0)
 step(3,'pause')
 assert.equal(s.war.gain.value,0)
})