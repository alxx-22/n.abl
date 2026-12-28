# The doorbell

Hook 8 in `business/19-content/hook-rules.md`. **A rough, waiting for Alex.** 68.8 seconds, 1080 × 1920, 30 frames a second.

It exists to test the story and the pace, so each scene is drawn once and simply, and the end has cards where real footage will go. The
drawing kit and the green character are Day 1's (`../the-blob/kit.js`).

| File | What it is |
|---|---|
| `timing.py` | The script, line by line, with the pause after each. A line with `None` is in the voice take but cut from the film |
| `film.js` | The scenes, the captions and the logo |
| `sound.py` | The voice, effects and music. Recordings only |
| `voice/` | The first voice take, and the time of each word. `say.py` asks for another |

```
python -I timing.py voice/take-1.flac voice/take-1.json cues.js voice.wav
node ../the-blob/render.mjs --film the-doorbell --out frames
MUS="4.75 1 -11" python -I sound.py voice.wav cues.json <sfx folder> anitra.wav mix.wav
python -I ../day-one/flash.py frames
```

The music is *Anitra's Dance*, by Grieg, from the same orchestra recordings as Day 1 (the Musopen Collection on archive.org, public
domain). It stops dead on the morning the bell doesn't ring. The sound effects are Day 1's.

## Still to do, once Alex likes the story

- A new voice take at Day 1's pace. This one is slower, and brings the film to 69 seconds. Aim for 62.
- Full animation, with proper moves between the scenes.
- New real footage for the eight cards. Nothing that was in Day 1.
- The date on the doorbell camera is the night ChatGPT came out: 30 November 2022.
- Watermark, the leaves opening into the logo, and music for the ending.
