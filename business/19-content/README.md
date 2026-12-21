# Content engine

```
Status:   phase 1 built on claude/dreamy-goldberg-8adcbv (16 December 2026): the database,
          the agents, the content-engine function and the Content tab in /crm. Not applied to
          the live project or deployed yet (section 8); phases 2 to 7 planned below
Owner:    Alex
Brief:    "n.abl — AI Content Automation Engine, master implementation brief" (16 December)
Takes:    Session A's content engine in ../PLAN-2026-12.md (A4, A5); A1 to A3 (site tracking,
          /go links, views) become phase 5 here
```

The aim is a content department, not a caption generator. Alex gives the
direction, records the videos and approves what goes out. The system does the
research, strategy, writing, design, editing, publishing and analysis, and
learns from what happened.

This file is the audit, the architecture and the plan. The researched facts
about outside services (free allowances, API access, terms) are in
[`services-and-apis.md`](services-and-apis.md), with sources. The brand memory
the engine starts from is [`brand-memory.json`](brand-memory.json).

---

## 1. Audit: what already exists

| Area | What is there | For the content engine |
|---|---|---|
| Front end | React 18 and Vite, one app: the site, `/portal`, `/team`, `/crm`. Shared parts in `src/components/ui/` (`EdgeCard`, `Field`, `Badge`, `SplitView`, `RecordBar`, `SectionTabs`, `Sheet`) | **Reuse.** The engine is a **Content** view in the CRM, built like `LeadGen.jsx` |
| Design | `src/styles/tokens.css` (espresso ground, cream type, amber, ember and ice, Manjari), checked by `scripts/check-css-tokens.mjs` | **Reuse.** The Content view and the rendered visuals use the same tokens |
| Back end | Supabase project `rrkcoqopcqtowbyismcq`: Postgres with RLS, Edge Functions (Deno), Storage, `pg_cron` and `pg_net`, Vault | **Reuse.** No new server for phases 1 and 2 |
| Auth | Supabase Auth for the team (`teamClient()`); the client portal uses access keys, not accounts, so `authenticated` means a team member | **Reuse.** Team-only, as the CRM is |
| AI | Gemini through Edge Functions: `lead-prospector`, `outreach-writer`, `research-lead`, `portal-assistant`, `summarise-transcript`. A model registry (`outreach_model`: a chain per role, daily allowance, pacing), a per-model daily ledger that learns the real limit from a 429 (`outreach_model_usage`, `outreach_model_budget`, `outreach_record_call`), prompts kept in the database | **Reuse the ledger** (Gemini's free allowance is per project, so outreach and content must count against one ledger). **Extend** to more than one provider and to cost per task |
| Agents | Lead gen's agents argue in rounds and keep transcripts; a strategist and a writer for outreach; work queued in tables and woken by `pg_cron` every five minutes with a secret from Vault | **Reuse the pattern**: a queue in the database, an Edge Function that works it, state that survives a failed call |
| Writing checks | `guards.mjs`: banned phrases, evidence rules. On `crm-refurb` (not merged yet): `aiTells()` and `lintEmail()`, written to be shared with the content drafter | **Extend.** The content checks hold posts to the same list, plus claims, platform limits and originality. They should share one list once `crm-refurb` merges |
| Compliance | `marketing_consent`, `marketing_suppression`, `marketing_sends` with the send gate and monthly ceiling | **Reuse** for any future outreach integration (email, WhatsApp). Social posts are not direct marketing to a person, so the gate does not apply to them |
| Analytics | `site_events` (closed list of events: CTAs, the discovery form, section depth), `src/lib/analytics.js`. No UTMs, no link tracking | **Extend** in phase 5 (UTMs, `/go/<slug>` links, form funnel) |
| Storage | Private buckets with signed URLs (`signedUrl()`) | **Reuse** for images and carousels. Video needs more room than the free 1 GB (phase 3) |
| Deployment | Site: Cloudflare Worker with static assets (`worker/index.ts`, `wrangler.jsonc`). Functions: Supabase. The demo server: Oracle Always Free (being set up) | Phases 1, 2, 4 and 5 need nothing new. Phase 3 needs a media worker (FFmpeg, transcription) |
| Brand | `business/01-positioning`, `business/02-brand` (guidelines revised 25 November) | **Reuse** as the seed of the brand memory |

What needs building from scratch: the content data model and its lifecycle,
the orchestrator, brand memory with retrieval, the strategy, messaging and
quality agents, the methodology library, the originality and claims checks,
the Content view; later the visual renderer, the video pipeline, publishing
and the content funnel.

---

## 2. Things to decide or know before going further

1. **The brief's look is the retired one.** The brief asks for black `#0A0A0A`
   and electric lime `#B8FF00`, ultra-minimal and brutalist. The brand
   guidelines (revised 25 November) replaced exactly that with espresso,
   cream, ember, amber and ice in Manjari, and say not to bring lime or pure
   black back. The brief also says not to redesign without permission, so the
   engine uses the **current** guidelines. Changing it back is one edit to the
   brand memory's visual identity.
2. **Services.** The brief lists custom software, Microsoft 365, Power Platform
   and Salesforce. The repositioning of 29 September made n.abl an AI
   implementation business, removed custom software and training as services,
   and kept automation, data and analytics, and web as other services. The
   brand memory follows the September record and marks custom software as not
   offered, so the claims check flags it. Confirm or correct it in the
   Content view's Brand tab.
3. **Gemini's terms for UK users.** Google's current Gemini API terms
   (effective 23 March 2026) say: "You may use only Paid Services when making
   API Clients available to users in the European Economic Area, Switzerland,
   or the United Kingdom." The content engine is used by the team, so the
   free tier is fine for it. But the prospect demos (the receptionist and the
   CRM demo) put Gemini in front of UK prospects, and the future customer
   version of this engine would too: both need the paid tier, which reverses
   the October decision to run demos on the free tier. **The public website
   assistant is in the same position:** `business/03-website/assistant-knowledge.md`
   says it runs on Gemini's free tier, and it answers anyone who visits the
   site, including people in the UK.
4. **A second Gemini project for more free quota.** The outreach system runs
   a second Google project's key as "a second pool". Google's APIs terms say
   you "will not attempt to circumvent" documented limits, and the limits are
   per project. The content engine uses one project, shares its ledger with
   outreach and keeps a reserve for outreach. The outreach setup is yours to
   review.
5. **Free-tier data.** For UK users Google applies its paid data terms to the
   free tier too: prompts are not used to improve its products. Even so, the
   engine sends only n.abl's own material and public sources to models: no
   client or lead data (section 6).
6. **The brief's positioning is older than the site's.** The brief leads with
   "We make your business work smarter" and the pillars Innovation,
   Automation, Optimisation. The site (December) leads with "Close deals, not
   tabs" and "AI for B2B start-up sales teams". The brand memory follows the
   site and keeps the brief's line and pillars as a sign-off or strapline
   (`pos.promise`), never as the structure of a post. Change it in the Brand
   memory page if that is the wrong way round.

---

## 3. Architecture

Modules with one job each, a deterministic orchestrator, and AI only where
judgement or writing is needed.

```
             Content view in /crm (team only)
                         |
          RPCs (rules in the database) and the content-engine function
                         |
   +---------------------+----------------------------------------------+
   |  ORCHESTRATOR: content_task queue + lifecycle rules + pg_cron tick  |
   +---------------------------------------------------------------------+
     strategy     research     messaging     quality     (phase 2) visual
     ideas,       given        posts per     checks,     (phase 3) video
     briefs,      facts vs     platform,     critique,   (phase 4) distribution
     calendar     opinions     scripts       one revise  (phase 5) analytics
   +---------------------------------------------------------------------+
   | brand memory (facts, retrieved per task) | content history | ledger  |
   | provider layer: Gemini, Claude, OpenAI, xAI, any OpenAI-compatible   |
   +---------------------------------------------------------------------+
```

- **The orchestrator is ordinary code.** An item's lifecycle state says what
  happens next; each step is a task row (`queued`, `running`, `done`,
  `failed`) with attempts and a retry time. The function's tick claims due
  tasks with `skip locked`, so two ticks never take the same one. A failed
  task keeps its error and the item shows it; "Try again" requeues it.
- **Agents are prompt builders and validators**, not free-running loops. Each
  gets only the brand facts its task needs (retrieved by kind and by
  relevance to the topic, within a word budget), returns JSON against a
  schema, and is checked by code before anything is stored.
- **Deterministic where it can be:** lifecycle rules, scheduling, the claims
  check, the voice check, platform limits, originality scoring and cost
  sums are code. The model writes, judges and explains.
- **One provider interface.** A role (`strategy`, `research`, `messaging`,
  `quality`) has a chain of models in `content_model`: provider, model,
  price per million tokens, daily allowance, pacing. The chain falls through
  on a quota, an outage or a bad answer, and every call is logged with
  tokens, time and estimated cost. A provider without a key is skipped, so
  adding Claude or OpenAI later is a row and a secret, not code.
- **Human approval is enforced in the database.** A trigger refuses a state
  change that did not come through `content_transition()`, which allows only
  the moves in `content_move` (the same table as `MOVES` in `lifecycle.mjs`,
  and a test keeps them equal). `content_transition()` itself refuses
  `approved` and `scheduled` unless it is called from `content_approve()`,
  `content_schedule()`, `content_unschedule()` or `content_edit_version()`,
  which set a flag for the length of the call: the engine holds the service
  role and still cannot approve or schedule its own work, even by calling
  `content_transition()` directly. Approval refuses a version that is
  unchecked or has a blocking finding (an unsupported claim, a guarantee, a
  banned term, a platform limit broken).
- **A person's edit is checked, never rewritten.** An edit is a new version
  by `person`; it goes back through the checks and returns to the person as
  written, with any finding shown. Only the agents' own drafts are revised
  automatically (at most twice: once for what the checks blocked, once for
  the editor's critique).

### The lifecycle

```
idea → research → brief → draft → quality_check → awaiting_approval → approved
     → scheduled → published → analytics → archived
```

Any state can go to `failed` (with the reason and the step to retry) and
`archived`. `awaiting_approval` can go back to `draft` with notes ("request
changes"). Nothing reaches `approved` without a person, and in phase 4
nothing is published that is not `approved`.

### Messaging, not templates

- **A methodology library** (AIDA, PAS, BAB, FAB, Jobs to be Done,
  StoryBrand, SPIN, Challenger, consultative, value-based, objection
  handling, social proof, loss aversion, specificity, narrative): what each
  is for, its moves, and when it is wrong. Code shortlists the ones that fit
  the objective, format and platform and were not used recently; the
  strategy agent picks one and says why.
- **Every brief answers the brief's questions:** who, what they already know,
  the problem, why they would care, the value, what makes it credible
  (approved claims only), objections, what they should think, feel or do, and
  whether there is a call to action at all.
- **Originality is measured, not asked for.** Against the history of drafts
  and published pieces: the opening, the main argument (five-word shingles),
  the call to action, the hook type and the shape of the piece. Repeats are
  named ("opens like the 3 December post") and the writer is told what to
  avoid before it writes.

### Where things will run

| Phase | Runs on | Why |
|---|---|---|
| 1 writing, 2 visuals | Supabase (functions, Postgres, Storage); slides rendered in the browser from a spec | Already there, free, team auth built in |
| 3 video | A media worker on the Oracle server (FFmpeg, whisper.cpp, PySceneDetect) polling the same queue | Edge functions cannot run FFmpeg or take long jobs; the Oracle server is free |
| 4 publishing | The content-engine function plus a publisher module per channel | Tokens stay server-side |
| 5 analytics | `site_events`, a `/go/<slug>` route in the Worker, platform metrics pulled on a schedule | Mostly already there |

---

## 4. Decisions (and the trade-offs)

- **D1. Inside the existing CRM and Supabase, not a separate app.** Same
  login, same design, same backups. The cost: Edge Functions are short-lived
  (about 150 seconds of wall time, 2 seconds of CPU), so long work is split
  into queued steps.
- **D2. A queue in Postgres, not n8n or a workflow service.** The lead-gen
  agents already work this way and it is tested. n8n stays an option for
  glue later; it would add a server to keep alive for little gain now.
- **D3. Gemini first, on one project, sharing outreach's ledger.** Free for
  internal use, and the ledger stops the two systems overspending each
  other. Content keeps 40% of each model's day for outreach (a setting).
  Claude, OpenAI and xAI adapters are built and switched on by adding a key.
- **D4. Retrieval by kind and full-text relevance, no embeddings yet.**
  Brand memory is a few hundred short facts. Postgres full-text search is
  free and explainable; embeddings (pgvector) can come when the history is
  large enough to need them.
- **D5. Programmatic visuals, generated images only where they add
  something** (phase 2). Slide text, numbers and layout are rendered from a
  spec with the brand's fonts and colours, so spelling and alignment are
  exact. Image models make backgrounds and illustrations.
- **D6. Video is assembled by code from an edit decision list** (phase 3):
  the model proposes cuts and overlays as data, FFmpeg renders them. Remotion
  is free only for companies of three or fewer people (version 4), and its
  version 5 counts founders and contractors; Motion Canvas (MIT) or plain
  FFmpeg with rendered frames avoid the licence question.
- **D7. Buffer's API first for publishing** (phase 4), direct APIs where
  Buffer falls short. Buffer opened a public API in May 2026 on every plan
  including the free one (three channels), which saves building and
  passing an app review for each network. LinkedIn company pages and
  analytics need LinkedIn's own approval either way.
- **D8. Research reads the pages a person gives it, not Google Search.** Up to
  three web addresses per piece, fetched by `page.mjs`: http or https on the
  standard ports only, no private or internal addresses (checked again at
  every redirect, at most three), web pages and plain text only, 1.5 MB at
  most, cut to 15,000 characters. A figure counts as verified only if its
  quote is found word for word in a page the engine read; anything else the
  model knows is background, and the claims check refuses a number from it.
  Grounding with Google Search would return the model's summary with links,
  not the words, so a figure could not be checked against its source. The
  cost: the researcher knows only what it is given. Search can come later
  as a way to *suggest* pages for a person to choose. The page text is
  passed to the model as material, with an instruction to ignore anything in
  it that reads as an instruction. Limit: the address check is on the name
  as written and on literal IP addresses; it does not resolve the name
  first, so a public name pointing at a private address is not caught
  (DNS rebinding). Supabase's own network is the remaining barrier.
- **D9. The engine never takes the first step.** Ideas from the strategist
  arrive as ideas; nothing is researched or written until a person presses
  Develop (the database refuses `content_develop()` to the engine). This
  keeps model use, and the drafts waiting for review, to what someone chose.

---

## 5. Database

**Phase 1:** `supabase/migrations/202612161200_content_engine.sql` (the schema,
the rules and the scheduled run) and `202612162208_content_brand_21ef1348.sql`
(the starting brand memory: 84 facts and 6 pillars, written by
`npm run content:brand` from `brand-memory.json`; the suffix is the file's
hash, and `npm run test:content` fails if the JSON changed without a new
migration). Running the brand migration again updates only the facts nobody
has edited.

| Table | Holds |
|---|---|
| `content_brand` | A brand: name, profile (positioning, look, voice summary). Every other table has `brand_id`, the path to many brands |
| `content_brand_fact` | Brand memory, one fact a row: kind (positioning, service, not offered, audience, tone, example, visual, claim, objection, term to use, term to avoid, call to action, campaign), text, tags, evidence, status. Full-text indexed |
| `content_pillar` | The six pillars, their purpose, topics and target share of the calendar |
| `content_campaign` | Campaigns: goal, dates, pillar |
| `content_item` | One piece of content: a short code (`c0001`, for UTMs later), topic, pillar, format, platforms, objective, lifecycle state, brief, research notes, the sources a person gave, failure and the step to retry |
| `content_move` | The allowed moves between states; the guard refuses any other |
| `content_version` | Every draft and edit, per platform: text, structure (sections with on-screen text and B-roll for a script, slides for a carousel), author (an agent or a person), check results, the editor's review, fingerprint for originality. An edit is a new row; the old one is kept |
| `content_source` | Research sources: URL, publisher, date, the claim it supports, fact or opinion |
| `content_task` | The orchestrator's queue |
| `content_model` | Model chains per role, price per million tokens, allowances. Gemini rows are copied from outreach's registry, so both systems name the same models |
| `content_model_usage` | Each model's calls, tokens and cost per day for the engine's own models; Gemini allowances are counted in outreach's ledger (`outreach_model_usage`), which both share |
| `content_agent_run` | Every model call: agent, provider, model, tokens, estimated cost, time, outcome |
| `content_approval` | Every approve, reject and request for changes, with who and why |
| `content_audit` | Who did what, when, to which item (people and agents) |
| `content_setting` | Engine settings (the outreach reserve, platforms, cadence) |

**Later:** `content_asset` and `content_render` (phase 2), `content_video`
and `content_edit` (phase 3), `content_account`, `content_post` and
`content_publish_attempt` with tokens in Vault (phase 4), `content_link`,
`content_link_click`, `content_metric`, `content_conversion` and
`content_experiment` (phases 5 and 6).

RLS is on for every table. The team reads; writes that change state go
through functions that check the rules. The function writes agent output
with the service role, through `content_add_versions()` (engine only), never
by updating a state. Anonymous users have no access, and the helper
functions are not callable by them either.

---

## 6. Security and compliance

- **Keys** live only as Edge Function secrets. The model registry names a
  secret and a check limits which names it may hold. No key reaches the
  browser, a prompt or a log.
- **What goes to models:** brand facts, public sources and drafts. Never
  lead, client or contact data. The engine has no access to the CRM's sales
  tables.
- **Claims:** a number, a result or a guarantee must match an approved claim
  with evidence, or a recorded source, or the version cannot be approved.
  Client results that are not verified, testimonials and case studies cannot
  be generated: there is no fact kind that would let them through.
- **Approval and audit:** every change of state, decision and agent run is
  recorded with who or which agent did it.
- **Phase 4:** social accounts connect by OAuth (or a Buffer key); no
  passwords. Tokens go into Vault, encrypted, and are read only by the
  publishing step. Disconnecting deletes them.
- **UK GDPR and PECR:** posts to the public are not direct marketing to a
  person, so PECR's consent rules do not apply to them. Anything that
  messages a person (email, WhatsApp) must go through the existing consent,
  suppression and send gate. LinkedIn is never scraped.
- **Before customers use it (phase 7):** n.abl becomes a processor for their
  content; a data processing agreement, the list of subprocessors (model
  providers, Buffer), paid tiers only (Gemini's terms above), and a separate
  brand per customer with RLS by brand.

---

## 7. The plan

| Phase | What | State |
|---|---|---|
| 0 | Audit, architecture, this plan | Done |
| 1 | Brand memory, strategy (ideas, briefs, calendar balance), messaging (posts per platform, recording scripts), originality and claims checks, approvals, the Content view, cost per task | **Built; waits for the migration and the function to go live** |
| 2 | Visual production: slide and graphic templates rendered from specs (PNG and PDF), carousel workflow, image generation for backgrounds, simple animated explainers | Next |
| 3 | Video: upload, transcript, cuts, captions, reframing, platform exports, review | Needs the media worker |
| 4 | Distribution: Buffer, then direct APIs, scheduling, status, retries | **Built for text posts** (LinkedIn as Alex, Facebook page, Threads, Bluesky directly; X and the LinkedIn page through Buffer; the rest by hand); waits for the migration, the function and each account's token |
| 5 | Analytics: UTMs, `/go` links, the funnel, platform metrics, bottlenecks | **Built**: `/go/` links, post numbers (read from Bluesky, Threads, Facebook and Buffer, typed in for the rest), outreach and engagement figures on Reports |
| 6 | Learning: findings into briefs, experiments on hooks, formats and calls to action | **Started**: the test planner tries 15 styles on every platform and then makes more of what wins; findings into briefs comes once there is data |
| 7 | Many brands: brand per customer, their own models and keys, their own accounts and analytics | Paths kept open from phase 1 |

### Phase 1, as built

- **Brand tab:** brand memory as editable facts, pillars with target shares,
  approved claims with their evidence.
- **Ideas:** the strategy agent suggests ideas for the pillars furthest
  behind their target share, avoiding topics used in the last 60 days. Ideas
  can also be typed in.
- **Develop:** research (reading the pages a person gave, D8; sources and
  verified quotes stored), then a brief, then a draft for each chosen
  platform or a recording script, then the checks and the editor's critique,
  then at most two automatic revisions, then **Awaiting approval**.
- **Review:** each version with its checks (claims, voice, platform limits,
  originality); edit, re-check, approve, reject or ask for changes;
  copy the text; mark as published with its link (until phase 4 publishes).
- **Usage:** every model call, its tokens and estimated cost, by agent and
  day; the model chains and what is left of each allowance; the share of
  Gemini's day kept for outreach, the cap for paid models (0 keeps them off),
  publishing days and platforms.
- **Calendar:** four weeks from this Monday: suggested days on the
  publishing days, scheduled and published pieces on their own day.

**Where it lives:** `supabase/functions/content-engine/` (pure modules:
`lifecycle`, `platforms`, `methods`, `brand`, `checks`, `schema`,
`providers`, `agents`, `orchestrator`, `runner`, `page`; `index.ts` is the
Deno function that gives them the database and the network),
`src/components/ContentView.jsx` and `src/styles/content.css` (the Content
tab), the two migrations above.

**Tests:** `npm run test:content` (the engine's 144 checks with fake models
and a fake database, and the brand migration is current),
`npm run test:content-schema` (140 checks against the migrations in a real
Postgres: the approval gate, who can do what, the moves, the allowances),
and the Content section of `npm run test:ui` (44 checks in a browser against
`scripts/mock-content.mjs`, plus the phone layout).

### Testing wide, posting and tracking, as built

The aim is to find out which kinds of piece work on which network before
settling on any, so the engine starts wide.

- **Styles:** 15 kinds of piece (how-to, myth and fact, common mistake,
  teardown, before and after, checklist, one quick tip, strong opinion,
  story, behind the scenes, question to the audience, plain-English
  explainer, a question we get, show it working, relatable moment), each
  with the formats it suits. The list is in `styles.mjs` and the
  `content_style` table, and a test checks the two match. The team can take
  a style out of the test.
- **The test planner** (`experiments.mjs`, plain arithmetic, no model):
  until every style has had 3 posts on a platform, it fills the emptiest
  cells first. After that it mostly makes more of what is winning, and
  keeps one pick in four for the least-tested cells, so a style that had
  bad luck early gets another go. Numbers are compared within a platform,
  never across, and a post is judged once it is 3 days old.
- **Tests page:** every style on every platform with a verdict in words
  (untried, too early, double down, promising, average, weak), what was
  posted, and a form to type in a post's numbers where the network doesn't
  give them. Engagement weights a comment or share above a like, and a click
  to the site above both; the weights are shown on the page.
- **Posting:** a piece reaches a network only after a person approved and
  scheduled it. The engine's five-minute run then sends what is due, one at
  a time, and records the network's id and link, or why it failed. A post
  left half-sent goes to a person rather than risk posting twice.
  Carousels, videos, and anything for Instagram, TikTok or YouTube go out
  by hand until phases 2 and 3 make the files.
- **Accounts page:** for each platform, how it is posted (straight to the
  network, through Buffer, or by hand) and the steps to connect it. A token
  is stored in Vault, readable only by the engine; no table holds one and
  no password is ever asked for. LinkedIn's tokens last 60 days; enter the
  expiry date with the token and the page shows it. Since 20 December most
  networks connect with their own sign-in instead (see "Connecting
  accounts", below); a pasted token is still offered under "Other ways".
- **Tracked links:** each piece gets a short link per platform,
  `nabl.agency/go/<slug>`, which the site's Worker sends on with the utm
  tags added. A click is counted with its time, the site it came from and a
  country; no IP address and no cookie (the privacy page says so). An
  enquiry that arrives after the click is traced back to the piece.
- **Reports:** outreach (messages sent by way, replies, meetings, stops)
  and engagement (enquiries by tier and route, those from our own posts,
  clicks and numbers per post), each against the 30 days before.

**Where it lives:** `supabase/migrations/202612191300_content_distribution.sql`,
the engine's `styles`, `experiments`, `publish` and `posting` modules,
`worker/index.ts` (`/go/`), `src/lib/engagement.js` and
`src/components/crm/Engagement.jsx` (Reports).

**LinkedIn messages to people** are not content and are not automated:
see `business/07-crm/linkedin-messaging-assessment-2026-12.md`. LinkedIn is
never scraped.

### Two brands, as built (20 December)

Alex asked for two sets of accounts: n.abl's own, faceless, and Alex's own,
on camera.

- **n.abl** (`brand-memory.json`): posts as "we", and nobody appears on
  camera. Videos are screen recordings, text on screen or motion graphics
  with a voiceover; carousels and posts use graphics and screenshots.
- **Alex** (`brand-memory-alex.json`): Alex's own accounts. Posts as "I",
  organic, with Alex on camera, real photos and photo slideshows. It builds
  on n.abl's memory: what n.abl does and does not do, the approved claims,
  the rules and the words. So a post on Alex's account is held to the same
  evidence. n.abl's visual facts and campaigns stay with n.abl. It has six
  pillars of its own.
- **The switch** at the top of the Content tab: each brand has its own
  pieces, pillars, ideas, test and accounts. The address carries
  `?brand=alex`, so a reload stays on the same brand.
- **Every agent is told who is on camera.** A brief for n.abl cannot ask
  for a talking head. A carousel is graphics on n.abl and a photo slideshow
  on Alex's, with each slide saying which photo to take.
- **The test planner** uses the platforms a brand has accounts on, once it
  has any.

### Connecting accounts, as built (20 December)

Each account connects with its network's own sign-in. Press **Connect** on
Content, Accounts, sign in on the network's own page as the account you
mean, agree, and you come back to the CRM connected. No password comes to
the CRM. The token goes straight into Vault, and the page never sees it.
**Disconnect** overwrites it. The `content-connect` function does this
(`supabase/functions/content-connect/`):

- **Sign-in check:** each sign-in carries a random state. Only its hash is
  kept, it can be used once, and it lasts fifteen minutes.
- **Token swap:** the network's code is swapped for tokens on the server.
  The app's secret never reaches the browser.
- **Refresh:** a daily run at 04:17 UTC refreshes the tokens that need it.
  A token that won't refresh shows **Reconnect** on its account.
- **When a sign-in fails:** the address the CRM comes back to carries only
  a code (`connect_error=cancelled`, `failed` and so on) and the platform.
  The CRM says each code in its own words, because anyone can send a link
  to the CRM with words of their own in it. The reason, which can hold the
  network's own words, is kept on the account (`connect_note`) and shown on
  its card as "Last Connect, …". Only `content-connect` can write it, and
  the next successful Connect or a Disconnect clears it.

| Network | Connect button | How long it lasts | Notes |
|---|---|---|---|
| LinkedIn (your profile) | Yes | 60 days, then press Reconnect: self-serve apps get no refresh | Needs the products "Sign In with LinkedIn using OpenID Connect" and "Share on LinkedIn" |
| Instagram | Yes | 60 days, refreshed by the daily run | A professional (creator or business) account. Each Connect signs in one account, so n.abl's and yours are separate |
| Facebook page | Yes | A page token doesn't expire | Tick the page when Facebook asks. With several pages, put the page's id in first |
| Threads | Yes | 60 days, refreshed | |
| TikTok | Yes | Refreshed; the refresh token lasts a year | Posts privately until TikTok audits the app |
| YouTube | Yes | Refreshed | Uploads privately until Google audits the project. While Google's consent screen is in Testing, a refresh token lasts 7 days |
| Bluesky | No: an app password | Until revoked | Bluesky has no sign-in for apps like this one |
| X | No: through Buffer | | X charges for its API |
| LinkedIn page (n.abl's) | Yes, through its own LinkedIn app | 60 days, then press Reconnect (refreshed instead if LinkedIn gives the app a refresh token) | A second, new app with only the Community Management API, which LinkedIn reviews first. Sign in as yourself, as one of the page's admins. With several pages, put the page's id in first |

**Once per network:** make a developer app, register this redirect address
with it, and put its id and secret in as function secrets:

    https://rrkcoqopcqtowbyismcq.supabase.co/functions/v1/content-connect/callback

| Network | Function secrets | Where the app is made |
|---|---|---|
| LinkedIn | `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` | linkedin.com/developers |
| LinkedIn page | `LINKEDIN_PAGE_CLIENT_ID`, `LINKEDIN_PAGE_CLIENT_SECRET` | linkedin.com/developers: a second, new app tied to n.abl's page, with only the Community Management API. LinkedIn says to "only request Community Management API Development tier access with new developer applications that don't have access to other API products". The development tier allows 500 calls a day for the app and 100 per member, plenty for posting; it lasts twelve months, and the standard tier needs a screencast |
| Instagram | `INSTAGRAM_APP_ID`, `INSTAGRAM_APP_SECRET` | A Meta app with "Instagram API with Instagram Login" (the Instagram app id and secret, not the Meta app's) |
| Facebook page | `META_APP_ID`, `META_APP_SECRET` | The same Meta app, with Facebook Login |
| Threads | `THREADS_APP_ID`, `THREADS_APP_SECRET` | The Meta app's Threads use case (its own id and secret) |
| TikTok | `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` | developers.tiktok.com, Login Kit and Content Posting API |
| YouTube | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google Cloud: a web OAuth client, with the YouTube Data API on |

Two secrets are optional:

- **`META_GRAPH_VERSION`:** the default is `v27.0`. A Meta app can only call
  versions current when it was made, or later.
- **`META_LOGIN_CONFIG_ID`:** a "Facebook Login for Business" configuration,
  used in place of the scope list. Use it if Facebook's dialog refuses the
  scopes. Meta's Pages getting-started page names a
  `pages_manage_read_engagement` that its permissions reference does not
  list. The button asks for `pages_show_list`, `pages_manage_posts` and
  `pages_read_engagement`, as the reference has them.

A network without its pair shows "not set up yet" and names the two
secrets.

**One app serves both brands.** An app is per network, not per account:
connecting n.abl's Instagram and then yours is two Connects on the same
app, each signed in as a different account. If the network signs you in as
the wrong one, switch account on its page first.

**Development mode:** while an app is in development or testing mode, only
accounts with a role on it can connect. Add your own accounts as testers:
Meta's app roles, TikTok's sandbox, Google's test users.
`CONNECT-APPS-PROMPT.md` is a prompt for Claude in Chrome that makes the apps
with you. It never reads or types a secret: you copy each one into Supabase
yourself.

### Articles, as built (20 December)

Alex asked for articles: the whole piece on nabl.agency, and a teaser with a
link on LinkedIn and the other networks.

- **The page:** an article goes up at `nabl.agency/insights/<slug>`. The
  three latest are on the home page, between the services and the contact
  form, and `/insights` lists them all. The Worker puts the article into
  the site's own page before it is sent, with its title, description, card
  and search data, so a link preview and a search engine read it without
  running the site. Only the published words are ever read, with the public
  key. An address that is not an article is a 404, kept out of search.
- **Website is a platform of its own** (`website`, "Website (nabl.agency)").
  An article always has it first, and nothing else can have it. Nobody
  picks it and it needs no account: the engine puts the page up itself.
- **The writer** drafts the article (500 to 1,600 words, a title, a
  standfirst, at least two headings) and then a teaser for each network.
  The site's version is made from the draft without asking the model again.
  Each teaser ends with a reason to read the rest. Instagram and TikTok
  cannot carry a link in a caption, so theirs end "Full article: link in
  bio", and the checks warn if it is missing.
- **Posting:** when the piece falls due, the page goes up first. The teasers
  wait until it is public, and each has a tracked `/go/` link to the page.
  A teaser recorded by hand puts the page up first. A person can take the
  page down, or put it back, on the piece's Posting tab, and the teasers
  still waiting hold back while it is down.
- **Reads:** the Worker counts a page load and the site counts a move to it
  from another page, by day only, with nothing about the reader. Link
  previews and prefetches are counted apart, and a browser that asks not
  to be tracked is not counted at all. A day stops counting at 5,000. The
  test compares articles by their reads.
- **Planning by itself:** the scheduled run asks the strategist for ideas
  when a brand has fewer than three waiting (setting `auto_plan`: at most
  four, once a day). The test plans one article each round
  (`experiment.articles`).

### Acceptance tests from the brief

| Test | Phase |
|---|---|
| 1. Topic to brief, script or post, platform versions, visual concept, a fitting call to action | 1, built (the visual concept is part of the brief; the visual itself is phase 2). Proven with fake models and in the browser; not yet with a real model, as nothing is deployed |
| 2. Carousel | 2 |
| 3. Video | 3 |
| 4. Publishing | 4, built for text posts (proven with fake networks; no real account is connected yet) |
| 5. Analytics | 5, built (proven with test data) |
| 6. End to end | 6 |

---

## 8. Going live

Each step needs Alex's go-ahead. `202612152000_team_only.sql` is applied
(21 December); the content tables use its `is_team()`.

1. **Apply the migrations** to `rrkcoqopcqtowbyismcq`, in order:
   `202612161200_content_engine.sql`,
   `202612162208_content_brand_21ef1348.sql`,
   `202612191200_inbound_intake.sql`,
   `202612191300_content_distribution.sql`,
   `202612201000_linkedin_channel.sql`,
   `202612201830_content_connect.sql`,
   `202612201853_content_brand_alex_27c4d8bd.sql`,
   `202612201854_content_brand_29da01cd.sql`,
   `202612202000_content_articles.sql`,
   `202612210900_site_events_names.sql`, then
   `202612211500_content_own_key_auto_drafts.sql`. What each one does:
   - **content_engine:** creates the `content_` tables and functions, a
     Vault secret for the scheduled run, and a `pg_cron` job that calls the
     function every five minutes, only when a step is due.
   - **content_distribution:** adds styles, accounts, posts, numbers and
     links.
   - **content_connect:** adds the sign-ins under way and the daily token
     refresh.
   - **The two brand files:** load Alex's brand, and n.abl's faceless rules.
   - **content_articles:** adds the article pages, their reads, and the
     scheduled run's own planning.
   - **inbound_intake** and **linkedin_channel** are the CRM's: enquiries
     from the form and hello@ sorted before anyone reads them, and LinkedIn
     as a channel the send gate knows. **site_events_names** lets the site
     record the clicks and sections the database refused.
   - **content_own_key_auto_drafts:** gives the engine model rows on its
     own key (`GEMINI_CONTENT_API_KEY`), used once that secret is set, and
     turns planned ideas into drafts by themselves (`auto_plan.develop`).
     The plan counts every unread piece, so drafts don't pile up.

   They touch nothing outside `content_`, apart from reading outreach's
   model registry and ledger.
2. **Deploy the function** `content-engine` with JWT verification off (it
   checks the caller itself: a signed-in team member, or the scheduled run's
   secret): `node scripts/bundle-edge.mjs content-engine`, then deploy the
   bundle. It uses `GEMINI_CONTENT_API_KEY`, a key from its own Google
   project, once that is set; until then it shares outreach's
   `GEMINI_API_KEY` (`business/KEYS.md` lists every key). For X through
   Buffer it also needs `BUFFER_API_KEY` (a personal key from Buffer's
   settings); `META_GRAPH_VERSION` is optional.
   Then deploy `content-connect` the same way, also with JWT verification
   off: `supabase functions deploy content-connect --no-verify-jwt`. The
   network's sign-in sends the person's browser back to it with no session,
   so it checks every caller itself: a team member's session to start a
   sign-in, the one-use state on the way back, and the scheduled run's
   secret to refresh.
3. **The `/go/` links** go live with the Worker, which Cloudflare deploys
   when the branch is merged into `main`. Until the fourth migration is
   applied, a `/go/` link lands on the home page.
4. **Try it:** in `/crm`, Content, New ideas, add one idea with a source page
   and "Develop it straight away". The piece should reach Waiting for you
   within a few minutes. Models and cost shows each call.
5. **Make the developer apps** (once per network; see "Connecting
   accounts" above, or hand `CONNECT-APPS-PROMPT.md` to Claude in Chrome)
   and put their ids and secrets in as function secrets.
6. **Connect the accounts:** on Content, Accounts, choose n.abl or Alex at
   the top, then press Connect on each network and sign in as that brand's
   account, on n.abl for its LinkedIn page too (sign in as yourself: the
   page's own app lets n.abl post as the page). Bluesky takes an app
   password, and X goes through Buffer. Until an account is connected, its
   posts go out by hand.
7. **Start the test:** approve and schedule the first round the planner
   suggests, on each brand. Verdicts appear once posts are three days old.
