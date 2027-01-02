"""TURNED DOWN on 31 December. Use actions.py. python -I films.py <film> <folder of recordings> <out.wav> [--each] [--song song.wav preview.wav]
The sound effects for each product film, and no music: the song is added inside Instagram or TikTok. Films: start-anywhere, update-available, ai-that, ai-that-short

Every time below was read off the finished picture, frame by frame: a press or a pop goes where the thing starts to move, a landing where it stops, air on the quickest frame.
Not everything that moves gets a sound. Left silent on purpose: most camera moves, words arriving, anything within a tenth of a second of something better, the gap before the big moment, and everything from the logo on."""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from kit import *

def start_anywhere(K):
    K.land('the first letters settle', .52, -4); K.tap('the full stop', 1.65, 0, .2)                                              # then nothing for a second, so the drop has something to drop into
    K.air('in through the letter', 2.92, 2); K.land('the customers land', 3.0, 1, big=True)                                       # the one big moment, on the song's drop
    K.keys('a note being written', 3.95, 4.57, -1); K.tap('picked up', 4.78, 0, -.12); K.land('won', 5.47, 0, .15)
    K.pop('a question', 7.22, 0, -.2); K.keys('the answer being written', 7.5, 8.28, 0, .08); K.press('send', 8.42, 0, .22); K.pop('thanks', 8.84, -1, -.2)
    K.air('across to the week', 9.40, 0, .1)
    for i, (t, p) in enumerate(((10.03, -.2), (10.53, .2), (11.03, 0))): K.land(f'booking {i + 1}', t, -2 + i, p)
    K.same('row turns white', [12.72 + .125 * i for i in range(7)], 1); K.pop('yes please', 13.62, 0, -.15); K.pop('another yes', 14.05, 1, .15)
    K.land('all four windows settle', 14.92, -3)
    for i, (t, p) in enumerate(((15.52, .25), (15.77, -.25), (16.02, -.2))): K.tap(f'lights up {i + 1}', t, i - 1, p)
    K.air('into the square', 16.72, 1); K.land('and it lands', 16.99, -1)

def update_available(K):
    # ---- the old version: the same window keeps coming back, and it's sent away quicker every time
    for i, (n, l) in enumerate(((.32, 2.), (2.52, 3.5), (4.02, 4.5), (4.77, 5.), (5.27, 5.5), (5.65, 5.75), (5.89, 6.))):
        K.pop(f'the window {i + 1}', n, -.5 * i); (K.press if i < 4 else K.tap)(f'later {i + 1}', l, -.4 * i + (0 if i < 4 else 2), .1)
    for i, t in enumerate((6.54, 7.04, 7.29, 7.54)): K.pop(f'a notification {i + 1}', t, -3.5 - .8 * i, .12)
    K.land('four versions behind', 8.06, 1); K.press('adapt', 9.5, 2, .12)
    for i, t in enumerate((9.77, 10.02, 10.2, 10.52, 10.72)): K.tap(f'a window closes {i + 1}', t, 1 - 1.3 * i, (-.15, .15)[i % 2])      # then 99%, and nothing at all until it goes
    # ---- the update
    K.air('it opens up', 11.99, 2); K.land('the new version', 12.06, 1, big=True)
    K.air('in to one person', 14.5, -1)
    for i, t in enumerate((15.03, 15.53, 16.03, 16.53, 17.0)): K.tap(f'filled in {i + 1}', t, -1.5 + .4 * i, -.08)
    K.keys('the reply being written', 18.75, 20.35, 0, .05); K.press('approve', 21.0, 1, .15); K.pop('she says yes', 21.54, 0, -.2); K.tap('booked', 21.87, 1, .15)
    K.tap('picked up', 23.42, -1, -.12); K.land('into booked', 23.98, 0, .12); K.pop('a reminder', 24.29, -4, .12)
    K.keys('the question being typed', 26., 26.6, 0); K.pop('the answer', 27.04, 0); K.tap('one of them', 27.83, -2, -.08); K.tap('and the other', 28.08, -3, -.08)
    # ---- everything else: each window that opens
    for i, t in enumerate((32.05, 33.05, 34.05, 34.8, 35.55, 36.3, 37.05)): K.land(f'window {i + 1}', t, -3 + .4 * i, (-.12, .12)[i % 2])
    # ---- home
    K.air('all into the square', 40.2, 1); K.pop('up to date', 40.56, 0); K.tap('for now', 42.03, 0); K.press('ok', 43.33, 1, .1)

