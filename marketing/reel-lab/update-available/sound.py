"""python sound.py <samples> <vcsl> <out.wav>
The song and every tap in the film, built from real recordings and laid on the film's own clock (clock.js).
A warm house record at 120, in F minor. For the first twelve seconds you hear it through a wall: it's the version you haven't installed. Then the wall goes."""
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
KICK, KSUB = pitch(s('kick-2-A.wav'), -1), s('sdbkit-kick.wav')  # the kick rings at A; a semitone down it's in the tune's key
KTOP = filt(s('x0xproc1-kick.wav'), 'highpass', 900); CLAP, SNAP = s('sdbkit-clap.wav'), s('sfx__finger-snap.wav'); HAT, HATO, SHK = s('x0xproc2-hatclsd.wav'), s('x0xproc1-hatopen.wav'), s('maracas.wav')

# ------------------------------------------------ the tune
CH = [([56, 60, 63, 67], 29), ([56, 60, 63, 65], 37), ([55, 58, 60, 63], 32), ([55, 58, 60, 65], 27)]  # Fm9, Dbmaj9, Abmaj9, Eb6/9: one bar each
RIFF = [(0, 72), (.75, 75), (1.5, 79), (2, 77), (2.75, 75), (3.5, 72)], [(0, 72), (.75, 75), (1.5, 77), (2, 75), (2.75, 72), (3.5, 68)], [(0, 70), (.75, 72), (1.5, 75), (2, 79), (2.75, 75), (3.5, 72)], [(0, 70), (.75, 72), (1.5, 77), (2, 75), (2.75, 74), (3.5, 70)]
STAB = [0, .75, 1.5, 2.5, 3.25]; BASS = [(0, 0, .6), (.75, 0, .35), (1.5, 12, .3), (2.5, 0, .5), (3.25, 7, .3)]
B = {k: np.zeros((N, 2)) for k in ('kick', 'bass', 'stab', 'pad', 'mar', 'top', 'clap', 'fx', 'tap')}
def grid(a, z):  # beats from a to z, with their bar and beat, counted from the drop
    t = a
    while t < z - 1e-6: b = round((t - T['drop']) / BT * 4) / 4; yield t, int(b // 4) % 4, b % 4; t += BT / 4
def play(a, z, **g):
    for t, bar, b in grid(a, z):
        ch, root = CH[bar]; sw = .012 if (b * 4) % 2 else 0; hu = lambda v: v * rng.uniform(.9, 1.06)
        if 'kick' in g and b % 1 == 0: put(B['kick'], env(KICK, 0, .3, .12), t, g['kick']); put(B['kick'], KSUB, t, g['kick'] * .2); put(B['kick'], KTOP, t, g['kick'] * 2.2)
        if 'clap' in g and b in (1, 3): put(B['clap'], CLAP, t, g['clap'], .05); put(B['clap'], SNAP, t - .002, g['clap'] * .5, -.15)
        if 'hat' in g and b % 1 == .5: put(B['top'], HATO, t, hu(g['hat']) * .55, .18)
        if 'shk' in g: put(B['top'], SHK, t + sw, hu(g['shk']) * (1 if b % .5 == 0 else .55), -.3); put(B['top'], HAT, t + sw, hu(g['shk']) * (.22 if b % .5 else .1), .3)
        if 'bass' in g:
            for bb, st, h in BASS:
                if b == bb: put(B['bass'], filt(FM(root + 12 + st, h * BT, .09), 'lowpass', 1100), t, g['bass']); put(B['bass'], filt(MAR(root + 12 + st, .3, .1), 'lowpass', 300), t, g['bass'] * .5)
        if 'stab' in g and b in STAB:
            for i, m in enumerate(ch): put(B['stab'], FM(m, .15 if b != 0 else .28, .16), t + sw, hu(g['stab']) * .3, (-.4, .15, -.1, .4)[i])
        if 'pad' in g and b == 0:
            for i, m in enumerate(ch + [root + 24]): put(B['pad'], PNO(m, 1.75, .3), t + i * .008, g['pad'] * .3, (-.3, .3, -.15, .2, 0)[i])
        if 'mar' in g:
            for bb, m in RIFF[bar]:
                if b == bb: put(B['mar'], MAR(m, .5, .3), t + sw, hu(g['mar']), .22 if bb % 1 else -.12)
D = T['drop']
play(0, 8, kick=.9, bass=.9, stab=.8, clap=.35, mar=.3); play(T['go'], T['stuck'], kick=.9, bass=.9, stab=1, clap=.4, shk=.1, mar=.4)
play(D, 14, kick=1, bass=1, stab=1, clap=.5); play(14, T['dive2'] - .25, kick=1, bass=1, stab=.85, clap=.5, shk=.13, hat=.2)
play(18, 22, kick=1, bass=1, stab=.6, clap=.5, shk=.13, hat=.22, mar=.5); play(22, 25.5, kick=1, bass=1, stab=.85, clap=.55, shk=.15, hat=.26, mar=.55, pad=.4)
play(26, 28, bass=.55, mar=.32, pad=.55, shk=.08); play(28, 29.5, kick=1, bass=1, stab=.9, clap=.55, shk=.15, hat=.26, mar=.55, pad=.4)
play(30, 31, pad=.8); play(31, 32, pad=0, mar=.55, shk=.1)
W = [T[f'w{i}'] for i in range(1, 8)]
play(32, 34, kick=1, bass=1, stab=.8, clap=.5, mar=.45); play(34, 38, kick=1, bass=1, stab=.95, clap=.55, shk=.15, mar=.55, pad=.3); play(38, 40, kick=1.05, bass=1.05, stab=1, clap=.6, shk=.17, hat=.3, mar=.6, pad=.55)
play(44, 46, pad=1, mar=.4); play(46, 48, kick=.8, bass=.85, pad=.8, mar=.5, shk=.12, stab=.55)
def chord(t, ms, inst, g, sp=.0, h=2.4, r=1.6):
    for i, m in enumerate(ms): put(B['pad'], inst(m, h, r), t + i * sp, g * .34, (-.35, .3, -.1, .2, 0, .3)[i % 6])
chord(T['uptodate'], [44, 56, 60, 63, 67], PNO, 1.0, .022, 1.2, .5); chord(T['fornow'], [29, 41], PNO, 1.15, 0, 1.0, .5)
chord(48, [32, 44, 55, 58, 60, 63], PNO, 1.25, .012, .9, 1.1); chord(48, [56, 63, 67, 72], MAR, .9, .06, 1, .8); put(B['kick'], KICK, 48, .8)

# ------------------------------------------------ the taps, pops and drops: every one belongs to something you can see
POP, POPL, POPS, PLOP, WD, UID = s('sfx__clean-mouth-pop.wav'), s('low-bubble-pop.wav'), s('short-pop.wav'), s('sfx__plop-2.wav'), s('waterdrop-ui-click.wav'), s('soft-ui-tap.wav'); CLK, KEY, TICK = s('mouse-click-crisp.wav'), s('soft-keyboard-click.wav'), s('tick_001.wav'); WH, SW, SUB, RC = s('quick-air-whoosh.wav'), s('fast-cloth-swish.wav'), s('muffled-sub-drop.wav'), s('reverse-cymbal-crash.wav', False); BUB = s('bubble-pop-ui-tap.wav')
soft = lambda x, f=5200, h=150: filt(filt(x, 'lowpass', f), 'highpass', h)
CK = 2.1  # a click is thin: it needs more level than a pop to be heard
def tap(x, t, g=.5, st=0, pan=0, f=5200): put(B['tap'], soft(pitch(x, st), f), t, g, pan)
for i in range(1, 8): tap(POPL, T[f'n{i}'], .75, i * .9 - 2, 0, 3200); tap(UID, T[f'n{i}'] + .01, .5, i * .9, 0, 2600); tap(CLK, T[f'later{i}'], .32 * CK, 0, .1, 6500)
for i in range(1, 5): tap(BUB, T[f'rival{i}'], .5, -5 + i * 2, -.2 + i * .1, 3600); tap(SW, T[f'rival{i}'] - .05, .2, -4)
tap(POPL, T['behind'], .95, -4, 0, 2600); put(B['fx'], filt(SUB, 'lowpass', 160)[:int(1.4 * SR)], T['behind'] - .08, .42); tap(TICK, T['doubt'], .25, -3); tap(CLK, T['go'], .42 * CK, 0, 0, 7000); tap(PLOP, T['go'] + .06, .6, -2)
for a in (.35, .60, .72, .84, 1.0, 1.25): tap(SW, T['go'] + a - .16, .2, -3 + a * 3, rng.uniform(-.4, .4)); tap(POPS, T['go'] + a, .55, -5 + a * 7)
for k in range(4): tap(TICK, T['stuck'] + .06 + k * .25, .3 - .03 * k, k * .5)
r = filt(RC, 'highpass', 300); put(B['fx'], r[-int(.72 * SR):] * np.linspace(0, 1, int(.72 * SR))[:, None] ** 1.5, D - .72 - .02, .34)
put(B['fx'], filt(SUB, 'lowpass', 190)[:int(1.8 * SR)], D - .09, .75); tap(POPL, D, .9, -5, 0, 2400); put(B['fx'], soft(WH, 6000), D - .03, .3)
for i in range(13): tap(TICK, D + .22 + i * .04, .1, i * .4, -.3 + i * .05, 6000)
for t in ('dive1', 'dive2', 'dive3', 'dive4', 'one', 'all'): put(B['fx'], soft(pitch(WH, -3), 4200, 220), T[t] - .1, .26)
tap(POPL, D + .95, .5, 0)
for i, k in enumerate(('f1', 'f2', 'f3', 'f4', 'f5')): tap(POP, T[k], .5, (0, 3, 7, 10, 12)[i], -.1 + .05 * i, 4200); tap(UID, T[k], .3, (0, 3, 7, 10, 12)[i])
n = int((T['press'] - .15 - T['draft']) / .062)
for i in range(n): tap(KEY, T['draft'] + i * .062 + rng.uniform(-.008, .008), .11 * rng.uniform(.6, 1.1), rng.uniform(-2, 1), rng.uniform(-.15, .15), 3800)
tap(CLK, T['send'], .4 * CK, 0, .15, 7000); tap(SW, T['send'] + .02, .3, 0, .2); tap(POP, T['send'] + .06, .55, 5); tap(POPL, T['reply'], .75, 2, -.2, 3200); tap(WD, T['reply'] + .3, .42, 0, .1)
tap(BUB, T['move'] - .2, .35, -3); tap(SW, T['move'], .28, -2, .1); tap(PLOP, T['move'] + .28, .7, -3, .15, 3000); tap(WD, T['step'], .45, 3, .15); tap(TICK, T['step'] + .25, .22)
tap(POPL, T['dive4'], .6, -2)
for i in range(28): tap(KEY, T['ask'] + i / 46, .15 * rng.uniform(.6, 1.1), rng.uniform(-2, 1), rng.uniform(-.15, .15), 3800)
tap(PLOP, T['answer'], .7, 0, 0, 3200); [tap(POP, T['answer'] + a, .42, st) for a, st in ((.56, 3), (.81, 7), (1.06, 10))]
tap(POPL, T['one'], .5, -3); tap(BUB, T['more'], .45, 0)
for i, w in enumerate(W): tap(POPL, w, 1.05, (0, 2, 3, 5, 7, 8, 10)[i] - 4, 0, 3000); tap(POP, w + .1, .4, (0, 2, 3, 5, 7, 8, 10)[i], .1); put(B['fx'], soft(SW, 4000), w - .07, .16)
for i in range(7): tap(POPS, T['all'] + .06 + i * .03, .3, i * 1.5 - 4, -.4 + i * .13)
for k in (0, 1, 2):
    for i in range(7): tap(BUB, T['all'] + .5 + k * .5 + (i * 3 % 7) * .035 + .28, .17, (0, 3, 7, 10, 12, 15, 19)[i] - 6, -.4 + i * .13)
r2 = filt(RC, 'highpass', 400); put(B['fx'], r2[-int(.4 * SR):] * np.linspace(0, 1, int(.4 * SR))[:, None] ** 1.4, T['shut'] - .06, .2); tap(PLOP, T['shut'] + .32, .85, -5, 0, 2400); tap(POPL, T['uptodate'] + .04, .7, 0, 0, 3000); tap(WD, T['uptodate'] + .1, .35, 5); tap(TICK, T['fornow'], .3, -4); tap(CLK, T['ok'], .38 * CK, 0, .1, 6500); tap(PLOP, T['ok'] + .06, .5, -2)
tap(POPL, T['logo'], .85, -4, 0, 2600); put(B['fx'], filt(SUB, 'lowpass', 150)[:int(1.8 * SR)], T['logo'] - .08, .5)
for i, a in enumerate((.08, .16, .24)): tap(BUB, T['logo'] + a, .3, (0, 4, 7)[i], (-.3, .3, 0)[i])
tap(PLOP, T['logo'] + .78, .5, 2); tap(POPL, T['cta'], .7, 0, 0, 3400); tap(POP, T['cta'] + .03, .35, 7)

# ------------------------------------------------ the mix
duck = np.ones(N); L = int(.30 * SR); shp = 1 - .62 * (1 - np.linspace(0, 1, L)) ** 1.7
kt = [t for a, z in ((0, 8), (T['go'], T['stuck']), (D, 25.5), (28, 29.5), (32, 40), (46, 48)) for t in np.arange(a, z - .01, .5)]
for t in kt: i = int(t * SR); m = min(L, N - i); duck[i:i + m] = np.minimum(duck[i:i + m], shp[:m])
duck = duck[:, None]
def room(x, sec, g, lo=350, hi=5200):  # a small room, for the notes only
    n = int(sec * SR); ir = rng.standard_normal((n, 2)) * np.exp(-np.arange(n) / SR * 6.9 / sec)[:, None]; ir = filt(filt(ir, 'lowpass', hi), 'highpass', lo); ir /= np.sqrt((ir ** 2).sum(0)); return x + g * np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in (0, 1)], 1)
