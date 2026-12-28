# The blob

Fifth cut of hook 1, *Day 1*, in `business/19-content/reels/hooks/bank.md`. **Approved by Alex.** 61.6 seconds, 1080 × 1920, 30 frames a second.
It replaces `../day-one`, which Alex turned down: eerie voice, synth sounds, not animated, flowers cropped.

| Part | Seconds | What it is |
|---|---|---|
| **The story. Locked** | 0 to 41.5 | Fully animated in code, flat and bright like an animated explainer. Our own character and places |
| "Sounds familiar?" | 41.5 to 49 | Black, then real footage, one word at a time. Every shot is of something different, and the cuts land on the orchestra |
| 2027 is the new 2050 | 49 to 53 | A real city at dusk. Its windows turn the blob's green, and it opens its eyes |
| **The message** | 53 to 55.8 | "Adapt." a train tears in, and takes the word with it. "Or get left behind." one person on an empty platform, and the lights go off |
| The logo | 55.8 to 61.6 | The amber dot switches on in the dark, on the last chord. The leaves open in its light and fold into the leaf. Alex: nothing filmed comes after the platform |

The flowers are gone. Alex: the jump from machines and cities to a garden "just feels wrong". The message had to stay in real footage, at the same
pace, and the music had to stay one piece.

## The story is locked

Alex on the second cut, up to "Sounds familiar?": "Never change it." So don't touch `lab.js`, `street.js`, `work.js`,
`power.js`, the first 27 lines of `cues.json`, or its sound. `locked/` keeps what can't be made again:

- `voice-story.flac` and `voice-ending.flac`: the two voice takes, with the time of each word beside them
- `story-mix.flac`: the finished sound of the story. `sound.py` copies it in sample for sample

The only thing added to it since is the watermark: a small, faint "n.abl" top right, clear of Instagram's own buttons. It is `mark()` in
`film.js`. It fades on black, and goes when the logo comes.

## Change it

- `timing.py` holds the script line by line. The story has a pause after each line. The ending is laid on the hits of the orchestra (`REC`). It writes `cues.js`, which times everything else.
- `real.js` is the footage, the train and the logo. `words.js` is the captions, `kit.js` the drawing kit (the blob is `blob()`), `sound.py` the whole soundtrack.

## Build it

The footage, music and sound effects are not in the repo. `$FOOT` holds `seq/<clip>/0001.jpg…`.

```
python -I timing.py locked/voice-ending.flac locked/voice-ending.json cues.js --from fam     # times the ending only
python -I sharpen.py <weights or plain> $FOOT/seq/<clip> <video> <start> <seconds> <speed> <middle>   # settings below
ffmpeg -ss 3.9 -t 4.4 -i underground-subway-arrival-6847.mp4 -vf fps=30,scale=1080:1920:flags=lanczos -q:v 2 $FOOT/seq/doors/%04d.jpg
ffmpeg -ss 9.6 -t 1.52 -i moving-subway-3744.mp4 -vf minterpolate=fps=75:mi_mode=mci:mc_mode=aobmc:vsbmc=1 -q:v 2 $FOOT/seq/leave/%04d.jpg
node render.mjs --foot $FOOT --out look --stills 0,12.7,34,52.2,54.9     # look first
node render.mjs --foot $FOOT --out frames                         # about 10 minutes; --from and --to redo a part
python -I sound.py locked/voice-story.flac locked/voice-ending.flac cues.json <sfx folder> king.wav mix.wav locked/story-mix.flac
ffmpeg -framerate 30 -i frames/%05d.jpg -i mix.wav -c:v libx264 -preset fast -crf 20 -maxrate 11M -bufsize 16M -pix_fmt yuv420p -c:a aac -b:a 256k -movflags +faststart -shortest the-blob.mp4
python -I ../day-one/flash.py frames                              # no more than three flashes a second
```

### The four files to export

`--scale 2` draws the film at 2160 × 3840. It is the same drawing with real extra detail, not a stretched copy (`scale.js`). Of the footage,
only the train that comes in was filmed in 4K; the rest is 1080p, enlarged. For 4K, take `doors` again with `scale=2160:3840`.