def ai_that(K):
    K.air('pulling back from the steps', .53, 0); K.land('the steps settle', .98, -2)
    K.pop('a crowd', 2.5, -2); [K.tap(f'found one {i + 1}', t, i - 1, p) for i, (t, p) in enumerate(((3.47, -.2), (3.77, .2), (4.08, 0)))]; K.land('this one', 4.6, 0); K.tap('a good fit', 5.07, -1, -.1)
    K.pop('a message', 6.27, -2); K.keys('the message being written', 6.42, 6.97, 0, .05); K.press('you approve it', 7.05, 1, .12); K.pop('they reply', 7.84, 0, -.2)
    K.land('the keenest goes to the top', 10.22, -1); K.land('a meeting goes in', 12.68, 1, .12)
    K.pop('the call', 13.78, -1); K.pop('a hint only you see', 15.36, -2, .12)
    for i, t in enumerate((18.88, 20.06, 21.3)): K.pop(f'following up {i + 1}', t, -2 + i, (-.12, .12, 0)[i])
    K.air('across to the customers', 22.52, -1); K.tap('picked up', 23.46, 0, -.1); K.land('won', 24.06, 1, .2)
    K.pop('there they are', 26.3, -1); K.pop('asking', 26.97, -2, .2); K.pop('they answer', 27.86, 0, -.15)
    for i, t in enumerate((30.02, 30.64, 31.27)): K.tap(f'any step {i + 1}', t, i * .7)
    K.land('every step', 31.98, 1, big=True); K.air('all into the square', 33.53, 0); K.land('and it lands', 33.75, -1)

def ai_that_short(K):
    K.buzz('ringing', .02, .5); K.buzz('ringing again', 1.12, .5); K.press('answered', 1.89, 1, .15)
    for i, t in enumerate((2.17, 2.87, 4.3)): K.tap(f'somebody speaks {i + 1}', t, -3, (-.15, .15, -.15)[i])
    K.tap('the day', 5.94, -1); K.land('it opens', 6.62, 0); K.tap('booked', 7.01, 1, .15)
    K.air('across to the customers', 7.56, 0); K.tap('picked up', 8.62, 0, -.12); K.land('into booked', 9.24, 0, .15)
    K.pop('one customer', 10.05, -1); K.keys('their details being filled in', 10.3, 11.52, 0); K.land('done', 11.72, 1, big=True)
    K.pop('a text goes out', 12.56, 0, .15); K.pop('they ask something', 13.2, -1, -.2); K.keys('the answer being written', 13.86, 14.28, 0, .1); K.pop('they like that', 14.5, 0, -.2)

FILMS = {'start-anywhere': (start_anywhere, 19.5), 'update-available': (update_available, 50), 'ai-that': (ai_that, 37), 'ai-that-short': (ai_that_short, 16)}

def lufs(x):                                                     # loudness the way the apps measure it
    k = sosfilt(tf2sos([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585]), x, axis=0); k = sosfilt(tf2sos([1, -2, 1], [1, -1.99004745483398, .99007225036621]), k, axis=0)
    w, h = int(.4 * SR), int(.1 * SR); c = np.vstack([np.zeros((1, k.shape[1])), np.cumsum(k ** 2, 0)]); p = ((c[w:] - c[:-w])[::h] / w).sum(1); p = p[p > 1e-7]; p = p[-.691 + 10 * np.log10(p) > -.691 + 10 * np.log10(p.mean()) - 10]; return -.691 + 10 * np.log10(p.mean())

if __name__ == '__main__':
    film, src, out = sys.argv[1:4]; f, length = FILMS[film]; K = Kit(src, length); f(K); e = K.done(length); sf.write(out, e, SR, subtype='PCM_24')
    print(f'{film}: {len(K.cues)} sounds, {len(K.cues) / length:.1f} a second | peak {db(np.abs(e).max()):.1f} dB, loudness {lufs(e):.1f}')
    if '--each' in sys.argv: print(' | '.join(f'{t:5.2f} {n}' for t, n in sorted(K.cues)))
    if '--song' in sys.argv:                                     # only for hearing how they sit together: never posted
        i = sys.argv.index('--song'); s, r = sf.read(sys.argv[i + 1], always_2d=True); s = resample_poly(s, 160, 147, axis=0) if r == 44100 else s; s = np.repeat(s, 2, 1) if s.shape[1] == 1 else s
        a = int((16.04 - 3.0) * SR); n = len(e); m = np.zeros((n, 2)); y = s[a:a + n]; m[:len(y)] = y; m *= 10 ** ((-16 - lufs(m)) / 20); m[:240] *= np.linspace(0, 1, 240)[:, None]; k = int(1.1 * SR); m[-k:] *= np.linspace(1, 0, k)[:, None] ** 1.5
        b = m + e * 10 ** (-3 / 20); pk = np.abs(b).max(); b *= min(1, .89 / pk); sf.write(sys.argv[i + 2], b, SR, subtype='PCM_24'); print(f'with the song: loudness {lufs(b):.1f}, turned down {db(min(1, .89 / pk)):.1f} dB to fit')
