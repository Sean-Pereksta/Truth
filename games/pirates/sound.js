// The sailing tune is in 6/8. Each bar contains a bass, third, fifth, then six melody
// pulses. Zero ties a note across pulses. Negative values mark rests.
const landfall = [
  [38,54,57,69,0,71,74,0,76], [45,61,64,76,0,0,73,71,69],
  [47,62,66,66,0,69,71,0,74], [43,59,62,71,0,0,0,69,67],
  [38,54,57,66,0,64,62,0,66], [40,55,59,67,0,71,76,0,74],
  [43,59,62,71,0,69,67,0,71], [45,61,64,69,0,0,-1,64,66],
  [47,62,66,71,0,73,74,0,78], [42,57,61,76,0,73,69,0,66],
  [43,59,62,67,0,69,71,74,79], [38,54,57,78,0,0,76,74,69],
  [40,55,59,71,0,67,64,0,66], [43,59,62,67,0,71,74,0,71],
  [45,61,64,73,0,76,69,0,73], [38,54,57,74,0,0,0,-1,-1]
];
const colors = {
  pipe:[1,.20,.13,.04,.02], lute:[1,.43,.23,.1,.14,.03,.07,.04],
  viol:[1,.5,.32,.16,.1,.095,.04,.03,.02],
  wood:[1,.35,.06,.023], reed:[1,.15,.42,.05,.19,.03,.09]
};
const hz = midi => 440 * 2 ** ((midi-69)/12);
import {Foley} from './foley.js'
const clamp = n => Math.min(1,Math.max(0,Number(n)||0));
const change = (param,value,at,seconds=.06) => param.setTargetAtTime(value,at,seconds);

const fighting = mode => mode==='battle'||mode==='boarding';

export function voyageMusic(g,f,fight,panel){
  if(panel)return 'pause';
  if(fight)return 'boarding';
  if(g.ports?.some(p=>p.alarm?.until>g.t&&g.war.includes(p.faction)&&p.battle?.units.some(u=>!u.foe&&u.hp>0)&&Math.hypot(p.x-f.x,p.z-f.z)<p.r+390))return 'battle';
  if(g.dock!=null)return 'port';
  if(g.link!=null)return 'battle';
  // Keep the music through a distant reload. A sunk enemy or retreat out
  // of range should still release the music immediately.
  const recent=g.t<g.gunfireUntil;
  if((g.engaged||recent)&&g.ships.some(s=>s.hp>0&&!s.sinking&&g.war.includes(s.faction)&&
    Math.hypot(s.x-f.x,s.z-f.z)<(recent?355:230)))return 'battle';
  if(recent&&g.ports.some(p=>p.fort>0&&g.war.includes(p.faction)&&
    p.id===g.engagedFort&&Math.hypot(p.x-f.x,p.z-f.z)<p.r+390))return 'battle';
  return 'peace';
}

