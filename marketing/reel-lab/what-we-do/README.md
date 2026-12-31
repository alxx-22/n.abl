# AI that…

Reel 6, second version. 37 seconds, 30 December 2026. **Parked.** Alex: "Needs better camera work, also the background music is too much and is quite bad." What replaced it is [What can AI actually do?](../what-can-ai-do/README.md)

It shows where AI fits in a sales process: anywhere, or everywhere. No story, no message, no word to comment. The hook is how it looks.

The first version was a 16-second sample: a phone call, a booking, the CRM, a text. Alex: "we focus too much on ai receptionist, it needs to be broader, showing it fits into the sales process at any and all stages", and the sounds were "too similar just feels like the same soundboard key is being pressed loads".

## The check ([`check-yourself.md`](../../../business/19-content/reels/check-yourself.md))

It opens on "AI for your sales process" and the eight steps. One customer, Sam Harper, goes through all of them. They are the same piece of glass the whole way.

| Words: *AI that…* | What's on screen | How the picture shows it | Why it's next |
|---|---|---|---|
| finds new people | A wall of small businesses. Light runs over it and three lift out. One comes forward: a good fit | It is people being found | The first step |
| says hello first | A message is written, you approve it, it goes, and Sam says "yes, actually!" | It is the first hello | It goes to the one we found |
| knows who's keen | Five replies sort themselves, keenest on top | It is the keenest being picked | Sam's reply joins the others |
| books the meeting | Sam's meeting drops into the gap on Thursday | It is the booking going in | The keenest gets the meeting |
| helps on the call | Sam says "We got let down last time." A line only you can see: "Ask what went wrong". Sam: "Nobody called us back." | It is help during a call, and it works | The meeting starts |
| always follows up | Friday, Monday, Wednesday, and "let's do it" | It is the follow-ups going out | Sam just told you nobody called back |
| updates your CRM | Sam's card moves from Talking to Won | It is the CRM updating | Sam said yes |
| wins them back | Everyone who said yes. Sam's light goes out, then comes back on when we ask how it's going | It is a quiet customer coming back | Later on |
| At any step. Or every step. | The eight steps again. Three light up one at a time, then all of them | It is any, then all | You've just seen them all |
| The logo, and nabl.agency | Opens as it does on the website | | |

"Finds new people" is the AI lead generation we offer on calls. **It isn't on the website yet.**

| File | What it is |
|---|---|
| `clock.js` | When everything happens. The picture and the sound both read it. 96 beats a minute |
| `glass.js` | The glass and the light, worked out for every pixel |
| `film.js` | The camera, the shapes, what's written on them, and the lights |
| `sound.py` | The music and the effects |
| `sounds.md` | Where every sound comes from |
| `render.mjs`, `blur.py`, `kit.js` | The pictures, the motion blur, the maths of the movement |

```
node render.mjs --out pics --jobs 4         # about 25 minutes. --stills 0,6.6,9 for a quick look
python -I blur.py pics frames
python -I sound.py $SAMPLES $VCSL $EFFECTS mix.wav each   # the first two folders are in ../update-available/README.md. $EFFECTS holds the recordings in sounds.md, named like golf-512505.wav
python -I ../ear.py $CLAP each/*.wav        # no pair over .80
python -I ../day-one/flash.py frames 60
```

**31 December:** the versions in use have no music. Their effects come from [`../sound-kit`](../sound-kit/README.md) (`ai-that` is the 37-second film, `ai-that-sample` the first 16-second one), not from `sound.py`.
