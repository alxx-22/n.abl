# Sound kit

The sound effects every n.abl product film uses. No music: Alex adds the song inside Instagram or TikTok.

**One action, one sound, every time, in every film. Everything that moves has one, except headlines.**

Alex on the first film made this way, 31 December: "much better, now the same for the others".

| Sound | When | File |
|---|---|---|
| Go | The camera travels, or something opens out or folds away | `swipe` |
| Land | It arrives: a window, a card put down, a booking, the logo | `button` |
| Appear | Something pops up on top: a message, a notification, a dialog, a badge | `transition_up` |
| Press | A click: a button, a card picked up, something lighting up or filling in, an old window closing, the full stop | `tap_01` |
| Flip | Rows changing one after another. Each one is 2.4 dB quieter than the last | `button` |
| Ring | A phone ringing, until it's answered | `ringtone_loop` |
| Keys | Words typed letter by letter inside a window | An iPhone keyboard, [Freesound 640365](https://freesound.org/s/640365/) |

All but the keys are [SND](https://snd.dev/) 01 Sine, made by sound designers for apps, one sound for each job. Full quality, and nothing is done to them but turning them up or down. SND can be used for free. The files aren't kept here: take them from the site, and give each the name in the first column.

**Silent, always:** headlines, the mouse pointer, lights going out.

## Making the effects for a film

```bash
python -I actions.py start-anywhere <folder with the set in it> effects.wav [song.wav]
```

[`actions.py`](actions.py) has the kit and the list of moments for each film: `start-anywhere`, `update-available`, `ai-that` (37 seconds) and `ai-that-short` (16 seconds). A new film is a new list, **not new sounds**.

**Check it both ways before sending:** every movement has a sound near it, and every sound has a movement. Take the times from the film's own code or from single frames. Don't guess them.

## Two other sets that were ready

Alex heard three and didn't name one, so the films use A, the one that was recommended. Swapping is one command, because the moments don't change.

| Set | Made from |
|---|---|
| **A, in use** | SND 01 Sine |
| B | SND 03 Industrial: swipe_03, button, select, tap_01, disabled |
| C | [VidPlate](https://vidplate.app/free-tools/motion-graphics-sound-effects): whoosh-light-fast, pop-soft. [Octave](https://github.com/scopegate/octave): tap-professional, tap-warm |

## What was turned down

`kit.py` and `films.py` are the version before, kept to show what not to do. "Terrible … why does half the stuff have different sound effects for the same thing, or just none at all. They are also all low quality." It rotated recordings so nothing repeated, left moves silent on purpose, and filtered small MP3s.

Before that: corks and cans, one pop at different pitches, 31 recordings, a computer keyboard, slowed whooshes, whooshes on rows, echo.
