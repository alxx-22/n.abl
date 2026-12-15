// One preset per kind of business n.abl sells the CRM to (business/PLAN-2026-12.md:
// B2B SaaS, IT services and MSPs, tech recruitment, B2B agencies; then hotels
// and venues, events and weddings, and estate and letting agents), and a
// general one for everyone else. A preset is the CRM's vocabulary and shape:
// its stages, words, fields, the sectors its customers are in, and example
// products for a business whose website gives no prices. Each preset has
// niches (niches/), which narrow it to what a prospect actually does.

import { nicheOf, nichesOf } from './niches/index.ts';
import type { AgentSettings, BrandProfile, CrmConfig, Lifecycle, Member, ObjectType, Pipeline, PresetId, PriceUnit, Product, PropDef, Stage, TicketStage } from './types.ts';

/** A preset's starting custom property: on which object, and its definition. */
export interface PresetField {
  id: string;
  label: string;
  type: 'text' | 'number' | 'select' | 'date';
  options?: string[];
  on: 'deal' | 'contact';
}

export interface Preset {
  id: PresetId;
  label: string;
  terms: CrmConfig['terms'];
  stages: Stage[];
  sources: string[];
  lost_reasons: string[];
  fields: PresetField[];
  /** What their customers ask the help desk about. */
  ticket_categories: string[];
  /** The second pipeline: keeping and growing customers. */
  renewals: { label: string; on: boolean };
  /** Sectors the business's customers are in: the fictional companies in the demo. */
  sectors: string[];
  staff: [number, number];
  /** Job titles of the people a seller deals with. */
  titles: string[];
  roles: string[];
  examples: { name: string; description: string; price: number; unit: PriceUnit; category: string; qty: [number, number] }[];
  /** What a deal is called: {product}, {company}, {n}. */
  deal_names: string[];
  /** Typical things said on calls and in emails, for the activity history. */
  call_notes: string[];
  email_subjects: string[];
  next_steps: string[];
  /** The main pipeline's name, when "Sales" is not what they call it. */
  pipeline?: string;
  /**
   * Clients who are people rather than firms (a family selling their home, a couple
   * getting married): the client types they come under, the share of clients they
   * make up, what each is called on a contact, and the types who only buy once.
   */
  private?: { sectors: string[]; share: number; titles: Record<string, string>; once: string[] };
  /** Sectors a good client is in, when not the first four. */
  icp?: string[];
  /** Deals a seller closes next to a B2B seller: a hotel confirms many small bookings. Scales targets, wins and clients. */
  pace?: number;
  /** Job titles for the head of sales, the business developer, the service lead and the marketer. */
  team?: [string, string, string, string];
  competitors?: string[];
  quote_terms?: string;
  hours?: string;
  /**
   * A recruiter's roles: the jobs it fills, the salary band, its fee percentages,
   * the teams it hires for and its terms. A contract recruiter earns a margin on
   * each day worked, not a fee on a salary (from_salary false).
   */
  hires?: { roles: string[]; salary: [number, number]; fees: number[]; teams: string[]; terms?: string[]; from_salary?: boolean };
}

const st = (id: string, label: string, probability: number, kind: Stage['kind'] = 'open'): Stage => ({ id, label, probability, kind });

