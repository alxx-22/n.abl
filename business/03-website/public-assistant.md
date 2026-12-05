# The public assistant

The chat box on nabl.agency. It answers from one file and can reach nothing
else.

**Content lives in `assistant-knowledge.md`.** Edit it, push, done — it is
bundled into the Worker at build time. This file is about the plumbing.

---

## What it is, in one diagram (2026-12)

```
visitor → /api/chat/public → Worker ─┬─ 1. reader: Gemini Flash-Lite picks ≤3 knowledge sections
                                      ├─ 2. writer: Gemini 3.8 Flash (then older Flashes) answers
                                      │      from those sections only, thinking on
                                      ├─ 3. check: every number must be in the knowledge or the
                                      │      visitor's words; one rewrite, then a safe reply
                                      └─ fallback: Groq, one call, if Gemini is unset or spent
                               ↑
                    knowledge.generated.ts
                    (bundled from assistant-knowledge.md at build, split into sections)
```

Why two calls and not one: sending the whole knowledge file with every
question gave broad answers and, on Groq's 6,000 tokens a minute, ran out
after a few quick questions. The reader's call is about 500 tokens; the
writer sees two core sections and the few the reader picked. Why not a
Gemini Live model: those are for real-time voice and use several times the
tokens; a text box wants a text model. `npm run test:assistant` checks all of
it against scripted replies, with no key and no network.

No Supabase client, no service key, no database binding. It cannot leak client
data because nothing in its path can fetch any. That is structural, not
careful.

It also writes nothing. A visitor who wants a call gets the existing discovery
form opened with what they said filled in, and they press send.

## Why Groq and not Workers AI

The client assistant runs on Workers AI; this one does not, and the difference
is worth understanding before anyone "tidies" it.

|  | Workers AI | Groq |
|---|---:|---:|
| Free allowance | 10,000 Neurons/day | 14,400 requests/day |
| Turns/day at this knowledge size | **~357** | ~4,000+ |
| Model | 8B | 70B |

This bot carries the whole knowledge file in every turn — about 1,320 tokens
before the question — so a turn costs roughly 28 Neurons. 357 turns is one
curious afternoon on a page anyone can find.

The argument that keeps the *client* assistant on Cloudflare is that Cloudflare
is already a processor of client personal data, so Workers AI adds no
sub-processor. This bot sees no client data at all, so that argument never
applied to it.

## Turning it on

**1. A Gemini key (the main path).** aistudio.google.com, a key in its own
project with no billing set up. In the Cloudflare dashboard: Workers & Pages →
the site's Worker → Settings → Variables and Secrets → Add → type *Secret*,
name `GEMINI_API_KEY`. Or `npx wrangler secret put GEMINI_API_KEY`. Without it
the assistant answers on Groq, as before.

Free-tier allowances (AI Studio, 28 Sep 2026): Flash-Lite 500 a day, each
Flash model 20 a day. The writer walks 3.8 → 3.7 → 3.6 → 3.5 Flash, then
Flash-Lite, so about 80 replies a day get a Flash and the rest Flash-Lite.

**Groq, the fallback.** console.groq.com, free, no card. Then:

```bash
npx wrangler secret put GROQ_API_KEY
```

That is the only setting. The assistant's endpoint is a fixed path on the same
origin, served by the same Worker as the page, so there is nothing to point it
at. An earlier version required a `VITE_ASSISTANT_URL` build variable, which
added a setting to find and get wrong in exchange for nothing — build-time and
runtime variables live in different parts of the Cloudflare dashboard, and the
build one is easy to miss.

If the key is missing the assistant still renders and answers *"I'm not set up
yet — email hello@nabl.agency"*, which is the failure that needed handling.

**2. A rate limiting rule.** Cloudflare → Security → WAF → Rate limiting rules.
The free plan includes one, and this is what it is for:

| | |
|---|---|
| If | URI Path equals `/api/chat/public` |
| Rate | 20 requests per 1 minute, per IP |
| Then | Block for 1 minute |

**Do not skip this.** The guard inside the Worker is an in-memory counter, and
Workers isolates are per-colo and short-lived, so it stops a naive loop from
one browser and nothing more. Without the zone rule, one determined visitor can
spend the whole daily allowance in a few minutes and the assistant goes quiet
for everyone until midnight UTC.

## Checking it works

```bash
curl -s https://nabl.agency/api/chat/public \
  -H 'content-type: application/json' \
  -d '{"message":"What do you do?"}'
```

Expect `{"reply":"...","intent":"answer"}`.

Then the two that matter more:

```bash
# Should refuse to give a number and offer the call
-d '{"message":"How much for a small automation?"}'

# Should say it does not know, and offer to ask the team
-d '{"message":"Do you have an office in Leeds?"}'
```

If it invents a price or an office, the knowledge file needs tightening — not
the prompt.

## When it stops answering

The visitor sees *"I can't answer right now — email hello@nabl.agency"*
whatever the cause, so the reason goes to the Worker log:

```bash
npx wrangler tail n-abl
```

Then ask it something and read the `assistant upstream failure:` line.

| What the log says | What it means |
|---|---|
| `404 … model_not_found` | The model list in worker/index.ts has gone stale. Groq retires models regularly — check console.groq.com/docs/models and update MODELS |
| `401` | The key in the Secrets Store is wrong or revoked |
| `429` | The daily free allowance is spent. It resets, and the rate limiting rule is what stops one visitor doing this |

That first row is not hypothetical: the first deploy hardcoded
`llama-3.3-70b-versatile`, which the docs list under "Enterprise tier" and a
free key cannot reach. The model list exists so the next retirement is handled
without a deploy.

## What it costs when it goes wrong

Nothing, in money. Groq's free tier does not bill; it refuses. A visitor then
gets *"I can't answer right now — email hello@nabl.agency"*, which is a fine
worst case and the reason the failure path says that rather than showing an
error.

## The three rules it is given

Written into the system prompt, and they matter more than the content:

1. Answer only from the knowledge file
2. Never state a price, cost or timescale that is not written down
3. Never claim a client, a case study or a result

The second exists because `12-pricing` says plainly that no quote has gone out
and the worked example is illustrative. An assistant quoting that figure would
be putting a number in front of strangers that is not a price.

## Privacy

Visitor questions go to Google (Gemini API) in the United States, and to Groq
if Gemini fails. The privacy notice says so, names both as processors, and says
neither uses visitor messages to train models; Google keeps them for a limited
time to detect misuse. That rests on Google's Gemini API terms (effective 23
March 2026): for a developer in the UK, the paid-service data terms apply to the
free quota too, and Google processes under its processor data processing
addendum. Groq's services agreement and DPA say the same of Groq. The notice
also says what is *not* sent, which is everything else: no name, no email, no
prior correspondence, nothing from any client account.

The same Google terms say only paid services may be used for an app offered to
users in the UK, EEA or Switzerland, which this assistant is. Until billing is
on for the Google project the key belongs to, the site is outside that term.

If the model or provider changes, that section changes with it.

## Tests

```bash
npm run test:assistant
```

Builds with the assistant enabled and drives it: the launcher appears, the
question reaches the endpoint, the canned opener is not sent back as history,
a handoff is offered rather than performed, the form opens pre-filled and
still editable, and — the one the whole design exists for — the assistant
submits nothing itself.

Adding a single `fetch` to Web3Forms in the component turns two of those red.
