"""Puts lines from another take of the same voice into a finished voice track, and leaves every other sample alone:
python -I retake.py <voice.wav> <cues.json> <take.wav> <voice out.wav> <cues.js>
Used for the joke at 0:21. The new lines have to fit in the time the old ones had."""
import sys, json, numpy as np, soundfile as sf
voice, cues, take, out, js = sys.argv[1:6]
OLD, FROM, TO = ('sesko', 'strk', 'box', 'item'), 20.10, 28.90                       # what goes, and the silence on either side of it
# where each piece starts and stops in the take, where it lands in the film, and its captions: id, words, and where each word starts in the take
NEW = [(18.52, 22.20, 20.735, [('fan', "one fan said he wouldn't cut his hair", [18.56, 18.68, 18.92, 19.18, 19.30, 19.56, 19.72, 19.88]),
                               ('until', 'until they won five games in a row', [20.14, 20.42, 20.62, 20.76, 21.16, 21.38, 21.66, 21.74])]),
       (22.82, 24.24, 25.15, [('since', 'that was in 2024', [22.90, 23.00, 23.14, 23.28])])]
v, sr = sf.read(voice); y, r2 = sf.read(take); y = y if y.ndim == 1 else y[:, 0]; assert sr == r2; C = json.load(open(cues)); n = lambda t: int(round(t * sr)); f = n(.008)
live = lambda a: np.sqrt((a[np.abs(a) > .01] ** 2).mean()); g = live(v[n(FROM):n(TO)]) / live(np.concatenate([y[n(a):n(b)] for a, b, _, _ in NEW])); v = v.copy(); v[n(FROM):n(TO)] = 0; add = []
for a, b, at, caps in NEW:
    seg = y[n(a):n(b)] * g; seg[:f] *= np.linspace(0, 1, f); seg[-3 * f:] *= np.linspace(1, 0, 3 * f); v[n(at):n(at) + len(seg)] += seg; assert at + b - a < TO
    ends = [c[2][0] - .04 for c in caps[1:]] + [b - .09]
    for (i, s, w), e in zip(caps, ends): add.append(dict(id=i, at=round(at + w[0] - a, 3), end=round(at + e - a, 3), w=[round(at + x - a, 3) for x in w], s=s))
k = [c['id'] for c in C].index(OLD[0]); C = [c for c in C if c['id'] not in OLD]; C[k:k] = add; L = len(v) / sr
sf.write(out, v, sr); open(js, 'w').write('export const LENGTH = %s\nexport const CUES = %s\n' % (round(L, 2), json.dumps(C))); json.dump(C, open(js.replace('.js', '.json'), 'w'))
print('length', round(L, 2), 'gain dB', round(20 * np.log10(g), 1), 'words', sum(len(c['w']) for c in C), [(c['id'], c['at'], c['end']) for c in C[k - 1:k + 4]])
