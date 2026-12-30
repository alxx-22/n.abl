# United v United

Reel 4. 76 seconds. 30 December 2026. Alex on the third: "literally perfect apart from" one joke, so the fourth and fifth cuts change those 8.7 seconds and nothing else. The fifth uses the joke Alex asked for, the United Strand. **Approved** and exported on 30 December. What to write under it is in [`captions.md`](captions.md). The earlier
cuts, and a version with traffic cones before those, are only in the git history. It replaces [Slow news](../slow-news/README.md).

A sports channel reports, completely straight, that Manchester United have run out of teams to lose to. So they play themselves, and lose. This is how.

Every time Diogo Dalot gets the ball the whole stadium shouts "shoot!", so he does, into space. Bruno Fernandes complains to the referee about Bruno Fernandes. One fan said he wouldn't cut his hair until they won five
games in a row. *That was in 2024.* At half time they make three changes, all managers, same system. In the last minute Harry Maguire goes up front for both teams, so nobody is at home when Dalot's shot comes back down.
Own goal. *That's the problem with playing yourself. Even when you score, you lose.*

*And you do it every day.* Battling yourself, battling your own team. It's not the players, it's the system: the same tangled drawing the three managers held up, now under your feet. So we build AI
that plays on your side. Start with one signing, then build the team around it. The arrows pull straight. "Adapt. Or get left behind."

| File | What it is |
|---|---|
| `say.py` | The script and the direction for the voice |
| `timing.py` | Cuts the silence and sets the pauses. Writes `cues.js` and `cues.json` |
| `clock.js` | When every shot and every hit happens. The picture and the sound both read it |
| `world.js` | The 3D table, the players, the crowd, the hair, the scissors, the tactics board and every other prop. All built in code |
| `film.js`, `index.html` | The film: seventeen shots, the captions, the ending |
| `retake.py` | Puts lines from another take into a finished voice track, without moving anything else |
| `sound.py` | The mix. Recordings only |

```
python -I timing.py take.wav take.json cues.js voice0.wav          # take.json is every word and its time
python -I retake.py voice0.wav cues.json take.wav voice.wav cues.js    # the hair joke, from a later take
python -I sound.py voice.wav cues.json $SFX liberty-bell.wav coriolan.wav mix.wav
node ../the-blob/render.mjs --film united-v-united --foot $FOOT --out frames --jobs 1 --from 0 --to 4       # four seconds. Keep four of these running at once, up to 75.96
```

**Run separate commands, not one with four jobs.** Pages in one browser share one graphics process, so one command uses one core. Every extra exposure of motion blur is a whole extra picture, so
use as few as look right.

`$FOOT` needs `Archivo.ttf`, and from the npm package `three` 0.188: `build/three.module.js`, `build/three.core.js`, and `examples/jsm/environments/RoomEnvironment.js`
and `examples/jsm/geometries/RoundedBoxGeometry.js` in `jsm/`. The encode and the sizes are in `../the-blob/README.md`.

## The ending is the website's

`ending()` copies the opening of nabl.agency: the amber square, three leaves turning out of it, folding into one, then the light. The shapes, turns, times and curves are the ones in
`src/components/ui/leaf.js` and `src/styles/home.css`, a tenth slower (`SITE` in `clock.js`).
The light behind it is not a copy: `siteLight()` runs the website's own engine, `src/components/ground/engine.js`, on the film's clock. Checked against the live site at ten moments. If the
website's opening changes, change the leaves here too. The light follows by itself.

## The system

`drawSystem()` in `world.js` draws twelve passes between eleven positions. At `s = 0` it is a plate of spaghetti, and at `s = 1` it is a team that passes. The managers' boards and the pitch under
your team are the same drawing, so "it's the system" is something you have already seen. Its colour goes from red to blue **through cream**: straight from one to the other passes through purple, and
purple is never ours.

## What is true, and what is a joke

