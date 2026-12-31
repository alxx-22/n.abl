"""python -I sound.py <song.wav> <barty-bart sfx folder> <soundkit and lavender sfx folder> <out folder> [--each]
Two files come out, with the same effects at the same level:
  effects.wav   goes on the film we post. No song on it: the song is added inside Instagram or TikTok. As loud as it goes, up to 7 dB up, because the app plays the song louder than the preview does
  preview.wav   the same with the song underneath, only for hearing how they sit together
The song is DREAM FUNK (Slowed) by LUMIX and Kxrsed. It is never edited here: it plays straight through, as it will in the app.
Five recordings and one thud, and each has one job, so the same thing always sounds the same:
  air   the camera travels. Light, and never slowed down: slowed, it turns into a deep rumble
  pop   a message arrives or is sent, and the full stop
  drop  good news: a booking, a yes, a win
  tap   something small: a word, a card picked up, a window lighting up. Muffled and with its front edge taken off, a row turning over
  keys  the AI is writing: an iPhone keyboard, one tap at a time
Never a new recording for a new moment. The song leads and these sit in it. All short, all dull at the top, the ones with a note tuned to the song's key (F sharp minor), and all in one small room."""
import sys, os, re, glob, json, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, sosfiltfilt, resample_poly, fftconvolve
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from fractions import Fraction
SONG, BB, SK, OUT = sys.argv[1:5]; SR = 48000; HERE = os.path.dirname(os.path.abspath(__file__)); os.makedirs(OUT, exist_ok=True)
src = open(HERE + '/clock.js').read(); BT = float(re.search(r'UNIT = ([\d.]+)', src)[1]); T = {k: float(v) for k, v in re.findall(r'(\w+): ([\d.]+)', re.search(r'const T = \{(.*?)\}', src, re.S)[1])}; LEN = T['end']; N = int(LEN * SR); S_ = lambda k, d=0: T[k] + d * BT
DROP_AT = 16.04                                                 # where the drop is in the clip of the song: it lands with the first window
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
A4, Cs5, Fs5 = 440., 554.4, 740.
def note(x):                                                   # the note a pop has
    m = x.mean(1); p = int(np.abs(m).argmax()); w = m[max(0, p - 240):p + 4800] * 1.; f = np.fft.rfftfreq(1 << 17, 1 / SR); s = np.abs(np.fft.rfft(w * np.hanning(len(w)), 1 << 17)) * (f > 180) * (f < 4000); return f[s.argmax()]
band = lambda x: filt(filt(x, 'highpass', 250), 'lowpass', 6000); rms = lambda v: float(np.sqrt((v ** 2).mean() + 1e-14)); db = lambda v: 20 * np.log10(v + 1e-9)

song = load(SONG); a = int((DROP_AT - T['crm']) * SR); music = np.zeros((N, 2)); y = song[a:a + N]; music[:len(y)] = y; music *= 10 ** ((-17 - lufs(music)) / 20); music[:240] *= np.linspace(0, 1, 240)[:, None]; k = int(1.1 * SR); music[-k:] *= np.linspace(1, 0, k)[:, None] ** 1.5; mb = band(music)

