"""The finished sound. Recordings only, nothing synthesised.
   python -I sound.py <voice.wav> <cues.json> <sfx dir> <magic flute.wav> <coriolan.wav> <out.wav>
   Music: Mozart, the overture to The Magic Flute, a real orchestra (Musopen, public domain). It opens on a chord, like a bulletin, and stops dead before "How many have you got?".
   After that: Beethoven, the opening of Coriolan, same collection. Single chords, never cheerful, and nothing at all under "Adapt"."""
import sys, json, glob, os, subprocess, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt
from scipy.ndimage import uniform_filter1d as smooth
voice, cues, SFX, music, heavy, out = sys.argv[1:7]; SR = 48000; Q = {c['id']: c for c in json.load(open(cues))}; here = os.path.dirname(os.path.abspath(__file__))
T = json.loads(subprocess.run(['node', '--input-type=module', '-e', f"const c=await import('file://{here}/clock.js');console.log(JSON.stringify(c.T))"], capture_output=True, text=True, check=True).stdout)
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
def bed(name, a, b, g, i=.4, o=.3, rate=1.0, pan=0, off=0, thin=0):              # a real recording, looped for as long as the scene lasts. g is its loudness, not its peak
    if ('bed', name) not in bank: y = load(next(p for p in sorted(glob.glob(SFX + '/*')) if name in os.path.basename(p))); m = n(.06); y[:m] = y[:m] * np.linspace(0, 1, m)[:, None] + y[-m:] * np.linspace(1, 0, m)[:, None]; y = y[:-m]; bank['bed', name] = y / rms(y)
    y = bank['bed', name]; q = (np.arange(n(b - a)) * rate + n(off)) % (len(y) - 1); y = np.c_[[np.interp(q, np.arange(len(y)), y[:, c]) for c in (0, 1)]].T; y = tiny(y) * 1.5 if thin else y
    put(fx, fade(y * db(g), i, o) * np.array([1 - max(0, pan), 1 + min(0, pan)]), a)

