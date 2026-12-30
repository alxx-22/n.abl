"""The finished sound. Recordings only, nothing synthesised.
   python -I sound.py <voice.wav> <cues.json> <sfx dir> <liberty bell.wav> <coriolan.wav> <out.wav>
   Music: Sousa, The Liberty Bell, a real brass band (United States Marine Band, public domain). It marches along under the football as if all of this were normal,
   stops dead for the flat punchlines, and runs down like a dying record when Dalot's shot arrives. There is none left by "That's the problem".
   After the turn: Beethoven, the opening of Coriolan (Musopen, public domain). Single chords, never cheerful, and nothing at all under "Adapt"."""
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

for k in ('bruno', 'half'): S('air-whoosh', T[k] - .24, -10, 1.35, .6, .25); S('Thunk_1', T[k] + .02, -11, .95)
CR = 'stadium-crowd-applause'                                              # a full ground, a long way off. It leaves for space, and for good when the match is over
for a, b, g in ((0, T['sky'] + .2, -37), (T['bruno'], T['hang'], -37), (T['back'], T['prob'] + .5, -35)): bed(CR, a, b, g, .2, .3, .62, 0, .4)
# the opening: another L, and another, faster and faster, and round to see who is left
for i in range(21): S('cardSlide2' if i % 2 else 'Woodblock', .12 + 3.0 * (i / 21) ** .62, -17 + .12 * i, .85 + .018 * i, .16, .06, float(rng.uniform(-.5, .5)))
S('impactWood_heavy_004', .10, -14, .9); S('Classic_Swish_1', T['rev'] - .14, -10, 1.0); S('Thunk_1', T['rev'] + .06, -12, 1.1)
for i in range(6):
    if T['rev'] + .34 + i * .34 < T['sag'] - .2: S('impactPlank_medium_000', T['rev'] + .34 + i * .34, -15, 1.1 + .12 * (i % 2), .2, .08, .35 * (-1) ** i)
S('fast-cloth-swish', T['sag'] - .02, -12, .85); S(CR, T['sag'] + .02, -17, 1.05, T['twig'] - T['sag'] + .04, .06); S('popping-squeak', T['twig'] + .02, -20, .75, .3, .1); S('Fast_Drop', T['twig'] + .10, -26, .9, .6, .15)
# the ball rolls over, the ground stands up, and everybody has the same idea
S('impactSoft_heavy_000', T['ball'], -14, 1.2, .2, .08); S('fast-cloth-whoosh', T['up'], -13, .7, .6, .2); S(CR, T['shout'], -13, .95, T['boot'] - T['shout'] - .05, .10)
for i, d in enumerate((.08, .27, .42, .48)): S('short-pop', T['shout'] + d, -14, .9 + .1 * i, .12, .05, (.4, -.4, -.4, .4)[i])
S('low-bubble-pop', T['shoot'], -13, .8); S('impactPunch_heavy_000', T['boot'], -4, .85); S('deep-bass-thump', T['boot'], -9); S('Classic_Swish_2', T['boot'] + .03, -9, .8)
# up. The ground gets smaller, then there is no air to carry any of it
bed('air-whoosh', T['sky'], T['sky'] + 1.1, -25, .05, .5, .55); S('light-rope-whoosh', T['sky'] + .04, -12, .7, .9, .4)
for i in range(4): S('light-switch-click-off', T['sky'] + .42 + i * .125, -13, 1.0 + .08 * i, .08, .04)
S('glass-ding', T['sky'] + .93, -13, .75, 1.2, .8)
# a complaint, and the man it is about
S('short-pop', T['arms'] + .04, -13, .95); S('quick-air-whoosh', T['twin'] - .04, -9, .95, .4, .15); S('Thunk_1', T['twin'] + .20, -11, 1.1, pan=.4); S('short-pop', T['twin'] + .20, -13, 1.05, pan=.4); S('short-pop', T['twin'] + .30, -13, .92, pan=-.4)
for i in range(9):
    if T['arms'] + i * .25 < T['card'] - .1: S('fast-cloth-swish', T['arms'] + .05 + i * .25, -21, 1.2 + .1 * (i % 2), .2, .08, (-.3 if T['arms'] + i * .25 < T['twin'] or i % 2 else .3))
