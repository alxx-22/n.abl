"""The sound of Day one: the voice cut to the clock in script.js, a bed made here from nothing, and effects
from the Wyzowl SFX Kit (CC0).   python -I sound.py <voice.wav> <sfx dir> <out.wav>"""
import sys, re, os, subprocess, json, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly
voice, SFX, out = sys.argv[1:4]; HERE = os.path.dirname(os.path.abspath(__file__))
SR = 48000; js = open(HERE + '/script.js').read(); LEN = float(re.search(r'LENGTH = ([\d.]+)', js)[1]); N = int(LEN * SR)
T = np.arange(N) / SR; rng = np.random.default_rng(4)
bed, fx, vo = (np.zeros((N, 2)) for _ in range(3))
f = lambda kind, hz, x, o=2: sosfilt(butter(o, hz, kind, fs=SR, output='sos'), x, axis=0)
ss = lambda a, b, x: (lambda q: q * q * (3 - 2 * q))(np.clip((x - a) / (b - a), 0, 1))
def put(dst, t, y, g=1.0, pan=0.0):
    y = np.asarray(y, float); y = np.c_[y, y] if y.ndim == 1 else y
    i = int(round(t * SR)); a = max(0, -i); y = y[a:]; i = max(0, i); y = y[:max(0, N - i)]
    dst[i:i + len(y)] += y * g * np.array([1 - max(0, pan), 1 + min(0, pan)])
