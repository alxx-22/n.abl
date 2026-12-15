# Corporate events and conferences: CRM blueprint

The starting point for a real CRM build for corporate events and conferences: what the demo sets up, the questions to ask the client and the steps to build it.

**Who it is for:** Run conferences, awards dinners and staff parties for companies.

**How the scout recognises one:** "conference management", "corporate events", "corporate event", "awards dinner", "awards ceremony", "delegates", "delegate", "incentive travel", "team building", "away day".

## Words

| Thing | Called |
| --- | --- |
| Deal | Event |
| Company | Client |
| Contact | Contact |
| Value | Event value |
| Sector | Sector |
| Renewal | Annual event |

## Pipeline: Events

Winning new business.

| Stage | Chance of winning | Usual meeting |
| --- | --- | --- |
| Brief received | 10% | Brief call |
| Discovery call | 20% | Discovery call |
| Proposal and costs | 40% | Proposal walk-through |
| Pitch | 60% | Pitch |
| Contract | 80% | Contract call |
| Confirmed (won) | 100% |  |
| Lost | 0% |  |

## Pipeline: Annual events

Keeping and growing clients.

| Stage | Chance of winning |
| --- | --- |
| Renewal due | 40% |
| In conversation | 60% |
| Terms sent | 80% |
| Renewed (won) | 100% |
| Not renewing (lost) | 0% |

## Custom fields

| On | Field | Type | Options |
| --- | --- | --- | --- |
| Contact | Role | select | Event organiser, Decision maker, PA or EA, Procurement, Accounts |
| Event | Event type | select | Conference, Awards dinner, Christmas party, Summer party, Product launch, Team away day, Client hospitality, Charity gala |
| Event | Event date | date |  |
| Event | Delegates | number |  |
| Event | Venue | text |  |
| Event | Budget (£) | number |  |

## Price list

Example prices for the niche: a real build uses the client's own.

| Product | Group | Price | Typical order | What it is |
| --- | --- | --- | --- | --- |
| Conference management | Conferences | £14,500 a project | one | Venue, delegates, speakers, AV and our team on the day |
| Awards dinner production | Awards | £12,000 a project | one | Theme, run of show, staging, host and our team on the night |
| Staff party management | Parties | £6,500 a project | one | Christmas and summer parties for the whole company |
| Team away day | Team days | £4,200 a project | one | A day out of the office, planned and hosted |
| Product launch | Launches | £8,500 a project | one | Concept, venue, guest list and production for a launch |
| Client hospitality day | Hospitality | £5,500 a project | one | A client day or evening out, planned and hosted end to end |
| Venue finding | Venues | £950 one-off | one | A shortlist of venues, visits arranged and rates agreed |
| Delegate registration | Delegates | £12 per person | 60 to 400 people | Online sign-up, badges and the welcome desk |
| Event staff | Staffing | £240 a day | 2 to 12 days | Hosts, registration and floor managers, each a day |

## Where business comes from, and why it is lost

**Sources:** Website enquiry, Repeat client, Referral, LinkedIn, Tender, Venue partner.

**Lost because:** Lost the pitch, Budget cut, Event cancelled, Went with the venue's own team, Kept it in-house, Went quiet.

**Up against:** Another agency, The venue's own events team, An in-house events team, A larger agency, Not going ahead.

## Quotes

50% on signing, the balance 30 days before the event. Venue and supplier costs are passed on at cost, plus our management fee. Prices exclude VAT.

Valid for 30 days; discounts over 15% need approval.

## Lead scoring

| Rule | Points |
| --- | --- |
| In a target sector | +30 |
| Company size in range | +20 |
| Senior job title | +10 |
| Came from a referral or partner | +10 |
| Each logged touch, up to 20 | +3 |
| Active in the last 7 days | +20 |
| Active in the last 21 days | +12 |
| Has replied to us | +6 |
| Filled in a form | +8 |
| Has a meeting booked | +10 |

