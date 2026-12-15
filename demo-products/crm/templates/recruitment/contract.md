# Contract and temporary staffing: CRM blueprint

The starting point for a real CRM build for contract and temporary staffing: what the demo sets up, the questions to ask the client and the steps to build it.

**Who it is for:** Place contractors and temps and earn a margin on every day they work.

**How the scout recognises one:** "contract recruitment", "contractors", "day rate", "day rates", "interim", "temporary staff", "temps", "timesheets", "ir35", "umbrella".

## Words

| Thing | Called |
| --- | --- |
| Deal | Requirement |
| Company | Client |
| Contact | Hiring manager |
| Value | Margin |

## Pipeline: Sales

Winning new business.

| Stage | Chance of winning | Usual meeting |
| --- | --- | --- |
| Lead | 5% | Discovery call |
| Requirement taken | 20% | Demo |
| Terms agreed | 35% | Demo |
| CVs sent | 50% | Proposal walk-through |
| Interviews | 65% | Proposal walk-through |
| Offer and checks | 85% | Decision meeting |
| Started (won) | 100% |  |
| Lost | 0% |  |

## Pipeline: Extensions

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
| Hiring manager | Hires for | text |  |
| Requirement | Day rate (£) | number |  |
| Requirement | Margin a day (£) | number |  |
| Requirement | Length (days) | number |  |
| Requirement | IR35 | select | Inside, Outside, Not set |

## Price list

Example prices for the niche: a real build uses the client's own.

| Product | Group | Price | Typical order | What it is |
| --- | --- | --- | --- | --- |
| Contractor placement | Contract | £95 a day | 60 to 180 days | Our margin on each day a contractor works |
| Interim manager | Interim | £140 a day | 40 to 120 days | Our margin on each day of an interim assignment |
| Temporary staff | Temporary | £4 an hour | 300 to 1500 hours | Our margin on each hour a temp works |
| Temp to perm conversion | Permanent | £3,500 one-off | one | A fee when a temp or contractor joins the client |

## Where business comes from, and why it is lost

**Sources:** Job board signal, Existing client, Referral, Outbound, LinkedIn, Inbound.

**Lost because:** Filled by another agency, Filled internally, Role withdrawn, Fee, No response.

**Up against:** Another agency, A preferred supplier list, A managed service provider, Hiring permanent instead, Doing without.

## Quotes

Payment within 30 days of invoice. Prices exclude VAT.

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

**Categories:** Timesheets, Contractor query, Invoice query, IR35, Extension, Compliance.

**Hours:** Monday to Friday, 9am to 5.30pm.

| Priority | First reply within | Resolved within |
| --- | --- | --- |
| Urgent | 1 hour | 8 hours |
| High | 4 hours | 24 hours |
| Medium | 8 hours | 2 days |
| Low | 24 hours | 5 days |

**What clients write in about:**

- Timesheet not approved
- Contractor asking about holiday
- Invoice shows the wrong rate
- Status determination for the new role
- Extend for three months
- Right to work check

## Website forms

**Contact us** makes a conversation in the inbox. It asks for: Your name; Work email; Phone (optional); Company (optional); How can we help.

**Register a vacancy** makes a contact. It asks for: Your name; Work email; Company; Company size (1 to 10, 11 to 50, 51 to 200, 201 to 500, More than 500); What are you looking for (optional).

**Newsletter sign-up** makes a contact. It asks for: First name (optional); Email.

## Sequences

**New inbound lead**: book a first call within a week of the enquiry.

- Day 0, email: Your enquiry about Temp to perm conversion
- Day 1, call: Qualifying call
- Day 3, email: How saas teams use Temp to perm conversion
- Day 5, linkedin: Connect on LinkedIn
- Day 9, email: Shall I close this off?

**After the proposal**: get to a decision by the close date.

- Day 0, email sent by a person: Your proposal from us
- Day 2, call: Walk through the proposal
- Day 5, email sent by a person: Answers to the usual questions
- Day 6, task: Check whether finance need anything
- Day 10, email sent by a person: A decision by the end of the month?

**Renewal outreach**: renew, and find room to grow.

