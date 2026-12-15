# Lettings and property management: CRM blueprint

The starting point for a real CRM build for lettings and property management: what the demo sets up, the questions to ask the client and the steps to build it.

**Who it is for:** Find tenants and manage homes for landlords: rent, repairs, inspections and renewals.

**How the scout recognises one:** "letting agent", "letting agents", "lettings agent", "property management", "landlords", "landlord services", "fully managed", "rent collection", "tenant find", "let only".

## Words

| Thing | Called |
| --- | --- |
| Deal | Instruction |
| Company | Landlord |
| Contact | Contact |
| Value | Fee |
| Sector | Landlord type |
| Renewal | Tenancy renewal |

## Pipeline: Lets

Winning new business.

| Stage | Chance of winning | Usual meeting |
| --- | --- | --- |
| Rental valuation booked | 10% | Rental valuation |
| Valuation done | 20% | Valuation follow-up |
| Instructed | 35% | Photos and floor plan |
| On the market | 50% | Viewing feedback |
| Let agreed | 70% | Referencing call |
| Referencing | 85% | Tenancy signing |
| Moved in (won) | 100% |  |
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
| Contact | Client role | select | Landlord, Tenant, Agent |
| Instruction | Service | select | Let only, Fully managed |
| Instruction | Property type | select | Detached, Semi-detached, Terraced, Flat, Bungalow |
| Instruction | Bedrooms | number |  |
| Instruction | Rent a month (£) | number |  |
| Instruction | Fee (%) | number |  |

## Price list

Example prices for the niche: a real build uses the client's own.

| Product | Group | Price | Typical order | What it is |
| --- | --- | --- | --- | --- |
| Tenant find | Lettings | £1,100 one-off | one | Marketing, viewings, referencing and the tenancy agreement, for one month's rent |
| Fully managed lettings | Management | £150 a month | 12 months | Rent collection, repairs and inspections: 12% of the rent |
| Rent collection | Management | £95 a month | 12 months | We collect the rent and chase arrears: 8% of the rent |
| Tenancy renewal | Lettings | £180 one-off | one | New agreement, rent review and updated certificates |
| Inventory and check-in for a let | Lettings | £150 one-off | one | A photo inventory and the check-in on the day |

## Where business comes from, and why it is lost

**Sources:** Rental valuation request, Portal enquiry, Landlord referral, Board in the street, Past client, Leaflet drop.

**Lost because:** Instructed another agent, Fee, Rental valuation too low, Decided to sell, Managing it themselves, Withdrawn.

**Up against:** Another letting agent, An online letting agent, A national chain, Managing it themselves, Selling instead.

## Quotes

The tenant find fee is due when the tenant moves in. Management fees come out of the rent each month. Fees include VAT.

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

**Book a rental valuation** makes a contact. It asks for: Your name; Email; Phone; How many homes do you let (One, Two to five, Six or more, None yet); What would you like (optional) (Tenant find only, Full management, Not sure yet); The address, and anything else (optional).

**Newsletter sign-up** makes a contact. It asks for: First name (optional); Email.

## Sequences

**New rental valuation**: instructed within two weeks of the valuation.

- Day 0, email: Your rental valuation with us
- Day 1, call: Booking call
- Day 3, email: What's let near you

**After the rental valuation**: win the landlord instruction.

- Day 0, email sent by a person: Your rental valuation
- Day 2, call: Follow-up call
- Day 3, task: Check the certificates
- Day 7, email sent by a person: Ready to market it?

**Tenancy renewal**: renew before the tenancy ends.

- Day 0, email sent by a person: Your tenancy renewal
- Day 2, task: Prepare a rent review
- Day 4, call: Renewal call

**Still letting it yourself?**: win back landlords who went elsewhere.

- Day 0, email: How is the let going?
- Day 30, task: Send the landlord update

## Workflows

**Route new inbound leads**: When a contact is created

- Assign an owner, round the sales team
- Set lead status to new
- Create a task: "Call {name} within the hour", due today
- Enrol in the "New rental valuation" sequence

**Moved in: welcome and first inspection**: When an instruction reaches Moved in

- Create a task: "Book the first inspection for {name}", due in 2 days
- Open a ticket: "Management: {name}"
- Notify the owner: "Moved in: {name}"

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
- Enrol in the "Still letting it yourself?" sequence

**"Book a rental valuation" form**: When someone fills in "Book a rental valuation"

- If source is referral
- Create a deal in Lets: "{name}: new enquiry"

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

1. Which of these stages do you use, and what has to be true before an instruction moves on? We assumed: Rental valuation booked, Valuation done, Instructed, On the market, Let agreed, Referencing.
2. How do you price, and do you quote packages or line by line? We assumed: Tenant find at £1,100 one-off, Fully managed lettings at £150 a month, Rent collection at £95 a month, Tenancy renewal at £180 one-off.
3. Where do instructions come from? We assumed: Rental valuation request, Portal enquiry, Landlord referral, Board in the street, Past client, Leaflet drop.
4. Who do you lose to, and why? We assumed these rivals: another letting agent, an online letting agent, a national chain, managing it themselves, selling instead; and these reasons: instructed another agent, fee, rental valuation too low, decided to sell, managing it themselves, withdrawn.
5. What do landlords ask you most? We assumed: Repair request, Rent and payments, Deposit, Safety certificates, Viewing request, Complaint, Moving out.
6. What happens once an instruction is won? We assumed: book the first inspection for the landlord.
7. What do you record about each instruction and contact today, and where: spreadsheets, a booking system, email?
8. What does a good month look like: how many instructions, worth how much, and how many enquiries to win them?
9. Which emails may the CRM send on its own, and which must always wait for a person?

## Build steps

1. Set the words: a deal is a "Instruction", a company a "Landlord", a contact a "Contact" and a deal's value its "Fee".
2. Create the "Lets" pipeline with its 8 stages, each stage's chance of winning and its usual meeting.
3. Create the "Tenancy renewals" pipeline with its 5 stages, each stage's chance of winning and its usual meeting.
4. Add the 6 custom fields, with their options, and check each against what the client records today.
5. Load the price list: 5 products, with the client's own prices and VAT at 20%.
6. Import their landlords and contacts, then their open instructions at the right stage.
7. Connect email and calendar, so emails and meetings are logged without typing.
8. Publish the website forms (Contact us, Book a rental valuation, Newsletter sign-up) and test each from the client's site.
9. Turn on the help desk with these categories and reply times, and write the help articles from the client's own policies.
10. Switch on the 7 workflows and 4 sequences one at a time, after the client has read each email.
11. Start every agent in suggest mode. After two weeks, let the ones the team trusts make small changes on their own.
12. Train the team: one session for selling, one for service, and a weekly look at the forecast for the first month.
