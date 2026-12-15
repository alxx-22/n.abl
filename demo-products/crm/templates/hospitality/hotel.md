# Hotels: CRM blueprint

The starting point for a real CRM build for hotels: what the demo sets up, the questions to ask the client and the steps to build it.

**Who it is for:** Sell meetings, events, weddings and corporate room rates for a hotel.

**How the scout recognises one:** "hotel", "bedrooms", "guest rooms", "suites", "spa", "overnight stay", "room rates", "check-in", "check-out", "leisure club".

## Words

| Thing | Called |
| --- | --- |
| Deal | Booking |
| Company | Account |
| Contact | Contact |
| Value | Booking value |
| Renewal | Rate renewal |

## Pipeline: Bookings

Winning new business.

| Stage | Chance of winning | Usual meeting |
| --- | --- | --- |
| Enquiry | 10% | Enquiry call |
| Show-round | 25% | Show-round |
| Proposal sent | 40% | Proposal walk-through |
| Provisional hold | 60% | Menu tasting |
| Contract sent | 80% | Final details |
| Confirmed (won) | 100% |  |
| Lost | 0% |  |

## Pipeline: Corporate rate renewals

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
| Contact | Role in booking | select | Booker, Decision maker, Event organiser, Travel manager, Accounts |
| Booking | Event type | select | Conference, Meeting, Wedding, Private dining, Party, Group stay, Corporate rate |
| Booking | Event date | date |  |
| Booking | Guests | number |  |

## Price list

Example prices for the niche: a real build uses the client's own.

| Product | Group | Price | Typical order | What it is |
| --- | --- | --- | --- | --- |
| Day delegate rate | Meetings and events | £55 per person | 12 to 120 people | Meeting room, lunch, refreshments and AV |
| 24-hour delegate rate | Meetings and events | £189 per person | 10 to 80 people | The day rate plus dinner, a bedroom and breakfast |
| Corporate room rate | Rooms | £129 a night | 60 to 400 nights | A fixed nightly rate for a firm, breakfast included |
| Wedding package | Weddings | £95 per person | 50 to 150 people | Ceremony, wedding breakfast, evening food and a coordinator |
| Private dining | Dining | £65 per person | 8 to 40 people | Three courses in a private room |
| Christmas party night | Parties | £49 per person | 20 to 150 people | Three courses, a DJ and a late bar |

## Where business comes from, and why it is lost

**Sources:** Website enquiry, Phone, Venue-finding agency, Repeat booker, Wedding fair, Social media.

**Lost because:** Dates not available, Price, Chose another venue, Event cancelled, Numbers too small, No response.

**Up against:** Another hotel nearby, A city-centre venue, A country house venue, A cheaper venue, Not going ahead.

## Quotes

A 25% deposit confirms the booking. The balance is due 14 days before the event. Prices exclude VAT.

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

**Categories:** Booking change, Cancellation, Dietary requirements, Invoice request, Complaint, Lost property, Special request.

**Hours:** Every day, 8am to 10pm.

| Priority | First reply within | Resolved within |
| --- | --- | --- |
| Urgent | 1 hour | 8 hours |
| High | 4 hours | 24 hours |
| Medium | 8 hours | 2 days |
| Low | 24 hours | 5 days |

**What clients write in about:**

- Change of numbers for Thursday
- Two vegans and one coeliac guest
- Invoice needs our PO number
- Cancelling our March board meeting
- Rooms not ready at check-in
- Laptop left in the meeting room
- Can we bring our own cake?
- Early check-in for our speakers

## Website forms

**Contact us** makes a conversation in the inbox. It asks for: Your name; Email; Phone (optional); Company, if any (optional); How can we help.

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

**Confirmed: hand over to the events team**: When a booking reaches Confirmed

- Create a task: "Book the planning meeting for {name}", due in 2 days
- Open a ticket: "Event planning: {name}"
- Notify the owner: "Confirmed: {name}"

**Chase quiet deals**: When a booking has had nothing logged for 14 days

- Create a task: "Re-engage {name}", due in 1 day
- Draft an email for approval: "A new angle for {company}"

**Urgent tickets to the service lead**: When a ticket's priority is urgent

- Assign to the guest relations manager
- Notify the owner: "Urgent ticket: {name}"

**Renewal coming up**: When a customer's renewal is 90 days away

- Create a deal in Corporate rate renewals: "{name}: renewal"
- Create a task: "Pull last year's room nights for {name}", due in 3 days
- Enrol in the "Corporate rate renewal" sequence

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

- Changing your numbers (Events)
- Dietary requirements and allergies (Events)
- Cancellation charges (Bookings)
- Corporate rates (Accounts)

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

1. Which of these stages do you use, and what has to be true before a booking moves on? We assumed: Enquiry, Show-round, Proposal sent, Provisional hold, Contract sent.
2. How do you price, and do you quote packages or line by line? We assumed: Day delegate rate at £55 per person, 24-hour delegate rate at £189 per person, Corporate room rate at £129 a night, Wedding package at £95 per person.
3. Where do bookings come from? We assumed: Website enquiry, Phone, Venue-finding agency, Repeat booker, Wedding fair, Social media.
4. Who do you lose to, and why? We assumed these rivals: another hotel nearby, a city-centre venue, a country house venue, a cheaper venue, not going ahead; and these reasons: dates not available, price, chose another venue, event cancelled, numbers too small, no response.
5. What do accounts ask you most? We assumed: Booking change, Cancellation, Dietary requirements, Invoice request, Complaint, Lost property, Special request.
6. What happens once a booking is won? We assumed: book the planning meeting for the account.
7. What do you record about each booking and contact today, and where: spreadsheets, a booking system, email?
8. What does a good month look like: how many bookings, worth how much, and how many enquiries to win them?
9. Which emails may the CRM send on its own, and which must always wait for a person?

## Build steps

1. Set the words: a deal is a "Booking", a company a "Account", a contact a "Contact" and a deal's value its "Booking value".
2. Create the "Bookings" pipeline with its 7 stages, each stage's chance of winning and its usual meeting.
3. Create the "Corporate rate renewals" pipeline with its 5 stages, each stage's chance of winning and its usual meeting.
4. Add the 4 custom fields, with their options, and check each against what the client records today.
5. Load the price list: 6 products, with the client's own prices and VAT at 20%.
6. Import their accounts and contacts, then their open bookings at the right stage.
7. Connect email and calendar, so emails and meetings are logged without typing.
8. Publish the website forms (Contact us, Check availability, Newsletter sign-up) and test each from the client's site.
9. Turn on the help desk with these categories and reply times, and write the help articles from the client's own policies.
10. Switch on the 7 workflows and 4 sequences one at a time, after the client has read each email.
11. Start every agent in suggest mode. After two weeks, let the ones the team trusts make small changes on their own.
12. Train the team: one session for selling, one for service, and a weekly look at the forecast for the first month.
