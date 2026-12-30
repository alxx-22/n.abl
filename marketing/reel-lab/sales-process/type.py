"""python -I type.py <public/fonts> type.json
Manjari comes in thin, regular and bold, and nothing in between. This matches up the outlines of the three, point by point, so a letter can be any weight, and can swell and settle while you watch. Also the spacing of every line in the film, at each weight."""
import sys, json, numpy as np, io, uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
D, OUT = sys.argv[1:3]; W = ['Thin', 'Regular', 'Bold']; F = [TTFont(f'{D}/Manjari-{w}-latin.woff2') for w in W]; GS = [f.getGlyphSet() for f in F]; CM = [f.getBestCmap() for f in F]; UPM = 2048.
LINES = json.loads(sys.stdin.read()); N = 300
def flat(gs, g):                                                       # each outline as a dense run of points
    p = DecomposingRecordingPen(gs); gs[g].draw(p); C = []; cur = None
    def quad(a, b, c): u = np.linspace(0, 1, 13)[1:, None]; return (1 - u) ** 2 * a + 2 * u * (1 - u) * b + u ** 2 * c
    for op, ar in p.value:
        ar = [np.array(q, float) for q in ar if q is not None]
        if op == 'moveTo': cur = [ar[0]]
        elif op == 'lineTo': cur += [cur[-1] + (ar[0] - cur[-1]) * k for k in np.linspace(0, 1, 13)[1:]]
        elif op == 'qCurveTo':
            for i in range(len(ar) - 1): e = ar[-1] if i == len(ar) - 2 else (ar[i] + ar[i + 1]) / 2; cur += list(quad(cur[-1], ar[i], e))
        elif op in ('closePath', 'endPath'):
            if np.linalg.norm(cur[0] - cur[-1]) > 1: cur += [cur[-1] + (cur[0] - cur[-1]) * k for k in np.linspace(0, 1, 13)[1:]]
            C.append(np.array(cur))
    return C
def even(c, n):                                                        # the same outline, n points, evenly spaced
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(c, axis=0), axis=1))]; u = np.linspace(0, d[-1], n, endpoint=False); return np.c_[np.interp(u, d, c[:, 0]), np.interp(u, d, c[:, 1])]
def area(c): x, y = c.T; return .5 * (x * np.roll(y, -1) - y * np.roll(x, -1)).sum()
def norm(c): a, b = c.min(0), c.max(0); return (c - (a + b) / 2) / np.maximum(b - a, 60)
def feat(c): t = np.roll(c, -2, 0) - np.roll(c, 2, 0); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9; return np.c_[norm(c), t * .45]
def match(a, b):                                                       # which point of b goes with each point of a, in order, all the way round
    A, B = feat(a), feat(b); n = len(a); best = min(((((A - np.roll(B, -s, 0)) ** 2).sum(), s) for s in range(0, n, 2)))[1]; b = np.roll(b, -best, 0); B = np.roll(B, -best, 0)
    M = ((A[:, None] - B[None]) ** 2).sum(-1); w = 40; C = np.full((n + 1, n + 1), 1e9); C[0, 0] = 0
    for i in range(1, n + 1):
        lo, hi = max(1, i - w), min(n, i + w)
        for j in range(lo, hi + 1): C[i, j] = M[i - 1, j - 1] + min(C[i - 1, j - 1], C[i - 1, j] + .004, C[i, j - 1] + .004)
    i, j, P = n, n, []
    while i > 0 and j > 0: P.append((i - 1, j - 1)); k = np.argmin([C[i - 1, j - 1], C[i - 1, j], C[i, j - 1]]); i, j = (i - 1, j - 1) if k == 0 else (i - 1, j) if k == 1 else (i, j - 1)
    P = np.array(P[::-1]); m = np.array([P[P[:, 0] == i, 1].mean() if (P[:, 0] == i).any() else np.nan for i in range(n)]); ok = ~np.isnan(m); m = np.interp(np.arange(n), np.arange(n)[ok], m[ok]); m = np.convolve(np.pad(m, 2, mode='edge'), np.ones(5) / 5, 'valid')
    q = np.r_[b, b[:1]]; return np.c_[np.interp(m, np.arange(n + 1), q[:, 0]), np.interp(m, np.arange(n + 1), q[:, 1])]
G = {}
for ch in sorted(set(''.join(LINES)) - {' '}):
    cs = [flat(gs, cm[ord(ch)]) for gs, cm in zip(GS, CM)]; k = len(cs[0]); assert all(len(c) == k for c in cs), ch
    key = lambda c: (np.sign(area(c)), round(c[:, 1].mean() / 350), c[:, 0].mean())
    cs = [sorted(c, key=key) for c in cs]; out = []
    for i in range(k): r = even(cs[1][i], N); out.append([np.round(q / UPM, 5).tolist() for q in (match(r, even(cs[0][i], N)), r, match(r, even(cs[2][i], N)))])
    G[ch] = out
sh = []
for w, f in zip(W, F): b = io.BytesIO(); f.flavor = None; f.save(b); sh.append(hb.Font(hb.Face(b.getvalue())))
def place(s, i):
    b = hb.Buffer(); b.add_str(s); b.guess_segment_properties(); hb.shape(sh[i], b, {'liga': False, 'kern': True}); x = 0; o = [0.] * len(s)
    for q, p in zip(b.glyph_infos, b.glyph_positions): o[q.cluster] = (x + p.x_offset) / UPM; x += p.x_advance
    return [round(v, 5) for v in o] + [round(x / UPM, 5)]
json.dump({'glyphs': G, 'lines': {s: [place(s, i) for i in range(3)] for s in LINES}}, open(OUT, 'w'), separators=(',', ':')); print(len(G), 'letters')