```
node render.mjs --foot $FOOT --out fr --scale 2
C="-pix_fmt yuv420p -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -profile:v high -bf 2 -flags +cgop -g 60 -c:a aac -ar 48000 -movflags +faststart -shortest"
F="out_range=tv:out_color_matrix=bt709"; Y="crop=2160:2700:0:'if(between(t,43.26,49.14),150,330)'"      # 4:5; higher up while the robot is on screen
ffmpeg -framerate 30 -i fr/%05d.jpg -i mix.wav -vf "scale=1080:1920:flags=area:$F"    -c:v libx264 -preset medium   -crf 17 -maxrate 14M -bufsize 21M $C -b:a 256k day-1-post-9x16-1080p.mp4
ffmpeg -framerate 30 -i fr/%05d.jpg -i mix.wav -vf "$Y,scale=1080:1350:flags=area:$F" -c:v libx264 -preset medium   -crf 17 -maxrate 14M -bufsize 21M $C -b:a 256k day-1-post-4x5-1080p.mp4
ffmpeg -framerate 30 -i fr/%05d.jpg -i mix.wav -vf "scale=$F"                         -c:v libx264 -preset veryfast -crf 16 -maxrate 45M -bufsize 90M $C -b:a 320k day-1-master-9x16-4K.mp4
ffmpeg -framerate 30 -i fr/%05d.jpg -i mix.wav -vf "$Y,scale=$F"                      -c:v libx264 -preset veryfast -crf 16 -maxrate 40M -bufsize 80M $C -b:a 320k day-1-master-4x5-4K.mp4
```

Which file goes where is in `business/19-content/reels/strategy/posting.md`.

A new voice take: `say.py`, then `align.py`. The story's take was sped up a tenth (`ffmpeg -af rubberband=tempo=1.1`) and is approved like that.
**Never do it again, and never shift the pitch.** The third cut's ending was sped up and pitched to match the story, and Alex heard "really bad" quality
straight away. If a take doesn't match, ask for another one. The ending in `locked/` is used exactly as it was made. It also holds a spare last line,
"Can you?", after a pause.

Always read a transcript of the finished mix. In this one the take had said "long pause" out loud, and nothing on
screen showed it.

## Where everything came from

All of it can be used in a company's posts. Checked 27 December 2026.

| In the film | From | Licence |
|---|---|---|
| It grew (`rise`) | JPL, *EELS Media Reel*, 2023, images.nasa.gov. `eels 9 1.1 9 .50 .8 .6` from 2:52 in, redrawn | JPL image policy: free to use, credit **NASA/JPL-Caltech** (on screen). Never suggest they are behind us. No logos, no faces |
| It walked (`walk`) | Unitree H2, `unitreerobotics/unitree_rl_mjlab` on GitHub, `supermimic` branch, `01_march.mp4`. `.95 1.25 1 .75`, redrawn | Apache 2.0 |
| It learned (`aisle`, `chip`) | NASA Ames, *Modular Supercomputing Facility* b-roll, 2019. `85.6 .7 1.5 .36` and `196 .7 1.5 .42`, redrawn | NASA media, free to use. Same rules as above |
| It worked (`hands`) | `RoboCOIN/Unitree_G1edu_u3_pour_drink` on Hugging Face, episode 0. `5.6 1.1 2.8 .50`, redrawn | Apache 2.0. A person was guiding it, so never say it acted alone |
| The money (`screens`, `nyse`, `count`, `heap`), the city (`dusk`) | Coverr: stock-market platform 4862, New York Stock Exchange 5368, calculating expenses, old coins 4647, Houston at night 4130. All `plain` | Free for commercial use. No credit needed. Skip anything named `coverr-temp-…`: it looks AI-made |
| The train that comes in (`doors`) | Coverr: underground subway arrival 6847, filmed upright in 4K | Free for commercial use. No credit needed |
| The train that leaves, and the platform (`leave`) | Coverr: moving subway 3744. Black and white, 1080p | Same |
| The sound of the train | *Kingston-Throop Aves. station, Brooklyn*, Peter Stets, radio aporee on archive.org (`aporee_62767_72211`), saved in the sfx folder as `aporee_62767_express_train.wav` | Marked public domain |
| Music: *In the Hall of the Mountain King*, by Grieg, start to finish | A real orchestra, the Musopen Collection on archive.org | Public domain. No credit needed |
| Sound effects | Robj1925/free-sfx-library: SoundKit, JingleScript, Lavender, Kenney, Barty | CC0 or public domain. Recordings only: skip `sfx-kit` and `plinkfx` |
| The narrator | Gemini text to speech | Ours to use. **Turn on Instagram's AI label** |

"Real footage" is only written on shots we haven't changed beyond colour and sharpness. The city has the blob in it and the platform's lights are ours, so those don't say so.

**Never use the Mixkit clips from the first cut.** Every one we checked (the data centre, server lights, robot face, robot arm,
note counter, vault, chart and flowers) is under Mixkit's *Restricted* licence. It allows personal use only and rules out
company social posts by name. Open a clip's own page and read its licence before using anything from there.
