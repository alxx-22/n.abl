# 11 — Outreach

> **This folder is internal growth infrastructure. It is not a service.**
>
> Everything here sends n.abl's *own* approaches to businesses on n.abl's own
> shortlist. None of it is sold. Outbound sending, sequencing, reply handling and
> AI SDR systems are **not** customer-facing services, for the reasons in
> `01-positioning/README.md`: no deliverability record, no volume, no proof. The
> compliance machinery described here exists because n.abl must obey it, not
> because it is a product.
>
> If a client asks for outbound sending as part of a build, that is a scope
> question governed by `01-positioning/service-categories.md`, and the compliance
> rules in the master plan §5 apply to their system exactly as they apply to ours.

```
Status:       not started
Owner:        Alex
Next review:  when v3 produces shortlists that are consistently worth reading
Evidence:     none. Nothing in this folder has been built
```

There is no outreach engine. No sender, no scheduler, no reply classifier, no
suppression endpoint, no sending domain, no provider account. Nothing in this
folder describes something that runs.

What exists is one manual path, built long before this plan: the CRM's outreach
tab composes a draft, a human approves it, and approval unlocks a `mailto:`
handoff into the operator's own mail client. That is a person sending an email
with help from a form. It is not v4 and it should not be mistaken for a first
version of v4.

This folder is the plan for building v4. Everything in it is a specification.

Last substantive revision: 2026-08-16.

---

## The two blocks

Neither of these is stylistic. Both are hard.

**1. `07-crm` has no compliance fields.** No `subscriber_type`, no
`lawful_basis`, no `source`, no `source_date`, no `privacy_notice_status`, no
`marketing_status`, no `opt_out`, no suppression table, no `contact_history`. A
sender cannot hard-block an opted-out record when there is no column recording
that anyone opted out. Until that migration is written and applied, the correct
number of automated sends is zero.

**2. `10-lead-sourcing` has not started.** v4 sends what v3 produces. Building
the sender first produces exactly the liability the master plan describes: a
machine that can send 10,000 bad emails. The master plan puts v4 after v3 for
this reason and section 6 says so plainly.

There is a third condition that is softer but real: `[Unsubscribe Link]` is a
dead placeholder in thirteen places across the six templates in `08-email-pack`,
because there is no list provider and nothing for it to point at.

---

## What this step is

The part of the pipeline that starts once a human has looked at a shortlist and
ends once a human is reading a reply.

```
find → research → score → shortlist          ← 10-lead-sourcing (v3)
     → HUMAN inspects
     → HUMAN approves                        ← gate 1, this folder
     → Claude personalises                   ← this folder
     → HUMAN approves                        ← gate 2, this folder
     → send                                  ← this folder
     → deterministic follow-up timer         ← this folder
     → classify replies locally              ← this folder
     → escalate to a human                   ← this folder
```

Two approval gates. Both human. Both before anything leaves the building.

The compute classes are already decided and they are not negotiable at build
time:

| Stage | Class | Cost |
|---|---|---|
| Personalising copy | 3 — Claude | Part of the £36/month |
| Follow-up timer | 1 — ordinary code | £0 |
| Bounce and auto-reply detection | 1 — header parsing | £0 |
| Reply classification | 2 — local model | £0 in fees |
| Deciding what to do about a reply | Human | Time |

**This step is not** finding or scoring leads (`10-lead-sourcing`), the
compliance schema itself (`07-crm`), the templates (`08-email-pack`), or the
proposal that follows a positive reply (`12-pricing`). It is the gated,
rate-limited, auditable path between a shortlist and a person.

---

## What "done" looks like

Fifteen statements. **None of them are true today.**

- [ ] A batch of shortlisted leads can be presented for gate 1, one at a time,
      with the research that produced them visible on the same screen.
- [ ] Gate 1 approval is recorded per lead with who approved it and when. There
      is no approve-all control and there never will be.
- [ ] A lead cannot pass gate 1 unless `subscriber_type`, `lawful_basis`,
      `source`, `source_date` and `privacy_notice_status` are all populated.
      Enforced in the database, not the interface.
- [ ] Claude personalises the copy from the research record, and every claim it
      makes about the business is traceable to a stored source field.
