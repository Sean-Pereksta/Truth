// Two original 6/8 tunes. Each bar contains a bass, third, fifth, then six melody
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
const redWake = [
  [38,53,57,62,0,62,69,0,65], [38,53,57,76,74,72,69,0,0],
  [34,50,53,70,0,69,65,0,62], [36,52,55,67,0,64,60,0,60],
  [38,53,57,62,0,62,69,0,65], [41,57,60,72,0,74,77,0,76],
  [43,58,62,74,0,70,67,0,62], [33,49,52,64,65,64,61,0,57],
  [34,50,53,62,0,65,70,0,74], [36,52,55,76,0,79,76,0,72],
  [38,53,57,81,0,77,74,0,69], [38,53,57,65,0,64,62,0,-1],
  [43,58,62,67,0,67,74,0,70], [34,50,53,77,0,74,70,0,65],
  [33,49,52,64,0,65,69,0,73], [33,49,52,76,0,73,69,65,64]
];
const colors = {
  pipe:[1,.20,.13,.04,.02], lute:[1,.43,.23,.1,.14,.03,.07,.04],
  viol:[1,.5,.32,.16,.1,.095,.04,.03,.02], horn:[1,.74,.55,.36,.17,.09,.04],
  wood:[1,.35,.06,.023], reed:[1,.15,.42,.05,.19,.03,.09]
};
const hz = midi => 440 * 2 ** ((midi-69)/12);
const clamp = n => Math.min(1,Math.max(0,Number(n)||0));
const change = (param,value,at,seconds=.06) => param.setTargetAtTime(value,at,seconds);

const fighting = mode => mode==='battle'||mode==='boarding';

export function voyageMusic(g,f,fight,panel){
  if(panel)return 'pause';
  if(fight)return 'boarding';
  if(g.dock!=null)return 'port';
  if(g.link!=null||g.t<g.gunfireUntil)return 'battle';
  if(g.engaged&&g.ships.some(s=>s.hp>0&&!s.sinking&&g.war.includes(s.faction)&&Math.hypot(s.x-f.x,s.z-f.z)<230))return 'battle';
  return 'peace';
}

