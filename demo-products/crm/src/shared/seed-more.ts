// The rest of the demo's world, around the core CRM: the help desk and its
// knowledge base (written from the business's own FAQs and policies where
// the website had them), the shared inbox, campaigns, forms, sequences,
// quotes, workflows, saved lists, dashboards, goals and the agents' log.

import { CAMPAIGNS, INBOX, SEQUENCES, fill, type SequenceIdea, type TicketIdea } from './content.ts';
import { aOrAn, lostStage, wonStage } from './objects.ts';
import { typicalDeal } from './presets.ts';
import { addDays, day, daysBetween, parseDay, stamp } from './random.ts';
import { ago, dayAgo, dayAhead, firstName, formTwoName, newPerson, slug, weighted, type Build } from './seed-kit.ts';
import { buysOnce, personalEmail } from './sectors.ts';
import type { Article, Company, Conversation, Dashboard, Enrollment, FormDef, ListDef, Log, Message, PolicyKind, Quote, ReportSpec, Sequence, Ticket, Workflow } from './types.ts';

/** A stamp moved on by some minutes. */
export function shift(at: string, minutes: number): string {
  const d = new Date(`${at.slice(0, 16)}:00`);
  d.setMinutes(d.getMinutes() + minutes);
  return `${day(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Whether this client could have written it: a firm's question comes from a firm, a landlord's from a landlord. */
export function fits(idea: { from?: 'firm' | 'private'; senders?: string[] }, c: Company | null): boolean {
  if (idea.senders && !(c && idea.senders.includes(c.sector))) return false;
  return !idea.from || (idea.from === 'private' ? !c || Boolean(c.private) : Boolean(c && !c.private));
}

const POLICY_TICKETS: Partial<Record<PolicyKind, TicketIdea>> = {
  refunds: { subject: 'Refund request', category: 'Refunds', priority: 'medium', body: 'We paid for the year in advance but need to stop at the end of this month. Are we due a refund?' },
  cancellation: { subject: 'Notice to cancel', category: 'Cancellations', priority: 'medium', body: 'We would like to give notice on our contract. What is the notice period, and who do I send it to?' },
  sla: { subject: 'Slow reply on our last ticket', category: 'Service levels', priority: 'medium', body: 'Our last ticket took two days to get a reply. What response time should we expect?' },
  delivery: { subject: 'Where is our order?', category: 'Delivery', priority: 'high', body: 'Our order was due yesterday and has not arrived. Can you tell us where it is?' },
  complaints: { subject: 'Formal complaint', category: 'Complaints', priority: 'high', body: 'I would like to make a formal complaint about how our last request was handled. What is the process?' },
  warranty: { subject: 'Warranty claim', category: 'Warranty claims', priority: 'medium', body: 'Something you supplied six months ago has failed. Is it covered by the warranty?' },
};

const FIRST_REPLIES = [
  "Thanks for flagging this. I'm looking into it now and will update you within the hour.",
  "Thanks for getting in touch. I've picked this up and will come back to you today.",
  'Sorry about this. I have passed it to the right person and they are on it now.',
];
const WAITING = [
  'Could you send a screenshot of what you see, and tell us roughly when it started?',
  'To check this I need the invoice number. Could you send it over?',
  'Could you confirm which of your team this affects?',
];
const CLOSING = [
  "That's sorted now. I'll close this ticket, but reply here if it comes back.",
  'Done. It was a setting on our side; it should not happen again. Closing this for now.',
  'All fixed. Thanks for your patience. Closing the ticket, but just reply if you need anything else.',
];

export function seedService(b: Build) {
  const { r, config, data } = b;
  const cats = new Set(config.service.categories);
  // A trade words a policy's ticket its own way: a hotel guest asks for money back after cancelling, not a year's fees.
  const own = b.pack.policy_tickets ?? {};
  const policyIdeas = [...new Set((b.profile?.policies ?? []).map((p) => p.kind))]
    .map((kind) => (kind in own ? own[kind] : POLICY_TICKETS[kind]))
    .filter((x): x is TicketIdea => Boolean(x) && cats.has(x!.category));
  const ideas = [...b.pack.tickets, ...policyIdeas];
  const customers = data.companies.filter((c) => c.type === 'customer');
  // An estate agent hears from the landlords it manages for, not from a vendor whose sale finished last year.
  const askers = b.pack.ongoing ? customers.filter((c) => !buysOnce(b, c)) : customers;
  const lead = b.service[0];
  const tickets: Ticket[] = [];
  const raised = new Map<string, number>();
  const total = b.n(34);
  const waiting = b.pack.waiting ?? WAITING;
  for (let i = 0; i < total && askers.length; i++) {
    // The next idea one of these clients could have raised: no rent question from a developer.
    let idea = ideas[(i * 7 + 3) % ideas.length];
    let pool = askers.filter((c) => fits(idea, c));
    for (let k = 1; !pool.length && k < ideas.length; k++) {
      idea = ideas[(i * 7 + 3 + k) % ideas.length];
      pool = askers.filter((c) => fits(idea, c));
    }
    // Spread across the clients who could ask, so a few accounts do not raise every ticket.
    const from = pool.length ? pool : askers;
    const start = (i * 5 + 1) % from.length;
    let company = from[start];
    for (let k = 1; k < from.length; k++) {
      const c = from[(start + k) % from.length];
      if ((raised.get(c.id) ?? 0) < (raised.get(company.id) ?? 0)) company = c;
    }
    raised.set(company.id, (raised.get(company.id) ?? 0) + 1);
    const people = data.contacts.filter((x) => x.company === company.id);
    const contact = people[i % Math.max(1, people.length)];
    const daysAgo = i < 9 ? (i < 3 ? 0 : r.int(1, 2)) : i < 15 ? r.int(3, 7) : r.int(8, 75);
    const created = daysAgo === 0 ? stamp(parseDay(b.today), r.int(7, 9), r.pick([5, 20, 40])) : ago(b, daysAgo);
    const sla = config.service.sla[idea.priority];
    const stage = daysAgo === 0 ? 'new' : daysAgo <= 2 ? r.pick(['new', 'progress']) : daysAgo <= 7 ? r.pick(['progress', 'waiting']) : r.chance(0.92) ? 'closed' : 'waiting';
    const owner = stage === 'new' && i % 2 === 0 ? null : r.chance(0.75) ? lead : company.owner;
    const messages: Message[] = [{ id: 'm1', at: created, from: 'them', by: contact?.id ?? company.id, body: idea.body }];
    let first: string | null = null;
    let closed: string | null = null;
    if (stage !== 'new' || i % 3 === 1) {
      const breach = i % 9 === 5;
      first = shift(created, breach ? sla.first_hours * 60 + r.int(30, 300) : r.int(8, Math.max(10, Math.round(sla.first_hours * 60 * 0.7))));
      messages.push({ id: 'm2', at: first, from: 'us', by: owner ?? lead, body: r.pick(FIRST_REPLIES) });
      if (r.chance(0.2)) messages.push({ id: 'm3', at: shift(first, 12), from: 'note', by: owner ?? lead, body: `Checked with ${firstName(b, company.owner ?? b.me)}: ${company.tier === 'A' ? `${company.name} is a key account` : "they're a steady customer"}, so let's keep them posted.` });
      if (stage === 'waiting') messages.push({ id: 'm4', at: shift(first, r.int(30, 200)), from: 'us', by: owner ?? lead, body: r.pick(waiting) });
      if (stage === 'closed') {
        closed = shift(first, r.int(60, 48 * 60));
        messages.push({ id: 'm5', at: closed, from: 'us', by: owner ?? lead, body: r.pick(CLOSING) });
      }
    }
    tickets.push({
      id: '', number: 0, subject: idea.subject, company: company.id, contact: contact?.id ?? null, owner, stage,
      priority: idea.priority,
      // The newest few arrive uncategorised: the triage agent's job.
      category: i < 3 ? '' : idea.category,
      channel: weighted(r, ['email', 'chat', 'phone', 'portal', 'form'] as const, [5, 2, 2, 1, 1]),
      created, updated: messages[messages.length - 1].at, first_response: first, closed,
      sla_due: shift(created, sla.first_hours * 60),
      csat: stage === 'closed' && config.service.csat && r.chance(0.6) ? weighted(r, [5, 4, 3, 2], [6, 3, 1, 0.5]) : null,
      messages, tags: [], custom: {},
    });
  }
  tickets.sort((x, y) => x.created.localeCompare(y.created)).forEach((t, i) => { t.id = `k${i + 1}`; t.number = 1001 + i; });
  data.tickets.push(...tickets);
  for (const t of tickets.filter((x) => x.stage === 'waiting').slice(0, 2)) {
    data.tasks.push({ id: b.next('t'), title: `Chase a reply on ticket #${t.number}`, due: dayAhead(b, r.int(0, 2)), done: false, owner: t.owner ?? lead, kind: 'email', priority: 'medium', deal: null, contact: t.contact, company: t.company, ticket: t.id, by_agent: null });
  }

  // The shared inbox: enquiries, questions their policies answer, a partner, a piece of spam.
  const product = [...config.products].sort((x, y) => y.price - x.price)[0]?.name ?? 'our service';
  const main = config.pipelines[0];
  const onMarket = data.deals.find((d) => d.pipeline === main.id && d.stage === 'market' && d.custom.instruction === 'Sale' && !/^Plot /.test(d.name));
  const vars = { product, sector: (config.icp.sectors[0] ?? 'growing').toLowerCase(), partner: b.pack.partner, business: b.business, address: onMarket?.name.replace(/ \((managed|to let)\)$/, '') ?? '12 Larkspur Avenue' };
  const inbox = b.pack.inbox ?? INBOX;
  // Who writes each message: a firm, a person, or either. Without a hint, the business's usual client.
  const mostlyPrivate = (b.preset.private?.share ?? 0) > 0.5;
  const companyOf = (id: string | null) => (id ? data.companies.find((x) => x.id === id) ?? null : null);
  const inbound = data.contacts.filter((x) => x.form && x.form !== 'f3' && daysBetween(x.created, b.today) <= 10);
  const linked = new Set<string>();
  const wrote = new Set<string>();
  const count = Math.max(8, Math.min(inbox.length, b.n(12)));
  for (let i = 0; i < count; i++) {
    const idea = inbox[i];
    let contact = null as string | null;
    let company = null as string | null;
    let name: string;
    let email: string;
    const pool = askers.filter((c) => fits(idea, c));
    const known = idea.kind === 'sales' ? inbound.find((x) => !linked.has(x.id) && fits(idea, companyOf(x.company))) : undefined;
    if ((idea.kind === 'support' || idea.kind === 'billing') && (pool.length || askers.length)) {
      const from = pool.length ? pool : askers;
      // A different client for each question, while there are enough to go round.
      const start = (i * 3) % from.length;
      const c = [...from.slice(start), ...from.slice(0, start)].find((x) => !wrote.has(x.id)) ?? from[start];
      wrote.add(c.id);
      const p = data.contacts.find((x) => x.company === c.id)!;
      [contact, company, name, email] = [p.id, c.id, `${p.first} ${p.last}`, p.email];
    } else if (known) {
      linked.add(known.id);
      [contact, company, name, email] = [known.id, known.company, `${known.first} ${known.last}`, known.email];
    } else {
      const p = newPerson(b);
      name = `${p.first} ${p.last}`;
      const personal = idea.from === 'private' || (!idea.from && idea.kind !== 'partner' && idea.kind !== 'vendor' && mostlyPrivate);
      email = personal ? personalEmail(b, p) : `${p.first}@${slug(p.last)}-${r.pick(['consulting', 'group', 'studio', 'partners'])}.example`.toLowerCase();
    }
    const created = i < 4 ? stamp(parseDay(b.today), r.int(7, 9), r.pick([2, 14, 37, 51])) : ago(b, r.int(1, 5));
    const status: Conversation['status'] = i >= 10 ? 'closed' : i === 7 ? 'snoozed' : 'open';
    const messages: Message[] = [{ id: 'm1', at: created, from: 'them', by: contact ?? `ext:${email}`, body: `${fill(idea.body, vars)}\n\n${name.split(' ')[0]}` }];
    const owner = idea.kind === 'support' || idea.kind === 'billing' ? lead : idea.kind === 'sales' ? (i % 3 === 0 ? null : r.pick(b.sales)) : idea.kind === 'partner' ? b.me : null;
    if (status === 'closed' || i % 4 === 3) messages.push({ id: 'm2', at: shift(created, r.int(15, 180)), from: 'us', by: owner ?? b.me, body: `Hi ${name.split(' ')[0]},\n\nThanks for your message. ${idea.kind === 'billing' ? "I've updated that for you." : "I'll come back to you with the details shortly."}\n\n${firstName(b, owner ?? b.me)}` });
    data.conversations.push({
      id: b.next('v'), channel: idea.channel, subject: fill(idea.subject, vars), name, email, contact, company, owner, status, created,
      updated: messages[messages.length - 1].at, read: i % 2 === 1 || i >= 8, messages, ticket: null, deal: null,
      form: idea.channel === 'form' ? (data.contacts.find((x) => x.id === contact)?.form ?? 'f1') : null,
    });
  }

  // The knowledge base: their FAQs and policies first, then the preset's how-to articles.
  const add = (a: Omit<Article, 'id' | 'views' | 'helpful' | 'updated'>) => data.articles.push({ ...a, id: b.next('r'), views: r.int(40, 1800), helpful: r.int(62, 96), updated: dayAgo(b, r.int(3, 200)) });
  for (const f of (b.profile?.faqs ?? []).slice(0, 8)) add({ title: f.q, body: f.a, category: 'FAQs', status: 'published', source: 'website', url: b.profile?.url ?? null });
  for (const p of (b.profile?.policies ?? []).filter((x) => x.summary).slice(0, 6)) add({ title: p.title, body: `${p.summary}\n\nThe full policy is on our website.`, category: 'Policies', status: 'published', source: 'website', url: p.url });
  for (const a of b.pack.articles) add({ ...a, status: 'published', source: 'example', url: null });
}