- [ ] Gate 2 approval binds to the exact bytes of subject, body and recipient
      address. Editing any of the three lapses the approval.
- [ ] The send path calls one gate function that verifies both approvals, the
      marketing status, the suppression list and the volume ceiling, and raises
      an exception when any of them fails. It fails closed.
- [ ] The suppression list is checked on the normalised address, inside the send
      transaction, and cannot be bypassed by the service role.
- [ ] Every message carries n.abl's identity and a working one-click opt-out
      that writes to the suppression list.
- [ ] Every send writes an append-only `contact_history` row before the message
      is handed to the provider, and the write and the send cannot get out of
      step.
- [ ] The follow-up timer is a plain scheduler with no model anywhere near it.
      It respects business days, a maximum of two follow-ups, and stops on
      reply, opt-out, bounce or manual stop.
- [ ] Bounces and auto-replies are detected from headers by ordinary code, and
      a hard bounce suppresses the address automatically.
- [ ] Replies are classified by a local model, and the classification only ever
      routes a message to a human. It never sends, never suppresses on its own
      judgement alone, and never closes a thread.
- [ ] Anything that looks like an opt-out is treated as an opt-out immediately
      and also escalated. False positives are free; false negatives are not.
- [ ] Daily and per-hour volume ceilings are enforced in the database and cannot
      be raised by editing a config file in a hurry.
- [ ] Outreach sends from a domain that is not the domain client mail arrives
      on, and that domain has SPF, DKIM and DMARC in place and a warm-up record
      behind it.

One thing is true today, and it is true by absence rather than by design:
nothing sends automatically, because there is nothing that can send. That is a
starting position, not an achievement.

---

## Honest status, in one paragraph

Not started. No code has been written for any stage of this pipeline. No
sending provider has been chosen, no account opened, no outreach domain
registered, and the DNS state of `nabl.agency` for mail purposes has not been
checked as part of this work — treat it as unknown until someone looks. The
`sales_email_drafts` table has had `sent_at` and `send_provider` columns since
the original migration in June and both have always been null, because nothing
has ever written to them. The approval behaviour in `src/pages/Crm.jsx` is a
useful precedent for how gate 2 should feel and is not an implementation of it,
because it is enforced in a React component and a React component is not a
control. The two blocks at the top of this file are the real bottleneck, and
neither of them is work that belongs to this folder.

---

## Next actions, in order

Items 1 to 3 are not in this folder. They are listed because starting here
without them is the mistake this whole step is arranged to prevent.

1. **Finish `07-crm`.** The compliance migration, applied, with the suppression
   trigger and the gate function. Follow that folder's own list. Nothing below
   item 4 can begin until this is done.
2. **Start and finish `10-lead-sourcing`.** v4 needs shortlists that are
   consistently worth reading. If the shortlist is poor, gate 1 becomes a
   rejection queue and the whole pipeline is pointless.
3. **Make `[Unsubscribe Link]` resolve.** A real endpoint that writes to the
   suppression list and returns a plain confirmation page. Small piece of work,
   blocks everything, and belongs with the suppression table in `07-crm`.
4. **Write `hooks.md` and wire the registers into `observe.mjs`.** See
   `personalisation-and-hooks.md` §6. Neither depends on items 1 to 3, on a
   sending domain or on a provider, and until they are done every draft this
   folder gates is built on the weakest observation available.
5. **Read the four files in this folder end to end** before writing any code.
   `approval-gates.md` first, because it constrains the design of everything
   else. About an hour for all four.
6. **Decide the sending domain.** A separate domain for cold outreach, kept off
   `nabl.agency`, so that a reputation problem cannot stop a client's proposal
   arriving. Register it, point MX at a real inbox, and record the choice in
   `deliverability.md` section 2. Cost: [PLACEHOLDER — domain registration,
   annual].
7. **Choose a sending provider** and open the account. The master plan puts
   sending infrastructure fourth in the order of first earnings and says "not
   before v4 exists", so this is the point at which it becomes justifiable.
   Provider and price: [PLACEHOLDER — compare on DKIM key length, one-click
   opt-out header support, bounce webhooks and per-message cost].
8. **Publish SPF, DKIM and DMARC** on the outreach domain, DMARC at `p=none`
   with reporting on, and leave it there for at least four weeks while reading
   the reports. `deliverability.md` section 3.