export const PRESETS: Record<PresetId, Preset> = {
  saas: {
    id: 'saas',
    label: 'Software (B2B SaaS)',
    terms: { deal: 'Deal', deals: 'Deals', company: 'Account', companies: 'Accounts', contact: 'Contact', contacts: 'Contacts', value: 'Annual value' },
    stages: [st('lead', 'New lead', 5), st('discovery', 'Discovery', 15), st('demo', 'Demo', 30), st('trial', 'Trial', 50), st('proposal', 'Proposal', 65), st('negotiation', 'Negotiation', 80), st('won', 'Closed won', 100, 'won'), st('lost', 'Closed lost', 0, 'lost')],
    sources: ['Inbound demo request', 'Free trial sign-up', 'Outbound', 'Partner referral', 'Event', 'Content download'],
    lost_reasons: ['Went with a competitor', 'No budget this year', 'No decision', 'Missing a feature', 'Timing'],
    ticket_categories: ['Login and access', 'Bug report', 'Billing', 'Integrations', 'Data import', 'Feature request', 'Account changes'],
    renewals: { label: 'Renewals and expansion', on: true },
    fields: [
      { id: 'seats', label: 'Seats', type: 'number', on: 'deal' },
      { id: 'competitor', label: 'Competing with', type: 'select', options: ['None', 'Incumbent tool', 'Spreadsheets', 'Build in-house'], on: 'deal' },
      { id: 'role', label: 'Buying role', type: 'select', options: ['Decision maker', 'Champion', 'Influencer', 'User'], on: 'contact' },
    ],
    sectors: ['Accountancy', 'Logistics', 'Legal', 'Healthcare', 'Manufacturing', 'Retail', 'Construction', 'Education', 'Financial services', 'Property'],
    staff: [20, 900],
    titles: ['Head of Operations', 'COO', 'Finance Director', 'IT Manager', 'Head of Sales', 'Operations Manager', 'Managing Director', 'Head of Customer Success'],
    roles: ['Account Executive', 'Account Executive', 'SDR', 'Head of Sales'],
    examples: [
      { name: 'Starter', description: 'For small teams getting started', price: 29, unit: 'user_month', category: 'Plans', qty: [5, 20] },
      { name: 'Growth', description: 'Automations, integrations and reporting', price: 59, unit: 'user_month', category: 'Plans', qty: [10, 60] },
      { name: 'Enterprise', description: 'SSO, audit logs and a named success manager', price: 95, unit: 'user_month', category: 'Plans', qty: [40, 250] },
      { name: 'Onboarding package', description: 'Set-up, data migration and training', price: 2500, unit: 'one_off', category: 'Services', qty: [1, 1] },
    ],
    deal_names: ['{company}: {product}', '{company} rollout', '{company}: {product} (annual plan)', '{company} pilot'],
    call_notes: [
      'Walked through current process; they run it on spreadsheets and lose a day a week to it.',
      'Demo went well. Asked about SSO and how data import works.',
      'Pricing questions: wants a quote for annual billing.',
      'Champion is keen, needs sign-off from the finance director.',
      'Security questionnaire requested before trial can start.',
      'Trial users active; two power users already building reports.',
    ],
    email_subjects: ['Following up on our demo', 'Your trial: next steps', 'Proposal and pricing', 'Security questionnaire', 'Quick question on rollout timing', 'Contract for review'],
    next_steps: ['Book demo with wider team', 'Send proposal', 'Security review call', 'Agree trial success criteria', 'Contract to legal', 'Kick-off call'],
  },
  msp: {
    id: 'msp',
    label: 'IT services and MSP',
    terms: { deal: 'Opportunity', deals: 'Opportunities', company: 'Client', companies: 'Clients', contact: 'Contact', contacts: 'Contacts', value: 'Contract value' },
    stages: [st('enquiry', 'Enquiry', 5), st('audit', 'IT audit', 20), st('proposal', 'Proposal', 45), st('review', 'Decision', 65), st('contract', 'Contract sent', 85), st('won', 'Won', 100, 'won'), st('lost', 'Lost', 0, 'lost')],
    sources: ['Website enquiry', 'Referral', 'Vendor partner', 'Outbound', 'Renewal', 'Networking event'],
    lost_reasons: ['Stayed with current provider', 'Price', 'Went in-house', 'No decision', 'Timing'],
    ticket_categories: ['Password reset', 'Email and Microsoft 365', 'Hardware', 'Network and Wi-Fi', 'Security alert', 'New starter', 'Billing'],
    renewals: { label: 'Renewals', on: true },
    fields: [
      { id: 'users', label: 'Users', type: 'number', on: 'deal' },
      { id: 'renewal', label: 'Current contract ends', type: 'date', on: 'deal' },
      { id: 'role', label: 'Role in decision', type: 'select', options: ['Decision maker', 'Technical lead', 'Finance', 'User'], on: 'contact' },
    ],
    sectors: ['Accountancy', 'Legal', 'Dental', 'Charity', 'Manufacturing', 'Property', 'Architecture', 'Recruitment', 'Logistics', 'Education'],
    staff: [10, 250],
    titles: ['Office Manager', 'Managing Partner', 'Operations Director', 'Finance Director', 'Practice Manager', 'IT Lead', 'Managing Director'],
    roles: ['Account Manager', 'Business Development Manager', 'Technical Pre-sales', 'Sales Director'],
    examples: [
      { name: 'Managed IT support', description: 'Helpdesk, monitoring and patching', price: 45, unit: 'user_month', category: 'Managed services', qty: [12, 120] },
      { name: 'Cyber security bundle', description: 'Endpoint protection, email security, training', price: 12, unit: 'user_month', category: 'Security', qty: [12, 120] },
      { name: 'Microsoft 365 migration', description: 'Planned move with no downtime', price: 4500, unit: 'project', category: 'Projects', qty: [1, 1] },
      { name: 'Cyber Essentials certification', description: 'Gap analysis and certification', price: 1800, unit: 'one_off', category: 'Projects', qty: [1, 1] },
    ],
    deal_names: ['{company}: {product}', '{company} IT contract', '{company}: {product} project', '{company} support contract'],
    call_notes: [
      'Unhappy with current provider: slow response times, tickets left open.',
      'Walked the office for the audit; ageing server and no tested backups.',
      'Wants Cyber Essentials before an insurance renewal.',
      'Partner meeting next week will decide; finance director wants the monthly figure.',
      'Asked about onboarding time and whether we cover out-of-hours.',
    ],
    email_subjects: ['Your IT audit findings', 'Proposal: managed IT support', 'Cyber Essentials next steps', 'Contract for signature', 'Following up from the site visit'],
    next_steps: ['Book IT audit', 'Send audit report', 'Present proposal to partners', 'Send contract', 'Plan onboarding'],
  },
  recruitment: {
    id: 'recruitment',
    label: 'Recruitment',
    terms: { deal: 'Role', deals: 'Roles', company: 'Client', companies: 'Clients', contact: 'Hiring manager', contacts: 'Hiring managers', value: 'Fee' },
    stages: [st('lead', 'Lead', 5), st('spec', 'Spec call', 20), st('terms', 'Terms agreed', 35), st('live', 'Role live', 50), st('interviews', 'Interviews', 65), st('offer', 'Offer out', 85), st('won', 'Placed', 100, 'won'), st('lost', 'Lost', 0, 'lost')],
    sources: ['Job board signal', 'Existing client', 'Referral', 'Outbound', 'LinkedIn', 'Inbound'],
    lost_reasons: ['Filled by another agency', 'Filled internally', 'Role withdrawn', 'Fee', 'No response'],
    ticket_categories: ['Candidate query', 'Invoice query', 'Timesheets', 'Interview scheduling', 'Contract change', 'Compliance'],
    renewals: { label: 'Repeat business', on: false },
    fields: [
      { id: 'salary', label: 'Base salary (£)', type: 'number', on: 'deal' },
      { id: 'fee_pct', label: 'Fee (%)', type: 'number', on: 'deal' },
      { id: 'exclusive', label: 'Terms', type: 'select', options: ['Contingent', 'Exclusive', 'Retained'], on: 'deal' },
      { id: 'role', label: 'Hires for', type: 'text', on: 'contact' },
    ],
    sectors: ['SaaS', 'Fintech', 'Cyber security', 'Data and AI', 'E-commerce', 'Healthtech', 'IT services', 'Games'],
    staff: [15, 600],
    titles: ['Head of Engineering', 'CTO', 'Talent Acquisition Lead', 'VP Engineering', 'Head of Data', 'Engineering Manager', 'Head of People'],
    roles: ['Senior Consultant', 'Consultant', 'Business Development Manager', 'Director'],
    examples: [
      { name: 'Permanent placement', description: 'Contingent, 20% of first-year salary', price: 14000, unit: 'one_off', category: 'Permanent', qty: [1, 1] },
      { name: 'Retained search', description: 'Senior hires, fee in three stages', price: 24000, unit: 'one_off', category: 'Permanent', qty: [1, 1] },
      { name: 'Contractor', description: 'Day-rate margin over the contract', price: 85, unit: 'day', category: 'Contract', qty: [60, 120] },
    ],
    deal_names: ['{company}: {role}', '{company}: {role} (x{n})', '{company}: {role}'],
    call_notes: [
      'Spec call: needs two senior engineers by end of quarter, hybrid in Manchester.',
      'Agreed terms at 18% contingent; exclusive for two weeks.',
      'Shortlist of four sent; feedback due Thursday.',
      'Candidate strong at second stage; client moving to final.',
      'Offer discussed; candidate has a counter-offer, managing it.',
    ],
    email_subjects: ['Shortlist for your role', 'Terms of business', 'Interview feedback', 'Offer details', 'Checking in on hiring plans'],
    next_steps: ['Spec call', 'Send terms', 'Send shortlist', 'Chase interview feedback', 'Manage offer'],
  },
  agency: {
    id: 'agency',
    label: 'Marketing and B2B agency',
    terms: { deal: 'Opportunity', deals: 'Opportunities', company: 'Client', companies: 'Clients', contact: 'Contact', contacts: 'Contacts', value: 'Value' },
    stages: [st('enquiry', 'Enquiry', 5), st('discovery', 'Discovery call', 20), st('proposal', 'Proposal', 45), st('pitch', 'Pitch', 60), st('negotiation', 'Negotiation', 80), st('won', 'Won', 100, 'won'), st('lost', 'Lost', 0, 'lost')],
    sources: ['Website enquiry', 'Referral', 'Outbound', 'Award entry', 'LinkedIn', 'Existing client'],
    lost_reasons: ['Chose another agency', 'Budget cut', 'Went in-house', 'No decision', 'Timing'],
    ticket_categories: ['Campaign change', 'Reporting question', 'Website edit', 'Billing', 'Access request', 'Urgent fix'],
    renewals: { label: 'Retainer renewals', on: true },
    fields: [
      { id: 'type', label: 'Engagement', type: 'select', options: ['Retainer', 'Project', 'Audit'], on: 'deal' },
      { id: 'months', label: 'Months', type: 'number', on: 'deal' },
      { id: 'role', label: 'Role', type: 'select', options: ['Decision maker', 'Marketing lead', 'Finance', 'Other'], on: 'contact' },
    ],
    sectors: ['SaaS', 'Professional services', 'Manufacturing', 'Fintech', 'Healthcare', 'Logistics', 'Education', 'Energy'],
    staff: [20, 500],
    titles: ['Marketing Director', 'Head of Marketing', 'CMO', 'Head of Growth', 'Demand Generation Manager', 'Managing Director'],
    roles: ['Client Partner', 'New Business Director', 'Account Director', 'Founder'],
    examples: [
      { name: 'Paid search retainer', description: 'Google and LinkedIn ads, managed monthly', price: 2200, unit: 'month', category: 'Retainers', qty: [6, 12] },
      { name: 'SEO retainer', description: 'Technical SEO and content each month', price: 1800, unit: 'month', category: 'Retainers', qty: [6, 12] },
      { name: 'Brand and website project', description: 'Positioning, identity and a new site', price: 18000, unit: 'project', category: 'Projects', qty: [1, 1] },
      { name: 'Growth audit', description: 'Two-week audit of funnel and channels', price: 3500, unit: 'one_off', category: 'Audits', qty: [1, 1] },
    ],
    deal_names: ['{company}: {product}', '{company} {product}', '{company}: new website', '{company} growth audit'],
    call_notes: [
      'Discovery: pipeline flat for two quarters; paid spend not tracked to revenue.',
      'They liked the case study; asked who would run the account day to day.',
      'Budget confirmed for Q1; want a proposal by Friday.',
      'Pitch went well; competing against two other agencies.',
      'Negotiating a three-month notice period instead of six.',
    ],
    email_subjects: ['Proposal for your review', 'Notes from our discovery call', 'Pitch deck', 'Revised scope', 'Kick-off plan'],
    next_steps: ['Discovery call', 'Send proposal', 'Pitch meeting', 'Revise scope', 'Kick-off'],
  },
  hospitality: {
    id: 'hospitality',
    label: 'Hotels, venues and hospitality',
    pipeline: 'Bookings',
    terms: { deal: 'Booking', deals: 'Bookings', company: 'Account', companies: 'Accounts', contact: 'Contact', contacts: 'Contacts', value: 'Booking value', annual: 'Spend a year', renewal: 'Rate renewal' },
    stages: [st('enquiry', 'Enquiry', 10), st('showround', 'Show-round', 25), st('proposal', 'Proposal sent', 40), st('provisional', 'Provisional hold', 60), st('contract', 'Contract sent', 80), st('won', 'Confirmed', 100, 'won'), st('lost', 'Lost', 0, 'lost')],
    sources: ['Website enquiry', 'Phone', 'Venue-finding agency', 'Repeat booker', 'Wedding fair', 'Social media'],
    lost_reasons: ['Dates not available', 'Price', 'Chose another venue', 'Event cancelled', 'Numbers too small', 'No response'],
    ticket_categories: ['Booking change', 'Cancellation', 'Dietary requirements', 'Invoice request', 'Complaint', 'Lost property', 'Special request'],
    renewals: { label: 'Corporate rate renewals', on: true },
    fields: [
      { id: 'event_type', label: 'Event type', type: 'select', options: ['Conference', 'Meeting', 'Wedding', 'Private dining', 'Party', 'Group stay', 'Corporate rate'], on: 'deal' },
      { id: 'event_date', label: 'Event date', type: 'date', on: 'deal' },
      { id: 'guests', label: 'Guests', type: 'number', on: 'deal' },
      { id: 'role', label: 'Role in booking', type: 'select', options: ['Booker', 'Decision maker', 'Event organiser', 'Travel manager', 'Accounts'], on: 'contact' },
    ],
    sectors: ['Legal', 'Financial services', 'Technology', 'Event agency', 'Pharmaceuticals', 'Accountancy', 'Education', 'Charity', 'Travel management', 'Engineering'],
    private: { sectors: ['Wedding', 'Private party'], share: 0.3, titles: { Wedding: 'Wedding client', 'Private party': 'Private client' }, once: ['Wedding', 'Private party'] },
    icp: ['Wedding', 'Legal', 'Financial services', 'Event agency'],
    staff: [15, 1200],
    titles: ['PA to the Managing Director', 'Office Manager', 'Events Manager', 'Executive Assistant', 'Travel Manager', 'HR Director', 'Head of Marketing'],
    roles: ['Sales Manager', 'Events Sales Executive', 'Corporate Sales Manager', 'Sales Manager'],
    team: ['Director of Sales', 'Sales Coordinator', 'Guest Relations Manager', 'Marketing Manager'],
    examples: [
      { name: 'Day delegate rate', description: 'Meeting room, lunch, refreshments and AV', price: 55, unit: 'person', category: 'Meetings and events', qty: [12, 120] },
      { name: '24-hour delegate rate', description: 'The day rate plus dinner, a bedroom and breakfast', price: 189, unit: 'person', category: 'Meetings and events', qty: [10, 80] },
      { name: 'Corporate room rate', description: 'A fixed nightly rate for a firm, breakfast included', price: 129, unit: 'night', category: 'Rooms', qty: [60, 400] },
      { name: 'Wedding package', description: 'Ceremony, wedding breakfast, evening food and a coordinator', price: 95, unit: 'person', category: 'Weddings', qty: [50, 150] },
      { name: 'Private dining', description: 'Three courses in a private room', price: 65, unit: 'person', category: 'Dining', qty: [8, 40] },
      { name: 'Christmas party night', description: 'Three courses, a DJ and a late bar', price: 49, unit: 'person', category: 'Parties', qty: [20, 150] },
    ],
    deal_names: ['{company}: {product}'],
    call_notes: [
      'Looking for a venue for 80 delegates in May; needs two breakout rooms and parking.',
      'Show-round went well. They loved the garden room for the drinks reception.',
      'Asked us to hold two dates while their board decides.',
      'Wants dinner included in the day rate; will book bedrooms for the speakers.',
      'They have seen three venues; we are the favourite but a little over budget.',
      'Final numbers due two weeks before; menu tasting booked for next month.',
      'The agency is pitching three venues to its client; our proposal is due Friday.',
      'They book about 200 room nights a year with us and want the same rate next year.',
    ],
    email_subjects: ['Your enquiry: dates and availability', 'Proposal for your event', 'Holding your dates', 'Contract and deposit invoice', 'Final numbers and menu choices', 'Booking your show-round'],
    next_steps: ['Book a show-round', 'Send the proposal', 'Hold the dates', 'Send contract and deposit invoice', 'Confirm final numbers'],
    competitors: ['Another hotel nearby', 'A city-centre venue', 'A country house venue', 'A cheaper venue', 'Not going ahead'],
    quote_terms: 'A 25% deposit confirms the booking. The balance is due 14 days before the event. Prices exclude VAT.',
    hours: 'Every day, 8am to 10pm',
    pace: 2,
  },
  events: {
    id: 'events',
    label: 'Events and weddings',
    pipeline: 'Events',
    terms: { deal: 'Event', deals: 'Events', company: 'Client', companies: 'Clients', contact: 'Contact', contacts: 'Contacts', value: 'Event value', sector: 'Client type', annual: 'Spend a year', renewal: 'Repeat event' },
    stages: [st('enquiry', 'Enquiry', 10), st('consultation', 'Consultation', 25), st('proposal', 'Proposal sent', 45), st('held', 'Date held', 65), st('contract', 'Contract and retainer', 85), st('won', 'Booked', 100, 'won'), st('lost', 'Lost', 0, 'lost')],
    sources: ['Website enquiry', 'Instagram', 'Wedding fair', 'Venue recommendation', 'Referral', 'Past client', 'Wedding directory'],
    lost_reasons: ['Date not available', 'Over budget', 'Chose another planner', 'Event cancelled', 'Planning it themselves', 'Went quiet'],
    ticket_categories: ['Change of date', 'Guest numbers', 'Add-on request', 'Payments and invoices', 'Supplier question', 'On the day', 'Complaint'],
    renewals: { label: 'Repeat events', on: false },
    fields: [
      { id: 'event_type', label: 'Event type', type: 'select', options: ['Wedding', 'Civil partnership', 'Birthday', 'Anniversary', 'Corporate event', 'Conference', 'Awards dinner', 'Christmas party', 'Summer party', 'Charity gala'], on: 'deal' },
      { id: 'event_date', label: 'Event date', type: 'date', on: 'deal' },
      { id: 'guests', label: 'Guests', type: 'number', on: 'deal' },
      { id: 'venue', label: 'Venue', type: 'text', on: 'deal' },
      { id: 'budget', label: 'Overall budget (£)', type: 'number', on: 'deal' },
      { id: 'role', label: 'Role', type: 'select', options: ['Couple', 'Booker', 'Event organiser', 'Decision maker', 'Venue coordinator', 'Accounts'], on: 'contact' },
    ],
    sectors: ['Corporate', 'Charity', 'Venue', 'Professional services', 'Technology', 'Membership body', 'Education'],
    private: { sectors: ['Wedding', 'Private party'], share: 0.65, titles: { Wedding: 'Wedding client', 'Private party': 'Private client' }, once: ['Wedding', 'Private party'] },
    icp: ['Wedding', 'Corporate', 'Charity', 'Venue'],
    staff: [8, 1500],
    titles: ['Events Manager', 'Head of Events', 'PA to the Managing Director', 'Office Manager', 'Head of Marketing', 'HR Director', 'Fundraising Manager', 'Venue Manager'],
    roles: ['Lead Planner', 'Event Planner', 'Sales Coordinator', 'Event Planner'],
    team: ['Founder and Lead Planner', 'Planning Coordinator', 'Client Experience Manager', 'Marketing Manager'],
    examples: [
      { name: 'Full wedding planning', description: 'From first ideas to the last dance: venue, suppliers, budget and the day', price: 4800, unit: 'one_off', category: 'Weddings', qty: [1, 1] },
      { name: 'Partial planning', description: 'We take over six months out and run the day', price: 2600, unit: 'one_off', category: 'Weddings', qty: [1, 1] },
      { name: 'On-the-day coordination', description: 'The final eight weeks and the day itself, run to the minute', price: 950, unit: 'one_off', category: 'Weddings', qty: [1, 1] },
      { name: 'Private party planning', description: 'Milestone birthdays and anniversaries, planned and run', price: 1800, unit: 'one_off', category: 'Parties', qty: [1, 1] },
      { name: 'Corporate event management', description: 'Venue, suppliers, run sheet and our team on the day', price: 3500, unit: 'project', category: 'Corporate', qty: [1, 1] },
      { name: 'Extra planning hours', description: 'More time for a bigger or more complex event', price: 75, unit: 'hour', category: 'Add-ons', qty: [4, 20] },
    ],
    deal_names: ['{company}: {product}'],
    call_notes: [
      'Engaged at Christmas; looking at a late-summer wedding next year for about 120 guests.',
      'They have the venue booked and need help with everything else; budget around £30,000.',
      'Loved the mood board; asked us to keep the flowers seasonal and the colours soft.',
      'Comparing us with one other planner; the price is close and they want to meet in person.',
      'Asked us to hold the date while they talk the budget through with their parents.',
      'Summer party for 250 staff; the venue is fixed, they want a theme and someone to run the day.',
      'Final numbers are due six weeks before; the seating plan is the sticking point.',
      'Retainer paid; first planning meeting booked for next month.',
    ],
    email_subjects: ['Your wedding enquiry', 'Our planning packages', 'Your proposal and mood board', 'Holding your date', 'Contract and retainer invoice', 'Your planning timeline'],
    next_steps: ['Book the consultation', 'Send the proposal', 'Hold the date', 'Send contract and retainer invoice', 'Book the first planning meeting'],
    competitors: ['Another planner', 'The venue coordinator', 'Planning it themselves', 'A larger agency', 'Not going ahead'],
    quote_terms: 'A 30% retainer secures your date. The balance is due six weeks before the event. Prices exclude VAT.',
    hours: 'Monday to Friday 9am to 6pm, and on event days',
    pace: 1.5,
  },
  realestate: {
    id: 'realestate',
    label: 'Real estate and lettings',
    pipeline: 'Instructions',
    terms: { deal: 'Instruction', deals: 'Instructions', company: 'Client', companies: 'Clients', contact: 'Contact', contacts: 'Contacts', value: 'Fee', sector: 'Client type', annual: 'Fees a year', renewal: 'Tenancy renewal' },
    stages: [st('valuation', 'Valuation booked', 10), st('valued', 'Valuation done', 20), st('instructed', 'Instructed', 35), st('market', 'On the market', 50), st('offer', 'Offer accepted', 70), st('progressing', 'Progressing', 85), st('won', 'Completed', 100, 'won'), st('lost', 'Lost', 0, 'lost')],
    sources: ['Valuation request', 'Portal enquiry', 'Board in the street', 'Referral', 'Past client', 'Leaflet drop'],
    lost_reasons: ['Instructed another agent', 'Fee', 'Valuation too low', 'Decided not to move', 'Sale fell through', 'Withdrawn'],
    ticket_categories: ['Repair request', 'Rent and payments', 'Deposit', 'Safety certificates', 'Viewing request', 'Complaint', 'Moving out'],
    renewals: { label: 'Tenancy renewals', on: true },
    fields: [
      { id: 'instruction', label: 'Instruction', type: 'select', options: ['Sale', 'Let only', 'Fully managed', 'New homes'], on: 'deal' },
      { id: 'property_type', label: 'Property type', type: 'select', options: ['Detached', 'Semi-detached', 'Terraced', 'Flat', 'Bungalow', 'Commercial'], on: 'deal' },
      { id: 'bedrooms', label: 'Bedrooms', type: 'number', on: 'deal' },
      { id: 'price', label: 'Asking price (£)', type: 'number', on: 'deal' },
      { id: 'rent', label: 'Rent a month (£)', type: 'number', on: 'deal' },
      { id: 'fee_pct', label: 'Fee (%)', type: 'number', on: 'deal' },
      { id: 'role', label: 'Client role', type: 'select', options: ['Vendor', 'Landlord', 'Buyer', 'Tenant', 'Developer', 'Agent'], on: 'contact' },
      { id: 'budget', label: 'Budget (£)', type: 'number', on: 'contact' },
      { id: 'position', label: 'Buying position', type: 'select', options: ['First-time buyer', 'Nothing to sell', 'Sold, subject to contract', 'On the market', 'Not yet on the market', 'Investor'], on: 'contact' },
    ],
    sectors: ['Private vendor', 'Private landlord', 'Portfolio landlord', 'Developer', 'Relocation agent', 'Housing association', 'Investor', 'Corporate tenant'],
    private: { sectors: ['Private vendor', 'Private landlord'], share: 0.65, titles: { 'Private vendor': 'Vendor', 'Private landlord': 'Landlord' }, once: ['Private vendor'] },
    staff: [3, 400],
    titles: ['Managing Director', 'Portfolio Manager', 'Land Director', 'Relocation Consultant', 'Head of Lettings', 'Property Manager', 'Asset Manager'],
    roles: ['Senior Negotiator', 'Sales Negotiator', 'Lettings Negotiator', 'Senior Negotiator'],
    team: ['Branch Manager', 'Valuer', 'Property Manager', 'Marketing Manager'],
    examples: [
      { name: 'Sole agency sale', description: 'No sale, no fee: 1.2% of the sale price', price: 3600, unit: 'one_off', category: 'Sales', qty: [1, 1] },
      { name: 'Let only', description: "Marketing, viewings and referencing, for one month's rent", price: 1100, unit: 'one_off', category: 'Lettings', qty: [1, 1] },
      { name: 'Fully managed lettings', description: 'Rent collection, repairs and inspections: 12% of the rent', price: 150, unit: 'month', category: 'Lettings', qty: [12, 12] },
      { name: 'Tenancy renewal', description: 'New agreement, rent review and updated certificates', price: 180, unit: 'one_off', category: 'Lettings', qty: [1, 1] },
      { name: 'New homes marketing', description: 'Launch, show home and plot sales for a development', price: 18000, unit: 'project', category: 'New homes', qty: [1, 1] },
    ],
    deal_names: ['{company}: {product}'],
    call_notes: [
      'Valuation done: three-bed semi in good order. Suggested marketing at £325,000 to £335,000.',
      'Comparing us with two other agents; the fee is the sticking point.',
      'Photos and floor plan booked for Tuesday; live on the portals by Thursday.',
      'Eleven viewings in the first week; two second viewings booked.',
      'Offer of £318,000 from a first-time buyer with a mortgage agreed in principle.',
      "The buyer's survey flagged damp; renegotiating, and the vendor will move £3,000.",
      'Landlord wants full management; asked about inspections and how fast repairs are done.',
      'Chain of three; chasing the solicitors for an exchange date.',
    ],
    email_subjects: ['Your valuation and our fees', 'Terms of business to sign', 'Your home is live', 'Viewing feedback', 'Offer received', 'Update on your sale'],
    next_steps: ['Book the valuation', 'Send valuation and terms', 'Book photos and floor plan', 'Chase viewing feedback', 'Chase the solicitors', 'Agree the completion date'],
    competitors: ['Another local agent', 'An online agent', 'A national chain', 'Selling privately', 'Not moving'],
    quote_terms: 'Our fee is due on completion: no sale, no fee. Fees exclude VAT.',
    hours: 'Monday to Friday 9am to 6pm, Saturday 9am to 4pm',
    pace: 2.5,
  },
  services: {
    id: 'services',
    label: 'Professional services',
    terms: { deal: 'Deal', deals: 'Deals', company: 'Company', companies: 'Companies', contact: 'Contact', contacts: 'Contacts', value: 'Value' },
    stages: [st('new', 'New lead', 5), st('qualified', 'Qualified', 20), st('meeting', 'Meeting', 40), st('proposal', 'Proposal', 60), st('negotiation', 'Negotiation', 80), st('won', 'Won', 100, 'won'), st('lost', 'Lost', 0, 'lost')],
    sources: ['Website enquiry', 'Referral', 'Outbound', 'Repeat customer', 'Event', 'Phone'],
    lost_reasons: ['Price', 'Chose a competitor', 'No decision', 'Timing', 'Not a fit'],
    ticket_categories: ['Booking change', 'Quote question', 'Billing', 'Complaint', 'Aftercare', 'General enquiry'],
    renewals: { label: 'Repeat business', on: false },
    fields: [
      { id: 'urgency', label: 'Urgency', type: 'select', options: ['This month', 'This quarter', 'Later'], on: 'deal' },
      { id: 'role', label: 'Role', type: 'select', options: ['Decision maker', 'Influencer', 'Other'], on: 'contact' },
    ],
    sectors: ['Construction', 'Retail', 'Hospitality', 'Healthcare', 'Manufacturing', 'Property', 'Education', 'Logistics', 'Professional services'],
    staff: [5, 400],
    titles: ['Managing Director', 'Operations Manager', 'Owner', 'Finance Manager', 'Office Manager', 'Head of Procurement'],
    roles: ['Sales Manager', 'Account Manager', 'Business Development', 'Director'],
    examples: [
      { name: 'Standard service', description: 'Our core service, priced per engagement', price: 1500, unit: 'project', category: 'Services', qty: [1, 3] },
      { name: 'Monthly support plan', description: 'Ongoing support each month', price: 350, unit: 'month', category: 'Plans', qty: [6, 12] },
      { name: 'Consultation', description: 'A day with a specialist', price: 750, unit: 'day', category: 'Services', qty: [1, 5] },
    ],
    deal_names: ['{company}: {product}', '{company} project', '{company}: {product}'],
    call_notes: [
      'Initial call: clear need, wants a price this month.',
      'Site visit done; scope agreed in principle.',
      'Comparing us with one other supplier; price is close.',
      'Decision maker on holiday until next week.',
    ],
    email_subjects: ['Your quote', 'Following up', 'Proposal attached', 'Next steps', 'Booking confirmation'],
    next_steps: ['Book meeting', 'Send quote', 'Follow up on quote', 'Agree start date'],
  },
};


