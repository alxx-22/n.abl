"""python -I films.py <film> <barty-bart sfx folder> <soundkit and lavender sfx folder> <out.wav> [--each]
Sound effects and no music, for films whose song is added inside the app. Every film uses the same five sounds at the same level (kit.py).
Films: update-available, ai-that-sample, ai-that"""
import sys, os, re
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from kit import *
FILM, BB, SK, OUT = sys.argv[1:5]
def clock(p): return {k: float(v) for k, v in re.findall(r'(\w+): ([\d.]+)', re.search(r'const T = \{(.*?)\n\}', open(f'{HERE}/../{p}/clock.js').read(), re.S)[1])}

def update_available(K, T):
    # ---- the old version: the same window keeps coming back, and it's sent away quicker every time
    for i in range(1, 8): K.pop(f'the window, {i}', T[f'n{i}'] + .03, 4 - .6 * i, 440 if i < 7 else 554.4); K.tap(f'later, {i}', T[f'later{i}'], 1 - .6 * i, pan=.1)
    for i in range(1, 5): K.pop(f'a notification, {i}', T[f'rival{i}'] + .03, 2 - .5 * i, Cs5, 2200, pan=.15)
    K.pop('four versions behind', T['behind'] + .04, 4, A4, 2000); K.low(T['behind'] + .02, .5); K.tap('adapt', T['go'], 2, pan=.15)
    K.run('a window closes', [T['go'] + a for a in (.35, .60, .72, .84, 1.0, 1.25)], 6)                                       # then 99%, and nothing at all until it goes
    # ---- the update
    K.air('it opens up', T['drop'] + .04, 3); K.low(T['drop'] + .02, .55, 110, .8)
    K.air('in to one person', T['dive1'] + .06, 0)
    for i in range(1, 6): K.tap(f'filled in, {i}', T[f'f{i}'] + .02, 0, r=.7 + .03 * i, pan=-.1)
    K.air('down to the reply', T['dive2'] + .06, -1, r=1.06); K.keys('the reply being written', T['draft'], T['press'] - .15, 0, pan=.05)
    K.tap('approve', T['send'], 1, pan=.2); K.pop('sent', T['send'] + .12, 3, pan=.2); K.pop('she says yes', T['reply'] + .03, 3, Fs5, pan=-.25); K.drop('booked', T['reply'] + .34, 2, Fs5, pan=.2)
    K.air('across to the board', T['dive3'] + .06, 0); K.tap('picked up', T['move'] - .12, 0, pan=-.15); K.drop('into booked', T['move'] + .30, 3, pan=.15); K.low(T['move'] + .30, .28, 150, .3); K.tap('a reminder', T['step'] + .02, -1, pan=.2)
    K.air('out to the question', T['dive4'] + .06, -1, r=1.06); K.keys('the question being typed', T['ask'], T['ask'] + .61, 0); K.pop('the answer', T['answer'] + .04, 3)
    for i, a in enumerate((.56, .81, 1.06)): K.tap(f'and who, {i + 1}', T['answer'] + a, -1 - i, pan=-.1)
    # ---- everything else: each window that opens
    K.air('back to see it all', T['one'] + .06, 0); K.low(T['one'] + .04, .34); K.air('and further', T['more'] + .06, -3, r=1.06)
    for i in range(1, 8): K.pop(f'window {i}', T[f'w{i}'] + .04, 2, (A4, Cs5, A4, Cs5, A4, Cs5, Fs5)[i - 1], 2200, pan=(-.1, .1)[i % 2]); K.low(T[f'w{i}'] + .03, .22, 150, .3)
    K.air('they all shrink into place', T['all'] + .06, 1); K.low(T['all'] + .04, .5, 110, .7)
    # ---- home
    K.air('all into the square', T['shut'] + .22, 0, r=-1., at=.1, rel=.03); K.pop('up to date', T['uptodate'] + .04, 3); K.tap('for now', T['fornow'] + .03, -1); K.tap('ok', T['ok'], 2, pan=.1)
    K.low(T['logo'], .50, 110, .8); K.pop('comment update', T['cta'] + .05, 2)

def ai_that_sample(K, T):
    for r in ('ring1', 'ring2'): [K.drop(f'ringing, {r[-1]}{"abc"[i]}', T[r] + .04 + i * .13, 1, n) for i, n in enumerate((A4, Cs5, Fs5))]
    K.air('back from the phone', T['pull'] + .10, 1); K.low(T['pull'] + .30, .34); K.tap('answered', T['answer'], 3, pan=.15); K.low(T['answer'] + .02, .38)
    for k, p in (('say1', -.15), ('say2', .15), ('say3', -.15)): K.tap(k, T[k] + .03, -1, pan=p)
    K.air('it breaks into a month', T['cal'] + .06, 2); K.low(T['cal'] + .04, .5); K.tap('that day', T['day'] + .02, 0, pan=.1); K.pop('it lifts off', T['lift'] + .05, 1, A4, 2200, pan=.1); K.drop('booked', T['booked'] + .03, 4, pan=.15); K.low(T['booked'] + .03, .30, 150, .3)
    K.air('across to the customers', T['crm'] + .06, 0, r=1.06); K.low(T['crm'] + .04, .40); K.tap('picked up', T['grab'], 0, pan=-.15); K.drop('into booked', T['drop'] + .03, 4, Fs5, pan=.2); K.low(T['drop'] + .03, .30, 150, .3)
    K.air('in to the one card', T['into'] + .06, 0); K.low(T['into'] + .06, .34)
    for i in range(1, 5): K.keys(f'filled in, {i}: being written', T[f'f{i}'], T[f'f{i}'] + .27, 0, pan=-.1, seed=i)
    K.drop('all done', T['done'] + .02, 2)
    K.air('across to messages', T['msg'] + .04, -1, r=1.06); K.pop('sent', T['msg'] + .10, 3, pan=.25); K.pop('a question', T['b2'] + .06, 2, A4, pan=-.25); K.keys('the answer being written', T['b3'] + .1, T['b3'] + .54, 1, pan=.2); K.pop('and sent', T['b3'] + .58, 2, pan=.25); K.pop('thanks', T['b4'] + .06, 3, Fs5, pan=-.25)

