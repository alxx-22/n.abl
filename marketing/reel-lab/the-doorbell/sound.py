"""The rough's sound: python -I sound.py <voice.wav> <cues.json> <sfx dir> <music.wav or -> <out.wav>. Recordings only."""
import sys, json, glob, os, subprocess, numpy as np, soundfile as sf
voice, cues, SFX, music, out = sys.argv[1:6]; SR = 48000; Q = {c['id']: c for c in json.load(open(cues))}
def load(p): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).reshape(-1, 2).copy()
v = load(voice); N = len(v); fx = np.zeros((N, 2)); mu = np.zeros((N, 2)); db = lambda g: 10 ** (g / 20); bank = {}
def S(name, t, g=-10, rate=1.0, cut=None, tail=.05, pan=0):
    if name not in bank: y = load(next(p for p in sorted(glob.glob(SFX + '/*')) if name in os.path.basename(p))); e = np.abs(y).max(1); y = y[max(0, np.argmax(e > e.max() * .05) - 96):]; bank[name] = y / np.abs(y).max() * .7
    y = bank[name]
    if rate != 1: q = np.arange(0, len(y) - 1, rate); y = np.c_[np.interp(q, np.arange(len(y)), y[:, 0]), np.interp(q, np.arange(len(y)), y[:, 1])]
    if cut: y = y[:int(cut * SR)]
    y = y.copy(); m = min(len(y), int(tail * SR)); y[-m:] *= np.linspace(1, 0, m)[:, None]; i = max(0, int(t * SR)); y = y[:max(0, N - i)]; fx[i:i + len(y)] += y * db(g) * np.array([1 - max(0, pan), 1 + min(0, pan)])
at = lambda i: Q[i]['at']; end = lambda i: Q[i]['end']; w = lambda i, k: Q[i]['w'][k]
def ring(t, g=-7): S('glockenspiel-chime', t, g, 1.0, .9, .5); S('glockenspiel-chime', t + .30, g, .794, 1.3, .8)
ring(.04); ring(end('mt1') + .20); ring(end('mt2') + .18); ring(at('rain') - .44)
S('plop-2', .32, -9); S('Thunk_1', w('case', 4) - .06, -9); S('fast-cloth-whoosh', at('help') - .3, -13); S('pop-lip-cork', at('help') - .12, -9); S('fast-cloth-whoosh', at('seven') - .14, -10)
for i in range(7): S('short-pop', w('seven', 2) + i * .07, -13, 1 + i * .09)
for q, f in (('mt1', .12), ('mt2', .02), ('mt3', .02)): S('Swish_3', at(q) - .3, -15); S('clean-mouth-pop', w(q, 1) + f, -7)
S('slime_05', end('mt1') + .34, -14); S('fast-cloth-whoosh', w('fixed', 2) - .12, -10); S('glass-ding', w('fixed', 2) + .1, -13, 1.2, .9, .4)
S('Fine_Felt_Tip_Scribbles_1', at('paint') + .1, -9, 1.2, end('paint') - at('paint'), .2); S('Swish_1', at('tax') - .14, -12); S('Paper_Flutter.', at('tax'), -10, 1.2, 1.2, .3); S('Riffle_Pages_3', at('tax') + .9, -12, 1, .8, .2); S('impactWood_heavy_001', w('tax', 5), -3)
for k in ('rain', 'snow', 'xmas'): S('Classic_Swish_1', at(k) - .14, -11)
S('Air_Vent', at('rain') - .06, -20, 1.6, 1.3, .1); S('glockenspiel-chime', at('xmas'), -15, 1.5, 1, .5); S('cartoon-balloon-pop', w('xmas', 4) + .05, -10)
S('impactSoft_heavy_001', at('big'), -5); S('impactSoft_heavy_003', at('big') + .8, -4); S('popping-squeak', w('big', 10) - .1, -14, .8)
S('Outside', at('morn') - .22, -19, 1, at('open') - at('morn') + .1, .3)
S('light-switch-click.', at('open') + .02, -5, .8); S('Woom_2', at('open') + .1, -13, 1, 1.2, .5); S('Outside', at('next') - .2, -17, 1, at('h1') - at('next'), .3); S('Combo_4', w('next', 2) - .16, -8); S('bell-ding', w('come', 4), -12)
for k, i in (('h1', 0), ('h2', 1)):
    for j in range(5): S('light-switch-click.', w(k, 3) - .28 + j * .11, -11, .9 + .05 * j, pan=(-1) ** j * .5); S('plop-2', w(k, 3) - .26 + j * .11, -14, .8 + .08 * j)
S('door-close-1', w('stop', 3) - .02, -2); S('impactSoft_heavy_004', w('stop', 3) + .05, -5)
for k in ('wrote', 'drew', 'spoke', 'worked', 'ys', 'this', 'door', 'left'): S('Swish_5', at(k) - .2, -15)
S('light-switch-click-off', end('left') + .1, -5); S('light-switch-click.', end('left') + .42, -4, .8); S('Woom_2', end('left') + .5, -14, 1, 1.4, .6); S('Classic_Swish_2', end('left') + 1.2, -12); ring(end('you') + .55, -5)
if music != '-':
    m = load(music); a, b, g = map(float, os.environ.get('MUS', '0 1 -16').split()); T = at('morn') - .1; y = m[int(a * SR):int((a + T) * SR)]; y = y * .115 * db(g) / np.sqrt((y ** 2).mean()); n = int(.25 * SR); y[-n:] *= np.linspace(1, 0, n)[:, None]; mu[:len(y)] = y
v *= .115 / np.sqrt((v[np.abs(v[:, 0]) > .02] ** 2).mean()); env = np.convolve(np.abs(v[:, 0]), np.ones(7200) / 7200, 'same'); mu *= (1 - .45 * np.clip(env / .05, 0, 1))[:, None]
x = np.tanh((v + fx * .55 + mu) * 1.15); x *= .89 / np.abs(x).max(); sf.write(out, x, SR); print('seconds', round(N / SR, 2))
