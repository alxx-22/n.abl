"""python -I sound.py <drum samples> <vcsl> <effects> <out.wav> [folder for each effect on its own]
The film is made of glass, so the music is too: wine glasses played by rubbing the rim, a concert harp for the tune, and a piano with its hammer taken off underneath. D major, 96 a minute.
The effects: every one is a different recording of a real thing, and none is used twice. Each one is what's happening: a rubber stamp when you approve it, a knock when somebody answers, a golf ball in the hole when the meeting is booked.
No two scenes share a material either. The first go had nine bits of paper, six clicks and six rattles, all different recordings, and it still sounded like one key.
If a move has nothing to say, it's silent.
Where each recording comes from is in sounds.md. ../ear.py checks that no two sound alike."""
import sys, os, re, glob, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, resample_poly, fftconvolve
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from fractions import Fraction
SMP, VC, FX, OUT = sys.argv[1:5]; EACH = sys.argv[5] if len(sys.argv) > 5 else None; SR = 48000
src = open(os.path.dirname(os.path.abspath(__file__)) + '/clock.js').read(); LEN = float(re.search(r'LEN = ([\d.]+)', src)[1]); T = {k: float(v) for k, v in re.findall(r'(\w+): ([\d.]+)', src)}; N = int(LEN * SR); BT = .625
rng = np.random.default_rng(4); hu = lambda v, d=.1: v * rng.uniform(1 - d, 1 + d)
def load(p, trim=True):
    x, r = sf.read(p, always_2d=True); x = x[:, :2] if x.shape[1] > 1 else np.repeat(x, 2, 1)
    if r != SR: f = Fraction(SR, r); x = resample_poly(x, f.numerator, f.denominator, axis=0)
    if trim: e = np.abs(x).max(1); x = x[max(0, np.argmax(e > e.max() * .02) - 48):]
    return x / (np.abs(x).max() + 1e-9)
def smp(key): m = sorted(f for f in os.listdir(SMP) if f.endswith(key)); return load(SMP + '/' + m[0])
def filt(x, kind, f, o=2): return sosfilt(butter(o, np.asarray(f) / (SR / 2), kind, output='sos'), x, axis=0)
def pitch(x, st):
    if abs(st) < .01: return x
    r = 2 ** (st / 12); n = int(len(x) / r) - 1; i = np.arange(n) * r; j = np.minimum(i.astype(int), len(x) - 2); f = (i - j)[:, None]; return x[j] * (1 - f) + x[j + 1] * f
def env(x, a=.002, hold=None, rel=.1):
    if hold is not None: x = x[:int((hold + rel) * SR)]
    x = x.copy(); k = min(len(x) // 2, max(48, int(a * SR))); x[:k] *= (.5 - .5 * np.cos(np.linspace(0, np.pi, k)))[:, None]; r = min(len(x) // 2, max(240, int(rel * SR))); x[-r:] *= (.5 + .5 * np.cos(np.linspace(0, np.pi, r)))[:, None]; return x
def put(b, x, t, g=1., pan=0.):
    i = int(round(t * SR))
    if i < 0: x = x[-i:]; i = 0
    n = min(len(x), len(b) - i)
    if n > 0: b[i:i + n] += x[:n] * g * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 1.414

# ------------------------------------------------ the instruments. What note is in each file is measured, not taken from its name
NM = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}
def f0(x, a=.06, b=.86):
    y = x[int(a * SR):int(b * SR)].mean(1); n = SR * 3; S = np.abs(np.fft.rfft(y * np.hanning(len(y)), n)); F = np.fft.rfftfreq(n, 1 / SR); k = (F > 25) & (F < 2600); return F[k][S[k].argmax()]
