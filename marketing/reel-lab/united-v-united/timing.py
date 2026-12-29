"""Lays one voice take on the film's clock: python -I timing.py <take.wav> <take.json> <cues.js> <voice.wav>
Each line keeps its own sound and gets the pause written beside it. Nothing is sped up."""
import sys, json, re, numpy as np, soundfile as sf
take, words, out, wav = sys.argv[1:5]
L = [('found', 'manchester united have finally found a team they can beat', .34), ('mu', 'manchester united', .62), ('lost', 'they lost', .92),
     ('wing', 'the winger did a spin', .50), ('still', "he's still spinning", .80),
     ('rb', 'every time the right back got the ball', .12), ('crowd', 'the whole stadium shouted', .16), ('shoot', 'shoot', .72), ('did', 'so he did', 2.10),
     ('strk', 'the 90 million striker missed an open goal', .62), ('inside', 'from inside it', .85),
     ('half', 'at half time', .10), ('sack', 'they sacked the manager', .42), ('care', 'and brought in the caretaker', .52), ('actual', 'the actual caretaker', .60), ('brill', 'he was brilliant', .50), ('gave', 'so they gave him the job', .56), ('terr', "now he's terrible", .80),
     ('sold', 'they sold the striker to saudi arabia', .30), ('unpack', "he scored before he'd unpacked", .95),
     ('bottom', 'that left them bottom of the league at christmas', .34), ('table', 'so the fans turned the table upside down', .66), ('top', "now they're top", .62), ('parade', 'the parades on tuesday', .95),
     ('prob', "but that's the problem with playing yourself", .42), ('cant', "you can't win", 1.25),
     ('night', 'and you do it every night', .70), ('job', 'you win the job', .56), ('eve', 'then you lose the evening', .16), ('pape', 'doing the paperwork', .60), ('hrs', '11 hours a week', .60), ('vs', 'you against you', .85),
     ('build', 'so we build ai that plays on your side', .62), ('late', 'it stays late', .42), ('home', 'you go home', 1.05), ('adapt', 'adapt', .98), ('behind', 'or get left behind', .80), ('by', 'by yourself', 2.60),
     ('comment', 'comment pass', .18), ('yours', "and tell us what you'd pass on first", 1.6)]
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
def onset(s, lo):                                                        # a quiet first letter: the "A" of "Adapt" sits before a tiny silence. walk back over it
    i = j = int(s * 200)
    while i > lo * 200 and j - i < 14:
        i -= 1
        if R[i] > thr * 1.7: j = i
    return max(lo, j / 200 - .03) if j < int(s * 200) else s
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
    s0 = BREATH.get(i, s); s = onset(s0, lo) if s0 - lo > .1 else s0; T -= s0 - s                                    # it starts earlier, in the pause, so nothing after it moves
    if i in HIT: T = HIT[i][0] - max(0, W[a + HIT[i][1]][1] - s) - .02
    H = hush(s, e); P = [s] + [q for h2 in H for q in h2] + [e]; at = lambda x: T + (x - s) - sum(min(max(x - p, 0), q - p) for p, q in H); f = int(.008 * sr)
    for m in range(0, len(P), 2):
        seg = y[int(P[m] * sr):int(P[m + 1] * sr)].copy()
        if len(seg) < 4 * f: print('EMPTY', i, s, e, P); continue
        seg[:f] *= np.linspace(0, 1, f); seg[-3 * f:] *= np.linspace(1, 0, 3 * f); p = int(at(P[m]) * sr); mix[p:p + len(seg)] += seg
    E = at(e); cut += sum(q - p for p, q in H)
    cues.append(dict(id=i, at=round(T + .04, 3), end=round(E - .09, 3), w=[round(at(s + .04 if j == a and s < s0 - .05 else max(s, W[j][1])), 3) for j in range(a, b)], s=t)); T = E - .05 + g
LEN = round(T, 2); sf.write(wav, mix[:int(LEN * sr)], sr); open(out, 'w').write('export const LENGTH = %s\nexport const CUES = %s\n' % (LEN, json.dumps(cues))); json.dump(cues, open(out.replace('.js', '.json'), 'w'))
print('length', LEN, 'dead air cut', round(cut, 2), 'turn at', cues[[c['id'] for c in cues].index('night')]['at'], 'words', sum(len(c['w']) for c in cues))
