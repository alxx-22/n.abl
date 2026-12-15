// The demo's words for an events business, written for a wedding and event
// planner. The other events niches (styling, hire, production, catering) swap
// in their own parts from niches/events.ts. All invented. Kept apart from
// content.ts, which is long enough; it imports nothing from it at run time.

import type { Pack } from './content.ts';

export const EVENTS_PACK: Pack = {
  webinar: 'planning a wedding without the stress',
  partner: 'wedding venue that recommends a planner to its couples',
  tickets: [
    { subject: 'Can we move the date?', category: 'Change of date', priority: 'medium', from: 'private', body: 'Our venue has offered us the Friday the week before at a better price. Could you move everything across, and would any suppliers charge?' },
    { subject: 'Guest numbers have gone up', category: 'Guest numbers', priority: 'medium', body: 'We now have 136 day guests, not 120. What does that change, and who needs to know?' },
    { subject: 'Adding a brunch the next morning', category: 'Add-on request', priority: 'low', from: 'private', body: "We'd love a relaxed brunch the morning after for about 40 of us. Could you plan that too, and what would it cost?" },
    { subject: 'When is the next payment?', category: 'Payments and invoices', priority: 'low', from: 'private', body: 'When is our next payment due, and could we split it into two?' },
    { subject: 'Photographer has gone quiet', category: 'Supplier question', priority: 'high', from: 'private', body: "Our photographer hasn't answered emails for two weeks and the wedding is in five weeks. Could you chase them?" },
    { subject: 'Final run sheet for the awards night', category: 'On the day', priority: 'high', from: 'firm', body: 'Could you send the final run sheet for the awards night? Our chief executive wants to check the timings for the speeches.' },
    { subject: 'Unhappy with the table plan on the day', category: 'Complaint', priority: 'high', from: 'private', body: 'The table plan we approved was changed on the day and two families were split up. We would like to talk about it.' },
    { subject: 'Invoice needs our PO number', category: 'Payments and invoices', priority: 'low', from: 'firm', body: "Our accounts team can't pay the invoice without our purchase order number on it. Could you send a new copy?" },
    { subject: 'Dietary list for the caterer', category: 'Supplier question', priority: 'medium', body: 'We have three vegan guests and one with a nut allergy. Can you make sure the caterer has the list?' },
  ],
  policy_tickets: {
    refunds: { subject: 'Is any of the retainer refundable?', category: 'Refunds', priority: 'medium', body: 'We have had to call the event off. Is any of the retainer refundable?' },
    cancellation: { subject: 'Postponing to next year', category: 'Cancellations', priority: 'medium', body: 'We need to postpone until next year. What happens to what we have paid so far, and to the suppliers?' },
    sla: { subject: 'Still waiting for a reply', category: 'Service levels', priority: 'medium', body: 'I emailed last week and have not heard back yet. How quickly do you usually reply?' },
    delivery: null,
    warranty: null,
  },
  articles: [
    { title: 'How the retainer and payments work', category: 'Payments', body: 'A 30% retainer secures your date. The rest is paid in two parts: half four months before, and the balance six weeks before. We send a reminder a week before each.' },
    { title: 'Changing your date', category: 'Bookings', body: 'Tell us as soon as you can. We move your plans and suppliers to the new date where they are free, and find a like-for-like supplier where one is not. A date more than a year away moves free of charge.' },
    { title: 'Final numbers and the seating plan', category: 'Planning', body: 'Final numbers are due six weeks before the event and the seating plan four weeks before. You can still add guests after that, but suppliers charge for the numbers confirmed.' },
    { title: 'What happens on the day', category: 'The day', body: 'Your lead planner arrives before the first supplier and stays until the last guest leaves. You get the run sheet a week before, and one number to call on the day.' },
    { title: 'Working with suppliers you have booked', category: 'Planning', body: 'Already booked a photographer or a band? We bring them into the plan, share the timings and make sure they have what they need.' },
  ],
  inbox: [
    { kind: 'sales', channel: 'form', subject: 'Wedding next August', from: 'private', body: "Hi! We got engaged at Christmas and we're planning a wedding next August for about 110 guests. We have the venue but feel a bit lost with everything else. Could you tell us about your packages?" },
    { kind: 'sales', channel: 'email', subject: 'Summer party for 250', from: 'firm', body: "We're planning our summer party for about 250 staff in July. The venue is booked, but we need a theme, entertainment and someone to run the day. Can you help?" },
    { kind: 'sales', channel: 'chat', subject: '40th birthday party', from: 'private', body: 'Hi, could you plan a 40th birthday party for about 80 people in March? We would like it to feel like a proper night out.' },
    { kind: 'support', channel: 'email', subject: 'If the wedding is postponed', body: "If we have to postpone, what happens to the money we've paid and to the suppliers?", policy: 'cancellation' },
    { kind: 'support', channel: 'chat', subject: 'Is the retainer refundable?', from: 'private', body: 'Is the retainer refundable if we cancel more than a year before the date?', policy: 'refunds' },
    { kind: 'sales', channel: 'form', subject: 'On-the-day coordination only', from: 'private', body: "We've planned most of it ourselves. Do you do on-the-day coordination on its own, and how far ahead do we need to book?" },
    { kind: 'billing', channel: 'email', subject: 'New billing address', from: 'firm', body: 'Please send invoices to our finance team from now on. Their details are below my signature.' },
    { kind: 'partner', channel: 'email', subject: 'Our recommended suppliers list', body: "We're a {partner}. Our couples often ask us for a planner. Could we add you to our recommended list and talk about how you work with venues?" },
    { kind: 'vendor', channel: 'email', subject: 'Double your wedding bookings in 30 days!!', body: 'We guarantee 30 new couples a month or your money back. Reply YES for a free trial. Limited spaces.' },
    { kind: 'sales', channel: 'email', subject: 'Awards dinner in November', from: 'firm', body: "We hold an awards dinner each November for about 300 guests, and last year's was a struggle. Could we talk about you running this year's?" },
    { kind: 'support', channel: 'email', subject: 'Our guest list and data', from: 'firm', body: "We're sending our guest list with dietary needs. How do you store it, and when is it deleted?", policy: 'privacy' },
  ],
  sequences: [
    {
      name: 'New enquiry', goal: 'Book a consultation within a week of the enquiry', for: 'leads',
      steps: [
        { kind: 'email', wait: 0, auto: true, subject: 'Your enquiry with {business}', body: "Hi {first},\n\nThank you for getting in touch, and congratulations! So I can check we're free, could you tell me your date (or the season you have in mind), roughly how many guests, and whether you have a venue yet?\n\nThe best next step is a relaxed call or a coffee. Reply with a couple of times that suit you.\n\n{me}" },
        { kind: 'call', wait: 1, auto: false, subject: 'Enquiry call', body: 'Ask: date, guests, venue, budget, who else is involved, and what matters most to them.' },
        { kind: 'email', wait: 2, auto: true, subject: 'A few events like yours', body: "Hi {first},\n\nHere are a few events we've planned this year that are close to what you described, with the budgets they worked to. I'm happy to pencil in your date while you decide.\n\n{me}" },
        { kind: 'task', wait: 4, auto: false, subject: 'Follow up personally', body: 'A personal note or a voice message, not a template.' },
      ],
    },
    {
      name: 'After the proposal', goal: 'Hear back within ten days', for: 'deals',
      steps: [
        { kind: 'email', wait: 0, auto: true, subject: 'Your proposal', body: "Hi {first},\n\nHere is your proposal, with the mood board we talked about. Everything can be changed, so tell me what you love and what you don't.\n\n{me}" },
        { kind: 'call', wait: 3, auto: false, subject: 'Proposal follow-up call', body: 'Walk through the proposal; ask what is missing and who else needs to see it.' },
        { kind: 'email', wait: 4, auto: true, subject: 'Holding your date', body: "Hi {first},\n\nJust so you know, I can hold your date for another week. After that it goes back on the list, as we only take a few events each weekend.\n\n{me}" },
      ],
    },
    {
      name: 'After the event', goal: 'A review, a referral and the next booking', for: 'customers',
      steps: [
        { kind: 'email', wait: 0, auto: true, subject: 'Thank you', body: "Hi {first},\n\nThank you for letting us plan your event. When the photos arrive, we'd love to see a few.\n\n{me}" },
        { kind: 'email', wait: 14, auto: true, subject: 'Would you leave us a review?', body: "Hi {first},\n\nIf you have two minutes, a short review helps others find us. Here's the link.\n\n{me}" },
        { kind: 'task', wait: 30, auto: false, subject: 'Ask about the next one', body: "Corporate clients: next year's event. Couples: a referral, if they were happy." },
      ],
    },
    {
      name: 'Still planning?', goal: 'Win back couples who went quiet', for: 'lost',
      steps: [
        { kind: 'email', wait: 0, auto: true, subject: 'Still planning?', body: "Hi {first},\n\nWe didn't get to work together last time, and that's fine. If plans have changed or the date has moved, I'd be glad to help.\n\n{me}" },
        { kind: 'task', wait: 7, auto: false, subject: 'Invite them to the open evening', body: 'A personal invitation to the next open evening or wedding fair.' },
      ],
    },
  ],
  campaigns: [
    { name: 'Spring wedding fair', channels: ['Event', 'Email', 'Instagram'], goal: 'Book consultations with couples', audience: 'Couples who visited our stand' },
    { name: 'Paid social: wedding planning', channels: ['Instagram ads', 'Pinterest ads'], goal: 'Enquiries at under £35 each', audience: 'Recently engaged couples within 50 miles' },
    { name: 'Venue partner referrals', channels: ['Email', 'Venue partners'], goal: 'Twenty referred couples this year', audience: 'Coordinators at our partner venues' },
    { name: 'Monthly newsletter', channels: ['Email'], goal: 'Keep past clients and couples in touch', audience: 'Subscribers, past clients and couples still planning' },
    { name: 'Corporate events showcase', channels: ['Event', 'Email', 'LinkedIn'], goal: 'Fifteen corporate briefs, five proposals', audience: 'PAs, office managers and HR teams' },
  ],
  meetings: { discovery: 'Discovery call', demo: 'Consultation', proposal: 'Proposal walk-through', review: 'Final details meeting', onboarding: 'First planning meeting', qbr: 'Client catch-up', call: 'Catch-up call', renewal: 'Next event planning call' },
  stage_meetings: ['Discovery call', 'Consultation', 'Proposal walk-through', 'Venue visit', 'Contract call'],
  on_deal: true,
  onsite: true,
  form: {
    name: 'Check our availability', thank_you: 'Thank you. We will check the date and reply within one working day.',
    fields: [
      { id: 'name', label: 'Your name', type: 'text', required: true },
      { id: 'email', label: 'Email', type: 'email', required: true },
      { id: 'phone', label: 'Phone', type: 'phone', required: false },
      { id: 'event', label: 'What are you planning?', type: 'select', required: true, options: ['Wedding', 'Birthday or anniversary', 'Corporate event', 'Something else'] },
      { id: 'guests', label: 'Number of guests', type: 'select', required: true, options: ['Up to 50', '51 to 100', '101 to 150', '151 to 250', 'More than 250'] },
      { id: 'venue', label: 'Your venue, if you have one', type: 'text', required: false },
      { id: 'message', label: 'Your date, and anything else', type: 'textarea', required: false },
    ],
  },
  enquiry: "Hello, we're getting married next summer and have just booked our venue. Could you send your planning packages and prices?",
  notes: [
    'Both of them on the call; they want the day to feel relaxed, not formal.',
    'Budget is firm; any extras have to come out of the flowers.',
    'Their parents are paying for part of it and would like to meet us.',
    'Worried about the weather; we talked through the wet-weather plan.',
    'They follow us on Instagram and asked for the styling from a wedding we posted.',
  ],
  replies: [
    'Thank you so much, this is really helpful. We will talk it over this weekend.',
    'Could you send the proposal as a PDF? I want to show my parents.',
    'Sorry for the slow reply, work has been mad. We are still keen!',
    'Is the date still free if we confirm next week?',
    'Could the price include the rehearsal? That was our main question.',
    'We are meeting one other planner on Thursday. What makes you different?',
    'Good timing: we have just booked the venue. Can we talk this week?',
  ],
  account: [
    "Happy with this year's event; already talking about next year.",
    'Asked for a smaller version for their board in the spring.',
    'Feedback: registration was slow; agreed to add a second desk next time.',
    'Introduced us to their sister company.',
    'Left a lovely review and shared photos from the day.',
  ],
  form_notes: ['Getting married next summer; we have the venue and need everything else.', 'Planning a 50th birthday party for about 70 people.', 'Summer party for our staff, around 200 people.'],
  waiting: ['Could you tell me the date of your event so I can find your booking?', 'To check this I need the invoice number. Could you send it over?', 'Could you confirm which supplier this is about?'],
  handover: { name: 'Booked: start planning', description: 'A booked event books the first planning meeting and opens a planning ticket.', task: 'Book the first planning meeting for {name}', ticket: 'Planning: {name}', log: 'Booked the first planning meeting and opened a planning ticket for' },
  renewal_task: "Send last year's event report to {name}",
};