for k in ('look', 'motm', 'jet'): S('air-whoosh', T[k] - .24, -9, 1.35, .6, .25); S('Thunk_1', T[k] + .02, -10, .95)
# a full ground, a long way off. It leaves when "you" are alone, comes back to watch you lose, and is there when you score
bed('stadium-crowd-applause', 0, T['jet'], -37, .2, .3, .62, 0, .4); bed('stadium-crowd-applause', T['crowd'], T['you'] - .4, -38, .3, .06, .62, 0, .8); bed('stadium-crowd-applause', T['admin'], T['tired'], -37, .3, .3, .62, 0, .5); bed('stadium-crowd-applause', T['front'], T['dark'], -34, .3, .04, .7, 0, .5)
# the change: every rod spins, and lands on cones
for i in range(6): S('light-switch-click-off', .30 + i * .27, -21, 1.0 + .05 * (i % 3), .08, .04)
S('record-rewind-whoosh', T['spin'] - .06, -9, 1.15, T['cones'] - T['spin'] + .12, .08)
for i in range(22): S('light-switch-click.', T['spin'] + (T['cones'] - T['spin']) * (i / 22) ** .9, -19, 1.2 + .5 * np.sin(np.pi * i / 22), .06, .03, float(rng.uniform(-.5, .5)))
for i in range(4): S(f'impactPlate_heavy_00{i}', T['cones'] + .07 + i * .035, -11 - i, 1.1 + .1 * i)
S('Stomp', T['cones'] + .08, -11)
# nobody noticed. Then somebody does
for i in range(3): S('popping-squeak', T['glance'] + i * .06, -24, 1.5 + .2 * i, .2, .08, .4 - .4 * i)
S('triangle-open', T['twig'] + .02, -15, 1.0, 1.4, .8); S('popping-squeak', T['twig'] - .25, -18, .9, .35, .1)
S('impactWood_heavy_001', T['nil'] + .02, -13); S('impactWood_heavy_003', T['s1'], -13, 1.1)
for i in range(4): S('light-switch-click.', at('best') + .06 + i * .20, -12, 1.1 + .06 * i, .1, .05); S(f'cardSlide{i + 1}', at('best') + .04 + i * .20, -17)
S('Fine_Felt_Tip_Scribbles_1', T['shape'] + .10, -9, 1.15, 1.0, .1); S('impactWood_heavy_003', w('shape', 4), -13, 1.3)
for i in range(9): S(f'Classic_Swish_{1 + i % 3}', T['ball'] + .02 + i * .165, -18, 1.2 + .1 * (i % 3), .3, .12, .6 * (-1) ** i)
S('glass-ding', w('ball', 2) + .06, -16)
S('air-whoosh', T['cup'] - .30, -17, 1.5, .4, .1); S('impactPlate_heavy_001', T['cup'], -8, .9); S('jinglescript-sfx__bell-ding', T['cup'] + .02, -17, 1.1); S('jinglescript-sfx__applause', T['cup'] + .08, -17, 1, 1.3, .5)
S('camera-shutter-snap', T['cup'] + .42, -14); S('camera-shutter-snap', T['cup'] + .80, -16, 1.08); S('Gentle_Swish', T['cup'] + .38, -20)
bed('Air_Vent', T['jet'] - .05, T['pod'], -27, .1, .05, .8); S('Thunk_1', T['tag'] + .14, -9, 1.25); S('cash-register-closing', w('sold', 6) + .02, -13, 1.1, .8, .3)
bed('room-tone', T['pod'], T['crowd'], -30, .03, .05); S('light-switch-click.', T['pod'] + .06, -9, .8); S('mouth-pop', T['pod'] + .62, -26, .8)
# in fairness, there were eleven
for i in range(11): S('short-pop', w('least', 4) + .04 + i * .062, -13, .85 + .055 * i, .12, .05, -.5 + .1 * i)
S('camera-shutter-snap', w('least', 4) + .80, -9)
# you. A table, a light, and nobody else
S('impactPlate_heavy_002', T['you'] + .02, -13, .6, 1.2, .5); bed('room-tone', T['you'], T['admin'], -30, .05, .1, 1, 0, 2); S('popping-squeak', T['you'] + .55, -24, 1.1, .3, .1); S('popping-squeak', T['you'] + 1.28, -24, 1.0, .3, .1)
for i, k in enumerate(('in1', 'in2', 'in3', 'in4')): S('quick-air-whoosh', T[k] - .06, -11, 1.0 + .08 * i, .4, .15); S(f'impactPlate_heavy_00{i}', T[k] + .23, -13, 1.2 - .08 * i, .5, .2)
S('Gentle_Swish', at('acone') - .5, -19); S('light-switch-click.', at('acone') - .03, -10, .8); S('impactSoft_heavy_002', at('acone') + .02, -14, 1.2)
# the paperwork scores
S('Riffle_Pages_3', T['admin'], -13, 1.0, .9, .4); [S(f'cardSlide{1 + i % 8}', T['admin'] + .1 + i * .17, -21, float(rng.uniform(.8, 1.2)), pan=float(rng.uniform(-.7, .7))) for i in range(38)]
for i in range(6): S('light-switch-click.', at('eleven') + i * .11, -15, 1.2 + .05 * i, .07, .03)
for k in ('p1', 'p2', 'p3', 'p4'): S('Paper_Flutter.', T[k] - .28, -11, 1.3, .4, .1); S('fast-cloth-swish', T[k] - .02, -9, .9); S('stadium-crowd-applause', T[k] + .06, -19, 1, .9, .5)
for i in range(7): S(f'cardSlide{1 + i}', T['rows'] + i * .17, -12); S('impactWood_heavy_003', T['rows'] + .06 + i * .17, -20, 1.4)
S('Stomp', T['won'] + .10, -7); S('impactPunch_heavy_001', T['won'] + .10, -11)
S('impactPlate_heavy_000', T['sign'] + .10, -11, 1.2, .7, .2); S('light-switch-click.', T['sign'] + .13, -10, .9)
# ours: off the bench, onto the rods, through the pile
for i in range(4): S('glass-ding', T['drop'] + i * .10, -16, .80 + .11 * i); S(f'impactPlate_heavy_00{i}', T['drop'] + i * .10, -13, 1.3 + .1 * i, .4, .15)
for i in range(30): u = i / 30; S('Paper_Flutter' if i % 3 else f'cardSlide{1 + i % 8}', T['work'] - .1 + i * .036, -18 + 3 * np.sin(np.pi * u), float(rng.uniform(.9, 1.4)), .3, .12, float(rng.uniform(-.8, .8)))
for i in range(5): S(f'Classic_Swish_{1 + i % 3}', T['work'] + i * .22, -18, 1.3, .3, .1, .5 * (-1) ** i)
for i in range(3): S('short-pop', T['work'] + .30 + i * .24, -13, 1.1 + .1 * i); S('glass-ding', T['work'] + .32 + i * .24, -18, 1.1 + .12 * i)
S('impactPunch_heavy_000', T['shot'], -6); S('Classic_Swish_2', T['shot'] + .03, -13, 1.2); S('fast-cloth-swish', T['shot'] + .29, -8, .85); S('stadium-crowd-applause', T['shot'] + .30, -10, 1, T['dark'] - T['shot'] - .28, .03); S('jinglescript-sfx__applause', T['shot'] + .32, -14, 1, T['dark'] - T['shot'] - .30, .03)
# the lights go. One man, and something sliding past
S('impactPlate_heavy_004', T['dark'] + .01, -7, .55, 1.3, .7); S('light-switch-click-off', T['dark'], -9, .7)
S('Chair_Roll_1', T['road'] - .30, -15, .8, T['pass'] - T['road'] + .75, .25); S('impactSoft_heavy_001', T['pass'] + .53, -17, .9)
S('Gentle_Swish', T['top'] - .30, -12, .9); S('Gentle_Swish', T['logo'] + .02, -12); S('Classic_Swish_2', T['logo'] + .28, -17); S('Thunk_1', T['logo'] + .82, -12, 1.2); S('short-pop', T['cta'], -10); bed('room-tone', T['dark'] + .3, N / SR, -38, .4, 1.0, 1, 0, 5)
# the music. One chord to open the bulletin, then the quiet, busy fugue, which reaches the full orchestra on "eleven of them", and stops
m = load(music); m = m / np.percentile(np.abs(m), 99.5) * .7; lvl = lambda y, g: y * db(g) / rms(y)
put(mu, fade(lvl(m[n(1.55):n(2.75)], -14), .003, .85), 0)
STOP = at('many') - .92; O = 96.86 - STOP; y = m[n(O):n(96.86)]; e = np.sqrt(smooth((y ** 2).mean(1), n(2.0))) + 1e-6; want = db(np.interp(np.arange(len(y)) / SR, [0, 3, 14, 22.6, 23.2, STOP], [-27, -23, -21, -19.5, -15, -13.5])); put(mu, fade(y * np.clip(want / e, 0, db(20))[:, None], .5, .012), 0)
# Beethoven: a chord as our side comes on, one long held note while you score, and its slam as the lights go. Then nothing, until the logo
k = load(heavy); k = k / np.percentile(np.abs(k), 99.5) * .7; one = rms(k[n(3.35):n(3.75)])
hit = lambda at0, c, g, hold=1.0, lead=.03: put(mu, fade(k[n(c - lead):n(c + hold)] * db(g) / one, .004, .35), at0 - lead)
hit(T['ice'] + .05, 18.0, -14, 1.25); hit(T['dark'], 3.33, -13.5, .95, 2.6); hit(T['logo'] + .02, 19.42, -12.5, 1.5)
v *= db(-18.8) / rms(v[np.abs(v[:, 0]) > .02]); env = smooth(np.abs(v[:, 0]), 9600); talk = np.clip(env / .05, 0, 1); mu *= db(-3) * (1 - .55 * talk)[:, None]
for q in Q.values():                                                       # never on top of a word
    i, j = n(q['at'] - .04), n(q['end'] + .02); r = rms(mu[i:j]) / rms(v[i:j]); lim = db(-10)
    if r > lim: mu[max(0, i - n(.10)):j + n(.25)] *= (1 + (lim / r - 1) * np.interp(np.arange(max(0, i - n(.10)), j + n(.25)), [i - n(.10), i, j, j + n(.25)], [0, 1, 1, 0]))[:, None]
pre = float(os.environ.get('PRE', '1.72')); x = np.tanh((v + fx * .55 + mu) * pre); x *= .885 / np.abs(x).max(); sf.write(out, x, SR)
for name, b in (('voice', v), ('music', mu), ('effects', fx * .55)): sf.write(out.replace('.wav', f'.{name}.wav'), b * .9, SR)
print('seconds', round(N / SR, 2), ' music under the voice, dB:', {q['id']: round(20 * np.log10((rms(mu[n(q['at']):n(q['end'])]) + 1e-9) / rms(v[n(q['at']):n(q['end'])]))) for q in Q.values()})
print('effects under the voice, dB:', {q['id']: round(20 * np.log10((rms(fx[n(q['at']):n(q['end'])] * .55) + 1e-9) / rms(v[n(q['at']):n(q['end'])]))) for q in Q.values()})
