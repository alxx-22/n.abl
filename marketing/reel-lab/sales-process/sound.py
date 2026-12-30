"""python -I sound.py <song.mp3> <drum samples> <effects> <out.wav> [folder for each effect on its own]
The song is Night Drive (Slowed) by Alex-Productions: a slowed phonk record, played as it was made. We choose which parts play, and how loud, and write pulse.json: how hard its bass is hitting in every frame, which is what the words swell to.
  0 to 6 beats     its quiet opening
  6 to 34          the first drop
  34 to 38         the record's own gap, which is when the private hint comes up
  38 to 50         the beat is back
  50 to 54         from later in the record, where it goes quiet: a customer has gone cold
  54 to 65.2       the second drop, when they answer
  65.1 to 66       the beat stops and rings out, while the next chord is heard backwards, rising, as everything folds into the square. Then the beat lands, and fades, under the logo
Every effect is a different recording of a real thing. Most of the camera moves are silent: they land on the beat instead."""
import sys, os, re, glob, json, numpy as np, soundfile as sf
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
def wet(x, sec, lo=300, hi=5200, seed=4): n = int(sec * SR); ir = np.random.default_rng(seed).standard_normal((n, 2)) * np.exp(-np.arange(n) / SR * 6.9 / sec)[:, None]; ir = filt(filt(ir, 'lowpass', hi), 'highpass', lo); ir /= np.sqrt((ir ** 2).sum(0)); return np.stack([fftconvolve(x[:, c], ir[:, c]) for c in (0, 1)], 1)
def lufs(x):
    y = filt(filt(x, 'highpass', 60), 'lowpass', 16000); y = y + .45 * filt(x, 'highpass', 1600); b = int(.4 * SR); p = np.array([(y[i:i + b] ** 2).mean(0).sum() for i in range(0, len(y) - b, b // 4)]); l = -.691 + 10 * np.log10(p + 1e-12); k = l > -70; g = -.691 + 10 * np.log10(p[k].mean()) - 10; return -.691 + 10 * np.log10(p[l > g].mean())
tt = np.arange(N) / SR; at = lambda pts: np.interp(tt, [p[0] for p in pts], [p[1] for p in pts])

# ------------------------------------------------ the song
DROP1, QUIET, H = 19.236, 89.755, os.path.dirname(os.path.abspath(__file__))   # where the drop is in the record, and where it goes quiet. It is 105.5 a minute, and so is the film
song = load(SONG); music = np.zeros((N, 2)); c = int(.30 * SR); a = int((DROP1 - T['find']) * SR); h = int((T['back']) * SR); music[:h] = song[a:a + h]; q = int(QUIET * SR); e = song[q - c:q + N - h]; k = np.linspace(0, np.pi / 2, c)[:, None]; music[h - c:h] = music[h - c:h] * np.cos(k) + e[:c] * np.sin(k); music[h:h + len(e) - c] = e[c:]
low_ = np.sqrt(uniform_filter1d((filt(music, 'lowpass', 130, 4) ** 2).mean(1), int(.03 * SR))); fr = low_[(np.arange(int(LEN * 60)) * SR / 60).astype(int)]; fr = np.clip(fr / np.percentile(fr, 97), 0, 1); slow = np.array([fr[max(0, i - 30):i + 31].min() for i in range(len(fr))]); p = np.clip((fr - slow) / .75, 0, 1); o = np.zeros_like(p); v = 0.
for i, x in enumerate(p): v = v + (x - v) * (.7 if x > v else .16); o[i] = v      # up at once, down slowly
o[int(S_('logo', -.9) * 60):int(S_('logo', 0) * 60)] = 0; json.dump([round(float(x), 3) for x in o], open(H + '/pulse.json', 'w'))
music = filt(music, 'highpass', 32)
CUT = [(0, 3200), (S_('sales'), 5200), (S_('find', -.12), 9000), (S_('find'), 18000), (S_('hint', -.2), 18000), (S_('hint', .1), 6000), (S_('follow', -.25), 5000), (S_('follow', -.05), 18000), (S_('back', -2.2), 18000), (S_('back', -.6), 7000), (S_('back', .9), 1500), (S_('warm', -.1), 1500), (S_('warm', .02), 18000), (S_('logo', 1), 18000), (S_('end', -1), 1200), (LEN, 700)]
fc = np.exp(np.interp(np.arange(0, N, 256) / SR, [k[0] for k in CUT], np.log([k[1] for k in CUT]))); z1 = np.zeros((1, 2, 2)); z2 = np.zeros((1, 2, 2)); m = np.zeros_like(music)
for i, f in enumerate(fc): q = butter(2, f / (SR / 2), 'low', output='sos'); y, z1 = sosfilt(q, music[i * 256:(i + 1) * 256], axis=0, zi=z1); y, z2 = sosfilt(q, y, axis=0, zi=z2); m[i * 256:(i + 1) * 256] = y
db = at([(0, -40), (.25, 0), (T['find'] - .05, 3), (T['find'], 0), (S_('back', -1), 0), (S_('back', .6), -1), (S_('warm', -.05), -1), (T['warm'], 0), (S_('logo', -.98), 0), (S_('logo', -.80), -60), (S_('logo', -.02), -60), (S_('logo'), 0), (S_('url'), -1.5), (S_('end', -2.5), -4), (LEN - .03, -50)])
music = m * 10 ** (db / 20)[:, None]
i0, i1, iL = (int(S_('logo', d) * SR) for d in (-2, -.85, 0)); tail = wet(env(m[i0:i1], .4, .02), 1.5, 180, 5000); tail[:int(.45 * SR)] *= np.linspace(0, 1, int(.45 * SR))[:, None] ** 2; put(music, tail[:iL + int(.5 * SR) - i0], i0 / SR, .9)      # the last bar rings out
rise = wet(env(m[iL:iL + int(.5 * SR)], .002, .2), 1.1, 220, 6500)[:int(.95 * SR)][::-1]; rise = env(rise, .5, .012); put(music, rise, S_('logo') - len(rise) / SR, .95)                                                                              # and the first chord under the logo, backwards
full = music[int(T['find'] * SR):int(T['hint'] * SR)]; music *= 10 ** ((-24.5 - lufs(full)) / 20)                    # this is the number that says how loud the music is
duck = np.ones(N)
for k, d in (('found', .7), ('send', .75), ('reply', .7), ('top', .75), ('booked', .65), ('won', .65), ('warm', .75), ('any1', .8), ('every', .75)): i = int(T[k] * SR); L = int(.42 * SR); duck[i:i + L] = np.minimum(duck[i:i + L], 1 - (1 - d) * (1 - np.linspace(0, 1, L)) ** 1.4)
music *= duck[:, None]

# ------------------------------------------------ the effects
CUES = {}; SUB = np.zeros((N, 2))
def cue(name, rec, a, b, t, g=0., pan=0., st=0., lp=8500, hp=110, at=.002, rel=.12):
    """name: what it is on screen. rec: the recording. a to b: the part of it used. g: how loud, in dB, all measured the same way first"""
    f = glob.glob(f'{FX}/{rec}.wav') or [SMP + '/' + x for x in os.listdir(SMP) if x.endswith(rec + '.wav')]; x = load(f[0])[int(a * SR):int(b * SR)]
    x = env(filt(filt(pitch(x, st), 'lowpass', lp), 'highpass', hp), at, rel); w = max(960, int(.05 * SR)); p = np.sqrt(max(0, uniform_filter1d((filt(x, 'highpass', 300) ** 2).mean(1), w).max())); x = x * .10 / (p + 1e-6); pk = np.abs(x).max(); x *= min(1, .62 / pk)
    assert name not in CUES and all(rec != c[4] for c in CUES.values()), name; CUES[name] = (x, t, g, pan, rec)
def low(t, g, f=150, d=1.3): x = filt(load(glob.glob(SMP + '/*muffled-sub-drop.wav')[0]), 'lowpass', f)[:int(d * SR)]; put(SUB, env(x, .01, .4), t - .08, g)
TOP, POP = 3.5, .18                                                                # in the picture a message lands this many beats after its word
cue('AI comes out of the screen', 'soundkit__sfx__quick-air-whoosh', 0, 2, .03, -14, 0, -5, 3000, 120, .05, .3); low(.04, .6, 140, 1.6)
cue('a flight of stairs', 'domino-785585', .84, 1.62, S_('sales', .02), -11, .2, 0, 5200, 250, .01, .2)
cue('a town full of people', 'crowd-816968', .27, 1.15, S_('find', -.12), -5, -.1, -2, 6500, 200); cue('the light looks through them', 'lens-236812', .3, 1.75, S_('find', .5), -15, 0, -5, 3800, 300, .3, .35)
cue('found one', 'cork-757257', 0, .34, S_('found', .02), -3, -.2, -2, 5200, 120, .001, .1); low(S_('found'), .5); cue('good fit', 'lego-670000', 0, .17, S_('fit', .1), 0, .35, -3, 6000, 120)
cue('writing', 'pencil-371026', .30, 1.60, S_('type'), -5, .1, 0, 7000, 300, .03, .1); cue('send', 'send-523230', .02, .6, S_('send', .04), -4, .3, 3, 7000, 200, .01, .2); cue('somebody answers', 'knock-351144', .055, .62, S_('reply', .02), -1, -.3, 1, 5200, 80)
cue('up through the others', 'fan-569069', .05, 1.05, S_('climb', .1), -1, 0, 0, 6000, 200, .01, .15); cue('keen', 'found-521332', 0, 1.0, S_('top', .02), -3, .35, 0, 7000, 200, .001, .5)
cue('it lands on Thursday', 'golf-512505', .905, 1.78, S_('booked'), 0, .15, 0, 7000, 90, .001, .2); low(S_('booked'), .8, 170, .8)
# the private hint has no sound of its own: the whole record goes behind a door instead
cue('Friday', 'stamp-470710', .42, .95, S_('follow', POP), -1, .15, 0, 5200, 90, .004, .2); cue('Monday', 'cup-568758', .11, .68, S_('mon', POP), -1, .2, 0, 7000, 120, .001, .2); cue('Wednesday', 'clap-425682', 1.13, 1.62, S_('wed', POP), 0, -.1, 0, 6500, 120)
cue('the letters flip over', 'blind-383404', .15, .62, S_('crm', -.25), -8, -.1, 0, 6500, 250, .02, .15); cue('the card goes across', 'run-581138', 2.78, 3.42, S_('lift', .45), -6, .1, 0, 5500, 150, .08, .15); cue('won', 'clink-673315', .278, 1.78, S_('won', .02), -1, .3, -1.4, 5200, 250, .001, .8); low(S_('won'), .5)
cue('asking', 'soundkit__sfx__low-bubble-pop', 0, .5, S_('ask', .03), -8, .3, -2, 4500, 80); cue('warm again', 'match-423811', .015, 1.3, S_('warm'), -4, -.2, 0, 9000, 120, .001, .5); cue('back through the door', 'bell-879804', 0, 1.55, S_('warm', .55), -5, -.2, 0, 6000, 200, .001, .7); low(S_('warm'), .5, 170)
cue('it was a staircase', 'swell-498468', .22, 1.9, S_('steps', -.7), -10, 0, -11.3, 1800, 120, .4, 1.0); cue('one step', 'switch-547515', .235, .60, S_('any1', .02), -1.5, .1, -2, 7500, 80); cue('another', 'chain-557509', 0, .34, S_('any2', .02), 0, .4, 0, 7000, 120, .001, .1); cue('and another', 'breaker-453302', .28, .62, S_('any3', .02), -2.5, -.4, 0, 6500, 90, .001, .1)
cue('every step', 'breaker-131599', .305, 1.7, S_('every', -.04), -3, 0, -1, 5000, 60, .001, .8); low(S_('every'), .7, 190, 1.4); cue('the lights run up', 'neon-767055', 5.72, 7.0, S_('every', .15), -13, .1, 0, 6000, 300, .02, .3)
low(S_('logo'), 1.0, 150, 1.6)
cue('the leaves open', 'leaves-540278', 0, .85, S_('logo', .1), -5, 0, -4, 5200, 250, .02, .35); cue('home', 'swell-447799', .80, 3.3, S_('logo', .3), -14, 0, -.2, 6000, 300, .35, 1.4)

# ------------------------------------------------ the mix
band = lambda x: filt(filt(x, 'highpass', 300), 'lowpass', 6000); end = at([(0, 1), (LEN - .8, 1), (LEN - .03, 0)])
fx = np.zeros((N, 2)); rms = lambda v: np.sqrt((v ** 2).mean() + 1e-12); mb = band(music)
for x, t, g, pan, _ in CUES.values():
    j = max(0, int((t + np.abs(x).max(1).argmax() / SR - .03) * SR)); w = int(.1 * SR); bx = band(x); k = max(0, np.abs(x).max(1).argmax() - int(.03 * SR)); over = 20 * np.log10(rms(bx[k:k + w]) / rms(mb[j:j + w])) + g + 2.5
    put(fx, x, t, 10 ** ((g + 2.5 - max(0, over - TOP) * .9) / 20), pan)      # set by hand against each other. None may stand far in front of the record
fx = np.tanh(fx / .42) * .42; fx = .72 * fx + .28 * filt(fx, 'lowpass', 3200, 1)
eff = fx + .42 * wet(fx, .45, 250, 6000, 7)[:N] + .30 * wet(fx, 1.7, 350, 4800)[:N]; eff = eff * end[:, None] + SUB * .42 * end[:, None]      # all of them in one room, the same one
le = np.sqrt(np.maximum(0, uniform_filter1d((filt(fx, 'highpass', 200) ** 2).mean(1), int(.02 * SR)))); le = np.clip(le / .10, 0, 1); hold = np.zeros(N // 48 + 1); v = 0.
for i in range(len(hold)): x = le[min(N - 1, i * 48)]; v = max(x, v * .9945) if x > v else v * .9945; hold[i] = v
music *= (1 - .30 * np.interp(np.arange(N), np.arange(len(hold)) * 48, uniform_filter1d(hold, 9)))[:, None]; m = music + eff;      # the record leans back a little for each one m = np.tanh(filt(m, 'highpass', 28) * 1.1) / 1.1; m[:480] *= np.linspace(0, 1, 480)[:, None]
gain = 10 ** ((float(os.environ.get('LOUD', -16)) - lufs(m)) / 20); m *= gain; tp = np.abs(resample_poly(m, 4, 1, axis=0)).max(1).reshape(-1, 4).max(1); g = np.minimum(1, .80 / np.maximum(maximum_filter1d(tp, 960), 1e-6)); g = uniform_filter1d(g, 480); m *= g[:, None]      # real peaks, between the samples too
w = int(np.argmin(g)); print('limiter works hardest at', round(w / SR / BT, 2), 'beats;', 'over 2 dB for', round((g < .794).mean() * LEN, 2), 's'); sf.write(OUT, m, SR, subtype='PCM_24'); L = lambda x, a, b: round(lufs(x[int(a * SR):int(b * SR)] * gain), 1)
print('whole film', round(lufs(m), 1), 'peak', np.abs(m).max().round(3), 'limiter', round(-20 * np.log10(g.min()), 1), 'dB |', len(CUES), 'effects,', len({c[4] for c in CUES.values()}), 'recordings')
print('music on its own: opening', L(music, 0, T['find']), 'drop', L(music, T['find'], T['hint']), 'hint', L(music, S_('hint'), S_('follow', -.3)), 'cold', L(music, T['back'], T['warm']), 'second drop', L(music, T['warm'], S_('logo', -1)), 'logo', L(music, T['logo'], LEN))
if EACH:
    os.makedirs(EACH, exist_ok=True); a, b = band(music * gain), band(eff * gain); O = []
    for i, (n, (x, t, *_)) in enumerate(CUES.items()): sf.write(f'{EACH}/{i:02d} {n}.wav', x, SR); j = max(0, int((t + np.abs(x).max(1).argmax() / SR - .03) * SR)); w = int(.1 * SR); r = lambda v: 20 * np.log10(np.sqrt((v[j:j + w] ** 2).mean()) + 1e-6); O.append(f'{n} {r(b) - r(a):+.0f}')
    print('each effect over the music, in dB:', ' | '.join(O))
