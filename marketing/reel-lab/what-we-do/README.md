# AI that…

Reel 6. A 16-second **sample** of the look and the sound, 30 December 2026. **Waiting for Alex on it.** The full reel is about 30 seconds.

It shows what we can build with AI. No story, no message, no word to comment. The hook is how it looks.

## The check ([`check-yourself.md`](../../../business/19-content/reels/check-yourself.md))

The brief, in Alex's words: "showcase what we can do with AI … in businesses and automations", "more about our product offering than it is about a hook", "the hook should just be how the ad looks".

| Words: *AI that…* | What's on screen | How the picture shows it | Why it's next | In the sample |
|---|---|---|---|---|
| answers calls | A phone rings, is answered, and you read the call | It is a call being answered | The first thing a customer does | Yes |
| books people in | A month. Friday lights up, lifts out, fills in | It is the booking going in | The caller asked for Friday | Yes |
| updates your CRM | Her card moves from New to Booked, then her details fill in | It is the CRM updating | The booking goes on her record | Yes |
| replies to messages | A confirmation goes out, a question comes back, it's answered | It is messages being replied to | The confirmation is the next step on her record | Yes |
| reads documents | A long page. Light runs down it and the parts that matter lift out | It is a page being read | She sends one over | No |
| finds any answer | One search bar, a question, the answer, and the page it came from | It is an answer being found | It has just read the page | No |
| coaches sales calls | Two people on a call, and a line only you can see | It is help during a call | The answer is what you needed to say | No |
| works together | Pull back: all of them at once, with light running between them | It is all of them, joined up | They have been one chain all along | No |
| Then the logo, and nabl.agency | Opens as it does on the website | | | No |

| File | What it is |
|---|---|
| `clock.js` | When everything happens. The picture and the sound both read it. 96 beats a minute |
| `glass.js` | The glass and the light, worked out for every pixel |
| `film.js` | The camera, the shapes, what's written on them, and the lights |
| `sound.py` | The music and the taps |
| `render.mjs`, `blur.py`, `kit.js` | The pictures, the motion blur, the maths of the movement |

```
node render.mjs --out pics --jobs 4         # about ten minutes. --stills 0,6.6,9 for a quick look
python -I blur.py pics frames
python -I sound.py $SAMPLES $VCSL mix.wav   # the same two folders as ../update-available/README.md
python -I ../day-one/flash.py frames 60
```

The music is ours: D major, held piano chords with the hammer taken off, an electric piano and a marimba, all real recordings and free to use (CC0). It's muffled until the call is answered.

## To fix in the full version

- The call is a little quick to read: "Yes please!" is up for under a second. Give it one more bar.
- In 4:5, "Yes please!" falls off the bottom. Keep the whole call above y 1560.
- The sample just fades to black. The full reel ends on the logo.
