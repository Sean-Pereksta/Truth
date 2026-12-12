"""Rebuild the local audio sprites with Python, NumPy, SciPy and FFmpeg (libmp3lame).

The instruments, field effects and bugle calls are synthesized here. The generated
ES module ships with the standalone, desktop and hosted versions of the game.
The runtime needs only Web Audio.
"""
import base64
import json
from pathlib import Path
import subprocess
import tempfile
import numpy as np
from scipy import signal

RATE = 24000
rng = np.random.default_rng(93474)
pi = np.pi


def times(seconds):
    return np.arange(round(seconds * RATE)) / RATE


def noise(t, lo, hi):
    filt = signal.butter(2, (lo, hi), 'bandpass', fs=RATE, output='sos')
    a = signal.sosfilt(filt, rng.standard_normal(len(t)))
    return a / (np.std(a) + 1e-8)


def env(t, attack=.003, release=.025):
    return np.minimum(1, t/attack) * np.minimum(1, (t[-1]-t)/release)


def wave(freq):
    return np.sin(2*pi*np.cumsum(freq) / RATE)


def add(out, at, a):
    i = round(at*RATE)
    n = min(len(out)-i, len(a))
    if n > 0:
        out[i:i+n] += a[:n]


def space(a, seconds=.36, mix=.2):
    # A short courtyard reflection, with the dry attack left intact.
    t = times(seconds)
    ir = noise(t, 150, 3900) * np.exp(-6*t/seconds)
    ir[:round(.026*RATE)] = 0
    return np.pad(a, (0,len(ir)-1)) + mix*signal.fftconvolve(a, ir/np.linalg.norm(ir))


def modal(t, hz, ratios, decay):
    return sum(np.sin(2*pi*t*hz*r) * np.exp(-t*decay*(1+i*.35)) / (1+i*.25)
               for i, r in enumerate(ratios))


def knock(hz, decay=18, snap=1):
    t = times(7/decay)
    shell = modal(t, hz, [1, 1.49, 2.27], decay)
    snap = snap * (noise(t, 270, 1500)*np.exp(-42*t) + .7*noise(t, 2800, 7500)*np.exp(-106*t))
    return env(t, .0009)*(shell + snap)


def clang(hz, decay=8):
    t = times(6/decay)
    metal = modal(t, hz, [1, 1.42, 1.88, 2.64, 3.23, 3.97], decay)
    return env(t,.0008) * (metal+1.75*noise(t, 1700, 8200)*np.exp(-52*t))


def drum():
    t = times(1.1)
    return env(t,.002) * (wave(59 + 93*np.exp(-52*t))*np.exp(-5.5*t)
            + .4*modal(t,112,[1,1.58,2.26],10)+.33*noise(t,120,1400)*np.exp(-37*t))


def instrument(kind):
    t = times({'brass':1.95, 'viol':2.8, 'pipe':2, 'lute':2.45}[kind])
    f = 220*(1+.004*np.sin(2*pi*4.6*t)*np.minimum(1,2*t))
    if kind == 'brass':
        # A slightly flat lip attack settles into a hunting horn.
        x = f * (1-.083*np.exp(-t*43))
        return space(env(t,.068,.34) * (np.tanh(1.6*wave(x)+.63*wave(2*x)+.34*wave(3*x))
                     + .028*noise(t,200,2300)), .65, .21)
    if kind == 'pipe':
        return space(env(t,.087,.24)*(wave(f)+.13*wave(2*f)+.07*wave(3*f)
                     +.07*noise(t,750,2400)*(.4+np.exp(-5*t))),.6,.23)
    if kind == 'viol':
        voices = np.zeros_like(t)
        for i in (0,1,2,3):
            freq = f*(1 + .005*np.sin(2*pi*(3.8+.21*i)*t+2*i) + .003*(i-1.5))
            for h in range(1,14):
                voices += wave(h*freq)/h**1.18
        return space(env(t,.29,.54)*(voices+.075*noise(t,330,2100)),.7,.24)
    pluck = sum(np.sin(2*pi*t*220*i*(1+i**2*.00013))*np.exp(-t*(2+.34*i))
                * np.cos(.28*i)/i**.65 for i in range(1,14))
    return space(env(t,.002)*(pluck+.23*noise(t,1300,4500)*np.exp(-60*t)))


