"""The finished sound. Recordings only, nothing synthesised.
   python -I sound.py <voice.wav> <cues.json> <sfx dir> <music dir> <weather dir> <out.wav>     (run from anywhere; it asks clock.js for the shot times)"""
import sys, json, glob, os, re, subprocess, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt
from scipy.ndimage import uniform_filter1d as smooth
voice, cues, SFX, music, OUTSIDE, out = sys.argv[1:7]; SR = 48000; Q = {c['id']: c for c in json.load(open(cues))}; here = os.path.dirname(os.path.abspath(__file__))
K = json.loads(subprocess.run(['node', '--input-type=module', '-e', f"const c=await import('file://{here}/clock.js');console.log(JSON.stringify({{T:c.T,R:c.RINGS}}))"], capture_output=True, text=True, check=True).stdout); T, RINGS = K['T'], K['R']
def load(p): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).reshape(-1, 2).astype(float)
v = load(voice); N = len(v); fx = np.zeros((N, 2)); mu = np.zeros((N, 2)); air = np.zeros((N, 2)); db = lambda g: 10 ** (g / 20); bank = {}; n = lambda t: int(round(t * SR))
rms = lambda y: np.sqrt((y ** 2).mean()); lp = lambda y, f, o=4: sosfilt(butter(o, f, 'low', fs=SR, output='sos'), y, axis=0); hp = lambda y, f: sosfilt(butter(2, f, 'high', fs=SR, output='sos'), y, axis=0)
def fade(y, a=.02, b=.1): y = y.copy(); p, q = min(len(y), max(1, n(a))), min(len(y), max(1, n(b))); y[:p] *= np.linspace(0, 1, p)[:, None]; y[-q:] *= np.linspace(1, 0, q)[:, None]; return y
def put(bus, y, t): i = max(0, n(t)); y = y[:max(0, N - i)]; bus[i:i + len(y)] += y
def S(name, t, g=-10, rate=1.0, cut=None, tail=.05, pan=0, low=None):
    if name not in bank: y = load(next(p for p in sorted(glob.glob(SFX + '/*')) if name in os.path.basename(p))); e = np.abs(y).max(1); y = y[max(0, np.argmax(e > e.max() * .05) - 96):]; bank[name] = y / np.abs(y).max() * .7
    y = bank[name]
    if rate != 1: q = np.arange(0, len(y) - 1, rate); y = np.c_[np.interp(q, np.arange(len(y)), y[:, 0]), np.interp(q, np.arange(len(y)), y[:, 1])]
    if low: y = lp(y, low)
    put(fx, fade(y[:n(cut)] if cut else y, .001, tail) * db(g) * np.array([1 - max(0, pan), 1 + min(0, pan)]), t)
def bed(f, src, a, b, g, i=.12, o=.18, low=None, high=None):                                    # a stretch of real weather, levelled
    y = W[f][n(src):n(src + b - a)]; y = hp(y, high) if high else y; y = lp(y, low) if low else y; put(air, fade(y / max(rms(y), 1e-6) * db(g), i, o), a)
