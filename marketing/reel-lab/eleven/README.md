# Eleven

Reel 4, second go. 65 seconds. First cut, 28 December 2026. **Waiting for Alex.** It replaces [Slow news](../slow-news/README.md).

A sports channel reports, completely straight, that Manchester United have been replaced by eleven traffic cones. Nobody noticed until half time. The cones held
their shape. One got man of the match, one was sold to Saudi Arabia, one has a podcast. *But say what you like about the cones. At least there were eleven of
them.* The music stops. *How many have you got?* In a small business it's you in goal, you in defence, you in midfield and you up front. On the bench: a cone.
So make a sub. "Adapt. Or get left behind. By a cone."

**Eleven** holds it together: eleven players, eleven cones, eleven hours a week.

| File | What it is |
|---|---|
| `say.py` | The script and the direction for the voice |
| `timing.py` | Cuts the silence and sets the pauses. Writes `cues.js` and `cues.json` |
| `clock.js` | When every shot and every hit happens. The picture and the sound both read it |
| `world.js` | The 3D table, the players, the cones, the props. All built in code |
| `film.js`, `index.html` | The film: eighteen shots, the captions, the ending |
| `sound.py` | The mix. Recordings only |

```
python -I timing.py take.wav take.json cues.js voice.wav           # take.json is every word and its time
python -I sound.py voice.wav cues.json $SFX flute.wav coriolan.wav mix.wav
node ../the-blob/render.mjs --film eleven --foot $FOOT --out frames --jobs 1 --from 0 --to 16.5       # one quarter. Run four of these at once, up to 65.4
```

**Run it as four separate commands, not one with four jobs.** Pages in one browser share one graphics process, so one command uses one core: 25 minutes. Four take about six.

`$FOOT` needs `Archivo.ttf`, and from the npm package `three` 0.188: `build/three.module.js`, `build/three.core.js`, and `examples/jsm/environments/RoomEnvironment.js`
and `examples/jsm/geometries/RoundedBoxGeometry.js` in `jsm/`. The encode and the sizes are in `../the-blob/README.md`.

## What is true, and what is a joke

| It says | It is |
|---|---|
| Everything about the cones, up to "at least there were eleven of them" | **Made up, and obviously so.** No score, table place, player, manager or date in it is real |
| Eleven hours a week, just on admin | Average for 1,000 UK small business owners, July 2026: [American Express and Small Business Saturday](https://retailtimes.co.uk/amex-sme-barometer-small-business-owners-spend-nearly-twice-the-time-on-admin-than-growing-their-business/). The source is on screen |
| Seven full matches | Our sum. 660 minutes is 7.3 matches of 90 |
| "Invoice sent", "Payment chased", "Typed in once" | What we build. Not a client's result |

- **Nothing of the club's:** no badge, no real kit, no sponsor, nobody's face or name. Plain red shirts. Keep it that way.
- **The joke is on the cones,** not on a person. We left out the manager being sacked, because Alex wanted funny, not facts.
- **It doesn't go off.** No result can make it wrong, so it isn't tied to a match day.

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

1,960 frames, 65.4 seconds. Every word heard back correctly from the finished mix. -14.4 LUFS, peak -1.6 dB. Flashing: three a second at worst, which is the limit. The first render had
four, from white paper flying close to the camera, so the paper there is darker and stays low. The cold viewing by a video model did not run: the service was busy.
