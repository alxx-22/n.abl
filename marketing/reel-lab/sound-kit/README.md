# Sound kit

The sound effects every n.abl product film uses, so they all match. Five recordings and one thud. No music: Alex adds the song inside Instagram or TikTok.

| Sound | When | Recording |
|---|---|---|
| Air | The camera travels | air-whoosh, SoundKit |
| Pop | A message or a window arrives, or something is sent | pop, Barty |
| Drop | Good news: a booking, a yes, a win | interface-drop-003, Kenney |
| Tap | A click, a card picked up, something lighting up | [fs788933](https://freesound.org/people/Mediasaur/sounds/788933/) |
| Keys | Something is being written: an iPhone keyboard | [fs-640365](https://freesound.org/people/jordanielmills/sounds/640365/) |
| Run | The same small thing again and again. Each one quieter and duller | The tap, muffled |
| Low | The thud under a landing | deep-bass-thump, SoundKit |

- `kit.py`: the sounds, their levels and the room they are in.
- `films.py`: the moments in each film. Each one is read from the film's own `clock.js`, so a sound can't drift from the picture.
- [Start anywhere](../start-anywhere/README.md) uses the same kit, set against its song.

```
python -I films.py update-available $BARTY $SOUNDS out.wav          # or ai-that, or ai-that-sample
ffmpeg -i film.mp4 -i out.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -shortest film-no-music.mp4
```

For a new film, add its list of moments to `films.py`. Don't add a sound.
