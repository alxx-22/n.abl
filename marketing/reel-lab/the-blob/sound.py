"""The sound of the film. Everything here was recorded: a voice take, an orchestra playing Grieg (Musopen, public domain), and foley.
The narrator is a generated voice. Nothing else is.
python -I sound.py <story voice.wav> <ending voice.wav> <cues.json> <sfx dir> <mountain king.wav> <out.wav> [locked mix.wav]
The story's sound is finished and approved. Give its mix as the last argument and everything up to "Sounds familiar?" is copied from it, sample for sample."""
import sys, os, glob, json, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, resample_poly
from scipy.ndimage import minimum_filter1d, uniform_filter1d
voice, voice2, cues, SFX, HALL, out = sys.argv[1:7]; LOCKED = sys.argv[7] if len(sys.argv) > 7 else None; SR = 48000
Q = {c['id']: c for c in json.load(open(cues))}; JS = open(cues.replace('.json', '.js')).read(); LEN = float(JS.split('LENGTH = ')[1].split()[0]); HT = json.loads(JS.split('HITS = ')[1].split('\n')[0]); N = int(LEN * SR); T = np.arange(N) / SR
rng = np.random.default_rng(7); vo, mus, fx = (np.zeros((N, 2)) for _ in range(3)); db = lambda x: 10 ** (x / 20)
def load(p):
    y, sr = sf.read(p, always_2d=True); y = y if sr == SR else resample_poly(y, SR // np.gcd(SR, sr), sr // np.gcd(SR, sr), axis=0); return (y if y.shape[1] == 2 else np.repeat(y[:, :1], 2, 1))[:, :2]
def put(dst, t, y, g=1.0, pan=0.0):
    i = int(round(t * SR)); a = max(0, -i); y = y[a:]; i = max(0, i); y = y[:max(0, N - i)]; dst[i:i + len(y)] += y * g * np.array([1 - max(0, pan), 1 + min(0, pan)])
def fade(y, a=.004, b=.03):
    y = y.copy(); n, m = max(1, int(a * SR)), max(1, int(b * SR)); y[:n] *= np.linspace(0, 1, n)[:, None][:len(y)]; y[-m:] *= np.linspace(1, 0, m)[:, None][-len(y):]; return y
bank = {}
def S(name, t, g=-12, pan=0, rate=1.0, cut=None, start=0, tail=.03, dst=None):
    k = (name, start)
    if k not in bank:
        f = [p for p in sorted(glob.glob(SFX + '/*')) if name in os.path.basename(p)]
        if not f: raise SystemExit('no sound called ' + name)
        y = load(f[0]); e = np.abs(y).max(1); on = np.argmax(e > e.max() * .05); y = y[max(0, on - int(.002 * SR)):] if not start else y[int(start * SR):]; bank[k] = y / (np.abs(y).max() + 1e-9) * .7
    y = bank[k]
    if rate != 1: q = np.arange(0, len(y) - 1, rate); y = np.c_[np.interp(q, np.arange(len(y)), y[:, 0]), np.interp(q, np.arange(len(y)), y[:, 1])]
    if cut: y = y[:int(cut * SR)]
    put(fx if dst is None else dst, t, fade(y, .001 if not start else .02, min(tail, len(y) / SR / 2)), db(g), pan)
def bed(name, a, b, g, start=0, fi=.4, fo=.5, rate=1.0):
    f = [p for p in sorted(glob.glob(SFX + '/*')) if name in os.path.basename(p)][0]; y = load(f)[int(start * SR):]; n = int((b - a) * SR); y = np.tile(y, (n // len(y) + 1, 1))[:n]; y = sosfilt(butter(4, 260, 'highpass', fs=SR, output='sos'), y, axis=0); y = y / (np.sqrt((y ** 2).mean()) + 1e-9) * .1; put(fx, a, fade(y, fi, fo), db(g))   # no rumble: a low hum reads as a synth
w = lambda i, k: Q[i]['w'][k]; at = lambda i: Q[i]['at']; end = lambda i: Q[i]['end']

# ---- the voice, line by line
TAKE = {k: sosfilt(butter(2, 75, 'highpass', fs=SR, output='sos'), load(p), axis=0) for k, p in ((1, voice), (2, voice2))}
for c in Q.values():
    t = c['at']; V = TAKE[c.get('take', 1)]
    for a, b in c['segs']: put(vo, t, fade(V[int(a * SR):int(b * SR)], .006, .012)); t += b - a
rms = lambda x: np.sqrt((x ** 2).mean()); FAM = int((at('fam') - .2) * SR)
for i, j in ((0, FAM), (FAM, N)): v = vo[i:j]; vo[i:j] = v * .115 / rms(v[np.abs(v[:, 0]) > .02])       # both takes sit at the same level
e = np.sqrt(uniform_filter1d((vo[FAM:] ** 2).mean(1), int(.22 * SR)) + 1e-9); e = uniform_filter1d(np.clip(-19.5 - 20 * np.log10(e), -5, 9) * (e > .012) * .45, int(.12 * SR)); vo[FAM:] *= db(e)[:, None]      # a hand on the fader: the ends of his lines come up a little
vo = np.tanh(vo * 1.25) / 1.25

# ---- the music: a tiptoe, a chase, a dead stop
def level(M, to, k=.72):                                                # an orchestra whispers 25 dB under its loudest: bring the whispers up to where a phone can play them
    e = np.sqrt(uniform_filter1d((M ** 2).mean(1), int(1.6 * SR)) + 1e-10); return M * db(np.clip((to - 20 * np.log10(e)) * k, -8, 20))[:, None]
K0 = load(HALL); H, HE = level(K0, -16), level(K0, -14, .45)
T_BANK, T_LEGS, T_IN = w('bank', 5) - .04, w('bank', 10) - .04, at('window') - .04
def cutm(M, a, b, t, g, fi=.02, fo=.03): put(mus, t, fade(M[int(a * SR):int(b * SR)], fi, fo), db(g))
t_law = at('law') - .02; cutm(H, 5.50, 5.50 + t_law + .05, 0, -1, .02, .05)                                        # sneaking about: one take, dish to comment section
a0 = 101.24 - (at('biz') - t_law); cutm(H, a0, a0 + T_BANK - t_law, t_law, 0, .03, .02)                            # one take again, exam to bank, so the whole orchestra comes in on "running the business"
cutm(H, 135.12, 136.08, T_BANK - .03, 1.5, .004, .05); cutm(H, 136.10, 136.10 + T_IN - T_LEGS + .03, T_LEGS - .03, 1.5, .004, .25)   # its two great hits: the bank wakes, the bank stands up
cutm(H, 7.28, 7.28 + (at('else') + 1.0 - T_IN), T_IN + .35, -4, .5, .9)                                            # at the window: back to tiptoe
# the recap, the train and the logo are one piece: the last sixteen seconds of the recording, to its own final chord. timing.py laid the lines on its hits
A0, B0 = 145.36, 146.37; o = 135.14 - HT['grew']; X = A0 - o; STOP = end('you') + .06
cutm(HE, 134.98, A0 + .02, 134.98 - o, 2, .02, .03); cutm(HE, B0 - .01, 147.02, X - .01, 2, .02, .12)                # a bar comes out under the train
cutm(K0, 147.72, 151.4, HT['chord'] - (148.65 - 147.72), 1, .30, .9)                                               # a hush, then the roll, then the chord
cutm(HE, 140.02, 141.0, STOP - .02, 1, .003, .45)                                                                  # and one hit, for a full stop
env = np.convolve(np.abs(vo[:, 0]), np.ones(int(.12 * SR)) / int(.12 * SR), 'same')[::480]; env = np.clip(env / .05, 0, 1); k = np.exp(-1 / 28); d = np.zeros(len(env)); s = 0
for i, x in enumerate(env): s = max(x, s * k); d[i] = s
duck = np.interp(np.arange(N), np.arange(len(d)) * 480, d); story = (T < T_IN); mus *= (1 - .52 * story * duck)[:, None]

# ---- the lab
bed('Computer_Fan', 0, at('walk') + .1, -30, 5, .05, .3); bed('loop_bubbles', 0, at('walk'), -27, 0, .05, .4)
for i, t in enumerate([.02, .42, .9, 1.5, 2.05, 2.6]): S(f'slime-sfx__slime_{3 + i * 2:02d}', t, -10 + i * .4); S(['bubble-1-2', 'low-bubble-pop', 'mouth-bubble-pop-2', 'bubble-1.', 'low-bubble-pop', 'mouth-bubble-pop-2'][i], t + .07, -9, rate=.86 + i * .07)
S('Swish_3', w('small', 2) - .06, -13); S('Classic_Swish_1', w('green', 2) - .14, -11); S('slime-sfx__slime_12', w('green', 2) - .02, -9); S('bubble-1-2', w('green', 2) + .02, -9, rate=1.15)
poke = w('cute', 4) - .1; S('popping-squeak', poke, -11, rate=1.25, cut=.32); S('Plop_-_Airy_1', poke + .02, -9, cut=.6, tail=.2)
eye, hand, leg = w('eyes', 3) - .1, w('hands', 1) - .06, w('legs', 1) - .06; S('pop-lip-cork', eye, -5); S('pop-lip-cork', eye + .13, -5, rate=1.16); S('short-pop', eye + .34, -16)
S('fs-258269', hand, -5); S('cartoon-balloon-pop', hand + .1, -7, rate=1.1); S('Quick_Rise.', leg - .05, -11, rate=1.15, cut=.5, tail=.12); S('plop-2', leg + .05, -6); S('fs-447910', leg + .15, -8, rate=.9)
D = at('dish'); W1 = D + .35; hop = D + 1.35; land = hop + .52
for i in range(9): S(f'impactGlass_light_00{i % 5}', W1 + .04 + i * .115, -15 + i * .5, pan=(-1) ** i * .3, rate=.8 + .04 * (i % 3))
S('Fast_Rise_Fall', hop - .02, -14, rate=1.5, cut=.55, tail=.15); S('fast-cloth-whoosh', hop, -10); S('Plop_-_Viscous_3', land - .02, -7, cut=.5, tail=.2); S('Thunk_1', land, -7); S('glass-clink', hop + .06, -13, pan=-.4); S('glass-clink', hop + .4, -18, pan=-.4, rate=1.1)
i, t = 0, land + .28
while t < at('walk') - .05: S(f'footstep_wood_00{i % 5}', t, -11, rate=1.1); S(f'slime-sfx__slime_{1 + i % 9:02d}', t, -20); t += np.pi / 13; i += 1

# ---- the walk
bed('Outside', at('walk') - .05, at('book') - .05, -21, 10, .2, .15); t = at('walk') + np.pi / 13.2 / 2; i = 0; T2, T3, T4, T5 = at('street') + .28, at('street') + .98, at('book') - .1, at('comment') - .1
while t < at('law') - .1: S((f'footstep_wood_00{i % 5}' if t > T4 else f'footstep_concrete_00{i % 5}'), t, -10 + (t - at('walk')) * .5, rate=1.0 - (t - at('walk')) * .03); t += np.pi / 13.2; i += 1
for t, n in ((T2, 'whoosh__fs-683101'), (T3, 'whoosh__fs-169867'), (T4, 'whoosh__fs-683101'), (T5, 'whoosh__fs-264777')): S(n, t - .16, -9)
hits = [at('walk') + 1.27 + i * .2 for i in range(7)] + [T3 + .68 + i * .125 for i in range(9)] + [T4 + .54 + i * .1 for i in range(8)] + [T5 + .62 + i * .1 for i in range(10)]
for i, t in enumerate(sorted(hits)):
    if t < at('law') - .05: S(['mouth-bubble-pop-2', 'fs-258269'][i % 2], t, -20, pan=(-1) ** i * .25, rate=.85 + .8 * i / 34)
S('Riffle_Pages_3', T4, -9, cut=.9, tail=.3); S('jinglescript-sfx__page-turn', at('law') - .30, -6); S('Swish_6', at('law') - .24, -11)

# ---- the exam, the medal
ST = w('law', 4) + .02; S('Pen_Cap_Scribbles', at('law') + .02, -9, cut=ST - .3 - at('law'), rate=1.25); S('cardFan1', ST - .33, -12); S('impactWood_heavy_001', ST, -2); S('impactPlank_medium_000', ST, -7, cut=.4); S('Hardcover_Tap_1', ST, -6)
GO = ST + .42; S('Combo_1', GO - .06, -11); MD = w('maths', 2) - .04; S('fs-349504', MD, -13, cut=1.4, tail=.7); S('glass-ding', MD + .02, -12); S('jinglescript-sfx__applause', MD - .05, -15, cut=1.7, tail=.7); S('cloth-2', MD - .16, -12); S('champagne-cork-pop', MD + .03, -9)
# ---- the job
JB = at('job') - .32; S('Combo_1', JB - .06, -11); S('cloth-1', JB + .5, -12); S('punch-soft', JB + .55, -14); LY = w('job', 4) - .02; S('Swish_5', LY - .18, -11); S('bright-cloth-swish', LY - .03, -10, cut=.5, tail=.2); S('jinglescript-sfx__coin-drop', LY + .02, -20, rate=1.3)
DK = at('fast') - .16; S('Combo_4', DK - .16, -8); S('Keyboard_-_Typing_2', DK + .1, -7, rate=1.5, cut=at('cheap') - DK); S('Paper_Flutter.', at('fast'), -9, cut=1.0, tail=.3); S('Riffle_Pages_2', at('fast') + .1, -12, cut=.8)
CH = w('cheap', 2) - .02; S('jinglescript-sfx__coin-drop', CH, -5); S('Keyboard_-_Typing_2', at('slept'), -10, start=1.5, rate=1.3, cut=at('desk') - at('slept') + .3, tail=.3)
SP = [w('desk', 3), w('next1', 2) - .04, w('next2', 2) - .04]
for i, t in enumerate(SP + [SP[2] + k * .13 for k in range(1, 6)]):
    g = 0 if i < 3 else -5 - (i - 3); S(f'slime-sfx__slime_{2 + i:02d}', t - .22, -10 + g); S('plop-2' if i % 2 else 'fs-447910', t, -4 + g, rate=.9 + i * .08)
    if i < 3: S('Chair_Roll_3', t + .02, -9, start=.35, cut=.6, tail=.25, pan=.35); S(['Swish_1', 'Swish_6', 'Swish_3'][i], t - .2, -13)
# ---- the business, the bank
SN = w('biz', 4) - .05; S('Combo_2', at('biz') - .1, -8); S('Twirl_Smol_1', SN - .2, -9, cut=.6, tail=.2); S('Thunk_1', SN + .16, -4); S('popping-squeak', SN - .1, -17, rate=.7, cut=.4)
for i in range(12): S('light-switch-click.', at('biz') - .25 + i * .06, -20, rate=.9 + .02 * i, pan=(-1) ** i * .4)
S('Combo_4', at('bank') - .08, -6); S('money-bag-jingle', at('bank') + .02, -9)
t = at('bank') - .1; i = 0
while t < T_IN - .3: S(f'chipsHandle{1 + i % 6}', t, -14 + (4 if t > T_BANK else 0), pan=rng.uniform(-.6, .6), rate=rng.uniform(1.0, 1.4)); t += .13; i += 1
S('impactPlank_medium_000', T_BANK, -5); S('impactWood_heavy_002', T_BANK, -6); S('Plop_-_Viscous_1', T_BANK + .04, -5, cut=.9, tail=.4); S('cash-register', T_BANK + .3, -10, cut=1.3, tail=.4); S('pop-lip-cork', T_BANK + .22, -4); S('pop-lip-cork', T_BANK + .30, -4, rate=.9)
S('Wobble_Rise', T_LEGS - .1, -14, rate=1.6, cut=.55, tail=.2); S('impactPlank_medium_000', T_LEGS + .1, -6); S('impactWood_heavy_003', T_LEGS + .2, -7); S('Combo_4', T_IN - .55, -8)

# ---- the window. a night recorded outside, and switches
bed('Outside', T_IN - .05, at('fam') - .32, -20, 30, .3, .05); TH, GR, SNP = at('else') - .12, w('else', 1) + .1, end('else') + .42; OFF = SNP + .46; BLK = OFF + .42; S('Gentle_Swish', TH, -9, rate=.7)
for i in range(26): S('light-switch-click.', GR + .75 * (i / 26) ** .8, -17, pan=rng.uniform(-.8, .8), rate=rng.uniform(.85, 1.3))
for i, t in enumerate((OFF, OFF + .11, OFF + .2, OFF + .28)): S('light-switch-click-off', t, -5, pan=(-.4, .4, -.2, 0)[i], rate=(1.1, 1.05, 1, .95)[i])
S('light-switch-click-off', BLK, -2)

# ---- what was filmed
for i, t in enumerate([at('r2') - .13, at('r3') - .13, at('r4') - .13]): S(['Swish_1', 'Classic_Swish_1', 'Swish_6'][i], t - .12, -13)
bed('Computer_Fan', at('r3') - .13, at('r4') - .13, -20, 5, .04, .08); S('glass-clink', w('r4', 1) + .05, -14, rate=.9)
for k, t in enumerate([w('r3', 1) + .30, w('r5', 2) - .09, w('r5', 3) - .07, HT['money']]): S('camera-shutter-snap', t, -11, rate=1 + .05 * k)
S('jinglescript-sfx__coin-drop', w('r5', 4), -13); S('jinglescript-sfx__footstep-concrete', w('r2', 1), -7); S('jinglescript-sfx__footstep-concrete', w('r2', 1) + .42, -9)
# 2050: the year turns, the city's windows switch over, and it looks up
TN = w('new', 3); S('cardFan2', TN - .08, -5, rate=1.7)
for i in range(18): S('light-switch-click.', TN + .02 + .58 * (i / 18), -15, pan=rng.uniform(-.8, .8), rate=rng.uniform(.85, 1.3))
for d in (0, .04): S('light-switch-click-off', HT['eyes'] - .01 + d, -6, pan=(-.4, .4)[d > 0], rate=.7)

# ---- a train. an express, recorded on a platform in New York by Peter Stets: one take for the one that goes, another part of it for the one that is coming
R = load(sorted(glob.glob(SFX + '/*express_train*'))[0]); R = R / np.sqrt((R[int(25 * SR):int(33 * SR)] ** 2).mean()) * .1
def train(a, b, t, g, fi, fo, low=None):
    y = R[int(a * SR):int(b * SR)]; y = y if low is None else sosfilt(butter(2, low, 'lowpass', fs=SR, output='sos'), y, axis=0); put(fx, t, fade(y, fi, fo), db(g))
IN, GONE, CH = HT['adapt'], HT['hush'], HT['chord']
train(24.2, 24.2 + GONE + .22 - IN + .42, IN - .42, 10, .40, .34); train(36.0, 38.2, GONE - .10, 1, .10, 1.9, 900)   # in, past, and away down the tunnel
S('whoosh__fs-683101', IN - .20, -8); S('whoosh__fs-264777', GONE - .26, -7, rate=.85)
for i, t in enumerate((CH - .52, CH - .34, CH - .15)): S('light-switch-click-off', t, -1, pan=(.5, .2, -.3)[i], rate=(.80, .74, .62)[i]); S('Thunk_1', t, -9, pan=(.5, .2, -.3)[i], rate=(1.0, .9, .75)[i])
train(18.6, 20.2, CH - .05, 13, .12, .55); train(79.0, 79.0 + LEN - CH - .3, CH + .3, -4, 1.0, 1.2, 1400); L0 = CH + .80                                                              # the next one

# ---- the light, the leaves, the leaf
S('whoosh__fs-169867', L0 - .34, -9); S('low-bubble-pop', L0 - .02, -11, rate=.9)
for i, t in enumerate((0, .10, .16)): S('Swish_5', L0 + t, -14, rate=.9 + i * .1, pan=(0, -.5, .5)[i])
S('Classic_Swish_2', L0 + .62, -11); S('Thunk_1', L0 + .92, -9, rate=1.1)

LOUD = 1.6; vo *= LOUD; mus *= .52 * LOUD; fx *= .62 * LOUD; mix = vo + mus + fx; thr = .77
lv = lambda x, i, j: 20 * np.log10(rms(x[i:j]) + 1e-6)
# the narrator is always clearly on top: whatever is under a line drops until it is at least this far below it
G = np.zeros(N)
for c in Q.values():
    i, j = int(c['at'] * SR), int(c['end'] * SR); want = 7.5 if c['id'][0] == 'r' else 10; pre, post = (-.05, -.03) if c.get('take', 1) == 2 else (.05, .10); d0 = lv(vo, i, j) - lv(mus + fx, i, j); G[max(0, i - int(pre * SR)):j + int(post * SR)] = np.minimum(G[max(0, i - int(pre * SR)):j + int(post * SR)], min(0, d0 - want))
G = uniform_filter1d(minimum_filter1d(G, int(.10 * SR)), int(.10 * SR)); mus *= db(G)[:, None]; fx *= db(G * .75)[:, None]; mix = vo + mus + fx; pk = np.abs(mix).max(1)
g = np.minimum(1, thr / np.maximum(pk, 1e-6)); g = uniform_filter1d(minimum_filter1d(g, int(.012 * SR)), int(.012 * SR)); mix = np.clip(mix * g[:, None], -.98, .98); mix[-int(.25 * SR):] *= np.linspace(1, 0, int(.25 * SR))[:, None]
if LOCKED:
    L0 = load(LOCKED); j = int((at('fam') - .22) * SR); n = int(.03 * SR); k = np.linspace(0, 1, n)[:, None]                # joined in the silence before the question
    print('level at the join, dB:', round(lv(L0, j, j + n), 1), round(lv(mix, j, j + n), 1)); mix[:j] = L0[:j]; mix[j:j + n] = L0[j:j + n] * (1 - k) + mix[j:j + n] * k
sf.write(out, mix, SR, subtype='PCM_24')
for n, x in (('voice', vo), ('music', mus), ('effects', fx)): sf.write(out.replace('.wav', f'-{n}.wav'), np.clip(x, -1, 1), SR)
print('voice over everything else, dB:', ' '.join(f"{c['id']}:{lv(vo, int(c['at'] * SR), int(c['end'] * SR)) - lv(mus + fx, int(c['at'] * SR), int(c['end'] * SR)):.0f}" for c in Q.values()))
print('seconds', round(N / SR, 2), 'peak', round(20 * np.log10(np.abs(mix).max()), 1), 'gain floor', round(20 * np.log10(g.min()), 1)); print('music under the pictures ends', round(T_IN, 2))
