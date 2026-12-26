import assert from 'node:assert/strict'
import test from 'node:test'
import {Foley,stereoPosition} from './foley.js'
import {clips} from './waves-bank.js'
import {ladderFrame} from './traversal.js'

test('Stereo placement follows the listener through a turn on either broadside',()=>{
 const listener={x:0,z:0}
 assert.ok(stereoPosition(listener,{x:19,z:0},0)>.8)
 assert.ok(stereoPosition(listener,{x:19,z:0},Math.PI)<-.8)
 assert.ok(stereoPosition(listener,{x:-19,z:0},0)<-.8)
 assert.equal(stereoPosition(listener,listener,0),0)
})
test('A planted foot sounds once, with a single landing after a crossing',()=>{
 const hits=[]
 const f=new Foley({play:(...args)=>hits.push(args)})
 f.data={}
 const lane={side:-1,x:-5,z:0,deck:{x:-3.5,z:0}}
 const hero={host:{deck:6.55},x:0,z:0}
 for(let i=0;i<231;i++){
  const t=i/60
  hero.ladderPose=ladderFrame(hero.host.deck,lane,t,3.83)
  f.step(hero,t);f.step(hero,t)
 }
 delete hero.ladderPose
 f.step(hero,4);f.step(hero,4.1)
 const steps=hits.filter(v=>v[0]==='rung')
 assert.ok(steps.length>=17&&steps.length<=19)
 for(let i=1;i<steps.length;i++)assert.equal(steps[i][2],-steps[i-1][2])
 assert.equal(hits.filter(v=>v[0]==='land').length,1)
})
test('The effect mix reserves headroom for close weapons and releases completed sources',()=>{
 const c={createBufferSource(){
  return {playbackRate:{},connect(){},disconnect(){},start(t,a,d){assert.ok(a>=0&&a+d<=24)}}
 },createBiquadFilter:()=>({connect(){},frequency:{}})}
 const f=new Foley({c,bus:()=>({disconnect(){}})})
 assert.equal(f.play('cannon',0,1,0,0),false)
 f.data={}
 for(let i=0;i<50;i++)f.play('cannon',i*.01,1,-.6,110)
 assert.equal(f.live.size,12)
 for(let i=0;i<50;i++)f.play('cannon',i*.01,1,.6,15)
 assert.equal(f.live.size,20)
 f.play('victory',.5,.82,0,0)
 assert.equal(f.live.size,21)
 for(const node of f.live)node.onended()
 assert.equal(f.live.size,0)
 let stop=0
 for(const [start,n] of Object.values(clips)){assert.ok(start>stop+.05&&n>.15);stop=start+n}
})