// ── Marketing and sales engagement ──────────────────────────────────────

/**
 * The seeded sequence that does a job: new leads, open deals, customers or lost deals. A niche's pack need not have all
 * four, so people are enrolled, and workflows enrol, by job; a job with no sequence enrols nobody.
 */
function sequenceFor(b: Build, job: SequenceIdea['for']): Sequence | undefined {
  const i = (b.pack.sequences ?? SEQUENCES).findIndex((s) => s.for === job);
  return i < 0 ? undefined : b.data.sequences.find((s) => s.id === `s${i + 1}`);
}

export function seedGrowth(b: Build) {
  const { r, config, data } = b;
  const product = [...config.products].sort((x, y) => y.price - x.price)[0]?.name ?? 'our service';
  const plan: [string, number, number, number][] = [['done', -110, -80, 2500], ['live', -45, 30, 6000], ['live', -60, 60, 1500], ['live', -300, 65, 600], ['planned', 21, 23, 8000]];
  (b.pack.campaigns ?? CAMPAIGNS).forEach((c, i) => {
    const [status, s, e, budget] = plan[i];
    const start = day(addDays(b.today, s));
    const end = day(addDays(b.today, e));
    const done = status === 'done' ? 1 : status === 'live' ? Math.min(1, daysBetween(start, b.today) / Math.max(1, daysBetween(start, end))) : 0;
    const reach = status === 'planned' ? 0 : r.int(900, 12000);
    data.campaigns.push({
      id: `g${i + 1}`, name: fill(c.name, { webinar: b.pack.webinar, product }), status: status as 'done' | 'live' | 'planned', channels: c.channels, start, end, budget,
      spend: Math.round(budget * done * (0.85 + r.next() * 0.15)), owner: b.marketing[0], goal: c.goal, audience: c.audience, reach, clicks: Math.round((reach * r.int(2, 9)) / 100),
    });
  });

  const mostlyPrivate = (b.preset.private?.share ?? 0) > 0.5;
  const sectorForm = b.pack.form;
  const forms: FormDef[] = [
    { id: 'f1', name: 'Contact us', creates: 'conversation', views: r.int(1200, 3400), live: true, created: dayAgo(b, 400), campaign: null, thank_you: 'Thanks, we will be in touch within one working day.', fields: [
      { id: 'name', label: 'Your name', type: 'text', required: true }, { id: 'email', label: b.preset.private ? 'Email' : 'Work email', type: 'email', required: true }, { id: 'phone', label: 'Phone', type: 'phone', required: false },
      // Most of an estate agent's clients are people, so there is no company to ask for; a hotel asks, but not of a couple.
      ...(mostlyPrivate ? [] : [{ id: 'company', label: b.preset.private ? 'Company, if any' : 'Company', type: 'text' as const, required: false }]), { id: 'message', label: 'How can we help?', type: 'textarea', required: true },
    ] },
    sectorForm ? { id: 'f2', name: sectorForm.name, creates: 'contact', views: r.int(600, 1800), live: true, created: dayAgo(b, 200), campaign: 'g2', thank_you: sectorForm.thank_you, fields: sectorForm.fields.map((f) => ({ ...f, ...(f.options ? { options: [...f.options] } : {}) })) }
    : { id: 'f2', name: formTwoName(config.preset, config.niche), creates: 'contact', views: r.int(600, 1800), live: true, created: dayAgo(b, 200), campaign: 'g2', thank_you: 'Thanks. Someone from the team will call you to arrange a time.', fields: [
      { id: 'name', label: 'Your name', type: 'text', required: true }, { id: 'email', label: 'Work email', type: 'email', required: true }, { id: 'company', label: 'Company', type: 'text', required: true },
      { id: 'size', label: 'Company size', type: 'select', required: true, options: ['1 to 10', '11 to 50', '51 to 200', '201 to 500', 'More than 500'] }, { id: 'message', label: 'What are you looking for?', type: 'textarea', required: false },
    ] },
    { id: 'f3', name: 'Newsletter sign-up', creates: 'contact', views: r.int(2000, 6000), live: true, created: dayAgo(b, 300), campaign: 'g4', thank_you: 'You are on the list. The next issue lands at the start of the month.', fields: [
      { id: 'first', label: 'First name', type: 'text', required: false }, { id: 'email', label: 'Email', type: 'email', required: true },
    ] },
  ];
  data.forms.push(...forms);

  // Sequences, with business words filled in and each contact's own left as tokens.
  const fixed = { business: b.business, product, sector: (config.icp.sectors[0] ?? 'growing').toLowerCase() };
  const owners: Record<SequenceIdea['for'], string> = { leads: b.sales[3] ?? b.me, deals: b.me, customers: b.service[0] ?? b.me, lost: b.me };
  const ideas = b.pack.sequences ?? SEQUENCES;
  const seqs: Sequence[] = ideas.map((s, i) => ({
    id: `s${i + 1}`, name: s.name, goal: s.goal, owner: owners[s.for], on: true, created: dayAgo(b, r.int(60, 300)), ai: false,
    steps: s.steps.map((x, k) => ({ ...x, id: `s${i + 1}-${k + 1}`, subject: fill(x.subject, fixed), body: fill(x.body, fixed) })),
  }));
  data.sequences.push(...seqs);
  const seqFor = (job: SequenceIdea['for']) => sequenceFor(b, job);
  const main = config.pipelines[0];
  const open = main.stages.filter((s) => s.kind === 'open');
  const enrol = (seq: Sequence | undefined, contact: string, status: Enrollment['status'], startedAgo: number) => {
    if (!seq) return;
    const step = status === 'finished' ? seq.steps.length : status === 'active' ? Math.min(seq.steps.length - 1, Math.max(1, Math.round(startedAgo / 3))) : r.int(1, seq.steps.length - 1);
    const opened = r.int(Math.min(1, step), step);
    const e: Enrollment = { id: b.next('e'), sequence: seq.id, contact, step, status, started: dayAgo(b, startedAgo), updated: dayAgo(b, Math.max(1, Math.min(startedAgo, r.int(1, 5)))), opened, clicked: r.int(0, opened), by: seq.owner };
    data.enrollments.push(e);
    const sent = seq.steps[Math.max(0, step - 1)];
    const p = data.contacts.find((x) => x.id === contact);
    if (sent?.kind === 'email' && p) data.activities.push({ id: b.next('a'), kind: 'sequence', at: ago(b, daysBetween(e.updated, b.today) || 1), by: seq.owner, company: p.company, contact, deal: null, subject: fill(sent.subject, { first: p.first }), body: `Step ${step} of "${seq.name}".`, direction: 'out', opened: opened > 0 });
  };
  const leads = data.contacts.filter((x) => (x.lifecycle === 'lead' || x.lifecycle === 'mql') && daysBetween(x.created, b.today) <= 30).slice(0, b.n(14));
  leads.forEach((p, i) => {
    const startedAgo = Math.max(1, daysBetween(p.created, b.today));
    enrol(seqFor('leads'), p.id, startedAgo <= 3 ? 'active' : weighted(r, ['active', 'replied', 'booked', 'finished', 'unenrolled'] as const, [3, 2, 1.5, 1, 0.5]), startedAgo + (i % 2));
  });
  const late = data.deals.filter((d) => d.pipeline === main.id && open.findIndex((s) => s.id === d.stage) >= Math.floor(open.length / 2));
  late.slice(0, b.n(6)).forEach((d) => d.contact && enrol(seqFor('deals'), d.contact, r.chance(0.7) ? 'active' : 'replied', r.int(2, 12)));
  const renewing = data.companies.filter((c) => c.type === 'customer' && c.renewal && daysBetween(b.today, c.renewal) <= 90);
  renewing.slice(0, b.n(5)).forEach((c) => {
    const p = data.contacts.find((x) => x.company === c.id);
    if (p) enrol(seqFor('customers'), p.id, r.chance(0.7) ? 'active' : 'booked', r.int(2, 14));
  });
  const lost = lostStage(config, main.id);
  data.deals.filter((d) => d.stage === lost?.id && daysBetween(d.close, b.today) > 45).slice(0, b.n(6)).forEach((d) => d.contact && enrol(seqFor('lost'), d.contact, weighted(r, ['active', 'finished', 'unenrolled'] as const, [3, 1, 1]), r.int(3, 20)));

  // Quotes on deals far enough along, and on recent wins.
  const won = wonStage(config, main.id);
  const year = b.today.slice(0, 4);
  const quoted = [
    ...data.deals.filter((d) => d.pipeline === main.id && (open.find((s) => s.id === d.stage)?.probability ?? 0) >= 45).slice(0, b.n(7)),
    ...data.deals.filter((d) => d.stage === won?.id && daysBetween(d.close, b.today) <= 120).slice(0, b.n(4)),
  ];
  quoted.forEach((d, i) => {
    const isWon = d.stage === won?.id;
    const created = isWon ? day(addDays(d.close, -r.int(5, 20))) : dayAgo(b, i === 0 ? 40 : r.int(1, 20));
    const status: Quote['status'] = isWon ? 'accepted' : i === 0 ? 'expired' : weighted(r, ['sent', 'viewed', 'draft'] as const, [2, 2, 1]);
    const items = d.items.length ? d.items.map((x) => ({ ...x })) : [{ product: config.products[0]?.id ?? '', qty: 1, price: d.value }];
    data.quotes.push({ id: b.next('q'), number: `Q-${year}-${1001 + i}`, deal: d.id, contact: d.contact || null, owner: d.owner, title: d.name, status, created, expires: day(addDays(created, config.quotes.valid_days)), items, discount_pct: r.pick([0, 0, 5, 10]), tax_pct: config.tax_pct, terms: config.quotes.terms, notes: '' });
    if (status !== 'draft') data.activities.push({ id: b.next('a'), kind: 'quote', at: stamp(parseDay(created), r.int(9, 16), 30), by: d.owner, company: d.company, contact: d.contact || null, deal: d.id, subject: `Quote Q-${year}-${1001 + i} sent`, body: '', direction: 'out' });
    const seen = day(addDays(created, 1)) >= b.today ? dayAgo(b, 1) : day(addDays(created, 1));
    if (status === 'viewed' || status === 'accepted') data.activities.push({ id: b.next('a'), kind: 'quote', at: stamp(parseDay(seen), 8, 45), by: d.contact || d.owner, company: d.company, contact: d.contact || null, deal: d.id, subject: status === 'accepted' ? `Quote Q-${year}-${1001 + i} accepted` : `Quote Q-${year}-${1001 + i} viewed`, body: '', direction: 'in' });
  });
}

