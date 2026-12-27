# The blob

Third cut of hook 1, *Day 1*, in `business/19-content/hook-rules.md`. 60.5 seconds, 1080 × 1920, 30 frames a second.
It replaces `../day-one`, which Alex turned down: eerie voice, synth sounds, not animated, flowers cropped.

| Part | Seconds | What it is |
|---|---|---|
| **The story. Locked** | 0 to 41.5 | Fully animated in code, flat and bright like an animated explainer. Our own character and places |
| "Sounds familiar?" | 41.5 to 49 | Black, then real footage, one word at a time. Every shot is of something different |
| 2027 is the new 2050 | 49 to 51.5 | A real city at dusk. Its windows turn the blob's green, and it opens its eyes |
| The flowers | 51.5 to 54.5 | Real time-lapse, cut out whole. "Adapt." one opens. "Or get left behind." one wilts |
| The logo | 54.5 to 60.5 | The petals become the bloom, and the bloom folds into the leaf |

## The story is locked

Alex on the second cut, up to "Sounds familiar?": "Never change it." So don't touch `lab.js`, `street.js`, `work.js`,
`power.js`, the first 27 lines of `cues.json`, or its sound. `locked/` keeps what can't be made again:

- `voice-story.flac` and `voice-ending.flac`: the two voice takes, with the time of each word beside them
- `story-mix.flac`: the finished sound of the story. `sound.py` copies it in sample for sample

The only thing added to it since is the watermark: a small, faint "n.abl" top right, clear of Instagram's own buttons. It is `mark()` in
`film.js`. It fades on black, and goes when the logo comes.

## Change it

- `timing.py` holds the script line by line, and the pause after each. It writes `cues.js`, which times everything else.
- `real.js` is the footage, the flowers and the logo. `words.js` is the captions, `kit.js` the drawing kit (the blob is `blob()`), `sound.py` the whole soundtrack.

## Build it

The footage, music and sound effects are not in the repo. `$FOOT` holds `seq/<clip>/0001.jpg…` and `fl/hib/0001.webp…`.

```
python -I timing.py locked/voice-ending.flac locked/voice-ending.json cues.js --from fam     # times the ending only
python -I sharpen.py <weights or plain> $FOOT/seq/<clip> <video> <start> <seconds> <speed> <middle>   # settings below
python -I cutout.py Hibiscus_8295.mp4 $FOOT/fl/hib 45 1062 25 1000 1500 0,0,150,220 10:4,95:1,215:4,320
node render.mjs --foot $FOOT --out look --stills 0,12.7,34,50.9     # look first
node render.mjs --foot $FOOT --out frames                         # about 10 minutes; --from and --to redo a part
python -I sound.py locked/voice-story.flac locked/voice-ending.flac cues.json <sfx folder> king.wav aase.wav mix.wav locked/story-mix.flac
ffmpeg -framerate 30 -i frames/%05d.jpg -i mix.wav -c:v libx264 -preset fast -crf 20 -maxrate 11M -bufsize 16M -pix_fmt yuv420p -c:a aac -b:a 256k -movflags +faststart -shortest the-blob.mp4
python -I ../day-one/flash.py frames                              # no more than three flashes a second
```

A new voice take: `say.py`, then speed it up with `ffmpeg -af rubberband=tempo=1.1`, then `align.py`. The ending was also raised
about a semitone (`:pitch=1.075:formant=preserved`) to sit where the story's voice sits.

Always read a transcript of the finished mix. In this one the take had said "long pause" out loud, and nothing on
screen showed it.

## Where everything came from

All of it can be used in a company's posts. Checked 27 December 2026.

| In the film | From | Licence |
|---|---|---|
| Hibiscus time-lapse | *Timelapse of opening flowers on blue screen* by fragiskos, archive.org | CC0. No credit needed |
| It grew (`rise`) | JPL, *EELS Media Reel*, 2023, images.nasa.gov. `eels 9 1.1 9 .50 .8 .6` from 2:52 in, redrawn | JPL image policy: free to use, credit **NASA/JPL-Caltech** (on screen). Never suggest they are behind us. No logos, no faces |
| It walked (`walk`) | Unitree H2, `unitreerobotics/unitree_rl_mjlab` on GitHub, `supermimic` branch, `01_march.mp4`. `.95 1.25 1 .75`, redrawn | Apache 2.0 |
| It learned (`aisle`, `chip`) | NASA Ames, *Modular Supercomputing Facility* b-roll, 2019. `85.6 .7 1.5 .36` and `196 .7 1.5 .42`, redrawn | NASA media, free to use. Same rules as above |
| It worked (`hands`) | `RoboCOIN/Unitree_G1edu_u3_pour_drink` on Hugging Face, episode 0. `5.6 1.1 2.8 .50`, redrawn | Apache 2.0. A person was guiding it, so never say it acted alone |
| The money (`screens`, `nyse`, `count`, `heap`), the city (`dusk`) | Coverr: stock-market platform 4862, New York Stock Exchange 5368, calculating expenses, old coins 4647, Houston at night 4130. All `plain` | Free for commercial use. No credit needed. Skip anything named `coverr-temp-…`: it looks AI-made |
| Music: *In the Hall of the Mountain King*, then *Åse's Death*, by Grieg | A real orchestra, the Musopen Collection on archive.org | Public domain. No credit needed |
| Sound effects | Robj1925/free-sfx-library: SoundKit, JingleScript, Lavender, Kenney, Barty | CC0 or public domain. Recordings only: skip `sfx-kit` and `plinkfx` |
| The narrator | Gemini text to speech | Ours to use. **Turn on Instagram's AI label** |

"Real footage" is only written on shots we haven't changed beyond colour and sharpness. The city has the blob in it, so it doesn't say so.

**Never use the Mixkit clips from the first cut.** Every one we checked (the data centre, server lights, robot face, robot arm,
note counter, vault, chart and flowers) is under Mixkit's *Restricted* licence. It allows personal use only and rules out
company social posts by name. Open a clip's own page and read its licence before using anything from there.
