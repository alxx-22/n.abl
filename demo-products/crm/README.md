# n.abl Agentic CRM: the demo

A CRM a prospect opens with a key, set up for their own business: their
colours, fonts and logo on a glass design that is light or dark as their
website is, their products at their own prices, their policies and FAQs, and
a few hundred invented companies, people, deals, tickets and conversations to
play with. It has what a team expects from HubSpot and its like, plus agents
that do real work and an AI Copilot that can look things up and change
records. Everything an agent wants to send waits for a person, and nothing is
ever sent from the demo.

It runs on the voice agent's demo server, at `nabl.agency/demo/crm`, from
the same `DEMO-XXXX-XXXX-XXXX` codes: one code opens one CRM, kept on the
server and shared by everyone the prospect passes the code to. It also still
works as a claude.ai artifact, as it was built first (BUILD-PLAN.md §3).

## Try it

```
npm install
npm run demo:sample        # the four fictional samples, prints a key for each
npm run artifact -- --only sample
npm run dev                # or open the app locally at http://localhost:5181
```

The samples are invented businesses with made-up websites in `fixtures/`,
read by the same scout as a real prospect's site:

| Sample | Kind | Its website shows |
|---|---|---|
| Quillfield IT (`fixtures/site`) | IT support | Per-user prices, terms with a notice period, FAQs |
| Wrenmoor Hall (`fixtures/hotel`) | Hotel and venue | Rooms per night, delegates and dining per head, wedding packages, booking and cancellation terms |
| Halverly Estates (`fixtures/estate`) | Estate and letting agent | Sale fees, management per calendar month, tenant find, a complaints procedure |
| Merrowby Event Styling (`fixtures/events`) | Venue stylist | A price list in groups (backdrops, tables and chairs, lighting), prices per chair and per piece, a damage deposit, cancellation terms in words |

`npm run demo:sample -- --preset hospitality` issues one of them again; only
that sample's old key stops working, at the next publish.

`npm run dev` serves the app without any workspaces: to open one locally,
copy `.data/workspaces/<id>.json` to `web/public/w/` (gitignored with the rest
of `.data`), or use the built `dist/` with any static server.

## On the demo server

The voice agent's demo server (`../voice-agent`) serves this app's build at
`/demo/crm/` and keeps each code's CRM:

- **The code.** Issue it from the console (`/demo/admin`: choose CRM, or
  both demos), or from a lead's Demo tab in n.abl's own CRM. Either gives a
  ready-written email to send from your own mailbox, with a link that signs
  them in. The code works on its own at `/demo/crm` too.
- **Built from their website.** The set-up's first screen asks for their
  website. The server reads it when they ask, as the receptionist's builder
  does, and the CRM takes its colours, fonts, logo, products, prices and
  policies. They can skip it and start blank.
- **Shared by their team.** One code opens one CRM. Anyone they give the code
  to opens the same one, picks their name or adds it, and sees the others'
  changes within seconds. The practice data is made in the browser from the
  workspace's seed; the server keeps only what people change
  (`voice_crm_workspaces`, and one row per changed record in
  `voice_crm_changes`). A shared key, one link for many people, gives each
  person their own CRM.
- **AI.** Gemini on the free tier, through the server, with the Copilot's
  tools. When it is busy, the rules and templates take over.
- **What they did.** The server counts it (opened, set up, website read,
  records changed, AI used) and n.abl's CRM shows it on the lead's Demo tab.
  The code stops working on its end date or when it is cancelled, and its
  CRM is deleted 30 days after that.

To run it locally: `npm run build` here, then `npm run dev` in
`../voice-agent`, and open `http://localhost:8787/demo/crm/` with a code
issued from its console. `npm run e2e:crm` in `../voice-agent` walks it.

## Issue a demo for a prospect (the artifact)

```
npm run demo:new -- --url https://their-site.co.uk --for "Their Name"
npm run demo:new -- --company "Halden Ltd" --preset msp     # no website
npm run demo:new -- --company "Their Hotel" --preset hospitality
npm run demo:new -- --url https://their-site.co.uk --niche styling   # when the scout picks the wrong niche
npm run demo:list
node src/build/cli.ts revoke DEMO-K7QX
node src/build/cli.ts outcome DEMO-K7QX talking "Wants a call next week"
npm run demo:niches         # which niches win clients
npm run artifact            # dist/: the page and one w/<id>.json per live demo
```

