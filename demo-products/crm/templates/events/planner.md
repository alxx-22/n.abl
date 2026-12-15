# Wedding and event planners: CRM blueprint

The starting point for a real CRM build for wedding and event planners: what the demo sets up, the questions to ask the client and the steps to build it.

**Who it is for:** Plan weddings, parties and corporate events from first ideas to the last dance.

**How the scout recognises one:** "wedding planner", "wedding planning", "event planner", "event planning", "on-the-day coordination", "on the day coordinator", "day coordinator", "partial planning", "full planning", "planning package".

## Words

| Thing | Called |
| --- | --- |
| Deal | Event |
| Company | Client |
| Contact | Contact |
| Value | Event value |
| Sector | Client type |
| Renewal | Repeat event |

## Pipeline: Events

Winning new business.

| Stage | Chance of winning | Usual meeting |
| --- | --- | --- |
| Enquiry | 10% | Discovery call |
| Consultation | 25% | Consultation |
| Proposal sent | 45% | Proposal walk-through |
| Date held | 65% | Venue visit |
| Contract and retainer | 85% | Contract call |
| Booked (won) | 100% |  |
| Lost | 0% |  |

## Custom fields

| On | Field | Type | Options |
| --- | --- | --- | --- |
| Contact | Role | select | Couple, Booker, Event organiser, Decision maker, Venue coordinator, Accounts |
| Event | Event type | select | Wedding, Civil partnership, Birthday, Anniversary, Corporate event, Conference, Awards dinner, Christmas party, Summer party, Charity gala |
| Event | Event date | date |  |
| Event | Guests | number |  |
| Event | Venue | text |  |
| Event | Overall budget (£) | number |  |

## Price list

Example prices for the niche: a real build uses the client's own.

| Product | Group | Price | Typical order | What it is |
| --- | --- | --- | --- | --- |
| Full wedding planning | Weddings | £4,800 one-off | one | From first ideas to the last dance: venue, suppliers, budget and the day |
| Partial planning | Weddings | £2,600 one-off | one | We take over six months out and run the day |
| On-the-day coordination | Weddings | £950 one-off | one | The final eight weeks and the day itself, run to the minute |
| Private party planning | Parties | £1,800 one-off | one | Milestone birthdays and anniversaries, planned and run |
| Corporate event management | Corporate | £3,500 a project | one | Venue, suppliers, run sheet and our team on the day |
| Extra planning hours | Add-ons | £75 an hour | 4 to 20 hours | More time for a bigger or more complex event |

## Where business comes from, and why it is lost

**Sources:** Website enquiry, Instagram, Wedding fair, Venue recommendation, Referral, Past client, Wedding directory.

**Lost because:** Date not available, Over budget, Chose another planner, Event cancelled, Planning it themselves, Went quiet.

**Up against:** Another planner, The venue coordinator, Planning it themselves, A larger agency, Not going ahead.

## Quotes

A 30% retainer secures your date. The balance is due six weeks before the event. Prices exclude VAT.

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

**Categories:** Change of date, Guest numbers, Add-on request, Payments and invoices, Supplier question, On the day, Complaint.

**Hours:** Monday to Friday 9am to 6pm, and on event days.

| Priority | First reply within | Resolved within |
| --- | --- | --- |
| Urgent | 1 hour | 8 hours |
| High | 4 hours | 24 hours |
| Medium | 8 hours | 2 days |
| Low | 24 hours | 5 days |

**What clients write in about:**

- Can we move the date?
- Guest numbers have gone up
- Adding a brunch the next morning
- When is the next payment?
- Photographer has gone quiet
- Final run sheet for the awards night
- Unhappy with the table plan on the day
- Invoice needs our PO number

## Website forms

**Contact us** makes a conversation in the inbox. It asks for: Your name; Email; Phone (optional); How can we help.

**Check our availability** makes a contact. It asks for: Your name; Email; Phone (optional); What are you planning (Wedding, Birthday or anniversary, Corporate event, Something else); Number of guests (Up to 50, 51 to 100, 101 to 150, 151 to 250, More than 250); Your venue, if you have one (optional); Your date, and anything else (optional).

**Newsletter sign-up** makes a contact. It asks for: First name (optional); Email.

## Sequences

