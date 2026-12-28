# Slow news

Reel 4, first go. 65 seconds, 28 December 2026. **Replaced by [United v United](../united-v-united/README.md).** Alex liked it, but wanted animation all the way through, a more recent story than HS2, and a link that isn't a jump. Its channel, captions and sound carry on there.

A rolling news channel, played completely straight: a snail is beating HS2. Archie, the fastest snail on record, would have got to Birmingham and back
since building started, and be on his way there again. Underneath London a boring machine called Karen works day and night, and even Karen got Christmas off.
*Did you?* Every small business has a boring machine. It's you. So we build boring machines, too. "Adapt. Or get left behind. By a snail."

It is the first reel that shows what we do, and the first that asks for something: *Comment "boring", and tell us yours.*

| File | What it is |
|---|---|
| `say.py` | The script and the direction for the voice |
| `timing.py` | Cuts the silence, sets the pauses, leaves out the lines the picture already says. Writes `cues.js` and `cues.json` |
| `clock.js` | When every shot happens. The picture and the sound both read it |
| `film.js`, `index.html` | The film |
| `map.js`, `prep_map.py` | The coast of Britain, and a simple trace of the line |
| `prep_snail.py` | Cuts out the two snails, and grows the road from the photo one of them is in |
| `prep_clips.sh` | The people at work. Crop, colour and size only |
| `sound.py` | The mix. Recordings only |

```
python -I prep_snail.py $PHOTOS $FOOT && python -I prep_map.py $NE_SUBUNITS map.js && sh prep_clips.sh $CLIPS $FOOT      # $FOOT also needs Archivo.ttf and london.jpg
python -I timing.py take.wav take.json cues.js voice.wav           # take.json is every word and its time
python -I sound.py voice.wav cues.json $SFX flute.wav coriolan.wav mix.wav
node ../the-blob/render.mjs --film slow-news --foot $FOOT --out frames       # under a minute. --scale 2 for 4K
```

The encode and the sizes are in `../the-blob/README.md`.

## What is true

**Look the dates up again on the day it is posted.** HS2 changes.

| It says | It is | Source |
|---|---|---|
| The fastest snail on record, 13 inches in 2 minutes, Norfolk, 1995 | Archie, 33 cm in 2 minutes. He went "to stud in a cabbage patch" | [Guinness World Records](https://www.guinnessworldrecords.com/world-records/70393-fastest-snail-racing) |
| Birmingham by April 2023, home, and on his way again now | Our sum. 140 miles at 238 metres a day is 946 days one way, from 4 September 2020. He arrives on 8 April 2023, is back in London in November 2025, and on 28 December 2026 is 44% of the way there again | Building began: [HS2 on Wikipedia](https://en.wikipedia.org/wiki/High_Speed_2) |
| Meant to open in 2026, now 2036 to 2039 | First planned for December 2026. Now May 2036 to October 2039 | [Report to Parliament, May 2026](https://www.gov.uk/government/speeches/hs2-6-monthly-report-to-parliament-may-2026) |
| Karen, 16 metres a day, day and night | One of two machines digging the tunnel to Euston | [ianVisits](https://www.ianvisits.co.uk/articles/hs2s-tunnel-boring-machines-are-halfway-to-euston-94341/) |
| 40 metres under London | HS2 gives 35 to 45 metres for the part being dug | [HS2](https://www.hs2.org.uk/work-items/euston-tunnel-construction-update/) |
| Christmas off, back 4 January | The digging stops for Christmas and starts again on 4 January | Same |
| Eleven hours a week | Average time on admin, 1,000 UK small business owners, July 2026 | [American Express and Small Business Saturday](https://retailtimes.co.uk/amex-sme-barometer-small-business-owners-spend-nearly-twice-the-time-on-admin-than-growing-their-business/) |

- **It is an imaginary race.** The script says "if". Archie died long ago and never left London.
- **The joke is about the machine and the delay,** never about a person who works on it. Karen is a machine's name. Don't make it a joke about women called Karen.
- **"Invoice sent", "Payment chased", "Typed in once"** are what we build, not a client's result.
- **The invoices are made up.**

## Where everything comes from

| What | From | Licence |
|---|---|---|
| Archie (a stand-in, and the film says so) and the snail on the road | iNaturalist photos 111402005 and 75352211 | CC0 |
| The map | Natural Earth, 1:10m | Public domain |
| The people at work, and the London skyline | Coverr: calculator at a desk 553, paper in the printer 4871, phone at lunch 3442, laptop keyboard 8013, cityscape of London 6317 | Free for business use. Never edit the people. A boat with a company's name is cropped out |
| Karen, the board, the lettuce, the hat | Drawn by us, in code | Ours |
| The news lettering | Archivo | Open Font Licence |
| Music, the bulletin | Mozart, *The Magic Flute* overture, Musopen on archive.org | Public domain |
| Music, from the paperwork on | Beethoven, *Coriolan*, same collection | Public domain |
| Effects | Day 1's CC0 set | CC0 |

**No credit is needed.** Turn on the AI label, because the narrator is a generated voice. The channel is invented: never use a real
broadcaster's name, colours or music, or HS2's logo.

## When to post it

In January. "Even Karen got Christmas off. Did you?" goes stale by February. To use it later, cut from "Nothing but boring" to "Every small business has a boring machine".

## Checks on this cut

Every word heard back correctly. -14.9 LUFS, peak -1.8 dB. Flashing: one a second at worst (the first render had four, from white paper flying over black, so each
sheet now fades as it goes). A cold viewing by a video model gave the hook 9, the story 9 and the ending 8 out of 10, and first suspected an advert at 0:38, which is
the turn. It called the drilling music "energetic" and 8 out of 10 for upbeat, although it is the darkest opening we have: **Alex to judge by ear.**
