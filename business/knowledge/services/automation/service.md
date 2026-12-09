# Automation: back-office agent

## In one paragraph

The paperwork around a sale that a person assembles from parts that already
exist. Quotes and proposals built from a price list and a template;
renewals remembered by one person; onboarding packs and contracts sent by
hand; a new lead copied from a form into the CRM and then into a spreadsheet;
client reports pasted together from three dashboards every month. We build
the thing that does it on its own and tells a person only when something
fails. Mostly ordinary code; a model only where messy text has to be read.
The client says "this takes us ages" or "we keep getting this wrong".

## Signals that point here

Seen on their own pages, in their own words, or measured on them:
- "Request a quote", "get a proposal", "free IT audit" or "tell us what you
  need" on standard work: someone builds each answer by hand.
- Managed services, support contracts, licences or retainers sold on terms:
  renewals, true-ups and price rises to track.
- A promise somebody keeps by hand: "a proposal within 48 hours", "your
  account manager will send a monthly report", "onboarding within a week".
- An agency selling outbound, lead generation or appointment setting to
  clients, with reporting to each client promised.
- A recruiter whose page promises shortlists, interview scheduling or
  feedback to clients on a stated turnaround.
- A form to download, fill in and send back (m_forms): credit application,
  new-client form, order form.
- A vacancy for a sales administrator, bid coordinator, account coordinator
  or operations role asking for "advanced Excel".

## Signals that point somewhere else

- The CRM itself is out of date or several sales tools do not talk →
  **software** (the agentic CRM).
- Research, call notes and follow-up drafts for sellers → **ai**.
- Free text read and sorted by meaning, at volume (CVs, RFPs) → **ai**, but
  only if rules cannot do it.
- What the numbers in those reports mean, rather than assembling them →
  **data_analytics**.
- Slow only because nobody was shown the software → training, which this
  pipeline does not score. Say so and score low.
- A signal about the register (an overdue filing, company age) → no service.

## What we would build

Quote and proposal generators from a price list, a template and the CRM
record; renewal registers that warn early and draft the renewal; client
reports that build themselves on a schedule from the tools the data lives
in; lead routing from forms and chat into the CRM with no retyping;
onboarding packs, contracts and welcome emails from one record; cross-checks
(licences billed against licences used, hours billed against hours logged)
that flag only the exceptions.

## What kills it

Visible now, so score low:
- One person, or no sign of staff: nobody's time to save.
- The page names a quoting, PSA or reporting product already doing the job
  (ConnectWise, Autotask, HaloPSA, PandaDoc, a reporting dashboard for
  clients).
- Register distress: see the ceilings in the scale.

Learned on a call, so use for walk_away_if:
- The volume is a handful a month.
- The rules change every time, so nothing repeats.
- Nobody will own the data the automation reads.

## How this specialist scores

- Sector alone (an MSP sells contracts, an agency reports to clients): 30 at
  most.
- One quoted promise kept by hand (a proposal turnaround, a monthly client
  report, a quote request on standard work): 40–55.
- That, plus volume or size in their own words (many clients, several
  account managers, a team page): 55–70.
- A vacancy for the person who does this work by hand, or their own words
  about it taking time: 65–80.
- 80 or more needs that, plus a team big enough for it to matter and nothing
  on the page already doing it.

## The question that settles it

"Which document do you build again and again, and what does it get built
from?"
