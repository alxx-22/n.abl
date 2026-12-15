# Accountants and bookkeepers: CRM blueprint

The starting point for a real CRM build for accountants and bookkeepers: what the demo sets up, the questions to ask the client and the steps to build it.

**Who it is for:** Win clients for monthly accounting, payroll and tax, and review fees each year.

**How the scout recognises one:** "accountants", "chartered accountants", "bookkeeping", "bookkeepers", "tax returns", "self assessment", "vat returns", "payroll", "year-end accounts", "making tax digital".

## Words

| Thing | Called |
| --- | --- |
| Deal | Engagement |
| Company | Client |
| Contact | Contact |
| Value | Annual fee |
| Renewal | Fee review |

## Pipeline: Sales

Winning new business.

| Stage | Chance of winning | Usual meeting |
| --- | --- | --- |
| Enquiry | 5% | Discovery call |
| Discovery call | 20% | Demo |
| Fee proposal | 45% | Proposal walk-through |
| Engagement letter sent | 75% | Decision meeting |
| Signed (won) | 100% |  |
| Lost | 0% |  |

## Pipeline: Annual fee reviews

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
| Contact | Role | select | Director, Finance lead, Bookkeeper, Other |
| Engagement | Main service | select | Monthly accounting, Year-end accounts, Bookkeeping, Payroll, Tax |
| Engagement | Year end | date |  |
| Engagement | Switching from | select | Another accountant, An online accountant, Doing it themselves, New company |

## Price list

Example prices for the niche: a real build uses the client's own.

| Product | Group | Price | Typical order | What it is |
| --- | --- | --- | --- | --- |
| Monthly accounting package | Packages | £295 a month | 12 months | Bookkeeping, VAT returns, year-end accounts and corporation tax |
| Bookkeeping | Bookkeeping | £180 a month | 12 months | Bank and receipts kept up to date in your software |
| Payroll | Payroll | £6 per user a month | 5 to 80 users | Payslips, pensions and filings, per employee |
| Self assessment tax return | Tax | £350 one-off | 1 to 2 qty | Personal tax return for a director |
| Management accounts | Advisory | £250 a month | 12 months | Monthly figures with a short commentary |
| R&D tax claim | Tax | £3,500 one-off | one | Research and development relief, prepared and filed |

## Where business comes from, and why it is lost

**Sources:** Website enquiry, Bank referral, Client referral, Software partner, Networking event, Outbound.

**Lost because:** Stayed with their accountant, Fee, Chose an online accountant, Doing it themselves, No decision.

**Up against:** Their current accountant, An online accountant, A larger firm, Doing it themselves, No change.

## Quotes

Fees are paid monthly by direct debit. We review fees once a year with you. Fees exclude VAT.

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

**Categories:** Tax return, VAT return, Payroll, Bookkeeping question, HMRC letter, Billing, Deadline.

**Hours:** Monday to Friday, 9am to 5.30pm.

| Priority | First reply within | Resolved within |
| --- | --- | --- |
| Urgent | 1 hour | 8 hours |
| High | 4 hours | 24 hours |
| Medium | 8 hours | 2 days |
| Low | 24 hours | 5 days |

**What clients write in about:**

- Tax return deadline
- VAT return looks high
- New starter on payroll
- Which account for a new van?
- Letter from HMRC
- Invoice question

## Website forms

**Contact us** makes a conversation in the inbox. It asks for: Your name; Work email; Phone (optional); Company (optional); How can we help.

**Get a fixed-fee quote** makes a contact. It asks for: Your name; Email; Phone (optional); You are (A sole trader, A partnership, A limited company, A landlord, An individual); What do you need (Year-end accounts, Tax return, Bookkeeping, VAT returns, Payroll, All of it); Anything else we should know (optional).

**Newsletter sign-up** makes a contact. It asks for: First name (optional); Email.

## Sequences

**New inbound lead**: book a first call within a week of the enquiry.

- Day 0, email: Your enquiry about R&D tax claim
- Day 1, call: Qualifying call
- Day 3, email: How construction teams use R&D tax claim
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

**Won: hand over to delivery**: When an engagement reaches Signed

- Create a task: "Book the kick-off call for {name}", due in 2 days
- Open a ticket: "Onboarding: {name}"
- Notify the owner: "Won: {name}"

**Chase quiet deals**: When an engagement has had nothing logged for 14 days

- Create a task: "Re-engage {name}", due in 1 day
- Draft an email for approval: "A new angle for {company}"

**Urgent tickets to the service lead**: When a ticket's priority is urgent

- Assign to the customer success lead
- Notify the owner: "Urgent ticket: {name}"

**Renewal coming up**: When a customer's renewal is 90 days away

- Create a deal in Annual fee reviews: "{name}: renewal"
- Create a task: "Prepare a value summary for {name}", due in 3 days
- Enrol in the "Renewal outreach" sequence

**Hot lead alert**: When a lead's score goes over 70

- Set lifecycle stage to Sales qualified
- Notify the owner: "Hot lead: {name}"

**Lost deals: try again in six months** (off at the start): When an engagement reaches Lost

- Wait 180 days
- Enrol in the "Win back lost deals" sequence

**"Get a fixed-fee quote" form**: When someone fills in "Get a fixed-fee quote"

- If source is referral
- Create a deal in Sales: "{name}: new client"

## Help articles

- Switching to us from another accountant (Getting started)
- Key dates in the year (Deadlines)
- Sending us your records (Bookkeeping)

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

1. Which of these stages do you use, and what has to be true before an engagement moves on? We assumed: Enquiry, Discovery call, Fee proposal, Engagement letter sent.
2. How do you price, and do you quote packages or line by line? We assumed: Monthly accounting package at £295 a month, Bookkeeping at £180 a month, Payroll at £6 per user a month, Self assessment tax return at £350 one-off.
3. Where do engagements come from? We assumed: Website enquiry, Bank referral, Client referral, Software partner, Networking event, Outbound.
4. Who do you lose to, and why? We assumed these rivals: their current accountant, an online accountant, a larger firm, doing it themselves, no change; and these reasons: stayed with their accountant, fee, chose an online accountant, doing it themselves, no decision.
5. What do clients ask you most? We assumed: Tax return, VAT return, Payroll, Bookkeeping question, HMRC letter, Billing, Deadline.
6. What happens once an engagement is won?
7. What do you record about each engagement and contact today, and where: spreadsheets, a booking system, email?
8. What does a good month look like: how many engagements, worth how much, and how many enquiries to win them?
9. Which emails may the CRM send on its own, and which must always wait for a person?

## Build steps

1. Set the words: a deal is a "Engagement", a company a "Client", a contact a "Contact" and a deal's value its "Annual fee".
2. Create the "Sales" pipeline with its 6 stages, each stage's chance of winning and its usual meeting.
3. Create the "Annual fee reviews" pipeline with its 5 stages, each stage's chance of winning and its usual meeting.
4. Add the 4 custom fields, with their options, and check each against what the client records today.
5. Load the price list: 6 products, with the client's own prices and VAT at 20%.
6. Import their clients and contacts, then their open engagements at the right stage.
7. Connect email and calendar, so emails and meetings are logged without typing.
8. Publish the website forms (Contact us, Get a fixed-fee quote, Newsletter sign-up) and test each from the client's site.
9. Turn on the help desk with these categories and reply times, and write the help articles from the client's own policies.
10. Switch on the 7 workflows and 4 sequences one at a time, after the client has read each email.
11. Start every agent in suggest mode. After two weeks, let the ones the team trusts make small changes on their own.
12. Train the team: one session for selling, one for service, and a weekly look at the forecast for the first month.
