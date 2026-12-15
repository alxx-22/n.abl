# Law firms: CRM blueprint

The starting point for a real CRM build for law firms: what the demo sets up, the questions to ask the client and the steps to build it.

**Who it is for:** Open matters for businesses and people: employment, commercial, property and disputes.

**How the scout recognises one:** "solicitors", "law firm", "legal services", "employment law", "commercial law", "family law", "wills and probate", "dispute resolution", "litigation", "sra".

## Words

| Thing | Called |
| --- | --- |
| Deal | Matter |
| Company | Client |
| Contact | Contact |
| Value | Fee estimate |

## Pipeline: Sales

Winning new business.

| Stage | Chance of winning | Usual meeting |
| --- | --- | --- |
| Enquiry | 5% | Discovery call |
| Conflict check | 15% | Demo |
| First consultation | 30% | Demo |
| Fee estimate sent | 55% | Proposal walk-through |
| Client care letter | 80% | Decision meeting |
| Instructed (won) | 100% |  |
| Lost | 0% |  |

## Custom fields

| On | Field | Type | Options |
| --- | --- | --- | --- |
| Contact | Role | select | Client, Director, HR lead, Other side, Other |
| Matter | Practice area | select | Employment, Commercial, Property, Disputes, Private client |
| Matter | Fee basis | select | Fixed fee, Hourly, Capped |

## Price list

Example prices for the niche: a real build uses the client's own.

| Product | Group | Price | Typical order | What it is |
| --- | --- | --- | --- | --- |
| Employment advice | Employment | £250 an hour | 4 to 30 hours | Advice on staff issues, by the hour |
| Commercial contract review | Commercial | £1,500 one-off | one | A contract reviewed with a marked-up copy |
| Commercial lease | Property | £2,800 a project | one | A business lease agreed and completed |
| Dispute resolution | Disputes | £295 an hour | 10 to 80 hours | Letters, negotiation and court work, by the hour |
| Wills and lasting powers of attorney | Private client | £650 one-off | one | Two mirror wills and two powers of attorney |
| HR support plan | Employment | £350 a month | 12 months | Unlimited employment advice line and documents |

## Where business comes from, and why it is lost

**Sources:** Website enquiry, Referral, Existing client, Accountant referral, Directory listing, Phone.

**Lost because:** Chose another firm, Fee, Resolved without us, Conflict of interest, No decision.

**Up against:** Another local firm, A national firm, An online legal service, Their HR consultant, Not going ahead.

## Quotes

Our estimate is based on what we know today; we tell you before it changes. Invoices are due within 30 days. Fees exclude VAT.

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

**Categories:** Matter update, Documents, Billing, Complaint, Deadline, ID checks.

**Hours:** Monday to Friday, 9am to 5.30pm.

| Priority | First reply within | Resolved within |
| --- | --- | --- |
| Urgent | 1 hour | 8 hours |
| High | 4 hours | 24 hours |
| Medium | 8 hours | 2 days |
| Low | 24 hours | 5 days |

**What clients write in about:**

- Where are we on the lease?
- Signed documents attached
- Invoice higher than the estimate
- Tribunal deadline
- Which ID do you need?

## Website forms

**Contact us** makes a conversation in the inbox. It asks for: Your name; Email; Phone (optional); Company, if any (optional); How can we help.

**Book a consultation** makes a contact. It asks for: Your name; Email; Phone (optional); Business, if any (optional); What is it about (Employment, Contracts and commercial, A dispute, Property, Wills and probate, Something else); A few lines about it (optional).

**Newsletter sign-up** makes a contact. It asks for: First name (optional); Email.

## Sequences

**New inbound lead**: book a first call within a week of the enquiry.

- Day 0, email: Your enquiry about Commercial lease
- Day 1, call: Qualifying call
- Day 3, email: How technology teams use Commercial lease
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

**Won: hand over to delivery**: When a matter reaches Instructed

- Create a task: "Book the kick-off call for {name}", due in 2 days
- Open a ticket: "Onboarding: {name}"
- Notify the owner: "Won: {name}"

**Chase quiet deals**: When a matter has had nothing logged for 14 days

- Create a task: "Re-engage {name}", due in 1 day
- Draft an email for approval: "A new angle for {company}"

**Urgent tickets to the service lead**: When a ticket's priority is urgent

- Assign to the customer success lead
- Notify the owner: "Urgent ticket: {name}"

**Hot lead alert**: When a lead's score goes over 70

- Set lifecycle stage to Sales qualified
- Notify the owner: "Hot lead: {name}"

**Lost deals: try again in six months** (off at the start): When a matter reaches Lost

- Wait 180 days
- Enrol in the "Win back lost deals" sequence

**"Book a consultation" form**: When someone fills in "Book a consultation"

- If source is referral
- Create a deal in Sales: "{name}: new matter"

## Help articles

- Why we run a conflict check (Getting started)
- How we estimate fees (Fees)
- ID checks (Getting started)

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

1. Which of these stages do you use, and what has to be true before a matter moves on? We assumed: Enquiry, Conflict check, First consultation, Fee estimate sent, Client care letter.
2. How do you price, and do you quote packages or line by line? We assumed: Employment advice at £250 an hour, Commercial contract review at £1,500 one-off, Commercial lease at £2,800 a project, Dispute resolution at £295 an hour.
3. Where do matters come from? We assumed: Website enquiry, Referral, Existing client, Accountant referral, Directory listing, Phone.
4. Who do you lose to, and why? We assumed these rivals: another local firm, a national firm, an online legal service, their HR consultant, not going ahead; and these reasons: chose another firm, fee, resolved without us, conflict of interest, no decision.
5. What do clients ask you most? We assumed: Matter update, Documents, Billing, Complaint, Deadline, ID checks.
6. What happens once a matter is won?
7. What do you record about each matter and contact today, and where: spreadsheets, a booking system, email?
8. What does a good month look like: how many matters, worth how much, and how many enquiries to win them?
9. Which emails may the CRM send on its own, and which must always wait for a person?

## Build steps

1. Set the words: a deal is a "Matter", a company a "Client", a contact a "Contact" and a deal's value its "Fee estimate".
2. Create the "Sales" pipeline with its 7 stages, each stage's chance of winning and its usual meeting.
3. Add the 3 custom fields, with their options, and check each against what the client records today.
4. Load the price list: 6 products, with the client's own prices and VAT at 20%.
5. Import their clients and contacts, then their open matters at the right stage.
6. Connect email and calendar, so emails and meetings are logged without typing.
7. Publish the website forms (Contact us, Book a consultation, Newsletter sign-up) and test each from the client's site.
8. Turn on the help desk with these categories and reply times, and write the help articles from the client's own policies.
9. Switch on the 6 workflows and 4 sequences one at a time, after the client has read each email.
10. Start every agent in suggest mode. After two weeks, let the ones the team trusts make small changes on their own.
11. Train the team: one session for selling, one for service, and a weekly look at the forecast for the first month.
