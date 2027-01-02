# The reel toolkit

```
Status:   researched 27 December 2026. In use: marketing/reel-lab/watch.py, Gemini as a cold viewer, and the recorded effects.
          Nothing below has been installed; "read" means its README, licence and,
          where named, its code
Owner:    Alex
```

What to use to make reels move better, to let Claude see them properly, to give them sound,
and to edit filmed footage. Check the licence before the star count: two of the popular ones ban
business use outright (section 7).

## 1. The finding that shapes the rest

AgentSkillsHub had [16 video skills make the same 15-second film](https://github.com/zhuyansen/awesome-claude-video-skills#tested),
and had Claude Code make it with no skill at all. Every film passed the basic checks, including
the one with no skill, in 4.4 minutes. Six of the sixteen came out looking like the no-skill film,
Remotion's official one among them. The most starred, HyperFrames, took 23.5 minutes.

So more skills will not make better films. We already have a working film stage
(`marketing/launch-video/`). What it lacks is **direction, a way to watch the result, and good
sound**. That is what to add.

## 2. Better motion

| Use | What it adds | Licence |
|---|---|---|
| **[LottieFiles motion-design-skill](https://github.com/LottieFiles/motion-design-skill)** | How a motion director decides: the feeling first, then timing, easing and what leads. Works with any code, so it fits our stage | MIT |
| **[Emil Kowalski's skills](https://github.com/emilkowalski/skills)** | Taste and review. `improve-animations review` is a strict pass or fail. `learn-taste` turns each correction Alex makes into a written rule, so the same note is not needed twice. Also useful on the website | MIT |

Take one idea from [product-launch-motion](https://github.com/AbubakrChan/product-launch-motion) (MIT)
and not the whole thing: **one shape that never cuts**, where each state turns into the next. It
suits the leaf and its dot.

## 3. Motion for marketing and software

| Use | What it adds | Licence |
|---|---|---|
| **[saas-promo-video](https://github.com/aaRon1105-11/saas-promo-video)** | The rules that stop a product demo looking generated: never enlarge past the captured size, move the whole window as a camera, zoom only when something is clicked, place each sound on its frame | MIT |
| **[HyperFrames](https://github.com/heygen-com/hyperframes)** | About 450 ready blocks (captions, charts, transitions) in plain HTML. Borrow single blocks; do not move the films to it | Apache 2.0 |
| [Barty-Bart motion-graphics](https://github.com/Barty-Bart/motion-graphics) | Graphics timed to what is being said, for when there is footage | MIT |

**Looked at again on 30 December, wider,** for the first product film. All free to use for our work. Read, not run:

| Use | What we took from it | Licence |
|---|---|---|
| **[motion-video-kit](https://github.com/echris6/motion-video-kit)** | Notes on 28 real launch films. The thing in front becomes the way to the next scene, show the cause then the effect, never drift | MIT |
| **[motionmaxxing](https://github.com/tejashmakwana/motionmaxxing)** | 4,288 moves from real product films, measured. Things arrive in 0.4 seconds and leave faster | Apache 2.0 |
| **[apple-motion](https://github.com/iskakovdamir/apple-motion)** | Six Apple films, measured: about 119 beats a minute, a new shot every 1.9 seconds, the logo held for three | MIT |
| **[video-shotcraft](https://github.com/vincentwei1021/video-shotcraft)** | 124 kinds of shot. Slower than you think, and no more than three big moments a film | Apache 2.0 |

**And again the same day, starting from X, TikTok, Instagram, Threads and YouTube,** because Alex said we kept picking by stars. Read, not run:

| Use | What we took from it | Where people talk about it |
|---|---|---|
| **[cinetic](https://github.com/Leonxlnx/cinetic)** | The sound of the best launch films, measured: few effects, short, dry, 3 to 9 dB over the music, about one a second, and only music under the ending | [Its maker on X](https://x.com/LexnLin/status/2133244776971698626) |
| **[Barty-Bart's sound pack](https://github.com/Barty-Bart/motion-graphics/tree/main/skills/sound-effects)** | Pops, taps, clicks and air made for interfaces, all CC0. Turned down | Built on [a prompt from X](https://x.com/Voxyz_ai/status/2109358372873183564) |

Remotion is the other big framework. It is
[free for companies of up to three people](https://raw.githubusercontent.com/remotion-dev/remotion/main/LICENSE.md)
and needs a paid licence after that. Our stage does the same job without one.

## 4. Seeing a reel the way a person does

Claude cannot play video. It is shown stills, so it misses movement, sound, and how long a
line stays up.

| Tool | What it gives | Verdict |
|---|---|---|
| **`marketing/reel-lab/watch.py`** (ours) | Frames, movement, sound, words and speech on one clock. Whether text is big enough on a phone, up long enough to read, clear of Instagram's buttons, and whether movement lands on the sound | **In use.** Runs here, sends nothing anywhere |
| **[Gemini video](https://ai.google.dev/gemini-api/docs/video-understanding)** | A model that takes the video itself, with sound, at up to 24 frames a second, and public YouTube links | **In use** as a cold viewer, before Alex sees a cut. Ask when it first suspects an advert, and how upbeat the music is |
| [watch-skill](https://github.com/zaidrazavi/watch-skill) | Frames, words, on-screen text, loudness and pace; compares several ads side by side | Good, MIT. Code read, not run. Does not measure movement, reading time or sync |
| [claude-real-video](https://github.com/HUANGCHIHHUNGLeo/claude-real-video) | Only the frames that differ | Good for long videos, MIT |
| [claude-copy-style](https://github.com/jasonc00person/claude-copy-style) | A one-page style card from a video you admire | Worth trying on a reference reel, MIT |

**Checked against the Document AI film,** whose shot list gives every cut. With no hints `watch.py`
found the tempo (111.1 beats a minute; the list says 111) and the hard cuts at 3.87, 6.57, 12.52 and
14.68 s. It does not notice soft changes, and it misreads very small text.

It cannot say whether a reel is any *good*. It says what a viewer had the chance to see.

**Sending a reel to look at:** save it or record the screen, and attach the file. These tools can also
download from Instagram and TikTok using your login. Don't: it is against their terms and puts the
account at risk.

### Using it

```bash
pip install numpy pillow rapidocr-onnxruntime faster-whisper     # and ffmpeg
python3 marketing/reel-lab/watch.py film.mp4 --out build/film           # the whole film
python3 marketing/reel-lab/watch.py film.mp4 --out build/film --first 5 # only the hook
```

Add `--words` when somebody speaks. It writes `hook.jpg`, `timeline.jpg`, `report.md` and `report.json`.

## 5. Sound effects

| Use | What is in it | Licence |
|---|---|---|
| **[Wyzowl SFX Kit](https://github.com/wyzowl/sfx-kit)** | 320 sounds made for video and interfaces, each with when to use it, when not to, its loudness and its exact hit. Generated by code, no recordings. **Not used:** Alex doesn't want synth sounds | CC0 |
| **[SoundKit](https://github.com/soundza/soundkit)** | 225 effects and 25 music beds, stated to be made without AI. Warmer: paper, cloth, wood | CC0 (audio) |
| [free-sfx-library](https://github.com/Robj1925/free-sfx-library) | 7,863 files from 13 sources, for the odd one the others lack | CC0, public domain or Unlicense |
| **[motion-sfx](https://github.com/katsudc/motion-sfx)** | 414 sounds for motion design, and how to place them. Turned down | CC0 |
| **[PremiereCopilot library](https://github.com/premierecopilot/sound-effects-library)** | 8,015 sounds, each with a written description, so they can be searched by what they sound like. Made by AI. Turned down | Free, but its licence doesn't cover the sounds. Posts, not paid adverts |
| **[SND](https://snd.dev/)** | Three complete sets, each sound made by a sound designer for one job in an app: button, swipe, type, notification. Full-quality files on the site. **In use, for everything but the typing** | Free, "without worrying about licensing" |
| **[Octave](https://github.com/scopegate/octave)** | 48 taps, beeps and slides made by hand for iPhone apps, full quality. Ready as a second choice | Free for anything. Don't re-host |
| **[VidPlate kit](https://vidplate.app/free-tools/motion-graphics-sound-effects)** | 38 sounds for motion graphics, full quality. Ready as a second choice | Free for anything. Don't re-host |
| [Meta's Sound Kit](https://design.facebook.com/tools/sound-kit-for-prototypes/) | Taps, tabs and notifications from Facebook's designers. Not used: small files, and only allowed in prototypes | Prototypes only |
| [levyxdev/sfx](https://github.com/levyxdev/sfx) | 704 sounds | CC0 |
| [cinetic](https://github.com/Leonxlnx/cinetic), [coldframe](https://github.com/Razee4315/coldframe), [video-sound-effects](https://github.com/ChrisWu132/video-sound-effects), [media-production-skills](https://github.com/salomonMuriel/media-production-skills) | Not packs: how to use sound in a launch film. Read for the new kit | Read only |

CC0 means any use, adverts included, with no credit. Twelve of the Wyzowl sounds were measured
against their own data: all within 6 thousandths of a second, well under one frame.

**In use:** SND, through [`sound-kit`](../../../../marketing/reel-lab/sound-kit/README.md). See [`../music-and-sound/effects.md`](../music-and-sound/effects.md).
**House rule: one action, one sound, every time, and nothing that moves is silent except headlines.**

**Music.** Instagram says its music library is
[for personal, non-commercial use](https://www.facebook.com/help/instagram/402084904469945).
From a business account use Meta's Sound Collection, or our own.

## 6. Editing filmed footage

For when Alex starts filming. In the order the work happens:

| Step | Use | Why | Licence |
|---|---|---|---|
| Cut pauses and repeated takes, caption, make it vertical | **[MakeMyClip editor](https://github.com/MakeMyClip/editor)** | Runs on your own computer with no account or key. Hands the edit to DaVinci Resolve or Premiere if you want to finish by hand | MIT |
| Captions in our own type | **[pycaps](https://github.com/francozanardi/pycaps)** | Styled with CSS, so they can be Manjari with the spoken word in amber. Early software | MIT |
| Graphics timed to your words | [motion-graphics](https://github.com/Barty-Bart/motion-graphics) `motion-broll`, or our own stage | Puts the product scenes over your voice | MIT |
| Word timings, if the captions drift | [WhisperX](https://github.com/m-bain/whisperX) | More exact than plain Whisper | BSD |
| A quick rough cut | [auto-editor](https://github.com/WyattBlue/auto-editor) | One command removes the silence | Public domain |

**The other one to try is [BaoCut](https://github.com/JimLiu/baocut)**, an editor for Mac and Windows
where Claude and Alex work on the same timeline: Claude makes the cut, Alex drags a clip or fixes a
caption, and either can undo the other. It runs on Alex's computer, not in a cloud session. Its licence
allows adverts and paid client videos; it does not allow selling or hosting BaoCut itself.

[video-use](https://github.com/browser-use/video-use) is well known and capable, but sends the audio to
ElevenLabs and needs a paid key. Try the local one first.

**None of this has been run on real footage, because there is none yet.** The first test should be 30
seconds on a phone, facing a window, in one take with a mistake left in.

## 7. What the licences allow

Public on GitHub does not mean free to use. The author keeps the copyright, and the licence file says
what everyone else may do. Making reels to win clients is commercial use, even when nobody pays for
the reel. From each repo's licence file, 27 December 2026; read it again before building on one:

| Repo | May n.abl use it? | What the licence says |
|---|---|---|
| [onetake](https://github.com/feitangyuan/onetake) | **No, unless bought** | PolyForm Noncommercial. The author sells a commercial licence for $79 |
| [claude-video-effects](https://github.com/Vibha-Ramprakash/claude-video-effects) (56 effects) | **No, unless agreed** | PolyForm Noncommercial: "You may not use it for any commercial purpose." The author asks to be messaged first for paid work |
| [BaoCut](https://github.com/JimLiu/baocut) | Yes, for making videos | Adverts and client work allowed. Selling or hosting the software is not |
| [lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar) (99 film styles) | Yes, for making videos | "Films you make with the library are yours, commercial films included." Its guides cannot be resold. The styles are not our brand, so use the gallery for reference only |
| [OpenMontage](https://github.com/calesthio/OpenMontage) | Yes, for making videos | AGPL. If we changed it and let clients use it online, we would have to offer them our source code |

Every other repo recommended in sections 2 to 6 is MIT, Apache, BSD, CC0 or public domain, all of which allow
business use. Keep the copyright notice if we copy the code of an MIT, Apache or BSD one into this repo.
This is a plain reading, not legal advice.

Alex asked on 30 December whether being unregistered, or not paying to promote a post, changes the first two rows. **It doesn't.** The licence asks what the work is for,
and a reel that shows people what we sell is for the business. Watch their films, copy nothing from them. The four in section 3 cover the same ground and allow it.