// Stream the full recording. Unlock it silently on the same gesture as Web
// Audio so the first encounter can begin without another click on mobile.
class Recording {
  constructor(sound,path){
    const audio=this.audio=new Audio();
    this.url=new URL(path,import.meta.url).href;
    audio.preload='auto';
    audio.loop=true;
    this.bus=sound.bus(0,sound.music);
    this.input=sound.c.createMediaElementSource(audio);
    this.input.connect(this.bus);
    this.live=false;
    this.error=false;
    this.blocked=false;
    this.wanted=false;
    this.pauseAt=0;
    audio.onplaying=()=>{this.live=true;this.error=this.blocked=false};
    audio.onwaiting=audio.onpause=()=>{this.live=false};
    audio.onerror=()=>this.recover();
    audio.src=this.url;
    this.play();
  }
  // Retry the same MP3 as a complete file if the streaming request fails.
  // Keep the original media element and its unlocked Web Audio connection.
  async recover(){
    if(this.downloading||this.error)return;
    this.pending=null;
    this.live=false;
    this.downloading=true;
    try{
      if(this.blobUrl)throw Error('Cannot play the downloaded recording');
      const response=await fetch(this.url,{cache:'reload'});
      if(!response.ok)throw Error('Cannot load the recording');
      const file=await response.blob();
      if(this.live)return; // The stream recovered during the download.
      this.blobUrl=URL.createObjectURL(file);
      this.audio.src=this.blobUrl;
    }catch{
      if(!this.live){
        this.error=true;
        this.retryAt=Date.now()+3000;
      }
      return;
    }finally{this.downloading=false}
    if(this.wanted)this.play();
  }
  play(){
    if(this.pending||this.downloading)return;
    if(this.error){
      if(Date.now()<this.retryAt)return;
      if(this.blobUrl)URL.revokeObjectURL(this.blobUrl);
      this.blobUrl=null;
      this.audio.src=this.url;
      this.error=false;
    }
    this.blocked=false;
    const request=this.pending=Promise.resolve(this.audio.play());
    request.catch(err=>{
      if(this.pending!==request)return;
      this.live=false;
      if(err.name==='NotAllowedError')this.blocked=true;
      else this.recover();
    }).finally(()=>{if(this.pending===request)this.pending=null});
  }
  update(now,combat,paused,restart){
    // Always include the original quiet intro, even if a new engagement
    // begins before the previous recording has finished fading.
    if(restart)this.audio.currentTime=0;
    if(combat!==this.wanted){
      this.wanted=combat;
      if(combat){
        if(this.audio.paused||this.error)this.play();
      }else this.pauseAt=now+(paused?.8:4);
    }
    // Keep the unlocked element alive for the full fade.
    if(!combat&&this.live&&now>=this.pauseAt){
      this.pending=null;
      this.audio.pause();
    }
    if(!combat||this.live||this.blocked||this.error)this.waitingSince=null;
    else if(!this.blobUrl&&now-(this.waitingSince??=now)>8)this.recover();
    if(this.live&&!this.audio.paused)return 'theme';
    return this.blocked?'blocked':this.error?'error':'loading';
  }
}

