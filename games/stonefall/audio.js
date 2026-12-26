// Sound is synthesized locally. Bake each instrument or effect once and play
// the resulting sample with small variations so combat has a fixed voice cost.
const RATE = 24000, TAU = Math.PI * 2;
const rand = () => Math.random() * 2 - 1;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

function sample(ctx, kind, variant) {
  const mix = new Float32Array(RATE * 3);
  let length = 0;

  // Sum a short, resonating body or a band of noise into the same envelope.
  function layer(delay, duration, level, freq, end, attack, q) {
    const offset = Math.round(delay * RATE);
    const n = Math.round(duration * RATE);
    length = Math.max(length, offset + n);
    const w = TAU * freq / RATE;
    const a = q ? Math.sin(w) / (2 * q) : 0;
    const b = a / (1 + a), c = 2 * Math.cos(w) / (1 + a), d = (1 - a) / (1 + a);
    let phase = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < n; i++) {
      const u = 1 - i / n, env = Math.min(1, i / (attack * RATE)) * u * u;
      let s;
      if (q) {
        const x = rand();
        s = b * (x - x2) + c * y1 - d * y2;
        x2 = x1; x1 = x; y2 = y1; y1 = s;
      } else {
        const cube = u * u * u;
        phase += TAU * (end + (freq - end) * cube * cube) / RATE;
        s = Math.sin(phase);
      }
      mix[offset + i] += s * env * level;
    }
  }
  const tone = (t, len, amp, hz, to = hz, rise = .002) => layer(t, len, amp, hz, to, rise, 0);
  const noise = (t, len, amp, hz, q = .9, rise = .002) => layer(t, len, amp, hz, 0, rise, q);
  const drum = (t, v) => {
    tone(t, .73, .55*v, 121, 60, .004);
    tone(t, .29, .23*v, 192, 139);
    noise(t, .11, .47*v, 705);
  };
  const bronze = (t, hz, v) => {
    tone(t, .63, .29*v, hz);
    tone(t, .41, .13*v, hz*2.07);
    tone(t, .2, .09*v, hz*3.84);
    noise(t, .034, .25*v, 3800);
  };
  const grit = (t, v) => {
    noise(t, .095, .56*v, 1460);
    noise(t+.013, .15, .28*v, 5300);
    for (let i=0; i<6; i++) noise(t+.031*i, .026, .22*v, 2700+rand()*1700);
  };

  // Both the release and the contact use one cached voice per event, even
  // when two players trigger different effects in the same frame.
  function enchanted(impact) {
    if (impact) {
      tone(0,.16,.32,286,92);
      grit(0,.65);
    }
    switch (variant) {
      case 6: { // Sun Disc. A spinning edge and two slightly detuned brass partials.
        if (impact) {
          bronze(.009,782,.62);
          noise(0,.085,.57,2750);
          tone(.041,.29,.07,1810,1470);
        } else {
          noise(0,.29,.91,1220,.74,.028);
          tone(.012,.36,.21,313,624,.028);
          for (let i=0; i<5; i++) noise(.027+i*.044+i*i*.003,.059,.39-i*.06,3510-i*410,1.7);
          tone(.048,.46,.076,1262,1212);
          tone(.048,.41,.066,1270,1220);
        }
        break;
      }
      case 7: { // Storm Sling. String tension, a staggered arc, then thunder.
        const t = impact ? 0 : .061;
        if (!impact) {
          noise(0,.19,.8,1060,.7,.032);
          tone(0,.13,.13,238,906,.032);
        }
        tone(t,.15,.23,1610,147);
        for (const s of [0,.009,.028,.062,.071,.12]) {
          noise(t+s,.024,(.98-s*5)*(impact?1:.83),3220+rand()*1520,1.1,.0006);
        }
        noise(t+.02,impact ? .72 : .37,impact ? 1.23 : .76,242,.55,.026);
        tone(t+.026,impact ? .57 : .32,impact ? .33 : .21,167,65,.016);
        break;
      }
      case 8: { // Dawn Maul. The stone head gathers air before a low gong blooms.
        const t = impact ? .008 : .097;
        if (!impact) {
          noise(0,.45,1.32,336,.68,.079);
          noise(.014,.23,.39,1150,1.1,.075);
          tone(0,.33,.22,242,72,.084);
        }
        grit(t,impact ? .85 : .56);
        tone(t,.68,.36,144,54,.009);
        tone(t+.008,.47,.16,279,143,.011);
        bronze(t+.017,219,.35);
        break;
      }
      case 9: { // Frost Orb. The crystal opens into a spray of glass on contact.
        noise(0,impact ? .29 : .46,.44,4210,1.35,impact ? .003 : .052);
        if (!impact) {
          noise(0,.31,.78,1020,.95,.034);
          tone(.015,.34,.17,284,741,.033);
        }
        const shards = impact ? [3310,2370,1675,2730,1210,2010] : [1110,1663,2231];
        shards.forEach((hz,i)=>{
          const t = impact ? i*.024 : .036+i*.038;
          tone(t,.43-i*.024,.113/(1+i*.27),hz*1.047,hz,impact ? .001 : .009);
          noise(t,.025,.21,4800,1.6);
        });
        break;
      }
      case 19: case 20: case 21: case 22: case 23: case 24:
      case 25: case 26: case 27: case 28: case 29: case 30: {
        const hz=[1120,255,490,660,112,830,387,710,575,330,941,452][variant-19];
        const length=variant===23?.34:variant===19?.115:.22;
        noise(0,length,.75,hz*2.3,.9,.014);
        tone(.005,length,.24,hz*1.22,hz*.41,.016);
        if(impact)bronze(.01,hz*1.7,.48);
        if(variant===24||variant===25)tone(.01,.16,.4,hz*.5,hz*.19,.002);
        if(variant===28||variant===30)for(let i=0;i<4;i++)bronze(i*.049,hz*(3+i*.13),.16);
        if(variant===29)noise(.12,.24,.48,760);
        break;
      }
      case 18: { // Short rush of air, then the ring of a bronze tip.
        if(impact){
          noise(0,.09,.91,1190);
          tone(0,.17,.36,286,102);
          bronze(.012,1175,.44);
        }else{
          noise(0,.21,.85,980,.76,.023);
          tone(.008,.15,.19,498,149,.024);
          noise(.23,.29,.28,440,.8,.04);
        }
        break;
      }
      case 11: case 14: case 17: {
        const hz=variant===11?188:variant===14?337:104;
        noise(0,.34,.78,hz*3,.9,.038);
        tone(.02,.38,.33,hz*1.4,hz*.45,.022);
        if(impact)bronze(.03,hz*1.7,.5);
        if(variant===11)noise(.09,.42,.55,1700,.62,.055);
        if(variant===14)grit(.035,.48);
        break;
      }
      case 12: case 13: case 15: case 16: {
        const hz=variant===12?312:variant===13?721:variant===15?1320:894;
        const level=variant===13&&!impact?.34:1;
        noise(0,.23,.68*level,hz*2,.9,.018);
        for(let i=0;i<(variant===15?3:2);i++){
          const f=hz*(1+i*.333);
          tone(i*.042,.29,.14*level,f,impact?f*.38:f*1.6,.009);
        }
        if(variant===12)grit(.024,.56);
        if(variant===16)bronze(.04,hz,.39);
        break;
      }
      case 10: { // Twin Comets. Two staggered, crossing glides in the same sample.
        const gap = impact ? .043 : .072;
        noise(0,.23,.74,720,.85,.016);
        tone(0,.31,.23,impact?504:169,impact?91:506,.012);
        noise(gap,.26,.62,1690,.86,.014);
        tone(gap,.33,.19,impact?772:941,impact?145:331,.009);
        tone(gap+.014,.39,.075,1010,664,.019);
        break;
      }
    }
    // Leave headroom for overlapping players. Cap energy as well as peaks
    // so long thunder and gong tails don't dominate the shorter attacks.
    let peak = 0, energy = 0;
    for (let i=0; i<length; i++) {
      peak = Math.max(peak,Math.abs(mix[i]));
      energy += mix[i]*mix[i];
    }
    const trim = Math.min(1,.94/peak,Math.sqrt(.007*RATE/energy));
    if (trim<1) for (let i=0; i<length; i++) mix[i] *= trim;
  }

  switch (kind) {
    case 'lyre': {
      // A damped delay line imitates a plucked string. A fractional tap keeps
      // the higher notes in tune while upper harmonics fade before the body.
      const hz = 146.8324 * 2 ** (variant / 12);
      const period = RATE / hz, n = Math.floor(period), frac = period - n;
      const string = new Float32Array(2 * RATE);
      let dc = 0;
      for (let i = 0; i < n; i++) dc += (string[i] = rand());
      for (let i = 0; i < n; i++) string[i] -= dc/n;
      for (let i = n; i < string.length; i++) {
        const j = i-n;
        const v = string[j] * (1-frac) + (string[j-1] || 0) * frac;
        string[i] = (.68*v + .16*(string[j+1] + (string[j-1] || 0))) * .991;
        mix[i] = .56 * string[i] * (1-i/string.length);
      }
      tone(0, 2, .20, hz, hz, .01);
      tone(.006, 1.3, .10, hz*2.002, hz*2.001, .01);
      noise(0, .036, .17, 1160);
      break;
    }
    case 'drum': drum(0, 1); break;
    case 'bird':
      tone(0, .41, .17, 1120, 1740, .08);
      tone(.28, .31, .1, 1800, 1140, .07);
      tone(.74, .24, .09, 1300, 1560, .04);
      break;
    case 'ratchet':
      noise(0,.41,.34,540,1,.012);
      for(let j=0;j<5;j++)tone(j*.066,.04,.23,580+90*j,282);
      break;
    case 'latch': case 'metal': case 'shield':
      noise(0,.058,.74,2380);bronze(.007,kind==='latch'?1680:1180,kind==='latch'?.21:.54);
      if(kind==='shield')tone(0,.25,.58,210,83);
      break;
    case 'bolt': case 'nock': case 'pickup':
      noise(0,.095,.52,1830);tone(.045,.082,.24,930,490);
      if(kind!=='nock')bronze(.061,1940,.17);
      break;
    case 'drawArrow':noise(0,.19,.36,2600,.65,.038);break;
    case 'catch': case 'wood': case 'dirt':
      noise(0,.12,.65,kind==='dirt'?380:840);tone(0,.13,.51,202,70);
      if(kind==='wood')noise(.016,.13,.48,2150);
      break;
    case 'stone':grit(0,.56);bronze(.004,1940,.21);break;
    case 'slam':
      tone(0,.55,1.12,138,42);noise(0,.56,1.26,195);grit(.03,.96);break;
    case 'shot': {
      if (variant>=6) { enchanted(false); break; }
      const club = variant % 3 === 2, sling = variant % 3 === 1;
      const scale = variant >= 3 ? .79 : 1;
      noise(0, .34, club ? 1.4 : .94, (club ? 370 : 880)*scale, .7, .056);
      noise(.034, .18, .31, 2200, .7, .036);
      if (sling) {
        tone(0, .21, .10, 340, 1230*scale, .043);
        noise(.085, .065, .88, 2570);
        tone(.086, .16, .31, 446*scale, 187*scale);
      } else if (club) {
        tone(.01, .29, .29, 182*scale, 74*scale, .057);
      } else {
        noise(.052, .07, .51, 1710);
        tone(.054, .10, .19, 302, 140);
      }
      break;
    }
    case 'crystal':
      noise(0,.09,.34,3680);
      tone(0,.22,.18,1720,1600);
      tone(.014,.33,.116,2420,2400);
      tone(0,.15,.19,238,138);
      break;
    case 'shatter':
      drum(0,.7);
      noise(.01,.42,.59,2550);
      for(const [i,hz] of [2637,2093,1568,1318,1046,784].entries()){
        const t=.047*i;
        tone(t,.72,.127,hz*1.018,hz);
        noise(t,.055,.22,4800,1.5);
      }
      break;
    case 'impact':
      if (variant>=6) { enchanted(true); break; }
      tone(0, .2, .41, 338, 106);
      noise(0, .086, 1.2, 810);
      grit(.014, .85);
      break;
    case 'hit':
      noise(0, .055, .7, 2210);
      tone(0, .1, .38, 211, 74);
      tone(.025, .081, .16, 1220, 960);
      if (variant) bronze(.043, 1568, .81);
      break;
    case 'hurt':
      noise(0, .16, 1.12, 749);
      tone(0, .34, .47, 198, 50);
      tone(.17, .23, .23, 102, 58, .01);
      break;
    case 'kill':
      bronze(0, 587, .82); bronze(.081, 880, .78); drum(0, .34); break;
    case 'death':
      drum(0, .93); tone(0, 1.42, .23, 191, 55, .06);
      noise(0, 1.43, .69, 425, .57, .13); break;
    case 'spawn':
      noise(0, .65, .58, 781, .63, .18); bronze(.13, 440, .46); break;
    case 'step':
      tone(0, .141, .24, 140, 69, .006);
      noise(0, .125, .6, 370);
      grit(.014, .41); break;
    case 'jump':
      noise(0, .31, .73, 410, .79, .043); grit(0, .61); break;
    case 'switch':
      noise(0, .22, .6, 1040, 1, .033);
      tone(.09, .081, .18, 409, 240); noise(.09, .065, .29, 2590); break;
    case 'hover':
      tone(0, .064, .072, 642, 734); noise(0, .02, .072, 3250); break;
    case 'click':
      noise(0, .073, .41, 1370); bronze(.012, 587, .31); break;
    case 'count': bronze(0, 440, .72); break;
    case 'start':
      drum(0, .81); bronze(0, 880, .7); bronze(.024, 587, .59); break;
    case 'win':
    case 'loss': {
      const win = kind === 'win';
      drum(0, .76); drum(.68, .53);
      (win ? [293.66, 440, 587.33, 880] : [349.23, 293.66, 220, 146.83]).forEach((hz, i) => {
        const t = i * .226;
        bronze(t, hz, .64);
        tone(t, 1.8, .132, hz/2, hz/2, .063);
        tone(t, 1.1, .071, hz*1.003, hz, .08);
      });
      break;
    }
    default: return null;
  }
  const buffer = ctx.createBuffer(1, length, RATE);
  buffer.copyToChannel(mix.subarray(0, length), 0);
  return buffer;
}

