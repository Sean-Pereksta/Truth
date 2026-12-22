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
 g.t+=11
 assert.equal(voyageMusic(g,f,null,''),'battle')
 b.sinking=.1
 assert.equal(voyageMusic(g,f,null,''),'peace')
 b.sinking=0;b.x=380
 assert.equal(voyageMusic(g,f,null,''),'peace')
 b.x=266;g.t+=2
 assert.equal(voyageMusic(g,f,null,''),'peace')
 g.link=b.id
 assert.equal(voyageMusic(g,f,null,''),'battle')
 assert.equal(voyageMusic(g,f,{},''),'boarding')
 assert.equal(voyageMusic(g,f,{},'Orders'),'pause')
 g.dock=0;g.link=null
 assert.equal(voyageMusic(g,f,null,''),'port')
})

test('Only a hostile, active fort involved in the exchange sustains combat music',()=>{
 const g=newGame(),f=flagship(g)
 g.ships=[f]
 const p={x:f.x+164,z:f.z-20,r:78,id:9,faction:g.war[0],fort:80}
 g.ports=[p]
 assert.equal(fire(g,f,1,p),'')
 assert.equal(voyageMusic(g,f,null,''),'battle')
 g.engagedFort=3
 assert.equal(voyageMusic(g,f,null,''),'peace')
 g.engagedFort=9;p.fort=0
 assert.equal(voyageMusic(g,f,null,''),'peace')
 p.fort=80;g.war=[]
 assert.equal(voyageMusic(g,f,null,''),'peace')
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
  for(const key of ['calm','ambient','music','fx'])s[key]=s.bus()
  s.check=Infinity;s.bar=()=>{}
 }
 s.start()
 const step=(seconds,mode)=>{s.c.currentTime=seconds;s.update(seconds,mode,0,0)}
 return {s,step,a:s.theme.audio}
}

test('Battle theme fades smoothly, stays on the same stream during boarding and pauses after fading out',t=>{
 const {s,step,a}=rig(t)
 assert.ok(a.src.endsWith('/piratetheme.mp3')&&a.loop)
 a.duration=400;a.currentTime=28
 step(0,'peace')
 assert.ok(a.paused)
 step(1,'battle')
 assert.equal(a.currentTime,0)
 assert.equal(s.score,'theme')
 a.currentTime=16
 const plays=a.plays,gain=s.theme.bus.gain
 assert.ok(gain.value>0&&gain.time>.2)
 assert.equal(s.calm.gain.value,0)
 step(3,'boarding')
 assert.equal(a.currentTime,16)
 assert.equal(a.plays,plays)
 assert.equal(gain.at,1)
 step(4,'peace')
 assert.equal(gain.value,0)
 assert.ok(gain.time>.4&&!a.paused)
 assert.equal(s.calm.gain.value,0)
 assert.ok(s.peace.bus.gain.value>0)
 step(5,'battle')
 assert.equal(a.currentTime,0)
 a.currentTime=7.5
 assert.equal(a.plays,plays)
 assert.ok(gain.value>0)
 step(6,'peace')
 step(11,'peace')
 assert.ok(a.paused)
 step(12,'battle')
 assert.equal(a.currentTime,0)
 assert.equal(a.plays,plays+1)
 s.volume(0,.75)
 assert.equal(s.music.gain.value,0)
 assert.equal(s.fx.gain.value,.75)
})
test('Menus and boarding preserve the current battle, while a fresh battle starts at zero',t=>{
 const {a,step}=rig(t)
 step(0,'audition');a.currentTime=4
 step(1,'pause');step(3,'battle')
 assert.equal(a.currentTime,0)
 a.currentTime=37
 step(4,'battle');step(5,'pause');step(7,'pause');step(9,'boarding')
 assert.equal(a.currentTime,37)
 step(10,'battle');step(11,'port');step(12,'boarding')
 assert.equal(a.currentTime,0)
})

test('The sailing synth stays silent through slow loads, boarding and battle music tests',t=>{
 const {s,step,a}=rig(t)
 s.bar=()=>assert.fail('No synthesized music in combat')
 a.onwaiting()
 step(1,'battle')
 step(5,'boarding')
 assert.equal(s.score,'loading')
 assert.equal(s.calm.gain.value,0)
 step(6,'audition')
 assert.equal(s.score,'loading')
 a.onplaying()
 step(7,'audition')
 assert.equal(s.score,'theme')
 step(8,'pause')
 assert.equal(s.theme.bus.gain.value,0)
 assert.equal(s.score,'silent')
})

test('A real gesture retries a controller launch blocked by autoplay rules',async t=>{
 const {s,step,a}=rig(t)
 step(0,'peace')
 const play=a.play
 a.play=()=>Promise.reject(new DOMException('Gesture required','NotAllowedError'))
 step(1,'battle')
 await new Promise(setImmediate)
 step(2,'battle')
 assert.equal(s.score,'blocked')
 a.play=play
 s.c.state='suspended'
 s.c.resume=async()=>{s.c.state='running'}
 s.unlock()
 step(3,'battle')
 assert.equal(s.score,'theme')
 assert.equal(a.paused,false)
})

test('A failed stream retries the same MP3 as a file on the same audio element',async t=>{
 const {s,step,a}=rig(t)
 const url=a.src
 const request=t.mock.method(globalThis,'fetch',async()=>new Response('audio bytes'))
 step(1,'battle')
 await a.onerror()
 step(2,'battle')
 assert.equal(request.mock.callCount(),1)
 assert.equal(request.mock.calls[0].arguments[0],url)
 assert.match(a.src,/^blob:/)
 URL.revokeObjectURL(a.src)
 assert.equal(s.theme.audio,a)
 assert.equal(s.score,'theme')
 assert.equal(s.calm.gain.value,0)
})

test('An unavailable recording reports an error and can be retried without a different song',async t=>{
 const {s,step,a}=rig(t)
 t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:404}))
 t.mock.method(Date,'now',()=>1000)
 step(1,'battle')
 await a.onerror()
 step(2,'battle')
 assert.equal(s.score,'error')
 assert.equal(s.theme.bus.gain.value,0)
 assert.equal(s.calm.gain.value,0)
 const plays=a.plays
 s.unlock()
 assert.equal(a.plays,plays)
 Date.now.mock.mockImplementation(()=>5000)
 s.unlock()
 step(5,'battle')
 assert.equal(s.score,'theme')
 assert.equal(a.plays,plays+1)
})

test('peace.mp3 loops and restarts only on leaving combat, including across menus',t=>{
 const {s,step}=rig(t),p=s.peace.audio
 step(0,'peace')
 assert.ok(p.src.endsWith('/peace.mp3')&&p.loop)
 p.currentTime=40
 step(1,'pause');step(3,'port')
 assert.equal(p.currentTime,40)
 step(4,'battle');step(6,'boarding');step(8,'pause')
 assert.equal(s.peace.bus.gain.value,0)
 step(9,'peace')
 assert.equal(p.currentTime,0)
 p.currentTime=7
 step(16,'peace')
 assert.equal(p.currentTime,7)
})
