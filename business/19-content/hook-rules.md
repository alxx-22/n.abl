# Hooks

```
Status:   rules agreed from research, 27 December 2026. The hooks in section 5 are
          drafts: none has been posted, so nothing here is proven for n.abl yet
Owner:    Alex
Use with: reel-toolkit.md (the tools), brand-memory.json (what may be claimed),
          marketing/reel-lab/watch.py (measures a hook)
```

A hook is the first two seconds of a reel: what is seen, what is heard and what
is written, working together. It is not a line of copy.

## 1. Why the old ones were generic

The first five seconds of each finished film, measured with
`marketing/reel-lab/watch.py`. "Whole" is when the opening message can be read in
full. Brightness is the very first frame, out of 255.

| Film | Opening message | Whole at | First frame | What is wrong |
|---|---|---|---|---|
| Websites | Most websites just sit there. | 3.3 s | 55 | Still being typed when most people have gone. The picture barely moves (a quarter of the film's average) |
| Put AI to work | The world just got a new operating system. | 3.0 s | 20 | About AI, not about anyone watching. Nothing is at stake |
| AI that works | A chat, *Can I book in for Friday at 2?* | 2.3 s | 15 | A product demo before anyone has a reason to care |
| Receptionist | An incoming call at Luca's Trattoria | 2.7 s | 13 | The best of them: a real moment. But dark, and nothing goes wrong |
| Document AI | A delivery arrives. | 1.0 s | 13 | Quick and clear, but no problem in it |
| The full stop | None for 4.3 s | never | 2 | A logo, for people who do not know the name yet |

Three faults, shared:

1. **Anyone could have said it.** Swap in another agency's name and nothing changes.
2. **They describe a subject, not a moment.** No time, no person, nothing going wrong.
3. **They arrive late, out of the dark.** Five of the six open on a near-black frame.

## 2. What the evidence says

| Finding | Source | How far to trust it |
|---|---|---|
| About 60 to 65% of plays are swiped away within 3 seconds; the smallest accounts do worst (65.5% at 1,000 to 5,000 followers) | [Socialinsider](https://www.socialinsider.io/blog/instagram-reels-statistics/), 9.77m brand Reels, January to June 2026 | Good for scale. Averages, across every industry |
| Reels of 30 to 60 seconds reach furthest (5.6% of followers); over two minutes, 3.5% | Same | Good. The gap under 90 seconds is small |
| About half of Instagram video is watched without sound | Adam Mosseri, reported by [Buffer](https://buffer.com/resources/instagram-algorithms/) | Fair: second-hand |
| Watch time, likes and sends matter most to ranking; sends matter more for reaching people who do not follow you | Same | Fair. Instagram publishes no weights |
| A vague headline gains from being more concrete, and one that gives everything away loses | [Scientific Reports, 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC11704130/), 8,977 headline tests | Strong method, but news headlines from 2013 to 2015, not video |
| On LinkedIn: speaking to camera +34% engagement; vertical, unpolished video +103% time watched against generic ads; bulleted captions +30% | LinkedIn's study of 13,000 B2B video ads, reported by [PPC Land](https://ppc.land/linkedin-creative-labs-reveals-what-makes-b2b-video-content-successful/) | Fair. Ads, not posts, and the method is not explained |
| 90% of an ad's effect on recall happens in the first six seconds | [TikTok](https://ads.tiktok.com/business/en-US/blog/creative-best-practices-top-performing-ads), 2020 | Weak: TikTok's own figure, about ads |

There is no good public study comparing kinds of hook. Anyone quoting "curiosity
hooks get 3x" is guessing. Our own numbers will be worth more than all of this
after about twenty posts.

## 3. The rules

**The line**

1. **The swap test.** If another AI agency could post it unchanged, bin it.
2. **Something everybody knows, not one trade's problem.** School shoes, a pint of milk, a
   sound from 1998. If only people who send invoices would stop for it, it is too narrow.
3. **It should not look like an advert.** For the first two or three seconds it is a family
   photo, a puzzle, a brain teaser. Then it turns. The turn has to be true and worth the
   wait: a trick with nothing behind it costs more trust than it wins.
4. **Clear picture, open question.** They know at once what they are looking at, but not why
   they are being shown it.
5. **Nine words at most on screen.** Under twelve spoken.
6. **No warm-up.** Not "In today's world", "Imagine", "Let's talk about", "AI is changing".
7. **No borrowed formulas.** "Nobody talks about this", "Stop scrolling", a bare "POV:", and
   questions the viewer can answer with no.
8. **True.** Every number has its source on screen. Nothing implies a client n.abl does not have.

**The picture**

9. **Readable at 0.0 s.** The first frame is lit and already shows the thing. It is also what
   a paused feed and the cover show.
10. **The message whole by 1.0 s.** Never typed out a word at a time across the hook.
11. **Something moves by 1.5 s, and the turn lands by about 4 s.**
12. **Works on mute, better with sound.** One sound that belongs to the scene (a phone, a key,
    a notification), not a whoosh.
13. **The logo waits.** Nothing says n.abl until the end: the line *AI keeps changing. So can you.*
    and the leaf.

**The three parts do different jobs.** If the voice says what the text already says, one of
them is wasted.

| Part | Its job |
|---|---|
| Picture | Stops the thumb |
| Voice | Opens the question |
| Text | Tells someone on mute what this is about |

**The next ten seconds must answer the hook.** Do not jump to "we're n.abl". If the hook is a
pair of school shoes, stay with the child and the four years before getting to the business.

Rules 9 to 11 use thresholds chosen from the measurements in section 1. They are house rules
to test, not published findings.

## 4. Ten rods

Start wide, then narrow. Do not guess the winner in advance.

1. **Ten in the water.** One short reel for each hook, 10 to 20 seconds, made simply.
   Same ending on all ten, so the only thing being tested is the opening.
2. **Keep three.** Read the numbers in order: the skip rate judges the opening, average watch
   time judges the turn, sends judge the idea. The figure to beat is **65.5% skipped**, the average
   for accounts of 1,000 to 5,000 followers.
3. **Improve the three.** Two new openings each, changing one thing at a time.
4. **Then narrow.** Only now make versions for one kind of business, from the hook that won.

Use Instagram **trial reels** if the account offers them: they go to people who do not follow you
first. On a small account a few hundred plays can swing either way, so compare the best three with the
worst three, not first with second. Run every cut through `watch.py` before posting.

## 5. The ten

Agreed direction, 27 December 2026: the pace of AI, and how much is still done by hand, for any business
owner. Drafts, none posted. Every one ends on *AI keeps changing. So can you.*

### The pace of AI

| # | Seen and heard first | Looks like | The turn |
|---|---|---|---|
| **1** | *They grow up so fast.* Tiny school shoes by a front door | A parent's first-day photo | "She started school in September. She's older than ChatGPT." |
| **2** | A school report: *Struggles to count the letters in "strawberry".* | A funny school report | "Eleven months later: gold-medal standard at the International Mathematical Olympiad." The pupil was AI |
| **3** | A bottle of milk. *Best before: Friday* | A fridge | "This will outlast most AI advice." |
| **4** | *Find the car.* A street full of horses, New York, 1900 | A picture puzzle | "Same street, thirteen years later. Now find the horse." |
| **5** | The dial-up sound, a photo loading a strip at a time. *If you know this sound…* | Nostalgia | "…you've already lived through one of these." |

### Still done by hand

| # | Seen and heard first | Looks like | The turn |
|---|---|---|---|
| **6** | *Relaxing office sounds, 1986.* A stamp, a typewriter, paper | One of those satisfying sound videos | *Relaxing office sounds, 2026.* Copy. Paste. Copy. Paste |
| **7** | *Remember this number: 40719286* | A brain teaser | "Now type it again. And again. That's data entry." |
| **8** | *Now hiring. Must own a long stick.* An old job advert, 4 a.m. start | A joke advert | "A real job in Britain: waking people up by tapping on their windows. Then alarm clocks got cheap." |

### Both

| # | Seen and heard first | Looks like | The turn |
|---|---|---|---|
| **9** | *They're walking at the same speed.* Two people, side by side, one pulling ahead | An optical illusion | One of them is on a moving walkway. "Same effort. Different floor." |
| **10** | A voice note: "Hiya, running ten minutes late, stick the kettle on." | A message from a friend | "Nobody said that. It was typed." |

### What makes them true

| # | Fact | Source |
|---|---|---|
| 1 | Children in England usually start school in the September after they turn four, so this year's were born by 31 August 2022. ChatGPT came out on 30 November 2022. Say "England" in the caption | [GOV.UK](https://www.gov.uk/schools-admissions/school-starting-age) |
| 2 | Leading chatbots were getting the r's in "strawberry" wrong in August 2024. Google DeepMind's AI was officially graded at gold-medal standard on 21 July 2025. Not the same AI, so never say it was | [TechCrunch](https://techcrunch.com/2024/08/27/why-ai-cant-spell-strawberry/), [Google DeepMind](https://deepmind.google/blog/advanced-version-of-gemini-with-deep-think-officially-achieves-gold-medal-standard-at-the-international-mathematical-olympiad/) |
| 4 | Fifth Avenue at Easter, 1900 and 1913. **Before making it:** get both photos from the archives, confirm they are free to use, and count the cars and horses, because descriptions differ | [US National Archives](https://www.archives.gov/exhibits/picturing_the_century/newcent/newcent_img1.html) |
| 8 | Knocker-uppers used long poles, and some a pea shooter. Mostly gone by the 1950s, a few into the 1970s | [JSTOR Daily](https://daily.jstor.org/who-and-what-was-a-knocker-upper) |
| 10 | The voice must really be generated, not a real person's voice copied. Turn on Instagram's AI label | |

3, 5, 6, 7 and 9 make no factual claim. There is no good study showing that reels which do not look like
adverts do better: agencies say so, without data. That is what the ten are for.

## 6. Bookmarked and parked

- **Bookmarked: *Don't hire a salesperson yet.*** Alex likes this one and will explain where it fits.
  Do not develop it until then.
- **Parked, too narrow to start with:** the late invoice, the Friday-night quote, the CRM note, the invoice
  typed three times, the table for six, and the HPE figures. They may come back at step 4 above, aimed at one
  kind of business.
