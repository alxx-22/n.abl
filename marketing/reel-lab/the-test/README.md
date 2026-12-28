# The test

Reel 3. 67 seconds. Fourth cut, 28 December 2026. **Approved by Alex.** No creature and no cartoon: the whole film is one of those "click all the
traffic lights" tests, made of real photos. The header of the test is the caption, so it works with the sound off.

You were never just being tested, you were teaching it. What "it" is, nobody says. Then it takes the test, gets 100%, and gets a job: accountant,
sales advisor, receptionist. The last question is "click the human". Eight desks have nobody at them and work by themselves. The ninth square is
you, in bed, on your phone, watching this film. We go into the phone, and back into the film. "It's still learning. Are you? Adapt. Or get left behind."

## What Alex asked for on the first cut

- The purpose was hard to follow. Now it is said out loud: you taught it, and it got a job.
- "Click the human" did not lead to "adapt". Now the jobs come first, the squares are those jobs, and "It's still learning. Are you?" joins the two.
- Roles a small business has, not driver, cleaner and striker. Only one human in the grid.
- A person in bed on their phone, going into the phone and back into the film.

## What Alex asked for on the second cut

- "So it got a job" was three staff passes, which is only text, and it gave the ending away too early. Now it stays inside the test: nine real people at
  work, it ticks one, the person fades out, and the desk carries on without them. The later desks are the same desks.
- The slowed-down piano at the end is gone. Alex was sent two endings, no music and the opening of Brahms's First Symphony, and chose Brahms.
  `ENDING=none` still makes the other.

## What Alex asked for on the third cut

- "And the student was AI" is gone from the voice, the captions and the picture. It gave the hook away too early. Nothing says AI now until the first
  desk gets its label, 47 seconds in. The line is still in the voice take: `timing.py` skips it.
- The piano is muffled under "Meanwhile, you still don't know about the pole".
- The orchestra is about 4.5 dB lower from "Click the human" to "Watching this". Full volume at "It's still learning" is unchanged.
- The music stops dead just before "Adapt", and doesn't come back.

| File | What it is |
|---|---|
| `say.py` | The script and the direction for the voice |
| `timing.py` | Cuts the silence, sets the pauses, lays the ending on the piano's chords. Writes `cues.js` and `cues.json` |
| `clock.js` | When every shot, click and key happens. The picture and the sound both read it |
| `film.js`, `index.html` | The film |
| `desks.js` | The eight working desks: what is on their screens, laid on in true perspective |
| `prep_people.py` | The nine real people at work, from Coverr clips. Colour and brightness only |
| `prep_stills.py`, `prep_desks.py`, `track.py` | Cut the photos, take the desks down to night, turn the bed clip upright, and follow the phone's screen |
| `sound.py` | The mix |

```
python3 -I prep_stills.py $ASSETS $FOOT
python -I track.py $BED 15.8 17.8 16.6 track.json && python -I prep_desks.py $DESKS $FOOT $BED track.json
python -I timing.py take.wav take.json cues.js voice.wav          # take.json is every word and its time
python -I sound.py voice.wav cues.json $SFX $MUSIC mix.wav
node ../the-blob/render.mjs --film the-test --foot $FOOT --out frames        # --scale 2 for 4K, with --jobs 2
```

`$FOOT` also needs `page.jpg`: page n107 of `originofspecies00darwuoft` on archive.org. The encode and the sizes are in `../the-blob/README.md`.

## What is true, and what must not be claimed

- **Old books and house numbers:** true. The early tests helped to read the New York Times archive and Google Books, and from 2012 door numbers
  from Street View ([TechCrunch](https://techcrunch.com/2012/03/29/google-now-using-reCAPTCHA-to-decode-street-view-addresses)).
- **"Millions of times a day":** true, and modest. A UC Irvine study uses 100 million a day ([paper](https://arxiv.org/abs/2311.10911)).
- **100%:** ETH Zurich, 2024 ([paper](https://arxiv.org/abs/2409.08831)). Their model solved all of the picture tests. Earlier work managed 68 to 71%.
- **Never say the clicks trained driverless cars, or any named company's AI.** It is widely believed and unproven. Google's old page said the effort
  went into "building machine learning datasets", but it told [The Register](https://www.theregister.com/2024/07/24/googles_recaptchav2_labor/) that the
  picture answers are only used to improve the test itself. The "it" in the story is AI in general, never a named product.
- **The jobs are a story, not a result.** Nobody was replaced and no client is shown. "VAT return: filed" and the rest are made up for the screens. Don't quote them as something we have done.

## Where everything comes from

| What | From | Licence |
|---|---|---|
| Street photos | UK-Road-DashCam, Hugging Face | MIT. Number plates and shop names are blurred where they can be read |
| Bikes, London bus, crossing | Coverr | Free for business use |
| Nine people at work | Coverr. The clip names are in `prep_people.py` | Free for business use. Never edit the people |
| The person in bed | Coverr, *Girl waking up and using phone* | Free for business use. Only the phone's screen was replaced. Never edit the person |
| The eight desks | StockSnap: BK73EFUAWY, 7YVISD8ADQ, 0061559E5D, 298J6VAE28, DGPONB4TR9, APBHDAWG0F, W35FN4QNGR, 0NV2FAVPAX | CC0. Darkened, product logos painted out, our own screens |
| Page 100 of *On the Origin of Species* | archive.org | Public domain. The two wobbly words really are on that page: "those which do survive, the best adapted" |
| Piano | Bach, prelude in C minor, Kimiko Ishizaka. It stops for good when the lights go out. The orchestra ending is Brahms, Symphony no. 1, Czech National Symphony Orchestra, Musopen on archive.org, public domain, *Open Well-Tempered Clavier* | Public domain |
| Effects | Day 1's CC0 set | CC0 |

The door numbers are ours, set on real brickwork. The card is our own design: never copy a real test's logo, colours or layout.

**No credit is needed** in the caption any more. The driverless taxi and the NASA clips are gone, so The doorbell can keep its taxi.
Turn on the AI label, because the narrator is a generated voice.

## Exports

The same four files as Day 1, with the commands in `../the-blob/README.md`. For 4:5 the crop starts at 420 of 3840 (`crop=2160:2700:0:420`), all the way through.

## Checks on this cut

Every word heard back correctly. -15.2 LUFS, peak -1.6 dB. Flashing: 3 a second at worst, during the wall of photos, which is the limit. Don't speed that shot up or
brighten it. A cold viewing by a video model understood the link by itself: AI working, a person scrolling, so adapt. It scored the ending 2 (no music) and 3 (orchestra) out of 10 for upbeat. It first suspected an advert between 0:16 and 0:37.