| It says | It is |
|---|---|
| The match, everything that happens in it, and the ticker | **Made up, and obviously so.** A team can't play itself |
| "One fan said he wouldn't cut his hair until they won five games in a row. That was in 2024" | **True.** [Since 5 October 2024](https://bleacherreport.com/articles/25426375-manchester-united-fans-viral-no-haircut-challenge-rolls-2026-season-after-sunderland-draw), and still posting at the start of December 2026 |
| DAY 816, STREAK 0/5 | True on 30 December 2026 as a day count. Everything after 816 is the joke |
| 4/5, then 0 | True. [Four wins in a row](https://www.goal.com/en-gb/lists/doing-it-for-the-united-strand-michael-carrick-reveals-man-utd-squad-s-thoughts-as-long-suffering-fan-frank-illet-closes-in-on-haircut/blt3c63b385bae36425), then [a draw at West Ham](https://www.foxsports.com/stories/soccer/the-united-strand-hits-500-day-milestone-of-haircut-challenge-after-being-denied-trim-by-man-utds-draw-with-west-ham) on about day 493. The counter reads 494 as it drops |
| Three changes, all managers | They have really had [three in a year](https://en.wikipedia.org/wiki/2026%E2%80%9327_Manchester_United_F.C._season). Nobody is named and none of the three looks like anyone |
| "Even when you score, you lose" | The joke. The film never says where they are in the league, because that changes every week |
| "Start with one signing. Then build the team around it" | How we work: one thing first, then the rest. Not a client's result, and no time or money promised |

**Check on the day it is posted:** Dalot, Bruno Fernandes and Maguire are still at the club, none of them is in the news for something sad, and **he still hasn't had his haircut**. If United win five in a row, this joke is over.

## Where the jokes come from

What fans and rivals really post, read through news sites because X can't be read without an account. The joke is ours to use; nobody's words are copied.

| Joke | Fans have been doing it here |
|---|---|
| "Shoot!" | [Filling Dalot's post with "SHOOOOT"](https://tribuna.com/en/blogs/shoooooot-man-united-fans-turn-diogo-dalots-humble-postmatch/) |
| Bruno and his arms | [His own words: "my problem is talking with my arms"](https://www.goal.com/en-au/news/bruno-fernandes-responds-gary-neville-arm-waving-critics-frequent-gesturing-isnt-moaning/bltae086a114cfe0557) |
| The hair | [The United Strand](https://www.goal.com/en/news/the-united-strand-man-utd-fan-viral-hair-cut-challenge/blt80c6847017ade049), a daily count that football social media has followed for two years |
| Same system | [The argument about 3-4-3](https://www.skysports.com/football/news/37587/13321126/ruben-amorims-man-utd-tactics-will-3-4-3-formation-ever-work-for-head-coach-at-old-trafford), which outlived the manager who started it |
| Maguire up front | [What happens when they need a goal late on](https://www.sportbible.com/football/harry-maguire-striker-man-united-europa-league-real-sociedad-20221103) |
| The table upside down, on the ticker | [Rival fans' pictures, Christmas 2026](https://www.vietnam.vn/en/dan-mang-ram-ro-che-anh-hai-huoc-va-dau-xot-khi-m-u-cham-day-ngoai-hang-anh) |
| "Get home safe", on the ticker | [The club's own post, and the replies](https://k24.digital/sports/epl/fans-brutally-troll-manchester-united-over-get-home-safe-post-as-relegation-fears-deepen-ahead-of-arsenal-clash) |
| "Local barber still waiting for five wins in a row", on the ticker at 0:10 | The hair joke, planted ten seconds early. "Trust the process" is on the same ticker, and the fan says it later |
| "Sacked in the morning", on the ticker | [Sung at the new manager 13 minutes into his first game](https://www.espn.com/soccer/story/_/id/50563425/liverpool-fans-taunt-mauricio-pochettino-calamitous-man-united-defeat-sacked-morning) |
| The leaking roof, on the ticker | [A billboard outside the ground](https://www.goal.com/en/lists/man-utd-red-devils-trolled-old-trafford-billboard-checkatrade/blt7ffab80849f18038) |

## Rules

- **The players are named, because Alex asked for it.** Three current jokes about how they play. Nothing about injuries, looks, private life or character.
- **There is a risk in that, and it is Alex's call.** The [advertising rules, 6.1](https://www.asa.org.uk/type/non_broadcast/code_section/06.html), say a real person must not be shown in "an adverse or
  offensive way" without written permission, and urge you to ask first. Don't tag the players or put their names in the hashtags, and never put money behind this cut as an advert.
- **A version with no names** needs a new voice take ("the right back", "the captain", "the centre half") and new captions. No picture changes except the shirts and labels.
- **Nothing of the club's:** no badge, no real kit, no sponsor. Plain red shirts.
- **Every player is the same toy.** Hair and skin only. No caricature, no real face.
- **The fan isn't named or copied.** No name, handle or likeness: a toy with long hair. He is [raising money for a children's wig charity](https://www.fourfourtwo.com/person/who-is-the-united-strand-why-manchester-united-fan-frank-ilett-is-refusing-to-cut-his-hair) with it, so the joke is always on the team, never on him. Don't write a caption that laughs at him. Tagging him needs his OK first, because this is a business's post.

## Where everything comes from

| What | From | Licence |
|---|---|---|
| Every picture | Built by us, in code, with three.js | Ours. three.js is MIT |
| The lettering | Archivo | Open Font Licence |
| Music, the football | Sousa, *The Liberty Bell*, [United States Marine Band](https://archive.org/details/InternetJukebox.JPS.48) | Public domain |
| Music, after the turn | Beethoven, *Coriolan*, same collection | Public domain |
| Effects | Day 1's CC0 set | CC0 |

**No credit is needed.** Turn on the AI label, because the narrator is a generated voice.

## Checks on this cut

- 2,279 frames. 75.96 seconds, 1080 x 1920, -14.8 LUFS, peak -1.9 dBFS, and it decodes without an error.
- **Nothing else moved.** The new lines fill exactly the time the old ones had. The frames either side of the joke are identical to the approved cut, and the sound is the approved cut's outside 20.3 to 29.0 seconds. The half time shot was
  rendered again in the fourth cut because an old alarm's red light was leaking on to it.
- `retake.py` drops lines from another take into a finished voice track. It used the second of three new takes: the closest to the story around it (122 Hz against 119) and in tone.
- **One name, one time, in `clock.js`.** The fourth cut used `up` twice, which quietly cancelled the crowd standing up for Dalot in every frame rendered afterwards. Nothing failed. It only showed when the 4K frames were compared with the approved ones.
- **Compare every 4K frame with its 1080p twin before exporting.** That check is what found it.
- Flashing: 3 in the worst second, at 14 seconds when the ball leaves. The limit is 3, so don't add another cut there.
- Every line was heard back from the finished file by speech recognition. The music stops when the streak goes back to nought, and there is none under "Adapt".
- An AI model watched the third cut cold. Hook 9, story 8, ending 7. It first suspected an advert at 0:59, and thought no player was treated cruelly. It liked the supermarket joke that Alex threw out, so it is a check, not a judge.
