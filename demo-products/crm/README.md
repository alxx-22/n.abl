# n.abl Agentic CRM: the demo

A CRM a prospect opens with a key, set up for their own business: their
colours, fonts and logo on a glass design that is light or dark as their
website is, their products at their own prices, their policies and FAQs, and
a few hundred invented companies, people, deals, tickets and conversations to
play with. It has what a team expects from HubSpot and its like, plus agents
that do real work and an AI Copilot that can look things up and change
records. Everything an agent wants to send waits for a person, and nothing is
ever sent from the demo.

It works the way the voice agent's demos do: a scout reads the prospect's
website, the CLI issues a `DEMO-XXXX-XXXX-XXXX` key, and the prospect types
the key into the door. Until hosting is settled it is published only as a
claude.ai artifact (BUILD-PLAN.md §3).

## Try it

```
npm install
npm run demo:sample        # the three fictional samples, prints a key for each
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

`npm run demo:sample -- --preset hospitality` issues one of them again; only
that sample's old key stops working, at the next publish.

`npm run dev` serves the app without any workspaces: to open one locally,
copy `.data/workspaces/<id>.json` to `web/public/w/` (gitignored with the rest
of `.data`), or use the built `dist/` with any static server.

## Issue a demo for a prospect

```
npm run demo:new -- --url https://their-site.co.uk --for "Their Name"
npm run demo:new -- --company "Halden Ltd" --preset msp     # no website
npm run demo:new -- --company "Their Hotel" --preset hospitality
npm run demo:list
node src/build/cli.ts revoke DEMO-K7QX
npm run artifact            # dist/: the page and one w/<id>.json per live demo
```

`new` reads up to 13 pages at one a second, respects robots.txt and caches the
result in `.data/scans` for 14 days. The key is printed once and not stored:
`.data/keys.json` keeps its first four characters and the workspace id.
Options: `--kind private|shared` (one person for 14 days, or their team for
30), `--days`, `--preset saas|msp|recruitment|agency|hospitality|realestate|services`
to override the guess, `--refresh` to scan again, `--no-model`, `--no-render`.

## Kinds of business

The scout guesses the kind of business from words only that trade uses, and
the wizard lets the prospect change it. Each sets the pipeline, stages, words,
fields, example products and the whole invented world.

| Kind | Pipeline | Clients | What is different |
|---|---|---|---|
| Software, IT and MSPs, recruitment, agencies, professional services | Sales | Firms | The B2B set |
| Hotels, venues and hospitality | Bookings: enquiry, show-round, proposal, provisional hold, contract, confirmed | Firms (conferences, Christmas parties, corporate rates) and people (weddings, private parties) | Event date and guests on each booking; corporate rates renew in their own pipeline; prices per night and per person; "Check availability" form |
| Real estate and lettings | Instructions: valuation, instructed, on the market, offer accepted, progressing, completed | Mostly people (vendors, landlords), with developers, portfolio landlords and relocation agents | Each instruction is a home with its asking price or rent and fee; buyers and renters as applicants with viewings and offers; tenancy renewals; "Book a valuation" form |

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
| Presets | `src/shared/presets.ts` | Seven kinds of business: pipelines, stages, words, fields, sectors, example products |
| Seed | `src/shared/seed*.ts`, `content.ts` | The invented business world, the same every time for a workspace. `.example` emails, Ofcom drama numbers; no meetings at weekends or over Christmas |
| Sectors | `src/shared/sectors.ts` | Hotels and estate agents: bookings and homes, people as clients, applicants and viewings |
| Objects | `src/shared/objects.ts` | One field model for contacts, companies, deals and tickets |
| Agents, scores | `src/shared/agents.ts`, `insights.ts` | Proposals with reasons; lead, win and health scores worked out from the record |
| Workflows, reports | `src/shared/workflows.ts`, `reports.ts` | The workflow engine and the report builder |
| Theme | `src/shared/theme.ts` | Turns any brand's colours into a glass palette, light or dark, that stays readable |
| App | `web/src/` | React: the door, the wizard, the shell and every page in `views/` |
| AI | `web/src/ai.ts` | Every AI feature, each with its rule-based stand-in |
| Store | `web/src/store.ts` | Changes kept as overrides on the seeded data: undo, reset, saved in the browser and, inside claude.ai, in the visitor's own private storage |

## Checks

```
npm run check     # types and unit tests
npm run build && npm run e2e   # a walkthrough in Chromium, screenshots in eval-results/
```