`new` reads up to 13 pages at one a second, respects robots.txt and caches the
result in `.data/scans` for 14 days. The key is printed once and not stored:
`.data/keys.json` keeps its first four characters and the workspace id.
Options: `--kind private|shared` (one person for 14 days, or their team for
30), `--days`, `--preset saas|msp|recruitment|agency|hospitality|events|realestate|services`
and `--niche <id>` to override the guess, `--refresh` to scan again,
`--no-model`, `--no-render`.

## Kinds of business

The scout guesses the kind of business from words only that trade uses, and
the wizard lets the prospect change it. Each sets the pipeline, stages, words,
fields, example products and the whole invented world.

| Kind | Pipeline | Clients | What is different |
|---|---|---|---|
| Software, IT and MSPs, recruitment, agencies, professional services | Sales | Firms | The B2B set |
| Hotels, venues and hospitality | Bookings: enquiry, show-round, proposal, provisional hold, contract, confirmed | Firms (conferences, Christmas parties, corporate rates) and people (weddings, private parties) | Event date and guests on each booking; corporate rates renew in their own pipeline; prices per night and per person; "Check availability" form |
| Events and weddings | Events: enquiry, consultation, proposal, date held, contract and retainer, booked | Couples and families, and firms (awards dinners, conferences, Christmas parties) | Event type, date, guests and venue on each booking; products chosen for the event (heaters only in the colder months, evening food only for weddings and parties); damage deposits; "Check your date" form |
| Real estate and lettings | Instructions: valuation, instructed, on the market, offer accepted, progressing, completed | Mostly people (vendors, landlords), with developers, portfolio landlords and relocation agents | Each instruction is a home with its asking price or rent and fee; buyers and renters as applicants with viewings and offers; tenancy renewals; "Book a valuation" form |

### Niches

Under each kind of business is a niche, so a prospect's demo is their own
trade: a venue stylist sees bookings for flower walls and chair covers, not a
planner's. There are 30, in `src/shared/niches/`. A niche can change the
stages and their meetings, the words, fields, products and prices, the kind of
clients, the tickets, enquiries, help articles, sequences and website form.
The first niche of each kind is its all-round form, the kind as it is.

| Kind | Niches |
|---|---|
| Software | Sales-led, self-serve |
| IT services and MSP | Managed IT support, cyber security, cloud and Microsoft 365, telecoms and connectivity |
| Recruitment | Permanent, contract and temporary, executive search |
| Agency | Digital marketing, web design and development, brand and design, PR and communications |
| Hotels, venues and hospitality | Hotels, wedding and event venues, restaurants and private dining |
| Events and weddings | Planners, corporate events and conferences, venue styling and decor, marquee and equipment hire, AV and production, event catering |
| Real estate and lettings | Sales and lettings, lettings and property management, new homes and land |
| Professional services | All-round, accountants, law firms, management consultancies, trades and home services |

The scout guesses the niche from words only that niche's websites use
(each guess shows the words it was based on). When no niche clearly wins, it
picks the kind's all-round niche if the site shows it, so an agent that sells
and lets is not taken for a lettings-only one. The wizard asks "Which is
closest to what you do?", and `--niche` sets it when issuing.

### Templates: a niche as a build plan

`templates/` holds a blueprint for every niche, in Markdown to read and JSON
for tools, indexed in `templates/README.md`. Each covers the niche's words,
pipelines and stage meetings, custom fields, an example price list, lead
scoring, help desk, forms, sequences, workflows, help articles, agents and
dashboards. It ends with the questions to ask the client and the steps to
build it, so a real build for a client in that niche starts from it.
`npm run templates` rewrites the folder; a unit test fails when it is out of
date with the niches. In a demo, Settings, Demo data and key, downloads the
same plan for that prospect's set-up, with their changes.

### Which niches to double down on

Each demo records its niche and the niche the scout found by itself. After a
demo, record what came of it with `outcome <key prefix> talking|won|lost|quiet`.
`npm run demo:niches` then lists every niche with its demos, how many are in
talks, became clients, said no or went quiet, the win rate and how often the
scout found the niche, with a verdict: double down, promising, too early,
rethink, or untried. It also lists the sites where the scout guessed another
niche, which is where its words need work. What a prospect does inside a
demo on the server is counted there and shown on the lead in n.abl's CRM; the
report does not join it in yet (BUILD-PLAN.md §9). In the artifact it is not
counted at all: claude.ai keeps it in their own private storage.

