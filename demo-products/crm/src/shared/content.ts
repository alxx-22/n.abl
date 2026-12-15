// The words the demo data is made of, per kind of business: what customers
// raise with the help desk, what lands in the inbox, the sales sequences, the
// campaigns and the how-to articles. All invented. {product}, {business},
// {sector}, {first}, {me}, {company} and {address} are filled in by the seeder.
// The B2B presets share one inbox, set of sequences and campaigns; a hotel, an
// events business or an estate agent has its own, because "pricing for a team
// of 25" reads wrong to a couple planning a wedding. A niche can replace any
// part (packFor).

import { EVENTS_PACK } from './content-events.ts';
import { nicheOf } from './niches/index.ts';
import type { FormField, PolicyKind, Priority, PresetId, SeqStep } from './types.ts';

export interface TicketIdea {
  subject: string;
  category: string;
  body: string;
  priority: Priority;
  /** Who raises it, where a business has both firms and people as clients. */
  from?: 'firm' | 'private';
  /** Only these kinds of client raise it: a landlord asks about rent, a developer about the show home. */
  senders?: string[];
}

export interface InboxIdea {
  kind: 'sales' | 'support' | 'billing' | 'partner' | 'vendor';
  channel: 'email' | 'chat' | 'form';
  subject: string;
  body: string;
  /** A question one of the business's policies answers. */
  policy?: 'cancellation' | 'refunds' | 'sla' | 'payment' | 'privacy';
  /** Who writes it, where a business has both: a firm, or a person such as a couple or a landlord. */
  from?: 'firm' | 'private';
}

export interface ArticleIdea {
  title: string;
  category: string;
  body: string;
}

export interface CampaignIdea {
  name: string;
  channels: string[];
  goal: string;
  audience: string;
}

export interface Pack {
  tickets: TicketIdea[];
  articles: ArticleIdea[];
  webinar: string;
  partner: string;
  /** The rest is for a business whose customers are not B2B buyers; each falls back to the shared set. */
  inbox?: InboxIdea[];
  sequences?: SequenceIdea[];
  /** Five, in the shared set's order: a past event, paid ads, referrals, the newsletter, a planned event. */
  campaigns?: CampaignIdea[];
  /** Meeting names by kind, and by open stage of the main pipeline: "Show-round", "Valuation". */
  meetings?: Record<string, string>;
  stage_meetings?: string[];
  /** Meetings and tasks name the deal (a property, an event), not the client; first meetings are on site. */
  on_deal?: boolean;
  onsite?: boolean;
  /** The second website form, in place of "Request a quote". */
  form?: { name: string; thank_you: string; fields: FormField[]; deal?: string };
  /** What a test visitor writes in a form. {offer} is the business's main product. */
  enquiry?: string;
  /** Lines for the activity history: call notes, replies, account check-ins, form messages, help desk questions. */
  notes?: string[];
  replies?: string[];
  account?: string[];
  form_notes?: string[];
  waiting?: string[];
  /** Tickets come from clients the business looks after, not one-off clients such as a past vendor. */
  ongoing?: boolean;
  /** The ticket a website policy suggests, in the trade's own words; null for a policy that brings none. */
  policy_tickets?: Partial<Record<PolicyKind, TicketIdea | null>>;
  /** What the won-deal workflow does, and the task before a renewal. {name} is the record. */
  handover?: { name: string; description: string; task: string; ticket: string | null; log: string };
  renewal_task?: string;
}

/** A reply-times page suggests this; the shared version talks about tickets, which a hotel guest or a landlord would not. */
const NO_REPLY: TicketIdea = { subject: 'Still waiting for a reply', category: 'Service levels', priority: 'medium', body: 'I emailed you last week and have not heard back yet. How quickly do you usually reply?' };

/** Who an estate agent hears from about a let home: its landlord, or the firm that placed the tenant. */
const LANDLORDS = ['Private landlord', 'Portfolio landlord', 'Investor', 'Housing association'];
const TENANT_FIRMS = ['Relocation agent', 'Corporate tenant'];

