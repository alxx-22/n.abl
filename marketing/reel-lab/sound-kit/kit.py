"""The sounds every n.abl product film uses. Five recordings and one thud, and each has one job, so the same thing always sounds the same:
  air   the camera travels. Light, and never slowed down: slowed, it turns into a deep rumble
  pop   a message or a window arrives, or something is sent
  drop  good news: a booking, a yes, a win
  tap   something small: a click, a card picked up, something lighting up
  keys  something is being written: an iPhone keyboard, one tap at a time
  run   the same small thing again and again: soft muffled taps, each one quieter and duller than the last
  low   the thud under a landing
Never a new recording for a new moment. All short, all dull at the top, and all in one small room.
With a song, each effect is set against the song at that moment. Without one, every effect is set against the same fixed level, so all the films match."""
import re, glob, os, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, sosfiltfilt, resample_poly, fftconvolve
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from fractions import Fraction
SR = 48000; BED = .032; UP = 10 ** (4.9 / 20)                     # BED: how loud a song usually is under an effect. UP: what every effects-only file is turned up by, so they all come out at one level
A4, Cs5, Fs5 = 440., 554.4, 740.
AIR, POP, DROP, TAP, KEYS = 'soundkit__sfx__air-whoosh', 'kit/pop', 'interface-drop-003', 'fs788933', 'fs-640365-iphone-keypress'
def load(p):
    x, r = sf.read(p, always_2d=True); x = x[:, :2] if x.shape[1] > 1 else np.repeat(x, 2, 1)
    if r != SR: f = Fraction(SR, r); x = resample_poly(x, f.numerator, f.denominator, axis=0)
    return x
def filt(x, kind, f, o=2): return sosfilt(butter(o, np.asarray(f) / (SR / 2), kind, output='sos'), x, axis=0)
def speed(x, r):                                                # under nought: backwards
    if r < 0: x = x[::-1]; r = -r
    if abs(r - 1) < 1e-3: return x
    n = int(len(x) / r) - 1; i = np.arange(n) * r; j = np.minimum(i.astype(int), len(x) - 2); f = (i - j)[:, None]; return x[j] * (1 - f) + x[j + 1] * f
def env(x, a, rel): x = x.copy(); k = min(len(x) // 2, max(24, int(a * SR))); x[:k] *= (.5 - .5 * np.cos(np.linspace(0, np.pi, k)))[:, None]; r = min(len(x) // 2, max(240, int(rel * SR))); x[-r:] *= (.5 + .5 * np.cos(np.linspace(0, np.pi, r)))[:, None]; return x
def put(b, x, t, g=1., pan=0.):
    i = int(round(t * SR))
    if i < 0: x = x[-i:]; i = 0
    n = min(len(x), len(b) - i)
    if n > 0: b[i:i + n] += x[:n] * g * np.array([np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)]) * 1.414
