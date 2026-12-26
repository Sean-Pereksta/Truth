import {clips} from './waves-bank.js'

// An immutable buffer may be shared across two local captains. Sources,
// gains, timing, listener orientation and voice budgets are per viewport.
let recording
export function prepareEffects(context){
 if(!context?.decodeAudioData||!globalThis.fetch)return
 return recording??=fetch(new URL('./seawatch.mp3',import.meta.url))
  .then(response=>{if(!response.ok)throw Error('Effects unavailable');return response.arrayBuffer()})
  .then(bytes=>context.decodeAudioData(bytes)).catch(()=>{recording=null})
}

export function stereoPosition(listener,where,yaw){
 const x=where.x-listener.x,z=where.z-listener.z
 const right=x*Math.cos(yaw)-z*Math.sin(yaw)
 return .86*right/Math.max(4,Math.hypot(x,z))
}

const limit=(x,min,max)=>Math.max(min,Math.min(max,x))
export class Foley{
 constructor(output){
  this.out=output
  this.live=new Set()
  this.footing=new WeakMap()
  this.seed=1
 }
 load(){
  const promise=prepareEffects(this.out.c)
  return promise?.then(buffer=>{if(buffer&&!this.data)this.use(buffer)})
 }
 use(buffer){
  this.data=buffer
  const {c,ambient}=this.out
  const [start,length]=clips.sea
  const source=c.createBufferSource()
  source.buffer=buffer
  source.loop=true;source.loopStart=start;source.loopEnd=start+length
  this.tide=this.out.bus(0,ambient)
  source.connect(this.tide)
  source.start(c.currentTime,start)
  this.surf=source
 }
 sea(storm,speed,port){
  if(!this.tide)return
  const t=this.out.c.currentTime
  this.tide.gain.setTargetAtTime((port?.115:.182)+.108*storm+.085*speed,t,.28)
  this.surf.playbackRate.setTargetAtTime(.946+.114*speed+.06*storm,t,.52)
 }
 // Keep this stream independent of the simulation RNG. Bursts in a
 // large engagement must not change the outcome of the next attack roll.
 random(){
  this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0
  return this.seed/4294967296
 }
 voice(key,at,gain,pan,rate=1,range=0){
  const [offset,length]=clips[key],{c,fx}=this.out
  if(!this.data||gain<.0001)return
  const far=range>52
  if(this.live.size>=(far?12:key==='shout'?24:20))return
  const blend=1/Math.sqrt(1+Math.max(0,this.live.size-4)*.111)
  const source=c.createBufferSource(),channel=this.out.bus(gain*blend,fx,pan)
  source.buffer=this.data
  source.playbackRate.value=rate
  if(far){
   const filter=c.createBiquadFilter()
   filter.type='lowpass';filter.frequency.value=limit(7500-25*range,1250,6500)
   source.connect(filter);filter.connect(channel)
  }else source.connect(channel)
  this.live.add(source)
  source.onended=()=>{source.disconnect();channel.disconnect();this.live.delete(source)}
  source.start(at,offset,length)
 }
 play(name,t,gain,pan,range){
  if(!this.data)return false
  const speed=.933+this.random()*.127
  const layer=(key,volume,rate=1,late=0,x=pan)=>this.voice(key,t+late,volume*gain,x,rate*speed,range)
  switch(name){
   case 'thunder':layer('cannon',.52,.66);break
   case 'cannon':
    layer('cannon',.87,.85)
    if(range<72)layer('snap',.32,1.21,.012)
    break
   case 'powder':
    layer('cannon',1,.64)
    layer('timber',.73,.83,.109)
    layer('cannon',.42,.79,.34,-pan)
    break
   case 'timber':layer('timber',.84,.93);break
   case 'grapple':layer('rope',.32,1.33);layer('clash',.29,.64,.183);break
   case 'swing':layer('haul',.38,.97);break
   case 'splash':layer('splash',.84,.93);break
   case 'parry':layer('clash',.63,1.02);break
   case 'pistol':layer('shot',.95,1.06);break
   case 'victory':layer('shout',.45,1,.17);layer('clash',.29,.83);break
   case 'step':layer(pan<0?'port':'starboard',.46,1.08);break
   case 'rung':layer('heel',.56,1.29);break
   case 'land':layer('port',.63,.81);layer('heel',.44,.84,.076);break
   case 'sink':layer('timber',.69,.61);layer('splash',.99,.53,.43);return false
   case 'repair':layer('heel',.52,1.32,.005);layer('heel',.42,1.54,.225);return false
   default:return false
  }
  return true
 }
 step(h,t){
  if(!h||!this.data)return
  const p=h.ladderPose||h.boardClimb?.pose
  let prev=this.footing.get(h)
  if(!prev)this.footing.set(h,prev={x:h.x,z:h.z,stride:0})
  if(p&&p.reach===1&&!p.over){
   // The closing part of the same plant used in boarding-pose.js.
   const tread=Math.floor((p.y+.168-p.top)/(p.pitch||.35)+.376)
   if(prev.rung!=null&&prev.rung!==tread)this.out.play('rung',.5,tread%2?.18:-.18)
   prev.rung=tread
  }else prev.rung=null
  const jumping=!!(h.air||h.swing||p)
  if(prev.jumping&&!jumping&&!h.swimming&&!h.launch)this.out.play('land',.72)
  if(!jumping&&!h.swimming&&!h.launch&&!h.mount&&h.host?.deck&&h.move>.03&&!h.climb){
   const distance=Math.hypot(h.x-prev.x,h.z-prev.z)
   const interval=h.sprinting?.19:.284
   prev.stride+=Math.min(1,distance)
   if(prev.stride>.64&&t>=(prev.next||0)){
    prev.next=t+interval;prev.stride=0;prev.right=!prev.right
    this.out.play('step',h.sprinting?.43:.28,prev.right?.157:-.157)
   }
  }else prev.stride=0
  prev.jumping=jumping;prev.x=h.x;prev.z=h.z
 }
}
