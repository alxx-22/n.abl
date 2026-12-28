"""Finds each line in the voice take and puts it on the film's clock.
python -I timing.py <voice.wav> <words.json> <cues.js> [--from fam]      words.json: [[word, start, end], ...] from faster-whisper
--from keeps every line before that one exactly as cues.json has it, and takes the rest from this voice take instead.
The story, 'y' to 'else', is finished and approved. Leave it alone and use --from fam."""
import sys, json, re, numpy as np, soundfile as sf
wav, words, out = sys.argv[1:4]; FROM = sys.argv[5] if '--from' in sys.argv else None
# id, the words, silence after it in seconds
L = [('y', 'in 2022', .10), ('lab', 'something started growing in a lab', .22), ('small', 'it was small', .14), ('green', 'it was green', .14), ('cute', 'and honestly it was quite cute', .42),
     ('eyes', 'then it grew eyes', .34), ('hands', 'then hands', .34), ('legs', 'then legs', .46), ('dish', "and you can't keep something with legs in a dish", .55),
     ('walk', 'so it went for a walk', .12), ('street', 'down every street it could find', .20), ('sign', 'it read every sign', .16), ('book', 'every book', .16), ('comment', 'every comment section', .42),
     ('law', 'it passed a law exam', .34), ('maths', 'it won gold in maths', .50),
     ('job', 'so it got a job', .30), ('fast', 'it was fast', .14), ('cheap', 'it was cheap', .14), ('slept', 'it never slept', .32), ('desk', 'it learned the next desk along', .16), ('next1', 'and the next', .10), ('next2', 'and the next', .34),
     ('biz', 'before long it was running the business', .42), ('bank', 'then it was running the bank that lent the business the money', .75),
     ('window', 'and then it looked out of the window', .35), ('else', 'at everything else', 1.75), ('fam', 'sounds familiar', .85),
     ('r1', 'it grew', .34), ('r2', 'it walked', .34), ('r3', 'it learned', .34), ('r4', 'it worked', .34), ('r5', 'and it followed the money', .51),
     ('now', '2027', .02), ('new', 'is the new 2050', 1.25),
     ('adapt', 'adapt', .55), ('left', 'or get left behind', 2.05), ('ai', 'ai keeps changing', .40), ('you', 'so can you', 1.8)]
# The ending is laid on the orchestra, not the other way round. Where its last hits fall in the recording, and so in the film.
# One bar is lifted out of the run after the last hit, under the noise of the train.
REC, SPLICE, T0 = dict(grew=135.14, walked=136.11, followed=139.08, money=140.03, swell=141.02, year=142.96, eyes=143.89, adapt=144.84, hush=146.90, chord=148.65), (145.36, 146.37), 43.27
HITS = {k: round(T0 + v - REC['grew'] - (SPLICE[1] - SPLICE[0] if v > SPLICE[0] else 0), 3) for k, v in REC.items()}
LEAD = .13                                                              # the hit and the picture first, then the word
LOCK = []
if FROM:
    LOCK = json.load(open(out.replace('.js', '.json'))); g0 = next(g for (i, _, g), (j, _, _) in zip(L, L[1:]) if j == FROM); L = L[[l[0] for l in L].index(FROM):]; LOCK = LOCK[:[c['id'] for c in LOCK].index(FROM)]
n = lambda s: re.sub(r"[^a-z0-9']", '', s.lower()).replace("learnt", "learned").replace('sound', 'sounds').replace('soundss', 'sounds')
W = json.load(open(words)); ALL = W; W = [w for w in W if n(w[0]) not in ('long', 'pause') or n(w[0]) == 'long' and n(W[W.index(w) - 1][0]) == 'before']   # a take can read its own pause marks aloud
SAID = [w for w in ALL if w not in W]                                   # and then that audio has to go too
y, sr = sf.read(wav); y = y if y.ndim == 1 else y[:, 0]
h = int(.01 * sr); R = np.array([np.sqrt((y[i:i + h] ** 2).mean() + 1e-12) for i in range(0, len(y) - h, h)]); quiet = R < 10 ** (-38 / 20) * np.percentile(R, 90) / 10 ** (-22 / 20)   # 16 dB under the loud parts
k, spans = 0, []
if FROM: f = L[0][1].split(); k = next(j for j in range(len(W)) if [n(w[0]) for w in W[j:j + len(f)]] == f); K0 = k
for i, t, _ in L:
    ws = t.split(); got = [n(w[0]) for w in W[k:k + len(ws)]]
    if got != [n(w) for w in ws]: print('CHECK', i, ws, got)
    spans.append([W[k][1], W[k + len(ws) - 1][2], [w[1] for w in W[k:k + len(ws)]], W[k + len(ws) - 1][1]]); k += len(ws)
