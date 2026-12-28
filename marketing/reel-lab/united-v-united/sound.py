"""The finished sound. Recordings only, nothing synthesised.
   python -I sound.py <voice.wav> <cues.json> <sfx dir> <magic flute.wav> <coriolan.wav> <out.wav>
   Music: Mozart, the overture to The Magic Flute, a real orchestra (Musopen, public domain). It opens on a chord, like a bulletin, and stops dead before "And you do it every night".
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

for k in ('toss', 'half', 'strk'): S('air-whoosh', T[k] - .24, -9, 1.35, .6, .25); S('Thunk_1', T[k] + .02, -10, .95)
# a full ground, a long way off. It leaves when the two of "you" are alone, and comes back for one goal
for a, b in ((0, T['prob']), (T['job'], T['eve'] + .5)): bed('stadium-crowd-applause', a, b, -37 if a == 0 else -34, .2, .3, .62, 0, .4)
# kick-off. The same two rows, back and forth
for i in range(9):
    if .32 + i * .5 < T['flip'] - .1: S('impactPlank_medium_000', .32 + i * .5, -15, 1.1 + .12 * (i % 2), .2, .08, .35 * (-1) ** i); S('light-switch-click-off', .32 + i * .5, -19, 1.2, .06, .03)
S('Gentle_Swish', T['flip'] - .08, -14); S('Fast_Drop', T['sag'] + .30, -27, .9, .7, .15)
# one goal, twice
for h, happy in ((T['hit'], 1), (T['hit2'], 0)):
    S('impactPunch_heavy_000', h, -8); S('Classic_Swish_2', h + .03, -14, 1.2); S('fast-cloth-swish', h + .29, -9, .85)
    if happy: S('stadium-crowd-applause', h + .30, -13, 1, T['conc'] - h - .35, .4)
    else: S('popping-squeak', h + .72, -20, .8, .3, .1)
for k in ('p1', 'p2'): S('air-whoosh', T[k] - .02, -17, 1.6, .3, .12); S('short-pop', T[k] + .20, -11, 1.0 if k == 'p1' else .8)
S('Classic_Swish_1', T['same'] - .02, -13, 1.2); S('Classic_Swish_3', T['same'] + .06, -13, 1.1); S('impactPunch_heavy_000', T['same'] + .30, -13); S('short-pop', w('same', 3), -10, 1.2)
# the coin
S('coin-drop', T['toss'] + .28, -17, 1.3, .25, .1); S('Twirl_Smol_1', T['toss'] + .36, -15, 1.1); S('glass-ding', T['coin'] - .01, -9, 1.35, .9, .5); S('impactSoft_heavy_002', T['coin'] + .44, -9, .9); S('Stomp', T['coin'] + .52, -10); S('coin-drop', T['coin'] + .62, -16)
# three spins, one pass, nobody
for i in range(3): S('quick-air-whoosh', T['spin'] + .06 + i * .34, -12, 1.0 + .10 * i, .4, .15, .3 * (-1) ** i); S('short-pop', T['spin'] + .34 + i * .36, -15, .9 + .15 * i)
S('impactPunch_heavy_002', T['pass'], -9, 1.1); S('Classic_Swish_1', T['pass'] + .04, -15, 1.0); S('triangle-open', T['nobody'], -15, 1.0, 1.2, .7)
# the captain and the captain
for i in range(int((T['half'] - T['cap']) / .34)):
    t0 = T['cap'] + i * .34; S('popping-squeak', t0 + .04, -19, (.62, .80)[i % 2 if t0 > T['cap2'] else 0], .22, .08, .35 * (-1) ** i if t0 > T['cap2'] else 0); S('mouth-pop', t0 + .02, -21, .8 + .1 * (i % 3), .1, .04)
S('Classic_Swish_2', T['cap2'] - .06, -12, 1.1); S('cardSlide1', T['cap2'] + .46, -12); S('cardSlide2', T['cap2'] + .56, -12)
# both managers
for k in ('sk1', 'sk2'): S('Stomp', T[k] + .10, -7); S('impactWood_heavy_001', T[k] + .10, -12); S('short-pop', T[k] + .20, -17, .8)
for i in range(6): S(f'footstep_wood_00{i % 5}', T['swap'] + .06 + i * .16, -13, 1.1, pan=.4 * (-1) ** i)
for i in range(2): S('Stomp', T['hired'] + .10 + i * .09, -9, 1.2); S('glass-ding', T['hired'] + .12 + i * .09, -18, 1.1 + .2 * i)
for i in range(11): S('short-pop', T['eleven'] + .05 + i * .058, -13, .85 + .055 * i, .12, .05, -.5 + .1 * i)
S('air-whoosh', T['cup'] - .28, -16, 1.5, .4, .1); S('impactPlate_heavy_001', T['cup'], -9, .9); S('jinglescript-sfx__applause', T['cup'] + .06, -16, 1, 1.0, .4)
# ninety million pounds
S('impactPunch_heavy_003', T['miss'], -10); S('Classic_Swish_3', T['miss'] + .04, -13, .8); S('impactPunch_heavy_000', T['fin'], -7); S('fast-cloth-swish', T['fin'] + .29, -8, .85); S('jinglescript-sfx__applause', T['fin'] + .32, -15, 1, 1.1, .4)
S('Classic_Swish_2', T['saudi'], -13, .9); S('Thunk_1', T['shades'], -9, 1.25); S('glass-ding', T['shades'] + .02, -15, 1.4)
S('impactWood_heavy_003', T['prob'] + .10, -15); S('impactWood_heavy_003', T['prob'] + .20, -16, 1.1); S('Stomp', T['no1'] + .10, -7); S('Stomp', T['no2'] + .10, -6, .92)
# you, and you. A lamp, a table, and nobody else
S('light-switch-click.', T['you'] + .10, -7, .8); S('impactPlate_heavy_002', T['you'] + .10, -17, .6, 1.2, .5); bed('room-tone', T['you'], T['job'], -30, .05, .1, 1, 0, 2)
S('impactPunch_heavy_000', T['shot'], -7); S('Classic_Swish_2', T['shot'] + .03, -13, 1.2); S('fast-cloth-swish', T['shot'] + .29, -9, .85); S('stadium-crowd-applause', T['shot'] + .28, -14, 1, .75, .3)
S('Riffle_Pages_3', T['eve'], -14, 1.0, .9, .4); bed('room-tone', T['eve'], T['ice'], -30, .4, .1, 1, 0, 4)
for i in range(30): S(f'cardSlide{1 + i % 8}', T['eve'] + .05 + i * .095, -20, float(rng.uniform(.8, 1.2)), pan=float(rng.uniform(-.7, .7)))
for i in range(6): S('Paper_Flutter.', T['eve'] + .20 + i * .38, -14, 1.3, .4, .1, .4 * (-1) ** i)
S('Woodblock', T['hrs'] + .02, -16, .7); S('quick-air-whoosh', T['turn'] - .14, -11, .95, .4, .15); S('impactPlate_heavy_003', T['turn'] + .15, -12, .9, .6, .3)
# ours: onto the table behind you, then through the pile
for i in range(3): S('glass-ding', T['drop'] + i * .15, -15, .80 + .11 * i); S(f'impactPlate_heavy_00{i}', T['drop'] + i * .15, -13, 1.3 + .1 * i, .4, .15)
for i in range(30): S('Paper_Flutter' if i % 3 else f'cardSlide{1 + i % 8}', T['late'] - .06 + i * .038, -18 + 3 * np.sin(np.pi * i / 30), float(rng.uniform(.9, 1.4)), .3, .12, float(rng.uniform(-.8, .8)))
# home. Steps on grass, and a shutter
bed('Outside', T['home'], T['logo'], -36, .3, .4)
for i in range(11): S(f'footstep_concrete_00{i % 5}', T['home'] - .04 + i * (T['dark'] + 1.0 - T['home']) / 11, -15 - .7 * i, .9, .2, .1, -.1, 2600)
S('Chair_Roll_1', T['shut'], -14, .72, T['still'] - T['shut'] + .05, .06); S('impactPlate_heavy_004', T['still'] - .02, -10, .7, .9, .5)
# the logo: a dot, three leaves, one leaf
S('Gentle_Swish', T['still'] + .10, -14, .9); s0 = lambda a: T['logo'] + (a - .12) * 1.1
for i in range(3): S('Paper_Flutter.', s0(.12) + i * .05, -17, 1.5 + .12 * i, .3, .12, (0, -.4, .4)[i])
S('Gentle_Swish', s0(.60), -13, 1.1); S('Thunk_1', s0(.84), -12, 1.2); S('short-pop', T['cta'], -10); bed('room-tone', T['logo'], N / SR, -38, .4, 1.0, 1, 0, 5)
# the music. One chord to open the bulletin, then the quiet, busy fugue, which reaches the full orchestra as nobody wins, and stops
m = load(music); m = m / np.percentile(np.abs(m), 99.5) * .7; lvl = lambda y, g: y * db(g) / rms(y)
put(mu, fade(lvl(m[n(1.55):n(2.75)], -14), .003, .85), 0)
STOP = at('night') - .92; O = 96.86 - STOP; y = m[n(O):n(96.86)]; e = np.sqrt(smooth((y ** 2).mean(1), n(2.0))) + 1e-6; want = db(np.interp(np.arange(len(y)) / SR, [0, 3, STOP - 9, STOP - 1.5, STOP - .9, STOP], [-27, -23, -21, -19.5, -15, -13.5])); put(mu, fade(y * np.clip(want / e, 0, db(20))[:, None], .5, .012), 0)
# Beethoven: a chord as our side comes on, and the slam as the lights go. Then nothing under "Adapt", until the logo
k = load(heavy); k = k / np.percentile(np.abs(k), 99.5) * .7; one = rms(k[n(3.35):n(3.75)])
hit = lambda at0, c, g, hold=1.0, lead=.03: put(mu, fade(k[n(c - lead):n(c + hold)] * db(g) / one, .004, .35), at0 - lead)
hit(T['ice'] + .05, 18.0, -14, 1.25); hit(T['dark'], 3.33, -13.5, .95, min(2.6, T['dark'] - T['home'] + .5)); hit(T['logo'] + .02, 19.42, -12.5, 1.5)
v *= db(-18.8) / rms(v[np.abs(v[:, 0]) > .02]); env = smooth(np.abs(v[:, 0]), 9600); talk = np.clip(env / .05, 0, 1); mu *= db(-3) * (1 - .55 * talk)[:, None]
for q in Q.values():                                                       # never on top of a word
    i, j = n(q['at'] - .04), n(q['end'] + .02); r = rms(mu[i:j]) / rms(v[i:j]); lim = db(-10)
    if r > lim: mu[max(0, i - n(.10)):j + n(.25)] *= (1 + (lim / r - 1) * np.interp(np.arange(max(0, i - n(.10)), j + n(.25)), [i - n(.10), i, j, j + n(.25)], [0, 1, 1, 0]))[:, None]
pre = float(os.environ.get('PRE', '1.72')); x = np.tanh((v + fx * .55 + mu) * pre); x *= .885 / np.abs(x).max(); sf.write(out, x, SR)
for name, b in (('voice', v), ('music', mu), ('effects', fx * .55)): sf.write(out.replace('.wav', f'.{name}.wav'), b * .9, SR)
print('seconds', round(N / SR, 2), ' music under the voice, dB:', {q['id']: round(20 * np.log10((rms(mu[n(q['at']):n(q['end'])]) + 1e-9) / rms(v[n(q['at']):n(q['end'])]))) for q in Q.values()})
print('effects under the voice, dB:', {q['id']: round(20 * np.log10((rms(fx[n(q['at']):n(q['end'])] * .55) + 1e-9) / rms(v[n(q['at']):n(q['end'])]))) for q in Q.values()})
