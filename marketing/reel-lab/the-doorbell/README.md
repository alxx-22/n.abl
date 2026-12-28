# The doorbell

**Parked on 28 December 2026**: too similar to Day 1 to post next. If it comes back, it needs a new shot for "This is tomorrow", because *The test*
uses the same driverless taxi.

Hook 8 in `business/19-content/hook-rules.md`. Alex approved the story on 28 December 2026. **The finished cut is waiting for Alex's yes or
changes.** 66 seconds, 1080 × 1920, 30 frames a second.

**It is the last reel with the green creature, and the last in this animation style.** Alex: "we can't just rinse the same idea in
different ways." Take the pacing and the craft from here, not the look.

| File | What it is |
|---|---|
| `timing.py` | The script, line by line, with the pause after each. Lays the ending on the chords that open Beethoven's *Egmont* |
| `clock.js` | Where every shot starts, worked out from the voice |
| `porch.js` | The doorbell camera: the street, the bent lens (WebGL), night vision, the hand |
| `visits.js` | Every visit, the phone, the empty morning, next door |
| `real.js`, `words.js` | The real footage, the door, the logo; the captions and big words |
| `sound.py` | Voice, music, effects and weather. Recordings only |
| `voice/` | The voice take, and the time of each word. `say.py` asks for another |

```
python -I timing.py voice/take-1.flac voice/take-1.json cues.js voice.wav
node ../the-blob/render.mjs --film the-doorbell --foot $FOOT --out frames        # --scale 2 for 4K
python -I sound.py voice.wav cues.json <sfx folder> <music folder: anitra.wav, egmont.wav> <weather folder> mix.wav
python -I ../day-one/flash.py frames
```

Encode it with the commands in `../the-blob/README.md`. To move a shot, change `clock.js`; the sound reads the same times.

## The real footage

`$FOOT/seq/<name>/0001.jpg…`, 1080 × 1920, made with `../the-blob/sharpen.py`. Nothing here was in Day 1, and nothing appears twice.

| Name | Words | Clip | From (s), speed, centre | Licence |
|---|---|---|---|---|
| `gpt` | It wrote | A Man Asks ChatGPT a Question about Wormholes, Coverr 7452 | 2.75, ×2, .42 | Coverr: free for business use, no credit |
| `eyes` | It drew | Close-up of a Girl Working, Coverr 3611 | 1.0, ×1.5, .30 | Coverr |
| `voice` | It spoke | AI Voice Generation Software, Coverr 4386 | .5, ×1.6, .59 | Coverr |
| `shirt` | It worked | `lerobot/high_quality_folding`, Hugging Face, base camera, chunk 0 file 1, turned upright | 4.2 of the turned clip, ×6, .47 | Apache 2.0 |
| `wake` | You said tomorrow | Girl waking up and using phone, Coverr 2292 | 40.9, ×1.7, .5 | Coverr |
| `car` | This is tomorrow | A driverless taxi in Arizona, wheel turning, nobody in the seat. *JJRicks Rides With Waymo #54*, 2021, `youtube-zdKCQKBvH-A` on archive.org | 456.75, ×1.75, .30 | CC BY 3.0: credit JJRicks Studios |
| `door` | Open the door / Or get left behind | Old man closing a door, Coverr 240 | 8.4, ×1, .56 | Coverr |

- **A person was guiding the robot** that folds the shirt, so never say it worked alone.
- **The taxi must be credited.** The name is on the shot. Put this in the caption too: "Driverless taxi: JJRicks Studios, CC BY 3.0, sped up
  and regraded". Don't suggest Waymo or the filmmaker backs us. Later in that same ride the taxi got stuck at some cones. Our shot is from before that,
  and we never claim the car is perfect.
- "Real footage" is only on the first four shots. The door is played backwards for "Open the door", so it doesn't get the label.

## The sound

- **Music:** *Anitra's Dance*, Grieg, the Musopen orchestra on archive.org, public domain. One take plays all along: it stops dead on the
  morning the bell doesn't ring, comes back through the wall, opens up next door, and is shut out by the door.
- **Music, from the real footage on:** the opening of Beethoven's *Egmont* overture, same archive, public domain. One long held note, then single heavy
  minor chords with silence between them. A line lands on each, and the last doorbell rings alone. The ending first ran on *Anitra's Dance* too, and it was
  "way too upbeat". The big chords of Brahms 4 were tried next and still sounded like a victory.
- **Weather:** Radio Aporee on archive.org, public domain: rain under trees (`aporee_42287_48220`), birds in the rain
  (`aporee_64415_74346`), steps in the forest (`aporee_51994_59368`).
- **Effects:** Day 1's CC0 set. The doorbell is a real glockenspiel.
