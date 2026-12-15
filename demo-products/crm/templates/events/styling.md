# Venue styling and decor: CRM blueprint

The starting point for a real CRM build for venue styling and decor: what the demo sets up, the questions to ask the client and the steps to build it.

**Who it is for:** Dress venues for weddings and parties: flower walls, backdrops, chair covers and centrepieces.

**How the scout recognises one:** "venue styling", "venue stylist", "venue dressing", "event styling", "wedding styling", "wedding stylist", "chair covers", "chair sashes", "centrepieces", "centrepiece".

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
| Design consultation | 25% | Design consultation |
| Quote sent | 45% | Quote walk-through |
| Date held | 70% | Final details call |
| Booked (won) | 100% |  |
| Lost | 0% |  |

## Custom fields

| On | Field | Type | Options |
| --- | --- | --- | --- |
| Contact | Role | select | Couple, Planner, Venue coordinator, Booker, Accounts |
| Booking | Event type | select | Wedding, Civil partnership, Birthday, Anniversary, Baby shower, Christmas party, Summer party, Charity gala, Prom, Corporate event |
| Booking | Event date | date |  |
| Booking | Guests | number |  |
| Booking | Tables | number |  |
| Booking | Venue | text |  |
| Booking | Colours | text |  |

## Price list

Example prices for the niche: a real build uses the client's own.

| Product | Group | Price | Typical order | What it is |
| --- | --- | --- | --- | --- |
| Full venue styling | Packages | £2,400 one-off | one | Design, everything you need, and our team to set it up and take it down |
| Flower wall | Backdrops | £395 each | 1 to 2 items | A full-height silk flower wall, in white, blush or mixed |
| Starlight backdrop | Backdrops | £450 one-off | one | A fairy-light curtain behind the top table |
| Centrepieces | Tables | £38 each | 6 to 20 items | Tall or low, with flowers and candles, for each table |
| Chair covers and sashes | Chairs | £3.50 each | 60 to 180 items | Fitted covers with a sash in your colours |
| Light-up letters | Lighting | £75 each | 2 to 6 items | Five-foot letters: your initials, LOVE or MR & MRS |
| Table styling | Tables | £45 each | 6 to 20 items | Runners, chargers, napkins and candles for each table |
| Set-up and breakdown | Service | £180 one-off | one | Our team on the day, before guests arrive and after they leave |

## Where business comes from, and why it is lost

**Sources:** Instagram, Website enquiry, Wedding fair, Venue recommendation, Planner referral, Past client, TikTok.

**Lost because:** Date not available, Over budget, Venue supplies its own, Chose another stylist, Doing it themselves, Went quiet.

**Up against:** The venue's own package, Another stylist, Doing it themselves, The florist, Not going ahead.

## Quotes

A 25% deposit secures your date and the balance is due four weeks before. A £150 damage deposit is returned within seven days of collection. Prices exclude VAT.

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

**Categories:** Design changes, Guest numbers, Add-on request, Payments and deposits, Set-up and collection, Damage or breakage, Complaint.

**Hours:** Tuesday to Saturday 9am to 5pm, and on event days.

| Priority | First reply within | Resolved within |
| --- | --- | --- |
| Urgent | 1 hour | 8 hours |
| High | 4 hours | 24 hours |
| Medium | 8 hours | 2 days |
| Low | 24 hours | 5 days |

**What clients write in about:**

- Can we change the colours?
- Two more tables
- Adding a flower wall
- When is the balance due?
- What time will you arrive?
- Damage deposit not back yet
- A broken charger plate
- Centrepieces not as agreed

## Website forms

**Contact us** makes a conversation in the inbox. It asks for: Your name; Email; Phone (optional); How can we help.

**Check your date** makes a contact. It asks for: Your name; Email; Phone (optional); What is it for (Wedding, Birthday or anniversary, Corporate or charity event, Prom, Something else); Number of guests (Up to 50, 51 to 100, 101 to 150, 151 to 250, More than 250); Your venue; Your date, colours and ideas (optional).

**Newsletter sign-up** makes a contact. It asks for: First name (optional); Email.

## Sequences

**New enquiry**: book a design consultation within a week.