CUES = []; dry = np.zeros((N, 2)); sub = np.zeros((N, 2)); USED = {}
def cue(name, rec, t, over, tune=None, r=1., lp=3400, hp=140, cut=(0, None), at=.001, rel=.05, pan=0., hit='peak', against=None):
    """t: when it is seen to happen. over: how far it stands in front of the song at that moment, in dB. tune: the note it is moved to. hit: which part of it lands on t (its loudest point, or its start)"""
    p = rec if os.path.exists(rec) else next(f for f in glob.glob(f'{BB}/*/*') + glob.glob(f'{SK}/*') if re.sub(r'\.(ogg|wav)$', '', f).endswith(rec)); USED.setdefault(rec, name)
    x = load(p)[int(cut[0] * SR):int(cut[1] * SR) if cut[1] else None]; x = speed(x, tune / note(x) if tune else r); x = env(filt(filt(x, 'lowpass', lp), 'highpass', hp), at, rel); bx = band(x); e = np.sqrt(np.maximum(0, uniform_filter1d((bx ** 2).mean(1), int(.012 * SR)))); pk = int(e.argmax()); w = int(.05 * SR); lv = float(e.max()) if hit == 'peak' else float(np.sort(e)[int(len(e) * .9)]); t0 = t - (pk / SR if hit == 'peak' else 0)
    j = max(0, int(t * SR)); bed = against or float(np.clip(rms(mb[max(0, j - w):j + 3 * w]), .020, .055)); g = bed * 10 ** ((over + 2) / 20) / (lv + 1e-9); g = min(g, .40 / np.abs(x).max()); put(dry, x, t0, g, pan); CUES.append((name, x * g, t, t0, over))
def low(t, g, f=120, d=.55, a=62., b=46.):                    # the thud under a landing: a real drum hit with everything but the bottom taken off
    x = load(next(f for f in glob.glob(f'{SK}/*') if f.endswith('deep-bass-thump.wav')))[:int(d * SR)]; x = env(filt(filt(x, 'lowpass', f, 4), 'highpass', 32), .002, d * .7); x /= np.abs(x).max(); put(sub, x, t - int(np.abs(x).max(1).argmax()) / SR, g)

AIR, POP, DROP, TAP, KEYS = 'soundkit__sfx__air-whoosh', 'kit/pop', 'interface-drop-003', 'fs788933', 'fs-640365-iphone-keypress'
def air(n, t, over=0, lp=7500, r=1., pan=0., cut=(0, None), at=.06, rel=.25): cue(n, AIR, t, over, r=r, lp=lp, hp=420, cut=cut, at=at, rel=rel, pan=pan)
def pop(n, t, over=3, to=Cs5, lp=2800, pan=0.): cue(n, POP, t, over, tune=to, lp=lp, pan=pan)
def drop(n, t, over=3, to=Cs5, lp=2600, pan=0.): cue(n, DROP, t, over, tune=to, lp=lp, hp=160, at=.006, rel=.08, pan=pan)
def tap(n, t, over=-1, r=.7, lp=3600, pan=0.): cue(n, TAP, t, over, r=r, lp=lp, pan=pan)
_k = load(next(f for f in glob.glob(f'{SK}/*') if f.endswith(KEYS + '.wav'))).mean(1); _e = maximum_filter1d(np.abs(_k), 240); _on = [i for i in range(1, len(_k)) if _e[i] > .06 and _e[i - 1] <= .06]
def keys(n, a, b, over=-1, pan=0., each=.074, seed=1):          # a finger on a phone: about 13 taps a second, never the same tap twice, never quite even
    g = np.random.default_rng(seed); m = max(2, round((b - a) / each)); use = g.permutation(len(_on))[:m]
    for q, i in enumerate(use): cue(f'{n} {q + 1}', KEYS, a + (b - a) * (q + .5 + g.uniform(-.16, .16)) / m, over + g.uniform(-2.2, 1), lp=6000, hp=300, cut=(max(0, _on[i] / SR - .004), _on[i] / SR + .05), at=.001, rel=.02, pan=pan, against=.032)