9. **Run the warm-up** to the schedule in `deliverability.md` section 4, using
   real one-to-one mail, before a single shortlisted lead is contacted.
10. **Build the queue and the two gates**, in that order, with no sending code
   attached. A gate that has nothing to release is the safest thing to test.
11. **Build the sender** against the gate function from `07-crm`. Write the
    `contact_history` row first, then hand the message to the provider, then
    record the provider's message ID. `sequence-design.md` section 6 covers what
    happens when that sequence is interrupted.
12. **Build the follow-up timer.** Class 1. One table, one scheduled job, no
    model. `sequence-design.md` section 7.
13. **Build the reply intake**, header parsing first (Class 1), classification
    second (Class 2). The classifier is the last thing built, not the first,
    because everything upstream of it has to be safe before there is anything to
    classify.
14. **Send the first batch of five.** Read every one of the five before and
    after. Do not raise the ceiling until at least twenty have gone out without
    a surprise.

---

## What each file in this folder is for

- [`first-contact-template.md`](first-contact-template.md) — the only message
  that may be sent to someone who has not heard from us before, with a table
  mapping every element to the rule that requires it. Written, never sent.
| File | What it is for | Read it when |
|---|---|---|
| `README.md` | This file. What the step is, what done means, honest status, what to do next. | Opening the folder cold |
| [`approval-gates.md`](approval-gates.md) | The two human gates: what each one is actually checking, how approval is bound and recorded, what lapses it, how the send path verifies it, and the patterns that quietly turn a gate into a rubber stamp. | Before designing anything else in this folder, and before anyone proposes a bulk-approve button |
| [`sequence-design.md`](sequence-design.md) | The pipeline as a state machine: queue tables, stage transitions, the follow-up timer, bounce and auto-reply handling, the local reply classifier and its categories, escalation, idempotency and what happens after a crash. | Building the queue, the sender, the timer or the classifier |
| [`deliverability.md`](deliverability.md) | Sending domain choice, SPF, DKIM and DMARC, the warm-up schedule, volume ceilings and pacing, complaint and bounce thresholds, and why a burnt domain does not come back cheaply. | Before the first send, and every time someone wants to raise the daily limit |
| [`personalisation-and-hooks.md`](personalisation-and-hooks.md) | Where a first contact's one true observation comes from: registers before page scraping, the hook library, the drip cadence, and what "personalised" is allowed to mean. Records the options rejected and why. | Before building anything that decides what a message says, and before anyone proposes a model, a merge field or a workflow tool |

---

## Things in here that must not be got wrong

**1. Both gates are human and both are before sending.** Not one before and one
after. Not a human sampling every tenth message. Two gates, both operated by a
person, both upstream of the provider. Anyone proposing to move a gate
downstream to increase throughput has misunderstood what the gate is for.

**2. The human gate is the volume ceiling, and that is a feature.** One person
can properly read perhaps 20 to 40 personalised messages in a sitting. That
number is also, by coincidence, a sane cold-sending rate for a warmed domain.
The constraint and the safe limit agree with each other. Do not engineer around
either.

**3. Approval belongs to exact text, not to a lead.** The CRM already gets this
right in `src/pages/Crm.jsx`: approval lapses the moment the body is edited. The
server-side version must do the same, by hashing subject, body and recipient
together, or approval means nothing.

**4. Claude personalises, and Claude will confidently invent.** Gate 2's main
job is factual verification, not tone. A sentence about the business that is
wrong is worse than no sentence at all, because it proves nobody looked.

**5. Reply classification never acts.** It routes. A local model deciding that a
reply is "not interested" and closing the thread is the classifier making a
commercial decision on hardware that cost nothing. Every classification ends at
a person.

**6. Suspected opt-outs are treated as opt-outs.** Immediately, before anyone
reads the message, and the escalation happens anyway. Suppressing someone who
did not ask costs one lead. Failing to suppress someone who did is a
regulatory failure and it is also just rude.

**7. Nothing in this folder has been reviewed by a solicitor or by the ICO.**
It is a careful reading of published guidance by the people building the system.
The same rule as `04-legal` and `07-crm` applies: never say, write or imply
otherwise.

