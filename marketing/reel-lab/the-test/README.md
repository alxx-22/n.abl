# The test

Reel 3. 61 seconds. First finished cut, 28 December 2026. No creature and no cartoon: the whole film is one of those "click all the
traffic lights" tests, made of real photos. The header of the test is the caption, so it works with the sound off.

You were never just being tested, you were teaching it. Then the computer sits the test and gets 100%. Then there is one more question:
click the human. The last square, bottom right, is you. It becomes the amber square in the logo.

| File | What it is |
|---|---|
| `say.py` | The script and the direction for the voice |
| `timing.py` | Cuts the silence, sets the pauses, lays the ending on the piano's chords. Writes `cues.js` and `cues.json` |
| `clock.js` | When every shot, click and key happens. The picture and the sound both read it |
| `film.js`, `index.html` | The film |
| `prep_stills.py`, `prep_live.sh`, `prep_striker.py` | Cut the photos and the nine live squares |
| `sound.py` | The mix |

```
python3 -I prep_stills.py $ASSETS $FOOT && bash prep_live.sh $ASSETS $FOOT && python3 -I prep_striker.py $ASSETS $FOOT
python -I timing.py take.wav take.json cues.js voice.wav          # take.json is every word and its time
python -I sound.py voice.wav cues.json $SFX $MUSIC mix.wav
node ../the-blob/render.mjs --film the-test --foot $FOOT --out frames        # --scale 2 for 4K, with --jobs 2
```

`$FOOT` also needs `page.jpg`: page n107 of `originofspecies00darwuoft` on archive.org. The encode and the sizes are in `../the-blob/README.md`.

## What is true, and what must not be claimed

- **Old books and house numbers:** true. The early tests helped to read the New York Times archive and Google Books, and from 2012 door numbers
  from Street View ([TechCrunch](https://techcrunch.com/2012/03/29/google-now-using-reCAPTCHA-to-decode-street-view-addresses)).
- **"Millions of times a day":** true, and modest. The study below uses 100 million a day.
- **819 million hours, over 13 years:** an estimate by UC Irvine researchers, 2023 ([paper](https://arxiv.org/abs/2311.10911)). It is everybody's time, not one person's, and the payslip says so.
- **100%:** ETH Zurich, 2024 ([paper](https://arxiv.org/abs/2409.08831)). Their model solved all of the picture tests. Earlier work managed 68 to 71%.
- **Never say the clicks trained driverless cars, or any named company's AI.** It is widely believed and unproven. Google's old page said the effort
  went into "building machine learning datasets", but it told [The Register](https://www.theregister.com/2024/07/24/googles_recaptchav2_labor/) that the
  picture answers are only used to improve the test itself. "It was a lesson, and you were the teacher" is as far as we go.
- **"Click the human":** all eight others work without a person steering. Robot arms being guided by somebody were left out for that reason.

## Where everything comes from

| What | From | Licence |
|---|---|---|
| Street photos | UK-Road-DashCam, Hugging Face | MIT. Number plates and shop names are blurred where they can be read |
| Bikes, London bus, crossing, hoover and dog, factory, saw mill, code, the man on his phone | Coverr | Free for business use |
| Driverless taxi | JJRicks Studios | **CC BY 3.0: credit needed** |
| Helicopter on Mars | NASA/JPL-Caltech | Free with credit. Never suggest they back us |
| Floating robots | NASA (Astrobee) | Same |
| Robot footballer | Unitree RoboCup set, Hugging Face | Apache 2.0 |
| Page 100 of *On the Origin of Species* | archive.org | Public domain. The two wobbly words really are on that page: "those which do survive, the best adapted" |
| Piano | Bach, preludes in C minor and E flat minor, Kimiko Ishizaka, *Open Well-Tempered Clavier* | Public domain |
| Effects | Day 1's CC0 set | CC0 |

The door numbers are ours, set on real brickwork. The card is our own design: never copy a real test's logo, colours or layout.

**Credit for the caption:** "Driverless taxi: JJRicks Studios, CC BY 3.0, cropped and regraded. Mars and space station footage: NASA/JPL-Caltech and NASA."
Turn on the AI label, because the narrator is a generated voice.

## Checks on this cut

Every word heard back correctly. -14.8 LUFS, peak -1.1 dB. Flashing: 3 a second at worst, during the wall of photos, which is the limit. Don't speed that shot up or
brighten it. A cold viewing by a video model: it did not feel like an advert, and the turn at "you were the teacher" was the strongest moment.