// ── Automation, lists, dashboards, goals, the log ───────────────────────

export function seedAutomation(b: Build) {
  const { r, config, data } = b;
  const main = config.pipelines[0];
  const won = wonStage(config, main.id);
  const lost = lostStage(config, main.id);
  const renewals = config.pipelines.find((p) => p.kind === 'renewal' && p.id !== main.id);
  const lead = b.service[0];
  const hand = b.pack.handover;
  const sector = Boolean(b.preset.private);
  const wf = (w: Omit<Workflow, 'created' | 'ai'>): Workflow => ({ ...w, created: dayAgo(b, r.int(40, 300)), ai: false });
  const step = (id: string, kind: Workflow['steps'][number]['kind'], more: Partial<Workflow['steps'][number]> = {}) => ({ id, kind, ...more });
  const seqFor = (job: SequenceIdea['for']) => sequenceFor(b, job);
  const enrolIn = (id: string, job: SequenceIdea['for']) => { const seq = seqFor(job); return seq ? [step(id, 'enrol', { target: seq.id })] : []; };
  data.workflows.push(
    wf({ id: 'w1', name: 'Route new inbound leads', description: 'Every new enquiry gets an owner, a call within the hour and the follow-up sequence.', object: 'contacts', trigger: { kind: 'created' }, on: true, runs: r.int(110, 260), last_run: ago(b, 1),
      steps: [step('w1-1', 'assign', { target: 'round_robin' }), step('w1-2', 'set_property', { prop: 'lead_status', value: 'New' }), step('w1-3', 'create_task', { text: 'Call {name} within the hour', days: 0 }), ...enrolIn('w1-4', 'leads')] }),
    hand
      ? wf({ id: 'w2', name: hand.name, description: hand.description, object: 'deals', trigger: { kind: 'stage_is', key: won?.id, pipeline: main.id }, on: true, runs: r.int(30, 80), last_run: ago(b, r.int(2, 9)),
        steps: [step('w2-1', 'create_task', { text: hand.task, days: 2 }), ...(hand.ticket ? [step('w2-2', 'create_ticket', { text: hand.ticket })] : []), step('w2-3', 'notify', { text: `${won?.label ?? 'Won'}: {name}` })] })
      : wf({ id: 'w2', name: 'Won: hand over to delivery', description: 'A won deal books the kick-off and opens an onboarding ticket for the service team.', object: 'deals', trigger: { kind: 'stage_is', key: won?.id, pipeline: main.id }, on: true, runs: r.int(30, 80), last_run: ago(b, r.int(2, 9)),
        steps: [step('w2-1', 'create_task', { text: 'Book the kick-off call for {name}', days: 2 }), step('w2-2', 'create_ticket', { text: 'Onboarding: {name}' }), step('w2-3', 'notify', { text: 'Won: {name}' })] }),
    wf({ id: 'w3', name: 'Chase quiet deals', description: 'Two weeks with nothing logged: a task for the owner and a fresh-angle draft to approve.', object: 'deals', trigger: { kind: 'no_activity', value: 14 }, on: true, runs: r.int(60, 140), last_run: ago(b, 1),
      steps: [step('w3-1', 'create_task', { text: 'Re-engage {name}', days: 1 }), step('w3-2', 'draft_email', { text: 'A new angle for {company}' })] }),
    wf({ id: 'w4', name: 'Urgent tickets to the service lead', description: 'Urgent tickets skip the queue.', object: 'tickets', trigger: { kind: 'property_is', key: 'priority', value: 'urgent' }, on: true, runs: r.int(8, 40), last_run: ago(b, r.int(1, 6)),
      steps: [step('w4-1', 'assign', { target: lead }), step('w4-2', 'notify', { text: 'Urgent ticket: {name}' })] }),
    ...(renewals ? [wf({ id: 'w5', name: 'Renewal coming up', description: 'Ninety days out: a renewal deal, a value summary to prepare and the renewal sequence.', object: 'companies', trigger: { kind: 'renewal_within', value: 90 }, on: true, runs: r.int(20, 60), last_run: ago(b, r.int(1, 8)),
      steps: [step('w5-1', 'create_deal', { target: renewals.id, text: '{name}: renewal' }), step('w5-2', 'create_task', { text: b.pack.renewal_task ?? 'Prepare a value summary for {name}', days: 3 }), ...enrolIn('w5-3', 'customers')] })] : []),
    wf({ id: 'w6', name: 'Hot lead alert', description: 'A score over 70 makes a lead sales-qualified and tells the owner.', object: 'contacts', trigger: { kind: 'score_above', value: 70 }, on: true, runs: r.int(30, 90), last_run: ago(b, r.int(1, 4)),
      steps: [step('w6-1', 'set_property', { prop: 'lifecycle', value: 'sql' }), step('w6-2', 'notify', { text: 'Hot lead: {name}' })] }),
    ...(seqFor('lost') ? [wf({ id: 'w7', name: 'Lost deals: try again in six months', description: 'Waits six months after a loss, then starts the win-back sequence.', object: 'deals', trigger: { kind: 'stage_is', key: lost?.id, pipeline: main.id }, on: false, runs: r.int(10, 30), last_run: ago(b, r.int(20, 60)),
      steps: [step('w7-1', 'wait', { days: 180 }), ...enrolIn('w7-2', 'lost')] })] : []),
    wf({ id: 'w8', name: `"${b.pack.form?.name ?? formTwoName(config.preset, config.niche)}" form`, description: `Referrals go to you; everyone else round the team. Each gets a new ${config.terms.deal.toLowerCase()} to work.`, object: 'contacts', trigger: { kind: 'form_submitted', key: 'f2' }, on: true, runs: r.int(40, 120), last_run: ago(b, r.int(1, 3)),
      // Most of these people have no company, so the deal is named after them.
      steps: [step('w8-1', 'branch', { prop: 'source', value: 'Referral', yes: [step('w8-1y', 'assign', { target: b.me })], no: [step('w8-1n', 'assign', { target: 'round_robin' })] }), step('w8-2', 'create_deal', { target: main.id, text: b.pack.form?.deal ?? (sector ? '{name}: new enquiry' : '{company}: new enquiry') })] }),
  );

  const list = (l: Omit<ListDef, 'created' | 'owner'>): ListDef => ({ ...l, created: dayAgo(b, r.int(10, 120)), owner: b.me });
  // "Big" is relative: a £30,000 deal is ordinary for a software firm and rare for a lettings agent.
  const big = sector ? Math.max(1000, Math.round((typicalDeal(config.preset, config.products) * 2) / 1000) * 1000) : 30000;
  data.lists.push(
    list({ id: 'l1', name: 'Hot leads', object: 'contacts', filters: [{ prop: 'score', op: 'gt', value: 69 }, { prop: 'lifecycle', op: 'is_not', value: 'customer' }], pinned: true }),
    list({ id: 'l2', name: 'New leads without an owner', object: 'contacts', filters: [{ prop: 'owner', op: 'empty' }], pinned: true }),
    list({ id: 'l3', name: 'Customers renewing in 90 days', object: 'companies', filters: [{ prop: 'type', op: 'is', value: 'customer' }, { prop: 'renewal', op: 'next_days', value: 90 }], pinned: true }),
    list({ id: 'l4', name: `Big open ${config.terms.deals.toLowerCase()}`, object: 'deals', filters: [{ prop: 'status', op: 'is', value: 'open' }, { prop: 'value', op: 'gt', value: big }], pinned: true }),
    list({ id: 'l5', name: 'Open urgent tickets', object: 'tickets', filters: [{ prop: 'priority', op: 'is', value: 'urgent' }, { prop: 'status', op: 'is', value: 'open' }], pinned: true }),
    list({ id: 'l6', name: 'Advocates', object: 'contacts', filters: [{ prop: 'lifecycle', op: 'is', value: 'evangelist' }], pinned: false }),
  );

  const rep = (s: ReportSpec, size: 1 | 2 | 3 = 1, id = '') => ({ id: id || `${s.source}-${s.group}-${s.chart}-${size}`, report: s, size });
  const dashboards: Dashboard[] = [
    { id: 'b1', name: 'Sales overview', owner: b.me, created: dayAgo(b, 90), widgets: [
      rep({ title: 'Open pipeline', source: 'deals', measure: 'sum', field: 'value', group: 'none', filter: { status: 'open', pipeline: main.id }, chart: 'number' }, 1, 'k-open'),
      rep({ title: 'Won in the last 90 days', source: 'deals', measure: 'sum', field: 'value', group: 'none', filter: { status: 'won', range: '90d' }, chart: 'number' }, 1, 'k-won'),
      rep({ title: 'Deals won in the last 90 days', source: 'deals', measure: 'count', group: 'none', filter: { status: 'won', range: '90d' }, chart: 'number' }, 1, 'k-count'),
      rep({ title: 'Revenue won by month', source: 'deals', measure: 'sum', field: 'value', group: 'month', filter: { status: 'won', range: '12m' }, chart: 'column' }, 2, 'won-month'),
      rep({ title: 'Won by owner, last 90 days', source: 'deals', measure: 'sum', field: 'value', group: 'owner', filter: { status: 'won', range: '90d' }, chart: 'bar' }, 1, 'won-owner'),
      rep({ title: 'Open pipeline by stage', source: 'deals', measure: 'sum', field: 'value', group: 'stage', filter: { status: 'open', pipeline: main.id }, chart: 'funnel' }, 2, 'stage-funnel'),
      rep({ title: 'Activity in the last 30 days', source: 'activities', measure: 'count', group: 'kind', filter: { range: '30d' }, chart: 'bar' }, 1, 'acts'),
      rep({ title: 'Where won revenue comes from', source: 'deals', measure: 'sum', field: 'value', group: 'source', filter: { status: 'won', range: '12m' }, chart: 'bar' }, 1, 'sources'),
      rep({ title: 'Why we lose', source: 'deals', measure: 'count', group: 'lost_reason', filter: { status: 'lost', range: '12m' }, chart: 'bar' }, 1, 'lost'),
      rep({ title: 'Open deals by forecast category', source: 'deals', measure: 'sum', field: 'value', group: 'forecast', filter: { status: 'open' }, chart: 'bar' }, 1, 'forecast'),
    ] },
    { id: 'b2', name: 'Service', owner: lead, created: dayAgo(b, 60), widgets: [
      rep({ title: 'Open tickets', source: 'tickets', measure: 'count', group: 'none', filter: { status: 'open' }, chart: 'number' }, 1, 's-open'),
      rep({ title: 'Average satisfaction (out of 5)', source: 'tickets', measure: 'avg', field: 'csat', group: 'none', filter: { range: '90d' }, chart: 'number' }, 1, 's-csat'),
      rep({ title: 'Tickets in the last 90 days', source: 'tickets', measure: 'count', group: 'none', filter: { range: '90d' }, chart: 'number' }, 1, 's-count'),
      rep({ title: 'Tickets opened by week', source: 'tickets', measure: 'count', group: 'week', filter: { range: '90d' }, chart: 'line' }, 2, 's-week'),
      rep({ title: 'Open tickets by priority', source: 'tickets', measure: 'count', group: 'priority', filter: { status: 'open' }, chart: 'bar' }, 1, 's-prio'),
      rep({ title: 'Tickets by category, last 90 days', source: 'tickets', measure: 'count', group: 'category', filter: { range: '90d' }, chart: 'bar' }, 2, 's-cat'),
      rep({ title: 'Tickets by channel', source: 'tickets', measure: 'count', group: 'channel', filter: { range: '90d' }, chart: 'bar' }, 1, 's-chan'),
    ] },
    { id: 'b3', name: 'Marketing', owner: b.marketing[0], created: dayAgo(b, 45), widgets: [
      rep({ title: 'New contacts in the last 30 days', source: 'contacts', measure: 'count', group: 'none', filter: { range: '30d' }, chart: 'number' }, 1, 'm-new'),
      rep({ title: 'Contacts by lifecycle stage', source: 'contacts', measure: 'count', group: 'lifecycle', chart: 'funnel' }, 2, 'm-life'),
      rep({ title: 'New contacts by week', source: 'contacts', measure: 'count', group: 'week', filter: { range: '90d' }, chart: 'line' }, 2, 'm-week'),
      rep({ title: 'Contacts by source', source: 'contacts', measure: 'count', group: 'source', chart: 'bar' }, 1, 'm-source'),
      rep({ title: 'Won revenue by campaign', source: 'deals', measure: 'sum', field: 'value', group: 'campaign', filter: { status: 'won', range: '12m' }, chart: 'bar' }, 3, 'm-camp'),
    ] },
  ];
  data.dashboards.push(...dashboards);

  for (const m of config.team.filter((x) => x.team === 'Sales')) {
    data.goals.push({ id: b.next('o'), member: m.id, metric: 'revenue', period: 'quarter', target: m.quota || 60000 });
    data.goals.push({ id: b.next('o'), member: m.id, metric: 'calls', period: 'month', target: /development|bdr|sdr/i.test(m.role) ? 120 : 60 });
    data.goals.push({ id: b.next('o'), member: m.id, metric: 'meetings', period: 'month', target: /development|bdr|sdr/i.test(m.role) ? 20 : 12 });
  }

  // What the agents and workflows did this past week, for their activity feeds.
  const logs: Omit<Log, 'id'>[] = [];
  const people = data.contacts.filter((x) => x.owner && (x.lifecycle === 'lead' || x.lifecycle === 'mql')).slice(0, 5);
  for (const p of people) logs.push({ at: ago(b, r.int(1, 6)), actor: 'agent:qualifier', action: 'Assigned a new lead', object: 'contacts', record: p.id, detail: `Gave ${p.first} ${p.last} to ${config.team.find((m) => m.id === p.owner)?.name ?? 'the team'} and scored them for fit.` });
  for (const t of data.tickets.filter((x) => x.category && x.created.slice(0, 10) < b.today).slice(-6)) logs.push({ at: shift(t.created, 2), actor: 'agent:triage', action: 'Sorted a ticket', object: 'tickets', record: t.id, detail: `Ticket #${t.number}: ${t.category}, ${t.priority} priority.` });
  for (const a of data.activities.filter((x) => x.by === 'agent:logger').slice(-6)) logs.push({ at: a.at, actor: 'agent:logger', action: 'Logged a call', object: 'deals', record: a.deal, detail: a.subject });
  logs.push({ at: ago(b, 2), actor: 'agent:steward', action: 'Tidied records', object: 'contacts', record: null, detail: `Put ${r.int(8, 19)} phone numbers into one format and filled in ${r.int(3, 9)} missing towns from web addresses.` });
  logs.push({ at: ago(b, r.int(1, 3)), actor: 'agent:forecaster', action: 'Wrote the weekly forecast', object: null, record: null, detail: 'Summarised what moved, what slipped and what is at risk for the Monday pipeline meeting.' });
  for (const d of data.deals.filter((x) => x.stage === won?.id).slice(-3)) logs.push({ at: stamp(parseDay(d.close), 16, 35), actor: 'workflow:w2', action: 'Ran', object: 'deals', record: d.id, detail: `${hand?.log ?? 'Booked the kick-off task and opened an onboarding ticket for'} ${d.name}.` });
  for (const p of data.contacts.filter((x) => x.form === 'f2').slice(-3)) logs.push({ at: stamp(parseDay(p.created), 12, 5), actor: 'workflow:w8', action: 'Ran', object: 'contacts', record: p.id, detail: `Assigned ${p.first} ${p.last} and opened ${aOrAn(config.terms.deal)} ${config.terms.deal.toLowerCase()} from the form.` });
  logs.sort((x, y) => x.at.localeCompare(y.at)).forEach((l) => data.logs.push({ ...l, id: b.next('x') }));
}