def load(p):
    y, sr = sf.read(p, always_2d=True); y = resample_poly(y, SR // np.gcd(SR, sr), sr // np.gcd(SR, sr), axis=0); return y if y.shape[1] == 2 else np.repeat(y, 2, 1)
def sfx(i, t, db=0, end=False, pan=0, rate=1.0, cut=None):
    y = load(f'{SFX}/{i}.wav')
    if rate != 1: k = np.arange(0, len(y) - 1, rate); y = np.c_[np.interp(k, np.arange(len(y)), y[:, 0]), np.interp(k, np.arange(len(y)), y[:, 1])]
    if cut: y = y[:int(cut * SR)] * np.linspace(1, 0, int(cut * SR))[:len(y), None] ** .5
    put(fx, t - len(y) / SR if end else t, y, 10 ** (db / 20), pan)
hall = rng.normal(size=(int(2.8 * SR), 2)) * np.exp(-np.arange(int(2.8 * SR)) / SR / .62)[:, None]; hall = f('lowpass', 4200, f('highpass', 180, hall)); hall /= np.sqrt((hall ** 2).sum(0))
rev = lambda x: np.c_[fftconvolve(x[:, 0], hall[:, 0])[:len(x)], fftconvolve(x[:, 1], hall[:, 1])[:len(x)]]

# ---- the voice
V = load(voice); V = V[:, :1].repeat(2, 1); V = f('highpass', 70, V)
for at, a, b in [tuple(map(float, m)) for m in re.findall(r'at: ([\d.]+), src: \[([\d.]+), ([\d.]+)\]', js)]:
    a -= .05; b += .10; y = V[int(a * SR):int(b * SR)].copy(); n = int(.03 * SR); y[:n] *= np.linspace(0, 1, n)[:, None]; m = int(.08 * SR); y[-m:] *= np.linspace(1, 0, m)[:, None]
    q = f('bandpass', [300, 3400], y); q = q[np.abs(y[:, 0]) > .01]; y *= .056 / np.sqrt((q ** 2).mean()); y = np.tanh(y * 1.5) / 1.5; put(vo, at - .05, y)
vo += .30 * f('lowpass', 210, vo)                                              # weight
wet = rev(vo) * (.05 + .10 * ss(25, 26, T) - .05 * ss(31, 32, T))[:, None]

# ---- one: the lab, and the thing in it
lab = (1 - ss(11.7, 11.86, T)); hum = (np.sin(2 * np.pi * 50 * T) * .020 + np.sin(2 * np.pi * 100.3 * T) * .010 + np.sin(2 * np.pi * 149.6 * T) * .005) * lab
bed += (hum[:, None] + f('lowpass', 900, rng.normal(size=(N, 2))) * .010 * lab[:, None])
t = .55                                                                       # a pulse, quickening
while t < 11.7:
    p = t / 11.7; n = int(.34 * SR); k = np.arange(n) / SR; th = np.sin(2 * np.pi * (44 + 30 * np.exp(-k / .03)) * k) * np.exp(-k / .085); put(bed, t, th, .16 + .34 * p ** 1.6); put(bed, t + .19, th, .09 + .20 * p ** 1.6); t += 1.15 - .62 * p
for t in np.sort(11.86 * rng.power(2.2, 1500)):                                # growing: small wet cracks
    n = int(rng.uniform(.003, .018) * SR); hz = rng.uniform(900, 5200); k = np.arange(n) / SR; put(fx, t, np.sin(2 * np.pi * hz * k * (1 + 2 * k)) * np.exp(-k / (n / SR / 4)) * rng.uniform(.2, 1), .012 + .042 * (t / 11.86) ** 2, rng.uniform(-.8, .8))
gl = sum(np.sin(2 * np.pi * h * (T + .0006 * np.sin(2 * np.pi * .23 * T + i))) for i, h in enumerate((587, 622, 880, 1245))) * .0045 * ss(4, 11.5, T) * lab; bed += np.c_[gl, np.roll(gl, 500)]
sfx('props-drip', 0.0, 5)
for t0 in (.12, .52, .98, 1.5, 2.05):                                          # each lunge tears a little
    for _ in range(46):
        n = int(rng.uniform(.002, .012) * SR); k = np.arange(n) / SR; put(fx, t0 + abs(rng.normal(0, .07)), np.sin(2 * np.pi * rng.uniform(700, 4200) * k) * np.exp(-k / (n / SR / 4)) * rng.uniform(.3, 1), .050, rng.uniform(-.7, .7))
    k = np.arange(int(.2 * SR)) / SR; put(fx, t0, np.sin(2 * np.pi * (52 + 60 * np.exp(-k / .02)) * k) * np.exp(-k / .06), .22)
for a, b, n in ((2.62, 3.62, 26), (8.8, 9.92, 40)):
    for k in range(n): sfx('data-tick', a + (b - a) * (k / n) ** 1.0, -11)
sfx('impact-deep-soft', 3.62, -8); sfx('impact-deep-firm', 9.97, -2)
for k, (hz, d) in enumerate(((3150, .5), (4720, .35), (6890, .25), (2210, .6))): kk = np.arange(int(.9 * SR)) / SR; put(fx, 9.99 + k * .004, np.sin(2 * np.pi * hz * kk) * np.exp(-kk / d * 5), .035)     # it touches the glass
sfx('riser-4s-strong', 11.86, -5, end=True); sfx('bass-rumble-long', 9.3, -4)

# ---- two: it is real
sfx('digital-breach', 11.84, 1); sfx('digital-corrupt', 12.02, -1); sfx('digital-interference', 11.9, -7); sfx('boom-drop-strong', 12.31, 1)
on = ss(12.3, 12.5, T) * (T < 25.3); beat = 60 / 104
for i in range(int(13 / (beat / 2)) + 1):
    t = 12.9 + i * beat / 2
    if t > 25.2: break
    n = int(.26 * SR); k = np.arange(n) / SR; hz = 36.7 if (i // 8) % 2 == 0 else 34.6; y = np.tanh(3 * np.sin(2 * np.pi * hz * k) + 1.2 * np.sin(4 * np.pi * hz * k)) * np.exp(-k / .11); put(bed, t, f('lowpass', 420, y), .17 if i % 2 == 0 else .09)
    if i % 2: put(bed, t, f('highpass', 6500, rng.normal(size=int(.03 * SR))) * np.exp(-np.arange(int(.03 * SR)) / SR / .006), .030, .3 if i % 4 == 1 else -.3)
bed += (f('lowpass', 160, rng.normal(size=(N, 2))) * .09 * on[:, None])
for t, g in ((13.22, -1), (13.70, 0), (14.16, 2)): sfx('impact-deep-hard', t, g - 2); sfx('mechanical-slider-light', t - .22, -9)         # it walks
for t in (14.6, 16.35, 17.25, 18.32, 20.3, 21.42, 22.5): sfx('digital-corrupt', t - .03, -9, cut=.3); sfx('impact-deep-firm', t, -3)
sfx('mechanical-slider-heavy', 16.5, -6); sfx('mechanical-slider-light', 17.35, -4); sfx('mechanical-slider-light', 17.8, -5, rate=.8); sfx('mechanical-lock-heavy', 19.75, -7)
h = ss(18.3, 18.6, T) * (1 - ss(20.1, 20.4, T)); bed += (np.sin(2 * np.pi * 118 * T) * .018 + np.sin(2 * np.pi * 236.5 * T) * .010)[:, None] * h[:, None] + f('bandpass', [300, 2400], rng.normal(size=(N, 2))) * .022 * h[:, None]
sfx('digital-scramble', 21.5, -11); sfx('riser-2s-strong', 25.3, -1, end=True); sfx('riser-4s-strong', 25.3, -6, end=True)
for i, t in enumerate((22.98, 23.34, 23.66, 23.94, 24.18, 24.40, 24.60, 24.78, 24.94, 25.10)): sfx('impact-deep-soft', t, -4 + i * .35, rate=1 + i * .05, cut=.35); sfx('data-tick', t, -4)
sfx('mechanical-lock-heavy', 22.55, -4); sfx('money-notes', 23.34, -3); sfx('money-coins-pour', 24.6, -6)
for a in (bed, fx): a[int(25.30 * SR):int(25.90 * SR)] *= np.exp(-np.arange(int(25.90 * SR) - int(25.30 * SR)) / SR / .012)[:, None]             # and stops dead

# ---- three: 2027
fx[int(25.9 * SR):] = 0; bed[int(25.9 * SR):] = 0
w = ss(25.95, 27, T) * (1 - ss(30.9, 31.8, T)); dr = sum(np.sin(2 * np.pi * h * T + i) / (i + 1) for i, h in enumerate((36.7, 73.4, 110.2, 146.6))) * .10 * w; bed += np.c_[dr, np.roll(dr, 700)] + f('bandpass', [200, 900], rng.normal(size=(N, 2))) * .012 * w[:, None]
sfx('boom-hit-strong', 27.9, -4)
for k in range(23): p = (k + 1) / 23; q = (p / 4) ** (1 / 3) if p < .5 else 1 - ((1 - p) * 2) ** (1 / 3) / 2; sfx('data-tick', 29.0 + 1.25 * q, -5)
sfx('cinematic-slam-big', 30.25, -5)

# ---- four: the patch
def pad(notes, a, b, g, hz):
    e = ss(a, a + 1.6, T) * (1 - ss(b - 1.2, b, T)); y = np.zeros((N, 2)); i0, i1 = int(a * SR), min(N, int(b * SR)); tt = T[i0:i1]
    for n in notes:
        for d in (-.11, 0, .09):
            fr = 440 * 2 ** ((n + d - 69) / 12); saw = 2 * ((tt * fr + rng.random()) % 1) - 1; p = .5 + 4 * d; y[i0:i1] += np.c_[saw * (1 - p * .6), saw * (.4 + p * .6)]
    return f('lowpass', hz, f('lowpass', hz, y)) * e[:, None] * g
bed += pad((38, 50, 57, 64), 31.4, 36.0, .020, 620) + pad((43, 50, 59, 66), 34.9, 39.6, .021, 900) + pad((45, 52, 57, 61, 64), 38.8, 42.3, .020, 1100) + pad((38, 50, 57, 62, 66, 69), 41.6, 45.6, .021, 1500)
sfx('shimmer-long-soft', 34.8, -7); sfx('shimmer-medium-soft', 37.6, -9); sfx('impact-deep-soft', 39.2, -5); sfx('impact-deep-soft', 40.3, -3)
sfx('reverse-whoosh-long-strong', 42.45, -7, end=True); sfx('impact-deep-firm', 42.62, -5); sfx('sting-warm-long', 42.62, -7)
bed += .22 * rev(f('highpass', 200, bed) * (T > 31)[:, None]); fx += .10 * rev(fx * ((T < 25) | (T > 26))[:, None]) * ((T < 25.3) | (T > 25.95))[:, None]

# ---- together: the bed steps back whenever the voice speaks
env = np.sqrt(np.maximum(1e-9, f('lowpass', 6, (vo[:, 0] ** 2)))); duck = 1 - .50 * np.clip(env / .07, 0, 1)
mix = vo + wet + bed * duck[:, None] * .92 + fx * (1 - .35 * np.clip(env / .07, 0, 1))[:, None] * .72
mix *= (1 - ss(LEN - .7, LEN, T))[:, None]; mix = np.tanh(mix * 1.15) / 1.15; tmp = out + '.tmp.wav'; sf.write(tmp, mix, SR, 'PCM_24')
m = subprocess.run(['ffmpeg', '-hide_banner', '-i', tmp, '-af', 'loudnorm=I=-14:TP=-1.2:LRA=14:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr; m = json.loads(m[m.rindex('{'):])
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-af', f"volume={-14 - float(m['input_i']):.2f}dB,alimiter=limit=0.87:attack=3:release=60:level=false", '-ar', '48000', '-c:a', 'pcm_s24le', out], check=True); os.remove(tmp)
print('in', m['input_i'], 'LUFS')
