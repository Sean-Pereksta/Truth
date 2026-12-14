// Original score • four chords per phrase, in D, with a lightly swung eighth.
// Each row carries a bass note, an open keyboard voicing and a mallet melody.
// The second phrase answers the first. Zeroes leave space for desk sounds.
const charts = [
  [38, [54,57,61,64], [0,69,73,0,76,0,78,0]],   // Dmaj9
  [35, [54,57,62,66], [0,0,76,74,0,73,0,69]],   // Bm7
  [40, [55,59,62,66], [71,0,0,74,0,76,0,0]],    // Em9
  [33, [55,59,61,66], [0,69,0,71,73,0,0,0]],    // A13
  [42, [57,61,64,69], [0,73,76,0,81,0,0,78]],   // F#m7
  [35, [54,57,61,62], [76,0,74,0,0,73,71,0]],   // Bm9
  [43, [54,59,62,69], [0,0,71,74,0,78,0,76]],   // Gmaj9
  [33, [55,59,61,64], [73,0,71,0,69,0,0,0]]     // A9
];

const pitch = n => 440 * Math.pow(2, (n - 69) / 12);
const random = () => Math.random() * 2 - 1;

export function makeAudio() {
  let ctx, output, score, pulse, room, noise, timer, cursor, next;
  let active = false, rush = false, left = false;
  let accentUntil = 0;
  const samples = new Map(), voices = new Set(), recent = new Map();

  function bus(to, volume) {
    const node = ctx.createGain();
    node.gain.value = volume;
    node.connect(to);
    return node;
  }

  function glide(param, volume, seconds) {
    const t = ctx.currentTime;
    param.cancelScheduledValues(t);
    param.setTargetAtTime(volume, t, seconds);
  }

  function init() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      ctx = new Audio();
    } catch {
      return; // Audio is optional on locked-down browsers.
    }
    output = bus(ctx.destination, 0);
    score = bus(output, .39);
    pulse = bus(output, rush ? .34 : 0);

    // A quiet, single reflection behind the music, never the button clicks.
    const delay = ctx.createDelay();
    delay.delayTime.value = .156;
    score.connect(delay);
    delay.connect(bus(output, .112));

    // A soft air-conditioning bed. Reuse a single noise buffer for the foley.
    noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = random();
    room = ctx.createBufferSource();
    room.buffer = noise;
    room.loop = true;
    const air = ctx.createBiquadFilter();
    air.type = 'lowpass';
    air.frequency.value = 460;
    room.connect(air);
    air.connect(bus(output, .024));
    room.start();
  }

  // Render each distinct note only once. Rounded bass, warm reed keys and
  // a brighter wooden attack have different partials and release times.
  function sample(kind, note) {
    const key = kind + note;
    if (samples.has(key)) return samples.get(key);
    const rate = 24000, bass = kind === 'bass', mallet = kind === 'wood';
    const seconds = bass ? .84 : mallet ? .83 : 1.48;
    const buf = ctx.createBuffer(1, Math.round(seconds * rate), rate);
    const x = buf.getChannelData(0);
    const hz = pitch(note) * 2 * Math.PI / rate;
    const drop = Math.exp(-4.5 / x.length);
    const ring = Math.exp(-15 / x.length);
    let env = 1, edge = 1;
    for (let i = 0; i < x.length; i++) {
      const phase = i * hz;
      const attack = Math.min(1, i / (mallet ? 74 : 252), (x.length - i) / 310);
      const wave = bass
        ? Math.sin(phase) + .46 * Math.sin(2 * phase) + .19 * edge * Math.sin(3 * phase)
        : mallet
          ? Math.sin(phase) + edge * (.32 * Math.sin(4.018 * phase) + .14 * Math.sin(6.1 * phase))
          : Math.sin(phase + .37 * edge * Math.sin(2 * phase)) + .22 * Math.sin(2.003 * phase);
      x[i] = wave * attack * env;
      env *= drop;
      edge *= ring;
    }
    samples.set(key, buf);
    return buf;
  }

  function play(node, t, seconds = 0, offset = 0) {
    voices.add(node);
    node.onended = () => voices.delete(node);
    if (seconds) node.start(t, offset, seconds);
    else node.start(t);
  }
  function note(kind, midi, t, gain, target = score) {
    const src = ctx.createBufferSource();
    src.buffer = sample(kind, midi);
    src.connect(bus(target, gain));
    play(src, t);
  }
  function envelope(to, t, volume, length, attack = .004) {
    const amp = bus(to, 0);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(volume, t + attack);
    amp.gain.exponentialRampToValueAtTime(.00001, t + length);
    return amp;
  }
  function tone(t, from, to, length, gain, target = output) {
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + length * .73);
    osc.connect(envelope(target, t, gain, length));
    play(osc, t);
    osc.stop(t + length + .01);
  }
  function rustle(t, from, to, length, gain, target = output, attack = .004) {
    const src = ctx.createBufferSource(), band = ctx.createBiquadFilter();
    src.buffer = noise;
    band.type = 'bandpass';
    band.Q.value = .7;
    band.frequency.setValueAtTime(from, t);
    band.frequency.exponentialRampToValueAtTime(to, t + length);
    src.connect(band);
    band.connect(envelope(target, t, gain, length, attack));
    play(src, t, length, Math.random() * 2);
  }

  function beat(t, tick) {
    const slot = tick % 8, bar = Math.floor(tick / 8) % 8;
    const [root, chord, tune] = charts[bar];
    const alternate = Math.floor(tick / 64) % 2;
    if (slot === 0 || slot === 4) {
      note('bass', root + (slot ? 7 : 0), t, slot ? .088 : .125);
    }
    if (slot === 0 || slot === 5) {
      chord.forEach((n, i) => note('keys', n, t + i * .014, slot ? .028 : .047));
    }
    if (tune[slot] && (!alternate || bar % 2 || slot >= 4)) {
      note('wood', tune[slot], t, .077 + random() * .007);
    }
    if (alternate && !tune[slot] && slot === 3) note('keys', chord[2] + 12, t, .06);
    if (slot === 2 || slot === 6) rustle(t, 2600, 1600, .15, .039, score, .009);

    // A second part joins on the same musical grid as deadlines approach.
    if (rush || pulse.gain.value > .001) {
      if (slot % 2) {
        const n = chord[(slot + bar) % 4];
        note('wood', n, t, .077, pulse);
        rustle(t, 5600, 4200, .093, .038, pulse);
      } else tone(t, 156, 69, .21, .12, pulse);
    }
    // Occasional, distant double key taps.
    if (slot === 3 && Math.random() < .28) {
      rustle(t, 920, 400, .068, .045, score);
      rustle(t + .11, 1000, 500, .06, .032, score);
    }
  }
  function schedule() {
    const now = ctx.currentTime;
    if (next < now) next = now + .025; // Never replay missed beats in a burst.
    while (next < now + .64) {
      beat(next, cursor);
      next += (cursor % 2 ? .91 : 1.09) * 30 / 96;
      cursor = (cursor + 1) % 128;
    }
    if (accentUntil && now > accentUntil) {
      accentUntil = 0;
      glide(score.gain, .39, .25);
    }
  }
  function sync() {
    if (!ctx) return;
    if (active && !document.hidden) {
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      if (timer) return;
      glide(output.gain, .82, .04);
      cursor = 0;
      next = ctx.currentTime + .08;
      schedule();
      timer = setInterval(schedule, 160);
    } else {
      clearInterval(timer);
      timer = null;
      glide(output.gain, 0, .006);
      for (const voice of voices) voice.stop(ctx.currentTime + .035);
      voices.clear();
      setTimeout(() => {
        if (!timer && ctx.state === 'running') ctx.suspend().catch(() => {});
      }, 70);
    }
  }
  document.addEventListener('visibilitychange', sync);

  return function sound(eventName) {
    if (eventName === 'start' || eventName === 'off') {
      active = eventName === 'start';
      if (active && !ctx) init();
      sync();
      return;
    }
    if (eventName === 'rush' || eventName === 'calm') {
      const urgent = eventName === 'rush';
      if (urgent !== rush && ctx) glide(pulse.gain, urgent ? .34 : 0, .26);
      rush = urgent;
      return;
    }
    if (!ctx || !active || document.hidden || ctx.state !== 'running') return;
    const t = ctx.currentTime + .01;
    const gap = eventName === 'step' ? .14 : eventName === 'tap' ? .025 : .085;
    if (t - recent.get(eventName) < gap) return;
    recent.set(eventName, t);
    const chime = (keys, spacing, gain) =>
      keys.forEach((n, i) => note('wood', n, t + spacing * i, gain, output));
    switch (eventName) {
      case 'tap':
        tone(t, 810, 490, .06, .083);
        rustle(t, 3200, 1800, .042, .068);
        break;
      case 'step':
        left = !left;
        tone(t, left ? 181 : 166, 82, .115, .041);
        rustle(t + .011, 500 + random() * 70, 250, .15, .062);
        break;
      case 'paper':
        rustle(t, 750, 4100, .29, .125, output, .085);
        rustle(t + .12, 3400, 600, .28, .085, output, .034);
        break;
      case 'stamp':
        tone(t, 310, 74, .23, .20);
        rustle(t, 950, 370, .155, .22);
        tone(t + .105, 650, 420, .082, .077);
        break;
      case 'ok': chime([74, 78, 81], .087, .126); break;
      case 'coin': chime([81, 88], .082, .115); break;
      case 'bell':
        chime([81, 78], .32, .118);
        tone(t, 1320, 1317, .94, .045);
        break;
      case 'error':
        tone(t, 370, 293, .19, .13);
        tone(t + .124, 278, 217, .24, .11);
        break;
      case 'level':
      case 'fire': {
        const win = eventName === 'level';
        accentUntil = t + 1.7;
        glide(score.gain, .10, .04);
        const line = win ? [62, 66, 69, 74, 76, 78, 81] : [69, 66, 62, 59, 54];
        line.forEach((n, i) => note(win ? 'wood' : 'keys', n, t + i * (win ? .134 : .25), .145, output));
        note('bass', win ? 38 : 35, t + 1, .14, output);
        break;
      }
    }
  };
}
