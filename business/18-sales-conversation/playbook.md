# The sales playbook: talk to one person

How n.abl writes, calls and sells. It replaces the enterprise framing in the
older documents. The outreach writer's prompts and the email linter
(`guards.mjs` `lintEmail`) are built from this file. When this changes, they
change.

Written 8 December 2026 (`business/PLAN-2026-12.md`). Nothing here has been
tested on a real prospect yet. Section 9 says how it gets tested.

---

## 1. The idea

We sell to B2B companies, but almost always to **one person**: a founder, a
Head of Sales, an MD. So we sell like it is B2C. One busy human, reading on a
phone between two other things, deciding in seconds whether this is worth a
reply.

Six rules carry everything else:

1. **Sort, don't chase.** We are finding out whether there is a fit, not
   persuading anyone. "No" is a good answer, because it is quick. This is Josh
   Braun's *detachment*: people can feel when you need the meeting, and it
   pushes them away.
2. **Problem first, product last.** Nobody wants an "agentic CRM". They want
   their reps on the phone instead of in the CRM.
3. **One idea and one question** per message.
4. **Plain British English.** Short words, contractions, understatement. No
   hype, no American sales energy, no "crushing it".
5. **Never sound generated.** If a sentence could be sent to anyone, it gets cut.
6. **Never claim what hasn't happened.** No "I speak to a lot of founders",
   no "clients like you", until it is true. What we have is plain and true:
   Alex spent two years at HPE building AI for its enterprise sales teams,
   then went out on his own to do the same for smaller firms. In an email
   that is one plain sentence, and the job he'd take off them is a second
   sentence of its own, never hung off the first after a colon. The HPE
   figures (90 people, 560 hours, $11.8m) are for a call or a follow-up,
   never a first email.

## 2. Which technique, at which moment

The "tricks" are real techniques with names. What matters is knowing which one
fits which moment, and switching.

