# Sales and lettings agents: CRM blueprint

The starting point for a real CRM build for sales and lettings agents: what the demo sets up, the questions to ask the client and the steps to build it.

**Who it is for:** A high-street agent that sells homes and lets them for landlords.

**How the scout recognises one:** "estate agent", "estate agents", "estate and letting agents", "estate and lettings agents", "property for sale", "homes for sale", "sales and lettings", "sell and let", "selling and letting", "selling your home".

## Words

| Thing | Called |
| --- | --- |
| Deal | Instruction |
| Company | Client |
| Contact | Contact |
| Value | Fee |
| Sector | Client type |
| Renewal | Tenancy renewal |

## Pipeline: Instructions

Winning new business.

| Stage | Chance of winning | Usual meeting |
| --- | --- | --- |
| Valuation booked | 10% | Valuation |
| Valuation done | 20% | Valuation follow-up |
| Instructed | 35% | Photos and floor plan |
| On the market | 50% | Viewing feedback |
| Offer accepted | 70% | Sales progression call |
| Progressing | 85% | Completion planning |
| Completed (won) | 100% |  |
| Lost | 0% |  |

## Pipeline: Tenancy renewals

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
| Contact | Client role | select | Vendor, Landlord, Buyer, Tenant, Developer, Agent |
| Contact | Budget (£) | number |  |
| Contact | Buying position | select | First-time buyer, Nothing to sell, Sold, subject to contract, On the market, Not yet on the market, Investor |
| Instruction | Instruction | select | Sale, Let only, Fully managed, New homes |
| Instruction | Property type | select | Detached, Semi-detached, Terraced, Flat, Bungalow, Commercial |
| Instruction | Bedrooms | number |  |
| Instruction | Asking price (£) | number |  |
| Instruction | Rent a month (£) | number |  |
| Instruction | Fee (%) | number |  |

## Price list

Example prices for the niche: a real build uses the client's own.

| Product | Group | Price | Typical order | What it is |
| --- | --- | --- | --- | --- |
| Sole agency sale | Sales | £3,600 one-off | one | No sale, no fee: 1.2% of the sale price |
| Let only | Lettings | £1,100 one-off | one | Marketing, viewings and referencing, for one month's rent |
| Fully managed lettings | Lettings | £150 a month | 12 months | Rent collection, repairs and inspections: 12% of the rent |
| Tenancy renewal | Lettings | £180 one-off | one | New agreement, rent review and updated certificates |
| New homes marketing | New homes | £18,000 a project | one | Launch, show home and plot sales for a development |

## Where business comes from, and why it is lost

**Sources:** Valuation request, Portal enquiry, Board in the street, Referral, Past client, Leaflet drop.

**Lost because:** Instructed another agent, Fee, Valuation too low, Decided not to move, Sale fell through, Withdrawn.

**Up against:** Another local agent, An online agent, A national chain, Selling privately, Not moving.

## Quotes

Our fee is due on completion: no sale, no fee. Fees exclude VAT.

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

**Categories:** Repair request, Rent and payments, Deposit, Safety certificates, Viewing request, Complaint, Moving out.

**Hours:** Monday to Friday 9am to 6pm, Saturday 9am to 4pm.

| Priority | First reply within | Resolved within |
| --- | --- | --- |
| Urgent | 1 hour | 8 hours |
| High | 4 hours | 24 hours |
| Medium | 8 hours | 2 days |
| Low | 24 hours | 5 days |

**What clients write in about:**

- No heating or hot water
- Leak under the kitchen sink
- Rent missing from my statement
- Statement for my accountant
- Deposit deductions at check-out
- Gas safety certificate due
- Tenant has given notice
- Unhappy with a contractor

## Website forms

**Contact us** makes a conversation in the inbox. It asks for: Your name; Email; Phone (optional); How can we help.

