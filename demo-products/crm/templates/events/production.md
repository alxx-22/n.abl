# AV, staging and production: CRM blueprint

The starting point for a real CRM build for AV, staging and production: what the demo sets up, the questions to ask the client and the steps to build it.

**Who it is for:** Supply sound, lighting, screens, staging and crew for conferences and live events.

**How the scout recognises one:** "audio visual", "audio-visual", "av hire", "av production", "event production", "technical production", "staging", "stage hire", "lighting hire", "sound hire".

## Words

| Thing | Called |
| --- | --- |
| Deal | Job |
| Company | Client |
| Contact | Contact |
| Value | Job value |
| Sector | Client type |
| Renewal | Repeat job |

## Pipeline: Jobs

Winning new business.

| Stage | Chance of winning | Usual meeting |
| --- | --- | --- |
| Brief received | 10% | Brief call |
| Tech recce | 25% | Tech recce |
| Quote sent | 45% | Quote walk-through |
| Quote revised | 60% | Quote revision call |
| Pencilled in | 75% | Production meeting |
| Confirmed (won) | 100% |  |
| Lost | 0% |  |

## Pipeline: Repeat jobs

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
| Contact | Role | select | Producer, Event manager, Venue technical manager, Decision maker, Accounts |
| Job | Event type | select | Conference, Awards dinner, Product launch, Christmas party, Summer party, Festival, Charity gala, Exhibition, Live stream |
| Job | Event date | date |  |
| Job | Audience | number |  |
| Job | Venue | text |  |
| Job | Show days | number |  |

## Price list

Example prices for the niche: a real build uses the client's own.

| Product | Group | Price | Typical order | What it is |
| --- | --- | --- | --- | --- |
| Conference AV package | Packages | £1,950 a day | 1 to 3 days | Sound, lighting, two screens, a lectern and a technician |
| Sound system | Sound | £650 a day | 1 to 2 days | PA, mixing desk and four radio microphones |
| Lighting rig | Lighting | £850 a day | 1 to 2 days | Stage wash, uplighters and a lighting operator |
| LED screen wall | Video | £2,400 a day | 1 to 2 days | A 5m by 3m LED wall with playback |
| Stage and set | Staging | £3,800 a project | one | Staging, set and branding, designed and built |
| Live streaming | Video | £1,450 a day | 1 to 2 days | Two cameras, vision mixing and a private stream |
| Technician | Crew | £350 a day | 2 to 8 days | Sound, lighting or video technician for a ten-hour day |

## Where business comes from, and why it is lost

**Sources:** Agency referral, Website enquiry, Repeat client, Venue recommendation, Tender, LinkedIn.

**Lost because:** Venue's in-house AV, Over budget, Kit not free on the date, Agency lost the pitch, Event cancelled, Went quiet.

**Up against:** The venue's in-house AV, Another production company, A larger rental house, The agency's usual supplier, Not going ahead.

## Quotes

50% on confirmation, the balance within 30 days of the event. Overtime after a ten-hour day is £45 an hour for each technician. Prices exclude VAT.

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

**Categories:** Kit list changes, Show files and content, Venue access and power, Crew and timings, Payments and invoices, Fault on the day, Complaint.

**Hours:** Monday to Friday 8am to 6pm; crew on site as booked.

| Priority | First reply within | Resolved within |
| --- | --- | --- |
| Urgent | 1 hour | 8 hours |
| High | 4 hours | 24 hours |
| Medium | 8 hours | 2 days |
| Low | 24 hours | 5 days |

**What clients write in about:**

- Two more radio microphones
- Final slides are late
- Power in the ballroom
- What time is the get-in?
- Invoice needs our PO number
- Screen went blank in the keynote
- Overtime on the invoice
- Logo files for the stage

## Website forms

**Contact us** makes a conversation in the inbox. It asks for: Your name; Work email; Phone (optional); Company (optional); How can we help.

**Send us your brief** makes a contact. It asks for: Your name; Work email; Company; What is the event (Conference, Awards dinner, Launch, Festival or outdoor event, Something else); Audience (Up to 100, 101 to 300, 301 to 800, More than 800); Venue (optional); Dates, room and what you need (optional).

**Newsletter sign-up** makes a contact. It asks for: First name (optional); Email.

## Sequences

**New brief**: a recce or a quote within a week.

- Day 0, email: Your production brief
- Day 1, call: Brief call
- Day 4, email: Shows like yours