def breakage(heavy):
    t = times(2.3 if heavy else 1.25)
    a = env(t,.007)*((noise(t,42,175)+.16*noise(t,180,800))*np.exp(-t*(1.8 if heavy else 4)))
    add(a,0,drum()*2)
    for i in range(45 if heavy else 13):
        at = rng.exponential(.47 if heavy else .22)
        add(a,at,knock(rng.uniform(61,320),rng.uniform(12,31),1.3)*rng.uniform(.12,.9)*np.exp(-at))
    return space(a,.58,.18)


def shots(bolt):
    t = times(.63)
    a = np.zeros_like(t)
    for i in range(3):
        hz = rng.uniform(280,450) if bolt else rng.uniform(135,220)
        shot = env(t,.001)*(.5*wave(hz*(1+.32*np.exp(-75*t)))*np.exp(-19*t)
                       + .18*noise(t,1600,6200)*np.exp(-8*t)
                       + .09*wave(2400-2450*t)*env(t,.1,.55))
        add(a,i*.067,shot)
        if bolt:
            add(a,i*.067,.32*knock(720,39))
    return space(a)


def gallop(mounted):
    a = np.zeros_like(times(.48))
    for n in range(4):
        start = .01*n
        for at in ((0,.068,.14,.256) if mounted else (0,.29)):
            hz = (175 if mounted else 94)*rng.uniform(.8,1.3)
            add(a,start+at+rng.uniform(0,.03),knock(hz, 27 if mounted else 32, .65))
            if mounted:
                add(a,start+at+.024,knock(580,57,.2)*.53)
            else:
                add(a,start+at+.026,.14*clang(rng.uniform(1390,2210),41))
    return a


def brass_call(notes):
    raw = instrument('brass')
    out = np.zeros_like(times(sum(length for _,length in notes)+.75))
    at = 0
    for pitch, length in notes:
        t = times(length)
        y = np.interp(t*2**(pitch/12),np.arange(len(raw))/RATE,raw)
        add(out,at,y*env(t,.027,.095))
        at += length
    return space(out,.77,.33)


def growl(horse=False):
    t = times(1.64)
    if horse:
        hz = (270 + 330*np.sin(pi*t/t[-1]) + 24*np.sin(t*110))
        y = wave(hz)+.72*wave(hz*1.99)+.31*wave(3*hz)
        return space(y*env(t,.17,.94)*(.68+.28*np.sin(2*pi*12*t)))
    y = sum(signal.sawtooth(2*pi*np.cumsum((52+24*np.sin(t*3)+4*np.sin(t*47))*r)/RATE,.18)
            for r in (.54,.97,1.02,2.07))
    return space(env(t,.097,.83)*(np.tanh(y)+.42*noise(t,100,480)+.15*noise(t,440,3440)),.75,.33)


def shouts(count, cheering):
    t = times(2.7 if cheering else 1.37)
    a = np.zeros_like(t)
    for _ in range(count):
        s = times(rng.uniform(.48,1.4))
        f = rng.uniform(112,223)*(1+(1.14 if cheering else .59)*np.sin(pi*s/s[-1])) + 8*np.sin(52*s)
        buzz = signal.sawtooth(2*pi*np.cumsum(f)/RATE,.08)+.09*noise(s,400,2600)
        vowel = sum(signal.lfilter(*signal.iirpeak(hz*rng.uniform(.92,1.08),q,fs=RATE),buzz)
                    for hz,q in ((680,5),(1080,8),(2530,10)))
        add(a,rng.uniform(0,1.54 if cheering else .47),env(s,.09,.32)*vowel)
    return space(env(t,.1,.34)*a,.53,.32)


# Natural bugle in B flat. Each pair gives a partial and its beat length.
# Keep the contour and rhythm fixed across takes so orders are recognizable.
CALLS = {
    'charge':     [(3,1),(3,1),(3,1),(4,2),(5,1),(6,3)],
    'hold':       [(4,3),(4,1.5)],
    'advance':    [(3,2),(4,1),(3,1),(4,3)],
    'regroup':    [(5,1),(4,1),(3,2),(4,2)],
    'move':       [(3,1),(4,2)],
    'attack':     [(4,1),(4,1),(6,2.5)],
    'retreat':    [(6,1.5),(5,1.5),(4,1.5),(3,3)],
    'rally':      [(3,1),(5,2),(4,1),(6,3)],
    'siegeOrder': [(2,2),(3,2),(4,3)],
    'bombard':    [(3,1),(3,1),(3,1),(5,2.5)],
    'assault':    [(4,1),(5,1),(6,1.5),(6,2)],
    'blockade':   [(3,2),(2,1),(3,3)],
    'withdraw':   [(4,1),(4,1),(3,2),(2,3)],
    'victory':    [(4,2),(3,1),(4,1),(5,3),(4,1),(5,1),(6,6)],
    'defeat':     [(4,3),(3,3),(2,8)]
}