export const PRESET_IDS = Object.keys(PRESETS) as PresetId[];

/** A kind of business narrowed to one of its niches: the niche's stages, words and products over the kind's own. */
export function presetFor(preset: PresetId, niche?: string | null): Preset {
  const base = PRESETS[preset];
  const shape = nicheOf(preset, niche)?.shape;
  return shape ? { ...base, ...shape } : base;
}

/** "Events and weddings · Venue styling and decor": the kind of business, and the niche when it is not the kind's first. */
export function presetLabel(preset: PresetId, niche?: string | null): string {
  const n = nicheOf(preset, niche);
  const first = nichesOf(preset)[0];
  return n && first && n.id !== first.id ? `${PRESETS[preset].label} · ${n.label}` : PRESETS[preset]?.label ?? preset;
}

const TEAM: [string, string, string, Member['team'], Member['permission'], string][] = [
  ['Sam', 'Patel', 'Head of Sales', 'Sales', 'admin', '#0e7490'],
  ['Jess', 'Morgan', '', 'Sales', 'sales', '#7c3aed'],
  ['Tom', 'Reid', '', 'Sales', 'sales', '#c2410c'],
  ['Priya', 'Shah', 'Business Development Rep', 'Sales', 'sales', '#15803d'],
  ['Leah', 'Okafor', 'Customer Success Lead', 'Service', 'service', '#be185d'],
  ['Ben', 'Doyle', 'Marketing Manager', 'Marketing', 'marketing', '#4f46e5'],
];