export class Sound {
  constructor(){
    this.mix=[.68,.8];
    this.last={};
    this.mode='pause';
    this.next=0;
    this.pulse=0;
    this.seabird=6;
    this.creak=4;
    this.check=0;
  }
  start(){
    if(this.disabled) return;
    try{
      if(!this.c){
        const Audio=globalThis.AudioContext || globalThis.webkitAudioContext;
        if(!Audio) return;
        this.c=new Audio();
        this.setup();
        if(globalThis.Audio&&this.c.createMediaElementSource){
          try{this.theme=new Recording(this,'./piratetheme.mp3')}catch{this.theme=null}
          try{this.peace=new Recording(this,'./peace.mp3')}catch{this.peace=null}
        }
      }
      this.unlock();
    }catch{
      this.c?.close?.().catch(()=>{});
      this.c=null;
      this.disabled=true;
    }
  }
  // The browser can block controller-only launches or interrupt audio
  // after app switching. Retry on a real gesture even mid-engagement.
  unlock(){
    if(!this.c)return;
    if(['suspended','interrupted'].includes(this.c.state))this.c.resume().catch(()=>{});
    for(const t of [this.theme,this.peace])
    if(t&&(t.blocked||t.error||t.wanted&&t.audio.paused))t.play();
  }
  setup(){
    const c=this.c;
    const compressor=c.createDynamicsCompressor();
    compressor.threshold.value=-14;
    compressor.ratio.value=5;
    compressor.attack.value=.003;
    // A rolling battery can exceed full scale before the compressor
    // catches the transient. Leave a linear path up to -4 dBFS, then
    // ease the crest into a soft ceiling with margin for speaker output.
    if(c.createWaveShaper){
      const peak=c.createWaveShaper(),curve=new Float32Array(4097)
      for(let i=0;i<curve.length;i++){
        const x=(i/2048-1)*4,a=Math.abs(x)
        curve[i]=a<.63?x:Math.sign(x)*(.63+.27*Math.tanh((a-.63)/.27))
      }
      peak.curve=curve
      const pad=c.createGain();pad.gain.value=.25
      compressor.connect(pad);pad.connect(peak);peak.connect(c.destination)
    }else compressor.connect(c.destination)
    this.music=this.bus(this.mix[0],compressor);
    this.fx=this.bus(this.mix[1],compressor);
    this.ambient=this.bus(0,this.fx);
    this.calm=this.bus(0,this.music);
    // Soft, dark early reflections. No feedback cycle to keep the tail bounded.
    for(const [sec,level,pan] of [[.097,.13,-.62],[.203,.1,.55],[.37,.06,-.25]]){
      const delay=c.createDelay();
      delay.delayTime.value=sec;
      const filter=c.createBiquadFilter();
      filter.frequency.value=2100;
      this.music.connect(delay);
      delay.connect(filter);
      filter.connect(this.bus(level,compressor,pan));
    }
    this.waves={};
    for(const [name,partials] of Object.entries(colors)){
      this.waves[name]=c.createPeriodicWave(new Float32Array(partials.length+1),new Float32Array([0,...partials]));
    }
    this.noise=c.createBuffer(1,c.sampleRate*4,c.sampleRate);
    const sample=this.noise.getChannelData(0);
    for(let i=0;i<sample.length;i++) sample[i]=2*Math.random()-1;
    this.surf=this.bus(0,this.ambient,-.15);
    this.wind=this.bus(0,this.ambient,.12);
    this.foam=this.bus(0,this.ambient,.23);
    this.foley=new Foley(this)
    this.ready=this.foley.load()
    this.hiss(this.surf,0,0,0,470,.7,'lowpass');
    this.hiss(this.wind,0,0,0,230,1.8);
    this.hiss(this.foam,0,0,0,2700,.85);
  }
  bus(level,out,pan=0){
    const g=this.c.createGain();
    g.gain.value=level;
    if(pan && this.c.createStereoPanner){
      const p=this.c.createStereoPanner();
      p.pan.value=pan;
      g.connect(p);
      p.connect(out);
    }else g.connect(out);
    return g;
  }
  volume(music,effects){
    this.mix=[clamp(music),clamp(effects)];
    if(!this.c) return;
    change(this.music.gain,this.mix[0],this.c.currentTime,.02);
    change(this.fx.gain,this.mix[1],this.c.currentTime,.02);
  }
  envelope(out,t,d,v,attack,hold,pan){
    const g=this.bus(0,out,pan);
    const a=Math.min(attack,d*.55);
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(v,t+a);
    g.gain.linearRampToValueAtTime(v*.76,t+a+(d-a)*hold);
    g.gain.exponentialRampToValueAtTime(.00001,t+d);
    g.gain.linearRampToValueAtTime(0,t+d+.01);
    return g;
  }
  tone(out,t,f,d,v,wave='sine',attack=.004,hold=0,pan=0,end=f){
    if(!v) return;
    const o=this.c.createOscillator();
    if(this.waves[wave]) o.setPeriodicWave(this.waves[wave]);
    else o.type=wave;
    o.frequency.setValueAtTime(f,t);
    if(end!==f) o.frequency.exponentialRampToValueAtTime(end,t+d*.82);
    o.connect(this.envelope(out,t,d,v,attack,hold,pan));
    o.start(t);
    o.stop(t+d+.02);
  }
  hiss(out,t,d,v,hz,q=1,type='bandpass',attack=.004,pan=0){
    const src=this.c.createBufferSource(), filter=this.c.createBiquadFilter();
    src.buffer=this.noise;
    filter.type=type;
    filter.frequency.value=hz;
    filter.Q.value=q;
    src.connect(filter);
    filter.connect(d?this.envelope(out,t,d,v,attack,0,pan):out);
    src.loop=true;
    src.start(t,Math.random()*2);
    if(d) src.stop(t+d+.02);
  }
  bar(t,step,period,port){
    const i=step%6, bar=Math.floor(step/6);
    const row=landfall[bar%16];
    const [root,third,fifth]=row;
    const chord=[root+12,third,fifth];
    const note=(n,len,v,sound,pan=0,a=.02,h=.45,delay=0,detune=1)=>
      this.tone(this.calm,t+delay,hz(n)*detune,period*len,v,sound,a,h,pan);
    const melody=row[i+3];
    if(melody>0){
      let beats=1;
      while(row[3+i+beats]===0) beats++;
      const solo=port?'lute':bar%32>=16?'reed':'pipe';
      note(melody,beats+.95,.093,solo,.23,port?.005:.046,port?0:.38);
      if(!port && beats>1) note(melody,beats+.8,.026,'pipe',.39,.13,.31,.025,1.004);
    }
    if(i===0){
      note(root,6.9,.103,'wood',-.04,.09,.53);
      if(!port) chord.forEach((n,k)=>note(n,7.4,.037,'viol',(k-1)*.55,.25,.52,.01*k,.998+.002*k));
    }
    const seq=bar%4<2?[0,2,1,2,3,1]:[0,1,2,3,2,1];
    const key=seq[i];
    note(key===3?root+24:chord[key],3.6,i%3===0?.084:.056,'lute',-.37,.005,0,.01);
    if(i===3 && port) note(fifth-12,2.6,.073,'wood',.05,.012,.19);
  }
  update(time,mode,weather,speed){
    const c=this.c;
    if(!c || c.state!=='running') return;
    const now=c.currentTime;
    const combat=fighting(mode)||mode==='audition';
    const paused=mode==='pause';
    const returning=!paused&&!combat&&this.engagement;
    const restart=fighting(mode)&&!this.engagement;
    // Menus, test playback and a switch to boarding don't end an encounter.
    if(!paused&&mode!=='audition')this.engagement=fighting(mode);
    const playback=this.theme?.update(now,combat,paused,restart);
    const calm=this.peace?.update(now,!paused&&!combat,paused,returning);
    const score=paused?'silent':combat?(playback??'error'):calm==='theme'?'peace':'sailing';
    if(mode!==this.mode){
      if(score==='sailing'&&this.score!=='sailing'){
        this.pulse=0;
        this.next=now+.025;
      }
      this.mode=mode;
      change(this.ambient.gain,paused||mode==='audition'?0:1,now,.22);
    }
    if(this.score!==score){
      this.score=score;
      // Time constants give a ~1 s entrance and ~2.2 s return to calm.
      // Keep the recording on the Music slider, independent of cannons.
      const recorded=score==='theme';
      if(this.theme)change(this.theme.bus.gain,recorded?.76:0,now,paused?.11:recorded?.32:.72);
      if(this.peace)change(this.peace.bus.gain,score==='peace'?.74:0,now,paused?.11:combat?.36:.6);
      change(this.calm.gain,score==='sailing'?1:0,now,paused?.11:combat?.36:.65);
    }
    if(paused) return;
    const period=mode==='port'?.249:.285;
    // Audio clock scheduling keeps rhythm independent of frame rate.
    if(this.next<now) this.next=now+.01;
    while(score==='sailing'&&this.next<now+.32){
      if(this.mix[0]) this.bar(this.next,this.pulse,period,mode==='port');
      this.pulse++;
      this.next+=period;
    }
    if(this.check>now) return;
    this.check=now+.13;
    const storm=clamp(weather), underway=clamp(Math.abs(speed)/15);
    const swell=.5+.34*Math.sin(now*1.17)+.16*Math.sin(now*1.93);
    this.foley?.sea(storm,underway,mode==='port')
    const windward=this.foley?.data?.42:1
    change(this.surf.gain,windward*(.12+.16*swell+.19*storm),now,.17);
    change(this.foam.gain,windward*(.012+.04*underway+.033*storm)*(.52+swell),now,.13);
    change(this.wind.gain,(.024+.14*storm+.061*underway)*(1-.3*swell),now,.34);
    if(this.seabird<now && !combat && storm<.55){
      this.seabird=now+14+18*Math.random();
      const pan=Math.random()*1.5-.75;
      for(let i=0;i<2;i++){
        const f=1150+180*Math.random();
        this.tone(this.ambient,now+i*.4,f,.32,.013,'pipe',.04,.36,pan,f*.62);
      }
    }
    if(this.creak<now){
      this.creak=now+4+9*Math.random();
      this.tone(this.ambient,now,130,.69,.018,'lute',.15,.21,-.5,99);
      this.hiss(this.ambient,now,.6,.06,394,3,'bandpass',.16,-.5);
    }
  }
  play(name,gain=1,side,range=0){
    const c=this.c;
    if(!c||!this.mix[1]||!gain||c.state!=='running') return;
    const t=c.currentTime+.004;
    // A full broadside can report dozens of impacts in a single frame.
    const minGap=({step:.119,rung:.085,land:.19,timber:.083,victory:2.5,cannon:.078,whistle:.25,powder:.84,hit:.051,splash:.089,repair:.15,coin:.08,thunder:.12,crackle:.32,leak:.65})[name]||.046;
    if(t-this.last[name]<minGap) return;
    this.last[name]=t;
    const pan=side??(Math.random()-.5)*.45;
    if(this.foley?.play(name,t,clamp(gain),pan,range))return
    if(name==='timber')name='hit'
    if(name==='swing')name='grapple'
    const r=.94+Math.random()*.12;
    const osc=(f,end,d,v,w='sine',delay=0)=>this.tone(this.fx,t+delay,f*r,d,v*clamp(gain),w,.003,0,pan,end*r);
    const noise=(f,d,v,delay=0,attack=.002,type='bandpass')=>
      this.hiss(this.fx,t+delay,d,v*clamp(gain),f*r,.82,type,attack,pan);
    const ring=(f,v,d,delay=0)=>[1,2.04,2.93,4.19].forEach((n,i)=>
      this.tone(this.fx,t+delay,f*n,d/(1+.55*i),v*clamp(gain)/(1+i), 'sine',.005,0,pan));
    switch(name){
      case 'thunder':
        noise(330,2.2,1.08,0,.065,'lowpass');osc(72,30,1.42,.54);break;
      case 'crackle':noise(3300,.18,.29);noise(640,.55,.52,.025,.09);break;
      case 'leak':noise(1050,1,.62,0,.17);noise(540,.89,.73,.07,.13);break;
      case 'cannon':
        noise(2350,.23,.68); noise(690,1.33,1.5,.013,.012,'lowpass');
        osc(123,29,.88,.58,'wood'); osc(64,32,1.32,.25,'sine',.061);
        noise(300,1.9,1.15,.14,.11); break;
      case 'pistol':
        noise(4100,.15,.52); noise(1150,.63,.57); osc(224,68,.36,.25,'wood'); break;
      case 'dust':
        noise(890,.3,.37);noise(275,.76,.5,.04,.026,'lowpass');
        osc(93,31,.42,.24,'wood');
        for(let i=0;i<3;i++)noise(1800+420*i,.083,.17,.06+i*.061);
        break;
      case 'hit':
        noise(1130,.49,.73); osc(202,61,.35,.32,'lute');
        for(let i=0;i<4;i++) noise(2100+i*350,.08,.23,.02+.04*i); break;
      case 'whistle':
        noise(1800,.29,.16,.01,.035)
        osc(1140,430,.28,.028,'sine',.027)
        osc(821,360,.26,.023,'sine',.05)
        break
      case 'powder':
        noise(3820,.19,.68);noise(799,1.81,1.85,.014,.012,'lowpass')
        osc(93,24,1.6,.65,'sine')
        for(const d of [.14,.46,.67]){
          noise(576,.79,1,d,.013,'lowpass');osc(118,48,.56,.28,'wood',d)
        }
        break
      case 'splash': noise(610,.88,.73,0,.04); noise(3100,1.03,.18,.062,.13); break;
      case 'slash': noise(2130,.27,.34,0,.089); noise(715,.19,.23,0,.05); break;
      case 'parry': noise(4300,.17,.37); ring(1077,.104,.83); ring(1694,.066,.5,.02); break;
      case 'coin': ring(1050,.085,.4); ring(1575,.074,.61,.084); break;
      case 'bell': ring(482,.13,2.7); ring(485,.062,2.9,.009); break;
      case 'sink':
        osc(87,26,3.2,.31,'viol'); osc(255,65,2.3,.063,'reed',.21);
        noise(450,3.7,1.1,0,.62); noise(1600,3.2,.29,.22,.48); break;
      case 'repair':
        for(const delay of [0,.23]){ osc(245,140,.17,.136,'wood',delay); noise(2440,.08,.19,delay); } break;
      case 'grapple':
        noise(1350,.53,.29,0,.14);
        for(let i=0;i<4;i++) ring(510+55*i,.044,.18,.052*i);
        osc(143,70,.29,.18,'wood',.28); break;
      case 'click': osc(460,340,.074,.067,'wood'); break;
      case 'victory':
        [62,66,69,74,78,81].forEach((n,i)=>this.tone(this.fx,t+i*.115,hz(n),1.73,.11*clamp(gain),'lute'));
        ring(587,.065,2,.39); break;
    }
  }
}