export const PACKS: Record<PresetId, Pack> = {
  saas: {
    webinar: 'cutting admin with automation',
    partner: 'consultancy that implements software for finance teams',
    tickets: [
      { subject: "Can't log in after a password reset", category: 'Login and access', priority: 'high', body: 'I reset my password this morning but the login page still says my details are wrong. I have tried twice. We have a board report due today, so anything you can do quickly would help.' },
      { subject: 'Report export stops at 1,000 rows', category: 'Bug report', priority: 'medium', body: 'When I export the pipeline report to CSV it stops at 1,000 rows. We have about 3,400. Is there a limit, or is this a bug?' },
      { subject: 'Invoice shows the wrong number of seats', category: 'Billing', priority: 'medium', body: 'Our latest invoice is for 48 seats but we only have 41 active users. Could you check and send a corrected invoice?' },
      { subject: 'Calendar sync has stopped', category: 'Integrations', priority: 'high', body: "Meetings from Outlook haven't come through since Tuesday. Nothing changed on our side as far as I know." },
      { subject: "Help importing last year's data", category: 'Data import', priority: 'low', body: 'We have a spreadsheet of about 6,000 records from our old system. What format do you need, and can someone help map the columns?' },
      { subject: 'Is single sign-on available?', category: 'Feature request', priority: 'low', body: 'Our IT team would like single sign-on before we roll out to the rest of the business. Is it available on a higher plan or on the roadmap?' },
      { subject: "Remove a leaver's access today", category: 'Account changes', priority: 'high', body: 'Please remove access for a colleague who left on Friday. I can not see how to do it from the admin screen.' },
      { subject: 'Dashboards very slow this morning', category: 'Bug report', priority: 'urgent', body: 'Dashboards are taking 30 seconds or more to load for the whole team. Is there an outage?' },
    ],
    articles: [
      { title: 'Inviting your team', category: 'Getting started', body: 'Admins can invite people from Settings, then Users. Each person gets an email to set a password. Choose a permission set as you invite them; you can change it later.' },
      { title: 'Importing your data', category: 'Getting started', body: 'Export a CSV from your old system, then use Import in Settings. Map each column to a field; anything that does not match can become a new custom field. Imports of more than 10,000 rows run in the background and email you when done.' },
      { title: 'Connecting your calendar and email', category: 'Integrations', body: 'Connect Google or Microsoft 365 from your profile. Meetings and emails with known contacts are logged against them automatically. If sync stops, disconnect and connect again to refresh the permission.' },
      { title: 'Exporting reports', category: 'Reporting', body: 'Every report can be exported to CSV from its menu. Large exports are emailed to you as a download link.' },
    ],
  },
  msp: {
    webinar: 'cyber security for small firms',
    partner: 'telecoms provider whose clients keep asking about IT support',
    tickets: [
      { subject: 'Locked out of my account', category: 'Password reset', priority: 'high', body: "I've been locked out after too many attempts. I'm in client meetings all afternoon and need my email back as soon as possible." },
      { subject: 'Emails to one client bouncing', category: 'Email and Microsoft 365', priority: 'high', body: 'Everything we send to one of our clients is bouncing back with a 550 error since this morning.' },
      { subject: "Laptop won't charge", category: 'Hardware', priority: 'medium', body: "My laptop stopped charging overnight. I've tried a different socket and cable. It's at 8% now." },
      { subject: 'Wi-Fi dropping in the meeting room', category: 'Network and Wi-Fi', priority: 'medium', body: 'The Wi-Fi in the main meeting room keeps dropping during video calls. It has been happening for about a week.' },
      { subject: 'Suspicious email asking for bank details', category: 'Security alert', priority: 'urgent', body: 'Our accounts team got an email that looks like it is from a supplier asking us to change their bank details. Nobody has clicked anything. Can you check it?' },
      { subject: 'New starter on Monday', category: 'New starter', priority: 'medium', body: 'We have a new starter on Monday who needs a laptop, an email account, a Microsoft 365 licence and access to the shared drive.' },
      { subject: "Question about this month's invoice", category: 'Billing', priority: 'low', body: 'This month\'s invoice is higher than usual. Is that the extra licences we added?' },
      { subject: 'Printer showing offline', category: 'Hardware', priority: 'low', body: "The upstairs printer shows as offline for everyone. We've restarted it twice." },
    ],
    articles: [
      { title: 'Resetting your password', category: 'Accounts', body: 'Go to the sign-in page and choose "Forgotten password". A code is sent to your phone. If you are locked out after too many attempts, call the helpdesk and we will unlock you once we have checked who you are.' },
      { title: 'Setting up multi-factor authentication', category: 'Security', body: 'Install the authenticator app on your phone, then sign in and follow the prompts to scan the code. Keep the backup codes somewhere safe, away from your laptop.' },
      { title: 'Reporting a suspicious email', category: 'Security', body: 'Do not click links or open attachments. Use the "Report phishing" button in Outlook, or forward it to the helpdesk as an attachment. If you have clicked something, call us straight away.' },
      { title: 'Asking for a new starter', category: 'Accounts', body: 'Raise a ticket at least five working days before the start date with the person\'s name, role, start date and which shared drives and systems they need.' },
    ],
  },
  recruitment: {
    webinar: 'hiring engineers in a tight market',
    partner: 'HR software company whose customers often need hiring help',
    tickets: [
      { subject: "Candidate hasn't heard back", category: 'Candidate query', priority: 'medium', body: 'One of the candidates you put forward says she has not had feedback from the second interview. Could you chase it?' },
      { subject: 'Invoice for our last placement', category: 'Invoice query', priority: 'medium', body: 'The invoice for our last placement shows 20% but we agreed 18%. Could you reissue it?' },
      { subject: 'Contractor timesheet missing', category: 'Timesheets', priority: 'high', body: "We haven't received last week's timesheet for our contractor, so we can't approve payment." },
      { subject: "Moving Thursday's interviews", category: 'Interview scheduling', priority: 'medium', body: "Our panel can't make Thursday. Can we move all three interviews to next Tuesday?" },
      { subject: 'Extending a contract by three months', category: 'Contract change', priority: 'low', body: "We'd like to extend our contractor for another three months at the same rate. What do you need from us?" },
      { subject: 'Right-to-work documents for audit', category: 'Compliance', priority: 'high', body: 'Our auditors want copies of the right-to-work checks for the contractors you supplied this year.' },
      { subject: 'Offer declined: who else is ready?', category: 'Candidate query', priority: 'high', body: 'Our preferred candidate declined the offer. Do you have anyone else ready to go?' },
    ],
    articles: [
      { title: 'How our process works', category: 'Clients', body: 'After a spec call we agree terms, then send a shortlist within five working days. We arrange interviews, gather feedback from both sides within 48 hours and manage the offer through to start.' },
      { title: 'Submitting contractor timesheets', category: 'Contractors', body: 'Contractors submit timesheets each Friday by 5pm in the portal. Clients approve them by Monday at noon so pay runs on time.' },
      { title: 'Raising an invoice query', category: 'Billing', body: 'Reply to the invoice email or raise a ticket with the invoice number and what looks wrong. We aim to answer within two working days.' },
    ],
  },
  agency: {
    webinar: 'B2B demand generation that pays back',
    partner: 'web development studio that does not offer paid media',
    tickets: [
      { subject: 'Pause the paid campaign this week', category: 'Campaign change', priority: 'urgent', body: "Please pause the paid search campaign until Monday. We're out of stock on the main product." },
      { subject: "Monthly report numbers don't match", category: 'Reporting question', priority: 'medium', body: 'The leads in this month\'s report don\'t match what our CRM shows: you say 84, we have 61.' },
      { subject: 'Update the pricing page', category: 'Website edit', priority: 'medium', body: 'Can you update the prices on our pricing page? The new prices go live on the 1st.' },
      { subject: 'Invoice for extra hours', category: 'Billing', priority: 'low', body: "We've been invoiced for 12 extra hours this month. Can you break down what they were for?" },
      { subject: 'Access to the analytics account', category: 'Access request', priority: 'low', body: 'Our new marketing executive needs access to analytics and the ads account.' },
      { subject: 'Contact form not sending', category: 'Urgent fix', priority: 'urgent', body: 'The contact form on our website stopped sending enquiries yesterday.' },
      { subject: 'Change the ad copy today', category: 'Campaign change', priority: 'high', body: "Legal have asked us to remove the word 'guaranteed' from all ads today." },
    ],
    articles: [
      { title: 'Requesting a website change', category: 'Working with us', body: 'Raise a ticket with the page, what should change and by when. Small edits are done within two working days; anything bigger is quoted first.' },
      { title: 'Reading your monthly report', category: 'Reporting', body: 'The report compares spend, leads and cost per lead with last month and the target. Leads are counted when a form is submitted; your CRM may count them later, when they are qualified.' },
      { title: 'Briefing a new campaign', category: 'Working with us', body: 'Send the goal, audience, budget, dates and any brand rules. We reply with a plan and a forecast within five working days.' },
    ],
  },
  hospitality: {
    webinar: 'planning a conference people remember',
    partner: 'venue-finding agency that places events for its clients',
    tickets: [
      { subject: 'Change of numbers for Thursday', category: 'Booking change', priority: 'high', from: 'firm', body: "We now have 64 delegates rather than 50 for Thursday's training day. Can the room take it, and what does it do to the invoice?" },
      { subject: 'Two vegans and one coeliac guest', category: 'Dietary requirements', priority: 'medium', body: 'For our dinner on the 14th we have two vegan guests and one coeliac guest. Can the kitchen cater for them?' },
      { subject: 'Invoice needs our PO number', category: 'Invoice request', priority: 'low', from: 'firm', body: "Our accounts team can't pay the invoice without our purchase order number on it. Could you send a new copy?" },
      { subject: 'Cancelling our March board meeting', category: 'Cancellation', priority: 'medium', from: 'firm', body: 'We need to cancel the board meeting booked for March. What is the cancellation charge?' },
      { subject: 'Rooms not ready at check-in', category: 'Complaint', priority: 'high', from: 'firm', body: 'Two of our team arrived at 4pm and their rooms were not ready until after 6. Not what we expect on our corporate rate.' },
      { subject: 'Laptop left in the meeting room', category: 'Lost property', priority: 'urgent', from: 'firm', body: 'One of our delegates left a laptop in the Oak Room yesterday afternoon. Has it been handed in?' },
      { subject: 'Can we bring our own cake?', category: 'Special request', priority: 'low', from: 'private', body: 'Is it all right to bring our own cake, and is there a cutting charge?' },
      { subject: 'Early check-in for our speakers', category: 'Special request', priority: 'medium', from: 'firm', body: 'Our three speakers arrive at 9am on the day. Could their rooms be ready early?' },
      { subject: 'Can we move our date?', category: 'Booking change', priority: 'medium', from: 'private', body: 'Would it be possible to move our booking from the Saturday to the Friday before? Does the price change?' },
      { subject: 'Flowers for the tables', category: 'Special request', priority: 'low', from: 'private', body: 'Can our florist come in on the morning to set up the flowers and decorations? What time can they get in?' },
      { subject: 'When is the final payment due?', category: 'Invoice request', priority: 'low', from: 'private', body: 'When is the final payment for our booking due, and can we split it into two?' },
    ],
    policy_tickets: {
      refunds: { subject: 'Refund after cancelling', category: 'Refunds', priority: 'medium', body: 'We have had to cancel our booking for next month. Will we get any of our money back?' },
      sla: NO_REPLY,
      delivery: { subject: 'Gift voucher not arrived', category: 'Delivery', priority: 'medium', from: 'private', body: 'I bought a gift voucher on your website last week and it has not arrived. Could you check where it is?' },
      warranty: null,
    },
    articles: [
      { title: 'Changing your numbers', category: 'Events', body: 'Final numbers are due 14 days before your event. After that we can still add guests, but we charge for the number confirmed.' },
      { title: 'Dietary requirements and allergies', category: 'Events', body: 'Tell us about allergies and dietary needs when you confirm numbers. Our chefs cater for vegan, vegetarian, gluten-free and most allergies, and every dish is labelled.' },
      { title: 'Cancellation charges', category: 'Bookings', body: 'Cancel more than 90 days before and we refund everything paid after the deposit. Between 90 and 28 days we charge half; inside 28 days, the full amount.' },
      { title: 'Corporate rates', category: 'Accounts', body: 'Firms that book 50 room nights or more a year can have a fixed rate with breakfast and Wi-Fi included. We review rates once a year.' },
    ],
    inbox: [
      { kind: 'sales', channel: 'email', subject: 'Venue for 120 delegates in June', from: 'firm', body: "Hi, we're looking for a venue for our annual conference in June: about 120 delegates, one main room and three breakouts, and bedrooms for 30 the night before. Could you send availability and a price?" },
      { kind: 'sales', channel: 'form', subject: 'Wedding enquiry for next summer', from: 'private', body: "Hello! We're getting married next summer and love the look of your venue. We're thinking of about 90 day guests and 120 in the evening. Are any Saturdays in July free?" },
      { kind: 'sales', channel: 'chat', subject: 'Christmas party for 40', from: 'firm', body: "Hi, do you have Friday dates next December for a Christmas party of about 40? We'd like a private area." },
      { kind: 'support', channel: 'email', subject: 'If we need to cancel', body: 'If we confirm and then our numbers drop or the event is called off, what would we be charged?', policy: 'cancellation' },
      { kind: 'support', channel: 'chat', subject: 'Is the deposit refundable?', from: 'private', body: 'Is the deposit refundable if we cancel more than six months before the wedding?', policy: 'refunds' },
      { kind: 'sales', channel: 'form', subject: 'A look round on Saturday?', from: 'private', body: "Could we come and look round on Saturday morning? We'd like to see the ceremony room and the gardens." },
      { kind: 'support', channel: 'email', subject: 'Parking and access', body: 'Is there parking for 40 cars, and can a wheelchair user get into the main room easily?' },
      { kind: 'billing', channel: 'email', subject: 'New billing address', from: 'firm', body: 'Please send invoices to our new finance team from next month. Their details are below my signature.' },
      { kind: 'partner', channel: 'email', subject: 'Agency commission', body: "We're a {partner}. We place about 60 events a year near you. Do you pay agency commission, and could we talk about a preferred venue agreement?" },
      { kind: 'vendor', channel: 'email', subject: 'Get 50 five-star reviews this week!!', body: 'We guarantee 50 five-star reviews in 7 days. Reply YES. Limited spaces.' },
      { kind: 'sales', channel: 'chat', subject: 'A rate for regular stays', from: 'firm', body: 'Our engineers stay in town most weeks. Could we have a corporate rate?' },
      { kind: 'support', channel: 'email', subject: 'Guest details and data', from: 'firm', body: "We're sending a list of delegates with their dietary needs. How do you store it, and when is it deleted?", policy: 'privacy' },
    ],
    sequences: [
      {
        name: 'New event enquiry', goal: 'Book a show-round within a week of the enquiry', for: 'leads',
        steps: [
          { kind: 'email', wait: 0, auto: true, subject: 'Your enquiry with {business}', body: "Hi {first},\n\nThanks for your enquiry. So I can check dates for you, could you tell me roughly how many guests, which dates you have in mind and whether anyone needs to stay over?\n\nThe best way to decide is to see the space. Reply with a couple of times and I'll book you a show-round.\n\n{me}" },
          { kind: 'call', wait: 1, auto: false, subject: 'Enquiry call', body: 'Ask: dates, numbers, budget, who decides, which other venues.' },
          { kind: 'email', wait: 2, auto: true, subject: 'Ideas for your event', body: "Hi {first},\n\nA few ideas from events like yours that we've hosted this year, with sample menus and room layouts. I'm happy to pencil in a date while you decide.\n\n{me}" },
          { kind: 'task', wait: 1, auto: false, subject: 'Send a sample menu', body: 'Pick the menu that suits their numbers and budget.' },
          { kind: 'email', wait: 4, auto: true, subject: 'Shall I release your dates?', body: "Hi {first},\n\nI haven't heard back, so I'll release the dates I pencilled in for you at the end of the week. If you'd like me to keep them, just reply.\n\n{me}" },
        ],
      },
      {
        name: 'After the proposal', goal: 'Turn a provisional hold into a signed contract', for: 'deals',
        steps: [
          { kind: 'email', wait: 0, auto: false, subject: 'Your proposal from {business}', body: "Hi {first},\n\nAs promised, your proposal is attached, with the dates held for you. It covers the room, food, drinks and the price per guest.\n\nIs there anything you'd like changed before you take it to a decision?\n\n{me}" },
          { kind: 'call', wait: 2, auto: false, subject: 'Walk through the proposal', body: 'Agree numbers, the menu and when the hold ends.' },
          { kind: 'email', wait: 3, auto: false, subject: 'Answers to the usual questions', body: "Hi {first},\n\nThe questions people usually ask at this point are about cancellation, final numbers and dietary needs. I've put our answers in one place so you can share them.\n\n{me}" },
          { kind: 'task', wait: 1, auto: false, subject: 'Check the deposit invoice details', body: 'Who the invoice is to, any purchase order number, the billing address.' },
          { kind: 'email', wait: 4, auto: false, subject: 'Your hold ends on Friday', body: "Hi {first},\n\nYour provisional hold ends on Friday. Shall I send the contract so the date is yours?\n\n{me}" },
        ],
      },
      {
        name: 'Corporate rate renewal', goal: 'Renew the rate and grow the room nights', for: 'customers',
        steps: [
          { kind: 'email', wait: 0, auto: false, subject: 'Your corporate rate for next year', body: "Hi {first},\n\nYour corporate rate is up for renewal. Before we agree next year's rate I'd like to look back at your stays with you: how many nights, what worked and what we could do better.\n\nCould we find thirty minutes in the next fortnight?\n\n{me}" },
          { kind: 'task', wait: 3, auto: false, subject: "Pull last year's room nights", body: 'Nights booked, the average rate, events held and any feedback.' },
          { kind: 'call', wait: 1, auto: false, subject: 'Rate review call', body: 'Agree the rate, the nights it depends on and any events coming up.' },
          { kind: 'email', wait: 2, auto: false, subject: 'Your new rate agreement', body: "Hi {first},\n\nThanks for your time today. Your rate agreement for next year is attached. Shout if anything needs changing before you sign.\n\n{me}" },
        ],
      },
      {
        name: 'Win back lost bookings', goal: 'Host them next time', for: 'lost',
        steps: [
          { kind: 'email', wait: 0, auto: true, subject: 'Planning your next event?', body: "Hi {first},\n\nWe didn't get to host you last time, but I'd love the chance next time. We've refreshed the main room and have new menus this season. Worth a look?\n\n{me}" },
          { kind: 'task', wait: 5, auto: false, subject: 'Invite them to the open evening', body: 'A personal invitation to the next open evening or tasting.' },
          { kind: 'email', wait: 7, auto: true, subject: 'Dates we can offer', body: "Hi {first},\n\nIf dates were the problem last time, we have more midweek availability next season, at a better rate. Happy to send the details.\n\n{me}" },
        ],
      },
    ],
    campaigns: [
      { name: 'Autumn wedding fair', channels: ['Event', 'Email', 'Instagram'], goal: 'Book show-rounds with couples', audience: 'Couples planning a wedding next year' },
      { name: 'Paid social: meetings and events', channels: ['LinkedIn ads', 'Facebook ads'], goal: 'Event enquiries at under £40 each', audience: 'PAs, office managers and HR teams within 30 miles' },
      { name: 'Corporate referral scheme', channels: ['Email', 'Account managers'], goal: 'Ten new corporate accounts this year', audience: 'Bookers at our best corporate accounts' },
      { name: 'Monthly newsletter', channels: ['Email'], goal: 'Bring bookers and past guests back', audience: 'Subscribers, bookers and past guests' },
      { name: 'Meetings open day', channels: ['Event', 'Email'], goal: 'Thirty bookers through the door, ten proposals', audience: 'PAs, office managers and event agencies' },
    ],
    meetings: { discovery: 'Enquiry call', demo: 'Show-round', proposal: 'Proposal walk-through', review: 'Final details', onboarding: 'Event planning meeting', qbr: 'Account review', call: 'Catch-up call', renewal: 'Rate review' },
    stage_meetings: ['Enquiry call', 'Show-round', 'Proposal walk-through', 'Menu tasting', 'Final details'],
    on_deal: true,
    onsite: true,
    form: {
      name: 'Check availability', thank_you: 'Thanks. We will check the dates and reply within one working day.',
      fields: [
        { id: 'name', label: 'Your name', type: 'text', required: true },
        { id: 'email', label: 'Email', type: 'email', required: true },
        { id: 'phone', label: 'Phone', type: 'phone', required: false },
        { id: 'event', label: 'What are you planning?', type: 'select', required: true, options: ['Meeting or conference', 'Wedding', 'Private dining', 'Christmas party', 'Group stay'] },
        { id: 'guests', label: 'Number of guests', type: 'select', required: true, options: ['Up to 20', '21 to 50', '51 to 100', '101 to 200', 'More than 200'] },
        { id: 'message', label: 'Dates you have in mind, and anything else', type: 'textarea', required: false },
      ],
    },
    enquiry: "Hello, we're planning a small wedding next summer and love the look of the venue. Could you send availability and prices for a Saturday?",
    notes: [
      'Budget agreed; they want to confirm before the end of the month.',
      'Two people on the call; the decision maker comes to the show-round.',
      'Main worry is parking and access for older guests.',
      'Had a bad experience at another venue last year; wants one named coordinator.',
      'Asked for sample menus and photos from a similar event.',
    ],
    replies: [
      'Thanks, we will look at this properly this week and come back to you.',
      'Could you send the menus as a PDF? I need to share them with my manager.',
      'Good timing: we talked about the event at our team meeting yesterday. Can we speak this week?',
      'Sorry for the slow reply, it has been a busy month. Still very interested.',
      'Could the price include the drinks reception? That was the main question.',
      'We are looking at a couple of other venues. What makes you different?',
      'Is the date still free if we confirm next week?',
    ],
    account: [
      'Happy overall; asked about a rate for their new team.',
      'Raised a slow check-in on their last stay; agreed to look into it.',
      "Planning next year's conference in the new year.",
      'Introduced us to their sister company.',
      'Thanked the team for the day and left a lovely review.',
    ],
    form_notes: ['Looking for a venue for about 60 people in the spring.', 'Getting married next summer; would like a show-round.', 'Christmas party for the office, about 40 people.'],
    waiting: ['Could you send the booking reference so I can find it?', 'To check this I need the invoice number. Could you send it over?', 'Could you confirm the date of the event this is about?'],
    handover: { name: 'Confirmed: hand over to the events team', description: 'A confirmed booking books the planning meeting and opens a ticket for the events team.', task: 'Book the planning meeting for {name}', ticket: 'Event planning: {name}', log: 'Booked the planning meeting and opened an events ticket for' },
    renewal_task: "Pull last year's room nights for {name}",
  },
  events: EVENTS_PACK,
  realestate: {
    webinar: 'what to do before you sell',
    partner: 'mortgage broker whose clients need an agent',
    tickets: [
      { subject: 'No heating or hot water', category: 'Repair request', priority: 'urgent', senders: [...LANDLORDS, 'Relocation agent'], body: 'The tenant at the flat has had no heating or hot water since last night, and they have a baby. Can someone go today?' },
      { subject: 'Leak under the kitchen sink', category: 'Repair request', priority: 'high', senders: [...LANDLORDS, 'Relocation agent'], body: 'The tenant says there is a leak under the kitchen sink and the cupboard floor is soaked.' },
      { subject: 'Rent missing from my statement', category: 'Rent and payments', priority: 'high', senders: ['Private landlord', 'Portfolio landlord', 'Investor'], body: "This month's statement shows no rent paid. Has the tenant paid, and when will it reach me?" },
      { subject: 'Statement for my accountant', category: 'Rent and payments', priority: 'low', senders: ['Private landlord', 'Portfolio landlord', 'Investor'], body: 'Could you send a statement of rent and costs for the tax year? My accountant needs it by the end of the month.' },
      { subject: 'Deposit deductions at check-out', category: 'Deposit', priority: 'medium', senders: LANDLORDS, body: 'The tenants have moved out and there is damage to the carpets. How do we claim from the deposit?' },
      { subject: 'Gas safety certificate due', category: 'Safety certificates', priority: 'medium', senders: LANDLORDS, body: "I've had a reminder that the gas safety certificate runs out next month. Can you book the engineer?" },
      { subject: 'Tenant has given notice', category: 'Moving out', priority: 'medium', senders: LANDLORDS, body: 'The tenant has told me they want to leave in two months. What happens now, and can you start marketing the flat?' },
      { subject: 'Unhappy with a contractor', category: 'Complaint', priority: 'high', senders: [...LANDLORDS, ...TENANT_FIRMS], body: 'The contractor you sent left a mess and the tap still drips. I would like someone to look at this properly.' },
      { subject: 'Show home viewings this weekend', category: 'Viewing request', priority: 'medium', senders: ['Developer'], body: "We've had a lot of calls about the show home. Could your team run viewings on Saturday and Sunday?" },
      { subject: 'Viewings for a relocating family', category: 'Viewing request', priority: 'medium', senders: TENANT_FIRMS, body: 'A family moving here in March needs a three-bedroom house to rent near good schools. Could we book viewings for one day next week?' },
      { subject: 'Boiler keeps cutting out', category: 'Repair request', priority: 'high', senders: TENANT_FIRMS, body: 'The boiler at the house our colleague rents keeps cutting out, so there is no hot water in the mornings. Can an engineer go this week?' },
      { subject: 'Colleague moving out in April', category: 'Moving out', priority: 'medium', senders: TENANT_FIRMS, body: "Our colleague in the flat is moving out in April when they go back to head office, so we'd like to end the tenancy. How much notice do we give, and when is the check-out?" },
    ],
    policy_tickets: {
      refunds: { subject: 'Refund of a holding deposit', category: 'Deposit', priority: 'medium', senders: TENANT_FIRMS, body: 'We paid a holding deposit on a flat for a colleague, but the landlord has decided not to let it. When will we get the money back?' },
      cancellation: { subject: 'Ending our management contract', category: 'Cancellations', priority: 'medium', senders: LANDLORDS, body: 'We are thinking of managing the flat ourselves from the summer. What is the notice period to end our management contract?' },
      sla: NO_REPLY,
      delivery: null,
      warranty: null,
    },
    articles: [
      { title: 'What happens at a valuation', category: 'Selling', body: 'We look round, compare recent sales nearby and send you a price range in writing within a day. There is no charge and no obligation.' },
      { title: 'Reporting a repair', category: 'Tenants', body: 'Report repairs in the tenant portal with a photo. For emergencies such as no heating, a leak or a door that will not lock, call the office or the out-of-hours line.' },
      { title: 'How your deposit is protected', category: 'Tenants', body: 'Deposits are held in a government-approved scheme. At the end of the tenancy we compare the check-out report with the inventory and agree any deductions with you.' },
      { title: 'Safety checks for landlords', category: 'Landlords', body: 'Every year, a gas safety check. Every five years, an electrical safety report. Before each tenancy, an energy certificate and working smoke and carbon monoxide alarms. We book them all for managed landlords.' },
    ],
    inbox: [
      { kind: 'sales', channel: 'email', subject: 'Valuation request', from: 'private', body: "Hi, we're thinking of selling our three-bedroom semi in the spring. Could someone come and value it, and what are your fees?" },
      { kind: 'sales', channel: 'form', subject: 'Quote for full management', from: 'private', body: "I have a two-bed flat let through another agent. Their service has slipped and I'd like a quote for full management." },
      { kind: 'sales', channel: 'chat', subject: 'Is {address} still available?', from: 'private', body: "Hi, is {address} still on the market? Could we view on Saturday? We're first-time buyers with a mortgage agreed in principle." },
      { kind: 'support', channel: 'email', subject: 'Notice to end management', from: 'private', body: "If I move to full management and it doesn't work out, how much notice do I need to give?", policy: 'cancellation' },
      { kind: 'support', channel: 'chat', subject: 'Fees if the sale falls through', from: 'private', body: 'If our buyer pulls out before exchange, do we still pay you anything?', policy: 'refunds' },
      { kind: 'sales', channel: 'form', subject: 'After your leaflet', from: 'private', body: "Got your leaflet about recent sales on our road. What would ours be worth? No rush, we're thinking about next year." },
      { kind: 'support', channel: 'email', subject: 'Which deposit scheme?', from: 'private', body: 'Which deposit scheme do you use, and when will my tenant get their certificate?' },
      { kind: 'billing', channel: 'email', subject: 'Statements to my accountant', from: 'private', body: 'Please copy my accountant on my monthly statements from now on. Their details are below my signature.' },
      { kind: 'partner', channel: 'email', subject: 'Referral partnership?', body: "We're a {partner}. Our clients often need an agent when they buy or sell. Open to a chat about referring work to each other?" },
      { kind: 'vendor', channel: 'email', subject: 'Motivated seller leads!!', body: '10,000 motivated seller leads for £99. Reply YES today. Limited spaces.' },
      { kind: 'sales', channel: 'chat', subject: 'Selling and buying together', from: 'private', body: 'We need to sell to buy. Can you help with both, and how long are sales taking at the moment?' },
      { kind: 'support', channel: 'email', subject: 'Our ID documents', from: 'private', body: 'What happens to our ID documents after your money-laundering checks?', policy: 'privacy' },
    ],
    sequences: [
      {
        name: 'New valuation enquiry', goal: 'Book the valuation within a week of the enquiry', for: 'leads',
        steps: [
          { kind: 'email', wait: 0, auto: true, subject: 'Your valuation with {business}', body: "Hi {first},\n\nThanks for asking us to value your home. So I come prepared, could you tell me a little about the property and when you're hoping to move?\n\nReply with two times that suit and I'll book the valuation.\n\n{me}" },
          { kind: 'call', wait: 1, auto: false, subject: 'Booking call', body: 'Ask: the property, why they are moving, timing, which other agents are valuing.' },
          { kind: 'email', wait: 2, auto: true, subject: "What's sold near you", body: "Hi {first},\n\nI've pulled together what has sold near you in the last six months, so you can see where prices are. I'll bring more detail to the valuation.\n\n{me}" },
          { kind: 'task', wait: 2, auto: false, subject: 'Drop a sold-nearby note through the door', body: 'A handwritten note with recent sales on their street.' },
          { kind: 'email', wait: 4, auto: true, subject: 'Shall I close this off?', body: "Hi {first},\n\nI haven't managed to catch you, so I'll assume the timing isn't right. If that changes, reply and I'll pick it straight back up.\n\n{me}" },
        ],
      },
      {
        name: 'After the valuation', goal: 'Win the instruction', for: 'deals',
        steps: [
          { kind: 'email', wait: 0, auto: false, subject: 'Your valuation from {business}', body: "Hi {first},\n\nThank you for showing me round. As promised, your valuation and our terms are attached. In short: we'd market it at the price we discussed, with photos, a floor plan and a launch on the portals within a week.\n\nWhat would you need to see to instruct us?\n\n{me}" },
          { kind: 'call', wait: 2, auto: false, subject: 'Follow-up call', body: 'Talk through the price, the fee and the launch plan.' },
          { kind: 'email', wait: 3, auto: false, subject: 'Answers to the usual questions', body: "Hi {first},\n\nThe questions sellers usually ask at this point are about tie-in periods, fees if a sale falls through and how viewings work. I've put our answers in one place.\n\n{me}" },
          { kind: 'task', wait: 1, auto: false, subject: 'Check ID and ownership', body: 'Ask for ID and proof of ownership before going live.' },
          { kind: 'email', wait: 4, auto: false, subject: 'Ready to go live?', body: "Hi {first},\n\nWe have a slot for photos next week, which would put you on the portals by the weekend. Shall I book it?\n\n{me}" },
        ],
      },
      {
        name: 'Tenancy renewal', goal: 'Renew the tenancy at the right rent', for: 'customers',
        steps: [
          { kind: 'email', wait: 0, auto: false, subject: 'Your tenancy renewal', body: "Hi {first},\n\nThe tenancy at your property is coming up for renewal. Before we speak to the tenant I'd like your view on the rent and anything you'd like to change.\n\nCould we have a quick call this week?\n\n{me}" },
          { kind: 'task', wait: 3, auto: false, subject: 'Prepare a rent review', body: "Rents for similar homes nearby, the tenant's record and any certificates due." },
          { kind: 'call', wait: 1, auto: false, subject: 'Renewal call', body: 'Agree the new rent and term; check the certificates.' },
          { kind: 'email', wait: 2, auto: false, subject: 'Renewal terms', body: "Hi {first},\n\nThanks for your time. As agreed, the renewal terms are attached; once you're happy I'll send the new agreement to the tenant.\n\n{me}" },
        ],
      },
      {
        name: 'Win back lost instructions', goal: 'Value it again six months on', for: 'lost',
        steps: [
          { kind: 'email', wait: 0, auto: true, subject: 'Still thinking of moving?', body: "Hi {first},\n\nWhen we last spoke the timing wasn't right. The market has moved since then, and buyers are active near you. Worth a fresh valuation?\n\n{me}" },
          { kind: 'task', wait: 5, auto: false, subject: 'Send a sold-nearby update', body: 'Recent sales on their street, by post or email.' },
          { kind: 'email', wait: 7, auto: true, subject: 'One thing that might change the answer', body: "Hi {first},\n\nIf the fee was part of the reason last time, we now have a fixed-fee option. Happy to send the details.\n\n{me}" },
        ],
      },
    ],
    campaigns: [
      { name: 'Free valuation week', channels: ['Leaflets', 'Email', 'Facebook ads'], goal: 'Book twenty valuations', audience: 'Homeowners in our area' },
      { name: 'Paid social: landlords', channels: ['Facebook ads'], goal: 'Landlord enquiries at under £40 each', audience: 'Landlords with one to five properties' },
      { name: 'Client referral scheme', channels: ['Email', 'Negotiators'], goal: 'Fifteen referred instructions this year', audience: 'Past vendors and landlords who scored us 9 or 10' },
      { name: 'Monthly market update', channels: ['Email'], goal: 'Stay front of mind with future sellers', audience: 'Subscribers, past clients and buyers' },
      { name: 'Landlord evening', channels: ['Event', 'Email'], goal: 'Thirty landlords, ten management valuations', audience: 'Local landlords and investors' },
    ],
    meetings: { discovery: 'Valuation', demo: 'Accompanied viewing', proposal: 'Price review', review: 'Offer discussion', onboarding: 'Property inspection', qbr: 'Landlord review', call: 'Catch-up call', renewal: 'Tenancy renewal call' },
    // On the market, the vendor or landlord hears how the viewings went; the viewings themselves are booked with buyers and renters.
    stage_meetings: ['Valuation', 'Valuation follow-up', 'Photos and floor plan', 'Viewing feedback', 'Sales progression call', 'Completion planning'],
    on_deal: true,
    onsite: true,
    form: {
      name: 'Book a valuation', thank_you: 'Thanks. We will call you to find a time to visit.', deal: '{name}: valuation',
      fields: [
        { id: 'name', label: 'Your name', type: 'text', required: true },
        { id: 'email', label: 'Email', type: 'email', required: true },
        { id: 'phone', label: 'Phone', type: 'phone', required: true },
        { id: 'plan', label: 'Are you selling or letting?', type: 'select', required: true, options: ['Selling', 'Letting', 'Not sure yet'] },
        { id: 'when', label: 'When are you hoping to move?', type: 'select', required: false, options: ['As soon as possible', 'In the next three months', 'In three to six months', 'Just curious'] },
        { id: 'message', label: 'Tell us about the property', type: 'textarea', required: false },
      ],
    },
    enquiry: "Hello, my two-bedroom flat will be empty from next month and I'd like to let it. Could someone come round to suggest a rent and explain your fees?",
    notes: [
      'Wants to be in their next home before the school year starts.',
      'Both owners on the call; they will decide together this weekend.',
      'Main worry is how long a sale is taking at the moment.',
      'Had a bad experience with their last agent; wants regular updates.',
      'Asked for examples of what we have sold on their road.',
    ],
    replies: [
      'Thanks, we will talk it over this weekend and come back to you.',
      'Could you send the valuation in writing? My partner wants to see it.',
      'Good timing: we saw a house we like yesterday. Can we speak this week?',
      'Sorry for the slow reply, it has been a busy month. Still keen.',
      'Does your fee include the photos and the floor plan?',
      'We have had two other agents round. What makes you different?',
      "Any feedback from Saturday's viewings?",
    ],
    account: [
      'Happy with how things went; agreed to leave a review.',
      'Asked about a rent review on the flat next year.',
      'Thinking of buying another place to let in the new year.',
      'Recommended us to a neighbour who is thinking of selling.',
    ],
    form_notes: ['Thinking of selling in the spring; would like a valuation.', 'Landlord with one flat, unhappy with their current agent.', 'Looking to sell and buy locally this year.'],
    waiting: ['Could you send a photo of the problem, so the contractor brings the right parts?', 'To check this I need the date on the statement. Could you send it over?', 'Could you confirm which property this is about?'],
    ongoing: true,
    handover: { name: 'Completed: thank them and ask for a review', description: 'A completion books a thank-you call, asks for a review and tells the team.', task: 'Thank-you call and review request: {name}', ticket: null, log: 'Booked the thank-you call and asked for a review for' },
    renewal_task: 'Prepare a rent review for {name}',
  },
  services: {
    webinar: 'getting more from your service plan',
    partner: 'local business that serves the same customers',
    tickets: [
      { subject: 'Need to change my booking', category: 'Booking change', priority: 'low', body: 'Can I move my appointment from Thursday to next week? Something has come up.' },
      { subject: 'Question about the quote', category: 'Quote question', priority: 'medium', body: 'Does your quote include materials, or are they extra?' },
      { subject: 'Charged twice this month', category: 'Billing', priority: 'high', body: "I've been charged twice for the same invoice this month. Please refund one of them." },
      { subject: 'Not happy with the work', category: 'Complaint', priority: 'high', body: "The work finished on Friday isn't what we agreed. I'd like someone to come back and look at it." },
      { subject: 'When will the report arrive?', category: 'Aftercare', priority: 'low', body: 'Your engineer said someone would follow up with a report. When should I expect it?' },
      { subject: 'Do you cover weekends?', category: 'General enquiry', priority: 'low', body: 'Do you do weekend appointments, and is there an extra charge?' },
      { subject: 'Invoice has the old address', category: 'Billing', priority: 'low', body: 'Our invoice has the old address on it. Can you update it and send it again?' },
    ],
    articles: [
      { title: 'Changing a booking', category: 'Bookings', body: 'Reply to your confirmation email or call us at least 24 hours before the appointment and we will move it at no charge.' },
      { title: 'What happens after your visit', category: 'Aftercare', body: 'You receive a short report within three working days, with photos and anything we recommend. Questions about it go to the same team.' },
      { title: 'Paying an invoice', category: 'Billing', body: 'Invoices can be paid by bank transfer or card. The reference to use is the invoice number at the top of the page.' },
    ],
  },
};