**After the quote**: a pencil within ten days.

- Day 0, email: Your kit list and quote
- Day 3, call: Quote follow-up call
- Day 7, email: Pencil for your date

**Next year's show**: rebook repeat jobs early.

- Day 0, email sent by a person: Planning next year
- Day 2, task: Pull the show report
- Day 5, call: Rebooking call

**Kept on file**: be asked to quote next time.

- Day 0, email: Thanks for considering us
- Day 45, task: Send the showreel

## Workflows

**Route new inbound leads**: When a contact is created

- Assign an owner, round the sales team
- Set lead status to new
- Create a task: "Call {name} within the hour", due today
- Enrol in the "New brief" sequence

**Confirmed: production meeting**: When a job reaches Confirmed

- Create a task: "Book the production meeting for {name}", due in 2 days
- Open a ticket: "Crew and kit: {name}"
- Notify the owner: "Confirmed: {name}"

**Chase quiet deals**: When a job has had nothing logged for 14 days

- Create a task: "Re-engage {name}", due in 1 day
- Draft an email for approval: "A new angle for {company}"

**Urgent tickets to the service lead**: When a ticket's priority is urgent

- Assign to the head of production
- Notify the owner: "Urgent ticket: {name}"

**Renewal coming up**: When a customer's renewal is 90 days away

- Create a deal in Repeat jobs: "{name}: renewal"
- Create a task: "Send last year's event report to {name}", due in 3 days
- Enrol in the "Next year's show" sequence

**Hot lead alert**: When a lead's score goes over 70

- Set lifecycle stage to Sales qualified
- Notify the owner: "Hot lead: {name}"

**Lost deals: try again in six months** (off at the start): When a job reaches Lost

- Wait 180 days
- Enrol in the "Kept on file" sequence

**"Send us your brief" form**: When someone fills in "Send us your brief"

- If source is referral
- Create a deal in Jobs: "{company}: new enquiry"

## Help articles

- Sending your show files (Content)
- Get-in, get-out and overtime (Crew)
- Power and rigging at your venue (Venues)
- Live streaming (Video)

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

1. Which of these stages do you use, and what has to be true before a job moves on? We assumed: Brief received, Tech recce, Quote sent, Quote revised, Pencilled in.
2. How do you price, and do you quote packages or line by line? We assumed: Conference AV package at £1,950 a day, Sound system at £650 a day, Lighting rig at £850 a day, LED screen wall at £2,400 a day.
3. Where do jobs come from? We assumed: Agency referral, Website enquiry, Repeat client, Venue recommendation, Tender, LinkedIn.
4. Who do you lose to, and why? We assumed these rivals: the venue's in-house AV, another production company, a larger rental house, the agency's usual supplier, not going ahead; and these reasons: venue's in-house AV, over budget, kit not free on the date, agency lost the pitch, event cancelled, went quiet.
5. What do clients ask you most? We assumed: Kit list changes, Show files and content, Venue access and power, Crew and timings, Payments and invoices, Fault on the day, Complaint.
6. What happens once a job is won? We assumed: book the production meeting for the client.
7. What do you record about each job and contact today, and where: spreadsheets, a booking system, email?
8. What does a good month look like: how many jobs, worth how much, and how many enquiries to win them?
9. Which emails may the CRM send on its own, and which must always wait for a person?

## Build steps

1. Set the words: a deal is a "Job", a company a "Client", a contact a "Contact" and a deal's value its "Job value".
2. Create the "Jobs" pipeline with its 7 stages, each stage's chance of winning and its usual meeting.
3. Create the "Repeat jobs" pipeline with its 5 stages, each stage's chance of winning and its usual meeting.
4. Add the 6 custom fields, with their options, and check each against what the client records today.
5. Load the price list: 7 products, with the client's own prices and VAT at 20%.
6. Import their clients and contacts, then their open jobs at the right stage.
7. Connect email and calendar, so emails and meetings are logged without typing.
8. Publish the website forms (Contact us, Send us your brief, Newsletter sign-up) and test each from the client's site.
9. Turn on the help desk with these categories and reply times, and write the help articles from the client's own policies.
10. Switch on the 7 workflows and 4 sequences one at a time, after the client has read each email.
11. Start every agent in suggest mode. After two weeks, let the ones the team trusts make small changes on their own.
12. Train the team: one session for selling, one for service, and a weekly look at the forecast for the first month.