def bugle(notes, take):
    beat = (.107, .114)[take]
    out = np.zeros_like(times(beat*sum(length for _,length in notes)))
    breath = np.random.default_rng(325+take)
    hiss = signal.butter(2, (850, 5900), 'bandpass', fs=RATE, output='sos')
    at = 0
    for i, (partial, length) in enumerate(notes):
        t = times(length*beat - (.008 if i == len(notes)-1 else .019))
        # Tongued onset, lip pitch settling, then a slight fall as air runs out.
        hz = 116.54 * partial * breath.uniform(.998, 1.002)
        pressure = env(t, .017, min(.068, t[-1]*.32))
        vibrato = np.sin(2*pi*5.3*t) * np.minimum(1, 3*t)
        pitch = 1 - .054*np.exp(-88*t) - .012*np.exp(52*(t-t[-1])) + .0038*vibrato
        phase = 2*pi*hz*np.cumsum(pitch)/RATE
        # Stronger upper partials on accented notes. Bell resonance brightens
        # the midrange, while the breath and the high harmonics fade first.
        accent = 1 if i in (0,len(notes)-1) else breath.uniform(.79,.95)
        pressure *= accent*(.91 + .11*np.exp(-9*t) + .022*vibrato)
        buzz = np.zeros_like(t)
        for k in range(1, min(20, int(10500/hz))+1):
            bell = .56 + .72*np.exp(-((k*hz-1350)/900)**2)
            buzz += bell * np.sin(k*phase + .16*k**1.39) * np.exp(-(k-1)*(.69-.43*pressure)) / k**.37
        air = signal.sosfilt(hiss, breath.standard_normal(len(t)))
        add(out, at, pressure * (buzz + (.014+.11*np.exp(-78*t))*air))
        at += length*beat
    return space(out, .46, .115)


def room():
    a = np.zeros_like(times(5))
    for _ in range(120):
        length = rng.uniform(.21,1.6)
        t = times(length)
        f = rng.uniform(80,218)+17*np.sin(t*rng.uniform(9,21))
        loud = np.sin(t*rng.uniform(10,19))*.47+.5
        add(a,rng.uniform(0,4.99),env(t,.08,.14)*loud*(wave(f)+.5*wave(2*f)+.6*wave(4*f)))
    return a