Marketing qualified at 50 points, sales qualified at 70.

## Help desk

**Categories:** Delegate numbers, Registration and badges, Venue, rooms and catering, Agenda changes, Payments and invoices, On the day, Complaint.

**Hours:** Monday to Friday 9am to 6pm, and on event days.

| Priority | First reply within | Resolved within |
| --- | --- | --- |
| Urgent | 1 hour | 8 hours |
| High | 4 hours | 24 hours |
| Medium | 8 hours | 2 days |
| Low | 24 hours | 5 days |

**What clients write in about:**

- Twenty more delegates
- Badges show old job titles
- Rooming list for the speakers
- Keynote moved to the afternoon
- Invoice needs our PO number
- Lost sound during the panel
- Long queues at registration
- Dietary needs for the awards dinner

## Website forms

**Contact us** makes a conversation in the inbox. It asks for: Your name; Work email; Phone (optional); Company (optional); How can we help.

**Send us your brief** makes a contact. It asks for: Your name; Work email; Company; Phone (optional); What are you planning (Conference, Awards dinner, Staff party, Product launch, Something else); Delegates (Up to 100, 101 to 250, 251 to 500, More than 500); Dates, budget and anything else (optional).

**Newsletter sign-up** makes a contact. It asks for: First name (optional); Email.

## Sequences

**New brief**: book a discovery call within a week.

- Day 0, email: Your event brief
- Day 1, call: Discovery call
- Day 4, email: Events like yours

**After the proposal**: a decision within two weeks.

- Day 0, email: Your proposal and costs
- Day 3, call: Proposal follow-up call
- Day 8, email: Holding the venue

**Next year's event**: rebook annual events four months ahead.

- Day 0, email sent by a person: Planning next year
- Day 2, task: Pull the delegate feedback
- Day 5, call: Rebooking call

**Next time**: be first on the list for the next brief.

- Day 0, email: How did it go?
- Day 30, task: Invite them to the showcase

## Workflows

**Route new inbound leads**: When a contact is created

- Assign an owner, round the sales team
- Set lead status to new
- Create a task: "Call {name} within the hour", due today
- Enrol in the "New brief" sequence

**Confirmed: kick-off**: When an event reaches Confirmed

- Create a task: "Book the kick-off meeting for {name}", due in 2 days
- Open a ticket: "Planning: {name}"
- Notify the owner: "Confirmed: {name}"

**Chase quiet deals**: When an event has had nothing logged for 14 days

- Create a task: "Re-engage {name}", due in 1 day
- Draft an email for approval: "A new angle for {company}"

**Urgent tickets to the service lead**: When a ticket's priority is urgent

- Assign to the client services director
- Notify the owner: "Urgent ticket: {name}"

**Renewal coming up**: When a customer's renewal is 90 days away

- Create a deal in Annual events: "{name}: renewal"
- Create a task: "Send last year's event report to {name}", due in 3 days
- Enrol in the "Next year's event" sequence

**Hot lead alert**: When a lead's score goes over 70

- Set lifecycle stage to Sales qualified
- Notify the owner: "Hot lead: {name}"

**Lost deals: try again in six months** (off at the start): When an event reaches Lost

- Wait 180 days
- Enrol in the "Next time" sequence

**"Send us your brief" form**: When someone fills in "Send us your brief"

- If source is referral
- Create a deal in Events: "{company}: new enquiry"

## Help articles

- How we price an event (Costs)
- Delegate registration (Delegates)
- Changing the agenda (Planning)
- Hybrid and live-streamed sessions (Production)

## AI agents

