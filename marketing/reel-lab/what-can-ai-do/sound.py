"""python -I sound.py <song.wav> <drum samples> <effects> <out.wav> [folder for each effect on its own]
The song is Night Owl by Broke For Free: a real record, played as it was made. We only choose which part plays when, and how loud.
It sits underneath. The effects are the front of the sound, and there are gaps with nothing in them.
  0 to 8 beats    the bars just before the drums, held back
  8 to 72         the drums come in as the camera leaves the question. Quiet on the call, nearly gone when a customer goes cold
  72 on           the record's own ending, under the logo
The effects are the ones from ../what-we-do (each a different recording of a real thing, none used twice), moved to this film's timing.
Most of the camera moves are silent. They land on the beat instead."""
import sys, os, re, glob, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, resample_poly, fftconvolve
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from fractions import Fraction
SONG, SMP, FX, OUT = sys.argv[1:5]; EACH = sys.argv[5] if len(sys.argv) > 5 else None; SR = 48000
src = open(os.path.dirname(os.path.abspath(__file__)) + '/clock.js').read(); BT = 60 / float(re.search(r'BPM = ([\d.]+)', src)[1]); beats = {k: float(v) for k, v in re.findall(r'(\w+): ([\d.]+)', re.search(r'const B = \{(.*?)\}', src, re.S)[1])}; T = {k: v * BT for k, v in beats.items()}; LEN = T['end']; N = int(LEN * SR)
rng = np.random.default_rng(4); S_ = lambda k, d=0: T[k] + d * BT
def load(p):
    x, r = sf.read(p, always_2d=True); x = x[:, :2] if x.shape[1] > 1 else np.repeat(x, 2, 1)
    if r != SR: f = Fraction(SR, r); x = resample_poly(x, f.numerator, f.denominator, axis=0)
    return x / (np.abs(x).max() + 1e-9)
def filt(x, kind, f, o=2): return sosfilt(butter(o, np.asarray(f) / (SR / 2), kind, output='sos'), x, axis=0)
def pitch(x, st):
    if abs(st) < .01: return x
    r = 2 ** (st / 12); n = int(len(x) / r) - 1; i = np.arange(n) * r; j = np.minimum(i.astype(int), len(x) - 2); f = (i - j)[:, None]; return x[j] * (1 - f) + x[j + 1] * f
