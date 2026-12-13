# Agentic CRM demo: build plan

A demo of the Agentic CRM n.abl sells: "a CRM built for one sales team, with
its own stages and fields. Its agents log every call and email against the
deal, move deals on, chase the ones going quiet and draft the next step, and
ask before anything is sent." A prospect opens it with a key and finds it
already set up for their business.

```
Status:       phase 1 built: scout, CLI, app, agents, AI layer, tests, walkthrough
Owner:        Alex
Hosting:      claude.ai artifact only, until decided (§3, D1)
Next review:  after Alex has tried the sample and one real prospect's demo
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
| Tenant presets per kind of business | Five B2B presets: SaaS, IT services, recruitment, agencies, professional services |
| Demo data only, drama numbers | The same rules; emails on `.example` |

Nothing is imported from the voice agent: the shared pieces were copied and
adapted, so either can move to its own repository.

## 3. Decisions

**D1. Artifacts until hosting is settled.** The app is a static page plus one
JSON file per demo, published with claude.ai's artifact tools. Inside
claude.ai it can ask Claude (the AI layer) and keep each visitor's changes in
their own private storage. Moving to `nabl.agency/demo/crm` later means
serving the same files behind the Worker (§6).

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

## 5. Next

1. Alex tries the sample, then one real prospect's demo, and amends this plan.
2. The model pass in the scout (free tier) for sites whose offer is only in
   prose.
3. A "Demo sent" stage and a link from n.abl's own CRM to the demo it issued.
4. Hosting (§6), when decided.

## 6. When it moves to a server

Serve `dist/` at `nabl.agency/demo/crm` behind the Worker. The key check moves
server-side: the door posts the key, the Worker hashes it and looks up the
workspace by the same id, checks expiry and revocation, and returns the file.
Visitors' changes move from claude.ai storage to a `crm_` table in the shared
Supabase project (prefix rule as in the voice agent). The AI layer moves to
the free-tier model the voice agent uses, behind the Worker, with the same
tools.
