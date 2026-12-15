# Wedding and event venues: CRM blueprint

The starting point for a real CRM build for wedding and event venues: what the demo sets up, the questions to ask the client and the steps to build it.

**Who it is for:** A venue without bedrooms: a barn, a hall or a country house that sells weddings, parties and events.

**How the scout recognises one:** "exclusive use", "wedding venue", "barn venue", "ceremony room", "civil ceremonies", "licensed for ceremonies", "orangery", "marquee lawn", "event space", "venue hire".

## Words

| Thing | Called |
| --- | --- |
| Deal | Booking |
| Company | Client |
| Contact | Contact |
| Value | Booking value |
| Sector | Client type |
| Renewal | Repeat booking |

## Pipeline: Bookings

Winning new business.

| Stage | Chance of winning | Usual meeting |
| --- | --- | --- |
| Enquiry | 10% | Enquiry call |
| Show-round | 25% | Show-round |
| Proposal sent | 40% | Proposal walk-through |
| Date held | 60% | Menu tasting |
| Contract and deposit | 80% | Final details |
| Confirmed (won) | 100% |  |
| Lost | 0% |  |

## Custom fields

| On | Field | Type | Options |
| --- | --- | --- | --- |
| Contact | Role in booking | select | Booker, Decision maker, Event organiser, Travel manager, Accounts |
| Booking | Event type | select | Conference, Meeting, Wedding, Private dining, Party, Group stay, Corporate rate |
| Booking | Event date | date |  |
| Booking | Guests | number |  |

## Price list

Example prices for the niche: a real build uses the client's own.

| Product | Group | Price | Typical order | What it is |
| --- | --- | --- | --- | --- |
| Exclusive-use wedding | Weddings | £8,500 one-off | one | The whole venue from noon until midnight, with our coordinator |
| Midweek wedding | Weddings | £5,200 one-off | one | Exclusive use from Monday to Thursday |
| Wedding food and drink | Weddings | £85 per person | 60 to 160 people | Drinks reception, wedding breakfast and evening food |
| Private party hire | Parties | £2,200 one-off | one | The barn and the bar for an evening |
| Christmas party night | Parties | £45 per person | 20 to 150 people | Three courses, a DJ and a late bar |
| Day delegate rate | Meetings and events | £48 per person | 12 to 120 people | Meeting space, lunch, refreshments and AV |
| Dry hire | Venue hire | £1,800 a day | 1 to 2 days | The space on its own, for your own caterer and suppliers |

## Where business comes from, and why it is lost

**Sources:** Website enquiry, Wedding fair, Instagram, Wedding directory, Planner recommendation, Open day, Past guest.

**Lost because:** Date not available, Over budget, Chose another venue, Wanted rooms on site, Event cancelled, Went quiet.

**Up against:** Another barn venue, A hotel with bedrooms, A marquee at home, A cheaper venue, Not going ahead.

## Quotes

A £2,000 deposit holds your date. Half the balance is due six months before and the rest six weeks before. Prices exclude VAT.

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

**Categories:** Booking change, Guest numbers, Suppliers on the day, Payments and deposits, Dietary requirements, Complaint, Special request.

**Hours:** Monday to Saturday 9am to 6pm, and on event days.

| Priority | First reply within | Resolved within |
| --- | --- | --- |
| Urgent | 1 hour | 8 hours |
| High | 4 hours | 24 hours |
| Medium | 8 hours | 2 days |
| Low | 24 hours | 5 days |

**What clients write in about:**

- Can we move to a Friday?
- Twelve more evening guests
- What time can the florist arrive?
- When is the next payment?
- Two vegans and a coeliac guest
- Music stopped at 11pm
- Invoice needs our PO number
- Can we bring our own cake?

## Website forms

**Contact us** makes a conversation in the inbox. It asks for: Your name; Email; Phone (optional); How can we help.

**Check availability** makes a contact. It asks for: Your name; Email; Phone (optional); What are you planning (Meeting or conference, Wedding, Private dining, Christmas party, Group stay); Number of guests (Up to 20, 21 to 50, 51 to 100, 101 to 200, More than 200); Dates you have in mind, and anything else (optional).

**Newsletter sign-up** makes a contact. It asks for: First name (optional); Email.

## Sequences

**New event enquiry**: book a show-round within a week of the enquiry.

- Day 0, email: Your enquiry with us
- Day 1, call: Enquiry call
- Day 3, email: Ideas for your event
- Day 4, task: Send a sample menu
- Day 8, email: Shall I release your dates?