# ---- the title
air('off the first letter', .42, -4); tap('sales', T['sales'], 0); pop('the full stop', S_('sales', .97), 4, pan=.25)
# ---- through the letter, into the customers
air('through the o', S_('dive', .72), 2); low(T['crm'], .50); keys('a note being written', T['note'], T['note'] + BT, -2, seed=3)
tap('picked up', S_('lift', .1), pan=-.15); drop('won', T['won'], 4, pan=.15); low(T['won'], .40)
# ---- messages
air('across to messages', S_('chat', -.2), r=1.06, pan=-.2); low(T['chat'], .38); pop('a question', S_('ask', .08), 1, pan=-.25); keys('the answer being written', T['type'], T['typed'], 1, pan=.1); pop('sent', S_('send', .02), 3, pan=.3); pop('thanks', S_('thanks', .08), 3, pan=-.25)
# ---- the week: three bookings land, on three notes of one chord
air('across to the week', S_('week', -.18), pan=.2); low(T['week'], .34)
for n, to, p in (('one', A4, -.2), ('two', Cs5, .2), ('three', Fs5, 0.)): drop(n, T[n], 3, to, pan=p); low(T[n], .22, 150, .3)
# ---- waiting to hear back: a soft tick as each row turns over, and each one quieter and duller than the one above it
air('across to follow-ups', S_('quiet', -.18), r=1.06, pan=-.2); low(T['quiet'], .38)
for i in range(7): cue(f'row {i + 1} turns over', TAP, S_('flip', .2 * i + .16), 7 - 2.7 * i, r=.78, lp=1100 - 85 * i, hp=200, cut=(.007, .085), at=.018, rel=.06, pan=-.06, against=.032)
drop('yes please', S_('yes1', .06), 3, Cs5, pan=-.2); drop('another yes', S_('yes2', .06), 3, Fs5, pan=.2)
# ---- and back, to see them all
air('all the way back', S_('all', .1), -1); low(S_('all', .02), .44, 110, .7); pop('the full stop again', S_('any', .85), 3, pan=.25)
for n, q, p in (('the calendar', 'lit1', .35), ('the messages', 'lit2', -.35), ('the customers', 'lit3', -.3)): tap(n, T[q], pan=p)
# ---- everything goes into the square, a breath, and then only the song under the logo
air('into the square', S_('logo', -.32), 0, r=-1., at=.1, rel=.03); low(T['logo'], .50, 110, .8)

eff = dry + .30 * wet(dry, .32, 250, 3800, 7) + .10 * wet(dry, 1.3, 350, 3000, 4) + sub * .24; eff[-k:] *= np.linspace(1, 0, k)[:, None]
def limit(m, top): tp = np.abs(resample_poly(m, 4, 1, axis=0)).max(1).reshape(-1, 4).max(1); g = np.minimum(1, top / np.maximum(maximum_filter1d(tp, 960), 1e-6)); return m * uniform_filter1d(g, 480)[:, None], -20 * np.log10(g.min())
eff, le = limit(eff, .60); both = music + eff; both *= 10 ** ((-16 - lufs(both)) / 20); both, lb = limit(both, .80); UP = min(10 ** (7 / 20), .80 / np.abs(eff).max()); sf.write(OUT + '/effects.wav', eff * UP, SR, subtype='PCM_24'); sf.write(OUT + '/preview.wav', both, SR, subtype='PCM_24')
eb = band(eff); O = []; ee, me = (np.sqrt(np.maximum(0, uniform_filter1d((v ** 2).mean(1), int(d * SR)))) for v, d in ((eb, .012), (mb, .08)))
for n, x, t, t0, over in CUES: j = max(0, int((t - .02) * SR)); w = int((.6 if 'written' in n or 'rows' in n else .07) * SR); O.append(f'{t:5.2f} {n} {db(ee[j:j + w].max()) - db(me[j:j + w].mean()):+.0f}')
print(len(CUES), 'effects from', len(USED), 'recordings | effects', round(lufs(eff), 1), 'LUFS, limiter', round(le, 1), 'dB, then up', round(db(UP), 1), 'dB | preview', round(lufs(both), 1), 'LUFS, limiter', round(lb, 1), 'dB'); print(' | '.join(O))
if '--each' in sys.argv:
    os.makedirs(OUT + '/each', exist_ok=True)
    for i, (n, x, *_) in enumerate(CUES): sf.write(f'{OUT}/each/{i:02d} {n}.wav', x / np.abs(x).max() * .7, SR)
