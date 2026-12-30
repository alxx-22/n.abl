# AI for your sales process

Reel 6, fourth version. 41 seconds, 30 December 2026. **Parked** the same day: too much text and not locked to the windows, too long, too fixed an order, and the music and effects were wrong. [Start anywhere](../start-anywhere/README.md) is next. Its `kit.js`, `ground.js`, `type.py`, `type.js`, `render.mjs` and `blend.py` are still in use there.

It shows what we can build with AI, at every stage of a sales process. No story, no message, no word to comment. The hook is how it looks.

Alex, on the third version: "It's so far off branding it's a joke, the previous reel was better. … Try recreating the first one but lose the glass UI style, the background of that was also plain and the text had low-effort animations. More on branding and better background music." So this has the words and order of [AI that…](../what-we-do/README.md), and a new look: [light on silk](../../../business/19-content/reels/animation-styles/light-on-silk.md).

## The check ([`check-yourself.md`](../../../business/19-content/reels/check-yourself.md))

| Words | What's on screen | How the picture shows it | Why it's next | Which line of the brief |
|---|---|---|---|---|
| AI for your sales process. | The words, starting from "AI" filling the screen | It's what the film is about | | "Recreating the first one" |
| AI that finds new people. | A light looks over a town of small businesses. One opens: Harper Studio, just opened a second place, good fit | It is somebody being found | The first step | "Any and all stages" |
| says hello first. | "Hi Sam, congrats on the new place! Need a hand?" is typed and sent. "yes, actually!" | It is the first hello | It goes to the one we found | |
| knows who's keen. | Sam's reply overtakes six others to the top | It is the keenest being picked | Sam just answered | |
| books the meeting. | Sam's meeting drops into the gap on Thursday | It is the booking going in | The keenest gets the meeting | |
| helps on the call. | Sam: "We got let down last time." A note only you can see: "Ask what went wrong" | It is help while you're talking | It's Thursday | |
| always follows up. | Friday, Monday, and on Wednesday "let's do it" | It is the follow-ups | The call is over | |
| updates your CRM. | Sam's card goes from Talking to Won | It is the CRM being updated | Sam said yes | "Some visuals were good, like the update your CRM one" |
| wins them back. | Sam, quiet since June. "How's the new place going?" "funny you should ask…" and the light turns warm | It is a quiet customer coming back | Later on | |
| At any step. Or every step. | The camera pulls back. The eight windows are the steps of a staircase. Three light up, one at a time, then all of them | It is any, then every | You've just climbed them | "Any and all stages" |
| The logo, and nabl.agency | Everything folds into the last amber full stop, and the logo opens from it as it does on the website | The full stop is the logo's square | | "More on branding" |

"Finds new people" is the AI lead generation we offer on calls. **It isn't on the website yet.**

| File | What it is |
|---|---|
| `clock.js` | When everything happens, in beats. The picture and the sound both read it. 105.5 beats a minute, because the record is |
| `film.js` | The staircase, the windows, the camera, the words and the light. Each has its own list, with reasons |
| `ground.js` | The website's background, drawn by the website's own code |
| `type.py`, `type.js`, `type.json` | Our font's outlines, matched up so a letter can be any weight |
| `kit.js` | The curves everything moves on |
| `sound.py`, `pulse.json` | The record and the effects, and how hard the bass is hitting in every frame |
| `sounds.md` | Where every sound comes from, and the music credit |
| `render.mjs`, `blend.py` | The pictures, and the motion blur |

```
python -I sound.py night-drive-slowed.mp3 $SAMPLES $EFFECTS mix.wav each   # first, because it writes pulse.json. $SAMPLES is in ../update-available/README.md. $EFFECTS holds the recordings in sounds.md, named like golf-512505.wav
node render.mjs --out pieces --film --python python     # about 15 minutes, in one-second pieces. --stills 0,5.8,14 for a quick look
```

New words? `type.py` needs every line it has to set:

```
echo '["AI","for your","sales process","finds","new people","says hello","first","knows","who’s keen","books","the meeting","helps on","the call","always","follows up","updates","your CRM","wins them","back","At any","step","Or every","AI that"]' | python -I type.py ../../../public/fonts type.json
```