/** A kind of business's words, with its niche's own in place: a marquee firm's tickets, a stylist's help articles. */
export function packFor(preset: PresetId, niche?: string | null): Pack {
  const own = nicheOf(preset, niche)?.pack;
  return own ? { ...PACKS[preset], ...own } : PACKS[preset];
}

/** What lands in a shared inbox, whatever the business. */
export const INBOX: InboxIdea[] = [
  { kind: 'sales', channel: 'email', subject: 'Pricing for a team of 25', body: "Hi, we're looking at {product} for a team of about 25. Could you send pricing, and how long does it take to get going? Thanks." },
  { kind: 'sales', channel: 'form', subject: 'Quote request', body: "We'd like a quote for {product}. We're with another provider at the moment and our contract ends in March, so we're looking now." },
  { kind: 'sales', channel: 'chat', subject: 'Do you work with {sector} firms?', body: "Hi there, do you work with firms like ours? We're a {sector} business with about 60 staff and we've outgrown what we have." },
  { kind: 'support', channel: 'email', subject: 'Notice period if we cancel', body: "If we sign up and it doesn't work out, how much notice do we need to give to cancel?", policy: 'cancellation' },
  { kind: 'support', channel: 'chat', subject: 'Refunds on annual plans', body: "What happens if we pay annually and need to stop part-way through the year? Do we get anything back?", policy: 'refunds' },
  { kind: 'sales', channel: 'form', subject: 'After your webinar', body: "Enjoyed the webinar on Tuesday. Could someone show me how this would work for us? Early next week suits." },
  { kind: 'support', channel: 'email', subject: 'Response times', body: 'Before we sign, can you confirm your response times if something goes wrong? Our board will ask.', policy: 'sla' },
  { kind: 'billing', channel: 'email', subject: 'Change of billing contact', body: 'Please send invoices to our new finance manager from next month. Their details are below my signature.' },
  { kind: 'partner', channel: 'email', subject: 'Referral partnership?', body: "We're a {partner}. Our customers overlap with yours a lot. Open to a chat about referring work to each other?" },
  { kind: 'vendor', channel: 'email', subject: 'Boost your search rankings this week!!', body: 'We guarantee page one rankings in 7 days. Reply YES for a free audit. Limited spaces.' },
  { kind: 'sales', channel: 'chat', subject: 'Can we see it working?', body: 'Is there a way to see it working before we talk to sales? I need to show my director.' },
  { kind: 'support', channel: 'email', subject: 'Data and GDPR', body: 'Where is our data stored, and can you sign a data processing agreement?', policy: 'privacy' },
];