- Day 0, email sent by a person: Your renewal with us
- Day 3, task: Prepare a value summary
- Day 4, call: Renewal call
- Day 6, email sent by a person: Renewal terms

**Win back lost deals**: reopen the conversation six months on.

- Day 0, email: Six months on
- Day 5, linkedin: Engage on LinkedIn
- Day 12, email: One thing that might change the answer

## Workflows

**Route new inbound leads**: When a hiring manager is created

- Assign an owner, round the sales team
- Set lead status to new
- Create a task: "Call {name} within the hour", due today
- Enrol in the "New inbound lead" sequence

**Won: hand over to delivery**: When a requirement reaches Started

- Create a task: "Book the kick-off call for {name}", due in 2 days
- Open a ticket: "Onboarding: {name}"
- Notify the owner: "Won: {name}"

**Chase quiet deals**: When a requirement has had nothing logged for 14 days

- Create a task: "Re-engage {name}", due in 1 day
- Draft an email for approval: "A new angle for {company}"

**Urgent tickets to the service lead**: When a ticket's priority is urgent

- Assign to the customer success lead
- Notify the owner: "Urgent ticket: {name}"

**Renewal coming up**: When a customer's renewal is 90 days away

- Create a deal in Extensions: "{name}: renewal"
- Create a task: "Prepare a value summary for {name}", due in 3 days
- Enrol in the "Renewal outreach" sequence

**Hot lead alert**: When a lead's score goes over 70

- Set lifecycle stage to Sales qualified
- Notify the owner: "Hot lead: {name}"

**Lost deals: try again in six months** (off at the start): When a requirement reaches Lost

- Wait 180 days
- Enrol in the "Win back lost deals" sequence

**"Register a vacancy" form**: When someone fills in "Register a vacancy"

- If source is referral
- Create a deal in Sales: "{company}: new enquiry"

## Help articles

- How our process works (Clients)
- Submitting contractor timesheets (Contractors)
- Raising an invoice query (Billing)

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

1. Which of these stages do you use, and what has to be true before a requirement moves on? We assumed: Lead, Requirement taken, Terms agreed, CVs sent, Interviews, Offer and checks.
2. How do you price, and do you quote packages or line by line? We assumed: Contractor placement at £95 a day, Interim manager at £140 a day, Temporary staff at £4 an hour, Temp to perm conversion at £3,500 one-off.
3. Where do requirements come from? We assumed: Job board signal, Existing client, Referral, Outbound, LinkedIn, Inbound.
4. Who do you lose to, and why? We assumed these rivals: another agency, a preferred supplier list, a managed service provider, hiring permanent instead, doing without; and these reasons: filled by another agency, filled internally, role withdrawn, fee, no response.
5. What do clients ask you most? We assumed: Timesheets, Contractor query, Invoice query, IR35, Extension, Compliance.
6. What happens once a requirement is won?
7. What do you record about each requirement and hiring manager today, and where: spreadsheets, a booking system, email?
8. What does a good month look like: how many requirements, worth how much, and how many enquiries to win them?
9. Which emails may the CRM send on its own, and which must always wait for a person?

## Build steps

1. Set the words: a deal is a "Requirement", a company a "Client", a contact a "Hiring manager" and a deal's value its "Margin".
2. Create the "Sales" pipeline with its 8 stages, each stage's chance of winning and its usual meeting.
3. Create the "Extensions" pipeline with its 5 stages, each stage's chance of winning and its usual meeting.
4. Add the 5 custom fields, with their options, and check each against what the client records today.
5. Load the price list: 4 products, with the client's own prices and VAT at 20%.
6. Import their clients and hiring managers, then their open requirements at the right stage.
7. Connect email and calendar, so emails and meetings are logged without typing.
8. Publish the website forms (Contact us, Register a vacancy, Newsletter sign-up) and test each from the client's site.
9. Turn on the help desk with these categories and reply times, and write the help articles from the client's own policies.
10. Switch on the 7 workflows and 4 sequences one at a time, after the client has read each email.
11. Start every agent in suggest mode. After two weeks, let the ones the team trusts make small changes on their own.
12. Train the team: one session for selling, one for service, and a weekly look at the forecast for the first month.
