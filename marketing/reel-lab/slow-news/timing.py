"""Lays one voice take on the film's clock: python -I timing.py <take.wav> <take.json> <cues.js> <voice.wav>
Each line keeps its own sound and gets the pause written beside it. Nothing is sped up."""
import sys, json, re, numpy as np, soundfile as sf
take, words, out, wav = sys.argv[1:5]
L = [('news', 'breaking news', .24), ('beat', 'a snail is beating hs2', .42), ('archie', 'this is archie', .20), ('fast', 'the fastest snail on record', .46), ('inch', '13 inches in two minutes', None),
     ('left', 'if archie had left london the day they started building hs2', .14), ('lettuce', 'and never stopped for lettuce', .20), ('brum', "he'd have reached birmingham in april 2023", .42), ('look', "he'd have had a look round", .26), ('home', 'and gone home', .46), ('again', "and right now he'd be on his way to birmingham again", .55),
     ('meant', 'hs2 was meant to open in 2026', .34), ('now', "it's now 2036", .36), ('best', 'at best', .62),
     ('under', 'meanwhile underneath london there is a boring machine called karen', .34), ('sixteen', 'karen does 16 metres a day', None), ('faster', 'archie would do 238', None), ('credit', 'but credit to karen', None), ('night', 'she works day and night', .20), ('nothing', 'nothing but boring', .36), ('xmas', 'and even karen got christmas off', .95),
     ('did', 'did you', 1.05), ('because', 'because every small business has a boring machine', .55), ('you', "it's you", .75), ('eleven', '11 hours a week', .30), ('inv', 'invoices', .22), ('chase', 'chasing', .22), ('twice', 'typing the same thing in twice', .62),
     ('build', 'so we build boring machines too', .34), ('ai', 'ours run on ai', .20), ('paper', 'and they do the paperwork', 1.08), ('adapt', 'adapt', 1.02), ('behind', 'or get left behind', .92), ('snail', 'by a snail', 2.05), ('comment', 'comment boring', .16), ('yours', 'and tell us yours', 1.9)]   # None: in the take, but cut. The film shows it instead
HIT = {}
n = lambda s: re.sub(r"[^a-z0-9']", '', s.lower()); W = json.load(open(words)); y, sr = sf.read(take); y = y if y.ndim == 1 else y[:, 0]
BREATH = {}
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
    if i in HIT: T = HIT[i][0] - max(0, W[a + HIT[i][1]][1] - s) - .02
    H = hush(s, e); P = [s] + [q for h2 in H for q in h2] + [e]; at = lambda x: T + (x - s) - sum(min(max(x - p, 0), q - p) for p, q in H); f = int(.008 * sr)
    for m in range(0, len(P), 2):
        seg = y[int(P[m] * sr):int(P[m + 1] * sr)].copy(); seg[:f] *= np.linspace(0, 1, f); seg[-3 * f:] *= np.linspace(1, 0, 3 * f); p = int(at(P[m]) * sr); mix[p:p + len(seg)] += seg
    E = at(e); cut += sum(q - p for p, q in H)
    cues.append(dict(id=i, at=round(T + .04, 3), end=round(E - .09, 3), w=[round(at(max(s, W[j][1])), 3) for j in range(a, b)], s=t)); T = E - .05 + g
LEN = round(T, 2); sf.write(wav, mix[:int(LEN * sr)], sr); open(out, 'w').write('export const LENGTH = %s\nexport const CUES = %s\n' % (LEN, json.dumps(cues))); json.dump(cues, open(out.replace('.js', '.json'), 'w'))
print('length', LEN, 'dead air cut', round(cut, 2), 'turn at', cues[[c['id'] for c in cues].index('did')]['at'], 'words', sum(len(c['w']) for c in cues))
