# Start anywhere

Reel 6, fifth version. 19.5 seconds, 30 December 2026. **With Alex.**

It shows AI working in four places most sales processes have. No order, no single customer, no story, no message. The hook is how it looks.

Alex, on the fourth version: "If you're going to have text, it needs to be locked with the visual. … There's too much text. … Actually use a real song that's trending. … Half the sound effects still don't make sense. … This was a bit too long. … It needs to be fluid."

## The check ([`check-yourself.md`](../../../business/19-content/reels/check-yourself.md))

| Words | What's on screen | How the picture shows it | Which line of the brief |
|---|---|---|---|
| AI for your sales process. | "AI" fills the screen, then the camera backs off until you can read the line, and flies through the "o" of "process" | It's what the film is about | "We just refer to it as sales process" |
| Updates your CRM, printed on the window | A note writes itself on Theo's card, and the card moves to Won. Then another moves by itself | It is a CRM being updated | "Some visuals were good, like the update your CRM one" |
| None | "Hi! Do you have space on Saturday?" An answer is typed and sent. "Perfect, 10 please" | You can see it's a reply | "Either no text to the visual, or locked" |
| None | Three bookings drop into a week | You can see it's a booking | "Books the meeting is a perfect example" |
| Follows up, printed on the window | Seven people who went quiet each get a message. The rows turn over, and the letters turn over with them. Two say yes | It is the follow-ups | "Some of the text animations are a lot better" |
| Start anywhere. | The camera steps back. All four hang in the same room, and all four are still working | You can begin with any of them | "That's the whole point. It needs to be fluid" |
| The logo, and nabl.agency | Everything folds into the full stop, and the logo opens from it as it does on the website | The full stop is the logo's square | "More on branding" |

Each window has different people and a different kind of business in it, so it's never one company's process.

## The song

*DREAM FUNK (Slowed)* by LUMIX and Kxrsed. Alex picked it, and **adds it in the app.** 120 beats a minute: every window lands on a beat, and the first one lands on the drop.

| File | What it's for |
|---|---|
| `effects.wav`, on the film to post | The effects on their own |
| `preview.wav`, on the film to listen to | The same with the song under it. Never posted |

To line it up in the app, slide the song until the drop hits as the first window lands, 3 seconds in. The half-second of silence just before the drop is where the camera flies through the "o". After that they all land. Leave both volume sliders level, then nudge.

The song's preview is 30 seconds, which stops just short of the end of the film. The last seconds of our copy are the normal version slowed from 130 to 120 beats a minute. They match to 0.995, so it's the same recording.

The first song, *Me And The Devil*, "didn't fit at all".

| File | What it is |
|---|---|
| `clock.js` | When everything happens, in seconds. The picture and the sound both read it |
| `film.js` | The room, the camera, the words, the light |
| `letters.js`, `type.json`, `lines.json` | Our font's outlines, drawn point by point through the camera, which is what locks the words to the windows |
| `windows.js` | The four windows |
| `sound.py`, [`sounds.md`](sounds.md) | The effects, and where each one comes from |

`kit.js`, `ground.js`, `type.py`, `render.mjs` and `blend.py` are shared with [AI for your sales process](../sales-process/README.md).

```
python -I sound.py song.wav <barty-bart>/skills/sound-effects/sfx <free-sfx-library sounds> mix          # mix/effects.wav and mix/preview.wav
node ../sales-process/render.mjs --page start-anywhere --out pieces --film --python python                      # about 12 minutes. --stills 0,5.8,14 for a quick look
python -I ../sales-process/type.py ../../../public/fonts type.json < lines.json                                 # only if the words change
```
