import { voice, chat, documents, office, copilot, crm, knowledge, bespoke } from '../film/cards.js'

/* ============================================================
   THE PRODUCTS — what AI can take off a business's hands

   One chapter each on the home page (sections/Products.jsx): the words
   on one side, and the product doing its job on the other, playing as the
   words are read. This replaces two things that said the same thing twice:
   the long See it work film, which ran three of these end to end before
   the rest of the page could be reached, and the grid of wipe cards that
   listed them again underneath.

   Each chapter reads in one pass (2026-12, second version): what it is
   (the name and one line), what the problem costs (one figure, in time or
   money, never a bare percentage a skim reader can't place), and what comes
   off the team's plate, struck through in ember the way "tabs" is in the
   headline. The figure's words are as short as they can be: the unit says
   "3 days a week", the line only what is being counted. One line in ice keeps what stays in the team's hands.

   THE FIGURES are published research, never ours, each with its source on
   the page (voice-and-tone.md, section 8: we never invent a statistic).
   Where the source gives a percentage, the page turns it into the time it
   means and says so in `more`, which opens under the source; the arithmetic
   is the only step.
   Checked against the original in 2026-12:
   - 3 days: Salesforce, State of Sales, 7th edition (2026; 4,050 sales
     professionals, Aug to Sep 2025), p. 9: reps spend 60% of their time
     not selling. 60% of a five-day week is three days a week.
   - $12.9m: Gartner, on its data quality page: poor data quality costs
     organisations at least USD 12.9m a year on average (Gartner research,
     2020). A large-company average, so it is stated as an average.
   - 86 hours: "Late Payments Research", London Economics for the
     Department for Business and Trade and the Small Business Commissioner
     (July 2025), headline findings: staff time chasing late payment,
     on average 86 hours a year per business affected.
   - 1 in 3: Maple, "The State of Restaurant Phone Communication" (Dec
     2025): restaurants miss 33% of calls at peak, merchant-reported, 1.2m
     US calls Dec 2023 to Nov 2025. A vendor's figure; the source says so.
   - 42 hours: Harvard Business Review, "The Short Life of Online Sales
     Leads" (Oldroyd, McElheran, Elkington, March 2011): the average
     response time to a web lead. NOT read in the original (paywalled);
     quoted consistently in these terms by secondary sources. Check it
     before relying on it, or swap it.
   - 9.2 days: Ardent Partners, "Accounts Payable Metrics that Matter in
     2025" (as published by its sponsor, Thomson Reuters, April 2025): the
     average AP organisation takes 9.2 days to process a single invoice.
   - 10 hours: Atlassian, State of Teams 2025 (12,000 knowledge workers and
     200 executives): leaders and teams spend 25% of their time searching
     for answers. 25% of a 40-hour week is ten hours a week.
   - GBP 0: ours, not research: the discovery call is free (Hero.jsx).

   They are examples, not a menu, in the order the assistant knows them:
   sales first (the call, the pipeline, the admin behind them), then the
   phone and the bookings for hospitality, then the rest (2026-12).

   `side` is where the product's animation sits; the words take the other
   half. They pair up, staying on one side while one product leads into a
   related one (the phone into the chat, the paperwork into the admin)
   and crossing when the subject changes, so the light that carries one
   product into the next travels across the page only when the story does.

   scripts/build-knowledge.mjs reads the titles out of this file to check
   the site assistant knows every product the page shows: keep each title
   on one line, as a single-quoted string after the key.
   ============================================================ */
export const PRODUCTS = [
  {
    n: '01', id: 'copilot', side: 'right', scene: copilot,
    title: 'Sales co-pilot', label: 'For your sales process',
    body: 'It hears the objection, shows you the answer, and writes the follow-up.',
    stat: { num: '3', unit: 'days a week', line: 'a salesperson spends on work that isn’t selling.', src: 'Salesforce, 2026', more: 'State of Sales 2026: 60% of their time, as days of a five-day week' },
    off: ['Writing up call notes', 'Drafting the follow-up', 'Hunting for answers mid-call'],
  },
  {
    n: '02', id: 'crm', side: 'right', scene: crm,
    title: 'Agentic CRM', label: 'For your sales process',
    body: 'A CRM that updates itself, set up for how you sell.',
    stat: { num: '$12.9m', unit: 'a year', line: 'the average company loses to bad data.', src: 'Gartner, 2020', more: 'Data quality research; a large-company average' },
    off: ['Logging calls and emails', 'Updating deal stages', 'Remembering the next step'],
    keep: 'Nothing sent without your approval',
  },
  {
    n: '03', id: 'office', side: 'left', scene: office,
    title: 'Back-office agent', label: 'For sales and operations',
    body: 'The admin behind every deal, done before you log on.',
    stat: { num: '86', unit: 'hours a year', line: 'spent chasing late payments, per UK business affected.', src: 'Department for Business and Trade, 2025' },
    off: ['Chasing invoices and renewals', 'Building the weekly numbers', 'Setting up new customers'],
  },
  {
    n: '04', id: 'voice', side: 'right', scene: voice,
    title: 'Voice receptionist', label: 'For hospitality',
    body: 'Answers every call and takes the booking, day or night.',
    stat: { num: '1 in 3', unit: 'calls missed', line: 'at peak times, restaurants report.', src: 'Maple, 2025', more: '1.2m US restaurant calls, 2023–25' },
    off: ['Missed calls at peak', 'Bookings taken by hand', 'Chasing deposits'],
    keep: 'Try it on your own venue first',
  },
  {
    n: '05', id: 'chat', side: 'right', scene: chat,
    title: 'Chat and messaging', label: 'For sales and hospitality',
    body: 'Replies in seconds on your website, WhatsApp and Instagram.',
    stat: { num: '42', unit: 'hours', line: 'to answer a website lead, on average.', src: 'Harvard Business Review, 2011' },
    off: ['Leads left waiting overnight', 'The same questions, answered again', 'Back and forth to book a call'],
    keep: 'A person steps in when needed',
  },
  {
    n: '06', id: 'documents', side: 'left', scene: documents,
    title: 'Document AI', label: 'For finance and operations',
    body: 'Reads the paperwork and enters it for you.',
    stat: { num: '9.2', unit: 'days', line: 'to process one invoice, on average.', src: 'Ardent Partners, 2025', more: 'AP Metrics that Matter 2025' },
    off: ['Retyping names, amounts and dates', 'Checking each one against the order', 'Fixing entry errors'],
    keep: 'Only the unclear ones left for a person',
  },
  {
    n: '07', id: 'knowledge', side: 'left', scene: knowledge,
    title: 'Knowledge assistant', label: 'For any team',
    body: 'Answers from your own documents, with the source.',
    stat: { num: '10', unit: 'hours a week', line: 'spent searching for answers.', src: 'Atlassian, 2025', more: 'State of Teams 2025: 25% of their time' },
    off: ['Digging through folders', 'Asking around for the price', 'Two answers to one question'],
    keep: 'Every answer shows its source',
  },
  {
    n: '08', id: 'bespoke', side: 'right', scene: bespoke,
    title: 'Built for you', label: 'For anything else',
    body: 'One job eating your time? We’ll build for it, or tell you AI can’t.',
    stat: { num: '£0', unit: '', line: 'to find out if AI can do it. The first call is free.' },
    off: ['The job nobody wants', 'Copying between systems', 'The spreadsheet only one person understands'],
    keep: 'Made for how you already work',
  },
]
