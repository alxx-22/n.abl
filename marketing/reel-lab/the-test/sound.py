"""The finished sound. Recordings only, nothing synthesised. Every click is on the hand's own list in clock.js.
   python -I sound.py <voice.wav> <cues.json> <sfx dir> <music dir> <out.wav>"""
import sys, json, glob, os, subprocess, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.ndimage import uniform_filter1d as smooth
voice, cues, SFX, music, out = sys.argv[1:6]; SR = 48000; Q = {c['id']: c for c in json.load(open(cues))}; here = os.path.dirname(os.path.abspath(__file__))
K = json.loads(subprocess.run(['node', '--input-type=module', '-e', f"const c=await import('file://{here}/clock.js');console.log(JSON.stringify({{T:c.T,C:c.CLICKS,SKIP:c.SKIP,TICK:c.TICK,LAST:c.LAST,KEYS:c.KEYS,G:c.GRIDS,L:c.LANDS,START:c.START,HERE:c.HERE,PICK:c.PICK.map(p=>[p[0],c.TAG(p[0])])}}))"], capture_output=True, text=True, check=True).stdout); T = K['T']
def load(p): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).reshape(-1, 2).astype(float)
v = load(voice); N = len(v); fx = np.zeros((N, 2)); mu = np.zeros((N, 2)); db = lambda g: 10 ** (g / 20); bank = {}; n = lambda t: int(round(t * SR)); rng = np.random.default_rng(7)
rms = lambda y: np.sqrt((y ** 2).mean()); lp = lambda y, f, o=4: sosfilt(butter(o, f, 'low', fs=SR, output='sos'), y, axis=0)
def fade(y, a=.02, b=.1): y = y.copy(); p, q = min(len(y), max(1, n(a))), min(len(y), max(1, n(b))); y[:p] *= np.linspace(0, 1, p)[:, None]; y[-q:] *= np.linspace(1, 0, q)[:, None]; return y
def put(bus, y, t): i = max(0, n(t)); y = y[:max(0, N - i)]; bus[i:i + len(y)] += y
def S(name, t, g=-10, rate=1.0, cut=None, tail=.05, pan=0, low=None):
    if name not in bank: y = load(next(p for p in sorted(glob.glob(SFX + '/*')) if name in os.path.basename(p))); e = np.abs(y).max(1); y = y[max(0, np.argmax(e > e.max() * .05) - 96):]; bank[name] = y / np.abs(y).max() * .7
    y = bank[name]
    if rate != 1: q = np.arange(0, len(y) - 1, rate); y = np.c_[np.interp(q, np.arange(len(y)), y[:, 0]), np.interp(q, np.arange(len(y)), y[:, 1])]
    if low: y = lp(y, low)
    put(fx, fade(y[:n(cut)] if cut else y, .001, tail) * db(g) * np.array([1 - max(0, pan), 1 + min(0, pan)]), t)