W = {k: load(f'{OUTSIDE}/{k}.wav') for k in ('rain_trees', 'birds', 'snowsteps')}
at = lambda i: Q[i]['at']; end = lambda i: Q[i]['end']; w = lambda i, k: Q[i]['w'][k]
def ring(t, g=-7, up=1.0): S('glockenspiel-chime', t, g, up, .9, .5); S('glockenspiel-chime', t + .31, g, .794 * up, 1.3, .8)
steps = lambda a, b, k, g, r=1.0: [S(f'footstep_concrete_00{i % 5}', a + (b - a) * i / k, g, r + .08 * (i % 2)) for i in range(k)]
# the visits
ring(RINGS[0]); S('glockenspiel-chime', w('rang', 1) + .02, -17, 1.0, .6, .4)
S('slime_05', T['away'] - .05, -15); steps(T['away'] + .05, T['land'], 9, -17, 1.7); S('short-pop', T['land'], -13, 1.2)
S('light-switch-click.', T['lamp'], -5); S('Chair_Roll_1', w('case', 1), -17, 1.25, w('case', 4) - w('case', 1), .06); S('Thunk_1', w('case', 4) + .01, -8)
S('fast-cloth-whoosh', at('help') - .3, -14); S('pop-lip-cork', at('help') - .12, -10); S('fast-cloth-whoosh', T['hand'], -9)
for i in range(7): S('short-pop', w('seven', 2) - .06 + i * .075, -13, 1 + i * .09)
for q, s, z in (('mt1', 's1', 'back'), ('mt2', 's2', 'paint'), ('mt3', 's3', 'rain')): S('Swish_3', T[s] - .04, -14); S('clean-mouth-pop', w(q, 1) + .06, -7); S('Gentle_Swish', T[z] - .34, -20)
for t in RINGS[1:4]: ring(t, -8)
for k in ('back', 'paint', 'tax', 'rain', 'snow', 'xmas', 'big'): S('Classic_Swish_1', T[k] - .20, -14, .9 + .02 * len(k))
steps(T['back'] + .10, T['back'] + .58, 5, -14, 1.5); S('fast-cloth-whoosh', T['fix'], -10); S('glass-ding', T['fix'] + .26, -15, 1.2, .9, .4)
for i in range(5): S('short-pop', T['fix'] + .28 + i * .075, -14, 1 + i * .09)
S('Fine_Felt_Tip_Scribbles_1', T['paint'] + .25, -10, 1.2, w('paint', 5) - T['paint'] - .3, .1)
for i, g in ((0, -7), (1, -9), (2, -11)): S('Plop_-_Viscous_1', T['paint'] + .62 + i * .13, g, 1 + .16 * i, pan=(-.3, .4, -.1)[i])
S('Keyboard_-_Typing_2', T['tax'] + .15, -14, 1.35, w('tax', 5) - T['tax'] - .25, .08); S('Paper_Flutter.', T['tax'] + .05, -13, 1.2, 1.2, .3); S('Riffle_Pages_3', T['tax'] + 1.0, -13, 1, .9, .2); S('impactWood_heavy_001', w('tax', 5) + .05, -3)
bed('rain_trees', 74.2, T['rain'] - .12, T['snow'] + .12, -25, .10, .25, high=260)
for i in range(6): S('Plop_-_Airy_1', T['rain'] + .14 + i * .19, -23, 1.6 + .2 * (i % 3), pan=(-1) ** i * .4)
bed('snowsteps', 28.4, T['snow'] - .05, T['snow'] + .75, -24, .04, .12); S('Air_Vent', T['snow'], -21, 1.7, T['xmas'] - T['snow'] + .1, .2)
S('glockenspiel-chime', T['xmas'] + .10, -16, 1.5, 1, .5); S('glockenspiel-chime', T['xmas'] + .28, -17, 1.89, 1, .5); S('cartoon-balloon-pop', w('xmas', 4) + .05, -13)
for i, (d, g) in enumerate(((.16, -7), (.70, -5), (1.24, -2))): S('impactSoft_heavy_001', T['big'] + d, g, .92 - .12 * i); S('impactPunch_heavy_00' + str(i), T['big'] + d, g - 6, .72 - .1 * i, low=420)
S('slime_05', w('big', 6), -15, .55, 1.0, .3); S('popping-squeak', w('big', 10) + .22, -17, .8)
# the morning it doesn't ring: birds, and nothing else
bed('birds', 70, T['morn'] - .05, T['inside'], -29, .35, .04, high=350); bed('birds', 73.4, T['inside'], w('open', 1), -42, .02, .10, low=700); bed('birds', 74.6, w('open', 1) - .02, T['street'] + .5, -31, .30, .6, high=350)
S('light-switch-click.', w('open', 1) - .08, -6, .72); S('Hardcover_Tap_1', w('open', 1) - .02, -13, .7); S('Woom_2', w('open', 1), -14, 1, 1.2, .5); S('Combo_4', w('next', 1) - .10, -11); S('bell-ding', w('come', 3) + .05, -14)
for k, a, L in (('h1', w('h1', 3), (0, 1)), ('h2', w('h2', 3), (0, 1, 2, 3, 4))):
    for j in L: S('light-switch-click.', a - .30 + j * .17, -10, .9 + .05 * j, pan=(-1) ** j * .5); S('plop-2', a - .28 + j * .17, -13, .8 + .08 * j, pan=(-1) ** j * .4)
