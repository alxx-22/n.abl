"""Lays one voice take on the film's clock: python -I timing.py <take.wav> <take.json> <cues.js> <voice.wav>
Each line keeps its own sound and gets the pause written beside it. Nothing is sped up."""
import sys, json, re, numpy as np, soundfile as sf
take, words, out, wav = sys.argv[1:5]
L = [('lights', 'click all the traffic lights', .50), ('easy', 'easy', .32), ('pole', 'does the poll count', .56), ('nobody', 'nobody knows', .36),
     ('buses', 'now the buses', .16), ('bikes', 'now the bikes', .16), ('hyd', 'now the fire hydrants', .48), ('never', 'you have never seen a fire hydrant in your life', .42),
     ('school', "you've been doing this since school to prove you're not a robot", .75),
     ('test', 'but it was never just a test', .20), ('lesson', 'it was a lesson', .24), ('teacher', 'you were the teacher', .70), ('student', 'and the student was ai', None),      # None: in the take, but left out. It gave the hook away too early
    
     ('books', 'you taught it to read one wobbly word at a time', .22), ('doors', "you taught it numbers off people's front doors", .18), ('every', 'you taught it buses bikes crossings', .16), ('millions', 'millions of times a day', .14), ('free', 'for free', .85),
     ('took', 'then it took the test itself', .26), ('got', 'it got a hundred percent', .50), ('job', 'so it got a job', .22), ('job2', 'then another one', .22), ('job3', 'and another one', .62), ('still', "meanwhile you still don't know about the poll", 1.5),
     ('last', 'last question', .4), ('click', 'click the human', .4), ('acc', 'not the accountant', .4), ('sales', 'not the sales advisor', .4), ('rec', 'not the receptionist', .4), ('here', "and here's you", .4), ('bed', 'in bed', .4), ('phone', 'on your phone', .4), ('watch', 'watching this', .4), ('learn', "it's still learning", .4), ('are', 'are you', .4),
     ('adapt', 'adapt', .4), ('left', 'or get left behind', .4), ('ai', 'ai keeps changing', .4), ('you', 'so can you', 1.62)]
# The ending is laid on the opening tune, played back at SLOW speed: `line: (seconds after START, which word lands there)`. START, where that music begins, follows the big silence.
SLOW = .72; HIT = dict(last=(.06, 0), click=(1.76, 0), acc=(3.41, 2), sales=(5.05, 2), rec=(6.74, 2), here=(8.41, 1), bed=(9.72, 1), phone=(10.76, 2), watch=(11.71, 0), learn=(13.40, 1), are=(15.04, 0), adapt=(16.66, 0), left=(18.33, 2), ai=(20.00, 0), you=(21.65, 2)); START = None
n = lambda s: re.sub(r"[^a-z0-9']", '', s.lower()); W = json.load(open(words)); y, sr = sf.read(take); y = y if y.ndim == 1 else y[:, 0]
BREATH = dict(buses=5.42)                                              # start here: the recogniser swallowed a breath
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
T, cues, mix, cut = .22, [], np.zeros(int(sr * 120)), 0
for (i, t, g), (a, b) in zip(L, sp):
    if g is None: continue
    lo = gap(W[a - 1], W[a]) if a else 0; hi = gap(W[b - 1], W[b]) if b < len(W) else len(y) / sr
    s = max(lo, edge(max(lo, W[a][1] - .35), max(lo, W[a][1]) + .2, True) - .04); e = min(hi, edge(W[b - 1][1], hi, False) + .09)
    s = BREATH.get(i, s)
    if i == 'last': START = round(T - .06, 3)
    if i in HIT: T = START + HIT[i][0] - max(0, W[a + HIT[i][1]][1] - s) - .02
    H = hush(s, e); P = [s] + [q for h2 in H for q in h2] + [e]; at = lambda x: T + (x - s) - sum(min(max(x - p, 0), q - p) for p, q in H); f = int(.008 * sr)
    for m in range(0, len(P), 2):
        seg = y[int(P[m] * sr):int(P[m + 1] * sr)].copy(); seg[:f] *= np.linspace(0, 1, f); seg[-3 * f:] *= np.linspace(1, 0, 3 * f); p = int(at(P[m]) * sr); mix[p:p + len(seg)] += seg
    E = at(e); cut += sum(q - p for p, q in H)
    cues.append(dict(id=i, at=round(T + .04, 3), end=round(E - .09, 3), w=[round(at(max(s, W[j][1])), 3) for j in range(a, b)], s=t)); T = E - .05 + g
LEN = round(T, 2); sf.write(wav, mix[:int(LEN * sr)], sr); open(out, 'w').write('export const LENGTH = %s\nexport const START = %s\nexport const CUES = %s\n' % (LEN, START, json.dumps(cues))); json.dump(cues, open(out.replace('.js', '.json'), 'w'))
print('length', LEN, 'dead air cut', round(cut, 2), 'story ends', cues[[c['id'] for c in cues].index('still')]['end'], 'words', sum(len(c['w']) for c in cues))
