// The demo's data, made from the workspace's seed and today's date, so it is
// the same every time a prospect opens it and always current. Every company
// and person is invented: names from lists, web addresses on the reserved
// .example domain, and phone numbers from Ofcom's drama ranges. The deals are
// for the business's own products at its own prices where the website gave
// them. A few deals are left quiet, overdue or stuck on purpose, so the
// agents have real work to show on first open.

import type { Activity, Company, Contact, CrmConfig, Data, Deal, LineItem, Task } from './types.ts';
import { PRESETS, lineValue, quantityRange } from './presets.ts';
import { addDays, day, parseDay, pastWeekday, rng, stamp, weekday, type Rng } from './random.ts';

const FIRST = ['Olivia', 'James', 'Amelia', 'Harry', 'Isla', 'Oliver', 'Ava', 'George', 'Mia', 'Noah', 'Sophie', 'Jack', 'Grace', 'Leo', 'Ella', 'Arthur', 'Freya', 'Oscar', 'Chloe', 'Henry', 'Lily', 'Theo', 'Ruby', 'Alfie', 'Hannah', 'Charlie', 'Zara', 'Ethan', 'Imogen', 'Max', 'Aisha', 'Rory', 'Megan', 'Daniel', 'Niamh', 'Samuel', 'Eleanor', 'Joseph', 'Poppy', 'Callum', 'Anya', 'Marcus', 'Holly', 'Ravi', 'Fiona', 'Kwame', 'Laura', 'Owen'];
const LAST = ['Smith', 'Jones', 'Taylor', 'Brown', 'Williams', 'Wilson', 'Johnson', 'Davies', 'Patel', 'Robinson', 'Wright', 'Thompson', 'Evans', 'Walker', 'White', 'Roberts', 'Green', 'Hall', 'Wood', 'Jackson', 'Clarke', 'Khan', 'Hughes', 'Lewis', 'Harris', 'Edwards', 'Turner', 'Murphy', 'Ahmed', 'Kaur', 'Campbell', 'Kelly', 'Morris', 'Price', 'Bennett', 'Hussain', 'Shaw', 'Chapman', 'Ellis', 'Fraser', 'Okafor', 'Nowak', 'Begum', 'Doyle', 'Fletcher', 'Gray', 'Lloyd', 'Mason'];
const PREFIX = ['Ashdown', 'Bluefen', 'Brackwell', 'Brindle', 'Copperleaf', 'Dunmore', 'Elmstead', 'Fairhaven', 'Fernley', 'Foxley', 'Glenmoor', 'Greywater', 'Halden', 'Harrowgate', 'Hollins', 'Kestrel Vale', 'Larchmont', 'Linden', 'Marlow Reach', 'Millbrook', 'Northvale', 'Oakhurst', 'Pennant', 'Quarrybank', 'Redbank', 'Ridgeway', 'Saltmarsh', 'Selwood', 'Stonebridge', 'Thornbury', 'Tidewell', 'Upton Moor', 'Westcombe', 'Wrenfield', 'Yarrow', 'Cobalt Hill', 'Evergreen Lane', 'Amberley', 'Birchwood', 'Calder', 'Draycott', 'Ember Fields', 'Gorsefield', 'Heronsgate', 'Ivybridge Row', 'Juniper', 'Kingsmead', 'Lowfield'];
const SUFFIX: Record<string, string[]> = {
  Accountancy: ['Accountants', 'Tax Partners', 'Chartered Accountants'],
  Logistics: ['Freight', 'Logistics', 'Distribution'],
  Legal: ['Solicitors', 'Law LLP', 'Legal'],
  Healthcare: ['Health', 'Care Group', 'Clinics'],
  Dental: ['Dental', 'Dental Practice', 'Smile Clinic'],
  Manufacturing: ['Engineering', 'Manufacturing', 'Fabrication'],
  Retail: ['Retail', 'Home', 'Outfitters'],
  Construction: ['Construction', 'Builders', 'Contracting'],
  Education: ['Academy Trust', 'College', 'Learning'],
  'Financial services': ['Wealth', 'Capital', 'Financial Planning'],
  Property: ['Estates', 'Property Group', 'Lettings'],
  Charity: ['Trust', 'Foundation', 'Community Trust'],
  Architecture: ['Architects', 'Design Studio', 'Architecture'],
  Recruitment: ['Recruitment', 'Talent', 'Resourcing'],
  SaaS: ['Software', 'Labs', 'Cloud'],
  Fintech: ['Pay', 'Finance', 'Ledger'],
  'Cyber security': ['Cyber', 'Security', 'Defence'],
  'Data and AI': ['Analytics', 'Data', 'AI'],
  'E-commerce': ['Commerce', 'Store Group', 'Direct'],
  Healthtech: ['Health Tech', 'Medical Systems', 'Care Tech'],
  'IT services': ['IT', 'Technology', 'Systems'],
  Games: ['Games', 'Studios', 'Interactive'],
  'Professional services': ['Consulting', 'Partners', 'Advisory'],
  Energy: ['Energy', 'Renewables', 'Power'],
  Hospitality: ['Hotels', 'Inns', 'Hospitality'],
};
const TOWNS: [string, string][] = [['Nottingham', '0115 496 0'], ['Leeds', '0113 496 0'], ['Manchester', '0161 496 0'], ['London', '020 7946 0'], ['Birmingham', '0121 496 0'], ['Bristol', '0117 496 0'], ['Sheffield', '0114 496 0'], ['Leicester', '0116 496 0'], ['Derby', '0115 496 0'], ['Cardiff', '029 2018 0'], ['Newcastle', '0191 498 0'], ['Glasgow', '0141 496 0'], ['Edinburgh', '0131 496 0'], ['Reading', '0118 496 0'], ['Coventry', '024 7696 0'], ['Stratford-upon-Avon', '0121 496 0']];
const ROLES_HIRED = ['Senior Backend Engineer', 'Data Engineer', 'Product Designer', 'DevOps Engineer', 'Engineering Manager', 'Head of Product', 'Frontend Developer', 'Security Analyst', 'Machine Learning Engineer', 'Solutions Architect', 'QA Lead', 'Platform Engineer'];

