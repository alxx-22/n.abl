# New homes and land: CRM blueprint

The starting point for a real CRM build for new homes and land: what the demo sets up, the questions to ask the client and the steps to build it.

**Who it is for:** Sell new-build developments plot by plot for housebuilders, and land with planning.

**How the scout recognises one:** "new homes", "new build", "new-build", "developments", "plots", "show home", "part exchange", "housebuilder", "housebuilders", "reservation fee".

## Words

| Thing | Called |
| --- | --- |
| Deal | Instruction |
| Company | Client |
| Contact | Contact |
| Value | Fee |
| Sector | Client type |
| Renewal | Next phase |

## Pipeline: Developments

Winning new business.

| Stage | Chance of winning | Usual meeting |
| --- | --- | --- |
| Site appraisal | 10% | Site appraisal |
| Pricing report | 20% | Pricing meeting |
| Instructed | 35% | Launch planning |
| On the market | 50% | Weekly sales meeting |
| Plots reserved | 70% | Exchange progress call |
| Exchanges | 85% | Completion planning |
| Completed (won) | 100% |  |
| Lost | 0% |  |

## Custom fields

| On | Field | Type | Options |
| --- | --- | --- | --- |
| Contact | Client role | select | Developer, Buyer, Vendor, Agent |
| Contact | Budget (£) | number |  |
| Contact | Buying position | select | First-time buyer, Nothing to sell, Sold, subject to contract, On the market, Not yet on the market, Investor |
| Instruction | Instruction | select | New homes, Sale |
| Instruction | Property type | select | Detached, Semi-detached, Terraced, Flat, Bungalow |
| Instruction | Bedrooms | number |  |
| Instruction | Asking price (£) | number |  |
| Instruction | Fee (%) | number |  |

## Price list

Example prices for the niche: a real build uses the client's own.

| Product | Group | Price | Typical order | What it is |
| --- | --- | --- | --- | --- |
| New homes marketing | New homes | £18,000 a project | one | Launch, show home, plot sales and sales progression for a development |
| Development appraisal | New homes | £950 one-off | one | Pricing report and sales advice before you build |
| Part-exchange sale | Sales | £2,400 one-off | one | Selling a buyer's old home so they can buy a plot |

## Where business comes from, and why it is lost

**Sources:** Developer referral, Repeat developer, Land enquiry, Planning watch, Portal enquiry, Networking event.

**Lost because:** Instructed another agent, Fee, Developer sells direct, Planning refused, Site sold, Withdrawn.

**Up against:** A national new homes team, Another local agent, The developer selling direct, An online agent, Not going ahead.

## Quotes

Fees are due on the completion of each plot. Marketing costs are agreed and invoiced at launch. Fees exclude VAT.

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

**Categories:** Show home, Price list, Reservations, Sales progress, Snagging, Marketing, Complaint.

**Hours:** Monday to Friday 9am to 6pm, Saturday 9am to 4pm.

| Priority | First reply within | Resolved within |
| --- | --- | --- |
| Urgent | 1 hour | 8 hours |
| High | 4 hours | 24 hours |
| Medium | 8 hours | 2 days |
| Low | 24 hours | 5 days |

**What clients write in about:**

- Where are we on plot 14?

## Website forms

**Contact us** makes a conversation in the inbox. It asks for: Your name; Work email; Phone (optional); Company (optional); How can we help.

**Register your interest** makes a contact. It asks for: Your name; Email; Phone (optional); Bedrooms (Two, Three, Four or more); Your position (First-time buyer, Have a home to sell, Nothing to sell, Investor); Anything else (optional).

**Newsletter sign-up** makes a contact. It asks for: First name (optional); Email.

## Sequences

**New valuation enquiry**: book the valuation within a week of the enquiry.

- Day 0, email: Your valuation with us
- Day 1, call: Booking call
- Day 3, email: What's sold near you
- Day 5, task: Drop a sold-nearby note through the door
- Day 9, email: Shall I close this off?

**After the valuation**: win the instruction.

