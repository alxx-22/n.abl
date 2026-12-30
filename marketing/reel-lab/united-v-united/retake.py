"""Puts lines from another take of the same voice into a finished voice track, and leaves every other sample alone:
python -I retake.py <voice.wav> <cues.json> <take.wav> <voice out.wav> <cues.js>
Used once, for the Šeško joke. The new lines have to fit in the time the old ones had."""
import sys, json, numpy as np, soundfile as sf
voice, cues, take, out, js = sys.argv[1:6]
OLD, FROM, TO = ('sesko', 'strk', 'box', 'item'), 20.10, 28.90                       # what goes, and the silence on either side of it
# id, words, where it starts and stops in the take, where it lands in the film, and where each word starts in the take
NEW = [('find', 'neither team could find benjamin sesko', 18.40, 20.68, 20.735, [18.44, 18.64, 18.98, 19.20, 19.60, 19.90]),
       ('strk', 'the 74 million striker', 20.88, 23.36, 23.10, [20.92, 21.04, 21.68, 22.12]),
       ('six', "he's six foot five", 23.82, 25.14, 25.80, [23.88, 24.10, 24.36, 24.68])]
v, sr = sf.read(voice); y, r2 = sf.read(take); y = y if y.ndim == 1 else y[:, 0]; assert sr == r2; C = json.load(open(cues)); n = lambda t: int(round(t * sr)); f = n(.008)
live = lambda a: np.sqrt((a[np.abs(a) > .01] ** 2).mean()); g = live(v[n(FROM):n(TO)]) / live(np.concatenate([y[n(a):n(b)] for _, _, a, b, _, _ in NEW])); v = v.copy(); v[n(FROM):n(TO)] = 0; add = []
for i, s, a, b, at, w in NEW:
    seg = y[n(a):n(b)] * g; seg[:f] *= np.linspace(0, 1, f); seg[-3 * f:] *= np.linspace(1, 0, 3 * f); v[n(at):n(at) + len(seg)] += seg; assert at + b - a < TO
    add.append(dict(id=i, at=round(at + .04, 3), end=round(at + b - a - .09, 3), w=[round(at + x - a, 3) for x in w], s=s))
k = [c['id'] for c in C].index(OLD[0]); C = [c for c in C if c['id'] not in OLD]; C[k:k] = add; L = len(v) / sr
sf.write(out, v, sr); open(js, 'w').write('export const LENGTH = %s\nexport const CUES = %s\n' % (round(L, 2), json.dumps(C))); json.dump(C, open(js.replace('.js', '.json'), 'w'))
print('length', round(L, 2), 'gain dB', round(20 * np.log10(g), 1), 'words', sum(len(c['w']) for c in C), [(c['id'], c['at'], c['end']) for c in C[k - 1:k + 4]])
