# Agentic CRM demo: build plan

A demo of the Agentic CRM n.abl sells: "a CRM built for one sales team, with
its own stages and fields. Its agents log every call and email against the
deal, move deals on, chase the ones going quiet and draft the next step, and
ask before anything is sent." A prospect opens it with a key and finds it
already set up for their business.

```
Status:       on the demo server (15 December): codes from the console or n.abl's CRM,
              one CRM per code shared by the team, built from their website (§9)
              phase 4 built: events, 30 niches, a blueprint per niche, the niche report
              phase 3 built: hotels and estate agents as kinds of business
              phase 2 (v2) built: glass design from the website, set-up wizard,
              HubSpot-class features, ten agents, workflows that run, AI throughout
              phase 1 built: scout, CLI, app, agents, AI layer, tests, walkthrough
Owner:        Alex
Hosting:      nabl.agency/demo/crm on the demo server, once that server is up;
              the claude.ai artifact still works (§3, D1)
Next review:  after Alex has tried the samples and a real prospect's demo in a niche
```

## 1. What done looks like

In a sales call: paste the prospect's website into the CLI, and a minute later
send them a key. They open a CRM in their colours and font, with their logo,
their products at their prices (or clearly labelled examples), their policies
and FAQs known to the AI, and a pipeline of invented but believable deals in
their kind of business. They can drag deals, log a call from rough notes and
watch the logging agent turn it into a next step and tasks, approve a
follow-up the chaser drafted, ask the Copilot to do things, and reshape the
pipeline, fields, words, products and look in Settings. Nothing they do is
sent anywhere.

## 2. How it reuses the voice agent's system

| Voice agent | Here |
|---|---|
| Scout: fetch, render, extract, model, map, cache 14 days | The same stages, retuned for B2B sites: pricing plans, services pages, terms and SLAs, tools seen (HubSpot, Calendly…) |
| Keys: 12 characters from 31 glyphs, `DEMO-XXXX-XXXX-XXXX`, hashed | The same format and alphabet; `src/shared/keys.ts` |
| Tenant presets per kind of business | Seven presets: SaaS, IT services, recruitment, agencies and professional services, plus hotels and venues, and estate and letting agents |
| Demo data only, drama numbers | The same rules; emails on `.example` |

The CRM imports nothing from the voice agent: the shared pieces were copied
and adapted. The other way round, the demo server imports the CRM's shared
code and scout (`voice-agent/src/server/crm.ts`), so one image ships both.

## 3. Decisions

**D1. Artifacts until hosting is settled.** The app is a static page plus one
JSON file per demo, published with claude.ai's artifact tools. Inside
claude.ai it can ask Claude (the AI layer) and keep each visitor's changes in
their own private storage. Moving to `nabl.agency/demo/crm` later means
serving the same files behind the Worker (§9). That move was made on 15
December; the artifact is kept for showing the demo without the server.

**D2. The key is the address.** With no server to check a key, a workspace is
published as `w/<id>.json`, where the id is 96 bits of SHA-256 over the key.
The page never lists workspaces. Anyone who has the artifact link and a key
opens that one demo; without a key the file name cannot be guessed. Expiry is
checked in the page, so it is a courtesy, not a lock: an expired or revoked
demo is really closed by publishing again without its file.

**D3. No encryption of workspace files.** Encrypting them with the key would
hide the content from claude.ai's own review of published artifacts. They hold
only what the prospect's public website says plus invented data, so there is
nothing to protect that would justify it.

**D4. Real brands are published only on purpose.** A demo dressed as a real
business imitates it. The fictional Quillfield IT sample can be published
freely; a real prospect's demo is published when Alex decides, and shared only
with that business.

**D5. Rules first, AI on top.** The agents are rules (`shared/agents.ts`) that
work with no model; the AI rewrites their drafts, reads call notes, summarises
and powers the Copilot. Every AI change goes through the same functions as a
person's (`web/src/actions.ts`), so it is logged, attributed and can be
undone. Emails only ever become drafts in Approvals.

**D6. The business facts come from the website.** The AI's knowledge of the
business is the scout's profile and nothing else. Prices the site did not
give are marked "Example price: check it" everywhere they appear.

## 4. Phase 1 (done)

