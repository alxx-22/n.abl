# Sound kit

> **Turned down on 31 December:** "terrible … why does half the stuff have different sound effects for the same thing, or just none at all. They are also all low quality."
> On trial instead, on Start anywhere only: [`actions.py`](actions.py). One action, one sound, every time, nothing left silent, and studio recordings with nothing done to them. Three sets for Alex to pick from:
>
> | Set | Made from |
> |---|---|
> | A | [SND](https://snd.dev/) 01 Sine: swipe, button, transition_up, tap_01 |
> | B | [SND](https://snd.dev/) 03 Industrial: swipe_03, button, select, tap_01, disabled |
> | C | [VidPlate](https://vidplate.app/free-tools/motion-graphics-sound-effects): whoosh-light-fast, pop-soft. [Octave](https://github.com/scopegate/octave): tap-professional, tap-warm |
>
> Once one is picked, it replaces `kit.py` and `films.py` and goes on every film. Everything below is the version that was turned down.

The sound effects every n.abl product film uses. **Started again from nothing on 31 December.** No music: Alex adds the song inside Instagram or TikTok.

**The idea: a fingertip on a phone.** That's where the films are watched, so that's what they sound like.

| Sound | When | Made from |
|---|---|---|
| Tap | Something small: a field filled in, a card picked up, a window lighting up | A soft interface click with a real fingertip on a phone screen under it |
| Press | A button. Down, then a softer, brighter up 85 thousandths of a second later | The tap, then a stylus on glass |
| Pop | A message or a small card arrives | A soft pop, its top taken off, with a phone touching cloth under it |
| Land | Something is put down. Weight is added once or twice in a film, for the big moment | A phone on cloth, a book and a little wood, set down together |
| Keys | Something is being written | An iPhone keyboard, one tap at a time |
| Same | The same small thing over and over | The book, muffled. Each one quieter and duller |
| Air | The camera, only at its fastest, three times a film at most | Two short, dry breaths of air |
| Buzz | A phone ringing | A phone vibrating |

Each has two to four takes and never plays the same one twice running.

## What was wrong with the old one

Alex: "There's too much echo on some of the SFX … do not take 'too much echo' as your primary instruction for the fix." So we measured everything, against the two videos Alex sent.

| | Old | New |
|---|---|---|
| A hit falls away (by 40 dB) in | 0.6 to 1 second | About 0.02 to 0.06 of a second |
| Something is sounding | 51 to 70% of the time | 6 to 14% |
| Sounds within two frames of something moving | 80 to 98% | 99% |

The echo was a symptom. The causes: a room added to every sound, a tap recorded in an echoey room, pops tuned to a song until they rang like ping-pong balls, and a sound on nearly everything that moved.

**The first go at fixing it was wrong too.** Only making things dry left them thin and clicky: 84% of each hit sat up where clicks live, and the landing was 97% bass, which a phone can't play. Dry isn't the goal. Soft, close and full is.

## The rules

1. **No echo, no room, no notes, no ringing.** Ever.
2. **About one sound a second, and silence is part of it.** Small arrivals get one. Words arriving, most camera moves, and anything within a tenth of a second of something better don't.
3. **One big moment a film,** with quiet just before it.
4. **On the frame.** A press or a pop goes where the thing starts to move, a landing where it stops, air on the fastest frame.
5. **A run of the same thing fades as it goes.**
6. **Nothing from the logo on.** That belongs to the song.
7. **Check it as a phone would play it,** with everything under 350 Hz taken out.

## Using it

```
python -I films.py start-anywhere $RECORDINGS out.wav --each                     # or update-available, ai-that, ai-that-short
python -I films.py start-anywhere $RECORDINGS out.wav --song song.wav hear.wav   # with the song under it, only for listening
ffmpeg -i film.mp4 -i out.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k film-no-music.mp4
```

For a new film, add its list of moments to `films.py`, read off the finished picture. Don't add a sound.

`$RECORDINGS` is one folder with these in it:

| File | Recording |
|---|---|
| `click-1.ogg` | kenney-interface-click-001, from [Barty-Bart's pack](https://github.com/Barty-Bart/motion-graphics/tree/main/skills/sound-effects) |
| `click-2.wav`, `click-3.wav`, `book.wav` | 167-click-002, 168-click-003 and 014-book-place3, from [motion-sfx](https://github.com/katsudc/motion-sfx) |
| `pop.ogg` | [ethernel0 via Freesound](https://freesound.org/people/ethernel0/sounds/776016/), from Barty-Bart's pack |
| `iphone-keys.wav` | [jordanielmills via Freesound](https://freesound.org/people/jordanielmills/sounds/640365/) |
| `stylus.mp3`, `stylus-soft.mp3`, `fingertip.mp3`, `on-fabric.mp3`, `set-down.mp3`, `foam.mp3`, `air-1.mp3`, `air-2.mp3`, `buzz-1.mp3` | Plastic Stylus Glass Tap, Crisp Stylus Glass Tick, Single Phone Screen Tap, Phone Tapped Against Fabric, Wooden Block Placing, Muted Foam Block Thud, Quiet Dry Air Whoosh, Quiet Dry Air Whoosh Pass and Phone Vibration Buzz, from the [PremiereCopilot library](https://github.com/premierecopilot/sound-effects-library) |

The PremiereCopilot ones are made by AI and offered free, but its licence says it doesn't cover the sounds. Fine for posts. Check before using them in a paid advert, and don't put the files in this repo.
