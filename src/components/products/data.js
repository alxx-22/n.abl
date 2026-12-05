import { voice, chat, documents, office, copilot, crm, knowledge, bespoke } from '../film/cards.js'

/* ============================================================
   THE PRODUCTS — what AI can take off a business's hands

   One chapter each on the home page (sections/Products.jsx): the words
   on one side, and the product doing its job on the other, playing as the
   words are read. This replaces two things that said the same thing twice:
   the long See it work film, which ran three of these end to end before
   the rest of the page could be reached, and the grid of wipe cards that
   listed them again underneath.

   The copy is the cards' copy, carried over whole: the customer's own
   sentence, and what we would build for it. "Useful for" and "What you
   get" are new, and every line in them is drawn from words the site or
   business/03-website/assistant-knowledge.md already says: the film's
   captions, the cases' results, the assistant's descriptions. No number
   and no client appears, by the rules in business/03-website/copy-deck.md.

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
    quote: 'We lose deals on the call, not before it.',
    body: 'Listens to every sales call and transcribes it live, translating if the buyer speaks another language. When an objection comes up, the answer is on your rep’s screen while there is still time to use it. When the call ends, the notes and the follow-up email are already written.',
    uses: [
      'Discovery calls, demos and negotiations',
      'The objections you hear on every call',
      'Calls in another language',
      'New reps who don’t know the answers yet',
    ],
    gets: [
      'The objection flagged as it’s raised, with what to say next',
      'A live transcript, translated as you talk',
      'Notes and a follow-up email ready when the call ends',
      'Your best rep’s answers, on every rep’s call',
    ],
  },
  {
    n: '02', id: 'crm', side: 'right', scene: crm,
    title: 'Agentic CRM', label: 'For sales teams',
    quote: 'Nobody updates the CRM, so nobody trusts it.',
    body: 'A CRM set up for how your team sells: your stages, your fields, your process. AI agents do the data entry your reps skip. Every call and email lands on the right deal, each deal moves on with its next step set, and when one goes quiet you get a follow-up drafted, ready to approve.',
    uses: [
      'Start-ups that have outgrown a spreadsheet',
      'Teams paying for a CRM nobody keeps up to date',
      'Founders handing sales over to their first reps',
      'Deals that go quiet without anyone noticing',
    ],
    gets: [
      'A pipeline that’s current every morning, with no data entry',
      'Every call and email logged against the right deal',
      'The next step set, and a follow-up drafted when a deal goes quiet',
      'Nothing sent until you approve it',
    ],
  },
  {
    n: '03', id: 'office', side: 'left', scene: office,
    title: 'Back-office agent', label: 'For sales and operations',
    quote: 'The admin eats our evenings.',
    body: 'The admin around each deal, done before your team logs on. It chases overdue invoices and renewals, keeps your CRM, billing and inbox in step, prepares the weekly numbers and sets up new customers once they sign.',
    uses: [
      'Overdue invoices and upcoming renewals',
      'Keeping the CRM, billing and inbox in step',
      'The weekly numbers and pipeline report',
      'Setting up a customer once the deal is signed',
    ],
    gets: [
      'Invoices and renewals chased every morning',
      'One set of numbers across your tools',
      'A report every week',
      'Nothing sent until you approve it',
    ],
  },
  {
    n: '04', id: 'voice', side: 'right', scene: voice,
    title: 'Voice receptionist', label: 'For hospitality',
    quote: 'We miss calls whenever we’re busy.',
    body: 'For restaurants, pubs, cafés and salons. It answers every call, day or night, in your tone. It takes and changes bookings, answers questions about the menu and opening hours, and sends you a note of each call. Try one set up for your own venue before you buy.',
    uses: [
      'Calls that come in during a busy service',
      'Evenings, early mornings and weekends',
      'Bookings, changes and cancellations',
      'Questions about menus, opening hours and prices',
    ],
    gets: [
      'Every call answered, in your tone',
      'The booking in the diary, with the deposit taken',
      'A note of what happened on every call',
      'A person can always take over',
    ],
  },
  {
    n: '05', id: 'chat', side: 'right', scene: chat,
    title: 'Chat and messaging', label: 'For sales and hospitality',
    quote: 'It’s the same five questions, all day.',
    body: 'Answers on your website, WhatsApp and Instagram within seconds, in your tone. It qualifies the lead, books the call or the table, and hands over to a person when it should.',
    uses: [
      'Inbound leads, qualified and booked onto a call',
      'Table bookings, deposits and reminders',
      'Enquiries that arrive after hours',
      'The questions you answer every day',
    ],
    gets: [
      'An answer in seconds, at any hour',
      'The call or the booking made in the conversation',
      'A person brought in when it needs one',
    ],
  },
  {
    n: '06', id: 'documents', side: 'left', scene: documents,
    title: 'Document AI', label: 'For finance and operations',
    quote: 'Someone types every invoice in by hand.',
    body: 'Reads invoices, order forms and contracts, picks out the names, amounts and dates, and enters them where they belong. A person checks only the ones it isn’t sure about.',
    uses: [
      'Supplier invoices and delivery notes',
      'Order forms and contracts, in any layout',
      'Paperwork that arrives by email or as a photo',
    ],
    gets: [
      'Names, amounts and dates entered for you',
      'Each one checked against its order',
      'Only the uncertain ones left for a person',
    ],
  },
  {
    n: '07', id: 'knowledge', side: 'left', scene: knowledge,
    title: 'Knowledge assistant', label: 'For any team',
    quote: 'The answer’s in there somewhere. Nobody can find it.',
    body: 'Answers your team’s questions from your own documents: pricing, product details, how to handle a tricky request. Every answer links to where it came from.',
    uses: [
      'Pricing and product details reps need mid-deal',
      'Handbooks, policies and processes',
      'New starters who would otherwise ask around',
    ],
    gets: [
      'Answers from your documents, not the internet',
      'The source linked on every answer',
      'The same answer, whoever asks',
    ],
  },
  {
    n: '08', id: 'bespoke', side: 'right', scene: bespoke,
    title: 'Built for you', label: 'For anything else',
    quote: 'Our business doesn’t fit a template.',
    body: 'Most of what we build starts with one job that eats your team’s time. If it’s repetitive, follows rules or lives in paperwork, AI can usually take it on. If it can’t, we’ll tell you.',
    uses: [
      'Anything repetitive, rule-based or stuck in paperwork',
      'Work that runs across several of your systems',
    ],
    gets: [
      'Made for how you already work',
      'A straight answer if AI is the wrong tool',
    ],
  },
]