---

## Changelog (December 2026 refurb, `business/PLAN-2026-12.md` Session B)

- **8 Dec, B0.** Added an AI-tell linter and a short-email validator (`outreach-writer/guards.mjs`, `npm run lint:email`). The CRM now sends from the signed-in mailbox and lints every email before approval. Also: the LIA v3 draft, the privacy notice for named business contacts, the UK-wide ICP and the "talk to one person" playbook. Nothing has been sent.
- **8 Dec, B1.** The prospector can search the whole UK. A Companies House target with no towns is searched one SIC code and one month of incorporation at a time.
  - Each target has its own leave-out list in place of the hard-coded "competitor" codes.
  - The size band is set by `min_employees` (5) and `max_employees` (250).
  - The territory is cleared.
  - The old East Midlands and food-register targets are stopped and set aside, but not deleted.
  - Four UK-wide targets are added, one per niche, and none is running.
  - Migration `202612080001`; checked by `npm run test:prospect-targets`.
  - **Live since 9 Dec, 00:30 UTC** (`lead-prospector` v24 and migration `202612080001`). The Beeston takeaways run was stopped first.
- **9 Dec, B4 brought forward: the agents judge for B2B sales teams.** The first live UK-wide pull (UK B2B SaaS, 50 companies incorporated in December 2024) showed the agents still reading the Nottingham brief. They refused a Dynamics 365 consultancy as "a technology consultancy, ineligible" and quoted a size of "5 to 25 people". The run was stopped after three such verdicts.
  - `business/knowledge/services` is rewritten for the four niches:
    - `who-we-sell-to` and `scoring` follow the ICP. A software, IT or SaaS company is a customer; only an AI or automation agency selling what we sell is a competitor.
    - The five service packs now cover: `ai` (sales co-pilot, document AI, fast replies), `software` (agentic CRM), `automation` (back-office agent), `data_analytics` (pipeline and client reporting) and `web` (the route in for new leads).
    - Loaded by migration `202612090052_service_knowledge_43d22dc4`.
  - Migration `202612090001` rewrites the research, signals and research-review prompts, and sets `service_focus` to `ai` and `software`.
  - The page-code detector now names CRMs and sales tools (Salesforce, Pipedrive, Zoho, Drift, Apollo, Leadfeeder), schedulers (Chili Piper, HubSpot meetings), recruitment CRMs (Bullhorn, Vincere, JobAdder and others) and jobs boards (Greenhouse, Lever, Ashby, Workable, Teamtailor and others). It matches embeds only, so a product that is just mentioned is not counted.
  - Checked by `npm run test:prospect-targets` (57 pass) and `npm run test:prospector`.
  - **Live since 9 Dec, 01:37 UTC.** Both migrations applied, `lead-prospector` deployed, the candidates judged under the old brief retried, and the UK B2B SaaS run restarted.