- Scout for B2B sites, with the fictional `fixtures/site` to test against.
- CLI: `scan`, `new`, `sample`, `list`, `revoke`, `artifact`.
- App: door, Today, Pipeline, Deals, Contacts, Companies, Tasks, Approvals,
  Reports, Your business, Settings (branding, pipeline and words, products,
  fields, agents and ideal customer, team, demo data), record drawers, the
  Copilot, search, undo, light and dark, phone layout.
- 18 unit tests; a walkthrough in Chromium covering the door, every page,
  drag and drop, undo, logging a call, approving a draft, settings, dark mode
  and a phone, with screenshots.

## 5. Phase 2: v2 (built)

Alex's brief after trying phase 1: more modern and minimal, a glass look that
follows the business's website (light or dark as the site is), and far more
set-up, features and functionality: "think HubSpot and similar, with extra AI".

**D7. The look follows the website.** Light or dark comes from the site's own
background, not the viewer's setting (which stays an option). Surfaces are
frosted glass over a soft mesh of the brand's colours; every text colour is
still checked for contrast against the glass as it composites on the ground.
Glass, clear or solid, and mesh, aurora or plain, are settings.

**D8. HubSpot-class objects on one model.** Contacts, companies, deals and
tickets share property definitions (system ones in code, custom ones in the
config), so one index page (table or board, filters, saved views, bulk
actions) and one record page (properties, timeline, associations, AI panel)
serve all four. Around them: inbox, tasks, meetings, quotes, products,
sequences, workflows, agents, dashboards and reports, forecast and goals,
campaigns, forms, knowledge base, lists.

**D9. Agents have autonomy, within guardrails.** Each agent is off, suggests
(waits in Approvals) or acts on its own for low-risk changes (dates, next
steps, owners, categories), logged and undoable. Emails and replies always
wait for a person, and in the demo nothing is ever sent.

**D10. Workflows run.** Enabled workflows fire on events in the demo (deal
stage changes, records created, tickets opened, forms submitted) and do their
create-task, set-property, assign, notify, enrol and draft steps for real;
waits are shown, not slept.

**D11. Set-up is a wizard, then Settings.** On first open a wizard walks
through what was read from the site, the look, products, pipelines and words,
team, features, AI and agents, and how much demo data, then builds the
workspace from those choices. The wizard is per browser, so each visitor to a
shared demo sees it once. Settings covers the same and more: notifications,
custom properties, quote terms, lead scoring, service levels, integrations
(shown, not connected), and the demo data (reset, rebuild, export as JSON).
Each record list imports a CSV, with its columns matched to properties. An
audit log page was left out: the timeline and the approvals history already
show who changed what.

**D12. Scores are rules, said so.** Lead, win and health scores are worked out
from the record (fit, engagement, stage, activity, tickets) and each shows its
reasons. The AI explains and drafts; it does not invent the numbers.

