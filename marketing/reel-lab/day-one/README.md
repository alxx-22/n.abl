# Day one

**Do not post this one.** Its Mixkit clips turned out to be for personal use only, and `../the-blob` has replaced it.

The first cut of hook 1 in `business/19-content/reels/hooks/bank.md`. 45.6 seconds, 1080 × 1920, 30 frames a second.
The dish, the year and the flower bed are drawn in code. **The robots, the data centre, the office and the bank
are real filmed footage**, because the voice says so.

## Change it

- `script.js` holds the words, their timing, every cut and the small print. **Set `TODAY` to the day it is posted.**
  It counts days from 30 November 2022, and is 1,488 on 27 December 2026.
- `film.js` draws each scene, `shaders.js` the dish, the glitch and the finish, `sound.py` the whole soundtrack.

## Build it

The footage is not in the repo (over 500 MB). Put each clip in its own folder of numbered frames under one folder,
here `$FOOT`, then:

```
python -I grow.py $FOOT/maps                                 # the shape that grows
python -I cutout.py $FOOT/lily $FOOT/lilyA 200 1120 2        # flowers, cut out of black
python -I cutout.py $FOOT/blossom $FOOT/blossomA 270 1010 3
node render.mjs --foot $FOOT --out frames --stills 0,12.7,30.5,38   # look first
node render.mjs --foot $FOOT --out frames                    # about 12 minutes
python -I sound.py voice.wav <sfx folder> sound.wav
ffmpeg -framerate 30 -i frames/%05d.jpg -i sound.wav -c:v libx264 -crf 25 -maxrate 11M -bufsize 16M -tune film -preset fast -pix_fmt yuv420p -c:a aac -b:a 256k -movflags +faststart day-one.mp4
```

Then run `../watch.py` on it, and `python -I flash.py frames` (no more than three flashes a second, for people with
photosensitive epilepsy; the first cut peaks at two). `watch.py` calls many lines *too quick*. That is partly the style:
each is a few words, spoken as it appears. Voice: Gemini text to speech, `en-gb-storyteller-1`. Effects: Wyzowl SFX Kit (CC0).

## Footage, and what is cleared

| In the film | Clip | From | Can we post it? |
|---|---|---|---|
| "This next part is real", "It grew legs" | `h2_stare`, `h2_march` | Unitree, `unitreerobotics/unitree_rl_mjlab` on GitHub | Yes. Apache 2.0 |
| The robot's own eyes, pouring coffee | `pov` | `RoboCOIN/Unitree_G1edu_u3_pour_drink` on Hugging Face | Yes. Apache 2.0. A person was guiding the robot, so the small print says *learning* |
| "It got a job", stacking shelves | `g1_cart` | NVIDIA, `NVIDIA/Isaac-GR00T` on GitHub | Probably. The repo is Apache 2.0, but its notes only mention code |
| **"It left the lab"** | `g1_wild` | NVIDIA, `NVlabs/GR00T-WholeBodyControl` on GitHub | **Not yet.** The licence covers the code and the model, not the video. Ask NVIDIA or swap it |
| Towers, coins, notes, the phone | `b_bas`, `b_cw`, `b_hou`, `b_nyc`, `b_coins`, `b_euro`, `b_phone`, `b_usd` | Coverr | Yes. Free for commercial use, no credit needed. No bank's name is in shot |
| **Data centre, office, robot face, vault, note counter, chart, flowers** | `hall` 23219, `office` 914, `eyes` 20961, `b_vault` 24604, `b_count` 45703, `b_chart` 47012, `lily` 17772, `blossom` 28846 | Mixkit, by number | **Check each page says "Free License".** Some Mixkit clips are "Restricted", which rules out adverts |

**Before posting:** clear or swap the two bold rows, turn on Instagram's AI label (the voice is generated), and set
`TODAY`. The robot clips are in the `supermimic` branch of the Unitree repo, under `supermimic_H2X/video/compare/`.
