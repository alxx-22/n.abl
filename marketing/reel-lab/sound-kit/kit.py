"""TURNED DOWN on 31 December. Use actions.py. The sound effects every n.abl product film uses. One idea: a fingertip on a phone, because that's where the film is watched.

  tap    something small: a word arriving, a field filling in, a card being picked up
  press  a button. Two sounds, because a button is two: down, then up 85 ms later
  pop    a message or a small card arrives
  land   something is put down. big=True adds weight, for the one or two moments a film is about
  keys   an iPhone keyboard
  same   the same small thing over and over: muffled, and each one quieter and duller than the last
  air    the camera, only when it travels fast, and never more than three times in a film
  buzz   a phone vibrating

How a sound is made: found by its hit, cut to it, any note that keeps singing is taken out, the boxy part is turned down, and it's shut off in a set time.
There is no room and no echo on anything. A quiet song or a loud one can go on top.
Every `t` is the frame it happens on the screen. The sound's loudest point goes 8 ms after it, because early sounds fake and late by a hair sounds true."""
import os
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, resample_poly, tf2sos
from scipy.ndimage import maximum_filter1d
SR = 48000; LATE = .008
db = lambda v: 20 * np.log10(np.maximum(v, 1e-9))

def load(f):
    x, r = sf.read(f, always_2d=True); x = x.mean(1); x = resample_poly(x, 160, 147) if r == 44100 else x if r == SR else resample_poly(x, SR, r); return x / (np.abs(x).max() + 1e-9)