export const LIFECYCLE: Lifecycle[] = ['subscriber', 'lead', 'mql', 'sql', 'opportunity', 'customer', 'evangelist', 'other'];
export const LIFECYCLE_LABELS: Record<Lifecycle, string> = {
  subscriber: 'Subscriber', lead: 'Lead', mql: 'Marketing qualified', sql: 'Sales qualified', opportunity: 'Opportunity', customer: 'Customer', evangelist: 'Advocate', other: 'Other',
};

export const TICKET_STAGES: TicketStage[] = [
  { id: 'new', label: 'New', kind: 'open' },
  { id: 'progress', label: 'In progress', kind: 'open' },
  { id: 'waiting', label: 'Waiting on customer', kind: 'waiting' },
  { id: 'closed', label: 'Closed', kind: 'closed' },
];

export function renewalPipeline(label: string): Pipeline {
  return {
    id: 'renewals',
    label,
    kind: 'renewal',
    stages: [st('due', 'Renewal due', 40), st('engaged', 'In conversation', 60), st('terms', 'Terms sent', 80), st('renewed', 'Renewed', 100, 'won'), st('churned', 'Not renewing', 0, 'lost')],
  };
}

const sameWord = (a: string, b: string) => a.toLowerCase().replace(/s$/, '') === b.toLowerCase().replace(/s$/, '');