**Book a valuation** makes a contact. It asks for: Your name; Email; Phone; Are you selling or letting (Selling, Letting, Not sure yet); When are you hoping to move (optional) (As soon as possible, In the next three months, In three to six months, Just curious); Tell us about the property (optional).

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

**Completed: thank them and ask for a review**: When an instruction reaches Completed

- Create a task: "Thank-you call and review request: {name}", due in 2 days
- Notify the owner: "Completed: {name}"

**Chase quiet deals**: When an instruction has had nothing logged for 14 days

- Create a task: "Re-engage {name}", due in 1 day
- Draft an email for approval: "A new angle for {company}"

**Urgent tickets to the service lead**: When a ticket's priority is urgent

- Assign to the property manager
- Notify the owner: "Urgent ticket: {name}"

**Renewal coming up**: When a customer's renewal is 90 days away

- Create a deal in Tenancy renewals: "{name}: renewal"
- Create a task: "Prepare a rent review for {name}", due in 3 days
- Enrol in the "Tenancy renewal" sequence

**Hot lead alert**: When a lead's score goes over 70

- Set lifecycle stage to Sales qualified
- Notify the owner: "Hot lead: {name}"

**Lost deals: try again in six months** (off at the start): When an instruction reaches Lost

- Wait 180 days
- Enrol in the "Win back lost instructions" sequence

**"Book a valuation" form**: When someone fills in "Book a valuation"

- If source is referral
- Create a deal in Instructions: "{name}: valuation"

## Help articles

- What happens at a valuation (Selling)
- Reporting a repair (Tenants)
- How your deposit is protected (Tenants)
- Safety checks for landlords (Landlords)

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

1. Which of these stages do you use, and what has to be true before an instruction moves on? We assumed: Valuation booked, Valuation done, Instructed, On the market, Offer accepted, Progressing.
2. How do you price, and do you quote packages or line by line? We assumed: Sole agency sale at £3,600 one-off, Let only at £1,100 one-off, Fully managed lettings at £150 a month, Tenancy renewal at £180 one-off.
3. Where do instructions come from? We assumed: Valuation request, Portal enquiry, Board in the street, Referral, Past client, Leaflet drop.
4. Who do you lose to, and why? We assumed these rivals: another local agent, an online agent, a national chain, selling privately, not moving; and these reasons: instructed another agent, fee, valuation too low, decided not to move, sale fell through, withdrawn.
5. What do clients ask you most? We assumed: Repair request, Rent and payments, Deposit, Safety certificates, Viewing request, Complaint, Moving out.
6. What happens once an instruction is won? We assumed: thank-you call and review request: the client.
7. What do you record about each instruction and contact today, and where: spreadsheets, a booking system, email?
8. What does a good month look like: how many instructions, worth how much, and how many enquiries to win them?
9. Which emails may the CRM send on its own, and which must always wait for a person?

## Build steps

1. Set the words: a deal is a "Instruction", a company a "Client", a contact a "Contact" and a deal's value its "Fee".
2. Create the "Instructions" pipeline with its 8 stages, each stage's chance of winning and its usual meeting.
3. Create the "Tenancy renewals" pipeline with its 5 stages, each stage's chance of winning and its usual meeting.
4. Add the 9 custom fields, with their options, and check each against what the client records today.
5. Load the price list: 5 products, with the client's own prices and VAT at 20%.
6. Import their clients and contacts, then their open instructions at the right stage.
7. Connect email and calendar, so emails and meetings are logged without typing.
8. Publish the website forms (Contact us, Book a valuation, Newsletter sign-up) and test each from the client's site.
9. Turn on the help desk with these categories and reply times, and write the help articles from the client's own policies.
10. Switch on the 7 workflows and 4 sequences one at a time, after the client has read each email.
11. Start every agent in suggest mode. After two weeks, let the ones the team trusts make small changes on their own.
12. Train the team: one session for selling, one for service, and a weekly look at the forecast for the first month.
