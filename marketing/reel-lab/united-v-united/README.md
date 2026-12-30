# United v United

Reel 4, fourth cut. 76 seconds. 30 December 2026. Alex on the third: "literally perfect apart from" the Šeško joke, so this cut changes those 8.7 seconds and nothing else. **Waiting for Alex on the new joke.** The earlier
cuts, and a version with traffic cones before those, are only in the git history. It replaces [Slow news](../slow-news/README.md).

A sports channel reports, completely straight, that Manchester United have run out of teams to lose to. So they play themselves, and lose. This is how.

Every time Diogo Dalot gets the ball the whole stadium shouts "shoot!", so he does, into space. Bruno Fernandes complains to the referee about Bruno Fernandes. Neither team can find Benjamin Šeško, the £74 million
striker. *He's six foot five.* At half time they make three changes, all managers, same system. In the last minute Harry Maguire goes up front for both teams, so nobody is at home when Dalot's shot comes back down.
Own goal. *That's the problem with playing yourself. Even when you score, you lose.*

*And you do it every day.* Battling yourself, battling your own team. It's not the players, it's the system: the same tangled drawing the three managers held up, now under your feet. So we build AI
that plays on your side. Start with one signing, then build the team around it. The arrows pull straight. "Adapt. Or get left behind."

| File | What it is |
|---|---|
| `say.py` | The script and the direction for the voice |
| `timing.py` | Cuts the silence and sets the pauses. Writes `cues.js` and `cues.json` |
| `clock.js` | When every shot and every hit happens. The picture and the sound both read it |
| `world.js` | The 3D table, the players, the crowd, the missing poster, the torches, the tactics board and every other prop. All built in code |
| `film.js`, `index.html` | The film: seventeen shots, the captions, the ending |
| `retake.py` | Puts lines from another take into a finished voice track, without moving anything else |
| `sound.py` | The mix. Recordings only |

```
python -I timing.py take.wav take.json cues.js voice0.wav          # take.json is every word and its time
python -I retake.py voice0.wav cues.json take-3.wav voice.wav cues.js  # the Šeško joke, from a later take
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
| £74 million for Benjamin Šeško | [The fee reported in August 2025](https://en.wikipedia.org/wiki/Benjamin_%C5%A0e%C5%A1ko), add-ons included. Reports differ between £73.7m and £74m |
| Three changes, all managers | They have really had [three in a year](https://en.wikipedia.org/wiki/2026%E2%80%9327_Manchester_United_F.C._season). Nobody is named and none of the three looks like anyone |
| "Even when you score, you lose" | The joke. The film never says where they are in the league, because that changes every week |
| "Start with one signing. Then build the team around it" | How we work: one thing first, then the rest. Not a client's result, and no time or money promised |

**Check on the day it is posted:** all four players are still at the club, none of them is in the news for something sad, and none of the jokes is about an injury.

**Benjamin Šeško is injured (30 December 2026).** He has been out since September with a shin problem and is [reported to be back at the end of January or in early February](https://www.sportbible.com/football/football-news/man-utd/benjamin-sesko-return-date-manchester-united-injury-554468-20261226).
The joke is about a match he is standing in the middle of, but "neither team could find" him could still be read that way. Alex to decide: post it as it is, or hold it until he is back.

## Where the jokes come from

What fans and rivals really post, read through news sites because X can't be read without an account. The joke is ours to use; nobody's words are copied.

| Joke | Fans have been doing it here |
|---|---|
| "Shoot!" | [Filling Dalot's post with "SHOOOOT"](https://tribuna.com/en/blogs/shoooooot-man-united-fans-turn-diogo-dalots-humble-postmatch/) |
| Bruno and his arms | [His own words: "my problem is talking with my arms"](https://www.goal.com/en-au/news/bruno-fernandes-responds-gary-neville-arm-waving-critics-frequent-gesturing-isnt-moaning/bltae086a114cfe0557) |
| Nobody can find Šeško | ["Completely anonymous", and "has he touched the ball today?"](https://www.goal.com/en/lists/benjamin-sesko-savaged-completely-anonymous-derby-worse-than-antony-man-city-defeat/blt4381955a46c6d56e). He is [6ft 5](https://en.wikipedia.org/wiki/Benjamin_%C5%A0e%C5%A1ko), and fans do call him [Big Ben](https://n1info.si/magazin/benjamin-sesko-dvignil-veliko-prahu-tabloidi-so-se-poigrali-z-njegovim-priimkom/). The joke is on the people looking |
| Same system | [The argument about 3-4-3](https://www.skysports.com/football/news/37587/13321126/ruben-amorims-man-utd-tactics-will-3-4-3-formation-ever-work-for-head-coach-at-old-trafford), which outlived the manager who started it |
| Maguire up front | [What happens when they need a goal late on](https://www.sportbible.com/football/harry-maguire-striker-man-united-europa-league-real-sociedad-20221103) |
| The table upside down, on the ticker | [Rival fans' pictures, Christmas 2026](https://www.vietnam.vn/en/dan-mang-ram-ro-che-anh-hai-huoc-va-dau-xot-khi-m-u-cham-day-ngoai-hang-anh) |
| "Get home safe", on the ticker | [The club's own post, and the replies](https://k24.digital/sports/epl/fans-brutally-troll-manchester-united-over-get-home-safe-post-as-relegation-fears-deepen-ahead-of-arsenal-clash) |
| "Sacked in the morning", on the ticker | [Sung at the new manager 13 minutes into his first game](https://www.espn.com/soccer/story/_/id/50563425/liverpool-fans-taunt-mauricio-pochettino-calamitous-man-united-defeat-sacked-morning) |
| The leaking roof, on the ticker | [A billboard outside the ground](https://www.goal.com/en/lists/man-utd-red-devils-trolled-old-trafford-billboard-checkatrade/blt7ffab80849f18038) |

## Rules

- **The players are named, because Alex asked for it.** Three current jokes about how they play, and one about a fee. Nothing about injuries, looks, private life or character.
- **There is a risk in that, and it is Alex's call.** The [advertising rules, 6.1](https://www.asa.org.uk/type/non_broadcast/code_section/06.html), say a real person must not be shown in "an adverse or
  offensive way" without written permission, and urge you to ask first. Don't tag the players or put their names in the hashtags, and never put money behind this cut as an advert.
- **A version with no names** needs a new voice take ("the right back", "the captain", "the £74 million striker", "the centre half") and new captions. No picture changes except the shirts and labels.
- **Nothing of the club's:** no badge, no real kit, no sponsor. Plain red shirts.
- **Every player is the same toy.** Hair and skin only, plus height for Šeško. No caricature, no real face.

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
- **Nothing else moved.** The new lines fill exactly the time the old ones had. The four frames rendered again just before the joke came out identical to the last cut, and the sound is the last cut's outside 20.3 to 29.0 seconds. The half time shot was
  rendered again because the old alarm's red light was leaking on to it.
- `retake.py` drops lines from another take into a finished voice track. It used take 3 of 5: this line sits at the same pitch as the one it replaced (109 Hz) and has the closest tone.
- Flashing: 3 in the worst second, at 14 seconds when the ball leaves. The limit is 3, so don't add another cut there.
- Every line was heard back from the finished file by speech recognition. The music is silent under "He's six foot five" and "Adapt".
- An AI model watched the third cut cold. Hook 9, story 8, ending 7. It first suspected an advert at 0:59, and thought no player was treated cruelly. It liked the supermarket joke that Alex threw out, so it is a check, not a judge.