| Moment | Technique | What it sounds like |
|---|---|---|
| Email opener | **A detail of theirs, then the work behind it.** Problem-centric outbound (Josh Braun, 30 Minutes to President's Club), without the claim about their trade ("usually...") that every AI email now opens on | "Your BD manager advert wants someone to 'keep the CRM honest' from their first week." then "Who's keeping it honest until they start?" |
| Email ask | **A question that is easy to say no to,** written fresh for them. Voss's no-oriented question still works, but "would it be a bad idea" is now a stock line every SDR tool sends | "Is that a job you'd hand over, or one you'd rather keep?" |
| Proof | **Who Alex is, said plainly**, once, then the one job he'd take off them. Never "agents", "solutions", "platform" or "automate" about himself | "For context, I spent the last two years at HPE building AI for their enterprise sales teams." Then, as its own sentence: "Here I'd start with the write-up after each demo." |
| Follow-up | **A new angle, never "bumping this"** | "One thing I see a lot at seed stage: the CRM is only as good as the last Friday someone cleaned it. Is that you, or have you got it nailed?" |
| Last email | **Close the loop.** A gentle takeaway | "I'll leave it here. If ramping the new reps ever comes up, reply 'later' and I'll check back in the new year." |
| Call opener | **Honest permission and a reason.** Gong's call data favours saying why you rang | "Hi Sam, it's Alex from n.abl. This is a cold call, so feel free to hang up, but can I have 30 seconds to say why I rang, and you tell me if it's worth carrying on?" |
| Call hook | **Problem proposition, then poke the bear** (Braun) | "When a team adds its first SDRs, the thing that usually breaks is reps spending half the afternoon on research and CRM updates. Is that something you're seeing, or not really?" |
| Pushback | **Label and mirror** (Voss) | "Sounds like you've been burned by an agency before." / They: "We've already sorted it." You: "Already sorted?" Then stop talking. |
| "Send me an email" | **Calibrated question** (Voss: a how or what question) | "Happy to. So it's not a generic one, what would make it worth opening?" |
| "Not interested" | **Curious and neutral** | "Fair enough. Is that because the admin side's already sorted, or it's just not a priority right now?" |
| Start of a discovery call | **Upfront contract** (Sandler) | "We've got 20 minutes. I'll ask how leads move today, you ask me anything, and at the end we decide together if there's a next step or not. Fair?" |
| Discovery | **Gap Selling** (current state, future state, root cause) with **NEPQ consequence questions** (Jeremy Miner) | "Walk me through what happens from a new lead to a booked meeting." / "What happens if the new reps ramp on that process?" / "If this was fixed by March, what would be different?" |
| Summing up | **Summary label**, then let them name the next step | "So it sounds like the tools are there but nobody has time to keep them fed. What would you like to do?" |
| Price | **Three options, anchored high, then silence** | Partner first, then Growth, then the pilot. Say the number plainly. Stop talking. |
| Closing a bigger deal with one decision-maker | **CLOSER** (Alex Hormozi): Clarify why they're here, Label the problem, Overview what they've tried, Sell the outcome, Explain away concerns, Reinforce the decision | "Is there anything stopping us starting the pilot on the 15th?" |
| "I need to think about it" | **Isolate the concern** | "Of course. Usually that's one of three things: price, timing, or whether it'll actually work. Which is it for you?" |

## 3. Cold email

### The shape

```
subject: 2 to 4 lower-case words about the trigger

Hi {first_name},

[the trigger, one sentence: what changed, and when]

[an honest guess at the problem it causes, one or two sentences]

[what we do about it, in their words, plus one receipt if it fits]

[one question that is easy to say no to]

--
Alex
n.abl, AI for B2B sales teams
How we found you and what we keep: nabl.agency/privacy
If this isn't relevant, say so and I won't email again.
```

- **50 to 90 words** above the line. Plain text. No links, images or
  attachments in the first two emails.
- **The subject looks internal**: "your two sdr roles", "new head of sales",
  "after the raise". Never a pitch, never title case, never "re:".
- **Written to be read on a phone**, at about the reading age of a
  twelve-year-old. That isn't dumbing down. It's how busy people read.

### Three emails, then stop

| Step | Day | Job | Example (B2B SaaS, hiring SDRs) |
|---|---|---|---|
| 1 | 1 | Trigger, problem guess, one ask | below |
| 2 | 7 | A different angle on the same problem, still one question | "Hi Sam, one thing I see a lot at seed stage: the CRM is only as good as the last Friday someone cleaned it. Is that you, or have you got it nailed?" |
| 3 | 14 | Close the loop. No question needed | "Hi Sam, I'll leave it here. If ramping the new reps ever comes up, reply 'later' and I'll check back in the new year." |

Between them, by hand: on day 3, view and follow them on LinkedIn from Alex's
own account (no pitch); on day 4, one call if the number is screened. A reply,
an objection or a closed deal stops the sequence at once.

### First emails, one per niche

These pass the linter as written.

**B2B SaaS, hiring SDRs.** subject: *your two sdr roles*

> Hi Sam,
>
> You're hiring two SDRs at Flowly, and both adverts ask them to keep the CRM
> up to date from day one.
>
> Until they start, that probably lands on you. For context, I spent the
> last two years at HPE building AI for their enterprise sales teams. The
> research and CRM updates are where I'd start for a team your size.
>
> Is that a job you'd hand over yet, or too early?

**IT services or MSP, hiring a BDM.** subject: *the new bdm role*

> Hi Priya,
>
> When the new BDM at Northgate wins a deal, who builds the quote and the
> proposal?
>
> I ask because a first draft of the quote from the call notes, ready for
> someone to check, is where I'd start. Bit of background: two years at HPE
> building AI for the enterprise sales side, and now I work with smaller
> firms.

**Tech recruitment, new specialism.** subject: *the new data desk*

> Hi Tom,
>
> Your new data and AI desk went live this month.
>
> Who writes up the screening calls for it, the consultants or you?
>
> I ask because I'd have those write-ups drafted from the call and in your
> CRM before the next one. Before going out on my own I spent two years
> building AI for HPE's sales teams.

**B2B agency, launching outbound.** subject: *your outbound service*

> Hi Jess,
>
> Your new outbound service promises clients a personal first line for every
> prospect.
>
> My guess is the research behind those lines falls on whoever's least busy.
> Before going out on my own I spent two years building AI for HPE's
> enterprise sales teams. Here I'd have that first pass done before your
> team picks up the list.
>
> Is that a job you'd hand over, or one that has to stay in-house?

### Never in a message

The linter refuses these, and it is right to:

- em dashes, exclamation marks, emojis, bold;
- "I hope", "I came across", "I noticed", "reaching out", "quick question",
  "just following up", "touch base", "circle back", "I wanted to", "I'd love to";
- "leverage", "streamline", "seamless", "game-changer", "unlock", "elevate",
  "empower", "robust", "cutting-edge", "revolutionise", "supercharge", "delve",
  "landscape", "in today's fast-paced";
- "not just X but Y", "it's not X, it's Y";
- three adjectives in a row;
- more than one question;
- a number about them that we can't point to a source for.

**Avoided on purpose, though the data likes them:** fake familiarity ("How have
you been?" to a stranger, "Heard the name tossed around?") and fake urgency.
Gong's numbers favour the first two, but to a British buyer they read as a
trick, and the first impression is the only one we get.

## 4. Cold calls

Call blocks: Tuesday to Thursday, 10:00 to 11:30 and 16:00 to 17:00. Every
number is screened against TPS and CTPS first (the CRM's phone panel).

**Opener (honest permission):**
"Hi Sam, it's Alex from n.abl. This is a cold call, so feel free to hang up, but
can I have 30 seconds to say why I rang, and you tell me if it's worth carrying on?"

**Reason and hook:**
"I saw you're hiring two SDRs. When a team adds its first SDRs, the thing that
usually breaks is reps spending half the afternoon on research and CRM updates
instead of calls. Is that something you're seeing, or not really?"

**If yes:** "What does that look like at the moment?" Then listen. Label what
you hear ("sounds like the tools are there but nobody has time to keep them
fed"). Then: "Would it be unreasonable to grab 20 minutes on Thursday and I'll
show you how we'd take that off them?"

**If no:** "Fair enough. Out of interest, how are you handling it?" If they have
it covered, thank them and leave. That's a good outcome.

**Objections:**

| They say | You say |
|---|---|
| "Send me an email" | "Happy to. So it's not a generic one, what would make it worth opening?" |
| "We're not interested" | "Fair enough. Is that because it's already sorted, or just not a priority right now?" |
| "We use HubSpot's AI already" | "Makes sense, lots of teams do. How much of the CRM updating is it actually doing for the reps today?" |
| "We've been burned by agencies" | "Sounds like it cost you time you didn't get back." (then silence) |
| "How much is it?" | "Depends what we'd take off the team. Usually a fixed setup and a monthly fee. Can I ask two questions so I don't give you a silly number?" |
| "Now's not a good time" | "No problem. Is it the call or the topic that's bad timing?" |

**Voicemail** (once, never twice):
"Hi Sam, it's Alex from n.abl. It's about the two SDR roles. I'll send you a
short email so you can decide if it's worth a chat. No need to call back."

## 5. The discovery call (20 to 30 minutes)

1. **Upfront contract.** Time, purpose, and that "no" is an acceptable outcome.
2. **Current state.** "Walk me through what happens from a new lead to a booked
   meeting. Who does what?" Get their words and their numbers, not ours.
3. **Impact.** "What does that cost you in a week?" "What happens if the new
   reps ramp on it?"
4. **Future state.** "If this was fixed by March, what would be different?"
5. **Root cause.** "Why hasn't it been fixed already?" The answer is usually
   time or trust, and both are things we can answer.
6. **Summary label.** "So it sounds like…" until they say "exactly".
7. **Let them name the next step.** "What would you like to do?"
8. **If they want to go ahead,** price it (section 6) and book the next step in
   the diary before you hang up.

Talk less than half the time. If you notice you've been talking for a minute,
ask a question.

## 6. Price and close

- **Three options, highest first**: Partner, Growth, then a paid pilot with
  written success criteria. The prices are set in `business/12-pricing/` before
  the first discovery call.
- **Say the number and stop talking.**
- **Close with a no-oriented question**: "Is there anything stopping us
  starting on the 15th?"
- **"I need to think about it"**: isolate it. "Usually that's price, timing, or
  whether it'll actually work. Which is it for you?" Then deal with that one
  thing.
- **The takeaway** is allowed and honest: "We might not be the right fit if the
  CRM itself is the problem. Is it?"

## 7. Practice

Before the first call block, Alex runs the opener and every objection in
section 4 out loud, daily, for a week. The voice-agent demo can play the
prospect.

## 8. What to measure

- Replies per 100 first emails, and positive replies per 100, by niche, trigger
  and variant.
- Conversations and meetings per 100 dials.
- Meetings that turn into proposals, and proposals that close.

Start at 50 emails and 50 dials a week. Change one thing at a time, and write
down what changed and what happened in section 9.

## 9. Record of what we learned

*Empty until the first 50 sends. Each entry: date, what was tested, the numbers,
what we changed.*
