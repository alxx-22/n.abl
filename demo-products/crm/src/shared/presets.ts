// One preset per kind of business n.abl sells the CRM to (business/PLAN-2026-12.md:
// B2B SaaS, IT services and MSPs, tech recruitment, B2B agencies), and a
// general one for everyone else. A preset is the CRM's vocabulary and shape:
// its stages, words, fields, the sectors its customers are in, and example
// products for a business whose website gives no prices.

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
export function defaultConfig(preset: PresetId, products: Product[] | null, me: { name?: string | null } = {}, profile?: BrandProfile | null): CrmConfig {
  const p = PRESETS[preset];
  const examples: Product[] = p.examples.map((e, i) => ({ id: `p${i + 1}`, name: e.name, description: e.description, price: e.price, unit: e.unit, category: e.category, source: 'example', sku: `SKU-${String(i + 1).padStart(3, '0')}`, active: true }));
  // A quarter's target: the head of sales about two and a half middling deals, a BDR one.
  const typical = typicalDeal(preset, products?.length ? products : examples);
  const team: Member[] = TEAM.map(([f, l, role, teamName, permission, colour], i) => ({
    id: `u${i + 1}`, name: `${f} ${l}`, role: role || p.roles[i % p.roles.length], colour, team: teamName, permission,
    quota: teamName === 'Sales' ? roundNice(typical * ([2.5, 1.75, 1.75, 1][i] ?? 0)) : 0,
  }));
  if (me.name && /^[A-Za-z' -]{2,40}$/.test(me.name.trim())) team[0] = { ...team[0], name: me.name.trim().slice(0, 40) };
  const pipelines: Pipeline[] = [{ id: 'sales', label: preset === 'recruitment' ? 'Roles' : 'Sales', kind: 'new', stages: p.stages.map((s) => ({ ...s })) }];
  if (p.renewals.on) pipelines.push(renewalPipeline(p.renewals.label));
  const tools = new Set((profile?.tools_seen ?? []).map((t) => t.toLowerCase()));
  return {
    v: 2,
    preset,
    currency: 'GBP',
    terms: { ...p.terms },
    pipelines,
    ticket_stages: TICKET_STAGES.map((s) => ({ ...s })),
    lifecycle_labels: { ...LIFECYCLE_LABELS },
    lead_statuses: ['New', 'Attempting to contact', 'Connected', 'Qualified', 'Unqualified', 'Bad timing'],
    sources: [...p.sources],
    lost_reasons: [...p.lost_reasons],
    competitors: ['Incumbent provider', 'A cheaper rival', 'A larger rival', 'In-house team', 'Doing nothing'],
    properties: presetProps(p),
    team,
    teams: ['Sales', 'Service', 'Marketing'],
    me: 'u1',
    products: (products && products.length ? products : examples).map((x, i) => ({ sku: `SKU-${String(i + 1).padStart(3, '0')}`, active: true, ...x })),
    tax_pct: 20,
    quotes: { terms: 'Payment within 30 days of invoice. Prices exclude VAT.', valid_days: 30, footer: 'Thank you for the opportunity to quote.', max_discount: 15 },
    service: {
      categories: [...new Set([...p.ticket_categories, ...policyCategories(profile)])],
      sla: { urgent: { first_hours: 1, resolve_hours: 8 }, high: { first_hours: 4, resolve_hours: 24 }, medium: { first_hours: 8, resolve_hours: 48 }, low: { first_hours: 24, resolve_hours: 120 } },
      hours: 'Monday to Friday, 9am to 5.30pm',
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
    icp: { sectors: p.sectors.slice(0, 4), min_staff: p.staff[0], max_staff: Math.round(p.staff[1] * 0.6), titles: p.titles.slice(0, 3) },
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
  const base = c.preset && PRESETS[c.preset] ? defaultConfig(c.preset, null) : fallback;
  const out = { ...base, ...c, v: 2 as const };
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
  const e = PRESETS[preset].examples.find((x) => x.name === product.name);
  if (e) return e.qty;
  switch (product.unit) {
    case 'user_month': return [5, 80];
    case 'month': return [6, 12];
    case 'day': return [3, 40];
    case 'hour': return [10, 120];
    case 'year': return [1, 3];
    default: return [1, 2];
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
  month: 'a month', year: 'a year', user_month: 'per user a month', one_off: 'one-off', hour: 'an hour', day: 'a day', project: 'a project',
};

export const QTY_LABEL: Record<NonNullable<PriceUnit>, string> = {
  month: 'months', year: 'years', user_month: 'users', one_off: 'qty', hour: 'hours', day: 'days', project: 'qty',
};
