# n.abl Agentic CRM: the demo

A CRM a prospect opens with a key, wearing their own brand, selling their own
products at their own prices, and full of invented companies, people and deals
to play with. Its agents chase quiet deals, tidy records, log calls from rough
notes and brief you each morning, and they ask before anything goes out. An
AI Copilot can look things up and change records for you.

It works the way the voice agent's demos do: a scout reads the prospect's
website (brand, what they sell, prices, policies, FAQs), the CLI issues a
`DEMO-XXXX-XXXX-XXXX` key, and the prospect types the key into the door.
Until hosting is settled it is published only as a claude.ai artifact
(BUILD-PLAN.md §3).

## Try it

```
npm install
npm run build
npm run demo:sample        # the fictional Quillfield IT, prints a key
npm run artifact -- --only sample
npm run dev                # or open the app locally at http://localhost:5181
```

`npm run dev` serves the app without any workspaces: to open one locally,
copy `.data/workspaces/<id>.json` to `web/public/w/` (gitignored with the rest
of `.data`), or use the built `dist/` with any static server.

## Issue a demo for a prospect

```
npm run demo:new -- --url https://their-site.co.uk --for "Their Name"
npm run demo:new -- --company "Halden Ltd" --preset msp     # no website
npm run demo:list
node src/build/cli.ts revoke DEMO-K7QX
npm run artifact            # dist/: the page and one w/<id>.json per live demo
```

`new` reads up to 13 pages at one a second, respects robots.txt and caches the
result in `.data/scans` for 14 days. The key is printed once and not stored:
`.data/keys.json` keeps its first four characters and the workspace id.
Options: `--kind private|shared` (one person for 14 days, or their team for
30), `--days`, `--preset saas|msp|recruitment|agency|services` to override the
guess, `--refresh` to scan again, `--no-model`, `--no-render`.

A real business's branded demo imitates that business, so it is published
only when Alex decides to, and only shared with that business.

## What is in it

| Part | Where | What it does |
|---|---|---|
| Scout | `src/scout/` | Fetch, render (Chromium, for the colours, fonts and logo really shown), extract (JSON-LD, prices with their units, policies, FAQs, tools seen), an optional model pass, then a `BrandProfile` |
| Presets | `src/shared/presets.ts` | Five kinds of B2B seller: stages, words, fields, sectors, example products |
| Seed | `src/shared/seed.ts` | 34 companies, their people, 38 deals, a history, tasks. Deterministic from the workspace's seed. `.example` emails, Ofcom drama numbers |
| Agents | `src/shared/agents.ts` | Chaser, hygiene, scorer, briefing. Rules, so they work with no AI; proposals wait in Approvals |
| Theme | `src/shared/theme.ts` | Turns any brand's colours into a full light and dark palette that stays readable |
| App | `web/src/` | React. The door, Today, Pipeline (drag and drop), records, tasks, approvals, reports, "Your business" and Settings |
| AI | `web/src/ai.ts` | Inside claude.ai: the Copilot with the CRM's own functions as tools, call notes to a plan, summaries, drafts in the business's voice. Off elsewhere, with rule-based fallbacks |
| Store | `web/src/store.ts` | Changes kept as overrides on the seeded data: undo, reset, saved in the browser and, inside claude.ai, in the visitor's own private storage |

## Checks

```
npm run check     # types and unit tests
npm run e2e       # needs npm run build: a walkthrough in Chromium, screenshots in eval-results/
```
