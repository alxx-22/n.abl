import { PRODUCTS } from '../products/data.js'
import { automate, analyse, booking } from '../film/cards.js'

/* ============================================================
   WHAT CAN GO IN A DECK

   The website's eight products, word for word (products/data.js), then the
   other services, then two marketing ones that are NOT on the website.

   Marketing is here because a prospect sometimes asks for it on a call
   (2026-12, Alex's call). business/01-positioning/README.md still says
   lead generation is not sold and appears in no proposal, for want of a
   track record, so the two are never picked unless somebody picks them,
   and their words promise work, not results.
   ============================================================ */
const other = [
  {
    id: 'o-automation', title: 'Automation', label: 'Not AI, and often the answer', scene: automate,
    body: 'The repeat steps between your systems, set up once.',
    off: ['Copying from one system to another', 'Remembering to send it on', 'Doing it again next week'],
  },
  {
    id: 'o-data', title: 'Data and analytics', label: 'Not AI, and often the answer', scene: analyse,
    body: 'Clean numbers you can decide from.',
    off: ['Building the same report by hand', 'Two spreadsheets that disagree', 'Waiting for month end'],
  },
  {
    id: 'o-web', title: 'Web', label: 'Not AI, and often the answer', scene: booking,
    body: 'Sites that book, sell and take payment.',
    off: ['Bookings by phone and email', 'Chasing payment afterwards', 'A site nobody can update'],
  },
]
const marketing = [
  {
    id: 'x-leads', title: 'AI lead generation', label: 'For new business',
    body: 'Finds businesses that fit, works out why, and drafts the first message for you to approve.',
    off: ['Building lists by hand', 'Researching every company first', 'Starting each message from nothing'],
    keep: 'Nothing sent without your approval',
    points: ['Finds companies that fit who you sell to', 'Reads their website and says why they fit', 'Drafts the first message in your words', 'Waits for you to approve it'],
  },
  {
    id: 'x-ads', title: 'Ads, watched daily', label: 'For what you spend on marketing',
    body: 'Ties what you spend to the customers it wins, and shows you what to stop paying for.',
    off: ['Guessing which advert worked', 'Paying for clicks that never buy', 'Replying to leads the next day'],
    keep: 'You decide every change to the budget',
    points: ['Joins ad spend to the sales it led to', 'Flags what is costing more than it brings in', 'Drafts new versions of what works', 'Answers a new lead while it is still warm'],
  },
]

export const GROUPS = [
  { id: 'ai', label: 'AI, as on the website', items: PRODUCTS },
  { id: 'other', label: 'Other services', items: other },
  { id: 'marketing', label: 'Marketing, not on the website', items: marketing },
]
export const SERVICES = GROUPS.flatMap((g) => g.items)
/* what the deck may list under "what else we do": only what the site offers */
export const PUBLIC = [...PRODUCTS, ...other]
