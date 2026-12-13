// One preset per kind of business n.abl sells the CRM to (business/PLAN-2026-12.md:
// B2B SaaS, IT services and MSPs, tech recruitment, B2B agencies), and a
// general one for everyone else. A preset is the CRM's vocabulary and shape:
// its stages, words, fields, the sectors its customers are in, and example
// products for a business whose website gives no prices.

import type { CrmConfig, CustomField, PresetId, PriceUnit, Product, Stage } from './types.ts';

export interface Preset {
  id: PresetId;
  label: string;
  terms: CrmConfig['terms'];
  stages: Stage[];
  sources: string[];
  lost_reasons: string[];
  fields: CustomField[];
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
    deal_names: ['{company}: {product}', '{company} rollout', '{company}: {product} expansion', '{company} pilot'],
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
    deal_names: ['{company}: {product}', '{company} IT contract', '{company}: {product} project', '{company} renewal'],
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

const TEAM_COLOURS = ['#0e7490', '#7c3aed', '#c2410c', '#15803d', '#be185d'];
const TEAM_NAMES = [['Sam', 'Patel'], ['Jess', 'Morgan'], ['Tom', 'Reid'], ['Priya', 'Shah']];

/** The configuration a new demo starts from: the preset's, with the business's own products where the site gave them. */
export function defaultConfig(preset: PresetId, products: Product[] | null, me: { name?: string | null } = {}): CrmConfig {
  const p = PRESETS[preset];
  const team = TEAM_NAMES.map(([f, l], i) => ({ id: `u${i + 1}`, name: `${f} ${l}`, role: p.roles[i % p.roles.length], colour: TEAM_COLOURS[i] }));
  const first = (me.name ?? '').trim().split(/\s+/)[0];
  if (first && /^[A-Za-z' -]{2,40}$/.test(me.name ?? '')) team[0] = { ...team[0], name: me.name!.trim().slice(0, 40), role: 'You' };
  const examples: Product[] = p.examples.map((e, i) => ({ id: `p${i + 1}`, name: e.name, description: e.description, price: e.price, unit: e.unit, category: e.category, source: 'example' }));
  return {
    preset,
    currency: 'GBP',
    terms: { ...p.terms },
    stages: p.stages.map((s) => ({ ...s })),
    sources: [...p.sources],
    lost_reasons: [...p.lost_reasons],
    fields: p.fields.map((f) => ({ ...f, options: f.options ? [...f.options] : undefined })),
    team,
    me: 'u1',
    products: products && products.length ? products : examples,
    agents: {
      chaser: { on: true, quiet_days: 10 },
      hygiene: { on: true, stuck_days: 30 },
      logger: { on: true },
      scorer: { on: true },
      briefing: { on: true },
    },
    brand: { strength: 'balanced', mode: 'auto', show_logo: true, accent: null, primary: null, font_heading: null },
    icp: { sectors: p.sectors.slice(0, 4), min_staff: p.staff[0], max_staff: Math.round(p.staff[1] * 0.6) },
  };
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
export function lineValue(product: Pick<Product, 'unit'>, qty: number, price: number): number {
  switch (product.unit) {
    case 'user_month': return qty * price * 12;
    case 'month': return qty * price;
    default: return qty * price;
  }
}

export const UNIT_LABEL: Record<NonNullable<PriceUnit>, string> = {
  month: 'a month', year: 'a year', user_month: 'per user a month', one_off: 'one-off', hour: 'an hour', day: 'a day', project: 'a project',
};

export const QTY_LABEL: Record<NonNullable<PriceUnit>, string> = {
  month: 'months', year: 'years', user_month: 'users', one_off: 'qty', hour: 'hours', day: 'days', project: 'qty',
};