class Inst:
    def __init__(self, d, rx, up=12):                                   # up: how far above its name it really sounds
        self.n = {}
        for f in sorted(glob.glob(VC + '/' + d + '/*.wav')):
            m = re.search(rx, os.path.basename(f))
            if m: nom = NM[m[1]] + 12 * int(m[2]) + up; x = load(f); q = 69 + 12 * np.log2(f0(x) / 440); d_ = (q - nom + 6) % 12 - 6; self.n[nom] = (x, nom + (d_ if abs(d_) < 1 else 0))
    def __call__(self, m, hold=.4, rel=.25, a=.002, off=0): k = min(self.n, key=lambda k: abs(k - m)); x, q = self.n[k]; return env(pitch(x[int(off * SR):], m - q), a, hold, rel)
HARP = Inst('Chordophones/Composite Chordophones/Concert Harp', r'KSHarp_([A-G]#?)(\d)_m'); GLASS = Inst('Idiophones/Friction Idiophones/Wine Glasses/Sustains/Slow', r'_([A-G]#?)(\d)_', 24)
FM = Inst('Electrophones/TX81Z/FM Piano', r'FMPiano_([A-G]#?)(-?\d)_vl2'); FMs = Inst('Electrophones/TX81Z/FM Piano', r'FMPiano_([A-G]#?)(-?\d)_vl1'); PNO = Inst('Chordophones/Zithers/Upright Piano, Knight/Sustains', r'Player_vl1_rr1_([A-G]#?)(-?\d)')
KICK, KSUB = smp('kick-2-A.wav'), smp('sdbkit-kick.wav'); CJ = {k: load(f'{VC}/Idiophones/Struck Idiophones/Cajon/Cajon_{k}.wav') for k in ('hit1_mp_rr1', 'hit1_mp_rr2', 'hit3_p_rr1', 'hit3_p_rr2', 'hit2_pp_rr1', 'hit2_pp_rr2')}
# ------------------------------------------------ the song. Beats, chord, bass
G9, E9, D9, B9, AS, DA = [59, 62, 66, 69], [59, 62, 66, 67], [57, 61, 64, 66], [57, 61, 62, 66], [57, 62, 64, 69], [57, 62, 64, 66]
CH = [(0, 4, G9, 43), (4, 10, E9, 40), (10, 14, D9, 38), (14, 18, B9, 35), (18, 22, G9, 43), (22, 26, E9, 40), (26, 28, AS, 45), (28, 32, D9, 42), (32, 34, G9, 43), (34, 38, D9, 38), (38, 40, B9, 35), (40, 44, G9, 43), (44, 46, E9, 40), (46, 48, G9, 43), (48, 50, AS, 45), (50, 55.5, DA, 38)]
TUNE = [(1.5, 78), (2.5, 81), (3.25, 76), (4.5, 71), (5, 74), (7, 79), (7.5, 78), (8.5, 74), (10.5, 69), (11, 73), (11.75, 76), (13, 78), (14.5, 71), (15, 74), (16.25, 81), (17.25, 78), (18.5, 74), (19, 79), (20.5, 78), (21.25, 74), (22.5, 71), (23.5, 79), (24, 78), (26.5, 76), (27.25, 74), (28.5, 73), (29, 78), (29.5, 81), (30.75, 78), (32.5, 83), (33, 81), (33.5, 78), (34.5, 78), (35, 81), (36.75, 85), (37.25, 86), (38.5, 78), (40.5, 79), (41, 83), (41.75, 81), (43, 78), (44.5, 74), (45, 78), (46.5, 79), (47, 83), (48.5, 81), (49, 83), (49.5, 85)]
B = {k: np.zeros((N, 2)) for k in ('kick', 'bass', 'held', 'glass', 'harp', 'keys', 'hand')}
for a, b, ch, root in CH:
    t, L = a * BT, (b - a) * BT; full = 18 <= a < 38 or 40 <= a < 50; last = a == 50
    for i, m in enumerate(ch + [root + 12]):
        for k, (g, d) in enumerate(((1, 0), (.6, .09))): put(B['held'], PNO(m, L + (.0 if last else .15), 1.3 if last else .5, .42), max(0, t - .16) + d, g * .34 * (.8 if i == 4 else 1), (-.5, .45, -.25, .3, 0)[i] * (1 if k else -1))
    for i, m in enumerate((ch[1] + 12, ch[3] + 12)): put(B['glass'], GLASS(m if m > 74 else m + 12, L + .1, .9, .5, .9 + i * .7), max(0, t - .22), .30, (-.55, .55)[i])
    for i, m in enumerate(ch): put(B['keys'], FMs(m, min(L, 2.2), .8), t + i * .016, hu(.30), (-.3, .2, -.1, .3)[i])
    if full:
        for r in np.arange(2.5, b - a, 4):
            for i, m in enumerate(ch): put(B['keys'], FMs(m, .34, .3), t + r * BT + i * .006, hu(.17), (-.3, .2, -.1, .3)[i])
    if a >= 4 and not last:
        for r in np.arange(0, b - a, 2):
            put(B['bass'], filt(FM(root, 1.05 if r % 4 == 0 else .6, .2), 'lowpass', 620), t + r * BT, .62 if r % 4 == 0 else .42)
            if a >= 14 and a != 38: put(B['kick'], env(KICK, 0, .22, .16), t + r * BT, .75 if r % 4 == 0 else .5); put(B['kick'], KSUB, t + r * BT, .2)
            if full: put(B['hand'], CJ[f'hit3_p_rr{1 + int(r / 2) % 2}'], t + (r + 1) * BT, hu(.42), .15); put(B['hand'], CJ[f'hit2_pp_rr{1 + int(r / 2) % 2}'], t + (r + 1.75) * BT + .012, hu(.22), -.25)
    if last: put(B['bass'], filt(FM(root, 2.2, .9), 'lowpass', 500), t, .6)