def env(x, a, rel): x = x.copy(); k = min(len(x) // 2, max(48, int(a * SR))); x[:k] *= (.5 - .5 * np.cos(np.linspace(0, np.pi, k)))[:, None]; r = min(len(x) // 2, max(240, int(rel * SR))); x[-r:] *= (.5 + .5 * np.cos(np.linspace(0, np.pi, r)))[:, None]; return x
def put(b, x, t, g=1., pan=0.):
    i = int(round(t * SR))
    if i < 0: x = x[-i:]; i = 0
    n = min(len(x), len(b) - i)
    if n > 0: b[i:i + n] += x[:n] * g * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 1.414
def lufs(x):
    y = filt(filt(x, 'highpass', 60), 'lowpass', 16000); y = y + .45 * filt(x, 'highpass', 1600); b = int(.4 * SR); p = np.array([(y[i:i + b] ** 2).mean(0).sum() for i in range(0, len(y) - b, b // 4)]); l = -.691 + 10 * np.log10(p + 1e-12); k = l > -70; g = -.691 + 10 * np.log10(p[k].mean()) - 10; return -.691 + 10 * np.log10(p[l > g].mean())
tt = np.arange(N) / SR; at = lambda pts: np.interp(tt, [p[0] for p in pts], [p[1] for p in pts])

# ------------------------------------------------ the song
DRUMS, TAIL = 59.5549, 59.5549 + 68 * 4 * BT                             # where they start in the record, and where they stop. It is 129.00 a minute, and so is the film
song = load(SONG); a = int((DRUMS - 8 * BT) * SR); h = int(T['logo'] * SR); music = np.zeros((N, 2)); music[:h] = song[a:a + h]; c = int(.012 * SR); q = int(TAIL * SR); e = song[q - c:q + N - h]; k = np.linspace(0, 1, c)[:, None]; music[h - c:h] = music[h - c:h] * (1 - k) + e[:c] * k; music[h:h + len(e) - c] = e[c:]
music = filt(music, 'highpass', 34); music = music - .30 * filt(music, 'lowpass', 85)   # a little less weight at the bottom: it was made for speakers bigger than a phone's
CUT = [(0, 900), (T['business'], 3800), (T['find'] - .4 * BT, 9000), (T['find'], 18000), (S_('call', -.6), 18000), (S_('call', .4), 1500), (S_('follow', -.8), 1900), (S_('follow', -.05), 18000), (S_('back', -.6), 18000), (S_('back', .6), 420), (S_('warm', -.1), 420), (S_('warm', .02), 18000), (LEN, 18000)]
fc = np.exp(np.interp(np.arange(0, N, 256) / SR, [k[0] for k in CUT], np.log([k[1] for k in CUT]))); z1 = np.zeros((1, 2, 2)); z2 = np.zeros((1, 2, 2)); m = np.zeros_like(music)
for i, f in enumerate(fc): q = butter(2, f / (SR / 2), 'low', output='sos'); y, z1 = sosfilt(q, music[i * 256:(i + 1) * 256], axis=0, zi=z1); y, z2 = sosfilt(q, y, axis=0, zi=z2); m[i * 256:(i + 1) * 256] = y
db = at([(0, -40), (.25, 3), (T['find'] - .05, 5), (T['find'], 0), (S_('call', -.6), 0), (S_('call', .5), -1), (S_('follow', -.1), 0), (S_('back', -.6), 0), (S_('back', .6), -4), (S_('warm', -.1), -4), (S_('warm', .05), 0), (T['board'], 0), (T['all'], 1), (T['logo'] - .01, 1), (T['logo'], 9), (LEN - 1.1, 7), (LEN - .03, -50)])
music = m * 10 ** (db / 20)[:, None]; full = music[int(T['find'] * SR):int(T['call'] * SR)]; music *= 10 ** ((-26 - lufs(full)) / 20)                    # this is the number that says how loud the music is
duck = np.ones(N)
for k, d in (('found', .75), ('send', .8), ('reply', .75), ('booked', .7), ('won', .7), ('warm', .75), ('all', .7), ('logo', .8)): i = int(T[k] * SR); L = int(.42 * SR); duck[i:i + L] = np.minimum(duck[i:i + L], 1 - (1 - d) * (1 - np.linspace(0, 1, L)) ** 1.4)
music *= duck[:, None]

# ------------------------------------------------ the effects
CUES = {}; SUB = np.zeros((N, 2))
def cue(name, rec, a, b, t, g=0., pan=0., st=0., lp=8500, hp=110, at=.002, rel=.12):
    """name: what it is on screen. rec: the recording. a to b: the part of it used. g: how loud, in dB, all measured the same way first"""
    f = glob.glob(f'{FX}/{rec}.wav') or [SMP + '/' + x for x in os.listdir(SMP) if x.endswith(rec + '.wav')]; x = load(f[0])[int(a * SR):int(b * SR)]
    x = env(filt(filt(pitch(x, st), 'lowpass', lp), 'highpass', hp), at, rel); w = max(960, int(.05 * SR)); p = np.sqrt(max(0, uniform_filter1d((filt(x, 'highpass', 300) ** 2).mean(1), w).max())); x = x * .10 / (p + 1e-6); pk = np.abs(x).max(); x *= min(1, .62 / pk)
    assert name not in CUES and all(rec != c[4] for c in CUES.values()), name; CUES[name] = (x, t, g, pan, rec)
def low(t, g, f=150, d=1.3): x = filt(load(glob.glob(SMP + '/*muffled-sub-drop.wav')[0]), 'lowpass', f)[:int(d * SR)]; put(SUB, env(x, .01, .4), t - .08, g)
POP = .18                                                                # in the picture a message lands this many beats after its word
cue('pull back from AI', 'soundkit__sfx__quick-air-whoosh', 0, 2, .06, -17, 0, -5, 3000, 120, .05, .3)
cue('a town full of people', 'crowd-816968', .27, 1.15, S_('find', -.12), -4, -.1, -2, 6500, 200); cue('the light looks through them', 'lens-236812', .3, 1.75, S_('look', -.2), -15, 0, -5, 3800, 300, .3, .35)
cue('found one', 'found-573160', 0, 1.8, S_('found', .02), -3, -.2, -3.2, 7000, 300, .001, .9); low(S_('found'), .5); cue('good fit', 'lego-670000', 0, .17, S_('fit', .1), 0, .35, -3, 6000, 120)
cue('writing', 'pencil-371026', .30, 1.60, S_('type'), -10, .1, 0, 7000, 300, .03, .1); cue('send', 'send-523230', .02, .6, S_('send', .04), -4, .3, 3, 7000, 200, .01, .2); cue('somebody answers', 'knock-351144', .055, .62, S_('reply', .02), -1, -.3, 1, 5200, 80)
cue('up through the others', 'fan-569069', .05, 1.05, S_('climb', .1), -1, 0, 0, 6000, 200, .01, .15); cue('keen', 'found-521332', 0, 1.0, S_('top', .02), -3, .35, 0, 7000, 200, .001, .5)
cue('it lands on Thursday', 'golf-512505', .905, 1.78, S_('booked'), 0, .15, 0, 7000, 90, .001, .2); low(S_('booked'), .8, 170, .8)
cue('psst', 'psst-377744', .50, .90, S_('hint', -.05), -1, .25, 0, 6500, 300, .01, .08)
cue('Friday', 'can-240218', .12, .72, S_('follow', POP), -2, .15, -1, 6500, 90); cue('Monday', 'cup-568758', .11, .68, S_('mon', POP), -1, .2, 0, 7000, 120, .001, .2); cue('Wednesday', 'clap-425682', 1.13, 1.62, S_('wed', POP), 0, -.1, 0, 6500, 120)
cue('the card goes across', 'run-581138', 2.78, 3.42, S_('lift', .45), -6, .1, 0, 5500, 150, .08, .15); cue('won', 'clink-673315', .278, 1.78, S_('won', .02), -1, .3, -1.4, 5200, 250, .001, .8); low(S_('won'), .5)
cue('gone quiet', 'down-159399', 0, .92, S_('back', -.1), -5, .1, -1.4, 2600, 70, .01, .4); cue('asking', 'soundkit__sfx__low-bubble-pop', 0, .5, S_('ask', .03), -8, .3, -2, 4500, 80); cue('warm again', 'match-423811', .015, 1.3, S_('warm'), -5, -.2, 0, 9000, 120, .001, .5); cue('back through the door', 'bell-879804', 0, 1.55, S_('warm', .55), -2, -.2, 0, 7000, 200, .001, .7); low(S_('warm'), .5, 170)
cue('back to see all of it', 'swell-498468', .22, 1.9, S_('board', -1.2), -11, 0, -11.3, 1800, 120, .5, 1.0); cue('one', 'switch-547515', .235, .60, S_('one', .85), 3, .4, -2, 7500, 80); cue('all eight', 'breaker-131599', .305, 1.7, S_('all', .58), -3, 0, -1, 5000, 60, .001, .8); low(S_('all', .6), .7, 190, 1.4)
cue('turned over', 'page-366513', 0, .6, S_('flip', .1), -13, 0, -4, 4200, 150, .05, .2); cue('the leaves open', 'leaves-540278', 0, .85, S_('logo', .05), -6, 0, -4, 5200, 250, .02, .35); cue('home', 'swell-447799', .80, 3.3, S_('logo', .3), -14, 0, -.2, 6000, 300, .35, 1.4)

# ------------------------------------------------ the mix
def room(x, sec, g, lo=350, hi=5200, pre=.012): n = int(sec * SR); ir = rng.standard_normal((n, 2)) * np.exp(-np.arange(n) / SR * 6.9 / sec)[:, None]; ir = filt(filt(ir, 'lowpass', hi), 'highpass', lo); ir /= np.sqrt((ir ** 2).sum(0)); p = int(pre * SR); w = np.stack([fftconvolve(x[:, c], ir[:, c])[:len(x)] for c in (0, 1)], 1); w = np.vstack([np.zeros((p, 2)), w])[:len(x)]; return x + g * w
fx = np.zeros((N, 2)); band = lambda x: filt(filt(x, 'highpass', 300), 'lowpass', 6000); end = at([(0, 1), (LEN - .8, 1), (LEN - .03, 0)])
for x, t, g, pan, _ in CUES.values(): put(fx, x, t, 10 ** ((g + 2.5) / 20), pan)      # set by hand against each other, not against the music
eff = room(fx, 1.5, .34) * end[:, None] + SUB * .42 * end[:, None]; m = music + eff; m = np.tanh(filt(m, 'highpass', 28) * 1.1) / 1.1; m[:480] *= np.linspace(0, 1, 480)[:, None]
gain = 10 ** ((float(os.environ.get('LOUD', -18)) - lufs(m)) / 20); m *= gain; tp = np.abs(resample_poly(m, 4, 1, axis=0)).max(1).reshape(-1, 4).max(1); g = np.minimum(1, .80 / np.maximum(maximum_filter1d(tp, 960), 1e-6)); g = uniform_filter1d(g, 480); m *= g[:, None]      # real peaks, between the samples too
sf.write(OUT, m, SR, subtype='PCM_24'); L = lambda x, a, b: round(lufs(x[int(a * SR):int(b * SR)] * gain), 1)
print('whole film', round(lufs(m), 1), 'peak', np.abs(m).max().round(3), 'limiter', round(-20 * np.log10(g.min()), 1), 'dB |', len(CUES), 'effects,', len({c[4] for c in CUES.values()}), 'recordings')
print('music on its own: question', L(music, 0, T['find']), 'tiles', L(music, T['find'], T['call']), 'call', L(music, T['call'], T['follow']), 'cold', L(music, T['back'], T['warm']), 'board', L(music, T['board'], T['logo']), 'logo', L(music, T['logo'], LEN))
if EACH:
    os.makedirs(EACH, exist_ok=True); a, b = band(music * gain), band(eff * gain); O = []
    for i, (n, (x, t, *_)) in enumerate(CUES.items()): sf.write(f'{EACH}/{i:02d} {n}.wav', x, SR); j = max(0, int((t + np.abs(x).max(1).argmax() / SR - .03) * SR)); w = int(.1 * SR); r = lambda v: 20 * np.log10(np.sqrt((v[j:j + w] ** 2).mean()) + 1e-6); O.append(f'{n} {r(b) - r(a):+.0f}')
    print('each effect over the music, in dB:', ' | '.join(O))