Built and checked: 23 unit tests (the seed's links, dates, numbers and emails;
every agent; scores; forecast; triage; reports and workflows from words; the
theme's contrast across every look setting), and a walkthrough in Chromium
over the door, the wizard, every page, the board, a record, logging a call,
approvals, the inbox, a test form entry, a workflow and a report from words,
settings, the Copilot with and without AI, saving across a reload, dark mode
and a phone, with screenshots in `eval-results/walkthrough/`. The AI paths are
tested against a stand-in for claude.ai's model, not the real thing.

## 6. Phase 3: hotels and estate agents (built)

Alex's brief: "include hospitality and real estate as redefined business
scope". Both are now full kinds of business, not words swapped onto the B2B
set.

**D13. People can be clients.** A wedding couple, a vendor or a landlord is a
company record marked private: no web address or headcount, a personal
`.example` email, a mobile on Ofcom's drama range. Deals still always have a
client, so every page, agent and report works unchanged. Buyers and renters
who are not yet clients are contacts with no company. Someone who sells their
home or gets married buys once: no renewal date and at most one won deal.

**D14. Each sector seeds its own world.** `src/shared/sectors.ts` shapes each
booking or instruction (products by client type, event dates and guests,
homes with asking prices, rents and fees by town) and adds what only that
trade has: applicants, their registration calls, viewings with feedback on
the home's record, and offers on agreed sales. `content.ts` gives each its
own inbox, tickets, help articles, sequences, campaigns, forms, meeting names
and workflow wording.

**D15. The scout tells them apart by trade words.** Hotels and estate agents
are recognised only by words no one else uses ("day delegate", "book a
valuation", "tenancy"), not everyday ones ("suite", "to let you know",
"multi-tenant"). Prices are read per night, per person and per calendar
month. It reads a business's details from `Hotel` and `RealEstateAgent`
markup as well as `Organization`, and counts a weddings, meetings, selling or
lettings page as worth reading.

**D16. A sample for each.** Beside Quillfield IT there are two more invented
businesses, Wrenmoor Hall (a country house hotel and venue near Leeds) and
Halverly Estates (an estate and letting agent in Bristol), each with a
made-up website in `fixtures/` that the real scout reads. Each sample has its
own key, and reissuing one leaves the others' keys working. The names were
checked against a web search so they do not match a real hotel or agent.
A website's own prices shape the invented deals: a "from £2,950" sale fee is
the least a sale earns, a fee of £1,500 a plot is charged for each plot (a
developer's single plot too, as new homes work, not a private sale), and a
wedding package is booked once. Products are filed under the site's own word
for the page they came from: Rates, Fees, Packages, or Plans for a pricing
page.

Tickets, like inbox messages, come from the kind of client who would send
them: a wedding couple asks about the cake, not a purchase order; a landlord
about rent, a developer about show-home viewings. Buyers view homes for sale
and new builds, renters view homes to let, and a buyer reserves a plot on a
development rather than offering on it; the vendor or landlord gets a "Viewing
feedback" meeting, not a viewing of their own home. Show-rounds, menu
tastings, valuations and inspections are held on site, and a call never is. On
screen a record's details are "fields", not "properties", so that to an estate
agent a property is always a home. A website's policies bring the trade's own
version of their ticket ("Refund after cancelling", not a year's fees paid in
advance), and no second category beside one the trade already has (Complaints
beside Complaint).

Also from checking the results, for every kind of business: no meetings at
weekends or on the Christmas and New Year bank holidays; the inbox and ticket
sorters learned each sector's words (the sample tickets of every kind are now
all filed correctly, refunds included); tickets are spread across the clients
who could raise them, not a handful; the signed-in person's Home never opens
on £0 won this quarter; a deal's current stage always shows its whole name.
34 unit tests, including a sector test each, a scout test for each sample site, a check of the ticket sorter
against every kind's sample and policy tickets, and one that every ticket
comes from a client who could have raised it.

## 7. Phase 4: events, niches, templates and the niche report (built)

Alex's brief: "events management maybe like people who set up venues for
weddings etc, we want to have a very detailed broad scope with a demo POC
that is the niche of a prospect, it also means we can actually use it as a
template when it comes to a legitimate deliverable and also helps us
understand what niche to focus and double down on or what to not focus on".

**D17. Events is a kind of business of its own.** Its six niches are
planners, corporate events and conferences, venue styling and decor, marquee
and equipment hire, AV and production, and event catering. Clients are
couples and families as well as firms, and every booking has an event type,
date, guests and venue. A booking's products suit its event: a launch or a
hospitality day for a firm, private-party packages only for people,
registration only for corporate events that are not parties, heaters only in
the colder months, and evening food only for weddings and parties.

**D18. A niche under every kind.** 30 niches in `src/shared/niches/`. A niche
replaces whole lists (stages and their meetings, words, fields, products,
client types, tickets, enquiries, help articles, sequences, the website form)
rather than editing them, so each reads as its own trade. The first niche of
each kind is its all-round form and changes nothing. A product sold in two
niches of one kind is sold the same way in both (a test checks it), and
sequences are chosen by what they are for (new leads, open deals, customers,
lost deals), so a niche with fewer of them still seeds cleanly.

**D19. The scout guesses the niche; the prospect can change it.** Words only
that niche's sites use decide it, with the home page counted twice. When no
niche clearly wins, the kind's all-round niche is chosen if the site shows it,
so an agent that both sells and lets is not read as lettings-only. The wizard
asks "Which is closest to what you do?", and `--niche` sets it when issuing.
The ledger keeps what the scout found by itself beside the niche used.

**D20. Every niche is a build plan.** The demo is the proof of concept for a
niche, and its blueprint is where a real build starts: `templates/` has one
per niche (Markdown and JSON), with the questions to ask the client and the
build steps. A demo downloads its own from Settings, with the prospect's
changes. A test keeps `templates/` in step with the niches.

**D21. Outcomes decide which niches to double down on.** After a demo, its
outcome is recorded by hand (in talks, became a client, said no, went quiet),
and `npm run demo:niches` reports each niche's demos, outcomes, win rate and
how often the scout found it, with a verdict. Samples do not count. Usage
inside the demo cannot be counted while it is an artifact, because a
visitor's changes live in their own private storage; it waits for hosting
(§9).

**A sample for events.** Merrowby Event Styling, an invented venue stylist
in Manchester, with a made-up website in `fixtures/events`. Its name was
checked against a web search. The scout reads it as events and venue styling,
though it says "weddings" as often as a hotel does. Reading it improved the
scout for every site: a price list's own group headings become product
groups, a one-sentence price card keeps what it says about the product, the
last card on a page no longer takes in the footer, and policy periods written
in words ("six months") are found.

Checking Merrowby's numbers found products counted the wrong way. Its
centrepieces sit under the site's "Tables and chairs" heading, and that group
name made them count one a guest, so bookings came out at £12k to £34k. A
product is now counted by its own name first and its group second, which
puts Merrowby's bookings at about £300 to £6,700. The same check fixed three
smaller things: one project to a deal, 2 to 15 days of day-rate work, and
user counts that fit the size of the client.

A walkthrough run then opened on a board with nothing in its first stage. One
seed in a few hundred put no open deals there, because each deal's stage was
drawn on its own. Open deals are now shared over the stages in proportion,
more early than late, with some in every stage. Words a business renames now
take "a" or "an" to suit ("an enquiry", "an opportunity").

Checks: 69 unit tests, including a niche test (each niche is a working CRM,
recognised from its own words), the ticket sorter against every niche's
tickets (all filed correctly), every niche seeded at three sizes and eight
seeds with no gaps, a scout test for each sample site's kind and niche, every
niche's blueprint, the niche report, and every niche's board with deals in
each open stage.

## 8. Next

1. Alex tries the samples, then a real prospect's demo in a niche, and
   records its outcome.
2. The model pass in the scout (free tier) for sites whose offer is only in
   prose.
3. The niche report reads the server's demos too (§9).

## 9. On the demo server (built 15 December)

The plan was to serve `dist/` behind the Worker with a `crm_` table. What was
built instead puts the CRM on the voice agent's demo server, so a code works
the way the receptionist's does:

- **Codes.** The same `voice_demo_keys`, with `products` saying which demos a
  key opens (`reception`, `crm` or both). The console issues them with a
  ready-written email; so does n.abl's own CRM (below). The key is checked on
  the server and gives a session cookie, as for the receptionist.
- **The app** is this build, served at `/demo/crm/`; it knows it is hosted
  from its address (`web/src/hosted.ts`). The Worker forwards `/demo/*` to
  the server, so nothing new is needed there.
- **One CRM per code, shared.** `voice_crm_workspaces` holds the seed, the
  settings and what the scout read; `voice_crm_changes` one row per changed
  record, with who changed it. Pages send their changes and ask for others'
  every few seconds; a reset or a new set-up moves the whole team on together.
  A shared key gives each person their own.
- **The website** is read on the server when the prospect asks, by this
  folder's scout, at the set-up's first step.
- **AI**: Gemini's free tier through `/demo/api/crm/ai`, the same tools as
  the artifact's Copilot; the rules take over when it fails.
- **Usage**: `voice_demo_usage` rows (`crm_opened`, `crm_setup`,
  `crm_scouted`, `crm_reset`, `crm_changes`, `crm_ai`), counts only.
- **Send demo from n.abl's CRM.** A lead's Demo tab issues a code through
  the site's `demo-keys` Edge Function (which calls the server's key routes
  with `DEMO_ISSUER_SECRET`), checks the send gate, records the send, moves
  the lead to the new Demo Sent stage and opens the email in Alex's own mail.
  The tab asks the server what they did each time it is opened, rather than
  the server pushing it, and keeps a summary on the lead (`demo_*` columns,
  migration `202612151930_demo_sent_from_the_crm.sql`).

Still to do: `demo:niches` reads only the CLI's ledger, so demos issued from
the console or the CRM are not in the niche report. It should read their
niches and outcomes from the server (the workspace's settings and the lead's
stage), joined to their usage.