for b, m in TUNE: put(B['harp'], HARP(m, 1.6, .9), b * BT + (.012 if b % 1 else 0), hu(.62 if b >= 18 else .5), .3 if m % 2 else -.25)
for i, m in enumerate((50, 57, 62, 66, 69, 74, 78, 81)): put(B['harp'], HARP(m, 2.4, 1), 50 * BT + i * .045, .58, -.4 + i * .11)
put(B['harp'], HARP(86, 2, 1), T['url'], .42, .1)

# ------------------------------------------------ the effects
CUES = {}
def cue(name, rec, a, b, t, g=1., pan=0., st=0., lp=8500, hp=110, at=.002, rel=.12):
    """name: what it is on screen. rec: the recording. a to b: the part of it used. g: how loud, all measured the same way first"""
    f = glob.glob(f'{FX}/{rec}.wav') or [SMP + '/' + x for x in os.listdir(SMP) if x.endswith(rec + '.wav')]; x = load(f[0], False)[int(a * SR):int(b * SR)]
    x = env(filt(filt(pitch(x, st), 'lowpass', lp), 'highpass', hp), at, None, rel); w = max(960, int(.05 * SR)); p = np.sqrt(max(0, uniform_filter1d((filt(x, 'highpass', 300) ** 2).mean(1), w).max())); x = x * .10 / (p + 1e-6); pk = np.abs(x).max(); x *= min(1, .62 / pk)
    assert name not in CUES and all(rec != c[4] or a != c[5] for c in CUES.values()), name; CUES[name] = (x, t, g, pan, rec, a)