- **9 Dec, overnight: a headcount floor, the lead writer, and job signals.**
  - **Floor.** The December 2024 companies were almost all 0–2 filed staff, and the agents spent their calls agreeing so. Setting `refuse_below_employees` (live: 3) now refuses them on the register alone. The SaaS target now covers companies incorporated 2013–2021, newest month first.
  - **Lead writer** (`supabase/functions/lead-writer`, migration `202612090300`). Each company the agents score at or above `writer_min_score` goes through five stages:
    1. **Enrich.** Code reads Companies House officers and SH01 filings, and the open roles on the company's own jobs board through that board's public API.
    2. **Qualify.** A sales manager's triage produces fit, intent and access ratings, a priority from P1 to DQ, and up to three hooks, each citing the evidence by id.
    3. **Write.** The first email, written from the playbook.
    4. **Critique.** A blunt critique marks the draft 1 to 5 on six things.
    5. **Revise and re-critique.** One revision, then a second critique.
    - Models: Gemini Flash with thinking (high for qualify and write, medium for the critique), each call capped at 60 s. On the free tier 3.8 and 3.7 Flash sat silent for the full minute on the first night, so 3.6 Flash now goes first for qualify and write and 3.5 Flash for the critique (each Flash model has its own 20-a-day allowance per key); 3.8 and 3.7 follow, then the latest alias.
    - A critique that drops a hook moves the writer to the next hook of strength 3 or more, up to four drafts, before the lead is dropped.
    - Each new email is shown the subjects, openers and questions of the last eight, and told not to reuse them, so a batch does not settle into one template.
    - The writer takes companies scored 36 or more (just above the 35 cap the agents put on companies under 5 staff), so no qualify call is spent on a company already known to be too small.
    - A rules-only score (method B) is kept beside the model's (method C) and the agents' (method A).
    - Every draft is also held to `lintEmail`.
    - Nothing is sent. No person's name reaches a model: the email carries `{first_name}`, which the dashboard fills from the register.
    - `lead_feedback` holds Alex's verdicts.
  - **Job signals** (`supabase/functions/job-signals`, migration `202612090400`). The sources are Reed, Adzuna, Jooble, Careerjet and Google Jobs through SerpApi, the last covering Indeed, Glassdoor and LinkedIn listings.
    - Each source is idle until its key is a Supabase secret.
    - Employers are matched to Companies House by exact name and queued ahead of the SIC searches.
    - The LinkedIn module runs on Alex's PC only (`scripts/linkedin/`).
    - Setup: `business/10-lead-sourcing/job-boards-setup.md`.
  - **Checks:**
    - `npm run test:lead-writer` (65)
    - `npm run test:job-signals` (31)
    - `npm run test:prospect-targets` (84)
    - `npm run test:prospector`
- **9 Dec, morning: reviewed the overnight drafts as a sales manager and fixed what they showed.**
  - **The writer reads new companies while the models rest.** When every writer model is out of allowance or resting after a timeout, a wake now spends its time on the enrich stage (no model) instead of returning. Migration `202612091400`.
  - **Selling roles on a company's own careers page count.** When a company has no jobs board the writer can read, the roles named on its careers page are taken as open roles.
  - **Hooks reach the writer whole.** Long hook text is cut at a word with an ellipsis, not mid-sentence.
  - **The UK arm of an overseas company can't be a P1 or P2.** When every serving director lives outside the UK, the rules score holds the lead at P3, because the buyer is not in the UK.
  - **A software company's hook is how it sells.** Triage v6 and email v7: a company's own product features are its customers' problems, so for a software company the hook comes from its demos, trials, follow-ups and CRM. Emails no longer open on a general claim about the trade ("X usually stalls between A and B"), and `lintEmail` refuses an opener of that shape. Migration `202612091500`.
  - **Checks:** `npm run test:lead-writer` (89), `npm run test:outreach-guards`, `npm run test:prospect-targets` (105).
  - **Live since 9 Dec, 08:26 UTC** (`lead-writer` deployed; the two migrations applied at 08:10 and 08:26).
