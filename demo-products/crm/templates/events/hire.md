# Marquee, furniture and equipment hire: CRM blueprint

The starting point for a real CRM build for marquee, furniture and equipment hire: what the demo sets up, the questions to ask the client and the steps to build it.

**Who it is for:** Hire out marquees, furniture, linen, heating and power for weddings, parties and festivals.

**How the scout recognises one:** "marquee", "marquees", "marquee hire", "stretch tent", "tipi", "tipis", "furniture hire", "chair hire", "table hire", "chiavari".

## Words

| Thing | Called |
| --- | --- |
| Deal | Hire |
| Company | Customer |
| Contact | Contact |
| Value | Hire value |
| Sector | Customer type |
| Renewal | Repeat hire |

## Pipeline: Hires

Winning new business.

| Stage | Chance of winning | Usual meeting |
| --- | --- | --- |
| Enquiry | 10% | Enquiry call |
| Site visit | 25% | Site visit |
| Quote sent | 45% | Quote call |
| Provisional booking | 65% | Final details call |
| Confirmed (won) | 100% |  |
| Lost | 0% |  |

## Pipeline: Repeat hires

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
| Contact | Role | select | Customer, Planner, Site contact, Event organiser, Accounts |
| Hire | Event type | select | Wedding, Birthday, Garden party, Festival, Corporate event, Christmas party, Summer party, Charity gala, Prom, Fete or show |
| Hire | Event date | date |  |
| Hire | Guests | number |  |
| Hire | Site | text |  |
| Hire | Ground | select | Grass, Hard standing, Mixed, Not checked yet |

## Price list

Example prices for the niche: a real build uses the client's own.

| Product | Group | Price | Typical order | What it is |
| --- | --- | --- | --- | --- |
| Marquee, 9m x 18m | Marquees | £2,950 one-off | one | Clear-span marquee for up to 120 seated, with lining and matting |
| Stretch tent | Marquees | £1,650 one-off | one | Open-sided stretch tent for up to 80, for gardens and festivals |
| Chiavari chairs | Furniture | £4.20 each | 60 to 200 items | Gold, silver or white, with a seat pad |
| Round tables | Furniture | £9 each | 6 to 20 items | Six-foot rounds that seat ten |
| Table linen | Linen | £8 each | 6 to 20 items | Floor-length white cloths for round tables |
| Dance floor | Extras | £450 one-off | one | Black and white, 16ft by 16ft, laid on site |
| Patio heaters | Extras | £65 each | 2 to 8 items | Gas heaters, with the bottles |
| Silent generator | Power | £295 a day | 1 to 2 days | Power for the lighting, the caterer and the band |
| Delivery and collection | Delivery | £120 one-off | one | Delivery, set-up and collection within 30 miles |

## Where business comes from, and why it is lost

**Sources:** Website enquiry, Phone call, Repeat customer, Planner referral, Venue recommendation, Wedding fair, Google ads.

**Lost because:** Kit not free on the date, Over budget, Site not suitable, Chose another hire firm, Event cancelled, Went quiet.

**Up against:** Another hire firm, The venue's own furniture, A cheaper marquee firm, Buying their own, Not going ahead.

## Quotes

A 30% deposit holds the kit for your date. The balance is due 14 days before delivery. Damaged or missing items are charged at cost. Prices exclude VAT.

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

**Categories:** Delivery and collection, Change to order, Damaged or missing items, Site and access, Payments and deposits, Weather, Complaint.

**Hours:** Monday to Saturday 8am to 6pm.

| Priority | First reply within | Resolved within |
| --- | --- | --- |
| Urgent | 1 hour | 8 hours |
| High | 4 hours | 24 hours |
| Medium | 8 hours | 2 days |
| Low | 24 hours | 5 days |

**What clients write in about:**

- Delivery time on Friday
- Twenty more chairs
- Two chairs arrived broken
- The gate is narrower than we said
- Balance invoice
- Wind forecast for Saturday
- Collection was late
- Missing table linen

## Website forms

**Contact us** makes a conversation in the inbox. It asks for: Your name; Email; Phone (optional); Company, if any (optional); How can we help.

**Get a hire quote** makes a contact. It asks for: Your name; Email; Phone; What is it for (Wedding, Party, Festival or fete, Corporate event, Something else); What do you need (A marquee, Furniture only, A marquee and furniture, Power, heating or toilets, Not sure yet); Where is it? (town or venue); Your date, numbers and anything else (optional).

**Newsletter sign-up** makes a contact. It asks for: First name (optional); Email.

## Sequences

**New enquiry**: a site visit or a quote within a week.

