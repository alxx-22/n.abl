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
2. **A moment, not a subject.** A time, a place, a thing on a desk, a sentence somebody
   really typed. *Friday, 21:47* beats *slow response times*.
3. **Name the thing, hold back the outcome.** Clear enough to know it is about you, not so
   complete there is nothing left to watch for.
4. **Nine words at most on screen.** Under twelve spoken.
5. **No warm-up.** Not "In today's world", "Imagine", "Let's talk about", "AI is changing".
6. **No borrowed formulas.** "Nobody talks about this", "Stop scrolling", a bare "POV:", and
   questions the viewer can answer with no.
7. **True.** Every number has its source on screen. Nothing implies a client n.abl does not have.

**The picture**

8. **Readable at 0.0 s.** The first frame is lit and already shows the thing. It is also what
   a paused feed and the cover show.
9. **The message whole by 1.0 s.** Never typed out a word at a time across the hook.
10. **Something changes by 1.5 s,** and the change is the problem, not a transition.
11. **Works on mute, better with sound.** One sound that belongs to the scene (a phone, a key,
    a notification), not a whoosh.
12. **The logo waits.** The leaf comes at the end.

**The three parts do different jobs.** If the voice says what the text already says, one of
them is wasted.

| Part | Its job |
|---|---|
| Picture | Stops the thumb |
| Voice | Opens the question |
| Text | Tells someone on mute what this is about |

**The next ten seconds must answer the hook.** Do not jump to "we're n.abl". If the hook is an
unanswered enquiry, the next shot is what that enquiry cost, then it being answered.

Rules 8 to 10 use thresholds chosen from the measurements in section 1. They are house rules
to test, not published findings.

## 4. How we find out

- Make the same reel with **two openings**. Change only the hook and the few seconds that lead
  on from it.
- Post them as Instagram **trial reels** if the account offers them: they go to people who do
  not follow you first.
- Read the numbers in order. The skip rate judges the picture and text. Average watch time
  judges what follows. Sends judge the idea.
- The number to beat is **65.5% skipped**, the average for accounts of 1,000 to 5,000 followers.
- Run every cut through `watch.py` before posting.

## 5. The first set

Built from facts already approved in `brand-memory.json` and the figures on the website. The
stage is an amber-lit desk, phone or screen: the brand's colours, with the thing itself in light.

| # | On screen | Picture | Voice | Then | For |
|---|---|---|---|---|---|
| **1** | *"Just following up on this…"* | The line being typed, deleted, and typed again, over an invoice whose date runs from due to 34 days late | "UK firms that get paid late lose eighty-six hours a year to chasing it." | The back-office agent sends the reminders; you see only the reply that needs you | Any small business. Source: Department for Business and Trade, 2025 |
| **2** | *Friday, 21:47. Someone wants a quote.* | A phone lights up on a dark kitchen worktop. The clock runs on to Sunday, 15:47 | "On average, they hear back in forty-two hours." | The same enquiry answered at 21:47, with a call booked for Monday | Anyone who sells from a website. Source: Harvard Business Review, 2011; say the year |
| **3** | *Don't hire a salesperson yet.* | A real-looking job advert. The lines that are admin turn amber, one by one, until most of it is | "Read your own job advert first. How much of it is selling?" | Which of those lines AI can take, then what is left: the job you wanted to hire for | Firms with a sales role open, our strongest signal. Best to camera |
| 4 | *Last note: "sounded keen".* | A CRM record. One note, dated March | "Somewhere in your CRM is a deal that ended like this." | The agentic CRM writes the call up and sets the next step | Owners who sell |
| 5 | *This invoice has been typed three times.* | The same number moving from an email to a spreadsheet to the accounts | "Same number. Three places. One of them is wrong." | Document AI reads it once | Firms that handle paperwork |
| 6 | *Table for six. Nobody picked up.* | A phone ringing on a bar during a full service | Only the ringing, for two seconds | The receptionist answers the next one | Hospitality |
| 7 | *90 salespeople. 560 hours back.* | Alex, to camera, no graphics for two seconds | "And none of it came from selling faster." | What the hours were: reports and call logging. Say it was at Hewlett Packard Enterprise | LinkedIn |
| 8 | *Things I couldn't have built you last Christmas.* | Alex, to camera, a list that ticks off | Names the first one straight away | Three examples, each true and each shown working | The headline, "AI keeps changing. So can you." Check every example before filming |

Start with 1, 2 and 3. They cover three different buyers and three kinds of opening (a sentence
you have typed, a moment that is costing you, advice you did not expect), so the results teach us
something whichever wins.
