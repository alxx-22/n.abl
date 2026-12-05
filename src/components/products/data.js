import { voice, chat, documents, office, copilot, crm, knowledge, bespoke } from '../film/cards.js'

/* ============================================================
   THE PRODUCTS — what AI can take off a business's hands

   One chapter each on the home page (sections/Products.jsx): the words
   on one side, and the product doing its job on the other, playing as the
   words are read. This replaces two things that said the same thing twice:
   the long See it work film, which ran three of these end to end before
   the rest of the page could be reached, and the grid of wipe cards that
   listed them again underneath.

   Each chapter is short on purpose (2026-12): one figure that shows the
   problem is real, one line on what it does, and three outcomes of a few
   words each. The animation beside it shows the rest.

   THE FIGURES are published research, never ours, each with its source on
   the page (voice-and-tone.md, section 8: we never invent a statistic).
   Checked against the original in 2026-12:
   - Salesforce, State of Sales, 7th edition (2026; 4,050 sales
     professionals surveyed Aug to Sep 2025): 60% not selling (p. 9),
     46% data quality hurts sales (p. 15), manual errors the #1 data issue
     (p. 15), 19% of data inaccessible (p. 16, from Salesforce's data and
     analytics survey), 42% overwhelmed by tools (p. 17), 94% agents
     essential to growth (p. 2).
   - Maple, "The State of Restaurant Phone Communication" (Dec 2025):
     restaurants miss 33% of calls at peak, merchant-reported, 1.2m US calls
     Dec 2023 to Nov 2025. A vendor's figure, so the source line says so.
   - Harvard Business Review, "The Short Life of Online Sales Leads"
     (Oldroyd, McElheran, Elkington, March 2011): firms that tried to contact
     a lead within an hour were nearly seven times as likely to qualify it.
     NOT read in the original (paywalled); widely quoted in these words.
     Check it before relying on it, or swap it.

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
    title: 'Sales co-pilot', label: 'For sales teams',
    stat: { big: '60%', line: 'of a sales rep’s week goes on work that isn’t selling.', src: 'Salesforce, State of Sales, 2026' },
    body: 'It hears the objection, shows your rep the answer, and writes the follow-up.',
    gets: ['Objections answered live', 'Every call transcribed and translated', 'Notes and follow-up written for you'],
  },
  {
    n: '02', id: 'crm', side: 'right', scene: crm,
    title: 'Agentic CRM', label: 'For sales teams',
    stat: { big: '46%', line: 'of sales pros using AI agents say data quality issues hurt their sales.', src: 'Salesforce, State of Sales, 2026' },
    body: 'A CRM that updates itself, set up for how your team sells.',
    gets: ['Every call and email logged', 'Next steps set, follow-ups drafted', 'Nothing sent without your approval'],
  },
  {
    n: '03', id: 'office', side: 'left', scene: office,
    title: 'Back-office agent', label: 'For sales and operations',
    stat: { big: '42%', line: 'of sales reps are overwhelmed by too many tools.', src: 'Salesforce, State of Sales, 2026' },
    body: 'The admin behind every deal, done before your team logs on.',
    gets: ['Invoices and renewals chased', 'Weekly numbers prepared', 'New customers set up'],
  },
  {
    n: '04', id: 'voice', side: 'right', scene: voice,
    title: 'Voice receptionist', label: 'For hospitality',
    stat: { big: '33%', line: 'of calls go unanswered at peak service, as restaurants report it.', src: 'Maple, 1.2m US restaurant calls, 2023–25' },
    body: 'Answers every call and takes the booking, day or night.',
    gets: ['Every call answered, in your tone', 'Bookings and deposits taken', 'Try it on your own venue first'],
  },
  {
    n: '05', id: 'chat', side: 'right', scene: chat,
    title: 'Chat and messaging', label: 'For sales and hospitality',
    stat: { big: '1 hour', line: 'Try to reach a new lead within it and you’re nearly 7× as likely to qualify it.', src: 'Harvard Business Review, 2011' },
    body: 'Replies in seconds on your website, WhatsApp and Instagram.',
    gets: ['Leads qualified and booked onto calls', 'Tables booked in the chat', 'A person steps in when needed'],
  },
  {
    n: '06', id: 'documents', side: 'left', scene: documents,
    title: 'Document AI', label: 'For finance and operations',
    stat: { big: '#1', line: 'data issue for sales teams using AI agents: manual errors.', src: 'Salesforce, State of Sales, 2026' },
    body: 'Reads the paperwork and enters it for you.',
    gets: ['Names, amounts and dates captured', 'Checked against the order', 'Only the unclear ones left for a person'],
  },
  {
    n: '07', id: 'knowledge', side: 'left', scene: knowledge,
    title: 'Knowledge assistant', label: 'For any team',
    stat: { big: '19%', line: 'of their data is out of reach, data leaders estimate, and most think their best insights are in it.', src: 'Salesforce, State of Sales, 2026' },
    body: 'Instant answers from your own documents, with the source.',
    gets: ['Pricing and product answers mid-deal', 'Every answer sourced', 'The same answer, whoever asks'],
  },
  {
    n: '08', id: 'bespoke', side: 'right', scene: bespoke,
    title: 'Built for you', label: 'For anything else',
    stat: { big: '94%', line: 'of sales leaders using AI agents say they’re essential to growth.', src: 'Salesforce, State of Sales, 2026' },
    body: 'One job eating your team’s time? We’ll build for it, or tell you AI can’t.',
    gets: ['Made for how you already work', 'A straight answer if AI is wrong'],
  },
]