S('Hardcover_Tap', T['card'] + .10, -10, 1.0); S('Hardcover_Tap', T['card'] + .17, -10, 1.12); S(CR, T['card'] + .10, -21, 1.1, .9, .4)
# one fan. It grows, it nearly gets cut, it gets out. Cloth and rope, because that is what a lot of hair sounds like
for i in range(9): S('cloth-1' if i % 2 else 'cloth-2', T['fan'] + .30 + 2.9 * (i / 9) ** .72, -19 + .5 * i, 1.25 - .05 * i, .5, .15, (-.35, .35)[i % 2])
for i, (c, k) in enumerate((('until', 3), ('until', 4), ('until', 5))): S('glass-ding', w(c, k), -17, 1.0 + .12 * i, .4, .2)
S('glass-ding', T['four'], -12, 1.5, .9, .4); S(CR, T['four'], -15, 1.0, T['zero'] - T['four'] - .02, .03)
for i in range(3): S('light-switch-click.', T['four'] + .16 + i * .14, -12, 1.5, .08, .04, .4); S('Thunk_1', T['four'] + .16 + i * .14, -24, 1.9, .06, .04, .4)
S('Stomp', T['zero'], -9, .9); S('Fast_Drop', T['zero'] + .06, -24, .9, .5, .15, .3)
S('light-rope-whoosh', T['flood'] - .10, -11, .62, 1.3, .4); S('fast-cloth-whoosh', T['flood'] + .02, -13, .55, 1.2, .3); S('deep-bass-thump', T['flood'] + .04, -13); S(CR, T['flood'] + .25, -23, .82, 1.75, .3)
for i in range(6): S('cloth-1' if i % 2 else 'cloth-2', T['flood'] + .15 + i * .30, -20, .72 + .05 * (i % 3), .6, .2, (-.4, .4)[i % 2])
S('short-pop', T['flood'] + .88, -12, .85)
bed('air-whoosh', T['orbit'], T['half'] - .1, -33, .1, .4, .45); S('light-rope-whoosh', T['orbit'] - .06, -13, .5, 1.6, .5, 0, 900); S('glass-ding', T['orbit'] + .30, -15, .70, 1.2, .8); S('impactPlate_heavy_002', T['orbit'] + .62, -19, .8, .6, .3, -.3, 1500); S('short-pop', T['orbit'] + 1.02, -12, .95, pan=.3)
# three changes: a board, three suits, one drawing
for i in range(3): S('light-switch-click.', T['chg'] + i * .24, -9, 1.0 + .06 * i, .2, .08); S('glass-ding', T['chg'] + i * .24, -21, 1.0 + .12 * i, .3, .15)
for i in range(3): S('Quick_Rise.', T['mans'] - .04 + i * .13, -26, .95 + .1 * i, .3, .1, .4 - .4 * i); S('short-pop', T['mans'] + .14 + i * .13, -12, .85 + .1 * i, pan=.4 - .4 * i)
for i in range(3): S('Stomp', T['same'] + .20 + i * .08, -9, 1.0 - .04 * i, pan=.4 - .4 * i); S('impactWood_heavy_001', T['same'] + .20 + i * .08, -12, .95 + .05 * i, .4, .15, .4 - .4 * i)
# up front, over everybody, both ways
for t0, g in ((T['lift'], 0), (T['both'] + .16, 2)): S('light-rope-whoosh', t0, -10 + g, .95, .7, .2); S('fast-cloth-whoosh', t0 + .06, -13 + g, .9, .6, .2); S('impactPlate_heavy_001', t0 + .66, -10 + g, .9, .5, .2); S('impactWood_heavy_000', t0 + .66, -11 + g, .85); S('short-pop', t0 + .34, -15, 1.0)
# still up there. No air, no crowd, one ball having second thoughts
S('glass-ding', T['hang'] + .12, -14, .70, 1.0, .7); S('Fast_Drop', T['back'] - .46, -17, .85, .46, .06)
S('snare-drumroll', T['back'], -21, 1, T['hit'] - T['back'] - .02, .03); bed('air-whoosh', T['hit'] - .75, T['hit'], -22, .5, .02, .8); S('light-rope-whoosh', T['hit'] - .52, -8, .8, .52, .03)
S('impactPunch_heavy_000', T['hit'], -4, .75); S('deep-bass-thump', T['hit'], -7); S('impactWood_heavy_003', T['hit'], -9, .7); S('fast-cloth-swish', T['hit'] + .29, -8, .8); S('impactPlate_heavy_002', T['hit'] + .32, -20, 1.1, .5, .3); S('Stomp', T['own'] + .10, -7)
S('impactWood_heavy_003', T['prob'] + .10, -15); S('impactWood_heavy_003', T['prob'] + .20, -16, 1.1); S('glass-ding', T['scored'] + .02, -14, 1.2, .5, .3); S('Stomp', T['lose'] + .10, -7); S('Stomp', T['lose'] + .27, -6, .92)
# you, and you. The same table, and no crowd
S('light-switch-click.', T['you'] + .04, -7, .8); S('impactPlate_heavy_002', T['you'] + .04, -17, .6, 1.2, .5); bed('room-tone', T['you'], T['ice'], -30, .05, .1, 1, 0, 2)
i = 0
while T['you'] + .30 + i * .30 < T['self'] - .05: S('impactPlank_medium_000', T['you'] + .30 + i * .30, -15, 1.0 + .12 * (i % 2), .2, .08, .35 * (-1) ** i); i += 1
for i in range(4): S('cardSlide2', Q['day']['w'][3] + (i + 1) * .20, -15, 1.0 + .06 * i, .2, .08)
S('impactSoft_heavy_002', T['self'] + .04, -9, .9)
for i in range(8):
    if T['self'] + .1 + i * .19 < T['team'] - .05: S(f'impactSoft_heavy_00{i % 5}', T['self'] + .10 + i * .19, -15, 1.1, .2, .08, .3 * (-1) ** i); S('popping-squeak', T['self'] + .14 + i * .19, -27, .6 + .05 * (i % 3), .2, .08)
