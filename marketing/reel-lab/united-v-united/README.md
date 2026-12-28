# United v United

Reel 4, third go. 72 seconds. First cut, 28 December 2026. **Waiting for Alex.** It replaces [Slow news](../slow-news/README.md) and a version with traffic cones, which is only in the
git history.

A sports channel reports, completely straight, that Manchester United played Manchester United, and lost. The fans are so back and so over about the same goal. The left back is injured in
the coin toss, the winger spins round three times and passes to nobody, the captain has a row with the captain, and they get through eleven managers by full time. *But that's the problem
with playing yourself. You can't win.* The music stops, and the first shot of the film comes back with one man at each end of the table. *And you do it every night.*

You win the job. Then you lose the evening doing the paperwork. Eleven hours a week. You, against you. So we build AI that plays on your side. "Adapt. Or get left behind. By yourself."

| File | What it is |
|---|---|
| `say.py` | The script and the direction for the voice |
| `timing.py` | Cuts the silence and sets the pauses. Writes `cues.js` and `cues.json` |
| `clock.js` | When every shot and every hit happens. The picture and the sound both read it |
| `world.js` | The 3D table, the players, the managers, the props. All built in code |
| `film.js`, `index.html` | The film: twenty-one shots, the captions, the ending |
| `sound.py` | The mix. Recordings only |

```
python -I timing.py take.wav take.json cues.js voice.wav           # take.json is every word and its time
python -I sound.py voice.wav cues.json $SFX flute.wav coriolan.wav mix.wav
node ../the-blob/render.mjs --film united-v-united --foot $FOOT --out frames --jobs 1 --from 0 --to 4       # four seconds. Keep four of these running at once, up to 72.4
```

**Run separate commands, not one with four jobs.** Pages in one browser share one graphics process, so one command uses one core: 25 minutes. Four at a time take about eight.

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
| Everything up to "in Saudi Arabia", and the ticker | **Made up, and obviously so.** A team can't play itself. No result, player or manager in it is real |
| Eleven managers | A joke that leans on a real number: [eleven different people](https://news.bet365.com/en-gb/article/how-many-managers-have-manchester-united-had-since-sir-alex-ferguson/2026111211001152006) have managed the club since 2013, caretakers included. The film never says so, so a new appointment doesn't make it wrong |
| Eleven hours a week | Average for 1,000 UK small business owners, July 2026: [American Express and Small Business Saturday](https://retailtimes.co.uk/amex-sme-barometer-small-business-owners-spend-nearly-twice-the-time-on-admin-than-growing-their-business/). The survey's word is "admin". Ours is "paperwork", because Alex doesn't want "admin" said. The source is on screen |
| "It stays late", "You go home" | What the AI we build is for. Not a client's result, and no hours or money promised |

- **Nothing of the club's:** no badge, no real kit, no sponsor. Plain red shirts. Keep it that way.
- **Types, not people.** "The captain", "the winger", "the ninety million pound striker": no names, no faces, nobody who could be recognised. The advertising rules say not to mock a real
  person in an advert without asking them. Keep names out of the caption and the hashtags as well.
- **The fan's post is our own design,** not any app's, and has no handle.

## Where everything comes from

| What | From | Licence |
|---|---|---|
| Every picture | Built by us, in code, with three.js | Ours. three.js is MIT |
| The lettering | Archivo | Open Font Licence |
| Music, the bulletin | Mozart, *The Magic Flute* overture, Musopen on archive.org | Public domain |
| Music, after the turn | Beethoven, *Coriolan*, same collection | Public domain |
| Effects | Day 1's CC0 set | CC0 |

**No credit is needed.** Turn on the AI label, because the narrator is a generated voice.

## Checks on this cut

2,171 frames, 72.4 seconds. Every word heard back correctly from the finished file. -14.3 LUFS, peak -1.9 dB. The music is at least 10 dB under every line, stops a second before the
turn, and is silent under "Adapt". Flashing: two a second at worst, and the limit is three. The cold viewing by a video model did not run: the service was busy.