const slug = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '');

/** Spread over the open stages, more deals early in the funnel than late. */
function openStageWeights(n: number): number[] {
  return Array.from({ length: n }, (_, i) => n - i * 0.6);
}

function weighted<T>(r: Rng, items: T[], weights: number[]): T {
  const total = weights.reduce((a, b) => a + b, 0);
  let x = r.next() * total;
  for (let i = 0; i < items.length; i++) {
    x -= weights[i];
    if (x <= 0) return items[i];
  }
  return items[items.length - 1];
}

export interface SeedOptions {
  seed: number;
  /** The date the demo treats as today: YYYY-MM-DD. */
  today: string;
}

export function seedData(config: CrmConfig, opts: SeedOptions): Data {
  const r = rng(opts.seed);
  const preset = PRESETS[config.preset];
  const today = opts.today;
  const team = config.team.map((m) => m.id);
  const open = config.stages.filter((s) => s.kind === 'open');
  // The preset's next steps run in pipeline order, so a deal's next step fits the stage it is in.
  const stepFor = (stage: string) => {
    const i = Math.max(0, open.findIndex((x) => x.id === stage));
    return preset.next_steps[Math.min(preset.next_steps.length - 1, Math.round((i * (preset.next_steps.length - 1)) / Math.max(1, open.length - 1)))];
  };
  const won = config.stages.find((s) => s.kind === 'won');
  const lost = config.stages.find((s) => s.kind === 'lost');
  const sectors = preset.sectors;

  // Companies.
  const names = r.shuffle(PREFIX);
  const companies: Company[] = [];
  const usedNames = new Set<string>();
  for (let i = 0; i < 34; i++) {
    const sector = r.pick(sectors);
    let name = `${names[i % names.length]} ${r.pick(SUFFIX[sector] ?? ['Group', 'Ltd', 'Partners'])}`;
    if (usedNames.has(name)) name = `${name} ${i}`;
    usedNames.add(name);
    const [town] = r.pick(TOWNS);
    const [lo, hi] = preset.staff;
    const staff = Math.round(lo + (hi - lo) * r.next() ** 2);
    companies.push({
      id: `c${i + 1}`,
      name,
      domain: `${slug(name)}.example`,
      sector,
      staff,
      town,
      owner: r.pick(team),
      source: r.pick(config.sources),
      created: day(addDays(today, -r.int(20, 400))),
      notes: '',
    });
  }

  // Contacts: one to three at each company.
  const contacts: Contact[] = [];
  const usedPeople = new Set<string>();
  let phoneN = r.int(100, 600);
  for (const c of companies) {
    const n = r.chance(0.35) ? 1 : r.chance(0.6) ? 2 : 3;
    const titles = r.shuffle(preset.titles);
    const townPhone = TOWNS.find(([t]) => t === c.town)?.[1] ?? '0115 496 0';
    for (let k = 0; k < n; k++) {
      let first = r.pick(FIRST);
      let last = r.pick(LAST);
      for (let tries = 0; usedPeople.has(`${first} ${last}`) && tries < 10; tries++) {
        first = r.pick(FIRST);
        last = r.pick(LAST);
      }
      usedPeople.add(`${first} ${last}`);
      phoneN = (phoneN + r.int(7, 41)) % 1000;
      const mobile = r.chance(0.5);
      const custom: Record<string, string | number> = {};
      for (const f of config.fields.filter((x) => x.on === 'contact')) {
        if (f.type === 'select' && f.options) custom[f.id] = k === 0 ? f.options[0] : r.pick(f.options);
        else if (f.type === 'text' && config.preset === 'recruitment') custom[f.id] = r.pick(['Engineering', 'Data', 'Product', 'Security', 'Platform']);
      }
      contacts.push({
        id: `p${contacts.length + 1}`,
        company: c.id,
        first,
        last,
        title: titles[k % titles.length],
        email: `${first.toLowerCase()}.${last.toLowerCase()}@${c.domain}`,
        phone: mobile ? `07700 900${String(phoneN).padStart(3, '0')}` : `${townPhone}${String(phoneN).padStart(3, '0')}`,
        owner: c.owner,
        created: day(addDays(c.created, r.int(0, 30))),
        custom,
      });
    }
  }

  // Deals.
  const deals: Deal[] = [];
  const dealCompanies = r.shuffle(companies);
  const plan: { stage: string; status: 'open' | 'won' | 'lost' }[] = [];
  for (let i = 0; i < 24; i++) plan.push({ stage: weighted(r, open, openStageWeights(open.length)).id, status: 'open' });
  for (let i = 0; i < 9; i++) plan.push({ stage: won?.id ?? open[open.length - 1].id, status: 'won' });
  for (let i = 0; i < 5; i++) plan.push({ stage: lost?.id ?? open[0].id, status: 'lost' });
  const products = config.products.length ? config.products : [];
  plan.forEach((p, i) => {
    const company = dealCompanies[i % dealCompanies.length];
    const people = contacts.filter((x) => x.company === company.id);
    const contact = people[0];
    const items: LineItem[] = [];
    const lines = products.length > 1 && r.chance(0.3) ? 2 : 1;
    const picks = r.shuffle(products).slice(0, lines);
    for (const prod of picks) {
      const [lo, hi] = quantityRange(config.preset, prod);
      const qty = r.int(lo, hi);
      items.push({ product: prod.id, qty, price: prod.price });
    }
    let value = items.reduce((sum, it) => {
      const prod = products.find((x) => x.id === it.product);
      return sum + (prod ? lineValue(prod, it.qty, it.price) : 0);
    }, 0);
    const custom: Record<string, string | number> = {};
    let roleName = '';
    if (config.preset === 'recruitment') {
      roleName = r.pick(ROLES_HIRED);
      const salary = r.int(9, 18) * 5000;
      const pct = r.pick([15, 18, 20, 22, 25]);
      custom.salary = salary;
      custom.fee_pct = pct;
      custom.exclusive = r.pick(['Contingent', 'Contingent', 'Exclusive', 'Retained']);
      if (!items.length || products.find((x) => x.id === items[0].product)?.unit !== 'day') value = Math.round((salary * pct) / 100);
    }
    for (const f of config.fields.filter((x) => x.on === 'deal' && custom[x.id] === undefined)) {
      if (f.type === 'number') custom[f.id] = items[0]?.qty ?? r.int(5, 50);
      else if (f.type === 'select' && f.options) custom[f.id] = r.pick(f.options);
      else if (f.type === 'date') custom[f.id] = day(addDays(today, r.int(30, 240)));
    }
    if (!value) value = r.int(4, 60) * 500;
    value = Math.round(value);
    const product = products.find((x) => x.id === items[0]?.product);
    const name = r.pick(preset.deal_names)
      .replace('{company}', company.name.replace(/ (Ltd|LLP|Group)$/, ''))
      .replace('{product}', product?.name ?? 'new contract')
      .replace('{role}', roleName || 'new role')
      .replace('{n}', String(r.int(2, 3)));
    // How long it has been running, and when it closes.
    let created: string, close: string, stageSince: string;
    if (p.status === 'open') {
      created = day(addDays(today, -r.int(8, 110)));
      close = day(addDays(today, r.int(6, 95)));
      stageSince = day(addDays(today, -r.int(1, 25)));
    } else {
      const closedAgo = r.int(3, 175);
      close = day(addDays(today, -closedAgo));
      created = day(addDays(close, -r.int(20, 90)));
      stageSince = close;
    }
    deals.push({
      id: `d${i + 1}`,
      name: name.slice(0, 80),
      company: company.id,
      contact: contact?.id ?? '',
      owner: company.owner,
      stage: p.stage,
      value,
      close,
      created,
      stage_since: stageSince < created ? created : stageSince,
      source: company.source,
      next_step: p.status === 'open' ? stepFor(p.stage) : '',
      next_date: p.status === 'open' ? day(weekday(addDays(today, r.int(1, 12)))) : null,
      lost_reason: p.status === 'lost' ? r.pick(config.lost_reasons) : null,
      items,
      custom,
    });
  });

  // Set pieces for the agents: deals gone quiet, a close date that has slipped, one stuck in its stage, one with no next step.
  const openDeals = deals.filter((d) => open.some((s) => s.id === d.stage));
  const quiet = new Set(openDeals.slice(0, 5).map((d) => d.id));
  const slipped = openDeals[5];
  if (slipped) slipped.close = day(addDays(today, -r.int(3, 12)));
  const stuck = openDeals[6];
  if (stuck) stuck.stage_since = day(addDays(today, -r.int(38, 60)));
  const noStep = openDeals[7];
  if (noStep) {
    noStep.next_step = '';
    noStep.next_date = null;
  }
  // Two big ones near the end, so the forecast has something to hang on.
  for (const d of openDeals.filter((x) => open.findIndex((s) => s.id === x.stage) >= open.length - 2).slice(0, 2)) d.value = Math.round(d.value * 1.8);

  // Activities: each deal's history, newest last.
  const activities: Activity[] = [];
  const add = (a: Omit<Activity, 'id'>) => activities.push({ ...a, id: `a${activities.length + 1}` });
  for (const d of deals) {
    const contact = contacts.find((x) => x.id === d.contact);
    const company = companies.find((x) => x.id === d.company)!;
    const isOpen = open.some((s) => s.id === d.stage);
    const end = isOpen ? (quiet.has(d.id) ? day(addDays(today, -r.int(12, 26))) : day(addDays(today, -r.int(1, 6)))) : d.close;
    const span = Math.max(3, Math.round((parseDay(end).getTime() - parseDay(d.created).getTime()) / 86400000));
    const n = r.int(3, 7);
    for (let k = 0; k < n; k++) {
      const when = pastWeekday(addDays(d.created, Math.round((span * (k + 1)) / n)));
      if (day(when) >= today) continue;
      const at = stamp(when, r.int(8, 17), r.pick([0, 10, 15, 30, 40, 45]));
      const kind = k === 0 ? 'email' : r.pick(['call', 'email', 'email', 'meeting', 'note'] as const);
      const who = contact ? `${contact.first} ${contact.last}` : company.name;
      if (kind === 'call') {
        add({ kind, at, by: d.owner, company: company.id, contact: contact?.id ?? null, deal: d.id, subject: `Call with ${who}`, body: r.pick(preset.call_notes), direction: r.chance(0.7) ? 'out' : 'in', minutes: r.int(6, 42) });
      } else if (kind === 'email') {
        const inbound = r.chance(0.4);
        add({ kind, at, by: d.owner, company: company.id, contact: contact?.id ?? null, deal: d.id, subject: inbound ? `Re: ${r.pick(preset.email_subjects)}` : r.pick(preset.email_subjects), body: inbound ? `Reply from ${contact?.first ?? 'them'}: thanks, we'll look at this this week.` : `Sent to ${who}.`, direction: inbound ? 'in' : 'out' });
      } else if (kind === 'meeting') {
        add({ kind, at, by: d.owner, company: company.id, contact: contact?.id ?? null, deal: d.id, subject: `Meeting: ${r.pick(preset.next_steps).toLowerCase()}`, body: r.pick(preset.call_notes), minutes: r.pick([30, 45, 60]) });
      } else {
        add({ kind, at, by: d.owner, company: company.id, contact: contact?.id ?? null, deal: d.id, subject: 'Note', body: r.pick(preset.call_notes) });
      }
    }
    // The agent logs some of the calls and moves deals on, as the real product does.
    if (isOpen && !quiet.has(d.id) && r.chance(0.45)) {
      const when = pastWeekday(addDays(today, -r.int(1, 4)));
      add({ kind: 'agent', at: stamp(when, r.int(9, 17), r.pick([5, 20, 35, 50])), by: 'agent:logger', company: company.id, contact: contact?.id ?? null, deal: d.id, subject: 'Logged a call from the calendar and set the next step', body: `${r.pick(preset.call_notes)} Next step: ${d.next_step || 'to agree'}.` });
    }
    if (!isOpen) {
      add({ kind: 'stage', at: stamp(parseDay(d.close), 16, 30), by: d.owner, company: company.id, contact: contact?.id ?? null, deal: d.id, subject: d.stage === won?.id ? `Marked ${won.label.toLowerCase()}` : `Marked ${lost?.label.toLowerCase() ?? 'lost'}${d.lost_reason ? `: ${d.lost_reason.toLowerCase()}` : ''}`, body: '' });
    }
  }
  activities.sort((a, b) => a.at.localeCompare(b.at));
  activities.forEach((a, i) => (a.id = `a${i + 1}`));

  // Tasks: a few overdue, a few today, the rest this fortnight; some done.
  const tasks: Task[] = [];
  const me = config.me;
  for (let i = 0; i < 16; i++) {
    const d = openDeals[(i * 3) % Math.max(1, openDeals.length)];
    if (!d) break;
    const offset = i < 3 ? -r.int(1, 4) : i < 7 ? 0 : r.int(1, 14);
    const owner = i % 3 === 0 ? me : d.owner;
    tasks.push({
      id: `t${i + 1}`,
      title: d.next_step ? `${d.next_step}: ${companies.find((c) => c.id === d.company)?.name}` : `Follow up with ${companies.find((c) => c.id === d.company)?.name}`,
      // Overdue ones stay overdue and today's stay today, even when the demo is opened at a weekend.
      due: offset < 0 ? day(pastWeekday(addDays(today, offset))) : offset === 0 ? today : day(weekday(addDays(today, offset))),
      done: i >= 13,
      owner,
      deal: d.id,
      contact: d.contact || null,
      by_agent: i % 5 === 2 ? 'logger' : null,
    });
  }

  return { companies, contacts, deals, activities, tasks, approvals: [] };
}
