// The words the demo data is made of, per kind of business: what customers
// raise with the help desk, what lands in the inbox, the sales sequences, the
// campaigns and the how-to articles. All invented. {product}, {business},
// {sector}, {first}, {me} and {company} are filled in by the seeder.

import type { Priority, PresetId, SeqStep } from './types.ts';

export interface TicketIdea {
  subject: string;
  category: string;
  body: string;
  priority: Priority;
}

export interface InboxIdea {
  kind: 'sales' | 'support' | 'billing' | 'partner' | 'vendor';
  channel: 'email' | 'chat' | 'form';
  subject: string;
  body: string;
  /** A question one of the business's policies answers. */
  policy?: 'cancellation' | 'refunds' | 'sla' | 'payment' | 'privacy';
}

export interface ArticleIdea {
  title: string;
  category: string;
  body: string;
}

export interface Pack {
  tickets: TicketIdea[];
  articles: ArticleIdea[];
  webinar: string;
  partner: string;
}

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

export const CAMPAIGNS: { name: string; channels: string[]; goal: string; audience: string }[] = [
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