- **9 Dec, afternoon: three shapes of first email, so a batch is not one template.**
  - **What the batch showed.** Ten emails side by side were one template: a claim about their trade with "usually" in it (nine of ten), "I'd guess" the work (six), "is that still done by hand?" (four, one copying the prompt's own example). The critic reads each email alone and passed two of them at 28 and 29 out of 30. None said what Alex does, and the critic's first read kept asking "what's the pitch?".
  - **Three shapes, given out by the lead's id** (`pickShape` in `lead-writer/writer.mjs`): detail, question, why you ask; question first; detail, guess, offer. Each says in one plain line the one job Alex would take off them. The shape is saved on each draft so replies can be counted per shape later.
  - **A batch check** (`repeatsRecent`): a crutch ("I'd guess", "by hand", "at your end", "usually" and others) in this email and in two or more of the last eight is a lint problem the critic and the revision see.
  - **The linter** refuses any generalisation in the first line ("usually", "typically", "tends to"), not only the stall-shaped ones.
  - **Email v8 and critic v5** (migration `202612091600`): the shapes with one example each, the "usually" ban, the HPE proof as the why-you-ask line rather than a paragraph of its own, 40 to 80 words, and the critic expecting the one line on what Alex does.
  - **Checks:** `npm run test:lead-writer` (97), `npm run test:outreach-guards`, `npm run test:prospect-targets` (110). On the ten emails already written, the new checks flag all ten.
  - **Live since 9 Dec, 13:08 UTC.** Both Flash allowances were spent by then, so the first emails in the new shapes come after the 08:00 UTC reset.
- **10 Dec, first batch in the three shapes.** Eleven emails written by 10:30 UTC: 2 ready, 8 needing an edit, 1 dropped (its only hook was their contact form). The openers vary, no first line generalises, and "I'd guess" is gone. What still costs marks:
  - the hooks are mostly their own site (a quote button, a demo page), which the critic marks at 2 or 3 for specific: a data limit until job adverts come in;
  - the line on what Alex does sometimes lists three jobs ("account research, CRM logging, and outreach drafting"). `lintEmail` now refuses a list of three short items.
- **11 Dec, the writer on the Gemini Live models.** The free-tier Flash models give a key about a dozen calls a day each; on 10 December the writer's key was spent by 09:44, eleven emails in. The Live models (3.8 Live Extended Thinking, 4 Live, 3.8 Live) have no daily cap, only tokens per minute, so they now lead every `lead_` chain, with Flash behind them as the fallback (migration `202612111900`).
  - **How:** Live is a WebSocket API that answers only in speech. The writer asks for audio with its transcript and reads the JSON from the transcript (`lead-writer/live.mjs`), which holds it exactly, sometimes after a line of spoken filler. A transcript that mishears a bracket is not an answer, and the next model is asked.
  - **Thinking per model** (new `outreach_model.thinking`): probed on the same briefs, high or medium thinking made the Live models say filler and take 40 to 80 seconds; low took 5 to 20. Qualify and critique think low; the email thinks high on 3.8 Live Extended Thinking, which wrote one in about 5 seconds.
  - **A second wake** at minutes 1, 6, 11 and so on (`202612112350`), because the limit is now the writer's 135 seconds per wake, not a daily allowance.
  - **Live since 11 Dec, 23:24 UTC.**
- **11 Dec, the email says who Alex is.** Alex read the line about him as the most AI part of every email ("That pull is the kind of job I build agents for"). Email v9 and critic v6 (`202612111910`):
  - the only facts about Alex an email may use: two years at HPE building AI tools for its sales teams, and now the same for smaller firms; never a client, a result, or HPE having had this firm's exact job;
  - said once, in passing, then the one job he would take off them, in their words;
  - no HPE figures in a first email; `lintEmail` refuses "agents", "solutions", "platform", "automate" and the like in any sentence about Alex;
  - new examples, none saying "agents"; the playbook's four first emails rewritten to match.
- **11 Dec, firms under five staff are fine** (Alex's decision). A firm filing one to four staff is no longer cautioned and capped below the writer's floor; only a filing of no employees at all is still refused before the agents (`202612112340`, knowledge `202612112330`). The ICP's disqualifier now reads "no staff at all".
- **11 Dec, the batch rewritten.** The 31 finished drafts (7 ready, 22 needing an edit, 2 dropped) went back to the write step on the Live models and v9, their qualification kept.
- **11 Dec, sturdier Live answers.** The first hour on Live showed three faults, each fixed in `lead-writer/live.mjs`:
  - the model talked before answering ("I'll take a close look at your draft now"), so a Live call is now told that a program reads what it says;
  - transcripts put real line breaks inside strings, or dropped the closing brace, so those are repaired. A brace is put back only once the turn is over and only when no sentence was cut off;
  - a refusal was read from the model's name, which contains "thinking", so it is now read from the server's code and reason.
  - Each step now reports every model it tried and why it moved on.
- **12 Dec, the line about Alex as two plain sentences** (Alex: "needs to sound less AI like… mention the 2 years building AI in enterprise"). Under v9 nearly every email copied the prompt's example and hung the job off it after a colon ("…and now I do the same for smaller firms: getting those proposal drafts written up"). Email v10 and the critic (`202612120005`):
  - the facts: two years at HPE building AI for its enterprise sales teams, then out on his own doing the same for smaller firms;
  - who he is and the one job are two sentences of their own, with three ways to say the first and two to say the second;
  - `lintEmail` refuses the job hung off the HPE line after a colon, and the critic marks it at most 3 for "human";
  - an either/or question ending "…the consultants or you?" is no longer counted as a list of three;
  - the playbook's principle 6 and its four first emails follow.