// Stream the full recording. Unlock it silently on the same gesture as Web
// Audio so the first encounter can begin without another click on mobile.
class BattleTheme {
  constructor(sound){
    const audio=this.audio=new Audio();
    audio.preload='auto';
    audio.loop=true;
    this.bus=sound.bus(0,sound.music);
    this.input=sound.c.createMediaElementSource(audio);
    this.input.connect(this.bus);
    this.live=false;
    this.error=false;
    this.wanted=false;
    this.pauseAt=0;
    audio.onplaying=()=>{this.live=true;this.error=false};
    audio.onwaiting=audio.onpause=()=>{this.live=false};
    audio.onerror=()=>{this.error=true;this.live=false};
    audio.src=new URL('./piratetheme.mp3',import.meta.url).href;
    this.play();
  }
  play(){
    this.audio.play().catch(()=>{this.error=true;this.live=false});
  }
  update(now,combat,paused){
    if(combat!==this.wanted){
      this.wanted=combat;
      if(combat){
        this.entered=now;
        if(this.audio.paused)this.play();
      }else this.pauseAt=now+(paused?.8:4);
    }
    // Give the slow fade time to finish. Returning mid-fade reverses
    // the gain on the same stream, at the same position.
    if(!combat&&this.live&&now>=this.pauseAt)this.audio.pause();
    if(!combat)return false;
    return this.live&&!this.audio.paused;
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
          try{this.theme=new BattleTheme(this)}catch{this.theme=null}
        }
      }
      if(this.c.state==='suspended'||this.c.state==='interrupted') this.c.resume().catch(()=>{});
    }catch{
      this.c?.close?.().catch(()=>{});
      this.c=null;
      this.disabled=true;
    }
  }
  setup(){
    const c=this.c;
    const compressor=c.createDynamicsCompressor();
    compressor.threshold.value=-14;
    compressor.ratio.value=5;
    compressor.attack.value=.003;
    compressor.connect(c.destination);
    this.music=this.bus(this.mix[0],compressor);
    this.fx=this.bus(this.mix[1],compressor);
    this.ambient=this.bus(0,this.fx);
    this.calm=this.bus(0,this.music);
    this.war=this.bus(0,this.music);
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
  bar(t,step,period,combat,board,port){
    const i=step%6, bar=Math.floor(step/6);
    const row=(combat?redWake:landfall)[bar%16];
    const [root,third,fifth]=row;
    const chord=[root+12,third,fifth];
    const bus=combat?this.war:this.calm;
    const note=(n,len,v,sound,pan=0,a=.02,h=.45,delay=0,detune=1)=>
      this.tone(bus,t+delay,hz(n)*detune,period*len,v,sound,a,h,pan);
    const melody=row[i+3];
    if(melody>0){
      let beats=1;
      while(row[3+i+beats]===0) beats++;
      if(combat){
        note(melody,beats+.9,.101,'viol',.15,.026,.44);
        note(melody-12,beats+.7,.088,'horn',-.21,.044,.42,.012,.998);
      }else{
        const solo=port?'lute':bar%32>=16?'reed':'pipe';
        note(melody,beats+.95,.093,solo,.23,port?.005:.046,port?0:.38);
        if(!port && beats>1) note(melody,beats+.8,.026,'pipe',.39,.13,.31,.025,1.004);
      }
    }
    if(i===0){
      note(root,6.9,.103,'wood',-.04,.09,.53);
      if(!port) chord.forEach((n,k)=>note(n,7.4,.037,'viol',(k-1)*.55,.25,.52,.01*k,.998+.002*k));
    }
    if(!combat){
      const seq=bar%4<2?[0,2,1,2,3,1]:[0,1,2,3,2,1];
      const key=seq[i];
      note(key===3?root+24:chord[key],3.6,i%3===0?.084:.056,'lute',-.37,.005,0,.01);
      if(i===3 && port) note(fifth-12,2.6,.073,'wood',.05,.012,.19);
      return;
    }
    note(i%3===0?root:i%2?root+12:fifth-12,1.4,i%3===0?.11:.072,'viol',-.38,.012,.2);
    if(board || i===0 || i===3 || i===5){
      const v=i===0?.18:i===3?.14:.069;
      this.tone(bus,t,i%3?157:115,.36,v,'wood',.001,0,0,i%3?84:45);
      this.hiss(bus,t,.18,.26,550,.8,'lowpass');
    }
    if(i===3 || i===5 || board){
      this.hiss(bus,t,.16,i===3?.104:.053,3450,.75);
      if(board) this.hiss(bus,t+period*.5,.11,.039,2500,1.1);
    }
  }
  update(time,mode,weather,speed){
    const c=this.c;
    if(!c || c.state!=='running') return;
    const now=c.currentTime;
    const combat=fighting(mode);
    const paused=mode==='pause';
    const recorded=this.theme?.update(now,combat,paused);
    const fallback=combat&&!recorded&&(!this.theme||this.theme.error||now-this.theme.entered>1.6);
    const score=paused?'silent':recorded?'theme':fallback?'fallback':'sailing';
    if(mode!==this.mode){
      const enteringCombat=combat && this.mode!=='battle' && this.mode!=='boarding';
      if(enteringCombat || this.mode==='pause' || (!combat && !paused && ['battle','boarding'].includes(this.mode))){
        this.pulse=0;
        this.next=now+.025;
      }
      this.mode=mode;
      change(this.ambient.gain,paused?0:1,now,.22);
    }
    if(this.score!==score){
      this.score=score;
      // Time constants give a ~1.2 s entrance and ~2.2 s return to calm.
      // Keep the recording on the Music slider, independent of cannons.
      if(this.theme)change(this.theme.bus.gain,recorded?.53:0,now,paused?.11:recorded?.4:.72);
      change(this.war.gain,fallback?1:0,now,paused?.11:.26);
      change(this.calm.gain,score==='sailing'?1:0,now,paused?.11:combat?.36:.65);
    }
    if(paused) return;
    const period=fallback?(mode==='boarding'?.139:.168):mode==='port'?.249:.285;
    // Audio clock scheduling keeps rhythm independent of frame rate.
    if(this.next<now) this.next=now+.01;
    while(this.next<now+.32){
      if(this.mix[0]&&!recorded) this.bar(this.next,this.pulse,period,fallback,mode==='boarding',mode==='port');
      this.pulse++;
      this.next+=period;
    }
    if(this.check>now) return;
    this.check=now+.13;
    const storm=clamp(weather), underway=clamp(Math.abs(speed)/15);
    const swell=.5+.34*Math.sin(now*1.17)+.16*Math.sin(now*1.93);
    change(this.surf.gain,.12+.16*swell+.19*storm,now,.17);
    change(this.foam.gain,(.012+.04*underway+.033*storm)*(.52+swell),now,.13);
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
  play(name,gain=1){
    const c=this.c;
    if(!c||!this.mix[1]||!gain||c.state!=='running') return;
    const t=c.currentTime+.004;
    // A full broadside can report dozens of impacts in a single frame.
    const minGap=({cannon:.078,hit:.051,splash:.089,repair:.15,coin:.08})[name]||.046;
    if(t-this.last[name]<minGap) return;
    this.last[name]=t;
    const pan=(Math.random()-.5)*.45;
    const r=.94+Math.random()*.12;
    const osc=(f,end,d,v,w='sine',delay=0)=>this.tone(this.fx,t+delay,f*r,d,v*clamp(gain),w,.003,0,pan,end*r);
    const noise=(f,d,v,delay=0,attack=.002,type='bandpass')=>
      this.hiss(this.fx,t+delay,d,v*clamp(gain),f*r,.82,type,attack,pan);
    const ring=(f,v,d,delay=0)=>[1,2.04,2.93,4.19].forEach((n,i)=>
      this.tone(this.fx,t+delay,f*n,d/(1+.55*i),v*clamp(gain)/(1+i), 'sine',.005,0,pan));
    switch(name){
      case 'cannon':
        noise(2350,.23,.68); noise(690,1.33,1.5,.013,.012,'lowpass');
        osc(123,29,.88,.58,'wood'); osc(64,32,1.32,.25,'sine',.061);
        noise(300,1.9,1.15,.14,.11); break;
      case 'pistol':
        noise(4100,.15,.52); noise(1150,.63,.57); osc(224,68,.36,.25,'wood'); break;
      case 'hit':
        noise(1130,.49,.73); osc(202,61,.35,.32,'lute');
        for(let i=0;i<4;i++) noise(2100+i*350,.08,.23,.02+.04*i); break;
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