export interface SequenceIdea {
  name: string;
  goal: string;
  /** Who it is for: new leads, open deals, customers, lost deals. */
  for: 'leads' | 'deals' | 'customers' | 'lost';
  steps: Omit<SeqStep, 'id'>[];
}

export const SEQUENCES: SequenceIdea[] = [
  {
    name: 'New inbound lead', goal: 'Book a first call within a week of the enquiry', for: 'leads',
    steps: [
      { kind: 'email', wait: 0, auto: true, subject: 'Your enquiry about {product}', body: "Hi {first},\n\nThanks for getting in touch about {product}. So the first call is useful, could you tell me roughly how many people would use it and when you'd like to start?\n\nIf it's easier, reply with two times that suit and I'll come prepared.\n\n{me}" },
      { kind: 'call', wait: 1, auto: false, subject: 'Qualifying call', body: 'Ask: team size, timing, who decides, what they use today.' },
      { kind: 'email', wait: 2, auto: true, subject: 'How {sector} teams use {product}', body: "Hi {first},\n\nOne example: a {sector} firm about your size got its first results within a quarter of starting with us. I can show you how in twenty minutes.\n\n{me}" },
      { kind: 'linkedin', wait: 2, auto: false, subject: 'Connect on LinkedIn', body: 'Short note: saw your enquiry, happy to help when timing suits.' },
      { kind: 'email', wait: 4, auto: true, subject: 'Shall I close this off?', body: "Hi {first},\n\nI haven't managed to catch you, so I'll assume the timing isn't right. If that changes, reply to this and I'll pick it straight back up.\n\n{me}" },
    ],
  },
  {
    name: 'After the proposal', goal: 'Get to a decision by the close date', for: 'deals',
    steps: [
      { kind: 'email', wait: 0, auto: false, subject: 'Your proposal from {business}', body: "Hi {first},\n\nAs promised, the proposal is attached. The short version: {product}, starting when suits you, with the first month focused on getting your team up and running.\n\nWhat would you need to see to take it to a decision?\n\n{me}" },
      { kind: 'call', wait: 2, auto: false, subject: 'Walk through the proposal', body: 'Book 20 minutes with the decision maker; agree the decision date.' },
      { kind: 'email', wait: 3, auto: false, subject: 'Answers to the usual questions', body: "Hi {first},\n\nThe questions teams usually ask at this point are notice periods, how onboarding works and what happens if something goes wrong. I've put our answers in one place so you can share them internally.\n\n{me}" },
      { kind: 'task', wait: 1, auto: false, subject: 'Check whether finance need anything', body: 'Supplier forms, credit checks, purchase order number.' },
      { kind: 'email', wait: 4, auto: false, subject: 'A decision by the end of the month?', body: "Hi {first},\n\nAre we still on track for a decision by the end of the month? If anything has changed, just let me know and I'll adjust.\n\n{me}" },
    ],
  },
  {
    name: 'Renewal outreach', goal: 'Renew, and find room to grow', for: 'customers',
    steps: [
      { kind: 'email', wait: 0, auto: false, subject: 'Your renewal with {business}', body: "Hi {first},\n\nYour renewal is coming up. Before we talk terms I'd like to review the year with you: what has worked, and what we should do differently.\n\nCould we find thirty minutes in the next fortnight?\n\n{me}" },
      { kind: 'task', wait: 3, auto: false, subject: 'Prepare a value summary', body: 'Usage, tickets, results against what they wanted at the start.' },
      { kind: 'call', wait: 1, auto: false, subject: 'Renewal call', body: 'Review the year, agree terms, ask about other teams.' },
      { kind: 'email', wait: 2, auto: false, subject: 'Renewal terms', body: "Hi {first},\n\nThanks for the time today. As discussed, the renewal terms are attached. Shout if anything needs changing before you sign.\n\n{me}" },
    ],
  },
  {
    name: 'Win back lost deals', goal: 'Reopen the conversation six months on', for: 'lost',
    steps: [
      { kind: 'email', wait: 0, auto: true, subject: 'Six months on', body: "Hi {first},\n\nWhen we last spoke the timing wasn't right. A few things have changed on our side since then, including how quickly we can get teams started. Worth a fresh look?\n\n{me}" },
      { kind: 'linkedin', wait: 5, auto: false, subject: 'Engage on LinkedIn', body: 'Comment on a recent post; no pitch.' },
      { kind: 'email', wait: 7, auto: true, subject: 'One thing that might change the answer', body: "Hi {first},\n\nIf cost was part of the reason last time, we now have a smaller starting option. Happy to send the details.\n\n{me}" },
    ],
  },
];