def ai_that(K, T):
    K.air('back from the steps', T['pull'] + .10, 1); K.low(T['pull'] + .30, .40)
    # ---- finds new people
    K.air('they break into a crowd', T['find'] + .06, 1); K.low(T['find'] + .04, .44); [K.tap(f'found, {i}', T[f'f{i}'] + .04, 0, r=.70 + .04 * i, pan=(-.35, 0, .35)[i - 1]) for i in (1, 2, 3)]; K.air('in to the one', T['grow'] + .06, -2, r=1.06); K.drop('good fit', T['grow'] + .68, 3, pan=-.1)
    # ---- says hello first
    K.air('across to the message', T['hello'] + .04, -2); K.keys('the hello being written', T['write'], T['ok'] - .06, 1); K.tap('you approve it', T['ok'], 2, pan=-.1); K.pop('sent', T['send'] + .04, 3, pan=.2); K.pop('a reply', T['reply'] + .06, 3, Fs5, pan=-.25)
    # ---- knows who's keen
    K.air('across to the replies', T['keen'] + .06, -1, r=1.06); K.run('a row slides past', [T['sort'] + .06 + i * .09 for i in range(5)], 6); K.drop('the keen one, on top', T['sort'] + .62, 3); K.low(T['sort'] + .60, .28, 150, .3)
    # ---- books the meeting
    K.air('the week opens', T['meet'] + .06, 0); K.low(T['meet'] + .04, .38); K.drop('into the gap', T['slot'] + .12, 4, pan=.25); K.low(T['slot'] + .12, .32, 150, .3)
    # ---- helps on the call
    K.air('in to the call', T['call'] + .06, 0, r=1.06); K.low(T['call'] + .04, .38); K.pop('a hint', T['hint'] + .10, 3, pan=.1); K.tap('and an answer', T['ans'] + .02, -1)
    # ---- always follows up
    K.air('across to the follow-ups', T['follow'] + .04, -2); K.pop('friday', T['follow'] + .14, 2, A4, pan=-.1); K.pop('monday', T['day2'] + .10, 2, A4, pan=.1); K.drop('wednesday: a yes', T['day3'] + .12, 4, Fs5); K.low(T['day3'] + .12, .30, 150, .3)
    # ---- updates your CRM
    K.air('across to the customers', T['crm'] + .06, 0, r=1.06); K.low(T['crm'] + .04, .40); K.tap('picked up', T['grab'], 0, pan=-.1); K.drop('won', T['won'] + .06, 4, pan=.25); K.low(T['won'] + .06, .36)
    # ---- wins them back
    K.air('back to everyone', T['back'] + .06, 0); K.low(T['back'] + .04, .34); K.tap('one goes quiet', T['quiet'] + .04, 0, r=.55, lp=1200, pan=.1); K.pop('there they are', T['lit'] + .05, 2, A4); K.low(T['lit'] + .04, .34); K.pop('asking', T['ask'] + .06, 2, pan=.25); K.pop('they answer', T['laugh'] + .06, 3, Fs5, pan=-.25)
    # ---- at any step, or every step
    K.air('back to the steps', T['steps'] + .06, 0, r=1.06); K.low(T['steps'] + .04, .36); [K.tap(f'any step, {i}', T[f'any{i}'] + .02, 1, r=.66 + .05 * i) for i in (1, 2, 3)]; K.drop('every step', T['every'] + .04, 4); K.low(T['every'] + .04, .48, 110, .7)
    K.air('all into the square', T['logo'] - .16, 0, r=-1., at=.1, rel=.03); K.low(T['logo'], .50, 110, .8)

SAMPLE = dict(ring1=0., pull=.72, ring2=1.25, answer=1.875, say1=2.15, say2=2.95, say3=4.1, cal=5., day=5.94, lift=6.25, booked=6.875, crm=7.5, grab=8.6, drop=9.22, into=10., f1=10.3, f2=10.62, f3=10.94, f4=11.25, done=11.7, msg=12.5, b2=13.12, b3=13.75, b4=14.45)   # the first 16 seconds of "AI that", before it was rebuilt
FILMS = {'update-available': (update_available, 50, lambda: clock('update-available')), 'ai-that-sample': (ai_that_sample, 16, lambda: SAMPLE), 'ai-that': (ai_that, 37, lambda: clock('what-we-do'))}
if __name__ == '__main__':
    f, length, t = FILMS[FILM]; K = Kit(BB, SK, length); f(K, t()); e, g = limit(K.mix(.6), .60); e = np.clip(e * UP, -.98, .98); sf.write(OUT, e, SR, subtype='PCM_24')
    print(FILM, '|', len(K.cues), 'effects from', len(K.used), 'recordings | loudness', round(lufs(e), 1), 'LUFS, peak', round(db(np.abs(e).max()), 1), 'dB, limiter', round(g, 1), 'dB')
    if '--each' in sys.argv: print(' | '.join(f'{t:5.2f} {n}' for n, x, t, t0, over in K.cues))