stab = room(filt(B['stab'], 'highpass', 170), 1.1, .26); mar = room(filt(B['mar'], 'highpass', 200), 1.4, .32); pad = room(filt(B['pad'], 'highpass', 60), 1.8, .3); clap = room(filt(B['clap'], 'highpass', 220), .7, .2)
parts = dict(kick=filt(B['kick'], 'highpass', 38) * .40, bass=filt(B['bass'], 'highpass', 45) * .40 * duck, stab=stab * 1.25 * (duck * .8 + .2), pad=pad * 1.5 * (duck * .6 + .4), mar=mar * .85 * (duck * .5 + .5), clap=clap * .95, top=filt(B['top'], 'highpass', 2500) * 1.5)
print(' '.join(f'{k} {20 * np.log10(np.sqrt((v[18 * SR:22 * SR] ** 2).mean()) + 1e-9):.1f}' for k, v in parts.items())); song = sum(parts.values())
# the wall: a low-pass whose height follows the story
def line(ks): return np.exp(np.interp(np.arange(0, N, 512) / SR, [k[0] for k in ks], np.log([k[1] for k in ks])))
K = [(0, 620)]
for i in range(1, 8): a, z = T[f'n{i}'], T[f'later{i}']; K += [(a, 620), (min(a + .18, z - .03), 900 + 130 * i), (z, 900 + 130 * i), (z + .06, 620)]
K += [(6.4, 560), (8, 420), (T['go'], 420), (T['go'] + .1, 700), (T['stuck'] - .05, 3800), (D - .02, 3800), (D, 19000), (25.5, 19000), (25.56, 1700), (27, 2400), (27.9, 9000), (28, 19000), (30, 19000), (30.05, 1800), (31, 2400), (31.95, 6000), (32, 19000), (39.86, 19000), (40, 500), (40.4, 400), (40.45, 6500), (44, 7000), (45.8, 16000), (LEN, 16000)]
fc = np.minimum(line(K), 19500); out = np.zeros_like(song); z1 = np.zeros((2, 2)); z2 = np.zeros((2, 2)); sos = None
for i, f in enumerate(fc):  # two gentle poles in series, coefficients moving every 512 samples, state carried over
    q = butter(2, f / (SR / 2), 'low', output='sos'); seg_ = song[i * 512:(i + 1) * 512]
    y, z1n = sosfilt(q, seg_, axis=0, zi=z1[None]); y, z2n = sosfilt(q, y, axis=0, zi=z2[None]); z1, z2 = z1n[0], z2n[0]; out[i * 512:(i + 1) * 512] = y