def low(t, g, f=150, d=1.3, st=0): x = filt(pitch(smp('muffled-sub-drop.wav'), st), 'lowpass', f)[:int(d * SR)]; put(SUB, env(x, .01, None, .4), t - .08, g)
SUB = np.zeros((N, 2)); S_ = lambda k: T[k]
# the steps, lit one after another
cue('light runs down the steps', 'swell-498468', .22, 1.9, .0, .38, 0, -11.3, 1800, 120, .5, 1.1); cue('pull back', 'soundkit__sfx__quick-air-whoosh', 0, 2, S_('pull') - .06, .55, 0, -5, 3600, 120, .05, .3); low(.05, .55)
# finding people
cue('the steps break into a crowd', 'crowd-816968', .27, 1.15, S_('find') + .03, .75, -.1, -2, 6500, 200); cue('looking through them', 'lens-236812', .3, 1.75, S_('sweep') - .1, .16, 0, -5, 3800, 300, .3, .35); low(S_('find'), .5)
cue('found one', 'found-573160', 0, 1.8, S_('f1'), .62, -.45, -3.2, 7000, 300, .001, .9); cue('found another', 'found-521332', 0, 1.0, S_('f2'), .75, .1, 0, 7000, 200, .001, .5); cue('and another', 'found-178177', 0, 1.6, S_('f3'), .75, .5, 1.4, 7000, 300, .001, .7)
low(S_('grow'), .5, 130); cue('good fit: a brick clicks on', 'lego-670000', 0, .17, S_('grow') + .66, .75, -.3, -3, 6000, 120)
# saying hello
cue('writing it', 'pencil-371026', .56, 1.16, S_('write'), .40, -.1, 0, 8000, 300, .02, .08); cue('you approve it', 'stamp-470710', .485, .95, S_('ok'), 1.0, -.2, -2, 6500, 60); cue('off it goes', 'send-523230', .02, .6, S_('send') + .02, .62, .3, 3, 7000, 200, .01, .2)
cue('somebody answers', 'knock-351144', .055, .62, S_('reply') - .02, .85, -.3, 1, 5200, 80)
# who's keen
cue('sorting them', 'fan-569069', .05, 1.05, S_('sort') + .0, .85, 0, 0, 6000, 200, .01, .15); low(S_('sort') + .48, .5, 170, .7)
# the meeting
cue('the week opens like a blind', 'blind-383404', .24, .86, S_('meet') + .04, .62, 0, -2, 6000, 150, .02, .15); cue('it drops in the hole', 'golf-512505', .905, 1.78, S_('slot') + .085, .95, .25, 0, 7000, 90, .001, .2); low(S_('slot') + .08, .55, 170, .8)
# the call
cue('psst', 'psst-377744', .50, .90, S_('hint') - .02, .75, .25, 0, 6500, 300, .01, .08)
# following up
cue('Friday: a can', 'can-240218', .12, .72, S_('follow') + .10, .80, -.15, -1, 6500, 90); cue('Monday: a coffee cup', 'cup-568758', .11, .68, S_('day2') + .08, .95, .15, 0, 7000, 120, .001, .2); cue('Wednesday: a high five', 'clap-425682', 1.13, 1.62, S_('day3') + .10, 1.0, 0, 0, 6500, 120)
# the CRM
cue('and across', 'run-581138', 2.78, 3.42, S_('grab') + .06, .55, .1, 0, 5500, 150, .08, .15); cue('won: cheers', 'clink-673315', .278, 1.78, S_('won') + .06, .85, .3, -1.4, 5200, 250, .001, .8); low(S_('won') + .05, .5)
# the one who went quiet
cue('one light goes out', 'down-159399', 0, .92, S_('quiet'), .5, .15, -1.4, 2600, 70, .01, .4); cue('and comes back on', 'match-423811', .015, 1.3, S_('lit') - .015, .95, 0, 0, 9000, 120, .001, .5); low(S_('lit'), .55, 170)
cue('asking', 'soundkit__sfx__low-bubble-pop', 0, .5, S_('ask'), .8, .3, -2, 4500, 80); cue('and back through the door', 'bell-879804', 0, 1.55, S_('laugh') + .01, .95, -.3, 0, 7000, 200, .001, .7)
# any step, every step
cue('any step: a switch', 'switch-547515', .235, .60, S_('any1') - .005, .95, -.2, -2, 7500, 80); cue('any step: a pull cord', 'chain-541762', .305, .85, S_('any2') - .005, .72, .2, 0, 7500, 150); cue('any step: a strip light', 'neon-881763', 0, 1.1, S_('any3') - .005, .80, 0, 0, 6500, 90, .002, .35)
cue('every step: the big one', 'breaker-131599', .305, 1.7, S_('every') - .01, .9, 0, -1, 5000, 60, .001, .8); low(S_('every'), .6, 190, 1.4)
# home
cue('drawn together', 'soundkit__sfx__reverse-reverbed-breath-whoosh', 0, 3, S_('gather') - .55, .45, 0, 0, 5000, 200, .2, .1)
cue('the leaves open', 'leaves-540278', 0, .85, S_('logo') + .02, .6, 0, -4, 5200, 250, .02, .35); cue('home', 'swell-447799', .80, 3.3, S_('logo') + .12, .5, 0, -.2, 6000, 300, .35, 1.4); low(S_('logo'), .55, 150, 1.6)

