"""python sound.py <samples> <vcsl> <out.wav>
Soft and held, with hardly any drums: the pops and taps carry the rhythm, and every one of them belongs to something you can see.
D major at 96. Real instruments: an upright piano with its attack taken off so it swells, an electric piano, a marimba. It starts muffled, and clears when the call is answered."""
import sys, re, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, resample_poly, fftconvolve
from fractions import Fraction
SMP, VC, OUT = sys.argv[1:4]; SR = 48000
src = open(__file__.replace('sound.py', 'clock.js')).read(); LEN = float(re.search(r'LEN = ([\d.]+)', src)[1]); T = {k: float(v) for k, v in re.findall(r'(\w+): ([\d.]+)', src)}; N = int(LEN * SR); BT = .5
rng = np.random.default_rng(4)

def load(p, trim=True):
    x, r = sf.read(p, always_2d=True); x = x[:, :2] if x.shape[1] > 1 else np.repeat(x, 2, 1)
    if r != SR: f = Fraction(SR, r); x = resample_poly(x, f.numerator, f.denominator, axis=0)
    if trim: e = np.abs(x).max(1); x = x[max(0, np.argmax(e > e.max() * .02) - 48):]
    return x / (np.abs(x).max() + 1e-9)
import os
FILES = {f: SMP + '/' + f for f in os.listdir(SMP)}
def s(key, trim=True):
    m = sorted(f for f in FILES if f.endswith(key)); assert m, key; return load(FILES[m[0]], trim)
def filt(x, kind, f, o=2): return sosfilt(butter(o, np.asarray(f) / (SR / 2), kind, output='sos'), x, axis=0)
def pitch(x, st):
    if abs(st) < .01: return x
    r = 2 ** (st / 12); n = int(len(x) / r); i = np.arange(n) * r; j = i.astype(int); j = np.minimum(j, len(x) - 2); f = (i - j)[:, None]; return x[j] * (1 - f) + x[j + 1] * f
def env(x, a=.002, hold=None, rel=.1):
    n = len(x); e = np.ones(n); k = int(a * SR)
    if k: e[:k] = np.linspace(0, 1, k)
    if hold is not None:
        h = int(hold * SR); R = int(rel * SR)
        if h < n: m = min(n - h, R); e[h:h + m] *= np.linspace(1, 0, m) ** 1.6; e[h + m:] = 0
        x = x[:h + R]; e = e[:len(x)]
    else: q = min(n, 480); e[-q:] *= np.linspace(1, 0, q)
    return x * e[:, None]
def put(b, x, t, g=1., pan=0.):
    i = int(round(t * SR))
    if i < 0: x = x[-i:]; i = 0
    n = min(len(x), len(b) - i)
    if n > 0: b[i:i + n] += x[:n] * g * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 1.414

# ------------------------------------------------ the instruments, each tuned by ear of the machine: what note is in the file, not what it is called
NM = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}
def f0(x):
    y = x[int(.06 * SR):int(.56 * SR)].mean(1); y = np.pad(y * np.hanning(len(y)), (0, SR * 2 - len(y))); S = np.abs(np.fft.rfft(y)); F = np.fft.rfftfreq(SR * 2, 1 / SR); b = (F > 25) & (F < 2500); return F[b][S[b].argmax()]
class Inst:
    def __init__(self, d, rx, vel='', base=12):
        self.n = {}
        for f in sorted(os.listdir(d)):
            m = re.fullmatch(rx, f)
            if m and (not vel or m[3] == vel):
                nom = NM[m[1]] + 12 * int(m[2]) + base; x = load(d + '/' + f); q = 69 + 12 * np.log2(f0(x) / 440); d_ = (q - nom + 6) % 12 - 6; self.n[nom] = (x, nom + (d_ if abs(d_) < 1 else 0))
    def __call__(self, m, hold=.4, rel=.25, a=.002):
        k = min(self.n, key=lambda k: abs(k - m)); x, q = self.n[k]; return env(pitch(x, m - q)[:int(4.5 * SR)], a, hold, rel)