t_ = np.arange(N) / SR; cut = np.ones(N)
def gate(a, z, d=.012): cut[(t_ >= a) & (t_ < z)] = 0; m = (t_ >= a - d) & (t_ < a); cut[m] *= np.linspace(1, 0, m.sum())
gate(T['stuck'], D - .004); gate(29.75, 30 - .004); gate(40.12, 40.48); gate(T['fornow'] - .05, T['fornow'] - .006); vol = np.interp(t_, [0, 6.4, 8, T['go'], 11, D, 25.5, 25.6, 27.9, 28, 29.7, 29.9, 31, 31.9, 32, 40, 40.4, 43.9, 44, 45.9, 46, LEN - 1.1, LEN - .02], [1.25, 1.25, .9, 1, 1.15, 1, 1, 1.35, 1.35, 1, 1, 1.5, 1.5, 1.2, 1.04, 1.04, 1.1, 1.3, .95, 1.1, 1.02, 1.02, 0])
out *= (cut * vol)[:, None]
if '--stems' in sys.argv: np.savez(OUT + '.stems.npz', **{k: v[12 * SR:20 * SR].astype(np.float32) for k, v in parts.items()})
np.save(OUT + '.song.npy', out.astype(np.float32)); np.save(OUT + '.tap.npy', (B['tap'] + B['fx']).astype(np.float32))
up = np.interp(t_, [0, D, D + .4, 25.5, 25.6, 28, 28.1, 40, 40.1, 43.9, 44], [1, 1, 1.5, 1.5, 1.05, 1.05, 1.5, 1.6, 1, 1, 1.5])[:, None]  # the pops ride over the music, so they come up when it does
m = out * .5 + B['tap'] * .5 * up + B['fx'] * .62; m = filt(m, 'highpass', 28); m = np.tanh(m * 1.25) / 1.25
def lufs(x):
    y = filt(filt(x, 'highpass', 60), 'lowpass', 16000); y = y + .45 * filt(x, 'highpass', 1600); b = int(.4 * SR); p = np.array([(y[i:i + b] ** 2).mean(0).sum() for i in range(0, len(y) - b, b // 4)]); l = -.691 + 10 * np.log10(p + 1e-12); k = l > -70; g = -.691 + 10 * np.log10(p[k].mean()) - 10; return -.691 + 10 * np.log10(p[l > g].mean())
m *= 10 ** ((-14.6 - lufs(m)) / 20); pk = np.abs(m); 
from scipy.ndimage import maximum_filter1d, uniform_filter1d
g = np.minimum(1, .80 / np.maximum(maximum_filter1d(pk.max(1), 480), 1e-6)); g = uniform_filter1d(g, 480); m *= g[:, None]
sf.write(OUT, m, SR, subtype='PCM_24'); print('peak', np.abs(m).max().round(3), 'loud', round(lufs(m), 2), 'limiter max dB', round(-20 * np.log10(g.min()), 1))