export const CAMPAIGNS: CampaignIdea[] = [
  { name: 'Webinar: {webinar}', channels: ['Email', 'LinkedIn', 'Webinar'], goal: 'Book first calls from attendees', audience: 'Decision makers in target sectors' },
  { name: 'LinkedIn ads: {product}', channels: ['LinkedIn ads'], goal: 'Enquiries at under £150 each', audience: 'Senior people at firms of 20 to 500 staff' },
  { name: 'Customer referral programme', channels: ['Email', 'Account managers'], goal: 'Ten referred deals this year', audience: 'Happy customers (NPS 9 and 10)' },
  { name: 'Monthly newsletter', channels: ['Email'], goal: 'Keep the list warm; feed marketing-qualified leads', audience: 'Subscribers and past enquiries' },
  { name: 'Regional business expo', channels: ['Event', 'Email'], goal: 'Thirty conversations, ten follow-up meetings', audience: 'Local businesses visiting the stand' },
];

export const MEETING_TITLES: Record<string, string> = {
  discovery: 'Discovery call', demo: 'Demo', proposal: 'Proposal walk-through', review: 'Decision meeting', onboarding: 'Onboarding kick-off', qbr: 'Quarterly review', call: 'Catch-up call',
};

/** Fill a template's {placeholders}; unknown ones are left as they are. */
export function fill(t: string, v: Record<string, string>): string {
  return t.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? v[k] : m));
}