- Day 0, email sent by a person: Your valuation from us
- Day 2, call: Follow-up call
- Day 5, email sent by a person: Answers to the usual questions
- Day 6, task: Check ID and ownership
- Day 10, email sent by a person: Ready to go live?

**Tenancy renewal**: renew the tenancy at the right rent.

- Day 0, email sent by a person: Your tenancy renewal
- Day 3, task: Prepare a rent review
- Day 4, call: Renewal call
- Day 6, email sent by a person: Renewal terms

**Win back lost instructions**: value it again six months on.

- Day 0, email: Still thinking of moving?
- Day 5, task: Send a sold-nearby update
- Day 12, email: One thing that might change the answer

## Workflows

**Route new inbound leads**: When a contact is created

- Assign an owner, round the sales team
- Set lead status to new
- Create a task: "Call {name} within the hour", due today
- Enrol in the "New valuation enquiry" sequence

**Completed: thank the developer**: When an instruction reaches Completed

- Create a task: "Book a next phase meeting for {name}", due in 2 days
- Notify the owner: "Completed: {name}"

**Chase quiet deals**: When an instruction has had nothing logged for 14 days

- Create a task: "Re-engage {name}", due in 1 day
- Draft an email for approval: "A new angle for {company}"

**Urgent tickets to the service lead**: When a ticket's priority is urgent

- Assign to the sales progressor
- Notify the owner: "Urgent ticket: {name}"

**Hot lead alert**: When a lead's score goes over 70

- Set lifecycle stage to Sales qualified
- Notify the owner: "Hot lead: {name}"

**Lost deals: try again in six months** (off at the start): When an instruction reaches Lost

- Wait 180 days
- Enrol in the "Win back lost instructions" sequence

**"Register your interest" form**: When someone fills in "Register your interest"

- If source is referral
- Create a deal in Developments: "{company}: new enquiry"

## Help articles

- How reservations work (Buyers)
- Part exchange (Buyers)
- Weekly sales reports (Developers)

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

1. Which of these stages do you use, and what has to be true before an instruction moves on? We assumed: Site appraisal, Pricing report, Instructed, On the market, Plots reserved, Exchanges.
2. How do you price, and do you quote packages or line by line? We assumed: New homes marketing at £18,000 a project, Development appraisal at £950 one-off, Part-exchange sale at £2,400 one-off.
3. Where do instructions come from? We assumed: Developer referral, Repeat developer, Land enquiry, Planning watch, Portal enquiry, Networking event.
4. Who do you lose to, and why? We assumed these rivals: a national new homes team, another local agent, the developer selling direct, an online agent, not going ahead; and these reasons: instructed another agent, fee, developer sells direct, planning refused, site sold, withdrawn.
5. What do clients ask you most? We assumed: Show home, Price list, Reservations, Sales progress, Snagging, Marketing, Complaint.
6. What happens once an instruction is won? We assumed: book a next phase meeting for the client.
7. What do you record about each instruction and contact today, and where: spreadsheets, a booking system, email?
8. What does a good month look like: how many instructions, worth how much, and how many enquiries to win them?
9. Which emails may the CRM send on its own, and which must always wait for a person?

## Build steps

1. Set the words: a deal is a "Instruction", a company a "Client", a contact a "Contact" and a deal's value its "Fee".
2. Create the "Developments" pipeline with its 8 stages, each stage's chance of winning and its usual meeting.
3. Add the 8 custom fields, with their options, and check each against what the client records today.
4. Load the price list: 3 products, with the client's own prices and VAT at 20%.
5. Import their clients and contacts, then their open instructions at the right stage.
6. Connect email and calendar, so emails and meetings are logged without typing.
7. Publish the website forms (Contact us, Register your interest, Newsletter sign-up) and test each from the client's site.
8. Turn on the help desk with these categories and reply times, and write the help articles from the client's own policies.
9. Switch on the 6 workflows and 4 sequences one at a time, after the client has read each email.
10. Start every agent in suggest mode. After two weeks, let the ones the team trusts make small changes on their own.
11. Train the team: one session for selling, one for service, and a weekly look at the forecast for the first month.