def make_bank():
    for take in range(2):
        for key, notes in CALLS.items():
            yield 'bugle',key,bugle(notes, take)
    for i in range(2):
        yield 'battle','march',gallop(False)
        yield 'battle','hooves',gallop(True)
        yield 'battle','steel',space(clang(843+i*312))
        y = knock(142,13)
        add(y,.009,.48*clang(482+i*110,13))
        yield 'battle','block',space(y)
        yield 'battle','heavy',space(knock(72+13*i,9,1.5))
        yield 'battle','volley',shots(False)
        yield 'battle','bolt',shots(True)
        yield 'battle','cry',shouts(16,False)
        yield 'battle','siege',breakage(False)
        yield 'battle','collapse',breakage(True)
        y = np.zeros_like(times(.48))
        for _ in range(12):
            add(y,rng.uniform(0,.34),clang(rng.uniform(1100,2390),33))
        yield 'battle','mail',y
    yield 'battle','cheer',shouts(50,True)
    yield 'battle','dragon',growl()
    yield 'battle','horse',growl(True)
    t = times(.95)
    yield 'battle','wing',env(t,.22,.73)*(noise(t,80,330)+.25*noise(t,600,2200))
    y = env(t,.2,.18)*(wave(184+41*np.sin(17*t)+103*t)+.38*noise(t,315,850))
    for at in (0,.19,.36,.62,.76):
        add(y,at,knock(117,17))
    yield 'battle','wheels',y
    y = y[:round(.54*RATE)].copy()
    add(y,.12,2.4*knock(185))
    yield 'battle','launch',y
    yield 'battle','horn',brass_call([(-5,.33),(2,.87)])
    yield 'battle','recall',brass_call([(2,.25),(-3,.27),(-5,.88)])
    yield 'battle','fanfare',brass_call([(-5,.24),(2,.24),(7,.42),(11,.32),(14,1.15)])
    yield 'battle','dirge',brass_call([(-5,.77),(-7,.58),(-10,1.03)])
    yield 'battle','signal',brass_call([(-5,.16),(-5,.16),(-5,.4)])
    t = times(4.8)
    yield 'field','wind',env(t,.24,.24)*(noise(t,125,610)+.09*noise(t,1700,3300))*(.63+.17*np.sin(6*t)+.23*np.sin(t*1.28))
    y = noise(t,350,2980)+.59*noise(t,180,470)
    z = noise(t,700,9200)+.48*noise(t,220,670)
    fire = .47*noise(t,88,250)+.23*noise(t,1550,5500)
    for _ in range(450):
        s = times(.054)
        add(y,rng.uniform(0,4.78),wave(rng.uniform(690,1680)+s*5600)*np.exp(-72*s)*rng.uniform(.1,1.3))
        add(z,rng.uniform(0,4.78),knock(rng.uniform(310,1420),106)*rng.uniform(.2,1.6))
        add(fire,rng.uniform(0,4.78),knock(rng.uniform(130,650),rng.uniform(90,170))*rng.exponential(.71))
    yield 'field','water',y
    yield 'field','rain',z
    yield 'field','fire',fire
    yield 'field','crowd',room()
    thunder = noise(t,29,152)*(np.exp(-t)+.66*np.exp(-abs(t-1.1)*3)+.42*np.exp(-abs(t-2.6)*1.9))
    yield 'field','thunder',env(t,.012,.53)*(thunder+noise(t,180,1100)*np.exp(-7*t))
    for i in range(2):
        y = np.zeros_like(times(1.28))
        for at in (0,.22,.48,.71):
            s = times(rng.uniform(.084,.18))
            add(y,at,env(s,.025,.062)*wave(rng.uniform(1960,3100)+420*np.sin(44*s)+s*3200))
        yield 'field','birds',space(y)
    y = np.zeros_like(times(1.8))
    for at in (0,.48,1.2):
        add(y,at,clang(1212))
    yield 'field','smith',space(y)
    y = np.zeros_like(times(1.15))
    for at in (0,.34,.63):
        add(y,at,knock(229,13))
    yield 'field','build',space(y)
    yield 'field','bells',space(env(t,.01,.8)*modal(t,322,[.5,1,1.19,1.5,2,2.53,3.2,4.17],1.04))
    for voice in ('pipe','viol','lute','brass'):
        yield 'score',voice,instrument(voice)
    yield 'score','drum',drum()
    yield 'score','snare',knock(202,14,1.84)


def pack():
    dest = Path(__file__).resolve().parents[1]/'soundbank.js'
    banks = {}
    for name, cue, samples in make_bank():
        index, chunks = banks.setdefault(name, ({},[]))
        # Silence on either side protects transients from MP3 encoder delay.
        chunks.append(np.zeros(round(.065*RATE)))
        at = sum(map(len,chunks))/RATE
        y = samples * env(np.arange(len(samples))/RATE,.002,.011)
        y *= .8 / np.max(np.abs(y))
        index.setdefault(cue,[]).append([round(at,5),round(len(y)/RATE,5)])
        chunks.append(y)
    with tempfile.TemporaryDirectory() as directory, dest.open('w',encoding='utf8') as f:
        f.write('// Generated by source/build-soundbank.py. MP3 sprites, mono 24 kHz.\n')
        f.write('export const SOUNDBANK={\n')
        for name, (index,chunks) in banks.items():
            mp3 = Path(directory)/f'{name}.mp3'
            subprocess.run(['ffmpeg','-loglevel','error','-f','f32le','-ar',str(RATE),'-ac','1',
                    '-i','pipe:0','-codec:a','libmp3lame','-b:a','48k','-map_metadata','-1',str(mp3)],
                    input=np.concatenate(chunks).astype('<f4').tobytes(),check=True)
            print(name,len(mp3.read_bytes()),'bytes')
            f.write(name+':{clips:'+json.dumps(index,separators=(',',':'))+",\n")
            f.write("data:'"+base64.b64encode(mp3.read_bytes()).decode('ascii')+"'},\n")
        f.write('};\n')


if __name__ == '__main__':
    pack()
