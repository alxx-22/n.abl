"""Lays one voice take on the film's clock: python -I timing.py <take.wav> <take.json> <cues.js> <voice.wav>
Each line keeps its own sound and gets the pause written beside it. Nothing is sped up."""
import sys, json, re, numpy as np, soundfile as sf
take, words, out, wav = sys.argv[1:5]
L = [('last', 'last night', .10), ('played', 'manchester united played manchester united', .60), ('lost', 'and lost', .66), ('scored', 'when united scored', .12), ('post1', 'the fans posted', .12), ('back', 'we are so back', .50), ('conc', 'when united conceded', .12), ('post2', 'the fans posted', .12), ('over', "it's so over", .55), ('same', 'it was the same goal', .60),
     ('left', 'the left back got injured', .16), ('toss', 'in the coin toss', .50), ('wing', 'the winger spun round three times', .24), ('nobody', 'and passed it to nobody', .50), ('cap', 'and the captain had a blazing row', .20), ('cap2', 'with the captain', .60),
     ('half', 'at half time', .12), ('sack', 'they sacked both managers', .52), ('swap', "then gave them each other's jobs", .60), ('full', 'by full time', .12), ('had', "they'd had 11", .52), ('team', 'which is a whole team', .36), ('won', 'they did one', .66),
     ('strk', 'and the 90 million striker', .10), ('fin', 'finally scored', .56), ('saudi', 'in saudi arabia', .80), ('prob', "but that's the problem with playing yourself", .42), ('cant', "you can't win", 1.25),
     ('night', 'and you do it every night', .70), ('job', 'you win the job', .50), ('slip', 'pause', None), ('eve', 'then you lose the evening', .16), ('pape', 'doing the paperwork', .60), ('hrs', '11 hours a week', .60), ('vs', 'you against you', .85),
     ('build', 'so we build ai that plays on your side', .62), ('late', 'it stays late', .42), ('home', 'you go home', 1.05), ('adapt', 'adapt', .98), ('behind', 'or get left behind', .80), ('by', 'by yourself', 2.60),
     ('comment', 'comment pass', .18), ('yours', "and tell us what you'd pass on first", 1.6)]          # the voice read one <pause> out loud: "slip" is thrown away. The recogniser hears "they'd have won" as "they did one"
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
print('length', LEN, 'dead air cut', round(cut, 2), 'turn at', cues[[c['id'] for c in cues].index('night')]['at'], 'words', sum(len(c['w']) for c in cues))