**New enquiry**: book a consultation within a week of the enquiry.

- Day 0, email: Your enquiry with us
- Day 1, call: Enquiry call
- Day 3, email: A few events like yours
- Day 7, task: Follow up personally

**After the proposal**: hear back within ten days.

- Day 0, email: Your proposal
- Day 3, call: Proposal follow-up call
- Day 7, email: Holding your date

**After the event**: a review, a referral and the next booking.

- Day 0, email: Thank you
- Day 14, email: Would you leave us a review?
- Day 44, task: Ask about the next one

**Still planning?**: win back couples who went quiet.

- Day 0, email: Still planning?
- Day 7, task: Invite them to the open evening

## Workflows

**Route new inbound leads**: When a contact is created

- Assign an owner, round the sales team
- Set lead status to new
- Create a task: "Call {name} within the hour", due today
- Enrol in the "New enquiry" sequence

**Booked: start planning**: When an event reaches Booked

- Create a task: "Book the first planning meeting for {name}", due in 2 days
- Open a ticket: "Planning: {name}"
- Notify the owner: "Booked: {name}"

**Chase quiet deals**: When an event has had nothing logged for 14 days

- Create a task: "Re-engage {name}", due in 1 day
- Draft an email for approval: "A new angle for {company}"

**Urgent tickets to the service lead**: When a ticket's priority is urgent

- Assign to the client experience manager
- Notify the owner: "Urgent ticket: {name}"

**Hot lead alert**: When a lead's score goes over 70

- Set lifecycle stage to Sales qualified
- Notify the owner: "Hot lead: {name}"

**Lost deals: try again in six months** (off at the start): When an event reaches Lost

- Wait 180 days
- Enrol in the "Still planning?" sequence

**"Check our availability" form**: When someone fills in "Check our availability"

- If source is referral
- Create a deal in Events: "{name}: new enquiry"

## Help articles

- How the retainer and payments work (Payments)
- Changing your date (Bookings)
- Final numbers and the seating plan (Planning)
- What happens on the day (The day)
- Working with suppliers you have booked (Planning)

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

1. Which of these stages do you use, and what has to be true before an event moves on? We assumed: Enquiry, Consultation, Proposal sent, Date held, Contract and retainer.
2. How do you price, and do you quote packages or line by line? We assumed: Full wedding planning at £4,800 one-off, Partial planning at £2,600 one-off, On-the-day coordination at £950 one-off, Private party planning at £1,800 one-off.
3. Where do events come from? We assumed: Website enquiry, Instagram, Wedding fair, Venue recommendation, Referral, Past client, Wedding directory.
4. Who do you lose to, and why? We assumed these rivals: another planner, the venue coordinator, planning it themselves, a larger agency, not going ahead; and these reasons: date not available, over budget, chose another planner, event cancelled, planning it themselves, went quiet.
5. What do clients ask you most? We assumed: Change of date, Guest numbers, Add-on request, Payments and invoices, Supplier question, On the day, Complaint.
6. What happens once an event is won? We assumed: book the first planning meeting for the client.
7. What do you record about each event and contact today, and where: spreadsheets, a booking system, email?
8. What does a good month look like: how many events, worth how much, and how many enquiries to win them?
9. Which emails may the CRM send on its own, and which must always wait for a person?

## Build steps

1. Set the words: a deal is a "Event", a company a "Client", a contact a "Contact" and a deal's value its "Event value".
2. Create the "Events" pipeline with its 7 stages, each stage's chance of winning and its usual meeting.
3. Add the 6 custom fields, with their options, and check each against what the client records today.
4. Load the price list: 6 products, with the client's own prices and VAT at 20%.
5. Import their clients and contacts, then their open events at the right stage.
6. Connect email and calendar, so emails and meetings are logged without typing.
7. Publish the website forms (Contact us, Check our availability, Newsletter sign-up) and test each from the client's site.
8. Turn on the help desk with these categories and reply times, and write the help articles from the client's own policies.
9. Switch on the 6 workflows and 4 sequences one at a time, after the client has read each email.
10. Start every agent in suggest mode. After two weeks, let the ones the team trusts make small changes on their own.
11. Train the team: one session for selling, one for service, and a weekly look at the forecast for the first month.