# ------------------------------------------------ the mix
def room(x, sec, g, lo=350, hi=5200, pre=.012):
    n = int(sec * SR); ir = rng.standard_normal((n, 2)) * np.exp(-np.arange(n) / SR * 6.9 / sec)[:, None]; ir = filt(filt(ir, 'lowpass', hi), 'highpass', lo); ir /= np.sqrt((ir ** 2).sum(0)); p = int(pre * SR); w = np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in (0, 1)], 1); w = np.vstack([np.zeros((p, 2)), w])[:len(x)]; return x + g * w
P = dict(kick=filt(B['kick'], 'highpass', 38) * .40, bass=filt(B['bass'], 'highpass', 42) * .62, held=room(filt(filt(B['held'], 'highpass', 165), 'lowpass', 5200), 3.4, .95, 200, 5000) * 1.0, glass=room(filt(filt(B['glass'], 'highpass', 400), 'lowpass', 6500), 3.2, .8) * .50, harp=room(filt(B['harp'], 'highpass', 150), 2.8, .55) * .95, keys=room(filt(B['keys'], 'highpass', 230), 2.4, .5) * .80, hand=room(filt(filt(B['hand'], 'highpass', 120), 'lowpass', 6000), 1.2, .3) * 2.4)
print(' '.join(f'{k} {20 * np.log10(np.sqrt((v[12 * SR:22 * SR] ** 2).mean()) + 1e-9):.1f}' for k, v in P.items())); song = sum(P.values()); tt = np.arange(N) / SR
# muffled at the start, muffled again while you're on the call, and right down when somebody goes quiet
KS = [(0, 520), (1.9, 620), (T['find'], 2600), (T['hello'], 5200), (T['keen'], 17000), (T['call'] - .1, 17000), (T['call'] + .35, 1500), (T['hint'], 1700), (T['follow'] - .5, 2600), (T['follow'], 17000), (T['quiet'], 17000), (T['quiet'] + .35, 420), (T['lit'] - .02, 420), (T['lit'] + .03, 17000), (LEN, 17000)]
fc = np.exp(np.interp(np.arange(0, N, 512) / SR, [k[0] for k in KS], np.log([k[1] for k in KS]))); out = np.zeros_like(song); z1 = np.zeros((1, 2, 2)); z2 = np.zeros((1, 2, 2))
for i, f in enumerate(fc): q = butter(2, f / (SR / 2), 'low', output='sos'); y, z1 = sosfilt(q, song[i * 512:(i + 1) * 512], axis=0, zi=z1); y, z2 = sosfilt(q, y, axis=0, zi=z2); out[i * 512:(i + 1) * 512] = y
vol = np.interp(tt, [0, .25, T['find'], T['call'], T['call'] + .4, T['follow'], T['quiet'], T['quiet'] + .35, T['lit'], T['lit'] + .05, T['steps'], T['every'], T['logo'], LEN - .9, LEN - .03], [.7, 1.45, 1.15, 1, 1.3, 1, 1, .9, .9, 1.02, 1.0, 1.12, 1.05, .8, 0]); end = np.interp(tt, [LEN - .8, LEN - .03], [1, 0])
duck = np.ones(N)
for k, d in (('won', .7), ('lit', .75), ('every', .72), ('any1', .82), ('any2', .82), ('any3', .82), ('reply', .84), ('ok', .84), ('slot', .84), ('day3', .78)): i = int(T[k] * SR); L = int(.42 * SR); duck[i:i + L] = np.minimum(duck[i:i + L], 1 - (1 - d) * (1 - np.linspace(0, 1, L)) ** 1.4)
music = out * (vol * duck)[:, None] * .5; fx = np.zeros((N, 2)); lv = lambda v: 20 * np.log10(np.sqrt((v ** 2).mean()) + 1e-5); mb = filt(filt(music, 'highpass', 300), 'lowpass', 6000)
for x, t, g, pan, *_ in CUES.values():                                  # each one is set against the music playing at that moment: g of 1 is 6 dB over it
    e = filt(filt(x, 'highpass', 300), 'lowpass', 6000); w = int(.1 * SR); j = max(0, int(np.sqrt(uniform_filter1d((e ** 2).mean(1), w).clip(0)).argmax() - w // 2)); i = max(0, int(t * SR) + j); a = max(lv(mb[i:i + w]), -38); put(fx, x, t, 10 ** (np.clip(a + 6 + 20 * np.log10(g) - lv(e[j:j + w]), -16, 14) / 20), pan)
eff = room(fx, 1.8, .42, 350, 5200) * end[:, None]; m = music + eff + SUB * .5 * end[:, None]; m = np.tanh(filt(m, 'highpass', 28) * 1.15) / 1.15; m[:960] *= np.linspace(0, 1, 960)[:, None]
def lufs(x):
    y = filt(filt(x, 'highpass', 60), 'lowpass', 16000); y = y + .45 * filt(x, 'highpass', 1600); b = int(.4 * SR); p = np.array([(y[i:i + b] ** 2).mean(0).sum() for i in range(0, len(y) - b, b // 4)]); l = -.691 + 10 * np.log10(p + 1e-12); k = l > -70; g = -.691 + 10 * np.log10(p[k].mean()) - 10; return -.691 + 10 * np.log10(p[l > g].mean())
gain = 10 ** ((-15.2 - lufs(m)) / 20); m *= gain; tp = np.abs(resample_poly(m, 4, 1, axis=0)).max(1).reshape(-1, 4).max(1); g = np.minimum(1, .78 / np.maximum(maximum_filter1d(tp, 960), 1e-6)); g = uniform_filter1d(g, 480)   # real peaks, between the samples too; m *= g[:, None]
sf.write(OUT, m, SR, subtype='PCM_24'); np.savez(OUT + '.parts.npz', music=(music * gain).astype(np.float32), fx=(eff * gain).astype(np.float32)); print('peak', np.abs(m).max().round(3), 'loud', round(lufs(m), 2), 'limiter max dB', round(-20 * np.log10(g.min()), 1), '|', len(CUES), 'effects from', len({c[4] for c in CUES.values()}), 'recordings')
band = lambda x: filt(filt(x, 'highpass', 300), 'lowpass', 6000)
if EACH:
    os.makedirs(EACH, exist_ok=True); a, b = band(music * gain), band(eff * gain); L = []
    for i, (n, (x, t, g, *_)) in enumerate(CUES.items()): sf.write(f'{EACH}/{i:02d} {n.replace(":", "")}.wav', x, SR); j = int((t + np.abs(x).max(1).argmax() / SR - .03) * SR); w = int(.1 * SR); r = lambda v: 20 * np.log10(np.sqrt((v[j:j + w] ** 2).mean()) + 1e-6); L.append(f'{n} {r(b) - r(a):+.0f}')
    print('how far each stands above the music, in dB:', ' | '.join(L))
