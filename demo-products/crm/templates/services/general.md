# Professional services: CRM blueprint

The starting point for a real CRM build for professional services: what the demo sets up, the questions to ask the client and the steps to build it.

**Who it is for:** Any firm that quotes for its work and wins it in meetings.

**How the scout recognises one:** "our services", "request a quote", "get a quote", "book a consultation", "professional services".

## Words

| Thing | Called |
| --- | --- |
| Deal | Deal |
| Company | Company |
| Contact | Contact |
| Value | Value |

## Pipeline: Sales

Winning new business.

| Stage | Chance of winning | Usual meeting |
| --- | --- | --- |
| New lead | 5% | Discovery call |
| Qualified | 20% | Demo |
| Meeting | 40% | Demo |
| Proposal | 60% | Proposal walk-through |
| Negotiation | 80% | Decision meeting |
| Won | 100% |  |
| Lost | 0% |  |

## Custom fields

| On | Field | Type | Options |
| --- | --- | --- | --- |
| Contact | Role | select | Decision maker, Influencer, Other |
| Deal | Urgency | select | This month, This quarter, Later |

## Price list

Example prices for the niche: a real build uses the client's own.

| Product | Group | Price | Typical order | What it is |
| --- | --- | --- | --- | --- |
| Standard service | Services | £1,500 a project | 1 to 3 qty | Our core service, priced per engagement |
| Monthly support plan | Plans | £350 a month | 6 to 12 months | Ongoing support each month |
| Consultation | Services | £750 a day | 1 to 5 days | A day with a specialist |

## Where business comes from, and why it is lost

**Sources:** Website enquiry, Referral, Outbound, Repeat customer, Event, Phone.

**Lost because:** Price, Chose a competitor, No decision, Timing, Not a fit.

**Up against:** Incumbent provider, A cheaper rival, A larger rival, In-house team, Doing nothing.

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

**Categories:** Booking change, Quote question, Billing, Complaint, Aftercare, General enquiry.

**Hours:** Monday to Friday, 9am to 5.30pm.

| Priority | First reply within | Resolved within |
| --- | --- | --- |
| Urgent | 1 hour | 8 hours |
| High | 4 hours | 24 hours |
| Medium | 8 hours | 2 days |
| Low | 24 hours | 5 days |

**What clients write in about:**

- Not happy with the work

## Website forms

**Contact us** makes a conversation in the inbox. It asks for: Your name; Work email; Phone (optional); Company (optional); How can we help.

**Request a quote** makes a contact. It asks for: Your name; Work email; Company; Company size (1 to 10, 11 to 50, 51 to 200, 201 to 500, More than 500); What are you looking for (optional).

**Newsletter sign-up** makes a contact. It asks for: First name (optional); Email.

## Sequences

**New inbound lead**: book a first call within a week of the enquiry.

- Day 0, email: Your enquiry about Standard service
- Day 1, call: Qualifying call
- Day 3, email: How construction teams use Standard service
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

**Route new inbound leads**: When a contact is created

- Assign an owner, round the sales team
- Set lead status to new
- Create a task: "Call {name} within the hour", due today
- Enrol in the "New inbound lead" sequence

**Won: hand over to delivery**: When a deal reaches Won

- Create a task: "Book the kick-off call for {name}", due in 2 days
- Open a ticket: "Onboarding: {name}"
- Notify the owner: "Won: {name}"

**Chase quiet deals**: When a deal has had nothing logged for 14 days

- Create a task: "Re-engage {name}", due in 1 day
- Draft an email for approval: "A new angle for {company}"

**Urgent tickets to the service lead**: When a ticket's priority is urgent

- Assign to the customer success lead
- Notify the owner: "Urgent ticket: {name}"

**Hot lead alert**: When a lead's score goes over 70

- Set lifecycle stage to Sales qualified
- Notify the owner: "Hot lead: {name}"

**Lost deals: try again in six months** (off at the start): When a deal reaches Lost

- Wait 180 days
- Enrol in the "Win back lost deals" sequence

**"Request a quote" form**: When someone fills in "Request a quote"

- If source is referral
- Create a deal in Sales: "{company}: new enquiry"

## Help articles

- Changing a booking (Bookings)
- What happens after your visit (Aftercare)
- Paying an invoice (Billing)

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

Help desk, Marketing, Quotes, Sequences.

## Questions for the client

1. Which of these stages do you use, and what has to be true before a deal moves on? We assumed: New lead, Qualified, Meeting, Proposal, Negotiation.
2. How do you price, and do you quote packages or line by line? We assumed: Standard service at £1,500 a project, Monthly support plan at £350 a month, Consultation at £750 a day.
3. Where do deals come from? We assumed: Website enquiry, Referral, Outbound, Repeat customer, Event, Phone.
4. Who do you lose to, and why? We assumed these rivals: incumbent provider, a cheaper rival, a larger rival, in-house team, doing nothing; and these reasons: price, chose a competitor, no decision, timing, not a fit.
5. What do companies ask you most? We assumed: Booking change, Quote question, Billing, Complaint, Aftercare, General enquiry.
6. What happens once a deal is won?
7. What do you record about each deal and contact today, and where: spreadsheets, a booking system, email?
8. What does a good month look like: how many deals, worth how much, and how many enquiries to win them?
9. Which emails may the CRM send on its own, and which must always wait for a person?

## Build steps

1. Set the words: a deal is a "Deal", a company a "Company", a contact a "Contact" and a deal's value its "Value".
2. Create the "Sales" pipeline with its 7 stages, each stage's chance of winning and its usual meeting.
3. Add the 2 custom fields, with their options, and check each against what the client records today.
4. Load the price list: 3 products, with the client's own prices and VAT at 20%.
5. Import their companies and contacts, then their open deals at the right stage.
6. Connect email and calendar, so emails and meetings are logged without typing.
7. Publish the website forms (Contact us, Request a quote, Newsletter sign-up) and test each from the client's site.
8. Turn on the help desk with these categories and reply times, and write the help articles from the client's own policies.
9. Switch on the 6 workflows and 4 sequences one at a time, after the client has read each email.
10. Start every agent in suggest mode. After two weeks, let the ones the team trusts make small changes on their own.
11. Train the team: one session for selling, one for service, and a weekly look at the forecast for the first month.
