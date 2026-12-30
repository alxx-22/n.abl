# What can AI actually do?

Reel 6, third version. 40 seconds, 30 December 2026. **Parked.** Alex: "Some visuals were good, like the update your CRM one. But it's so far off branding it's a joke, the previous reel was better." What replaced it is [AI for your sales process](../sales-process/README.md), which keeps the CRM scene.

It shows what we can build with AI, right across a sales process. No story, no message, no word to comment. The hook is how it looks.

The second version, [AI that…](../what-we-do/README.md), came back as "needs better camera work, also the background music is too much and is quite bad", with a second example to learn the style from. So this is a new film. The look and the camera rules are in [one big board](../../../business/19-content/reels/animation-styles/one-big-board.md).

## The check ([`check-yourself.md`](../../../business/19-content/reels/check-yourself.md))

| Words | What's on screen | How the picture shows it | Why it's next |
|---|---|---|---|
| What can AI actually do for your business? | The words, starting from "AI" filling the screen | It's the question the film answers | |
| Find new people. | A town of small businesses. A light passes over them, and one opens: Harper Studio, just opened a second place, good fit | It is somebody being found | The first step |
| Say hello. | "Hi Sam, congrats on the new place! Need a hand?" is typed and sent. "yes, actually!" | It is the first hello | It goes to the one we found |
| Spot who's keen. | Sam's reply overtakes six others to the top | It is the keenest being picked | Sam just answered |
| Book them in. | Sam's meeting drops into the gap on Thursday | It is the booking going in | The keenest gets the meeting |
| Help on the call. | Sam: "We got let down last time." A note only you can see: "Ask what went wrong" | It is help while you're talking | It's Thursday |
| Always follow up. | Friday, Monday, and on Wednesday "let's do it" | It is the follow-ups, one word each | The call is over |
| Update your CRM. | Sam's card goes from Talking to Won | It is the CRM being updated | Sam said yes |
| Win them back. | Sam, quiet since June. "How's the new place going?" "funny you should ask…" and the colour comes back | It is a quiet customer coming back | Later on |
| Start with one. Or all eight. | All of them on one board. One lights up, then the rest | It is one, then all | You've just seen them all |
| The logo, and nabl.agency | The middle tile turns over. It opens as it does on the website | | |

"Find new people" is the AI lead generation we offer on calls. **It isn't on the website yet.**

| File | What it is |
|---|---|
| `clock.js` | When everything happens, in beats. The picture and the sound both read it. 120 beats a minute, because the record is |
| `film.js` | The board, the tiles and the camera. Every camera move is one line in a list, with its reason above it |
| `words.js` | How words arrive |
| `kit.js` | The curves everything moves on |
| `sound.py` | The record, and the effects over it |
| `sounds.md` | Where every sound comes from |
| `render.mjs`, `blur.py` | The pictures, and the motion blur |

```
node render.mjs --out pics --jobs 4         # about 8 minutes. --stills 0,5.8,14 for a quick look
python -I blur.py pics frames
python -I sound.py one-cool-minute.wav $SAMPLES $EFFECTS mix.wav each   # the song is on Free Music Archive. $SAMPLES is in ../update-available/README.md. $EFFECTS holds the recordings in sounds.md, named like golf-512505.wav
python -I ../ear.py $CLAP each/*.wav        # no pair over .80
python -I ../day-one/flash.py frames 60
```