def rate(x, r): n = int(len(x) / r); return x if r == 1 else np.interp(np.arange(n) * r, np.arange(len(x)), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def bell(x, f, q, g):
    A = 10 ** (g / 40); w = 2 * np.pi * f / SR; a = np.sin(w) / (2 * q); a0 = 1 + a / A
    return sosfilt(tf2sos(np.array([1 + a * A, -2 * np.cos(w), 1 - a * A]) / a0, np.array([a0, -2 * np.cos(w), 1 - a / A]) / a0), x)
def unring(x, p, over=9, most=16):
    """Up to four notes that are still singing 10 ms after the hit, turned down. This is what made the old ones sound like a ping-pong ball"""
    F = np.fft.rfftfreq(16384, 1 / SR); z = np.where((F > 250) & (F < 5000))[0]
    for _ in range(4):
        s = x[p + 480:p + 2880]
        if len(s) < 1200: break
        B = db(np.abs(np.fft.rfft(np.pad(s, (0, 2400 - len(s))) * np.hanning(2400), 16384))); d = (B - np.convolve(np.pad(B, 120, 'edge'), np.ones(241) / 241, 'valid'))[z]; i = int(d.argmax())
        if d[i] < over: break
        x = bell(x, F[z[i]], 7, -min(most, d[i] - over + 6))
    return x
def hit(x, r=1., at=None, front=4., hold=8., dead=60., low=90., top=9000., box=-6., ring=True):
    """One hit, cleaned, and gone `dead` milliseconds after it. Gives back the sound, and where in it the hit is"""
    x = rate(x, r); p = int(np.abs(x).argmax()) if at is None else int(at * SR / r)
    if ring: x = unring(x, p)
    if box: x = bell(x, 330, 1.1, box)
    x = lp(hp(x, low), top); a = max(0, p - 60); p = a + int(np.abs(x[a:p + 240]).argmax())
    f = min(p, int(front * SR / 1000)); y = x[p - f:p + int((dead + 12) * SR / 1000)].copy(); n = np.arange(len(y)); e = np.ones(len(y)); e[:f + 1] = .5 - .5 * np.cos(np.pi * np.arange(f + 1) / max(1, f)); h = f + int(hold * SR / 1000); t = n > h
    e[t] = 10 ** (-3 * (n[t] - h) / ((dead - hold) * SR / 1000)); y *= e; k = min(48, len(y)); y[-k:] *= np.linspace(1, 0, k); return y, f
def travel(x, r=1., rise=140, fall=170, low=350, top=7000):
    """Air: it swells to its loudest and is gone, with nothing hanging on after"""
    x = lp(hp(rate(x, r), low), top); w = int(.03 * SR); p = int(np.convolve(x ** 2, np.ones(w) / w, 'same').argmax()); a = max(0, p - int(rise * 48)); y = x[a:p + int(fall * 48)].copy(); q = p - a
    y[:q] *= np.sin(np.linspace(0, np.pi / 2, q)) ** 2; y[q:] *= np.cos(np.linspace(0, np.pi / 2, len(y) - q)) ** 2; return y, q
def at(s, g): y, q = s; return y * 10 ** (g / 20) / np.abs(y).max(), q
def round_(s, d):
    """The spike on the front of a hit pressed in, so it is as loud to the ear with a smaller peak: what makes a click sound padded instead of sharp"""
    y, q = s; y = np.tanh(y / np.abs(y).max() * d); return y / np.abs(y).max(), q
def stack(*L):
    """Layers that share one hit: (sound, how loud, ms late)"""
    q = max(s[1] for s, _, _ in L); n = max(len(s[0]) - s[1] + int(ms * 48) for s, _, ms in L) + q; o = np.zeros(n)
    for s, g, ms in L: y, p = s; a = q - p + int(ms * 48); o[a:a + len(y)] += y * 10 ** (g / 20)
    return o, q

class Kit:
    def __init__(self, src, length):
        X = lambda n: load(os.path.join(src, n)); self.out = np.zeros((int(length * SR) + SR, 2)); self.cues = []; self.turn = {}
        T = dict(hold=6, dead=45, low=140, top=5500)
        self.TAP = [at(hit(X('click-3.wav'), **T), 0), at(hit(X('click-2.wav'), r=.96, **T), 0), at(hit(X('click-3.wav'), r=.93, **T), 0), at(hit(X('click-1.ogg'), r=.95, **T), 0)]
        self.UP = [at(hit(X('stylus.mp3'), r=r, hold=5, dead=35, low=220, top=7000), 0) for r in (.90, .94, .87)]
        self.POP = [at(hit(X('pop.ogg'), r=r, front=6, hold=45, dead=210, low=90, top=5000, box=0, ring=False), 0) for r in (1., .965, 1.03)]           # never tuned and never cleaned: every version we cleaned lost to the recording in two blind tests
        P = lambda n, r, **k: at(hit(X(n), r=r, **{**dict(front=5, hold=22, dead=120, box=0, ring=False), **k}), 0)            # three things set down at once: a phone on cloth, a book, and a little wood underneath. The wood alone was 97% bass, and a phone can't play bass
        self.SET = [at(stack((P('on-fabric.mp3', r, low=90, top=2600), 0, 0), (P('book.wav', r * 1.03, low=200, top=2600), -3, 0), (P('set-down.mp3', r, low=70, top=1200), -5, 1)), 0) for r in (1., .95, 1.05)]
        self.TICK = at(hit(X('stylus-soft.mp3'), **T), 0); w = hit(X('foam.mp3'), front=10, hold=40, dead=190, low=34, top=85, box=0, ring=False); self.WEIGHT = (w[0] / np.abs(w[0]).max(), w[1])
        self.AIR = [at(travel(X('air-1.mp3')), 0), at(travel(X('air-2.mp3')), 0)]
        k = X('iphone-keys.wav'); e = maximum_filter1d(np.abs(k), 480); n = [i for i in range(480, len(k) - 4000) if abs(k[i]) == e[i] and e[i] > .25]; n = [a for a, b in zip(n, [-9999] + n) if a - b > 3000]; self.KEYS = [at(hit(k, at=i / SR, hold=6, dead=40, low=160, top=7000, box=0, ring=False), 0) for i in n]
        # the muffle: the hard top taken off, and the soft bottom of a real fingertip put under it
        soft = lambda L, top, under, g: [at(stack((at((lp(y, top), q), 0), 0, 0), (under[i % len(under)], g, 1)), 0) for i, (y, q) in enumerate(L)]
        tip = [at(hit(X('fingertip.mp3'), r=r, front=4, hold=12, dead=70, low=70, top=750, box=0, ring=False), 0) for r in (1., 1.06, .95)]; cloth = [at(hit(X('on-fabric.mp3'), r=r, front=5, hold=20, dead=120, low=60, top=700, box=0, ring=False), 0) for r in (1.1, 1.17, 1.05)]
        self.TAP = soft(self.TAP, 3600, tip, -1); self.UP = soft(self.UP, 4200, tip, -5); self.KEYS = [at((lp(y, 4500), q), 0) for y, q in self.KEYS]; self.POP = soft(self.POP, 2600, cloth, -2)
        self.TAP, self.UP, self.KEYS, self.SET, self.POP = ([round_(s, d) for s in L] for L, d in ((self.TAP, 1.8), (self.UP, 1.6), (self.KEYS, 1.6), (self.SET, 1.5), (self.POP, 1.3)))
        self.X = X
    def put(self, name, s, t, g, pan=0.):
        y, q = s; a = int((t + LATE) * SR) - q; y = y * 10 ** (g / 20)
        if a < 0: y = y[-a:]; a = 0
        y = y[:max(0, len(self.out) - a)]; c = (1 + pan) * np.pi / 4; self.out[a:a + len(y), 0] += y * np.cos(c) * 1.4142; self.out[a:a + len(y), 1] += y * np.sin(c) * 1.4142
        if name: self.cues.append((t, name))
    def next(self, k): L = getattr(self, k); i = self.turn.get(k, 0); self.turn[k] = i + 1; return L[i % len(L)]                                   # never the same take twice running
    # ---- what a film can ask for. g is louder or quieter than usual, in dB
    def tap(self, name, t, g=0., pan=0.): self.put(name, self.next('TAP'), t, -13 + g, pan)
    def press(self, name, t, g=0., pan=0.): self.put(name, self.next('TAP'), t, -9 + g, pan); self.put('', self.next('UP'), t + .085, -17 + g, pan)
    def pop(self, name, t, g=0., pan=0.): self.put(name, self.next('POP'), t, -9 + g, pan)
    def land(self, name, t, g=0., pan=0., big=False):
        s = self.next('SET')
        if big: s = stack((s, 0, 0), (self.TICK, -14, 0), (self.WEIGHT, -5, 3)); g += 1
        self.put(name, s, t, -7 + g, pan * (not big))
    def keys(self, name, a, b, g=0., pan=0., each=.072, seed=0):
        R = np.random.default_rng(seed + int(a * 100)); t = a + .01; last = -1; self.cues.append((a, name + ' (typing)'))
        while t < b - .02:
            i = int(R.integers(len(self.KEYS))); i = (i + 1) % len(self.KEYS) if i == last else i; last = i; self.put('', self.KEYS[i], t, -14.5 + g + R.uniform(-2.5, 1), pan + R.uniform(-.06, .06)); t += each * R.uniform(.78, 1.3)
    def same(self, name, T, g=0., fall=2.4, pan=0.):
        x = self.X('book.wav'); m = len(T) - 1
        for i, t in enumerate(T): s = at(hit(x, r=(1., .96, 1.03)[i % 3], front=9, hold=20, dead=95, low=110, top=1500 - 900 * i / max(1, m), box=0, ring=False), 0); self.put(f'{name}, {i + 1}', s, t, -10 + g - fall * i, pan)
    def air(self, name, t, g=0., pan=0.): self.put(name, self.next('AIR'), t - LATE, -16 + g, pan)
    def buzz(self, name, t, length=.42, g=0.):
        x = lp(hp(self.X('buzz-1.mp3'), 110), 2600); w = int(.02 * SR); e = np.sqrt(np.convolve(x ** 2, np.ones(w) / w, 'same')); i = int(np.argmax(e > .4 * e.max())); n = int(length * SR); y = x[i:i + n].copy(); k = int(.03 * SR); y[:k] *= np.linspace(0, 1, k) ** 2; y[-2 * k:] *= np.linspace(1, 0, 2 * k) ** 2; self.put(name, at((y, 0), 0), t, -17 + g)
    def done(self, length):
        """The whole film, at one level. Only the very tops of the biggest hits are pressed in; everything else is untouched"""
        o = self.out[:int(length * SR)].copy(); o[-480:] *= np.linspace(1, 0, 480)[:, None]; o *= 1.2 / np.abs(o).max(); return .89 * np.tanh(o / .89)