A client who is a person is a company record marked "Private client": no web
address or headcount, a personal `.example` email, and wording to match ("A
landlord and a customer", "People involved"). The sector rules live in
`src/shared/sectors.ts`; the sector's inbox, tickets, articles, sequences,
campaigns, forms and workflow wording in `src/shared/content.ts`.

A real business's branded demo imitates that business, so it is published
only when Alex decides to, and only shared with that business.

## What the prospect gets

**Set-up.** The first time the key is used, a seven-step wizard shows what was
read from the website, then the look (light or dark, accent, glass, background,
colour strength, font, corners), products and prices, pipelines and stages
and what to call things, the team, which features and agents to switch on, and
how much demo data to build. Everything can be changed later in Settings.

**The CRM.** Home (priorities, targets, a "try it out" checklist), inbox,
approvals, tasks; contacts, companies, deals and tickets as tables or boards
with filters, saved views, bulk edits and CSV import; records with fields, a
timeline, associations and an AI panel; meetings, quotes, products;
workflows that really run, sequences, campaigns with return on spend, website
forms you can fill in as a test visitor, lists, dashboards, a forecast, a help
centre, and a "Your business" page showing everything read from the site.

**Settings.** Branding, team and targets, notifications, pipelines and words,
custom fields for each kind of record, products and quote terms, lead
scoring, service levels, AI and agent permissions, features, integrations
(shown, not connected), and the demo data itself: reset, rebuild, export.

**Agents.** Follow-up writer, pipeline keeper, lead qualifier, service triage,
renewals watcher, data steward, deal coach, meeting logger, meeting prep and
forecast analyst. Each is off, suggests, or acts on its own for low-risk
changes, says why, and can be undone. They are rules, so they work with no AI.

**AI.** Inside claude.ai: the Copilot with the CRM's own functions as tools,
call notes turned into a plan, summaries, drafts and replies in the
business's voice, workflows, filters, reports and sequences from plain words,
help articles from ticket themes, meeting briefs, forecast commentary,
campaign briefs and quote cover notes. Anywhere else, rules and templates do
the same jobs, so the demo still works.

## Where things are

| Part | Where | What it does |
|---|---|---|
| Scout | `src/scout/` | Fetch, render (Chromium, for the colours, fonts and logo really shown), extract (JSON-LD, prices with their units, policies, FAQs, tools seen), an optional model pass, then a `BrandProfile` |
| Presets | `src/shared/presets.ts` | Eight kinds of business: pipelines, stages, words, fields, sectors, example products |
| Niches | `src/shared/niches/` | 30 niches under the kinds, each with its own shape and content, and the words that give it away |
| Blueprints | `src/shared/blueprint.ts`, `src/build/templates.ts`, `templates/` | A set-up written down as a build plan, per niche and per demo |
| Ledger | `src/build/ledger.ts` | The demos issued, their niches and outcomes, and the niche report |
| Seed | `src/shared/seed*.ts`, `content.ts` | The invented business world, the same every time for a workspace. `.example` emails, Ofcom drama numbers; no meetings at weekends or over Christmas |
| Sectors | `src/shared/sectors.ts` | Hotels, events and estate agents: bookings, events and homes, people as clients, applicants and viewings |
| Objects | `src/shared/objects.ts` | One field model for contacts, companies, deals and tickets |
| Agents, scores | `src/shared/agents.ts`, `insights.ts` | Proposals with reasons; lead, win and health scores worked out from the record |
| Workflows, reports | `src/shared/workflows.ts`, `reports.ts` | The workflow engine and the report builder |
| Theme | `src/shared/theme.ts` | Turns any brand's colours into a glass palette, light or dark, that stays readable |
| App | `web/src/` | React: the door, the wizard, the shell and every page in `views/` |
| AI | `web/src/ai.ts` | Every AI feature, each with its rule-based stand-in |
| Store | `web/src/store.ts` | Changes kept as overrides on the seeded data: undo, reset, saved in the browser and, on the demo server, sent to the team's copy (inside claude.ai, the visitor's own private storage) |
| On the server | `web/src/hosted.ts`, `HostedApp.tsx`; `../voice-agent/src/server/crm.ts`, `src/db/crm-repo.ts` | The code, choosing who you are, the website step, the team's copy and its sync, the AI through the server |

## Checks

```
npm run check     # types and unit tests
npm run build && npm run e2e   # a walkthrough in Chromium, screenshots in eval-results/
```