for i, d in enumerate((.12, .28, .48)): S('short-pop', T['team'] + d, -12, .85 + .1 * i, pan=(-.4, .4, 0)[i])
i = 0
while T['team'] + i * .17 < T['notp'] - .05: S('impactPunch_heavy_003' if i % 2 else 'impactSoft_heavy_000', T['team'] + i * .17, -14, float(rng.uniform(.9, 1.3)), .2, .08, float(rng.uniform(-.6, .6))); i += 1
S('Gentle_Swish', T['notp'] - .04, -11, .8); S('Pen_Cap_Scribbles', T['sys'], -11, 1.5, .8, .1); S('Fine_Felt_Tip', T['sys'] + .02, -11, 1.3, .8, .1)
# one signing, then the rest of the side. Every landing pulls some arrows straight
LD = [T['drop'], w('more', 1), w('more', 3), w('more', 4) + .10]
for i, t0 in enumerate(LD): S('glass-ding', t0, -13, .80 + .11 * i, pan=(-.2, -.4, .4, .4)[i]); S(f'impactPlate_heavy_00{i % 4}', t0, -12, 1.25 + .08 * i, .4, .15); S('Classic_Swish_1' if i % 2 else 'Swish_1', t0 + .06, -15, 1.1 + .06 * i, .4, .15)
S('impactPunch_heavy_003', T['one'], -10, 1.1); S('low-bubble-pop', T['one'] + .06, -14, .9); S('impactSoft_heavy_000', T['one'] + .34, -14, 1.2, .2, .08)
r0, r1 = w('more', 5) + .30, T['dark'] - .42
for i in range(8): S('impactPunch_heavy_003', r0 + i * (r1 - r0) / 8, -13 + .5 * i, 1.0 + .05 * i, .2, .08, (0, .5, .2, 0, -.2, -.5, -.2, 0)[i])
S('fast-cloth-swish', r1, -9, .85); S(CR, r1, -14, 1, T['dark'] - r1 + .02, .05)
# through the door. Steps on grass, and a shutter
bed('Outside', T['dark'], T['logo'], -36, .3, .4)
for i in range(12): S(f'footstep_concrete_00{i % 5}', T['dark'] + .06 + i * .19, -17 - .8 * i, .9 + .05 * (i % 2), .2, .1, -.1, 2600)
S('Chair_Roll_1', T['shut'], -14, .72, T['still'] - T['shut'] + .05, .06); S('impactPlate_heavy_004', T['still'] - .02, -10, .7, .9, .5)
# the logo: a dot, three leaves, one leaf
S('Gentle_Swish', T['still'] + .10, -14, .9); s0 = lambda a: T['logo'] + (a - .12) * 1.1
for i in range(3): S('Paper_Flutter.', s0(.12) + i * .05, -17, 1.5 + .12 * i, .3, .12, (0, -.4, .4)[i])
S('Gentle_Swish', s0(.60), -13, 1.1); S('Thunk_1', s0(.84), -12, 1.2); S('short-pop', T['cta'], -10); bed('room-tone', T['logo'], N / SR, -38, .4, 1.0, 1, 0, 5)
# the march. Every entrance is the start of a phrase, every exit is a joke
m = load(music); m = m / np.percentile(np.abs(m), 99.5) * .7
def march(t0, t1, at0, a=-20, b=-20, stop=.05):                            # from t0 to t1, starting at0 seconds into the recording, its level drawn towards a, then b
    y = m[n(at0):n(at0 + t1 - t0)]; e = np.sqrt(smooth((y ** 2).mean(1), n(2.0))) + 1e-6; want = db(np.linspace(a, b, len(y))); return fade(y * np.clip(want / e, db(-14), db(16))[:, None] ** .8, .006, stop)