- Day 0, email: Your hire enquiry
- Day 1, call: Enquiry call
- Day 4, email: A few set-ups like yours

**After the quote**: a provisional booking within ten days.

- Day 0, email: Your quote
- Day 3, call: Quote follow-up call
- Day 7, email: Holding the kit for you

**Rebook for next season**: rebook repeat hires before the season fills.

- Day 0, email sent by a person: Next year's hire
- Day 2, task: Check last year's job sheet
- Day 5, call: Rebooking call

**Still need kit?**: win back hires that went elsewhere.

- Day 0, email: If plans change
- Day 60, email: Booking for next year

## Workflows

**Route new inbound leads**: When a contact is created

- Assign an owner, round the sales team
- Set lead status to new
- Create a task: "Call {name} within the hour", due today
- Enrol in the "New enquiry" sequence

**Confirmed: book the crew**: When a hire reaches Confirmed

- Create a task: "Book delivery and the crew for {name}", due in 2 days
- Open a ticket: "Job sheet: {name}"
- Notify the owner: "Confirmed: {name}"

**Chase quiet deals**: When a hire has had nothing logged for 14 days

- Create a task: "Re-engage {name}", due in 1 day
- Draft an email for approval: "A new angle for {company}"

**Urgent tickets to the service lead**: When a ticket's priority is urgent

- Assign to the operations manager
- Notify the owner: "Urgent ticket: {name}"

**Renewal coming up**: When a customer's renewal is 90 days away

- Create a deal in Repeat hires: "{name}: renewal"
- Create a task: "Send next season's prices to {name}", due in 3 days
- Enrol in the "Rebook for next season" sequence

**Hot lead alert**: When a lead's score goes over 70

- Set lifecycle stage to Sales qualified
- Notify the owner: "Hot lead: {name}"

**Lost deals: try again in six months** (off at the start): When a hire reaches Lost

- Wait 180 days
- Enrol in the "Still need kit?" sequence

**"Get a hire quote" form**: When someone fills in "Get a hire quote"

- If source is referral
- Create a deal in Hires: "{name}: new enquiry"

## Help articles

- Deposits, balance and damage (Payments)
- What we need to know about your site (Planning)
- Delivery and collection (Delivery)
- If the weather turns (Weather)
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

Help desk, Marketing, Quotes, Sequences, Renewals.

## Questions for the client

1. Which of these stages do you use, and what has to be true before a hire moves on? We assumed: Enquiry, Site visit, Quote sent, Provisional booking.
2. How do you price, and do you quote packages or line by line? We assumed: Marquee, 9m x 18m at £2,950 one-off, Stretch tent at £1,650 one-off, Chiavari chairs at £4.20 each, Round tables at £9 each.
3. Where do hires come from? We assumed: Website enquiry, Phone call, Repeat customer, Planner referral, Venue recommendation, Wedding fair, Google ads.
4. Who do you lose to, and why? We assumed these rivals: another hire firm, the venue's own furniture, a cheaper marquee firm, buying their own, not going ahead; and these reasons: kit not free on the date, over budget, site not suitable, chose another hire firm, event cancelled, went quiet.
5. What do customers ask you most? We assumed: Delivery and collection, Change to order, Damaged or missing items, Site and access, Payments and deposits, Weather, Complaint.
6. What happens once a hire is won? We assumed: book delivery and the crew for the customer.
7. What do you record about each hire and contact today, and where: spreadsheets, a booking system, email?
8. What does a good month look like: how many hires, worth how much, and how many enquiries to win them?
9. Which emails may the CRM send on its own, and which must always wait for a person?

## Build steps

1. Set the words: a deal is a "Hire", a company a "Customer", a contact a "Contact" and a deal's value its "Hire value".
2. Create the "Hires" pipeline with its 6 stages, each stage's chance of winning and its usual meeting.
3. Create the "Repeat hires" pipeline with its 5 stages, each stage's chance of winning and its usual meeting.
4. Add the 6 custom fields, with their options, and check each against what the client records today.
5. Load the price list: 9 products, with the client's own prices and VAT at 20%.
6. Import their customers and contacts, then their open hires at the right stage.
7. Connect email and calendar, so emails and meetings are logged without typing.
8. Publish the website forms (Contact us, Get a hire quote, Newsletter sign-up) and test each from the client's site.
9. Turn on the help desk with these categories and reply times, and write the help articles from the client's own policies.
10. Switch on the 7 workflows and 4 sequences one at a time, after the client has read each email.
11. Start every agent in suggest mode. After two weeks, let the ones the team trusts make small changes on their own.
12. Train the team: one session for selling, one for service, and a weekly look at the forecast for the first month.
