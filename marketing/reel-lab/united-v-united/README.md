# United v United

Reel 4, second cut of this version. 80 seconds. 29 December 2026. **Waiting for Alex.** The first cut, and a version with traffic cones before it, are only in the git history. It replaces
[Slow news](../slow-news/README.md).

A sports channel reports, completely straight, that Manchester United have finally found a team they can beat. Manchester United. They lose.

The winger does a spin and never stops. The stadium shouts "shoot!" at the right back, so he does, into space. The £90 million striker misses an open goal from inside it. They sack the
manager and bring in the caretaker, the actual caretaker, who is brilliant until they give him the job. They sell the striker, who scores before he has unpacked, with the ball that went into
space. That leaves them bottom at Christmas, so the fans turn the table upside down. The parade's on Tuesday. *But that's the problem with playing yourself. You can't win.* The music has stopped,
and there is one man at each end of the table. *And you do it every night.*

You win the job. Then you lose the evening doing the paperwork. Eleven hours a week. You, against you. So we build AI that plays on your side. "Adapt. Or get left behind. By yourself."

| File | What it is |
|---|---|
| `say.py` | The script and the direction for the voice |
| `timing.py` | Cuts the silence and sets the pauses. Writes `cues.js` and `cues.json` |
| `clock.js` | When every shot and every hit happens. The picture and the sound both read it |
| `world.js` | The 3D table, the players, the crowd, the caretaker, the bus and every other prop. All built in code |
| `film.js`, `index.html` | The film: twenty shots, the captions, the ending |
| `sound.py` | The mix. Recordings only |

```
python -I timing.py take.wav take.json cues.js voice.wav           # take.json is every word and its time
python -I sound.py voice.wav cues.json $SFX liberty-bell.wav coriolan.wav mix.wav
node ../the-blob/render.mjs --film united-v-united --foot $FOOT --out frames --jobs 1 --from 0 --to 4       # four seconds. Keep four of these running at once, up to 80.5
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

## What is true, and what is a joke

| It says | It is |
|---|---|
| Everything up to "The parade's on Tuesday", and the ticker | **Made up, and obviously so.** A team can't play itself. No result, player or manager in it is real |
| "Bottom of the league at Christmas" | A joke that is also true: they were [bottom on 25 December 2026](https://sports.yahoo.com/soccer/articles/liverpool-fans-sniggering-martin-skrtel-102900843.html). They won their next game and climbed out, so never say they are bottom **now** |
| Eleven hours a week | Average for 1,000 UK small business owners, July 2026: [American Express and Small Business Saturday](https://retailtimes.co.uk/amex-sme-barometer-small-business-owners-spend-nearly-twice-the-time-on-admin-than-growing-their-business/). The survey's word is "admin". Ours is "paperwork", because Alex doesn't want "admin" said. The source is on screen |
| "It stays late", "You go home" | What the AI we build is for. Not a client's result, and no hours or money promised |

## Where the jokes come from

What fans and rivals really post, read through news sites because X can't be read without an account. The joke is ours to use; nobody's words are copied.

| Joke | Fans have been doing it here |
|---|---|
| "Shoot!" | [Filling a defender's post with "SHOOOOT"](https://tribuna.com/en/blogs/shoooooot-man-united-fans-turn-diogo-dalots-humble-postmatch/) |
| The table turned upside down | [Rival fans' pictures, Christmas 2026](https://www.vietnam.vn/en/dan-mang-ram-ro-che-anh-hai-huoc-va-dau-xot-khi-m-u-cham-day-ngoai-hang-anh) |
| "Get home safe" on the ticker | [The club's own post, and the replies](https://k24.digital/sports/epl/fans-brutally-troll-manchester-united-over-get-home-safe-post-as-relegation-fears-deepen-ahead-of-arsenal-clash) |
| "Sacked in the morning" on the ticker | [Sung at the new manager 13 minutes into his first game](https://www.espn.com/soccer/story/_/id/50563425/liverpool-fans-taunt-mauricio-pochettino-calamitous-man-united-defeat-sacked-morning) |
| The leaking roof | [A billboard outside the ground](https://www.goal.com/en/lists/man-utd-red-devils-trolled-old-trafford-billboard-checkatrade/blt7ffab80849f18038) |
| Mice | [The ground's food hygiene rating](https://www.goal.com/en/lists/man-utd-two-star-food-hygiene-rating-mouse-droppings-old-trafford/blt2b4a8c98e1fab948) |
| Brilliant until he gets the job, better once he leaves | Old favourites. [One former player calls the second a myth](https://africa.espn.com/football/story/_/id/47355100/scott-mctominay-rejects-man-united-myth-exiting-players-improve) |

## Rules

- **Nothing of the club's:** no badge, no real kit, no sponsor. Plain red shirts. Keep it that way.
- **Types, not people.** "The winger", "the right back", "the ninety million pound striker": no names, no faces, nobody who could be recognised. The advertising rules say not to mock a real
  person in an advert without asking them. Keep names out of the caption and the hashtags as well.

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

2,415 frames, 80.5 seconds, turn at 51 (64%). Every word can be heard in the finished file. -14.2 LUFS, peak -1.9 dB. The march is at least 10 dB under every line, stops dead for "They lost", "From
inside it" and "The actual caretaker", and is gone before "But that's the problem". Nothing plays under "Adapt". Flashing: three a second at worst, around 16 seconds, and the limit is three.

A cold viewing by a video model, which is not an audience: hook 9, story 8, ending 7. It got the spin, space, open goal and table jokes, and first suspected an advert at the turn. It found the
Saudi Arabia joke a bit quick, and the turn a bit late.

**One fault to look for every time:** the silence-cutter took the "A" off "Adapt", because the word starts quietly and then pauses. `onset()` in `timing.py` walks back over it now. Always run speech
recognition on the finished file and read the result, and listen to "Adapt" on its own.
