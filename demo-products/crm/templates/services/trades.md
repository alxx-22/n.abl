# Trades and home services: CRM blueprint

The starting point for a real CRM build for trades and home services: what the demo sets up, the questions to ask the client and the steps to build it.

**Who it is for:** Quote homeowners, landlords and property managers for installs, repairs and servicing.

**How the scout recognises one:** "plumbing", "plumber", "electrician", "electrical contractor", "heating engineer", "boiler installation", "boiler service", "gas safe", "roofing", "builders".

## Words

| Thing | Called |
| --- | --- |
| Deal | Job |
| Company | Customer |
| Contact | Contact |
| Value | Job value |
| Sector | Customer type |

## Pipeline: Jobs

Winning new business.

| Stage | Chance of winning | Usual meeting |
| --- | --- | --- |
| Enquiry | 10% | Discovery call |
| Site survey | 30% | Demo |
| Quote sent | 55% | Proposal walk-through |
| Booked in | 80% | Decision meeting |
| Done (won) | 100% |  |
| Lost | 0% |  |

## Pipeline: Annual services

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
| Contact | Role | select | Homeowner, Landlord, Property manager, Tenant, Accounts |
| Job | Job type | select | Install, Repair, Service, Survey |
| Job | Urgency | select | Emergency, This week, This month, Planning ahead |

## Price list

Example prices for the niche: a real build uses the client's own.

| Product | Group | Price | Typical order | What it is |
| --- | --- | --- | --- | --- |
| Boiler installation | Installs | £2,850 one-off | one | A new combi boiler, fitted and registered, with a ten-year warranty |
| Boiler service | Servicing | £95 one-off | one | An annual service and safety check |
| Bathroom refit | Installs | £7,500 a project | one | Design, strip-out and a new bathroom fitted |
| Labour | Repairs | £55 an hour | 2 to 24 hours | An engineer, by the hour |
| Landlord gas safety certificate | Servicing | £75 one-off | 1 to 4 qty | The yearly certificate for a let home |
| Home care plan | Plans | £18 a month | 12 months | Annual service, repairs and call-outs covered |

## Where business comes from, and why it is lost

**Sources:** Website enquiry, Phone, Trades directory listing, Repeat customer, Referral, Van signage.

**Lost because:** Price, Went with someone cheaper, Too long to wait, Decided not to go ahead, No response.

**Up against:** Another local firm, A national installer, A cheaper one-man band, Doing it themselves, Not going ahead.

## Quotes

Quotes are valid for 30 days. A 20% deposit books your installation and the balance is due when the job is done. Prices include VAT.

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

**Categories:** Booking change, Callback, Warranty, Billing, Complaint, Certificate request.

**Hours:** Monday to Friday 8am to 6pm, Saturday 9am to 1pm.

| Priority | First reply within | Resolved within |
| --- | --- | --- |
| Urgent | 1 hour | 8 hours |
| High | 4 hours | 24 hours |
| Medium | 8 hours | 2 days |
| Low | 24 hours | 5 days |

**What clients write in about:**

- Can we move the install?
- Boiler losing pressure again
- Fault under warranty
- Copy of the invoice
- Mess left after the job
- Gas certificates for our flats

## Website forms

**Contact us** makes a conversation in the inbox. It asks for: Your name; Email; Phone (optional); How can we help.

**Get a free quote** makes a contact. It asks for: Your name; Email; Phone; What do you need (New boiler or heating, Repair or breakdown, Annual service, Bathroom or kitchen, Electrical work, Something else); When would you like it done (As soon as possible, In the next month, Just getting prices); Tell us about the job (optional).

**Newsletter sign-up** makes a contact. It asks for: First name (optional); Email.

## Sequences

**New inbound lead**: book a first call within a week of the enquiry.

- Day 0, email: Your enquiry about Bathroom refit
- Day 1, call: Qualifying call
- Day 3, email: How homeowner teams use Bathroom refit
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

**Won: hand over to delivery**: When a job reaches Done

- Create a task: "Book the kick-off call for {name}", due in 2 days
- Open a ticket: "Onboarding: {name}"
- Notify the owner: "Won: {name}"

**Chase quiet deals**: When a job has had nothing logged for 14 days

- Create a task: "Re-engage {name}", due in 1 day
- Draft an email for approval: "A new angle for {company}"

**Urgent tickets to the service lead**: When a ticket's priority is urgent

- Assign to the office manager
- Notify the owner: "Urgent ticket: {name}"

**Renewal coming up**: When a customer's renewal is 90 days away

- Create a deal in Annual services: "{name}: renewal"
- Create a task: "Prepare a value summary for {name}", due in 3 days
- Enrol in the "Renewal outreach" sequence

**Hot lead alert**: When a lead's score goes over 70

- Set lifecycle stage to Sales qualified
- Notify the owner: "Hot lead: {name}"

**Lost deals: try again in six months** (off at the start): When a job reaches Lost

- Wait 180 days
- Enrol in the "Win back lost deals" sequence

**"Get a free quote" form**: When someone fills in "Get a free quote"

- If source is referral
- Create a deal in Jobs: "{name}: quote"

## Help articles

- Your warranty (Aftercare)
- Before we arrive (Bookings)
- Landlord certificates (Landlords)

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

1. Which of these stages do you use, and what has to be true before a job moves on? We assumed: Enquiry, Site survey, Quote sent, Booked in.
2. How do you price, and do you quote packages or line by line? We assumed: Boiler installation at £2,850 one-off, Boiler service at £95 one-off, Bathroom refit at £7,500 a project, Labour at £55 an hour.
3. Where do jobs come from? We assumed: Website enquiry, Phone, Trades directory listing, Repeat customer, Referral, Van signage.
4. Who do you lose to, and why? We assumed these rivals: another local firm, a national installer, a cheaper one-man band, doing it themselves, not going ahead; and these reasons: price, went with someone cheaper, too long to wait, decided not to go ahead, no response.
5. What do customers ask you most? We assumed: Booking change, Callback, Warranty, Billing, Complaint, Certificate request.
6. What happens once a job is won?
7. What do you record about each job and contact today, and where: spreadsheets, a booking system, email?
8. What does a good month look like: how many jobs, worth how much, and how many enquiries to win them?
9. Which emails may the CRM send on its own, and which must always wait for a person?

## Build steps

1. Set the words: a deal is a "Job", a company a "Customer", a contact a "Contact" and a deal's value its "Job value".
2. Create the "Jobs" pipeline with its 6 stages, each stage's chance of winning and its usual meeting.
3. Create the "Annual services" pipeline with its 5 stages, each stage's chance of winning and its usual meeting.
4. Add the 3 custom fields, with their options, and check each against what the client records today.
5. Load the price list: 6 products, with the client's own prices and VAT at 20%.
6. Import their customers and contacts, then their open jobs at the right stage.
7. Connect email and calendar, so emails and meetings are logged without typing.
8. Publish the website forms (Contact us, Get a free quote, Newsletter sign-up) and test each from the client's site.
9. Turn on the help desk with these categories and reply times, and write the help articles from the client's own policies.
10. Switch on the 7 workflows and 4 sequences one at a time, after the client has read each email.
11. Start every agent in suggest mode. After two weeks, let the ones the team trusts make small changes on their own.
12. Train the team: one session for selling, one for service, and a weekly look at the forecast for the first month.