// The spaces between notes leave room for the wash of the sea and the wind.
const MELODY = [
  [0,0], [3,7], [5,12], [9,15], [12,14], [14,12],
  [16,-2], [19,5], [22,10], [27,7], [29,5],
  [32,-4], [35,3], [37,7], [41,12], [44,10], [46,7],
  [48,-5], [51,2], [54,5], [57,3], [59,2], [60,0]
];
const NOTES = new Map(MELODY);
const RHYTHM = new Map([[0,.31], [6,.13], [8,.21], [13,.095]]);
const PRIORITY = new Set(['hit','hurt','kill','death','start','win','loss','count','spawn','shatter']);

export class Soundscape {
  constructor() {
    this.volume = .72;
    this.map = 'citadel';
    this.mode = 'menu';
    this.cache = new Map();
    this.voices = new Set();
    this.last = new Map();
    this.sync = () => this._sync();
  }

  unlock() {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Audio) return;
    if (!this.ctx) {
      try {
        const ctx = this.ctx = new Audio({latencyHint:'interactive'});
        const dynamics = ctx.createDynamicsCompressor();
        dynamics.threshold.value = -12;
        dynamics.knee.value = 10;
        dynamics.ratio.value = 5;
        dynamics.attack.value = .004;
        this.output = ctx.createGain();
        this.output.gain.value = 0;
        dynamics.connect(this.output).connect(ctx.destination);
        this.bus = ctx.createGain();
        this.bus.connect(dynamics);
        // Two low, soft early reflections give outdoor sounds some depth.
        for (const [delay, pan] of [[.083,-.69],[.146,.72]]) {
          const echo = ctx.createDelay(), gain = ctx.createGain();
          const filter = ctx.createBiquadFilter();
          echo.delayTime.value = delay;
          gain.gain.value = .092;
          filter.frequency.value = 2450;
          const side = ctx.createStereoPanner();
          side.pan.value = pan;
          this.bus.connect(echo).connect(filter).connect(gain).connect(side).connect(dynamics);
        }
        this.music = ctx.createGain();
        this.music.connect(this.bus);
        this._atmosphere();
        this.scene(this.map, this.mode);
        document.addEventListener('visibilitychange', this.sync);
      } catch {
        this.ctx?.close().catch(() => {});
        this.ctx = null;
        return;
      }
    }
    if (this.ctx.state !== 'running' || !this.timer) this._sync();
  }

  _atmosphere() {
    const ctx = this.ctx;
    const air = ctx.createBuffer(2, RATE * 5, RATE);
    for (let ch = 0; ch < 2; ch++) {
      const samples = air.getChannelData(ch);
      for (let i = 0; i < samples.length; i++) samples[i] = rand();
    }
    const source = ctx.createBufferSource();
    source.buffer = air;
    source.loop = true;
    this.air = ctx.createBiquadFilter();
    this.breeze = ctx.createGain();
    this.swell = ctx.createGain();
    this.tide = ctx.createOscillator();
    this.air.frequency.value = this.map === 'harbor' ? 1180 : 505;
    this.breeze.gain.value = 0;
    this.swell.gain.value = 0;
    this.tide.frequency.value = .1;
    this.tide.connect(this.swell).connect(this.breeze.gain);
    const rumble = ctx.createBiquadFilter();
    rumble.type = 'highpass';
    rumble.frequency.value = 82;
    source.connect(rumble).connect(this.air).connect(this.breeze).connect(this.output);
    this.tide.start();
    source.start();
  }

  setVolume(value) {
    this.volume = clamp(Number(value) || 0, 0, 1);
    if (this.ctx) this._sync();
  }

  _sync() {
    const ctx = this.ctx;
    const on = this.volume > 0 && !document.hidden;
    this.output.gain.setTargetAtTime(on ? this.volume : 0, ctx.currentTime, .021);
    if (!on) {
      clearInterval(this.timer);
      this.timer = 0;
      for (const source of this.voices) source.stop();
      ctx.suspend().catch(() => {});
      return;
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    if (!this.timer) {
      this.next = ctx.currentTime + .07;
      this.birdAt = this.next + 4;
      this.timer = setInterval(() => this._score(), 220);
    }
  }

  scene(map, mode) {
    this.map = map;
    this.mode = mode;
    if (!this.ctx) return;
    const now = this.ctx.currentTime, harbor = map === 'harbor';
    const gain = mode === 'paused' ? .025 : mode === 'match' ? .064 : .106;
    this.air.frequency.setTargetAtTime(harbor ? 1180 : 505, now, .45);
    this.tide.frequency.setTargetAtTime(harbor ? .164 : .102, now, .45);
    this.swell.gain.setTargetAtTime(gain * (harbor ? .77 : .48), now, .24);
    this.breeze.gain.setTargetAtTime(gain, now, .24);
    this.music.gain.setTargetAtTime((mode === 'menu'||mode==='haunted') ? 1 : 0, now, .09);
    this.beat = 0;
    this.next = now + .15;
  }

  _score() {
    const now = this.ctx.currentTime;
    if (now > this.birdAt && this.mode !== 'paused') {
      this._voice('bird', 0, now, .11, rand() * .88, .79 + rand() * .24);
      this.birdAt = now + (this.map==='greenwood'?5+Math.random()*6:11+Math.random()*13);
    }
    if (this.mode !== 'menu' && this.mode!=='haunted') return;
    if (this.next < now) this.next = now;
    while (this.next < now + .39) {
      const beat = this.beat % 64, drum = RHYTHM.get(beat % 16);
      if (drum) this._voice('drum', 0, this.next, drum, -.13, .93 + .06*rand(), this.music);
      if (NOTES.has(beat)) {
        this._voice('lyre', NOTES.get(beat), this.next, .28 + .04*rand(), .36*rand(), this.mode==='haunted'?.59:1, this.music);
      }
      this.next += .364;
      this.beat++;
    }
  }

  play(kind, {weapon=0, distance=0, pan=0, headshot=false} = {}) {
    if (!this.ctx || !this.timer) return;
    const now = this.ctx.currentTime;
    const priority = PRIORITY.has(kind);
    if (!priority && this.voices.size >= 24) return;
    const id = clamp(weapon|0, 0, 30);
    const variant = kind === 'shot' || (kind === 'impact' && id>=6) ? id : kind === 'hit' && headshot ? 1 : 0;
    const throttle = variant>=6 ? kind+'/'+variant : kind;
    if (now - this.last.get(throttle) < (kind === 'hover' ? .07 : priority ? .008 : .019)) return;
    this.last.set(throttle, now);
    const volume = 1 / (1 + (Math.max(0, Number(distance) || 0) / 6) ** 1.52);
    const pitch = priority ? 1 : 1 + rand() * (kind === 'step' ? .15 : .067);
    this._voice(kind, variant, now, volume, clamp(Number(pan) || 0, -1, 1), pitch);
  }

  _voice(kind, variant, time, level, pan, pitch, bus = this.bus) {
    if (this.voices.size >= 32 || level < .012) return;
    const ctx = this.ctx;
    const key = kind + '/' + variant;
    if (!this.cache.has(key)) this.cache.set(key, sample(ctx, kind, variant));
    const buffer = this.cache.get(key);
    if (!buffer) return;
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    const side = ctx.createStereoPanner();
    source.buffer = buffer;
    source.playbackRate.value = pitch;
    gain.gain.value = level;
    side.pan.value = pan;
    source.connect(gain).connect(side).connect(bus);
    this.voices.add(source);
    source.onended = () => {
      this.voices.delete(source);
      source.disconnect(); gain.disconnect(); side.disconnect();
    };
    source.start(time);
  }
}
