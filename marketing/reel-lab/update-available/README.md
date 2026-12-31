# Update available

Reel 5, first cut. 50 seconds, 60 frames a second, no voice. 30 December 2026. **Waiting for Alex on it.** The first of the "what we do" reels.

It looks like your own laptop. "Update available." You click Later, like everyone does, and it comes back. *You said later. It's later.* Then everyone else updates: the place down the road, the new one
everyone likes, your biggest competitor, literally everyone. *You're four versions behind.* Two buttons: Get left behind, or Adapt. The mess on the desktop is swallowed by the update, it sticks at 99%, and
then it opens: your business, updated.

The app is our CRM. A message arrives and it fills itself in, it writes back, **you** press send, it moves things along, and you can ask it who you've forgotten. Start with one. Then keep going: calls, messages,
documents, sales calls, questions, websites, anything else, two words and one window each. All talking to each other. *You're up to date. For now.*

| File | What it is |
|---|---|
| `clock.js` | When everything happens. The picture and the sound both read it. 120 beats a minute, so every moment is on a half or quarter second |
| `ui.js`, `film.css`, `icons.js` | Every window, as a real page. That's why it stays sharp at any zoom. To change what a window says, change `ui.js` |
| `film.js` | The movement: springs, the camera, the two hands (your cursor, and the amber square) |
| `kit.js` | The maths of the movement |
| `sound.py` | The song and the effects, built from recordings |
| `render.mjs`, `blur.py` | The pictures, then the motion blur |
| `wall-*.jpg` | Our website's own light, saved as three stills |

```
node render.mjs --out pics --jobs 4                    # about four minutes. --stills 0,8.6,13 for a quick look, --from and --to for a part
python -I blur.py pics frames
python -I sound.py $SAMPLES $VCSL mix.wav
python -I ../day-one/flash.py frames 60                 # 60, because this film runs at 60
ffmpeg -framerate 60 -i frames/%05d.jpg -i mix.wav ...  # the sizes are in ../the-blob/README.md
```

It needs the fonts Inter and Carlito on the computer, for the old desktop. Everything else is in the repo.

## The song

A house track in F minor: Fm9, Dbmaj9, Abmaj9, Eb. For the first twelve seconds you hear it through a wall, because it's the version you haven't installed. Each message lets a little more through, and Later
shuts it again. It stops dead at 99%, then the wall goes. Each new thing the app does adds an instrument.

- **Instruments:** marimba, electric piano (a Yamaha TX81Z) and a Knight upright piano, from the [Versilian Community Sample Library](https://github.com/sgossner/VCSL), CC0. `$VCSL` is a copy of it.
- **Drums and effects:** 40 or so recordings from [free-sfx-library](https://github.com/Robj1925/free-sfx-library), all CC0. `$SAMPLES` is a folder of them. The names are at the top of `sound.py` and next to each use.

Icons are [Lucide](https://lucide.dev), ISC licence, notice kept in `icons.js`. No credit is needed in the caption.

## Things to keep

- **Example data** is written in the corner of the app. The people are made up, and the phone numbers are the ones Ofcom sets aside for television.
- **The person presses send.** That's how we work, so it's how the film works.
- The first cut gave some of the two-word lines half a second. Too quick. They need three quarters at least.

**31 December:** the version in use has no music. Its effects come from [`../sound-kit`](../sound-kit/README.md), not from `sound.py`.