def wet(x, sec, lo, hi, seed): n = int(sec * SR); ir = np.random.default_rng(seed).standard_normal((n, 2)) * np.exp(-np.arange(n) / SR * 6.9 / sec)[:, None]; ir = filt(filt(ir, 'lowpass', hi), 'highpass', lo); ir /= np.sqrt((ir ** 2).sum(0)); return np.stack([fftconvolve(x[:, c], ir[:, c]) for c in (0, 1)], 1)[:len(x)]
def lufs(x):
    y = filt(filt(x, 'highpass', 60), 'lowpass', 16000); y = y + .45 * filt(x, 'highpass', 1600); b = int(.4 * SR); p = np.array([(y[i:i + b] ** 2).mean(0).sum() for i in range(0, len(y) - b, b // 4)]); l = -.691 + 10 * np.log10(p + 1e-12); k = l > -70; g = -.691 + 10 * np.log10(p[k].mean()) - 10; return -.691 + 10 * np.log10(p[l > g].mean())
def note(x):                                                   # the note a pop has
    m = x.mean(1); p = int(np.abs(m).argmax()); w = m[max(0, p - 240):p + 4800] * 1.; f = np.fft.rfftfreq(1 << 17, 1 / SR); s = np.abs(np.fft.rfft(w * np.hanning(len(w)), 1 << 17)) * (f > 180) * (f < 4000); return f[s.argmax()]
band = lambda x: filt(filt(x, 'highpass', 250), 'lowpass', 6000); rms = lambda v: float(np.sqrt((v ** 2).mean() + 1e-14)); db = lambda v: 20 * np.log10(v + 1e-9)

class Kit:
    def __init__(self, bb, sk, length, music=None):
        self.files = glob.glob(f'{bb}/*/*') + glob.glob(f'{sk}/*'); self.N = int(length * SR); self.dry = np.zeros((self.N, 2)); self.sub = np.zeros((self.N, 2)); self.cues, self.used, self.on = [], {}, None; self.mb = None if music is None else band(music)
    def cue(self, name, rec, t, over, tune=None, r=1., lp=3400, hp=140, cut=(0, None), at=.001, rel=.05, pan=0., hit='peak', against=None):
        """t: when it is seen to happen. over: how far it stands in front of the song at that moment, in dB. tune: the note it is moved to. hit: which part of it lands on t (its loudest point, or its start)"""
        p = rec if os.path.exists(rec) else next(f for f in self.files if re.sub(r'\.(ogg|wav)$', '', f).endswith(rec)); self.used.setdefault(rec, name)
        x = load(p)[int(cut[0] * SR):int(cut[1] * SR) if cut[1] else None]; x = speed(x, tune / note(x) if tune else r); x = env(filt(filt(x, 'lowpass', lp), 'highpass', hp), at, rel); bx = band(x); e = np.sqrt(np.maximum(0, uniform_filter1d((bx ** 2).mean(1), int(.012 * SR)))); pk = int(e.argmax()); w = int(.05 * SR); lv = float(e.max()) if hit == 'peak' else float(np.sort(e)[int(len(e) * .9)]); t0 = t - (pk / SR if hit == 'peak' else 0)
        j = max(0, int(t * SR)); bed = against or (BED if self.mb is None else float(np.clip(rms(self.mb[max(0, j - w):j + 3 * w]), .020, .055))); g = bed * 10 ** ((over + 2) / 20) / (lv + 1e-9); g = min(g, .40 / np.abs(x).max()); put(self.dry, x, t0, g, pan); self.cues.append((name, x * g, t, t0, over))
    def low(self, t, g, f=120, d=.55, a=62., b=46.):                    # the thud under a landing: a real drum hit with everything but the bottom taken off
        x = load(next(f for f in self.files if f.endswith('deep-bass-thump.wav')))[:int(d * SR)]; x = env(filt(filt(x, 'lowpass', f, 4), 'highpass', 32), .002, d * .7); x /= np.abs(x).max(); put(self.sub, x, t - int(np.abs(x).max(1).argmax()) / SR, g)

    def air(self, n, t, over=0, lp=7500, r=1., pan=0., cut=(0, None), at=.06, rel=.25): self.cue(n, AIR, t, over, r=r, lp=lp, hp=420, cut=cut, at=at, rel=rel, pan=pan)
    def pop(self, n, t, over=3, to=Cs5, lp=2800, pan=0.): self.cue(n, POP, t, over, tune=to, lp=lp, pan=pan)
    def drop(self, n, t, over=3, to=Cs5, lp=2600, pan=0.): self.cue(n, DROP, t, over, tune=to, lp=lp, hp=160, at=.006, rel=.08, pan=pan)
    def tap(self, n, t, over=-1, r=.7, lp=3600, pan=0.): self.cue(n, TAP, t, over, r=r, lp=lp, pan=pan)
    def keys(self, n, a, b, over=-1, pan=0., each=.074, seed=1):    # a finger on a phone: about 13 taps a second, never the same tap twice, never quite even
        if self.on is None: k = load(next(f for f in self.files if f.endswith(KEYS + '.wav'))).mean(1); e = maximum_filter1d(np.abs(k), 240); self.on = [i for i in range(1, len(k)) if e[i] > .06 and e[i - 1] <= .06]
        g = np.random.default_rng(seed); m = max(2, round((b - a) / each)); use = g.permutation(len(self.on))[:m]
        for q, i in enumerate(use): self.cue(f'{n} {q + 1}', KEYS, a + (b - a) * (q + .5 + g.uniform(-.16, .16)) / m, over + g.uniform(-2.2, 1), lp=6000, hp=300, cut=(max(0, self.on[i] / SR - .004), self.on[i] / SR + .05), at=.001, rel=.02, pan=pan, against=.032)
    def run(self, n, times, top=7, pan=-.06):                       # the same small thing again and again, like rows turning over: soft muffled taps, each 2.7 dB quieter and a little duller than the last
        for i, t in enumerate(times): self.cue(f'{n} {i + 1}', TAP, t, top - 2.7 * i, r=.78, lp=1100 - 85 * i, hp=200, cut=(.007, .085), at=.018, rel=.06, pan=pan, against=.032)
    def mix(self, end=1.1):                                       # everything in one small room, and gone by the end of the film
        e = self.dry + .30 * wet(self.dry, .32, 250, 3800, 7) + .10 * wet(self.dry, 1.3, 350, 3000, 4) + self.sub * .24; k = int(end * SR); e[-k:] *= np.linspace(1, 0, k)[:, None]; return e
def limit(m, top): tp = np.abs(resample_poly(m, 4, 1, axis=0)).max(1).reshape(-1, 4).max(1); g = np.minimum(1, top / np.maximum(maximum_filter1d(tp, 960), 1e-6)); return m * uniform_filter1d(g, 480)[:, None], -20 * np.log10(g.min())