put(mu, march(0, T['sag'] - .16, .16, -18, -18, .03), 0)
A, B = T['rb'] + .02, T['twin'] - .05; y = march(A, B, 4.24, -21.5, -17, .03); i0, i1 = n(T['sky'] + .80 - A), n(T['bruno'] + .02 - A); w2 = np.interp(np.arange(len(y)), [i0, i0 + n(.12), i1 - n(.06), i1], [0, 1, 1, 0])[:, None]; put(mu, y * (1 - w2) + lp(y, 420) * w2 * .8, A)      # no air up there, so no brass
A = T['fan'] + .02; put(mu, march(A, T['zero'] - .02, 51.90, -20.5, -17, .02), A)             # stops when the streak does
A, B = T['flood'] + .55, T['half'] - .06; y = march(A, B, 51.90 + A - T['fan'], -24, -18, .05); i0 = n(T['orbit'] - A); w2 = np.interp(np.arange(len(y)), [i0, i0 + n(.06)], [0, 1])[:, None]; put(mu, y * (1 - w2) + lp(y, 420) * w2 * .8, A)
A = T['half'] + .02; put(mu, march(A, T['mans'] - .04, 35.92, -21, -19, .03), A)
A = T['last'] + .02; put(mu, march(A, T['hang'] - .02, 67.78, -21, -18, .03), A)
A, B = T['back'] + .02, T['hit'] - .01; p0 = 67.78 + T['hang'] - T['last']; put(mu, march(A, B, p0, -21, -18, .004), A); r = np.linspace(1, .18, n(.80)); q = n(p0 + B - A) + np.cumsum(r); z = np.c_[np.interp(q, np.arange(len(m)), m[:, 0]), np.interp(q, np.arange(len(m)), m[:, 1])]; put(mu, fade(z * db(-17) / rms(z), .004, .45), B)
# Beethoven: a chord as the system shows itself, one as our side comes on, and the slam as the lights go. Then nothing under "Adapt", until the logo
k = load(heavy); k = k / np.percentile(np.abs(k), 99.5) * .7; one = rms(k[n(3.35):n(3.75)])
hit = lambda at0, c, g, hold=1.0, lead=.03, stop=.35: put(mu, fade(k[n(c - lead):n(c + hold)] * db(g) / one, .004, stop), at0 - lead)
hit(Q['sys']['end'] + .02, 3.33, -15, .75, .03, .3); hit(T['ice'] + .62, 18.0, -14.5, 1.25); hit(T['more'] + .05, 19.42, -15.5, 1.3); hit(T['dark'], 3.33, -13.5, Q['adapt']['at'] - .04 - T['dark'], .35, .09)      # stops dead just before the word
hit(T['logo'] + .02, 19.42, -12.5, 1.5)
v *= db(-18.8) / rms(v[np.abs(v[:, 0]) > .02]); env = smooth(np.abs(v[:, 0]), 9600); talk = np.clip(env / .05, 0, 1); mu *= db(-3) * (1 - .55 * talk)[:, None]
for q in Q.values():                                                       # never on top of a word
    i, j = n(q['at'] - .04), n(q['end'] + .02); r = rms(mu[i:j]) / rms(v[i:j]); lim = db(-10)
    if r > lim: mu[max(0, i - n(.10)):j + n(.25)] *= (1 + (lim / r - 1) * np.interp(np.arange(max(0, i - n(.10)), j + n(.25)), [i - n(.10), i, j, j + n(.25)], [0, 1, 1, 0]))[:, None]
pre = float(os.environ.get('PRE', '1.72')); x = np.tanh((v + fx * .55 + mu) * pre); x *= .885 / np.abs(x).max(); sf.write(out, x, SR)
for name, b in (('voice', v), ('music', mu), ('effects', fx * .55)): sf.write(out.replace('.wav', f'.{name}.wav'), b * .9, SR)
print('seconds', round(N / SR, 2), ' music under the voice, dB:', {q['id']: round(20 * np.log10((rms(mu[n(q['at']):n(q['end'])]) + 1e-9) / rms(v[n(q['at']):n(q['end'])]))) for q in Q.values()})
print('effects under the voice, dB:', {q['id']: round(20 * np.log10((rms(fx[n(q['at']):n(q['end'])] * .55) + 1e-9) / rms(v[n(q['at']):n(q['end'])]))) for q in Q.values()})
