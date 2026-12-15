# Event catering: CRM blueprint

The starting point for a real CRM build for event catering: what the demo sets up, the questions to ask the client and the steps to build it.

**Who it is for:** Cater weddings, parties and corporate events, from canapés to the bar.

**How the scout recognises one:** "catering", "caterer", "caterers", "event catering", "wedding catering", "wedding breakfast", "canapes", "canapés", "menu tasting", "hog roast".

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
| Enquiry | 10% | Enquiry call |
| Menu proposal | 30% | Menu walk-through |
| Tasting | 50% | Menu tasting |
| Date held | 70% | Final details call |
| Confirmed (won) | 100% |  |
| Lost | 0% |  |

## Pipeline: Repeat events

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
| Contact | Role | select | Couple, Booker, Event organiser, Venue coordinator, Accounts |
| Event | Event type | select | Wedding, Civil partnership, Birthday, Anniversary, Corporate lunch, Conference, Christmas party, Summer party, Charity gala |
| Event | Event date | date |  |
| Event | Guests | number |  |
| Event | Venue | text |  |
| Event | Service style | select | Sit-down, Buffet, Sharing platters, Canapés only, Hog roast or BBQ, Delivered |

## Price list

Example prices for the niche: a real build uses the client's own.

| Product | Group | Price | Typical order | What it is |
| --- | --- | --- | --- | --- |
| Wedding breakfast | Weddings | £58 per person | 60 to 160 people | Three courses, served at the table |
| Canapés | Receptions | £12 per person | 60 to 160 people | Five canapés each with the drinks reception |
| Evening food | Evening | £14 per person | 80 to 200 people | Bacon rolls, pizza or a grazing table for the evening |
| Three-course dinner | Dinners | £52 per person | 60 to 400 people | A plated dinner for galas, awards nights and Christmas parties |
| Corporate lunch | Corporate | £16 per person | 12 to 120 people | Sandwiches, salads and something hot, delivered and set out |
| Hog roast or BBQ | Hog roasts and BBQs | £24 per person | 50 to 250 people | Cooked on site, with sides and rolls |
| Bar service | Bar | £450 one-off | one | Our bar, licence and bar staff for the night |
| Waiting staff | Staff | £22 an hour | 12 to 80 hours | Waiting and front-of-house staff, each an hour |

## Where business comes from, and why it is lost

**Sources:** Website enquiry, Venue recommendation, Wedding fair, Instagram, Past client, Planner referral.

**Lost because:** Date not available, Over budget per head, Venue's own caterer, Chose another caterer, Event cancelled, Went quiet.

**Up against:** The venue's own caterer, Another caterer, A street food van, Doing it themselves, Not going ahead.

## Quotes

A 25% deposit holds your date. Final numbers are due 14 days before and the balance seven days before. Prices exclude VAT.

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

**Categories:** Menu changes, Dietary needs, Guest numbers, Payments and deposits, Bar and drinks, On the day, Complaint.

**Hours:** Monday to Friday 9am to 5pm, and on event days.

| Priority | First reply within | Resolved within |
| --- | --- | --- |
| Urgent | 1 hour | 8 hours |
| High | 4 hours | 24 hours |
| Medium | 8 hours | 2 days |
| Low | 24 hours | 5 days |

**What clients write in about:**

- Swapping the main course
- Allergy list for Saturday
- Numbers have dropped to 96
- When is the balance due?
- Can we bring our own wine?
- Food came out late
- Lunch order for Thursday
- Timings on the day

## Website forms

**Contact us** makes a conversation in the inbox. It asks for: Your name; Email; Phone (optional); Company, if any (optional); How can we help.

**Ask for a menu** makes a contact. It asks for: Your name; Email; Phone (optional); What is it for (Wedding, Birthday or anniversary, Corporate event, Something else); Number of guests (Up to 50, 51 to 100, 101 to 150, 151 to 250, More than 250); What would you like (optional) (A sit-down meal, Buffet or sharing platters, Canapés, Hog roast or BBQ, Not sure yet); Your date, venue and anything else (optional).

**Newsletter sign-up** makes a contact. It asks for: First name (optional); Email.

## Sequences

**New enquiry**: send menus and book a tasting within a week.

- Day 0, email: Your catering enquiry
- Day 2, email: Menus for events like yours
- Day 6, task: Follow up personally

**After the tasting**: hold the date within a week.

