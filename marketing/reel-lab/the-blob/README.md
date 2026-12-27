# The blob

Second cut of hook 1, *Day 1*, in `business/19-content/hook-rules.md`. 66.6 seconds, 1080 × 1920, 30 frames a second.
It replaces `../day-one`, which Alex turned down: eerie voice, synth sounds, not animated, flowers cropped.

| Part | Seconds | What it is |
|---|---|---|
| The story | 0 to 41 | Fully animated in code, flat and bright like an animated explainer. Our own character and places |
| "Sounds familiar?" | 41 to 51 | Black, then real footage, one word at a time |
| The flowers | 51 to 61 | Real time-lapse, cut out whole. Two buds in the same soil, and one light |
| The logo | 61 to 67 | The petals become the bloom, and the bloom folds into the leaf |

## Change it

- `timing.py` holds the script line by line, and the pause after each. It writes `cues.js`, which times everything else.
- `lab.js`, `street.js`, `work.js`, `power.js` are the story in order. `real.js` is the footage, the flowers and the logo.
- `words.js` is the captions, `kit.js` the drawing kit (the blob is `blob()`), `sound.py` the whole soundtrack.

## Build it

The footage, music and voice are not in the repo. `$FOOT` holds `seq/<clip>/0001.jpg…` and `fl/hib/0001.webp…`.

```
python -I say.py vo en-gb-advisor-8@gemini-3.8-flash-tts       # then speed it up 1.1x: ffmpeg -af rubberband=tempo=1.1
python -I align.py vo/fast.wav                                 # when each word is said
python -I timing.py vo/fast.wav vo/fast.json cues.js
python -I cutout.py Hibiscus_8295.mp4 $FOOT/fl/hib 45 1062 25 1000 1500 0,0,150,220 10:4,95:1,215:4,320
node render.mjs --foot $FOOT --out look --stills 0,12.7,34,58  # look first
node render.mjs --foot $FOOT --out frames                      # about 6 minutes; --from and --to redo a part
python -I sound.py vo/fast.wav cues.json <sfx folder> king.wav morning.wav mix.wav
ffmpeg -framerate 30 -i frames/%05d.jpg -i mix.wav -c:v libx264 -preset fast -crf 20 -maxrate 11M -bufsize 16M -pix_fmt yuv420p -c:a aac -b:a 256k -movflags +faststart -shortest the-blob.mp4
python -I ../day-one/flash.py frames                           # no more than three flashes a second
```

Always read a transcript of the finished mix. In this one the take had said "long pause" out loud, and nothing on
screen showed it.

## Where everything came from

All of it can be used in a company's posts. Checked 27 December 2026.

| In the film | From | Licence |
|---|---|---|
| Hibiscus time-lapse | *Timelapse of opening flowers on blue screen* by fragiskos, archive.org | CC0. No credit needed |
| Server racks (`nasa1`, `nasa2`) | NASA Ames, *Modular Supercomputing Facility* b-roll, 2019 | NASA media, free to use. Never suggest NASA is behind it, and keep its logo out of shot |
| The robot (`h2_march`, `h2_punch`, `h2_skip`, `h2_stare`) | Unitree, `unitreerobotics/unitree_rl_mjlab` on GitHub, `supermimic` branch | Apache 2.0 |
| The robot's own view (`pov`) | `RoboCOIN/Unitree_G1edu_u3_pour_drink` on Hugging Face | Apache 2.0. A person was guiding it, so never say it acted alone |
| Towers, phone, notes, coins (`b_*`) | Coverr | Free for commercial use. No credit needed |
| Music: *In the Hall of the Mountain King*, then *Morning*, by Grieg | A real orchestra, the Musopen Collection on archive.org | Public domain. No credit needed |
| Sound effects | Robj1925/free-sfx-library: SoundKit, JingleScript, Lavender, Kenney, Barty | CC0 or public domain. Recordings only: skip `sfx-kit` and `plinkfx` |
| The narrator | Gemini text to speech | Ours to use. **Turn on Instagram's AI label** |

**Never use the Mixkit clips from the first cut.** Every one we checked (the data centre, server lights, robot face, robot arm,
note counter, vault, chart and flowers) is under Mixkit's *Restricted* licence. It allows personal use only and rules out
company social posts by name. Open a clip's own page and read its licence before using anything from there.
