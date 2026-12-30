"""python -I sound.py <song preview.wav> <barty-bart sfx folder> <soundkit and lavender sfx folder> <out folder> [--each]
Two files come out, with the same effects at the same level:
  effects.wav   goes on the film we post. No song on it: the song is added inside Instagram or TikTok. 3 dB up, so it sits right against a song at full level
  preview.wav   the same with the song underneath, only for hearing how they sit together
The song is Me And The Devil (Instrumental). It is never edited here: it plays straight through, as it will in the app.
The effects are interface sounds, not objects: soft pops, taps, low drops and muffled air. All short, all dull at the top, the ones with a note tuned to the song's key (B minor), and all in one small room."""
import sys, os, re, glob, json, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, sosfiltfilt, resample_poly, fftconvolve
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from fractions import Fraction
SONG, BB, SK, OUT = sys.argv[1:5]; SR = 48000; HERE = os.path.dirname(os.path.abspath(__file__)); os.makedirs(OUT, exist_ok=True)
src = open(HERE + '/clock.js').read(); BT = 60 / float(re.search(r'BPM = ([\d.]+)', src)[1]); T = {k: float(v) * BT for k, v in re.findall(r'(\w+): ([\d.]+)', re.search(r'const B = \{(.*?)\}', src, re.S)[1])}; LEN = T['end']; N = int(LEN * SR); S_ = lambda k, d=0: T[k] + d * BT
FIRST, FROM = .07, 3                                            # the first beat in the preview clip, and which beat the film starts on: from here every window lands on a kick
def load(p):
    x, r = sf.read(p, always_2d=True); x = x[:, :2] if x.shape[1] > 1 else np.repeat(x, 2, 1)
    if r != SR: f = Fraction(SR, r); x = resample_poly(x, f.numerator, f.denominator, axis=0)
    return x
def filt(x, kind, f, o=2): return sosfilt(butter(o, np.asarray(f) / (SR / 2), kind, output='sos'), x, axis=0)
def speed(x, r):                                                # under nought: backwards
    if r < 0: x = x[::-1]; r = -r
    if abs(r - 1) < 1e-3: return x
    n = int(len(x) / r) - 1; i = np.arange(n) * r; j = np.minimum(i.astype(int), len(x) - 2); f = (i - j)[:, None]; return x[j] * (1 - f) + x[j + 1] * f