**After the proposal**: turn a provisional hold into a signed contract.

- Day 0, email sent by a person: Your proposal from us
- Day 2, call: Walk through the proposal
- Day 5, email sent by a person: Answers to the usual questions
- Day 6, task: Check the deposit invoice details
- Day 10, email sent by a person: Your hold ends on Friday

**Corporate rate renewal**: renew the rate and grow the room nights.

- Day 0, email sent by a person: Your corporate rate for next year
- Day 3, task: Pull last year's room nights
- Day 4, call: Rate review call
- Day 6, email sent by a person: Your new rate agreement

**Win back lost bookings**: host them next time.

- Day 0, email: Planning your next event?
- Day 5, task: Invite them to the open evening
- Day 12, email: Dates we can offer

## Workflows

**Route new inbound leads**: When a contact is created

- Assign an owner, round the sales team
- Set lead status to new
- Create a task: "Call {name} within the hour", due today
- Enrol in the "New event enquiry" sequence

**Confirmed: meet the coordinator**: When a booking reaches Confirmed

- Create a task: "Book the first planning meeting for {name}", due in 2 days
- Open a ticket: "Planning: {name}"
- Notify the owner: "Confirmed: {name}"

**Chase quiet deals**: When a booking has had nothing logged for 14 days

- Create a task: "Re-engage {name}", due in 1 day
- Draft an email for approval: "A new angle for {company}"

**Urgent tickets to the service lead**: When a ticket's priority is urgent

- Assign to the client experience manager
- Notify the owner: "Urgent ticket: {name}"

**Hot lead alert**: When a lead's score goes over 70

- Set lifecycle stage to Sales qualified
- Notify the owner: "Hot lead: {name}"

**Lost deals: try again in six months** (off at the start): When a booking reaches Lost

- Wait 180 days
- Enrol in the "Win back lost bookings" sequence

**"Check availability" form**: When someone fills in "Check availability"

- If source is referral
- Create a deal in Bookings: "{name}: new enquiry"

## Help articles

- Deposits and payments (Bookings)
- Your suppliers on the day (The day)
- Final numbers and the table plan (Planning)
- Places to stay nearby (Guests)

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

1. Which of these stages do you use, and what has to be true before a booking moves on? We assumed: Enquiry, Show-round, Proposal sent, Date held, Contract and deposit.
2. How do you price, and do you quote packages or line by line? We assumed: Exclusive-use wedding at £8,500 one-off, Midweek wedding at £5,200 one-off, Wedding food and drink at £85 per person, Private party hire at £2,200 one-off.
3. Where do bookings come from? We assumed: Website enquiry, Wedding fair, Instagram, Wedding directory, Planner recommendation, Open day, Past guest.
4. Who do you lose to, and why? We assumed these rivals: another barn venue, a hotel with bedrooms, a marquee at home, a cheaper venue, not going ahead; and these reasons: date not available, over budget, chose another venue, wanted rooms on site, event cancelled, went quiet.
5. What do clients ask you most? We assumed: Booking change, Guest numbers, Suppliers on the day, Payments and deposits, Dietary requirements, Complaint, Special request.
6. What happens once a booking is won? We assumed: book the first planning meeting for the client.
7. What do you record about each booking and contact today, and where: spreadsheets, a booking system, email?
8. What does a good month look like: how many bookings, worth how much, and how many enquiries to win them?
9. Which emails may the CRM send on its own, and which must always wait for a person?

## Build steps

1. Set the words: a deal is a "Booking", a company a "Client", a contact a "Contact" and a deal's value its "Booking value".
2. Create the "Bookings" pipeline with its 7 stages, each stage's chance of winning and its usual meeting.
3. Add the 4 custom fields, with their options, and check each against what the client records today.
4. Load the price list: 7 products, with the client's own prices and VAT at 20%.
5. Import their clients and contacts, then their open bookings at the right stage.
6. Connect email and calendar, so emails and meetings are logged without typing.
7. Publish the website forms (Contact us, Check availability, Newsletter sign-up) and test each from the client's site.
8. Turn on the help desk with these categories and reply times, and write the help articles from the client's own policies.
9. Switch on the 6 workflows and 4 sequences one at a time, after the client has read each email.
10. Start every agent in suggest mode. After two weeks, let the ones the team trusts make small changes on their own.
11. Train the team: one session for selling, one for service, and a weekly look at the forecast for the first month.
