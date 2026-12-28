"""The finished sound. Recordings only, nothing synthesised.
   python -I sound.py <voice.wav> <cues.json> <sfx dir> <magic flute.wav> <coriolan.wav> <out.wav>
   Music: Mozart, the overture to The Magic Flute, a real orchestra (Musopen, public domain). It opens on a chord, like a bulletin, and stops dead before "Did you?".
   From the paperwork on: Beethoven, the opening of Coriolan, same collection. Never cheerful after the turn."""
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

for k in ('card', 'map', 'board', 'karen'): S('air-whoosh', T[k] - .24, -9, 1.35, .6, .25); S('Thunk_1', T[k] + .02, -10, .95)
# the snail, on camera
for i in range(4): S('camera-shutter-snap', .10 + i * .74, -21, 1.25)
S('impactSoft_heavy_001', .24, -9); S('slime_03', 1.3, -20, .8); S('slime_07', 2.4, -21, .8)
S('impactPunch_heavy_001', w('archie', 2) - .02, -11); S('stadium-crowd-applause', w('archie', 2), -21, 1, 2.5, 1.1)
for i in range(13): S('light-switch-click.', Q['fast']['at'] + .10 + i * .055, -19, 1.5 + .03 * i, .08, .04)
S('jinglescript-sfx__bell-ding', w('fast', 4) + .30, -20)
# the tracker
S('air-whoosh', w('left', 3) + .1, -15, .8, 1.0, .4); [S('short-pop', w('left', 4) + .1 + i * .12, -18, 1.1 + .15 * i, pan=.4 - .8 * i) for i in (0, 1)]
for i in range(15): S('light-switch-click-off', T['go'] + (T['arrive'] - T['go']) * i / 15, -25, 1.7, .06, .03)
S('Plop_-_Airy_1', w('lettuce', 4) + .04, -13, .9)
for k, r in (('arrive', 1.0), ('home', 1.12)): S('glass-ding', T[k] + .02, -14, r); S('cardSlide3', T[k] - .02, -12)
S('camera-shutter-snap', T['look'] + .35, -12); S('camera-shutter-snap', T['look'] + .78, -13, 1.06); S('slime_05', T['home'] + .1, -21, .8)
# the departure board
bed('Computer_Fan', T['board'], T['karen'], -34, .1, .1); [S('light-switch-click.' if i % 2 else 'light-switch-click-off', T['flip'] + i * .052, -11, 1.2 + .05 * i, .08, .04) for i in range(6)]; S('impactPlate_heavy_002', T['flip'] + .27, -15, 1.3); S('Thunk_1', T['best'], -10, .8)
# Karen. Rock, steel and a big slow fan
S('air-whoosh', T['deep'] - .55, -13, .55, 1.4, .4); S('impactPlate_heavy_000', T['deep'] + .10, -9, .6)
bed('Air_Vent', T['deep'] - .1, T['stop'] + .35, -28, .3, .5, .55); bed('express_train', T['deep'], T['stop'] + .30, -32, .4, .45, .5, 0, 3)
for i in range(int((T['stop'] - T['deep']) / .145)): S(f'impactMining_00{i % 5}', T['deep'] + .1 + i * .145 + float(rng.uniform(-.02, .02)), -26 + float(rng.uniform(-3, 1)), float(rng.uniform(.5, .66)), pan=float(rng.uniform(-.5, .5)))
S('metal-hammer-hit', T['name'] + .01, -12, .8); S('light-switch-click.', w('night', 2) + .1, -12); S('light-switch-click-off', Q['nothing']['at'] + .5, -12)
S('impactPlate_heavy_003', T['stop'] + .30, -15, .5); S('impactSoft_heavy_002', T['hat'], -13, 1.2); S('jinglescript-sfx__bell-ding', T['hat'] + .02, -16, 1.4)
for i in range(9): S('light-switch-click.', T['hat'] + .10 + i * .045, -20, 1.6, .06, .03)
S('impactWood_heavy_001', T['sign'], -8, 1.1); S('impactWood_heavy_003', T['sign'] + .34, -17, 1.2); S('impactWood_heavy_003', T['sign'] + .68, -22, 1.2)
# you. Just a room, and somebody working in it
bed('room-tone', T['you'] - .05, T['build'] + .1, -28, .05, .1, 1, 0, 2)
for i, t in enumerate((38.55, 38.82, 39.05, 41.95, 42.14, 42.98, 43.2)): S('light-switch-click-off', t, -17, 1.35 + .06 * (i % 3), .09, .04)
S('metal-hammer-hit', T['you2'] - .01, -17, .8); S('Thunk_1', T['you2'], -13, .85)
for i in range(11): S('light-switch-click.', Q['eleven']['at'] - .02 + i * .066, -16, 1.3 + .03 * i, .07, .03)
S('camera-shutter-snap', T['inv'], -12); S('Riffle_Pages_2', T['inv'] + .05, -13, 1.1, .7, .2); S('camera-shutter-snap', T['call'], -12); S('camera-shutter-snap', T['type'], -12); bed('Keyboard_-_Typing_2', T['type'], T['build'], -29, .03, .05); S('record-rewind-whoosh', T['again2'] - .12, -16, 1.2, .4, .15)
# the paperwork arrives, and leaves
for i in range(16): S(f'cardSlide{1 + i % 8}', T['build'] - .02 + i * .022, -12, float(rng.uniform(.8, 1.1)), pan=float(rng.uniform(-.7, .7)))
S('Riffle_Pages_3', T['build'], -9, 1.0, .7, .25); S('Paper_Flutter.', T['build'] + .05, -10)
bed('Air_Vent', T['cut'], T['hit1'], -25, .4, .3, .9)
for i in range(38): u = i / 38; S('Paper_Flutter' if i % 3 else 'paper-rip', T['cut'] + .15 + (T['done'] - T['cut'] + .3) * u, -21 + 3 * np.sin(np.pi * u), float(rng.uniform(.9, 1.4)), .3, .12, float(rng.uniform(-.8, .8)))
for i in range(3): S('glass-ding', Q['ai']['at'] + .27 + i * .34, -17, 1 + .12 * i); S('short-pop', Q['ai']['at'] + .25 + i * .34, -13, 1.1)
# adapt
S('slime_03', T['crawl'] + .3, -16, .75); S('slime_07', T['crawl'] + 1.0, -17, .75); S('slime_05', Q['snail']['at'] + .1, -16, .8)
S('Gentle_Swish', T['hit3'] + .06, -13); S('Classic_Swish_2', T['hit3'] + .30, -17); S('Thunk_1', T['hit3'] + .66, -12, 1.2); S('short-pop', T['cta'], -10); bed('room-tone', T['hit1'] + .6, N / SR, -38, .6, 1.0, 1, 0, 5)
# the music. One chord to open the bulletin, then the quiet, busy fugue, which reaches the full orchestra on "Christmas"
m = load(music); m = m / np.percentile(np.abs(m), 99.5) * .7; lvl = lambda y, g: y * db(g) / rms(y)
put(mu, fade(lvl(m[n(1.55):n(2.75)], -14), .003, .85), 0)
STOP = Q['did']['at'] - .92; O = 96.86 - STOP; y = m[n(O):n(96.86)]; e = np.sqrt(smooth((y ** 2).mean(1), n(2.0))) + 1e-6; want = db(np.interp(np.arange(len(y)) / SR, [0, 3, 20, 33.8, 34.6, STOP], [-27, -23.5, -21.5, -19.5, -15, -13.5])); put(mu, fade(y * np.clip(want / e, 0, db(20))[:, None], .5, .012), 0)
# Beethoven from here: a chord as the paper lands, one long held note for the drill, and its slam just before "Adapt". Then nothing, until the last chord
k = load(heavy); k = k / np.percentile(np.abs(k), 99.5) * .7; one = rms(k[n(3.35):n(3.75)])
hit = lambda at0, c, g, hold=1.0, lead=.03: put(mu, fade(k[n(c - lead):n(c + hold)] * db(g) / one, .004, .35), at0 - lead)
hit(T['build'] + .03, 18.0, -14, 1.25); hit(T['hit1'], 3.33, -13.5, .95, 3.2); hit(T['hit3'], 19.42, -12.5, 1.5)
v *= db(-18.8) / rms(v[np.abs(v[:, 0]) > .02]); env = smooth(np.abs(v[:, 0]), 9600); talk = np.clip(env / .05, 0, 1); mu *= db(-3) * (1 - .55 * talk)[:, None]
for q in Q.values():                                                       # never on top of a word
    i, j = n(q['at'] - .04), n(q['end'] + .02); r = rms(mu[i:j]) / rms(v[i:j]); lim = db(-10)
    if r > lim: mu[max(0, i - n(.10)):j + n(.25)] *= (1 + (lim / r - 1) * np.interp(np.arange(max(0, i - n(.10)), j + n(.25)), [i - n(.10), i, j, j + n(.25)], [0, 1, 1, 0]))[:, None]
pre = float(os.environ.get('PRE', '1.72')); x = np.tanh((v + fx * .55 + mu) * pre); x *= .885 / np.abs(x).max(); sf.write(out, x, SR)
for name, b in (('voice', v), ('music', mu), ('effects', fx * .55)): sf.write(out.replace('.wav', f'.{name}.wav'), b * .9, SR)
print('seconds', round(N / SR, 2), ' music under the voice, dB:', {q['id']: round(20 * np.log10((rms(mu[n(q['at']):n(q['end'])]) + 1e-9) / rms(v[n(q['at']):n(q['end'])]))) for q in Q.values()})
print('effects under the voice, dB:', {q['id']: round(20 * np.log10((rms(fx[n(q['at']):n(q['end'])] * .55) + 1e-9) / rms(v[n(q['at']):n(q['end'])]))) for q in Q.values()})
