# Effects

- **On the frame the thing happens,** and only for things we can see.
- **Recordings only.** Paper, switches, wood, glass, rooms, trains. `sfx-kit` and `plinkfx` are made by code, so we skip them.
- **Every place has a room.** A quiet recording of a real room under a scene makes silence feel meant.
- **One signature sound for each story:** the dish, the doorbell, the click, the snail.
- **Loops stay well under the voice.** Drilling and typing were too loud in the first mix of Slow news.
- Vary the speed of a repeated sound a little each time, or it sounds like a machine gun.

For anything particular, search Freesound with the filter on **Creative Commons 0**. Keep the names, as in `marketing/reel-lab/what-we-do/sounds.md`.

The general set is Robj1925's free-sfx-library: SoundKit, JingleScript, Lavender, Kenney and Barty. All CC0 or public domain.

## For product films: pops, drops and taps

**Start with [`sound-kit`](../../../../marketing/reel-lab/sound-kit/README.md).** It holds the five sounds and the levels, so every film matches. Add a list of moments for the new film, not new sounds.

Alex, for Update available: "pop and drop sound effects … the nice muffle, not like YouTube video style sound effects".

- **Still recordings.** Mouth pops, water drops, a mouse, a keyboard. No swooshes on titles, no risers, no booms.
- **Take the top off.** Everything above about 5 kHz goes, so they sound like they are happening under glass.
- **Tune the ones that ring** to the song, so a glass or a bell is in key.
- **A small family, one sound for each kind of thing.** It has been wrong both ways. The same pop higher and lower all the way through: "the same soundboard key … being pressed loads". Then 32 effects from 31 recordings: "too much variety". Start anywhere now has five recordings and a thud: air (the camera), pop (a message, the full stop), drop (a booking, a yes, a win), tap (something small), keys (writing). So:
  - **Interface sounds, not objects.** For a day this said "a rubber stamp, a knock, a can opening". Alex: "Half the sound effects still don't make sense, like why we're using a can opening. It's just not how what I sent is at all." The videos Alex sent use dry taps under the words, soft pops, low drops, and air for the camera
  - **Different kinds, not just different recordings.** A tap, a pop, a note, a breath of air, a wheel, a low drop. The first set of pops, all tuned to one note, still scored over .90 as the same sound
  - Fewer. If a move has nothing to say, it's silent.
  - Check the music too. A soft hand drum on every beat sounded like one more button, so it came out.
  - Measure it: `marketing/reel-lab/ear.py` scores how alike each pair is. The five should be under .80 with each other.
  - **A run of the same thing fades as it goes.** Seven rows turning over: seven soft muffled taps, each 2.7 dB quieter and a little duller than the one above, with the hard front edge cut off. Not whooshes: "why? It sounds terrible".
  - **Typing is a phone, not a computer.** Single taps from [a recording of an iPhone keyboard](https://freesound.org/people/jordanielmills/sounds/640365/), about 13 a second, never quite even.
  - **Whooshes are light.** Never slowed down. Most of the sound should be above 2,000 Hz: ours had half of it under 200, which is a rumble.
- **They have to be heard over the song,** so they come up when it does. About 4 to 8 dB in front of it for the ones that matter, level with it for the small ones. The top launch films do the same ([cinetic](https://github.com/Leonxlnx/cinetic) measured them): few, short, dry, and about one a second.
- **Nothing on the logo.** Air pulls in, a breath, then only the song and a low drop.
- **The same thing makes the same sound,** every time it happens.