- Day 0, email: After your tasting
- Day 3, call: Tasting follow-up call
- Day 7, email: Holding your date

**Next season's menu**: rebook repeat clients for the coming season.

- Day 0, email sent by a person: Our new season menus
- Day 2, task: Check their last event
- Day 5, call: Rebooking call

**Still looking for a caterer?**: win back enquiries that went quiet.

- Day 0, email: If plans change
- Day 14, task: Invite them to a tasting evening

## Workflows

**Route new inbound leads**: When a contact is created

- Assign an owner, round the sales team
- Set lead status to new
- Create a task: "Call {name} within the hour", due today
- Enrol in the "New enquiry" sequence

**Confirmed: menu planning**: When an event reaches Confirmed

- Create a task: "Book the menu planning meeting for {name}", due in 2 days
- Open a ticket: "Kitchen sheet: {name}"
- Notify the owner: "Confirmed: {name}"

**Chase quiet deals**: When an event has had nothing logged for 14 days

- Create a task: "Re-engage {name}", due in 1 day
- Draft an email for approval: "A new angle for {company}"

**Urgent tickets to the service lead**: When a ticket's priority is urgent

- Assign to the client care manager
- Notify the owner: "Urgent ticket: {name}"

**Renewal coming up**: When a customer's renewal is 90 days away

- Create a deal in Repeat events: "{name}: renewal"
- Create a task: "Send next season's menus to {name}", due in 3 days
- Enrol in the "Next season's menu" sequence

**Hot lead alert**: When a lead's score goes over 70

- Set lifecycle stage to Sales qualified
- Notify the owner: "Hot lead: {name}"

**Lost deals: try again in six months** (off at the start): When an event reaches Lost

- Wait 180 days
- Enrol in the "Still looking for a caterer?" sequence

**"Ask for a menu" form**: When someone fills in "Ask for a menu"

- If source is referral
- Create a deal in Events: "{name}: new enquiry"

## Help articles

- Deposits and final numbers (Payments)
- Allergies and dietary needs (Food)
- Your tasting (Planning)
- Bars and corkage (Drinks)
- What we need from your venue (The day)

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

1. Which of these stages do you use, and what has to be true before an event moves on? We assumed: Enquiry, Menu proposal, Tasting, Date held.
2. How do you price, and do you quote packages or line by line? We assumed: Wedding breakfast at £58 per person, Canapés at £12 per person, Evening food at £14 per person, Three-course dinner at £52 per person.
3. Where do events come from? We assumed: Website enquiry, Venue recommendation, Wedding fair, Instagram, Past client, Planner referral.
4. Who do you lose to, and why? We assumed these rivals: the venue's own caterer, another caterer, a street food van, doing it themselves, not going ahead; and these reasons: date not available, over budget per head, venue's own caterer, chose another caterer, event cancelled, went quiet.
5. What do clients ask you most? We assumed: Menu changes, Dietary needs, Guest numbers, Payments and deposits, Bar and drinks, On the day, Complaint.
6. What happens once an event is won? We assumed: book the menu planning meeting for the client.
7. What do you record about each event and contact today, and where: spreadsheets, a booking system, email?
8. What does a good month look like: how many events, worth how much, and how many enquiries to win them?
9. Which emails may the CRM send on its own, and which must always wait for a person?

## Build steps

1. Set the words: a deal is a "Event", a company a "Client", a contact a "Contact" and a deal's value its "Event value".
2. Create the "Events" pipeline with its 6 stages, each stage's chance of winning and its usual meeting.
3. Create the "Repeat events" pipeline with its 5 stages, each stage's chance of winning and its usual meeting.
4. Add the 6 custom fields, with their options, and check each against what the client records today.
5. Load the price list: 8 products, with the client's own prices and VAT at 20%.
6. Import their clients and contacts, then their open events at the right stage.
7. Connect email and calendar, so emails and meetings are logged without typing.
8. Publish the website forms (Contact us, Ask for a menu, Newsletter sign-up) and test each from the client's site.
9. Turn on the help desk with these categories and reply times, and write the help articles from the client's own policies.
10. Switch on the 7 workflows and 4 sequences one at a time, after the client has read each email.
11. Start every agent in suggest mode. After two weeks, let the ones the team trusts make small changes on their own.
12. Train the team: one session for selling, one for service, and a weekly look at the forecast for the first month.
