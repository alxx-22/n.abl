# Restaurants and private dining: CRM blueprint

The starting point for a real CRM build for restaurants and private dining: what the demo sets up, the questions to ask the client and the steps to build it.

**Who it is for:** Sell private dining, group bookings, parties and exclusive hire for a restaurant.

**How the scout recognises one:** "restaurant", "private dining room", "private dining", "chef", "tasting menu", "set menu", "a la carte", "brunch", "sunday lunch", "bistro".

## Words

| Thing | Called |
| --- | --- |
| Deal | Booking |
| Company | Account |
| Contact | Contact |
| Value | Booking value |
| Renewal | Repeat booking |

## Pipeline: Group bookings

Winning new business.

| Stage | Chance of winning | Usual meeting |
| --- | --- | --- |
| Enquiry | 15% | Enquiry call |
| Menu sent | 40% | Menu chat |
| Provisional hold | 65% | Final details |
| Deposit requested | 85% | Deposit call |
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
| Private dining room | Private dining | £55 per person | 8 to 20 people | Three courses for up to 20 in our private room |
| Exclusive hire | Exclusive hire | £4,500 one-off | one | The whole restaurant for your party |
| Set lunch for groups | Groups | £28 per person | 10 to 40 people | Two courses and coffee for ten or more |
| Christmas party menu | Christmas | £42 per person | 12 to 80 people | Three courses, crackers and a glass of fizz |
| Canapé and fizz reception | Receptions | £24 per person | 20 to 80 people | Canapés and a glass of fizz for a standing party |
| Small wedding reception | Weddings | £75 per person | 20 to 60 people | A wedding meal for up to 60 after the ceremony |

## Where business comes from, and why it is lost

**Sources:** Website enquiry, Phone, Walk-in, Repeat booker, Booking platform, Instagram.

**Lost because:** Date not available, Price per head, Chose another restaurant, Group too big, Event cancelled, Went quiet.

**Up against:** Another restaurant nearby, A hotel restaurant, A private members club, A cheaper chain, Not going ahead.

## Quotes

A £10 a head deposit holds the room and comes off your bill. Pre-orders are due seven days before. A 12.5% service charge is added.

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

**Categories:** Booking change, Dietary requirements, Pre-order, Payments and deposits, Complaint, Lost property, Special request.

**Hours:** Tuesday to Sunday, 10am to 10pm.

| Priority | First reply within | Resolved within |
| --- | --- | --- |
| Urgent | 1 hour | 8 hours |
| High | 4 hours | 24 hours |
| Medium | 8 hours | 2 days |
| Low | 24 hours | 5 days |

**What clients write in about:**

- Two more for Friday
- Allergen sheet for the menu
- Pre-orders for our party
- When is the deposit due?
- Service was slow on Saturday
- Scarf left in the private room
- A birthday cake at the end
- Invoice to our office

## Website forms

**Contact us** makes a conversation in the inbox. It asks for: Your name; Email; Phone (optional); Company, if any (optional); How can we help.

**Book for a group** makes a contact. It asks for: Your name; Email; Phone (optional); What is it for (Client or team dinner, Birthday or celebration, Christmas party, Wedding meal, Something else); Number of guests (8 to 12, 13 to 20, 21 to 40, 41 to 80, More than 80); Your date and anything else (optional).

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

**Confirmed: send the pre-order form**: When a booking reaches Confirmed

- Create a task: "Send the pre-order form for {name}", due in 2 days
- Open a ticket: "Kitchen notes: {name}"
- Notify the owner: "Confirmed: {name}"

**Chase quiet deals**: When a booking has had nothing logged for 14 days

- Create a task: "Re-engage {name}", due in 1 day
- Draft an email for approval: "A new angle for {company}"

**Urgent tickets to the service lead**: When a ticket's priority is urgent

- Assign to the restaurant manager
- Notify the owner: "Urgent ticket: {name}"

**Hot lead alert**: When a lead's score goes over 70

- Set lifecycle stage to Sales qualified
- Notify the owner: "Hot lead: {name}"

**Lost deals: try again in six months** (off at the start): When a booking reaches Lost

- Wait 180 days
- Enrol in the "Win back lost bookings" sequence

**"Book for a group" form**: When someone fills in "Book for a group"

- If source is referral
- Create a deal in Group bookings: "{name}: new enquiry"

## Help articles

- Deposits and pre-orders (Bookings)
- Allergies and dietary needs (Food)
- Exclusive hire (Bookings)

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

1. Which of these stages do you use, and what has to be true before a booking moves on? We assumed: Enquiry, Menu sent, Provisional hold, Deposit requested.
2. How do you price, and do you quote packages or line by line? We assumed: Private dining room at £55 per person, Exclusive hire at £4,500 one-off, Set lunch for groups at £28 per person, Christmas party menu at £42 per person.
3. Where do bookings come from? We assumed: Website enquiry, Phone, Walk-in, Repeat booker, Booking platform, Instagram.
4. Who do you lose to, and why? We assumed these rivals: another restaurant nearby, a hotel restaurant, a private members club, a cheaper chain, not going ahead; and these reasons: date not available, price per head, chose another restaurant, group too big, event cancelled, went quiet.
5. What do accounts ask you most? We assumed: Booking change, Dietary requirements, Pre-order, Payments and deposits, Complaint, Lost property, Special request.
6. What happens once a booking is won? We assumed: send the pre-order form for the account.
7. What do you record about each booking and contact today, and where: spreadsheets, a booking system, email?
8. What does a good month look like: how many bookings, worth how much, and how many enquiries to win them?
9. Which emails may the CRM send on its own, and which must always wait for a person?

## Build steps

1. Set the words: a deal is a "Booking", a company a "Account", a contact a "Contact" and a deal's value its "Booking value".
2. Create the "Group bookings" pipeline with its 6 stages, each stage's chance of winning and its usual meeting.
3. Add the 4 custom fields, with their options, and check each against what the client records today.
4. Load the price list: 6 products, with the client's own prices and VAT at 20%.
5. Import their accounts and contacts, then their open bookings at the right stage.
6. Connect email and calendar, so emails and meetings are logged without typing.
7. Publish the website forms (Contact us, Book for a group, Newsletter sign-up) and test each from the client's site.
8. Turn on the help desk with these categories and reply times, and write the help articles from the client's own policies.
9. Switch on the 6 workflows and 4 sequences one at a time, after the client has read each email.
10. Start every agent in suggest mode. After two weeks, let the ones the team trusts make small changes on their own.
11. Train the team: one session for selling, one for service, and a weekly look at the forecast for the first month.
