"""Lays one voice take on the film's clock: python -I timing.py <take.wav> <take.json> <cues.js> <voice.wav>
Each line keeps its own sound and gets the pause written beside it. Nothing is sped up."""
import sys, json, re, numpy as np, soundfile as sf
take, words, out, wav = sys.argv[1:5]
L = [('lights', 'click all the traffic lights', .62), ('easy', 'easy', .34), ('pole', 'does the poll count', .62), ('nobody', 'nobody knows', .42),
     ('buses', 'now the buses', .20), ('bikes', 'now the bikes', .20), ('hyd', 'now the fire hydrants', .55), ('never', 'you have never seen a fire hydrant in your life', .50),
     ('school', "you've been doing this since school to prove you're not a robot", .85),
     ('test', 'but it was never just a test', .24), ('lesson', 'it was a lesson', .26), ('teacher', 'and you were the teacher', .80),
     ('books', 'you read it old books one wobbly word at a time', .28), ('doors', "you read it the numbers on people's front doors", .22), ('every', 'you showed it every bus every bike every crossing', .16), ('millions', 'millions of times a day', .60),
     ('hw', 'you did its homework', .16), ('free', 'for free', .95), ('gave', 'then somebody gave the computer the test', .55), ('got', 'it got 100', .60), ('still', "you still don't know about the poll", 1.9),
     ('more', 'one more', .4), ('click', 'click the human', .4), ('driver', 'not the driver', .4), ('cleaner', 'not the cleaner', .4), ('striker', 'not the striker', .4), ('there', 'there you are', .4),
     ('adapt', 'adapt', .4), ('left', 'or get left behind', .4), ('ai', 'ai keeps changing', .4), ('you', 'so can you', 1.62)]
# The ending is laid on the slow chords of Bach's prelude in E flat minor: `line: (seconds into the recording, which word lands there)`. START, the recording's zero on the film, follows the big silence.
HIT = dict(more=(1.18, 0), click=(2.87, 0), driver=(6.11, 0), cleaner=(8.39, 0), striker=(9.93, 0), there=(11.75, 0), adapt=(14.00, 0), left=(15.48, 2), ai=(17.33, 0), you=(19.45, 2)); START = None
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
T, cues, mix, cut = .22, [], np.zeros(int(sr * 120)), 0
for (i, t, g), (a, b) in zip(L, sp):
    if g is None: continue
    lo = gap(W[a - 1], W[a]) if a else 0; hi = gap(W[b - 1], W[b]) if b < len(W) else len(y) / sr
    s = max(lo, edge(max(lo, W[a][1] - .35), max(lo, W[a][1]) + .2, True) - .04); e = min(hi, edge(W[b - 1][1], hi, False) + .09)
    if i == 'more': START = round(T - 1.18, 3)
    if i in HIT: T = START + HIT[i][0] - max(0, W[a + HIT[i][1]][1] - s) - .02
    H = hush(s, e); P = [s] + [q for h2 in H for q in h2] + [e]; at = lambda x: T + (x - s) - sum(min(max(x - p, 0), q - p) for p, q in H); f = int(.008 * sr)
    for m in range(0, len(P), 2):
        seg = y[int(P[m] * sr):int(P[m + 1] * sr)].copy(); seg[:f] *= np.linspace(0, 1, f); seg[-3 * f:] *= np.linspace(1, 0, 3 * f); p = int(at(P[m]) * sr); mix[p:p + len(seg)] += seg
    E = at(e); cut += sum(q - p for p, q in H)
    cues.append(dict(id=i, at=round(T + .04, 3), end=round(E - .09, 3), w=[round(at(max(s, W[j][1])), 3) for j in range(a, b)], s=t)); T = E - .05 + g
LEN = round(T, 2); sf.write(wav, mix[:int(LEN * sr)], sr); open(out, 'w').write('export const LENGTH = %s\nexport const START = %s\nexport const CUES = %s\n' % (LEN, START, json.dumps(cues))); json.dump(cues, open(out.replace('.js', '.json'), 'w'))
print('length', LEN, 'dead air cut', round(cut, 2), 'story ends', cues[[c['id'] for c in cues].index('still')]['end'], 'words', sum(len(c['w']) for c in cues))