/** Ticket categories the website's own policies suggest: a refunds page means refund requests. */
export function policyCategories(profile: Pick<BrandProfile, 'policies'> | null | undefined): string[] {
  const map: Partial<Record<string, string>> = { refunds: 'Refunds', cancellation: 'Cancellations', delivery: 'Delivery', warranty: 'Warranty claims', complaints: 'Complaints', sla: 'Service levels', privacy: 'Data requests' };
  return [...new Set((profile?.policies ?? []).map((p) => map[p.kind]).filter((x): x is string => Boolean(x)))];
}

const presetProps = (p: Preset): Record<ObjectType, PropDef[]> => {
  const out: Record<ObjectType, PropDef[]> = { contacts: [], companies: [], deals: [], tickets: [] };
  for (const f of p.fields) {
    const def: PropDef = { id: f.id, label: f.label, type: f.type, options: f.options ? [...f.options] : undefined, group: 'Custom', custom: true };
    out[f.on === 'deal' ? 'deals' : 'contacts'].push(def);
  }
  return out;
};

export const DEFAULT_AGENTS: AgentSettings = {
  chaser: { on: true, mode: 'suggest', quiet_days: 10 },
  hygiene: { on: true, mode: 'suggest', stuck_days: 30 },
  qualifier: { on: true, mode: 'suggest', assign: 'round_robin' },
  triage: { on: true, mode: 'suggest' },
  renewals: { on: true, mode: 'suggest', days: 90 },
  steward: { on: true, mode: 'suggest' },
  coach: { on: true, mode: 'suggest' },
  logger: { on: true, mode: 'suggest' },
  prep: { on: true, mode: 'suggest' },
  forecaster: { on: true, mode: 'suggest' },
};