| Agent | What it does | At the start |
| --- | --- | --- |
| Follow-up writer | Spots deals gone quiet and drafts a follow-up with a fresh angle, never "just checking in". | suggests |
| Pipeline keeper | Moves close dates that have passed, flags deals stuck in a stage and sets missing next steps. | suggests |
| Lead qualifier | Scores new leads, gives each an owner, marks the hot ones sales-qualified and drafts the first reply. | suggests |
| Service triage | Sorts new tickets by category and priority, routes them and drafts replies from your help articles and policies. | suggests |
| Renewals watcher | Opens a renewal deal ahead of each renewal date and flags customers whose health is slipping. | suggests |
| Data steward | Finds duplicate contacts to merge and records with no owner. | suggests |
| Deal coach | Reads each big deal like a sales manager: one contact, a rival with no decision maker, no quote yet. | suggests |
| Meeting logger | Logs calls from the calendar and asks you to write up meetings that happened with no notes. | suggests |
| Meeting prep | Writes a one-page brief before each meeting: who is coming, where the deal stands, what to ask. | suggests |
| Forecast analyst | Reads the pipeline each week and writes what moved, what slipped and what is at risk. | suggests |

Emails and replies always wait for a person. Every change an agent makes says why and can be undone.

## Dashboards

**Sales overview:** Open pipeline, Won in the last 90 days, Deals won in the last 90 days, Revenue won by month, Won by owner, last 90 days, Open pipeline by stage, Activity in the last 30 days, Where won revenue comes from, Why we lose, Open deals by forecast category.

**Service:** Open tickets, Average satisfaction (out of 5), Tickets in the last 90 days, Tickets opened by week, Open tickets by priority, Tickets by category, last 90 days, Tickets by channel.

**Marketing:** New contacts in the last 30 days, Contacts by lifecycle stage, New contacts by week, Contacts by source, Won revenue by campaign.

## Modules

Help desk, Marketing, Quotes, Sequences, Renewals.

## Questions for the client

1. Which of these stages do you use, and what has to be true before an event moves on? We assumed: Brief received, Discovery call, Proposal and costs, Pitch, Contract.
2. How do you price, and do you quote packages or line by line? We assumed: Conference management at £14,500 a project, Awards dinner production at £12,000 a project, Staff party management at £6,500 a project, Team away day at £4,200 a project.
3. Where do events come from? We assumed: Website enquiry, Repeat client, Referral, LinkedIn, Tender, Venue partner.
4. Who do you lose to, and why? We assumed these rivals: another agency, the venue's own events team, an in-house events team, a larger agency, not going ahead; and these reasons: lost the pitch, budget cut, event cancelled, went with the venue's own team, kept it in-house, went quiet.
5. What do clients ask you most? We assumed: Delegate numbers, Registration and badges, Venue, rooms and catering, Agenda changes, Payments and invoices, On the day, Complaint.
6. What happens once an event is won? We assumed: book the kick-off meeting for the client.
7. What do you record about each event and contact today, and where: spreadsheets, a booking system, email?
8. What does a good month look like: how many events, worth how much, and how many enquiries to win them?
9. Which emails may the CRM send on its own, and which must always wait for a person?

## Build steps

1. Set the words: a deal is a "Event", a company a "Client", a contact a "Contact" and a deal's value its "Event value".
2. Create the "Events" pipeline with its 7 stages, each stage's chance of winning and its usual meeting.
3. Create the "Annual events" pipeline with its 5 stages, each stage's chance of winning and its usual meeting.
4. Add the 6 custom fields, with their options, and check each against what the client records today.
5. Load the price list: 9 products, with the client's own prices and VAT at 20%.
6. Import their clients and contacts, then their open events at the right stage.
7. Connect email and calendar, so emails and meetings are logged without typing.
8. Publish the website forms (Contact us, Send us your brief, Newsletter sign-up) and test each from the client's site.
9. Turn on the help desk with these categories and reply times, and write the help articles from the client's own policies.
10. Switch on the 7 workflows and 4 sequences one at a time, after the client has read each email.
11. Start every agent in suggest mode. After two weeks, let the ones the team trusts make small changes on their own.
12. Train the team: one session for selling, one for service, and a weekly look at the forecast for the first month.
