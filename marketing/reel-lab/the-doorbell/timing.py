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
     ('ys', 'you said tomorrow', .34), ('this', 'this is tomorrow', .85), ('door', 'open the door', .42), ('left', 'or get left behind', 1.70), ('ai', 'ai keeps changing', .36), ('you', 'so can you', 1.8)]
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
T, cues, mix = .62, [], np.zeros(int(sr * 120))
for (i, t, g), (a, b) in zip(L, sp):
    if g is None: continue
    lo = (W[a - 1][2] + W[a][1]) / 2 if a else 0; hi = (W[b - 1][2] + W[b][1]) / 2 if b < len(W) else len(y) / sr
    s = max(lo, edge(max(lo, W[a][1] - .35), W[a][1] + .2, True) - .04); e = min(hi, edge(W[b - 1][1], hi, False) + .09)
    seg = y[int(s * sr):int(e * sr)].copy(); f = int(.012 * sr); seg[:f] *= np.linspace(0, 1, f); seg[-3 * f:] *= np.linspace(1, 0, 3 * f); p = int(T * sr); mix[p:p + len(seg)] += seg
    cues.append(dict(id=i, at=round(T + .04, 3), end=round(T + e - s - .09, 3), w=[round(T + max(0, W[j][1] - s), 3) for j in range(a, b)], s=t)); T += e - s - .05 + g
LEN = round(T, 2); sf.write(wav, mix[:int(LEN * sr)], sr); open(out, 'w').write('export const LENGTH = %s\nexport const CUES = %s\n' % (LEN, json.dumps(cues))); json.dump(cues, open(out.replace('.js', '.json'), 'w'))
print('length', LEN, 'story ends', cues[[c['id'] for c in cues].index('stop')]['end'], 'words', sum(len(c['w']) for c in cues))
