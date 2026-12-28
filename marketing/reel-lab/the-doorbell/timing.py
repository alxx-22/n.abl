"""Lays one voice take on the film's clock: python -I timing.py <take.wav> <take.json> <cues.js> <voice.wav>
Each line keeps its own sound and gets the pause written beside it. Nothing is sped up."""
import sys, json, re, numpy as np, soundfile as sf
take, words, out, wav = sys.argv[1:5]
# None: in the take, cut from the film
L = [('y', 'one night in 2022', .02), ('rang', 'something rang your doorbell', .26), ('small', 'it was small', .10), ('green', 'it was green', .10), ('case', 'and it had packed a suitcase', .22), ('help', 'it said it could help', .34),
     ('look', 'so you had a look', None), ('seven', 'it had seven fingers', .46), ('said', 'and you said', .10), ('mt1', 'maybe tomorrow', .62),
     ('back', 'tomorrow it came back', .12), ('fixed', 'it had fixed its fingers', .34), ('mt2', 'maybe tomorrow', .60),
     ('paint', 'the next day it could paint', .18), ('sing', 'the day after that it could sing', None), ('tax', 'then it did your tax return on the doorstep', .30), ('mt3', 'maybe tomorrow', .46),
     ('rain', 'it came back in the rain', .06), ('snow', 'it came back in the snow', .06), ('xmas', 'it came back on christmas day', .26), ('big', 'and every time you looked it was a little bit bigger', .75),
     ('morn', 'then one morning', .14), ('noring', "it didn't ring", 1.30), ('open', 'so you opened the door', .50), ('next', 'it was next door', .62),
     ('come', 'next door had said come in', .20), ('h1', 'so had the house after that', .06), ('h2', 'and the house after that', .60), ('h3', 'and the house after that', None),
     ('angry', "it wasn't angry", .30), ('stop', 'it just stopped asking', 1.45), ('mt4', 'maybe tomorrow', None),
     ('wrote', 'it wrote', .26), ('drew', 'it drew', .26), ('spoke', 'it spoke', .26), ('worked', 'it worked', .62),
     ('ys', 'you said tomorrow', .34), ('this', 'this is tomorrow', .85), ('door', 'open the door', .42), ('left', 'or get left behind', 1.70), ('ai', 'ai keeps changing', .36), ('you', 'so can you', 1.86)]
# The ending is laid on the opening of Beethoven's Egmont: one long held note, then single heavy chords with silence between them. `line: (seconds into the recording, which word lands there)`; START is the recording's zero on the film.
# The held note runs .27 to 4.6. Chords at 5.70, 7.45, 9.90, 11.94 and 14.37: "is", "open", "left", "AI", "you". The next one, at 15.88, is never reached.
START = 49.23; HIT = dict(wrote=(.30, 0), drew=(1.20, 0), spoke=(2.10, 0), worked=(3.00, 0), ys=(3.95, 0), this=(5.70, 1), door=(7.45, 0), left=(9.90, 2), ai=(11.94, 0), you=(14.37, 2))
n = lambda s: re.sub(r"[^a-z0-9']", '', s.lower()); W = json.load(open(words)); y, sr = sf.read(take); y = y if y.ndim == 1 else y[:, 0]
k, sp = 0, []
for i, t, g in L:
    ws = t.split(); got = [n(w[0]) for w in W[k:k + len(ws)]]
    if got != ws: print('CHECK', i, ws, got)
    sp.append((k, k + len(ws))); k += len(ws)
h = int(.005 * sr); R = np.array([np.sqrt((y[i:i + h] ** 2).mean() + 1e-12) for i in range(0, len(y) - h, h)]); thr = np.percentile(R, 90) * .035
def edge(a, b, first):                                                 # where the sound really starts, or stops, between two words
    I = [i for i in range(int(a * 200), min(int(b * 200) + 1, len(R))) if R[i] > thr]
    if not I: return b if first else a
    return I[0] / 200 if first else I[-1] / 200
def gap(p, q):                                                           # the quietest moment between two lines. the recogniser's word times are too rough to cut on
    i0, i1 = int((p[1] + .5 * (p[2] - p[1])) * 200), int((q[1] + .6 * (q[2] - q[1])) * 200); Z = np.convolve(R[i0:i1], np.ones(8) / 8, 'same'); Z[:4] = Z[-4:] = 9; return (i0 + int(Z.argmin())) / 200
def hush(a, b, keep=.10, least=.17):                                    # the dead air inside a line: anything longer than `least` is cut to `keep`
    out, i0, i, hi = [], int(a * 200), int(a * 200), min(int(b * 200), len(R))
    while i < hi:
        if R[i] < thr * .8:
            j = i
            while j < hi and R[j] < thr * .8: j += 1
            if (j - i) / 200 > least and i > i0 and j < hi: out.append((i / 200 + keep / 2, j / 200 - keep / 2))
            i = j
        else: i += 1
    return out
T, cues, mix, cut = .62, [], np.zeros(int(sr * 120)), 0
for (i, t, g), (a, b) in zip(L, sp):
    if g is None: continue
    lo = gap(W[a - 1], W[a]) if a else 0; hi = gap(W[b - 1], W[b]) if b < len(W) else len(y) / sr
    s = max(lo, edge(max(lo, W[a][1] - .35), max(lo, W[a][1]) + .2, True) - .04); e = min(hi, edge(W[b - 1][1], hi, False) + .09)
    if i in HIT: T = START + HIT[i][0] - max(0, W[a + HIT[i][1]][1] - s) - .02
    H = hush(s, e); P = [s] + [q for h2 in H for q in h2] + [e]; at = lambda x: T + (x - s) - sum(min(max(x - p, 0), q - p) for p, q in H); f = int(.008 * sr)
    for m in range(0, len(P), 2):
        seg = y[int(P[m] * sr):int(P[m + 1] * sr)].copy(); seg[:f] *= np.linspace(0, 1, f); seg[-3 * f:] *= np.linspace(1, 0, 3 * f); p = int(at(P[m]) * sr); mix[p:p + len(seg)] += seg
    E = at(e); cut += sum(q - p for p, q in H)
    cues.append(dict(id=i, at=round(T + .04, 3), end=round(E - .09, 3), w=[round(at(max(s, W[j][1])), 3) for j in range(a, b)], s=t)); T = E - .05 + g
LEN = round(T, 2); sf.write(wav, mix[:int(LEN * sr)], sr); open(out, 'w').write('export const LENGTH = %s\nexport const CUES = %s\n' % (LEN, json.dumps(cues))); json.dump(cues, open(out.replace('.js', '.json'), 'w'))
print('length', LEN, 'dead air cut', round(cut, 2), 'story ends', cues[[c['id'] for c in cues].index('stop')]['end'], 'words', sum(len(c['w']) for c in cues))