def gap(a, b):                                                        # the longest silence between two words
    a, b = int(a * 100), int(b * 100) + 1; best = (0, a, a); s = None
    for i in range(a, min(b, len(quiet))):
        if quiet[i] and s is None: s = i
        if s is not None and (not quiet[i] or i == b - 1): best = max(best, (i - s, s, i)); s = None
    return best[1] / 100, best[2] / 100, best[0] / 100
E, B = [None] * len(L), [None] * len(L); B[0] = 0.0
for i in range(len(L) - 1):
    a, b = spans[i][3] + .05, spans[i + 1][2][1] if len(spans[i + 1][2]) > 1 else spans[i + 1][1]; D = [w for w in SAID if a < w[1] < b]
    if D: E[i], B[i + 1] = gap(a, D[0][1] + .05)[0], gap(D[-1][2] - .15, b)[1]
    else: E[i], B[i + 1], _ = gap(a, b)
E[-1] = len(quiet) / 100 - next(j for j, q in enumerate(quiet[::-1]) if not q) / 100
B[0] = next(j for j, q in enumerate(quiet) if not q) / 100
if FROM: B[0], E[-1] = gap(W[K0 - 1][1] + .05, W[K0][1] + .1)[1], min(E[-1], W[k - 1][2] + .25)
KEEP, at, C = .11, (LOCK[-1]['end'] + g0 if FROM else .22), []                                              # a breath inside a line is cut to this
for (i, t, g), b, e, sp in zip(L, B, E, spans):
    b, e = max(0, b - .03), e + .06; segs, s0, j = [], b, int(b * 100)
    while j < int(e * 100) - 6:
        if quiet[min(j, len(quiet) - 1)]:
            q = j
            while q < int(e * 100) and quiet[min(q, len(quiet) - 1)]: q += 1
            if q - j > 16 and j / 100 - s0 > .08 and e - q / 100 > .1: segs.append([s0, j / 100 + KEEP * .6]); s0 = q / 100 - KEEP * .4
            j = q
        else: j += 1
    segs.append([s0, e])
    def film(x, o=at):
        for u, v in segs:
            if x <= v: return round(o + max(0, x - u), 2)
            o += v - u
        return round(o, 2)
    C.append(dict(id=i, take=2 if FROM else 1, at=round(at, 3), end=0, segs=[[round(u, 3), round(v, 3)] for u, v in segs], say=t, w=[film(x) for x in sp[2]])); at += sum(v - u for u, v in segs); C[-1]['end'] = round(at, 3); at += g
def move(c, to): d = to - c['at']; c['at'], c['end'], c['w'] = round(c['at'] + d, 3), round(c['end'] + d, 3), [round(x + d, 2) for x in c['w']]
if FROM:
    c = {x['id']: x for x in C}
    for i, to in dict(r1=HITS['grew'] + LEAD, r2=HITS['walked'] + LEAD, r3=HITS['walked'] + 1.0 + LEAD, r4=HITS['walked'] + 1.98 + LEAD, r5=HITS['followed'] + LEAD, adapt=HITS['adapt'] + LEAD, left=HITS['hush'] + LEAD, ai=HITS['chord'] + 1.70).items(): move(c[i], to)
    move(c['new'], HITS['year'] + .10 - (c['new']['w'][3] - c['new']['at'])); move(c['now'], c['new']['at'] - .02 - (c['now']['end'] - c['now']['at'])); move(c['you'], c['ai']['end'] + .40); at = c['you']['end'] + 1.8
C = LOCK + C
json.dump(C, open(out.replace('.js', '.json'), 'w'), indent=0)
open(out, 'w').write('/* made by timing.py from the voice take: when each line and each word lands, in film seconds */\nexport const LENGTH = %.2f\nexport const HITS = %s\nexport const CUES = %s\n' % (at, json.dumps(HITS), json.dumps(C).replace('}, {', '},\n  {')))
print('length', round(at, 2)); print(' '.join(f"{c['id']}@{c['at']:.2f}-{c['end']:.2f}" for c in C))