- Day 0, email: Your styling enquiry
- Day 2, email: A few rooms we have styled
- Day 6, task: Follow up personally

**After the quote**: hear back within ten days.

- Day 0, email: Your quote and mood board
- Day 3, call: Quote follow-up call
- Day 7, email: Holding your date

**After the big day**: a review and a referral from every client.

- Day 0, email: Thank you
- Day 14, email: Would you leave us a review?
- Day 44, task: Ask to share the photos

**Is your date still free?**: win back clients who went quiet.

- Day 0, email: Still planning?
- Day 7, task: Invite them to the studio open day

## Workflows

**Route new inbound leads**: When a contact is created

- Assign an owner, round the sales team
- Set lead status to new
- Create a task: "Call {name} within the hour", due today
- Enrol in the "New enquiry" sequence

**Booked: design meeting**: When a booking reaches Booked

- Create a task: "Book the design meeting for {name}", due in 2 days
- Open a ticket: "Set-up plan: {name}"
- Notify the owner: "Booked: {name}"

**Chase quiet deals**: When a booking has had nothing logged for 14 days

- Create a task: "Re-engage {name}", due in 1 day
- Draft an email for approval: "A new angle for {company}"

**Urgent tickets to the service lead**: When a ticket's priority is urgent

- Assign to the client care manager
- Notify the owner: "Urgent ticket: {name}"

**Hot lead alert**: When a lead's score goes over 70

- Set lifecycle stage to Sales qualified
- Notify the owner: "Hot lead: {name}"

**Lost deals: try again in six months** (off at the start): When a booking reaches Lost

- Wait 180 days
- Enrol in the "Is your date still free?" sequence

**"Check your date" form**: When someone fills in "Check your date"

- If source is referral
- Create a deal in Bookings: "{name}: new enquiry"

## Help articles

- Deposits and payments (Payments)
- Your design consultation (Planning)
- Set-up and collection (The day)
- Changing numbers or colours (Bookings)
- Looking after hired items (Hire)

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

1. Which of these stages do you use, and what has to be true before a booking moves on? We assumed: Enquiry, Design consultation, Quote sent, Date held.
2. How do you price, and do you quote packages or line by line? We assumed: Full venue styling at £2,400 one-off, Flower wall at £395 each, Starlight backdrop at £450 one-off, Centrepieces at £38 each.
3. Where do bookings come from? We assumed: Instagram, Website enquiry, Wedding fair, Venue recommendation, Planner referral, Past client, TikTok.
4. Who do you lose to, and why? We assumed these rivals: the venue's own package, another stylist, doing it themselves, the florist, not going ahead; and these reasons: date not available, over budget, venue supplies its own, chose another stylist, doing it themselves, went quiet.
5. What do clients ask you most? We assumed: Design changes, Guest numbers, Add-on request, Payments and deposits, Set-up and collection, Damage or breakage, Complaint.
6. What happens once a booking is won? We assumed: book the design meeting for the client.
7. What do you record about each booking and contact today, and where: spreadsheets, a booking system, email?
8. What does a good month look like: how many bookings, worth how much, and how many enquiries to win them?
9. Which emails may the CRM send on its own, and which must always wait for a person?

## Build steps

1. Set the words: a deal is a "Booking", a company a "Client", a contact a "Contact" and a deal's value its "Booking value".
2. Create the "Bookings" pipeline with its 6 stages, each stage's chance of winning and its usual meeting.
3. Add the 7 custom fields, with their options, and check each against what the client records today.
4. Load the price list: 8 products, with the client's own prices and VAT at 20%.
5. Import their clients and contacts, then their open bookings at the right stage.
6. Connect email and calendar, so emails and meetings are logged without typing.
7. Publish the website forms (Contact us, Check your date, Newsletter sign-up) and test each from the client's site.
8. Turn on the help desk with these categories and reply times, and write the help articles from the client's own policies.
9. Switch on the 6 workflows and 4 sequences one at a time, after the client has read each email.
10. Start every agent in suggest mode. After two weeks, let the ones the team trusts make small changes on their own.
11. Train the team: one session for selling, one for service, and a weekly look at the forecast for the first month.
