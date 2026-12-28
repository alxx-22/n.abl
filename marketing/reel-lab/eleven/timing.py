"""Lays one voice take on the film's clock: python -I timing.py <take.wav> <take.json> <cues.js> <voice.wav>
Each line keeps its own sound and gets the pause written beside it. Nothing is sped up."""
import sys, json, re, numpy as np, soundfile as sf
take, words, out, wav = sys.argv[1:5]
L = [('rep', 'manchester united have been replaced', .16), ('cones', 'by 11 traffic cones', .58), ('nobody', 'nobody noticed', .14), ('half', 'until half time', .62), ('nil', 'it was nil nil', .32), ('best', 'their best half of the season', .52),
     ('shape', 'the cones held their shape', .34), ('ball', 'they never gave the ball away', .46), ('motm', 'and one of them got man of the match', .50), ('mon', 'by monday', .16), ('sold', 'one had been sold to saudi arabia', .46), ('pod', 'another one had a podcast', .72),
     ('say', 'but say what you like about the cones', .24), ('least', 'at least there were 11 of them', 1.20), ('many', 'how many of you got', .95), ('small', 'because in a small business', .20), ('goal', "it's you in goal", .18), ('def', 'you in defence', .18), ('mid', 'you in midfield', .18), ('up', 'you up front', .50), ('bench', 'and on the bench', .62), ('acone', 'a cone', .90),
     ('eleven', '11 hours a week', .14), ('admin', 'just on admin', .26), ('inv', 'invoices', .26), ('chase', 'chasing', .26), ('twice', 'typing the same thing in twice', .56), ('seven', "that's seven full matches", .22), ('week', 'every week', .40), ('won', "and you've never won one", .74),
     ('so', 'so', .34), ('sub', 'make a sub', .60), ('build', 'we build ai that comes off the bench', .16), ('paper', 'and does the paperwork', .62), ('score', 'so you can go and score', 1.30), ('adapt', 'adapt', .98), ('behind', 'or get left behind', .80), ('by', 'by a cone', 1.70),
     ('comment', 'comment cone', .18), ('yours', "and tell us which job you'd swap first", 1.9)]          # the recogniser hears "how many have you got" as "of you got"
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
        seg = y[int(P[m] * sr):int(P[m + 1] * sr)].copy()
        if len(seg) < 4 * f: print('EMPTY', i, s, e, P); continue
        seg[:f] *= np.linspace(0, 1, f); seg[-3 * f:] *= np.linspace(1, 0, 3 * f); p = int(at(P[m]) * sr); mix[p:p + len(seg)] += seg
    E = at(e); cut += sum(q - p for p, q in H)
    cues.append(dict(id=i, at=round(T + .04, 3), end=round(E - .09, 3), w=[round(at(max(s, W[j][1])), 3) for j in range(a, b)], s=t)); T = E - .05 + g
LEN = round(T, 2); sf.write(wav, mix[:int(LEN * sr)], sr); open(out, 'w').write('export const LENGTH = %s\nexport const CUES = %s\n' % (LEN, json.dumps(cues))); json.dump(cues, open(out.replace('.js', '.json'), 'w'))
print('length', LEN, 'dead air cut', round(cut, 2), 'turn at', cues[[c['id'] for c in cues].index('many')]['at'], 'words', sum(len(c['w']) for c in cues))