MAR = Inst(VC + '/Idiophones/Struck Idiophones/Marimba', r'Marimba_hit_Outrigger_([A-G]#?)(-?\d)_(\w+)_01\.wav', 'med')
FM = Inst(VC + '/Electrophones/TX81Z/FM Piano', r'FMPiano_([A-G]#?)(-?\d)_(vl\d)\.wav', 'vl2'); FMs = Inst(VC + '/Electrophones/TX81Z/FM Piano', r'FMPiano_([A-G]#?)(-?\d)_(vl\d)\.wav', 'vl1')
PNO = Inst(VC + '/Chordophones/Zithers/Upright Piano, Knight/Sustains', r'Player_vl1_rr1_([A-G]#?)(-?\d)()\.wav')
KICK, KSUB = s('kick-2-A.wav'), s('sdbkit-kick.wav'); SNAP, SNAPR = (filt(s(k), 'lowpass', 4800, 3) for k in ('sfx__finger-snap.wav', 'roomy-finger-snap.wav')); SHK = s('maracas.wav')
BT = .625
CH = [([59, 62, 66, 69], 43), ([59, 62, 66, 67], 40), ([57, 61, 64, 66], 38), ([57, 61, 62, 66], 35), ([59, 62, 66, 69], 43), ([57, 62, 64, 69], 42)]  # Gmaj9, Em9, Dmaj9, Bm9, Gmaj9, D over F#
ARP = [(0, 0, 12), (.75, 2, 12), (1.5, 1, 12), (2.25, 3, 12), (2.75, 2, 12), (3.5, 1, 24)]
B = {k: np.zeros((N, 2)) for k in ('kick', 'bass', 'held', 'keys', 'mar', 'snap', 'fx', 'tap')}
hu = lambda v, d=.12: v * rng.uniform(1 - d, 1 + d)
for bar, (ch, root) in enumerate(CH):
    t = bar * 4 * BT; full = bar >= 2; L = 4 * BT + (.9 if bar == 5 else .25)
    for i, m in enumerate(ch + [root + 12]):                         # the held chord: piano without its hammer, twice, a hair apart
        for k, (g, d) in enumerate(((1, 0), (.6, .09))): put(B['held'], PNO(m, L, .9, .42), max(0, t - .16) + d, g * .34 * (.8 if i == 4 else 1), (-.5, .45, -.25, .3, 0)[i] * (1 if k else -1))
        if i < 4: put(B['held'], FMs(m + 12, L, .8, .5), max(0, t - .1), .10, (.5, -.45, .3, -.3)[i])
    for i, m in enumerate(ch): put(B['keys'], FMs(m, 1.5, .6), t + i * .014, hu(.30), (-.3, .2, -.1, .3)[i])
    if full:
        for i, m in enumerate(ch): put(B['keys'], FM(m + 12, 1.1, .6), t + i * .014, hu(.09), (.3, -.2, .1, -.3)[i])
        for i, m in enumerate(ch): put(B['keys'], FMs(m, .32, .3), t + 2.5 * BT + i * .006, hu(.20), (-.3, .2, -.1, .3)[i])
        for b, st, h in ((0, 0, 1.6), (2.5, 0, .5), (3.25, 12, .4)): put(B['bass'], filt(FM(root + st, h * BT, .16), 'lowpass', 700), t + b * BT, .62); put(B['bass'], filt(MAR(root + 12, .4, .2), 'lowpass', 260), t + b * BT, .4)
        for b, g in ((0, 1), (1.75, .55), (2.5, .8)): put(B['kick'], env(KICK, 0, .22, .16), t + b * BT, g * .8); put(B['kick'], KSUB, t + b * BT, g * .22)
        for b in (1, 3): put(B['snap'], SNAPR, t + b * BT, hu(.5), .12); put(B['snap'], SNAP, t + b * BT - .003, hu(.28), -.2)
        for b in np.arange(0, 4, .5): put(B['snap'], filt(SHK, 'highpass', 3500), t + b * BT + (.012 if b % 1 else 0), hu(.045, .3) * (1.3 if b % 1 else .7), -.35)
    for b, i, o in ARP:
        if bar == 0 or (bar == 5 and b > 3): continue
        put(B['mar'], MAR(ch[i] + o, .7, .5), t + b * BT + (.01 if (b * 2) % 1 else 0), hu(.34 if full else .19), .35 if (b * 4) % 2 else -.3)
for t in (T['ring1'] + .02, T['ring2']):                              # the phone is ringing: three notes on a marimba, twice
    for k in (0, 1):
        for i, m in enumerate((74, 78, 81)): put(B['tap'], MAR(m, .3, .3), t + k * .36 + i * .09, .62 - k * .12, (-.2, 0, .2)[i])

