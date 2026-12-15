# Self-serve software: CRM blueprint

The starting point for a real CRM build for self-serve software: what the demo sets up, the questions to ask the client and the steps to build it.

**Who it is for:** Software people sign up for themselves, with a sales team helping bigger teams upgrade.

**How the scout recognises one:** "start free", "free plan", "free forever", "no credit card", "sign up free", "get started free", "self-serve", "upgrade anytime", "cancel anytime", "freemium".

## Words

| Thing | Called |
| --- | --- |
| Deal | Deal |
| Company | Account |
| Contact | Contact |
| Value | Annual value |

## Pipeline: Sales

Winning new business.

| Stage | Chance of winning | Usual meeting |
| --- | --- | --- |
| Product qualified | 10% | Discovery call |
| Discovery call | 25% | Demo |
| Team trial | 45% | Demo |
| Proposal | 65% | Proposal walk-through |
| Negotiation | 80% | Decision meeting |
| Closed won | 100% |  |
| Closed lost | 0% |  |

## Pipeline: Renewals and expansion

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
| Contact | Buying role | select | Admin, Power user, Decision maker, User |
| Deal | Seats | number |  |
| Deal | Plan today | select | Free, Pro, Team |

## Price list

Example prices for the niche: a real build uses the client's own.

| Product | Group | Price | Typical order | What it is |
| --- | --- | --- | --- | --- |
| Pro | Plans | £12 per user a month | 3 to 25 users | For individuals and small teams |
| Team | Plans | £24 per user a month | 10 to 80 users | Shared workspaces, permissions and integrations |
| Business | Plans | £39 per user a month | 40 to 250 users | SSO, audit logs and priority support |
| Onboarding workshop | Services | £1,200 one-off | one | A half-day to set up workspaces and train admins |

## Where business comes from, and why it is lost

**Sources:** Free sign-up, Product usage, Upgrade request, Content download, Partner referral, Community.

**Lost because:** Stayed on the free plan, Went with a competitor, No budget this year, Missing a feature, Too few active users.

**Up against:** A free tool, Spreadsheets, A bigger platform, Build in-house, Doing nothing.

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

**Categories:** Login and access, Bug report, Billing, Integrations, Data import, Feature request, Account changes.

**Hours:** Monday to Friday, 9am to 5.30pm.

| Priority | First reply within | Resolved within |
| --- | --- | --- |
| Urgent | 1 hour | 8 hours |
| High | 4 hours | 24 hours |
| Medium | 8 hours | 2 days |
| Low | 24 hours | 5 days |

**What clients write in about:**

- Can't log in after a password reset
- Report export stops at 1,000 rows
- Invoice shows the wrong number of seats
- Calendar sync has stopped
- Help importing last year's data
- Is single sign-on available?
- Remove a leaver's access today
- Dashboards very slow this morning

## Website forms

**Contact us** makes a conversation in the inbox. It asks for: Your name; Work email; Phone (optional); Company (optional); How can we help.

**Book a demo** makes a contact. It asks for: Your name; Work email; Company; Company size (1 to 10, 11 to 50, 51 to 200, 201 to 500, More than 500); What are you looking for (optional).

**Newsletter sign-up** makes a contact. It asks for: First name (optional); Email.

## Sequences

**New inbound lead**: book a first call within a week of the enquiry.

- Day 0, email: Your enquiry about Onboarding workshop
- Day 1, call: Qualifying call
- Day 3, email: How accountancy teams use Onboarding workshop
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

**Won: hand over to delivery**: When a deal reaches Closed won

- Create a task: "Book the kick-off call for {name}", due in 2 days
- Open a ticket: "Onboarding: {name}"
- Notify the owner: "Won: {name}"

**Chase quiet deals**: When a deal has had nothing logged for 14 days

- Create a task: "Re-engage {name}", due in 1 day
- Draft an email for approval: "A new angle for {company}"

**Urgent tickets to the service lead**: When a ticket's priority is urgent

- Assign to the customer success lead
- Notify the owner: "Urgent ticket: {name}"

**Renewal coming up**: When a customer's renewal is 90 days away

- Create a deal in Renewals and expansion: "{name}: renewal"
- Create a task: "Prepare a value summary for {name}", due in 3 days
- Enrol in the "Renewal outreach" sequence

**Hot lead alert**: When a lead's score goes over 70

- Set lifecycle stage to Sales qualified
- Notify the owner: "Hot lead: {name}"

**Lost deals: try again in six months** (off at the start): When a deal reaches Closed lost

- Wait 180 days
- Enrol in the "Win back lost deals" sequence

**"Book a demo" form**: When someone fills in "Book a demo"

- If source is referral
- Create a deal in Sales: "{company}: new enquiry"

## Help articles

- Inviting your team (Getting started)
- Importing your data (Getting started)
- Connecting your calendar and email (Integrations)
- Exporting reports (Reporting)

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

1. Which of these stages do you use, and what has to be true before a deal moves on? We assumed: Product qualified, Discovery call, Team trial, Proposal, Negotiation.
2. How do you price, and do you quote packages or line by line? We assumed: Pro at £12 per user a month, Team at £24 per user a month, Business at £39 per user a month, Onboarding workshop at £1,200 one-off.
3. Where do deals come from? We assumed: Free sign-up, Product usage, Upgrade request, Content download, Partner referral, Community.
4. Who do you lose to, and why? We assumed these rivals: a free tool, spreadsheets, a bigger platform, build in-house, doing nothing; and these reasons: stayed on the free plan, went with a competitor, no budget this year, missing a feature, too few active users.
5. What do accounts ask you most? We assumed: Login and access, Bug report, Billing, Integrations, Data import, Feature request, Account changes.
6. What happens once a deal is won?
7. What do you record about each deal and contact today, and where: spreadsheets, a booking system, email?
8. What does a good month look like: how many deals, worth how much, and how many enquiries to win them?
9. Which emails may the CRM send on its own, and which must always wait for a person?

## Build steps

1. Set the words: a deal is a "Deal", a company a "Account", a contact a "Contact" and a deal's value its "Annual value".
2. Create the "Sales" pipeline with its 7 stages, each stage's chance of winning and its usual meeting.
3. Create the "Renewals and expansion" pipeline with its 5 stages, each stage's chance of winning and its usual meeting.
4. Add the 3 custom fields, with their options, and check each against what the client records today.
5. Load the price list: 4 products, with the client's own prices and VAT at 20%.
6. Import their accounts and contacts, then their open deals at the right stage.
7. Connect email and calendar, so emails and meetings are logged without typing.
8. Publish the website forms (Contact us, Book a demo, Newsletter sign-up) and test each from the client's site.
9. Turn on the help desk with these categories and reply times, and write the help articles from the client's own policies.
10. Switch on the 7 workflows and 4 sequences one at a time, after the client has read each email.
11. Start every agent in suggest mode. After two weeks, let the ones the team trusts make small changes on their own.
12. Train the team: one session for selling, one for service, and a weekly look at the forecast for the first month.