w = lambda i, k: Q[i]['w'][k]; at = lambda i: Q[i]['at']
def click(t, on=1, g=0, pan=0): S('light-switch-click.' if on else 'light-switch-click-off', t - .01, -7 + g, 1.45 if on else 1.3, .12, .05, pan); on and S('short-pop', t + .02, -17 + g, 1.5, pan=pan)
def keys(word, t, dt): [S('Keyboard_-_Typing_2' if i % 2 else 'light-switch-click-off', t + i * dt, -13 if i % 2 else -15, 1.2 + .09 * (i % 3), .09, .04) for i in range(len(word))]
# the test you know
for t, g, k, on in K['C'][:-1]: click(t, on)
for k in ('buses', 'bikes', 'hyd'): S('fast-cloth-swish', T[k] - .05, -13, 1.1); S('Hardcover_Tap_1', T[k] + .03, -16, 1.3)
click(K['SKIP']); t0, d, sets, _ = K['G']
for i in range(len(sets)): S(f'Classic_Swish_{1 + i % 3}', t0 + i * d - .05, -14, 1.15, pan=(-1) ** i * .3); S('Hardcover_Tap_1', t0 + i * d + .03, -15, 1.1 + .05 * i); [click(t0 + i * d + .10 + j * .045, 1, -7, (-1) ** j * .4) for j in range(3)]
click(K['TICK'], 1, 3); S('glass-ding', K['TICK'] + .03, -15)
# what it was for
S('deep-bass-thump', T['test'] + .02, -6); S('air-whoosh', T['lesson'] - .02, -14, .9, .9, .25)
for f, p in ((.925, .4), (.196, -.5), (.71, .2)): S('camera-shutter-snap', T['lesson'] + .75 * f + .04, -13, 1.15, pan=p)
S('Thunk_1', w('teacher', 3) - .02, -7); S('Thunk_1', w('student', 4) - .02, -6, .85); S('camera-shutter-snap', w('student', 4), -14)
S('Riffle_Pages_2', T['books'] - .02, -11, 1.1, .8, .2); S('Paper_Flutter_3', T['word2'] - .02, -13, 1.2, .5, .15); S('Hardcover_Tap_1', T['books'] + .32, -14)
for a in K['KEYS']: keys(*a)
for k, r in (('doors', 1.0), ('d2', 1.12), ('d3', .9)): [S('impactWood_heavy_000', T[k] + .02 + j * .10, -12 - 2 * j, r * 1.25) for j in range(2)]
for i, k in enumerate(('every', 'b2', 'k1', 'x1')): S('camera-shutter-snap', T[k] + .01, -9, 1 + .03 * i, pan=(-1) ** i * .25)
# everybody: a few hundred real clicks, thickening
A, B = T['millions'] + .10, T['free'] + .25
for i in range(330): u = rng.random() ** .55; S('light-switch-click.' if i % 3 else 'light-switch-click-off', A + (B - A) * u, -27 + 6 * u, float(rng.uniform(1.1, 1.9)), .10, .05, float(rng.uniform(-.8, .8)))
S('air-whoosh', T['millions'] - .05, -12, .8, 1.6, .5)
S('paper-3', T['free'] + .02, -7); S('cash-register-closing', w('free', 1) - .02, -6)
# the computer sits it, and gets a job. and another
S('air-whoosh', T['took'] - .02, -17, .8, .9, .3)
for j in range(4): click(T['auto'] + j * .012, 1, -1, (-1) ** j * .3)
S('impactGlass_light_001', T['auto'] + .02, -16); S('deep-bass-thump', T['got'], -4); S('typewriter-ding', T['got'] + .01, -11)
for i, k in enumerate(('j1', 'j2', 'j3')): S('Hardcover_Tap_1', T[k] + .10, -5, 1.0 - .08 * i); S('Thunk_1', T[k] + .10, -8 + i, 1.05 - .10 * i); S('Classic_Swish_1', T[k] - .04, -16, 1.2)
S('light-switch-click-off', T['cut'] - .01, -3, .75)                      # lights out. then nothing at all
# the last question. eight desks typing to themselves
for i, t in enumerate(K['L']): S('Hardcover_Tap_1', t, -14, .95 + .03 * i, pan=(-.4, 0, .4)[i % 3])
t = T['grid'] + .5
while t < T['bed']: S('Keyboard_-_Typing_2', t, -27 + 4 * rng.random(), float(rng.uniform(1.1, 1.5)), .09, .04, float(rng.uniform(-.7, .7))); t += float(rng.uniform(.05, .16))
for k, a in K['PICK']: S('Classic_Swish_2', w(k, 2) - .28, -17, 1.1); S('Thunk_1', w(k, 2) - .05, -14, 1.15); S('camera-shutter-snap', a, -9, .95)
S('glass-ding', w('rec', 2) + .02, -17, 1.2)
for i in range(5): S('camera-shutter-snap', T['tag'] + i * .06, -12, 1 + .05 * i, pan=(-1) ** i * .4)
click(K['HERE'], 1, 5); S('impactSoft_heavy_001', K['HERE'], -10); S('air-whoosh', T['bed'] - .06, -14, .9, .8, .3)
# in the room with you, then through the glass
S('cloth-2', w('bed', 1) + .1, -17, .9); S('cloth-2', w('phone', 0), -19, 1.1); S('air-whoosh', T['dive'] - .10, -7, .62, 1.25, .35); S('deep-bass-thump', T['land'] - .02, -3, .85); S('impactGlass_light_001', T['land'] - .04, -15, .8)
A, B = T['spread'] + .15, T['spread'] + 1.55
for i in range(120): u = rng.random() ** .7; S('camera-shutter-snap', A + (B - A) * u, -25 + 5 * u, float(rng.uniform(.9, 1.5)), .12, .05, float(rng.uniform(-.8, .8)))
S('Thunk_1', w('adapt', 0) - .01, -9, .9)
[S('Paper_Flutter.', T['leave'] - .10 + i * .035, -15, .9 + .07 * i, .45, .2, pan=-.1 * i) for i in range(6)]; S('air-whoosh', T['leave'] - .06, -13, .75, 1.0, .5); S('Gentle_Swish', T['on'] + .10, -13); S('cloth-2', T['on'] + .26, -16, 1.1); S('Classic_Swish_2', T['on'] + .76, -16); S('Thunk_1', T['on'] + 1.12, -14, 1.2)
click(K['LAST'], 1, 6)
# Bach's C minor prelude on one piano (Kimiko Ishizaka, the Open Well-Tempered Clavier): a machine that never stops, until it is switched off
raw = load(f'{music}/cm.wav')[n(.385):]; m = raw; e = np.sqrt(smooth((m ** 2).mean(1), n(1.5))) + 1e-6; m = m * np.minimum(db(12), db(-20) / e)[:, None]
def tune(a, b, g, i, o, f=None): y = m[n(a):n(b)]; y = lp(y, f, 4) if f else y; put(mu, fade(y * db(g), i, o), a)
tune(0, T['test'] + .04, 0, .002, .05); tune(T['test'], T['books'] + .05, -1.5, .05, .06, 420); tune(T['books'], T['took'] + .05, 0, .05, .06); tune(T['took'], T['got'] + .03, -1.5, .05, .04, 520); tune(T['got'], T['still'], -1, .02, .05); tune(T['still'], T['cut'], -3, .02, .012)
# The same recording again for the last question, slowed right down, in a big empty room. In the bedroom it is only a phone playing. Through the glass it is everywhere
SLOW, N2 = .72, N - n(K['START']); q = np.arange(0, N2) * SLOW; b = np.c_[[np.interp(q, np.arange(len(raw)), raw[:, c]) for c in (0, 1)]].T; b[n(K['LAST'] - K['START'] + .04):] = 0
e = np.sqrt(smooth((b ** 2).mean(1), n(.6))) + 1e-5; b = b * (np.clip(db(-24) / e, .25, 5) ** .5)[:, None]; ir = rng.normal(size=(n(2.4), 2)) * np.exp(-np.arange(n(2.4)) / n(.42))[:, None]; ir = sosfilt(butter(2, [180, 2600], 'band', fs=SR, output='sos'), ir, axis=0); ir /= np.sqrt((ir ** 2).sum(0))
wet = np.c_[[fftconvolve(b[:, c], ir[:, c])[:N2] for c in (0, 1)]].T; b = b / rms(b[n(1):n(15)]) * .82 + wet / rms(wet[n(1):n(15)]) * .42; small = sosfilt(butter(3, [520, 3400], 'band', fs=SR, output='sos'), b, axis=0) * 1.25
x = np.arange(N2) / SR + K['START']; k = np.clip((x - T['bed']) / .4, 0, 1) * (1 - np.clip((x - T['land'] + .12) / .14, 0, 1)); big = 1 + .25 * np.clip((x - T['land']) / .1, 0, 1); b = b * ((1 - k) * big)[:, None] + small * k[:, None]; put(mu, fade(b * db(-19.0), .01, .4), K['START'])
v *= db(-18.8) / rms(v[np.abs(v[:, 0]) > .02]); env = smooth(np.abs(v[:, 0]), 9600); talk = np.clip(env / .05, 0, 1); a = n(T['cut']); mu[:a] *= db(-7) * (1 - .42 * talk[:a])[:, None]; mu[a:] *= db(-5.5) * (1 - .62 * talk[a:])[:, None]
for q in Q.values():                                                       # a chord may land on a word, but never on top of it
    if q['at'] > T['cut']: i, j = n(q['at'] - .04), n(q['end'] + .02); r = rms(mu[i:j]) / rms(v[i:j]); lim = db(-5.5); r > lim and mu.__setitem__(slice(i - n(.10), j + n(.25)), mu[i - n(.10):j + n(.25)] * (1 + (lim / r - 1) * np.interp(np.arange(j - i + n(.10) + n(.25)), [0, n(.10), n(.10) + j - i, j - i + n(.10) + n(.25)], [0, 1, 1, 0]))[:, None])
pre = float(os.environ.get('PRE', '1.72')); x = np.tanh((v + fx * .55 + mu) * pre); x *= .885 / np.abs(x).max(); sf.write(out, x, SR)
for name, b in (('voice', v), ('music', mu), ('effects', fx * .55)): sf.write(out.replace('.wav', f'.{name}.wav'), b * .9, SR)
print('seconds', round(N / SR, 2), ' music under the voice, dB:', {q['id']: round(20 * np.log10((rms(mu[n(q['at']):n(q['end'])]) + 1e-9) / rms(v[n(q['at']):n(q['end'])]))) for q in Q.values()})