def env(x, a, rel): x = x.copy(); k = min(len(x) // 2, max(24, int(a * SR))); x[:k] *= (.5 - .5 * np.cos(np.linspace(0, np.pi, k)))[:, None]; r = min(len(x) // 2, max(240, int(rel * SR))); x[-r:] *= (.5 + .5 * np.cos(np.linspace(0, np.pi, r)))[:, None]; return x
def put(b, x, t, g=1., pan=0.):
    i = int(round(t * SR))
    if i < 0: x = x[-i:]; i = 0
    n = min(len(x), len(b) - i)
    if n > 0: b[i:i + n] += x[:n] * g * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 1.414
def wet(x, sec, lo, hi, seed): n = int(sec * SR); ir = np.random.default_rng(seed).standard_normal((n, 2)) * np.exp(-np.arange(n) / SR * 6.9 / sec)[:, None]; ir = filt(filt(ir, 'lowpass', hi), 'highpass', lo); ir /= np.sqrt((ir ** 2).sum(0)); return np.stack([fftconvolve(x[:, c], ir[:, c]) for c in (0, 1)], 1)[:len(x)]
def lufs(x):
    y = filt(filt(x, 'highpass', 60), 'lowpass', 16000); y = y + .45 * filt(x, 'highpass', 1600); b = int(.4 * SR); p = np.array([(y[i:i + b] ** 2).mean(0).sum() for i in range(0, len(y) - b, b // 4)]); l = -.691 + 10 * np.log10(p + 1e-12); k = l > -70; g = -.691 + 10 * np.log10(p[k].mean()) - 10; return -.691 + 10 * np.log10(p[l > g].mean())
B4, D5, Fs5, B5, D6, Fs6 = 493.9, 587.3, 740., 987.8, 1174.7, 1480.
def note(x):                                                   # the note a pop has
    m = x.mean(1); p = int(np.abs(m).argmax()); w = m[max(0, p - 240):p + 4800] * 1.; f = np.fft.rfftfreq(1 << 17, 1 / SR); s = np.abs(np.fft.rfft(w * np.hanning(len(w)), 1 << 17)) * (f > 180) * (f < 4000); return f[s.argmax()]
band = lambda x: filt(filt(x, 'highpass', 250), 'lowpass', 6000); rms = lambda v: float(np.sqrt((v ** 2).mean() + 1e-14)); db = lambda v: 20 * np.log10(v + 1e-9)

song = load(SONG); a = int((FIRST + FROM * BT) * SR); music = np.zeros((N, 2)); y = song[a:a + N]; music[:len(y)] = y; music *= 10 ** ((-17 - lufs(music)) / 20); music[:240] *= np.linspace(0, 1, 240)[:, None]; k = int(1.1 * SR); music[-k:] *= np.linspace(1, 0, k)[:, None] ** 1.5; mb = band(music)

WHEEL = .05 / (.2 * BT)                                         # the wheel clicks every .05 s as recorded: slowed until it clicks once a row
CUES = []; dry = np.zeros((N, 2)); sub = np.zeros((N, 2)); USED = {}
def cue(name, rec, t, over, tune=None, r=1., lp=3400, hp=140, cut=(0, None), at=.001, rel=.05, pan=0., hit='peak', again=False):
    """t: when it is seen to happen. over: how far it stands in front of the song at that moment, in dB. tune: the note it is moved to. hit: which part of it lands on t (its loudest point, or its start)"""
    p = rec if os.path.exists(rec) else next(f for f in glob.glob(f'{BB}/*/*') + glob.glob(f'{SK}/*') if re.sub(r'\.(ogg|wav)$', '', f).endswith(rec)); assert again or rec not in USED, rec; USED.setdefault(rec, name)
    x = load(p)[int(cut[0] * SR):int(cut[1] * SR) if cut[1] else None]; x = speed(x, tune / note(x) if tune else r); x = env(filt(filt(x, 'lowpass', lp), 'highpass', hp), at, rel); bx = band(x); e = np.sqrt(np.maximum(0, uniform_filter1d((bx ** 2).mean(1), int(.012 * SR)))); pk = int(e.argmax()); w = int(.05 * SR); lv = float(e.max()) if hit == 'peak' else float(np.sort(e)[int(len(e) * .9)]); t0 = t - (pk / SR if hit == 'peak' else 0)
    j = max(0, int(t * SR)); bed = float(np.clip(rms(mb[max(0, j - w):j + 3 * w]), .020, .055)); g = bed * 10 ** ((over + 2) / 20) / (lv + 1e-9); g = min(g, .36 / np.abs(x).max()); put(dry, x, t0, g, pan); CUES.append((name, x * g, t, t0, over))
def low(t, g, f=120, d=.55, a=62., b=46.):                    # the thud under a landing: a real drum hit with everything but the bottom taken off
    x = load(next(f for f in glob.glob(f'{SK}/*') if f.endswith('deep-bass-thump.wav')))[:int(d * SR)]; x = env(filt(filt(x, 'lowpass', f, 4), 'highpass', 32), .002, d * .7); x /= np.abs(x).max(); put(sub, x, t - int(np.abs(x).max(1).argmax()) / SR, g)

# ---- the title: taps under the words, a pop when the full stop lands
cue('off the first letter', 'fs-683096-woosh', .42, -2, r=.8, lp=2400, hp=120, at=.3, rel=.6)
cue('for', 'rollover2', T['for'], 2, lp=6500); cue('your', 'fs721514', S_('for', .22), 1, lp=6500, pan=.2); cue('sales', 'interface-select-002', T['sales'], 2, lp=5500, pan=-.2); cue('process', 'tick-001', S_('sales', .32), 1, lp=8000, pan=.1)
FULL = dict(tune=B5, lp=3400); cue('the full stop', 'kit/pop', S_('sales', .97), 8, **FULL, pan=.3)
# ---- through the letter, into the customers
cue('through the o', 'light-rope-whoosh', S_('dive', .80), 5, r=.8, lp=5200, hp=120, at=.1, rel=.2); low(T['crm'], .50)
cue('a note being written', 'fs-323432-typing', T['note'], -3, cut=(1.95, 2.85), lp=5200, hp=400, at=.01, rel=.12, hit='start')
cue('picked up', 'rollover4', S_('lift', .1), 1, r=.8, lp=3600, pan=-.15); cue('won', 'fs202230', T['won'], 8, tune=Fs5, lp=4200, hp=120, pan=.2); low(T['won'], .42)
cue('another one', 'interface-pluck-001', S_('also', .6), 3, tune=B4, lp=1800, hp=200, pan=.35)
# ---- messages
cue('across to messages', 'bright-cloth-swish', S_('chat', -.2), 4, r=.9, lp=4400, hp=140, cut=(.12, .8), at=.12, rel=.2, pan=-.25); low(T['chat'], .40)
cue('a question', 'fs-258269-mouth-pop', S_('ask', .08), 7, tune=B4, lp=3000, pan=-.3)
cue('the answer being written', 'fs-447909-keyboard-typing', T['type'], -3, cut=(.30, 1.12), lp=4800, hp=450, at=.01, rel=.1, hit='start', pan=.1)
cue('sent', 'interface-drop-001', S_('send', .02), 6, r=.7, lp=6500, hp=250, pan=.35); cue('thanks', 'plop-2', S_('thanks', .08), 6, tune=D5, lp=3400, pan=-.3)
# ---- the week: three things land, on three notes of one chord
cue('across to the week', 'soundkit__sfx__air-whoosh', S_('week', -.18), 3, r=.9, lp=3600, hp=140, at=.1, rel=.25, pan=.25); low(T['week'], .34)
cue('one', 'interface-drop-002', T['one'], 8, tune=Fs5, lp=3400, pan=-.25); low(T['one'], .24, 150, .3); cue('two', 'interface-drop-003', T['two'], 8, tune=B5, lp=5000, pan=.25); low(T['two'], .24, 150, .3); cue('three', 'interface-pluck-002', T['three'], 8, tune=D6, lp=3600, hp=250); low(T['three'], .28, 150, .3)
# ---- waiting to hear back: the rows turn over like a wheel going round
cue('across to follow-ups', 'fast-cloth-swish', S_('quiet', -.18), 3, r=.75, lp=5000, hp=140, at=.06, rel=.2, pan=-.2); low(T['quiet'], .38)
cue('seven rows turn over', 'interface-scroll-002', S_('flip', .1), 4, r=WHEEL, cut=(0, 7.2 * WHEEL * .2 * BT), lp=3000, hp=160, rel=.02, hit='start')
cue('yes please', 'interface-toggle-001', S_('yes1', .06), 6, r=.62, lp=3000, pan=-.25); cue('another yes', 'soundkit__sfx__low-bubble-pop', S_('yes2', .06), 7, tune=D6, lp=5000, pan=.25)
# ---- and back, to see them all
cue('all the way back', 'fs-169867-swoosh', S_('all', .1), 3, r=.8, lp=1300, hp=70, cut=(.45, 1.75), at=.3, rel=.45); low(S_('all', .02), .46, 110, .7)
cue('start', 'fs788933', S_('start', .02), 2, lp=6500, pan=-.1); cue('anywhere', 'fs384187', S_('any', .02), 2, lp=6500, pan=.1); cue('the full stop again', 'kit/pop', S_('any', .85), 5, **FULL, pan=.3, again=True)
cue('the calendar', 'rollover1', T['lit1'], 1, r=.8, lp=3600, pan=.45); cue('the messages', 'fs528561', S_('lit2', .04), 1, r=.7, lp=5000, pan=-.45); cue('the customers', 'interface-click-001', T['lit3'], 2, lp=6500, pan=-.35)
# ---- everything goes into the square, a breath, and then only the song under the logo
cue('into the square', 'Swish_5', S_('logo', -.32), 5, r=-.62, lp=2600, hp=120, cut=(0, .30), at=.12, rel=.03, pan=.05); low(T['logo'], .50, 110, .8)

eff = dry + .30 * wet(dry, .32, 250, 3800, 7) + .10 * wet(dry, 1.3, 350, 3000, 4) + sub * .46; eff[-k:] *= np.linspace(1, 0, k)[:, None]
def limit(m, top): tp = np.abs(resample_poly(m, 4, 1, axis=0)).max(1).reshape(-1, 4).max(1); g = np.minimum(1, top / np.maximum(maximum_filter1d(tp, 960), 1e-6)); return m * uniform_filter1d(g, 480)[:, None], -20 * np.log10(g.min())
eff, le = limit(eff, .60); both = music + eff; both *= 10 ** ((-16 - lufs(both)) / 20); both, lb = limit(both, .80); sf.write(OUT + '/effects.wav', eff * 10 ** (3 / 20), SR, subtype='PCM_24'); sf.write(OUT + '/preview.wav', both, SR, subtype='PCM_24')
eb = band(eff); O = []; ee, me = (np.sqrt(np.maximum(0, uniform_filter1d((v ** 2).mean(1), int(d * SR)))) for v, d in ((eb, .012), (mb, .08)))
for n, x, t, t0, over in CUES: j = max(0, int((t - .02) * SR)); w = int((.6 if 'written' in n or 'rows' in n else .07) * SR); O.append(f'{t:5.2f} {n} {db(ee[j:j + w].max()) - db(me[j:j + w].mean()):+.0f}')
print(len(CUES), 'effects from', len(USED), 'recordings | effects', round(lufs(eff), 1), 'LUFS, limiter', round(le, 1), 'dB | preview', round(lufs(both), 1), 'LUFS, limiter', round(lb, 1), 'dB'); print(' | '.join(O))
if '--each' in sys.argv:
    os.makedirs(OUT + '/each', exist_ok=True)
    for i, (n, x, *_) in enumerate(CUES): sf.write(f'{OUT}/each/{i:02d} {n}.wav', x / np.abs(x).max() * .7, SR)
