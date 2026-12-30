# Light on silk

Our website, moving. Dark silk with soft light falling on it, solid cream windows standing in front, big thin words that swell with the bass, and a camera that climbs.
**Used in:** Start anywhere (fifth version of reel 6, with Alex, 30 December). `marketing/reel-lab/start-anywhere/`. Before that, AI for your sales process, parked. `marketing/reel-lab/sales-process/`

Alex asked for the glass version again, but: "lose the glass UI style, the background of that was also plain and the text had low-effort animations. More on branding and better background music."

## What changed in Start anywhere

- **The words are in the room.** Every letter is drawn through the film's own camera, so a headline tilts, turns and grows with the window it's printed on. Alex: "If you're going to have text, it needs to be locked with the visual."
- **Two captions for four windows.** The messages and the calendar explain themselves, so they have none.
- **No order.** The windows hang around one room. The camera visits each, then steps back and they're all working at once.
- **The camera goes through things.** Off a letter that fills the screen, back, then through the "o" of "process" and into the first window.

The rest of this page is about the version before.

## What it's made of

| Part | How |
|---|---|
| **Background** | The website's own drawing code (`src/components/ground/engine.js`), read as it is. The film decides where the light is instead of the scroll: silk, then reeds, colder when a customer goes quiet, warm when they answer. It slides past as the camera climbs, and breathes with the bass |
| **Windows** | Solid. Cream with dark words, or dark brown with cream words. Real shadows. Never see-through: when one has to step back it goes darker, not fainter |
| **Words** | Manjari, big and thin, like the website's headlines. `type.py` matches up the outlines of the thin, regular and bold fonts, so any letter can be any weight. "AI" keeps the website's blue |
| **The amber square** | The full stop of every headline. It flies from the end of one line to the end of the next, and at the end it becomes the square in the logo. That's its only job |
| **The join** | Every window is one step of a staircase. You only find out at the end, when the camera pulls back: "At any step. Or every step." |

## How each line arrives

A fade isn't an animation. Every line does what it says.

| Line | What the letters do |
|---|---|
| AI for your sales process | "sales process" comes up as a flight of stairs, then settles level |
| finds new people | Nearly dark, until a light passes over and finds them. The same light is looking through the town below |
| says hello first | Typed, then "hello" waves. "first" rushes in from the side, last letter leading |
| knows who's keen | Cold and thin. "keen" warms up and gets heavy as that customer reaches the top |
| books the meeting | The letters drop and squash. The whole line takes the hit when the meeting lands |
| helps on the call | They stretch like a voice while somebody's talking, then go out of focus when the private hint comes up |
| always follows up | One after another after another, and a ripple for each message |
| updates your CRM | They flip over like a departures board |
| wins them back | "back" drifts off and goes cold. When they answer, it comes rushing home |

## The rules

- **Keep "AI that" still.** Only the end of the sentence changes, so eight headlines can be read in half a minute.
- **The words have the top, the windows have the middle.** Windows fade out before they reach the words. The light behind the words is turned down, which is the website's own trick.
- **Two thirds of the picture stays dark.** Colour sits in a few separate pools, never edge to edge.
- **Follow the record's shape.** Scenes change on its phrases, every six beats, and its own gap is where the quietest moment goes.