# ------------------------------------------------ the pops, taps and drops
POP, POPL, POPS, PLOP, WD, UID, BUB = s('sfx__clean-mouth-pop.wav'), s('low-bubble-pop.wav'), s('short-pop.wav'), s('sfx__plop-2.wav'), s('waterdrop-ui-click.wav'), s('soft-ui-tap.wav'), s('sfx__bubble-1.wav'); KEY, TICK = s('soft-keyboard-click.wav'), s('tick_001.wav'); WH, SW, SUB, RC, AIR = s('quick-air-whoosh.wav'), s('fast-cloth-swish.wav'), s('muffled-sub-drop.wav'), s('reverse-cymbal-crash.wav', False), s('sfx__air-whoosh.wav')
soft = lambda x, f=5200, h=150: filt(filt(x, 'lowpass', f), 'highpass', h)
def edge(x): x = x.copy(); n = min(len(x) // 2, 72); w = np.linspace(0, 1, n)[:, None]; x[:n] *= w; x[-n:] *= w[::-1]; return x  # no clicks at either end
def tap(x, t, g=.5, st=0, pan=0, f=5200): put(B['tap'], edge(soft(pitch(x, st), f)), t, g, pan)
def sub(t, g=.6, f=170, d=1.6): put(B['fx'], filt(SUB, 'lowpass', f)[:int(d * SR)], t - .08, g)
def rise(t, d, g): r = filt(RC, 'highpass', 500); n = int(d * SR); put(B['fx'], r[-n:] * np.linspace(0, 1, n)[:, None] ** 1.8, t - d, g)
def type_(t, n, cps, g=.10):
    for i in range(0, n, 2): tap(KEY, t + i / cps + rng.uniform(-.006, .006), g * rng.uniform(.6, 1.1), rng.uniform(-3, 0), rng.uniform(-.15, .15), 3600)
sub(.1, .5); put(B['fx'], soft(pitch(AIR, -4), 3000, 200), .02, .22); put(B['fx'], soft(pitch(WH, -4), 4200, 200), T['pull'] - .04, .45); tap(POPL, T['pull'] + .30, .5, -5, 0, 2400)
tap(PLOP, T['answer'], 1.0, -1, .15, 3200); tap(WD, T['answer'] + .05, .5, 2, .1); sub(T['answer'], .5)
for a, g, st in ((T['say1'], .55, 0), (T['say2'], .7, 4), (T['say3'], .55, 7)): tap(POPL, a, g, st - 2, -.15 if st != 4 else .15, 3400)
type_(T['say2'] + .06, 44, 52, .07)
rise(T['cal'], .55, .26); sub(T['cal'], .8, 190); tap(PLOP, T['cal'], .9, -5, 0, 2400); put(B['fx'], soft(pitch(WH, -2), 5000, 220), T['cal'] - .05, .30)
SC = [62, 64, 66, 69, 71, 74, 76, 78, 81]
for i in range(35):                                                    # the month arrives a day at a time
    cx, cy = i % 7, i // 7; d = np.hypot(cx - 3, cy - 2) * .055; tap(POPS, T['cal'] + .06 + d + rng.uniform(0, .02), .20, SC[(cx + cy) % 9] - 72, (cx - 3) / 4, 4600)
tap(BUB, T['day'], .55, 2, .1); tap(POP, T['lift'], .7, -3, .1, 3600); put(B['fx'], soft(SW, 4200), T['lift'] - .04, .28); tap(PLOP, T['booked'], .95, 2, .15, 3600); tap(WD, T['booked'] + .06, .5, 7, .2)
rise(T['crm'], .4, .18); sub(T['crm'], .7, 180); put(B['fx'], soft(pitch(WH, -3), 4600, 200), T['crm'] - .06, .34)
for i in range(13): tap(POPL, T['crm'] + .06 + i * .034, .5, SC[i % 9] - 74, -.6 + i * .1, 3200)
tap(POP, T['grab'], .5, -2, -.2, 3600); put(B['fx'], soft(pitch(SW, -3), 3800), T['grab'] + .02, .42); tap(PLOP, T['drop'], 1.05, 0, .2, 3000); tap(WD, T['drop'] + .08, .5, 5, .25)
sub(T['into'], .6, 170); put(B['fx'], soft(pitch(WH, -1), 5000, 220), T['into'] - .05, .30); tap(POPL, T['into'] + .1, .6, -4, 0, 2600)
for i, k in enumerate(('f1', 'f2', 'f3', 'f4')): tap(POP, T[k], .55, (0, 4, 7, 11)[i] - 3, -.1 + i * .07, 4000); type_(T[k] + .02, 20, 74, .06)
tap(PLOP, T['done'], .7, 4, .1, 3600)
rise(T['msg'], .4, .18); sub(T['msg'], .65, 180); tap(BUB, T['msg'] + .02, .9, -5, .25, 3000); put(B['fx'], soft(pitch(SW, -2), 4200), T['msg'] - .04, .34)
tap(POPL, T['b2'], 1.4, 1, -.3, 3400); tap(BUB, T['b3'], 1.1, -1, .3, 3400); type_(T['b3'] + .1, 28, 64, .07); tap(POPL, T['b4'], .95, 6, -.3, 3600); sub(T['dark'], .5)

# ------------------------------------------------ the mix
def room(x, sec, g, lo=350, hi=5200, pre=.012):
    n = int(sec * SR); ir = rng.standard_normal((n, 2)) * np.exp(-np.arange(n) / SR * 6.9 / sec)[:, None]; ir = filt(filt(ir, 'lowpass', hi), 'highpass', lo); ir /= np.sqrt((ir ** 2).sum(0)); p = int(pre * SR); w = np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in (0, 1)], 1); w = np.vstack([np.zeros((p, 2)), w])[:len(x)]; return x + g * w
