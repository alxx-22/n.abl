"""python -I sound.py <song.wav> <barty-bart sfx folder> <soundkit and lavender sfx folder> <out folder> [--each]
Two files come out, with the same effects at the same level:
  effects.wav   goes on the film we post. No song on it: the song is added inside Instagram or TikTok. 4.9 dB up, because the app plays the song louder than the preview does
  preview.wav   the same with the song underneath, only for hearing how they sit together
The song is DREAM FUNK (Slowed) by LUMIX and Kxrsed. It is never edited here: it plays straight through, as it will in the app.
The sounds themselves are in ../sound-kit/kit.py, shared by every film. The song leads and these sit in it. The ones with a note are tuned to the song's key (F sharp minor)."""
import sys, os, re
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE + '/../sound-kit')
from kit import *
SONG, BB, SK, OUT = sys.argv[1:5]; os.makedirs(OUT, exist_ok=True)
src = open(HERE + '/clock.js').read(); BT = float(re.search(r'UNIT = ([\d.]+)', src)[1]); T = {k: float(v) for k, v in re.findall(r'(\w+): ([\d.]+)', re.search(r'const T = \{(.*?)\}', src, re.S)[1])}; LEN = T['end']; N = int(LEN * SR); S_ = lambda k, d=0: T[k] + d * BT
DROP_AT = 16.04                                                 # where the drop is in the clip of the song: it lands with the first window

song = load(SONG); a = int((DROP_AT - T['crm']) * SR); music = np.zeros((N, 2)); y = song[a:a + N]; music[:len(y)] = y; music *= 10 ** ((-17 - lufs(music)) / 20); music[:240] *= np.linspace(0, 1, 240)[:, None]; k = int(1.1 * SR); music[-k:] *= np.linspace(1, 0, k)[:, None] ** 1.5; mb = band(music)
K = Kit(BB, SK, LEN, music)

# ---- the title
K.air('off the first letter', .42, -4); K.tap('sales', T['sales'], 0); K.pop('the full stop', S_('sales', .97), 4, pan=.25)
# ---- through the letter, into the customers
K.air('through the o', S_('dive', .72), 2); K.low(T['crm'], .50); K.keys('a note being written', T['note'], T['note'] + BT, -2, seed=3)
K.tap('picked up', S_('lift', .1), pan=-.15); K.drop('won', T['won'], 4, pan=.15); K.low(T['won'], .40)
# ---- messages
K.air('across to messages', S_('chat', -.2), r=1.06, pan=-.2); K.low(T['chat'], .38); K.pop('a question', S_('ask', .08), 1, pan=-.25); K.keys('the answer being written', T['type'], T['typed'], 1, pan=.1); K.pop('sent', S_('send', .02), 3, pan=.3); K.pop('thanks', S_('thanks', .08), 3, pan=-.25)
# ---- the week: three bookings land, on three notes of one chord
K.air('across to the week', S_('week', -.18), pan=.2); K.low(T['week'], .34)
for n, to, p in (('one', A4, -.2), ('two', Cs5, .2), ('three', Fs5, 0.)): K.drop(n, T[n], 3, to, pan=p); K.low(T[n], .22, 150, .3)
# ---- waiting to hear back: a soft tick as each row turns over, and each one quieter and duller than the one above it
K.air('across to follow-ups', S_('quiet', -.18), r=1.06, pan=-.2); K.low(T['quiet'], .38)
K.run('row turns over', [S_('flip', .2 * i + .16) for i in range(7)])
K.drop('yes please', S_('yes1', .06), 3, Cs5, pan=-.2); K.drop('another yes', S_('yes2', .06), 3, Fs5, pan=.2)
# ---- and back, to see them all
K.air('all the way back', S_('all', .1), -1); K.low(S_('all', .02), .44, 110, .7); K.pop('the full stop again', S_('any', .85), 3, pan=.25)
for n, q, p in (('the calendar', 'lit1', .35), ('the messages', 'lit2', -.35), ('the customers', 'lit3', -.3)): K.tap(n, T[q], pan=p)
# ---- everything goes into the square, a breath, and then only the song under the logo
K.air('into the square', S_('logo', -.32), 0, r=-1., at=.1, rel=.03); K.low(T['logo'], .50, 110, .8)

eff = K.mix()
eff, le = limit(eff, .60); both = music + eff; both *= 10 ** ((-16 - lufs(both)) / 20); both, lb = limit(both, .80); sf.write(OUT + '/effects.wav', np.clip(eff * UP, -.98, .98), SR, subtype='PCM_24'); sf.write(OUT + '/preview.wav', both, SR, subtype='PCM_24')
eb = band(eff); O = []; ee, me = (np.sqrt(np.maximum(0, uniform_filter1d((v ** 2).mean(1), int(d * SR)))) for v, d in ((eb, .012), (mb, .08)))
for n, x, t, t0, over in K.cues: j = max(0, int((t - .02) * SR)); w = int((.6 if 'written' in n or 'rows' in n else .07) * SR); O.append(f'{t:5.2f} {n} {db(ee[j:j + w].max()) - db(me[j:j + w].mean()):+.0f}')
print(len(K.cues), 'effects from', len(K.used), 'recordings | effects', round(lufs(eff), 1), 'LUFS, limiter', round(le, 1), 'dB, then up', round(db(UP), 1), 'dB | preview', round(lufs(both), 1), 'LUFS, limiter', round(lb, 1), 'dB'); print(' | '.join(O))
if '--each' in sys.argv:
    os.makedirs(OUT + '/each', exist_ok=True)
    for i, (n, x, *_) in enumerate(K.cues): sf.write(f'{OUT}/each/{i:02d} {n}.wav', x / np.abs(x).max() * .7, SR)