S('door-close-1', T['shut'] - .02, -1); S('impactSoft_heavy_004', T['shut'], -5)
# what was filmed
for k in ('r1', 'r2', 'r3', 'r4'): S('fast-forward', T[k] - .02, -20, 1.0, .14, .04); S('impactSoft_heavy_003', w({'r1': 'wrote', 'r2': 'drew', 'r3': 'spoke', 'r4': 'worked'}[k], 1), -13, 1.1)
S('Keyboard_-_Typing_2', T['r1'], -21, 1.2, .8, .1); S('Fine_Felt_Tip_Scribbles_1', T['r2'] + .05, -18, 1.1, .75, .1); S('Chair_Roll_3', T['r4'] + .1, -24, 1.5, .9, .2); S('cloth-1', T['ys'] + .02, -12, .9)
S('Woom_2', T['sun'] - .02, -14, .9, 1.4, .6); S('Air_Vent', T['sun'], -24, .8, T['door'] - T['sun'], .1); S('light-switch-click.', T['door'] - .10, -13, .7); S('Woom_2', w('door', 1) + .02, -19, .8, 1.2, .5); S('door-close-1', T['line'] - .42, -13, .82, low=1800); S('light-switch-click-off', T['on'] - .10, -10, .8)
S('Gentle_Swish', T['on'] - .06, -14); S('cloth-2', T['on'] + .20, -16, 1.1); S('Classic_Swish_2', T['on'] + .76, -16); S('plop-2', T['on'] + 1.16, -17, .8); ring(RINGS[4], -8, 1.0595)      # up a semitone, so the bell belongs to the last chord
# The story: Grieg, Anitra's Dance. One take, playing all along; it is only ever let in, shut out, or heard through the wall
m = load(f'{music}/anitra.wav'); k = n(1.6); e = np.sqrt(smooth((m ** 2).mean(1), k)) + 1e-6; m = m * np.minimum(db(30), (db(-20) / e) ** .72 * 1.0)[:, None]
def tune(rec, a, b, g, i, o, f=None): y = m[n(rec + a):n(rec + b)]; y = lp(y, f, 6) if f else y; put(mu, fade(y * db(g), i, o), a)
A0 = 4.75; tune(A0, 0, T['morn'] + .02, -3, .5, .06); tune(A0, w('open', 1) - .04, T['next'] + .03, 0, .5, .06, 520); tune(A0, T['next'], T['shut'] + .01, -2, .04, .03); tune(A0, T['shut'] - .01, T['black'] + .25, 1, .01, .22, 420)
# What was filmed: Beethoven, the opening of the Egmont overture. timing.py laid the lines on its chords; it stops in the gap before the next one, so the last bell rings alone. The held note is under four quiet words, so it is 3 dB down
START = float(re.search(r'START = ([\d.]+)', open(f'{here}/timing.py').read())[1]); b = load(f'{music}/egmont.wav')[:n(15.74)].copy(); b[:n(5)] *= db(-3); put(mu, fade(b / rms(b) * db(-21.5), .01, .40), START)
v *= db(-18.8) / rms(v[np.abs(v[:, 0]) > .02]); env = smooth(np.abs(v[:, 0]), 9600); mu *= db(-7) * (1 - .46 * np.clip(env / .05, 0, 1))[:, None]
pre = float(os.environ.get('PRE', '1.72')); x = np.tanh((v + fx * .55 + air * .8 + mu) * pre); x *= .885 / np.abs(x).max(); sf.write(out, x, SR)
for name, b in (('voice', v), ('music', mu), ('effects', fx * .55), ('outside', air * .8)): sf.write(out.replace('.wav', f'.{name}.wav'), b * .9, SR)
print('seconds', round(N / SR, 2), ' music under the voice, dB:', [round(20 * np.log10((rms(mu[n(a):n(b)]) + 1e-9) / rms(v[n(a):n(b)]))) for a, b in ((1, 5), (10, 13), (18, 23), (26, 32), (39, 42), (43, 48), (50, 53), (55, 60), (62, 64))])