/** A middling deal for this business, from its own prices: what targets are set against. */
export function typicalDeal(preset: PresetId, products: Product[]): number {
  if (preset === 'recruitment' && !products.some((x) => x.unit === 'day')) return 14000;
  // An agent's middling deal is a sale fee, not the renewals and add-ons priced around it.
  if (preset === 'realestate') return Math.max(2500, ...products.filter((x) => /sale|sell/i.test(`${x.name} ${x.category ?? ''}`) && x.unit !== 'month').map((x) => x.price));
  const v = products.map((x) => {
    const [lo, hi] = quantityRange(preset, x);
    return lineValue(x, (lo + hi) / 2, x.price);
  }).filter((n) => n > 0).sort((a, b) => a - b);
  return v.length ? v[Math.floor(v.length / 2)] : 10000;
}

/** Two significant figures, so a target reads like one a person set. */
const roundNice = (n: number) => {
  if (n <= 0) return 0;
  const p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
  return Math.round(n / p) * p;
};

/** The configuration a new demo starts from: the preset's, with the business's own products where the site gave them. */
export function defaultConfig(preset: PresetId, products: Product[] | null, me: { name?: string | null } = {}, profile?: BrandProfile | null, niche?: string | null): CrmConfig {
  // The niche asked for, else the one the website showed, else the kind's first.
  const n = nicheOf(preset, niche ?? profile?.niche ?? null);
  const p = presetFor(preset, n?.id);
  const examples: Product[] = p.examples.map((e, i) => ({ id: `p${i + 1}`, name: e.name, description: e.description, price: e.price, unit: e.unit, category: e.category, source: 'example', sku: `SKU-${String(i + 1).padStart(3, '0')}`, active: true }));
  // A quarter's target: the head of sales about two and a half middling deals, a BDR one.
  const typical = typicalDeal(preset, products?.length ? products : examples);
  const own = (i: number) => (p.team ? { 0: p.team[0], 3: p.team[1], 4: p.team[2], 5: p.team[3] }[i] : undefined);
  const team: Member[] = TEAM.map(([f, l, role, teamName, permission, colour], i) => ({
    id: `u${i + 1}`, name: `${f} ${l}`, role: own(i) || role || p.roles[i % p.roles.length], colour, team: teamName, permission,
    quota: teamName === 'Sales' ? roundNice(typical * ([2.5, 1.75, 1.75, 1][i] ?? 0) * (p.pace ?? 1)) : 0,
  }));
  if (me.name && /^[A-Za-z' -]{2,40}$/.test(me.name.trim())) team[0] = { ...team[0], name: me.name.trim().slice(0, 40) };
  const pipelines: Pipeline[] = [{ id: 'sales', label: p.pipeline ?? 'Sales', kind: 'new', stages: p.stages.map((s) => ({ ...s })) }];
  if (p.renewals.on) pipelines.push(renewalPipeline(p.renewals.label));
  const tools = new Set((profile?.tools_seen ?? []).map((t) => t.toLowerCase()));
  return {
    v: 2,
    preset,
    niche: n?.id ?? null,
    currency: 'GBP',
    terms: { ...p.terms },
    pipelines,
    ticket_stages: TICKET_STAGES.map((s) => ({ ...s })),
    lifecycle_labels: { ...LIFECYCLE_LABELS },
    lead_statuses: ['New', 'Attempting to contact', 'Connected', 'Qualified', 'Unqualified', 'Bad timing'],
    sources: [...p.sources],
    lost_reasons: [...p.lost_reasons],
    competitors: [...(p.competitors ?? ['Incumbent provider', 'A cheaper rival', 'A larger rival', 'In-house team', 'Doing nothing'])],
    properties: presetProps(p),
    team,
    teams: ['Sales', 'Service', 'Marketing'],
    me: 'u1',
    products: (products && products.length ? products : examples).map((x, i) => ({ sku: `SKU-${String(i + 1).padStart(3, '0')}`, active: true, ...x })),
    tax_pct: 20,
    quotes: { terms: p.quote_terms ?? 'Payment within 30 days of invoice. Prices exclude VAT.', valid_days: 30, footer: 'Thank you for the opportunity to quote.', max_discount: 15 },
    service: {
      // A complaints page adds Complaints, unless the trade already files a Complaint.
      categories: [...p.ticket_categories, ...policyCategories(profile).filter((c) => !p.ticket_categories.some((x) => sameWord(x, c)))],
      sla: { urgent: { first_hours: 1, resolve_hours: 8 }, high: { first_hours: 4, resolve_hours: 24 }, medium: { first_hours: 8, resolve_hours: 48 }, low: { first_hours: 24, resolve_hours: 120 } },
      hours: p.hours ?? 'Monday to Friday, 9am to 5.30pm',
      csat: true,
    },
    scoring: {
      fit: [
        { id: 'sector', label: 'In a target sector', points: 30, on: true },
        { id: 'size', label: 'Company size in range', points: 20, on: true },
        { id: 'senior', label: 'Senior job title', points: 10, on: true },
        { id: 'referral', label: 'Came from a referral or partner', points: 10, on: true },
      ],
      engagement: [
        { id: 'touches', label: 'Each logged touch, up to 20', points: 3, on: true },
        { id: 'recent7', label: 'Active in the last 7 days', points: 20, on: true },
        { id: 'recent21', label: 'Active in the last 21 days', points: 12, on: true },
        { id: 'replied', label: 'Has replied to us', points: 6, on: true },
        { id: 'form', label: 'Filled in a form', points: 8, on: true },
        { id: 'meeting', label: 'Has a meeting booked', points: 10, on: true },
      ],
      mql: 50,
      sql: 70,
    },
    agents: structuredClone(DEFAULT_AGENTS),
    ai: { on: true, voice: profile?.tone ?? 'plain, warm and confident', tier: 'quick', never_send: true, show_reasons: true },
    brand: { theme: 'site', glass: 'frosted', backdrop: 'mesh', strength: 'balanced', density: 'comfortable', radius: 'round', show_logo: true, accent: null, primary: null, font_heading: null },
    icp: { sectors: [...(p.icp ?? p.sectors.slice(0, 4))], min_staff: p.staff[0], max_staff: Math.round(p.staff[1] * 0.6), titles: p.titles.slice(0, 3) },
    integrations: {
      gmail: true, outlook: false, slack: true, teams: false, zoom: true, calendly: tools.has('calendly'), xero: tools.has('xero'), quickbooks: false,
      stripe: tools.has('stripe'), docusign: false, linkedin: false, zapier: false,
    },
    notifications: { approvals: true, mentions: true, sla: true, deals_won: true, digest: true, workflows: true },
    modules: { service: true, marketing: true, quotes: true, sequences: true, renewals: p.renewals.on },
    volume: 'standard',
    fiscal_start: 4,
  };
}

/**
 * A config from storage or an older demo, made whole: anything missing comes
 * from the preset's defaults, so the app never meets a hole.
 */
export function normaliseConfig(c: Partial<CrmConfig> & { stages?: Stage[] } | null | undefined, fallback: CrmConfig): CrmConfig {
  if (!c || typeof c !== 'object') return fallback;
  const base = c.preset && PRESETS[c.preset] ? defaultConfig(c.preset, null, {}, null, c.niche ?? null) : fallback;
  const out = { ...base, ...c, v: 2 as const };
  // A config from before niches is the kind's first niche, which is what it was built from.
  out.niche = nicheOf(out.preset, c.niche ?? null)?.id ?? null;
  // Phase 1 configs had one list of stages and no pipelines.
  if (!Array.isArray(c.pipelines) || !c.pipelines.length) out.pipelines = c.stages ? [{ id: 'sales', label: 'Sales', kind: 'new', stages: c.stages }] : base.pipelines;
  out.properties = { ...base.properties, ...(c.properties ?? {}) };
  out.agents = { ...base.agents } as AgentSettings;
  for (const k of Object.keys(base.agents) as (keyof AgentSettings)[]) out.agents[k] = { ...base.agents[k], ...((c.agents as Partial<AgentSettings> | undefined)?.[k] ?? {}) } as never;
  out.brand = { ...base.brand, ...(c.brand ?? {}) };
  out.service = { ...base.service, ...(c.service ?? {}), sla: { ...base.service.sla, ...(c.service?.sla ?? {}) } };
  out.scoring = { ...base.scoring, ...(c.scoring ?? {}) };
  out.quotes = { ...base.quotes, ...(c.quotes ?? {}) };
  out.ai = { ...base.ai, ...(c.ai ?? {}), never_send: true };
  out.modules = { ...base.modules, ...(c.modules ?? {}) };
  out.icp = { ...base.icp, ...(c.icp ?? {}) };
  out.integrations = { ...base.integrations, ...(c.integrations ?? {}) };
  out.notifications = { ...base.notifications, ...(c.notifications ?? {}) };
  out.lifecycle_labels = { ...base.lifecycle_labels, ...(c.lifecycle_labels ?? {}) };
  out.team = (c.team ?? base.team).map((m, i) => ({ ...base.team[Math.min(i, base.team.length - 1)], ...m }));
  if (!out.team.some((m) => m.id === out.me)) out.me = out.team[0]?.id ?? 'u1';
  delete (out as { stages?: unknown }).stages;
  return out;
}

/** The example quantities for a product, by name, or a sensible default from its unit. */
export function quantityRange(preset: PresetId, product: Product): [number, number] {
  // A niche's example products have their own quantities: chairs by the guest, tables by the ten.
  const e = [...PRESETS[preset].examples, ...nichesOf(preset).flatMap((n) => n.shape?.examples ?? [])].find((x) => x.name === product.name);
  if (e) return e.qty;
  switch (product.unit) {
    case 'user_month': return [5, 80];
    case 'month': return [6, 12];
    // Days of work on one job (a migration, an office move), not a year of them.
    case 'day': return [2, 15];
    case 'hour': return [10, 120];
    case 'year': return [1, 3];
    case 'night': return [10, 60];
    case 'person': return [12, 120];
    case 'item': return [10, 120];
    // A fixed-fee project or a one-off is bought once in a deal: one migration, not two.
    default: return [1, 1];
  }
}

/** A line's value over a contract: monthly prices count twelve months, per-user prices their seats. */
export function lineValue(product: Pick<Product, 'unit'>, qty: number, price: number, discount = 0): number {
  const net = price * (1 - Math.min(100, Math.max(0, discount)) / 100);
  switch (product.unit) {
    case 'user_month': return qty * net * 12;
    case 'month': return qty * net;
    default: return qty * net;
  }
}

export const UNIT_LABEL: Record<NonNullable<PriceUnit>, string> = {
  month: 'a month', year: 'a year', user_month: 'per user a month', one_off: 'one-off', hour: 'an hour', day: 'a day', project: 'a project', night: 'a night', person: 'per person', item: 'each',
};

export const QTY_LABEL: Record<NonNullable<PriceUnit>, string> = {
  month: 'months', year: 'years', user_month: 'users', one_off: 'qty', hour: 'hours', day: 'days', project: 'qty', night: 'nights', person: 'people', item: 'items',
};
