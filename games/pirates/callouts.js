import {flagship,hostile,active,dist,clamp,rate} from './voyage.js'

// The captain hears one warning at a time. Distant reports are queued by
// simulation time so pausing a battle never plays a backlog of sound.
export function quartermaster(g,sound){
 const queue=[],last=new Map()
 let speakingUntil=0,prev={},nextBeat=0,beat=0,lastReport=-1
 function call(line){
  if(!line||g.t<speakingUntil||g.t-(last.get(line)??-60)<26)return
  last.set(line,g.t);speakingUntil=g.t+3.4
  document.querySelector('#callout').textContent=line
  if(!g.voices||!sound.mix[1]||!globalThis.speechSynthesis||speechSynthesis.speaking)return
  const voice=new SpeechSynthesisUtterance(line)
  voice.lang='en-US';voice.pitch=.79;voice.rate=1.15;voice.volume=sound.mix[1]*.8
  speechSynthesis.speak(voice)
 }
 function thunder(range,k=1,pan=0){
  if(g.t-lastReport<.08||queue.length>=18)return
  lastReport=g.t
  queue.push({time:g.t+range/343,range,pan,gain:clamp(.82*k/(1+range/165),.04,.7)})
 }
 function update(hero,fight){
  for(let i=queue.length-1;i>=0;i--)if(queue[i].time<=g.t){
   sound.play('thunder',queue[i].gain,queue[i].pan,queue[i].range);queue.splice(i,1)
  }
  const f=flagship(g),caption=document.querySelector('#callout')
  if(g.t>speakingUntil&&caption.textContent)caption.textContent=''
  let range=Infinity
  for(const s of g.ships)if(active(s)&&hostile(g,s))range=Math.min(range,dist(f,s))
  const recent=g.gunfireUntil>g.t
  const state={range,low:f.flood>.25,link:g.link,fire:f.fire>.15,
   incoming:g.balls?.some(b=>b.source!==f.id&&dist(f,b)<f.beam+9&&(b.x-f.x)*b.vx+(b.z-f.z)*b.vz<0),
   loss:f.sinking||f.flood>.72,victories:g.prizes+g.kills,ready:g.t>=f.lastStarboard+rate(f),
   battle:!!fight,mast:f.parts?.main>=1||f.rig<.26}
  if(state.victories>prev.victories)sound.play('victory',.6)
  call(state.loss&&!prev.loss?'She’s going down!':
   state.battle&&!prev.battle?g.incoming?'Boarders on deck!':'Prepare to board!':
   state.mast&&!prev.mast?'We’ve lost the main mast!':
   state.low&&!prev.low?'Man the pumps!':
   state.fire&&!prev.fire?'Fire on deck!':
   state.victories>prev.victories?'Victory!':
   state.link&&!prev.link?'They’re coming alongside!':
   range<280&&(prev.range??Infinity)>=280?'Enemy ship approaching!':
   state.incoming&&!prev.incoming?'Incoming fire!':
   state.ready&&prev.ready===false&&range<310?'Starboard guns ready!':'')
  prev=state
  const danger=state.loss||f.hp<.2*f.max
  const period=danger?.27:fight?.33:range<420&&!recent?.66:0
  if(period&&g.t>=nextBeat&&sound.c?.state==='running'&&sound.mix[0]){
   const t=sound.c.currentTime
   const root=danger?73.42:fight?110:98
   sound.tone(sound.music,t,root*[1,1.5,1,1.19,1,1.33,1.5,.89][beat++%8],period*.92,.048,'viol',.035)
   if(!(beat%2))sound.tone(sound.music,t,root*.5,.21,.07,'wood',.002,0,0,32)
   nextBeat=g.t+period
  }
  if(state.fire)sound.play('crackle',f.fire)
  if(state.low)sound.play('leak',f.flood)
 }
 return {update,thunder}
}