P = dict(kick=filt(B['kick'], 'highpass', 38) * .42, bass=filt(B['bass'], 'highpass', 42) * .60, held=room(filt(filt(B['held'], 'highpass', 110), 'lowpass', 5600), 3.4, .95, 200, 5200) * 1.05, keys=room(filt(B['keys'], 'highpass', 170), 2.4, .5) * .95, mar=room(filt(B['mar'], 'highpass', 220), 2.6, .6) * .95, snap=room(filt(B['snap'], 'highpass', 300), 1.2, .3) * 2.6)
duck = np.ones(N); L = int(.34 * SR)
for bar in range(2, 6):
    for b in (0, 2.5): i = int((bar * 4 + b) * BT * SR); m = min(L, N - i); duck[i:i + m] = np.minimum(duck[i:i + m], 1 - .34 * (1 - np.linspace(0, 1, L)[:m]) ** 1.6)
for k in ('held', 'keys', 'bass'): P[k] = P[k] * duck[:, None]
print(' '.join(f'{k} {20 * np.log10(np.sqrt((v[8 * SR:12 * SR] ** 2).mean()) + 1e-9):.1f}' for k, v in P.items())); song = sum(P.values())
KS = [(0, 520), (T['answer'] - .05, 560), (T['answer'] + .5, 2400), (T['cal'] - .7, 3600), (T['cal'] - .12, 900), (T['cal'], 17000), (T['dark'], 17000), (LEN, 700)]
fc = np.exp(np.interp(np.arange(0, N, 512) / SR, [k[0] for k in KS], np.log([k[1] for k in KS]))); out = np.zeros_like(song); z1 = np.zeros((1, 2, 2)); z2 = np.zeros((1, 2, 2))
for i, f in enumerate(fc): q = butter(2, f / (SR / 2), 'low', output='sos'); y, z1 = sosfilt(q, song[i * 512:(i + 1) * 512], axis=0, zi=z1); y, z2 = sosfilt(q, y, axis=0, zi=z2); out[i * 512:(i + 1) * 512] = y
t_ = np.arange(N) / SR; vol = np.interp(t_, [0, .3, T['answer'], T['cal'] - .1, T['cal'], T['dark'], LEN - .02], [.6, 1.5, 1.5, 1.25, 1, 1, 0]); end = np.interp(t_, [T['dark'], LEN - .02], [1, 0])
taps = room(B['tap'], 1.5, .22, 500, 6000); m = (out * vol[:, None] * .5 + taps * .92 * end[:, None] + B['fx'] * .6 * end[:, None]); np.savez(OUT + '.parts.npz', song=(out * vol[:, None]).astype(np.float32), taps=taps.astype(np.float32)); m = filt(m, 'highpass', 28); m = np.tanh(m * 1.2) / 1.2
def lufs(x):
    y = filt(filt(x, 'highpass', 60), 'lowpass', 16000); y = y + .45 * filt(x, 'highpass', 1600); b = int(.4 * SR); p = np.array([(y[i:i + b] ** 2).mean(0).sum() for i in range(0, len(y) - b, b // 4)]); l = -.691 + 10 * np.log10(p + 1e-12); k = l > -70; g = -.691 + 10 * np.log10(p[k].mean()) - 10; return -.691 + 10 * np.log10(p[l > g].mean())
m *= 10 ** ((-15.2 - lufs(m)) / 20); pk = np.abs(m)
from scipy.ndimage import maximum_filter1d, uniform_filter1d
g = np.minimum(1, .80 / np.maximum(maximum_filter1d(pk.max(1), 480), 1e-6)); g = uniform_filter1d(g, 480); m *= g[:, None]
sf.write(OUT, m, SR, subtype='PCM_24'); print('peak', np.abs(m).max().round(3), 'loud', round(lufs(m), 2), 'limiter max dB', round(-20 * np.log10(g.min()), 1))
