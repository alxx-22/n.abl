// The demo's data, made from the workspace's seed and today's date, so it is
// the same every time a prospect opens it and always current. The deals are
// for the business's own products at its own prices where the website gave
// them. Some records are left quiet, overdue, stuck, duplicated or missing
// details on purpose, so the agents have real work to show on first open.
// This file makes the core CRM; seed-more.ts the help desk, inbox,
// marketing and automation around it.

import { MEETING_TITLES } from './content.ts';
import { lostStage, wonStage } from './objects.ts';
import { lineValue, QTY_LABEL, quantityRange, typicalDeal } from './presets.ts';
import { addDays, currentQuarter, day, daysBetween, parseDay, pastWeekday, rng, stamp } from './random.ts';
import {
  BUYER_ROLES, NOTES, PREFIX, REPLIES, ROLES_HIRED, SUFFIX, TOWNS, ago, ahead, dayAgo, dayAhead, firstName, formTwoName, makeBuild, newPerson, newPhone, slug, spread, weighted,
  type Build,
} from './seed-kit.ts';
import { seedAutomation, seedGrowth, seedService } from './seed-more.ts';
import { SECTORS, buysOnce, mailbox, personalEmail, privateClient, type Person } from './sectors.ts';
import type { Activity, BrandProfile, Company, Contact, CrmConfig, Data, Deal, LineItem, Meeting, Product, Stage, Task } from './types.ts';

export interface SeedOptions {
  seed: number;
  /** The date the demo treats as today: YYYY-MM-DD. */
  today: string;
  profile?: BrandProfile | null;
}

export function seedData(config: CrmConfig, opts: SeedOptions): Data {
  const b = makeBuild(rng(opts.seed), config, opts.today, opts.profile ?? null);
  seedCompanies(b);
  seedDeals(b);
  seedHistory(b);
  seedMeetings(b);
  seedTasks(b);
  seedService(b);
  seedGrowth(b);
  SECTORS[config.preset]?.after?.(b);
  seedAutomation(b);
  const d = b.data;
  d.activities.sort((x, y) => x.at.localeCompare(y.at));
  d.activities.forEach((a, i) => (a.id = `a${i + 1}`));
  d.tasks.sort((x, y) => x.due.localeCompare(y.due));
  return d;
}

const RECURRING = new Set(['user_month', 'month', 'year']);

/** What a customer of this size pays a year for the business's recurring products. */
function annualValue(b: Build, staff: number): number {
  const recurring = b.config.products.filter((p) => RECURRING.has(p.unit ?? ''));
  if (!recurring.length) return 0;
  const prod = recurring[Math.min(recurring.length - 1, b.r.int(0, recurring.length - 1))];
  const [lo, hi] = quantityRange(b.config.preset, prod);
  const qty = prod.unit === 'user_month' ? Math.max(lo, Math.min(hi * 2, Math.round(staff * (0.6 + b.r.next() * 0.4)))) : prod.unit === 'month' ? 12 : 1;
  return Math.round(lineValue(prod, qty, prod.price));
}

// ── Companies and people ────────────────────────────────────────────────

function seedCompanies(b: Build) {
  const { r, config, preset, data } = b;
  const names = r.shuffle(PREFIX);
  const used = new Set<string>();
  const sector = SECTORS[config.preset];
  // A busier business (a hotel, an agent) has more, smaller clients.
  const total = b.n(56 * (1 + ((preset.pace ?? 1) - 1) / 3));
  const priv = preset.private;
  const firms = preset.sectors.filter((x) => !priv?.sectors.includes(x));
  const icpFirms = config.icp.sectors.filter((x) => !priv?.sectors.includes(x));
  const peopleOf = new Map<string, Person[]>();
  const nCustomers = Math.round(total * 0.3);
  const nPartners = Math.max(1, Math.round(total * 0.05));
  const nChurned = Math.max(1, Math.round(total * 0.04));
  const recurring = config.products.some((p) => RECURRING.has(p.unit ?? ''));
  // Customers renew when the products recur or there is a renewals pipeline: a hotel's corporate rates, a landlord's tenancies.
  const renewing = recurring || config.pipelines.some((p) => p.kind === 'renewal');
  let nameAt = 0;
  const companyName = (sector: string) => {
    let name = `${names[nameAt++ % names.length]} ${r.pick(SUFFIX[sector] ?? ['Group', 'Partners'])}`;
    for (let i = 2; used.has(name); i++) name = `${name.replace(/ \d+$/, '')} ${i}`;
    used.add(name);
    return name;
  };

  const make = (type: Company['type'], i: number, opts: { recent?: boolean; small?: boolean } = {}): Company => {
    // Some clients are people: a couple getting married, a family selling their home.
    const isPrivate = Boolean(priv) && r.chance(priv!.share);
    const kind = isPrivate ? r.pick(priv!.sectors) : r.chance(0.6) ? r.pick(icpFirms.length ? icpFirms : firms) : r.pick(firms.length ? firms : preset.sectors);
    const who = isPrivate ? privateClient(b, kind) : null;
    const name = who ? who.name : companyName(kind);
    const [town] = r.pick(TOWNS);
    const [lo, hi] = preset.staff;
    const staff = isPrivate ? 0 : opts.small ? r.int(lo, Math.max(lo + 5, Math.round(lo * 3))) : Math.round(lo + (hi - lo) * r.next() ** 2);
    const nps = type === 'customer' ? weighted(r, [10, 9, 8, 7, 6, 5, 3], [3, 4, 4, 2, 1, 1, 0.6]) : null;
    const once = isPrivate && priv!.once.includes(kind);
    const renewal = type === 'customer' && renewing && !once
      ? dayAhead(b, i % 3 === 0 ? r.int(8, 88) : r.int(95, 360))
      : null;
    const id = b.next('c');
    if (who) peopleOf.set(id, who.people);
    const c: Company = {
      id,
      name,
      domain: isPrivate ? '' : `${slug(name)}.example`,
      sector: kind,
      staff,
      town,
      phone: newPhone(b, town, isPrivate),
      owner: r.pick(b.sales),
      source: r.pick(config.sources),
      created: opts.recent ? dayAgo(b, r.int(1, 9)) : dayAgo(b, type === 'customer' ? r.int(200, 900) : r.int(14, 400)),
      notes: '',
      lifecycle: type === 'customer' ? (nps !== null && nps >= 9 && r.chance(0.4) ? 'evangelist' : 'customer') : type === 'prospect' ? 'lead' : 'other',
      type,
      tier: staff >= 200 ? 'A' : staff >= 60 ? 'B' : 'C',
      arr: type === 'customer' && !sector ? annualValue(b, staff) : 0,
      renewal,
      nps,
      tags: [type === 'customer' && staff >= 200 ? 'Key account' : '', type === 'partner' ? 'Partner' : '', r.chance(0.08) ? 'Expo 2026' : ''].filter(Boolean),
      custom: {},
      ...(isPrivate ? { private: true } : {}),
    };
    if (sector && type === 'customer') c.arr = sector.arr(b, c);
    return c;
  };

  for (let i = 0; i < total; i++) {
    const type: Company['type'] = i < nCustomers ? 'customer' : i < nCustomers + nPartners ? 'partner' : i < nCustomers + nPartners + nChurned ? 'churned' : 'prospect';
    data.companies.push(make(type, i));
  }

  const addContact = (c: Company, k: number, more: Partial<Contact> = {}, who?: Person): Contact => {
    const { first, last } = who ?? newPerson(b);
    const titles = preset.titles;
    const custom: Contact['custom'] = sector ? sector.contact(b, c, k) : {};
    if (!sector) for (const f of config.properties.contacts) {
      if (f.type === 'select' && f.options?.length) custom[f.id] = k === 0 ? f.options[0] : r.pick(f.options);
      else if (f.type === 'text' && config.preset === 'recruitment') custom[f.id] = r.pick(preset.hires?.teams ?? ['Engineering', 'Data', 'Product', 'Security', 'Platform']);
    }
    const joined = day(addDays(c.created, r.int(0, 20)));
    const contact: Contact = {
      id: b.next('p'),
      company: c.id,
      first,
      last,
      title: c.private ? (priv?.titles[c.sector] ?? '') : titles[(k + Number(c.id.slice(1))) % titles.length],
      email: c.private ? personalEmail(b, { first, last }) : `${first}.${last}@${c.domain}`.toLowerCase().replace(/'/g, ''),
      phone: newPhone(b, c.town, c.private ? true : undefined),
      owner: c.owner,
      created: joined >= b.today ? c.created : joined,
      lifecycle: c.type === 'customer' ? (c.lifecycle === 'evangelist' && k === 0 ? 'evangelist' : 'customer') : c.type === 'prospect' ? 'lead' : 'other',
      lead_status: c.type === 'prospect' ? weighted(r, config.lead_statuses, [1, 2, 2, 1, 0.6, 0.6]) : null,
      source: c.source,
      form: null,
      campaign: null,
      opt_in: r.chance(0.72),
      tags: [],
      custom,
      ...more,
    };
    // Real data has gaps: a few contacts without a job title or a phone number.
    if (!more.title && r.chance(0.07)) contact.title = '';
    if (!more.phone && r.chance(0.08)) contact.phone = '';
    data.contacts.push(contact);
    return contact;
  };

  for (const c of [...data.companies]) {
    const who = peopleOf.get(c.id);
    if (who) {
      who.forEach((p, k) => addContact(c, k, {}, p));
      continue;
    }
    const count = c.type === 'customer' ? r.int(2, 4) : c.type === 'prospect' ? (r.chance(0.4) ? 1 : r.chance(0.6) ? 2 : 3) : r.int(1, 2);
    for (let k = 0; k < count; k++) addContact(c, k);
  }

  // New inbound leads from the website this week: small firms, one person each, some not yet given an owner.
  const inbound = b.n(7);
  for (let i = 0; i < inbound; i++) {
    const c = make('prospect', i, { recent: true, small: true });
    c.owner = i % 2 === 0 ? null : r.pick(b.sales);
    c.source = config.sources[0];
    data.companies.push(c);
    const who = peopleOf.get(c.id);
    const lifecycle = i % 3 === 0 ? 'mql' : 'lead';
    addContact(c, 0, { lifecycle, lead_status: 'New', source: config.sources[0], form: i % 3 === 2 ? 'f1' : 'f2', created: c.created, owner: c.owner, campaign: i % 4 === 1 ? 'g2' : null }, who?.[0]);
    if (who?.[1]) addContact(c, 1, { lifecycle, lead_status: 'New', source: config.sources[0], created: c.created, owner: c.owner }, who[1]);
  }

  // Newsletter subscribers: not ready to talk yet. Where clients are people, they sign up as themselves.
  const prospects = data.companies.filter((c) => c.type === 'prospect' && !c.private);
  for (let i = 0; i < b.n(6); i++) {
    if (priv || !prospects.length) {
      const p = newPerson(b);
      data.contacts.push({ id: b.next('p'), company: null, first: p.first, last: p.last, title: '', email: personalEmail(b, p), phone: '', owner: null, created: dayAgo(b, r.int(2, 60)), lifecycle: 'subscriber', lead_status: null, source: 'Newsletter', form: 'f3', campaign: 'g4', opt_in: true, tags: [], custom: {} });
      continue;
    }
    const c = prospects[(i * 5) % prospects.length];
    addContact(c, 3, { lifecycle: 'subscriber', lead_status: null, source: 'Newsletter', form: 'f3', opt_in: true, created: dayAgo(b, r.int(2, 60)), campaign: 'g4' });
  }

  // Two people entered twice (a trade show list and a business card), for the data steward to find.
  const twins = data.contacts.filter((x) => x.lifecycle === 'lead' && x.company && !x.form).slice(2, 4);
  for (const t of twins) {
    const company = data.companies.find((c) => c.id === t.company)!;
    data.contacts.push({ ...t, id: b.next('p'), email: `${t.first[0]}.${t.last}@${company.domain || mailbox(b)}`.toLowerCase().replace(/'/g, ''), phone: '', title: '', owner: null, created: dayAgo(b, r.int(3, 20)), source: 'Event', lead_status: 'New', tags: ['Expo 2026'], custom: {} });
  }
}

// ── Deals ───────────────────────────────────────────────────────────────

function itemsFor(b: Build, staff: number, recurringOnly = false): LineItem[] {
  const products = b.config.products.filter((p) => p.active !== false && (!recurringOnly || RECURRING.has(p.unit ?? '')));
  const pool = products.length ? products : b.config.products;
  if (!pool.length) return [];
  const lines = pool.length > 1 && b.r.chance(0.32) ? 2 : 1;
  return b.r.shuffle(pool).slice(0, lines).map((prod: Product) => {
    const [lo, hi] = quantityRange(b.config.preset, prod);
    const qty = prod.unit === 'user_month' ? Math.max(lo, Math.min(hi, Math.round(staff * (0.5 + b.r.next() * 0.5)))) : b.r.int(lo, hi);
    return { product: prod.id, qty, price: prod.price };
  });
}

const itemsValue = (b: Build, items: LineItem[]) => Math.round(items.reduce((sum, it) => {
  const prod = b.config.products.find((x) => x.id === it.product);
  return sum + (prod ? lineValue(prod, it.qty, it.price, it.discount) : 0);
}, 0));

function seedDeals(b: Build) {
  const { r, config, preset, data } = b;
  const main = config.pipelines[0];
  const open = main.stages.filter((s) => s.kind === 'open');
  const won = wonStage(config, main.id) ?? open[open.length - 1];
  const lost = lostStage(config, main.id) ?? open[0];
  const stepFor = (stage: string) => {
    const i = Math.max(0, open.findIndex((x) => x.id === stage));
    return preset.next_steps[Math.min(preset.next_steps.length - 1, Math.round((i * (preset.next_steps.length - 1)) / Math.max(1, open.length - 1)))];
  };
  const established = data.companies.filter((c) => c.type === 'prospect' && daysBetween(c.created, b.today) > 12);
  const customers = data.companies.filter((c) => c.type === 'customer');
  const people = (companyId: string) => data.contacts.filter((x) => x.company === companyId && x.lifecycle !== 'subscriber');
  const sector = SECTORS[config.preset];
  const pace = preset.pace ?? 1;
  // Priority by size: fixed lines for B2B; for a hotel or an agent, against their own middling deal.
  const typical = typicalDeal(config.preset, config.products);
  const [high, medium] = sector ? [typical * 2.5, typical * 0.9] : [40000, 15000];

  const make = (company: Company, stage: Stage, pipeline: string, type: Deal['type'], when: { close: string; created: string; since: string }): Deal => {
    const team = people(company.id);
    const contact = team[0];
    const buyers = team.slice(0, 1 + (r.chance(0.55) ? r.int(1, 2) : 0)).map((x, i) => ({ id: x.id, role: company.private ? 'Decision maker' : i === 0 ? r.pick(['Champion', 'Decision maker']) : r.pick(BUYER_ROLES.slice(1)) }));
    // A hotel's booking or an agent's instruction is shaped by the sector: guests and dates, an address and a fee.
    const shape = sector?.deal(b, company, type, when.close, stage.kind === 'open');
    let items = shape ? shape.items : type === 'renewal' ? itemsFor(b, company.staff, true) : itemsFor(b, company.staff);
    let value = shape ? shape.value : itemsValue(b, items);
    const custom: Deal['custom'] = shape ? { ...shape.custom } : {};
    let roleName = '';
    if (config.preset === 'recruitment') {
      // The niche's roles and salary band: an executive search fills boards, a contract desk fills day-rate roles.
      const hires = preset.hires;
      roleName = r.pick(hires?.roles ?? ROLES_HIRED);
      const [lo, hi] = hires?.salary ?? [45000, 90000];
      const salary = r.int(lo / 5000, hi / 5000) * 5000;
      const pct = r.pick(hires?.fees ?? [15, 18, 20, 22, 25]);
      custom.salary = salary;
      custom.fee_pct = pct;
      custom.exclusive = r.pick(hires?.terms ?? ['Contingent', 'Contingent', 'Exclusive', 'Retained']);
      const first = config.products.find((x) => x.id === items[0]?.product);
      if (hires?.from_salary !== false && (!items.length || first?.unit !== 'day')) value = Math.round((salary * pct) / 100);
      // A contractor's day rate and our margin on it, for the contract desk's own fields.
      if (first && (first.unit === 'day' || first.unit === 'hour')) {
        custom.margin = first.price;
        custom.days = first.unit === 'day' ? items[0].qty : Math.round(items[0].qty / 8);
        custom.day_rate = Math.round((first.price * (first.unit === 'day' ? 1 : 8)) / (0.12 + r.next() * 0.08) / 25) * 25;
        custom.ir35 = r.pick(['Inside', 'Inside', 'Outside', 'Not set']);
      }
    }
    for (const f of config.properties.deals.filter((x) => custom[x.id] === undefined)) {
      if (f.type === 'number') {
        // A count a line is sold by (users on a per-user plan), else one that fits the client: a firm of 40 has more than one user.
        const line = items.find((i) => QTY_LABEL[config.products.find((p) => p.id === i.product)?.unit ?? 'one_off'] === f.label.toLowerCase());
        const people = /\b(users|handsets|seats|staff|employees|devices)\b/i.test(f.label) && company.staff > 1 ? Math.max(2, Math.round(company.staff * 0.8)) : null;
        custom[f.id] = line?.qty ?? people ?? items[0]?.qty ?? r.int(5, 50);
      }
      else if (f.type === 'select' && f.options?.length) custom[f.id] = r.pick(f.options);
      else if (f.type === 'date') custom[f.id] = dayAhead(b, r.int(30, 240));
    }
    if (type === 'renewal' && company.arr && !shape) {
      value = Math.round(company.arr * (1 + r.int(0, 8) / 100));
      if (!items.length) items = [];
    }
    if (!value) value = r.int(4, 60) * 500;
    const product = config.products.find((x) => x.id === items[0]?.product);
    const short = company.name.replace(/ (Ltd|LLP|Group)$/, '');
    // "{product} project" suits a one-off job, not a monthly service or something already called work: no "Project work project".
    const projectOf = (t: string) => (/\{product\} project/.test(t) && (RECURRING.has(product?.unit ?? '') || /\b(project|work)$/i.test(product?.name ?? '')) ? t.replace('{product} project', '{product}') : t);
    const name = shape ? shape.name : type === 'renewal' ? `${short}: renewal`
      : type === 'expansion' ? `${short}: ${product?.name ?? 'expansion'} (more ${product?.unit === 'user_month' ? 'users' : 'scope'})`
      : projectOf(r.pick(preset.deal_names)).replace('{company}', short).replace('{product}', product?.name ?? 'new contract').replace('{role}', roleName || 'new role').replace('{n}', String(r.int(2, 3)));
    const isOpenStage = stage.kind === 'open';
    return {
      id: b.next('d'),
      name: name.slice(0, 80),
      pipeline,
      stage: stage.id,
      company: company.id,
      contact: contact?.id ?? '',
      buyers,
      owner: company.owner ?? r.pick(b.sales),
      value: Math.round(value),
      close: when.close,
      created: when.created,
      stage_since: when.since < when.created ? when.created : when.since,
      source: company.source,
      type,
      forecast: null,
      priority: value > high ? 'high' : value > medium ? 'medium' : 'low',
      competitors: type === 'new' && r.chance(0.45) ? [r.pick(config.competitors)] : [],
      campaign: type === 'new' && r.chance(0.22) ? r.pick(['g1', 'g2', 'g3']) : null,
      next_step: isOpenStage ? (type === 'renewal' ? 'Renewal call' : stepFor(stage.id)) : '',
      next_date: isOpenStage ? dayAhead(b, r.int(1, 12)) : null,
      lost_reason: stage.kind === 'lost' ? r.pick(config.lost_reasons) : null,
      items,
      custom,
    };
  };

  // New business, open: more early in the funnel than late, and some at every stage.
  const openCount = b.n(24 * (pace > 1 ? 1.25 : 1));
  const prospects = r.shuffle(established);
  const stages = spread(r, open, openCount, open.map((_, j) => open.length - j * 0.6));
  for (let i = 0; i < openCount && prospects.length; i++) {
    const stage = stages[i];
    const created = dayAgo(b, r.int(8, 110));
    // Late stages close sooner: a contract out for signature is weeks away, an enquiry months.
    const late = open.indexOf(stage) / Math.max(1, open.length - 1);
    const close = dayAhead(b, r.int(6, 35) + Math.round((1 - late) * r.int(15, 75)));
    data.deals.push(make(prospects[i % prospects.length], stage, main.id, 'new', { created, close, since: dayAgo(b, r.int(1, Math.max(1, Math.min(25, daysBetween(created, b.today))))) }));
  }
  // Won over the last year (they became customers), lost along the way.
  const wonCount = b.n(20 * pace);
  const quarter = currentQuarter(b.today, config.fiscal_start);
  // A few late-stage deals land before the quarter ends, so the forecast has a commit and a
  // best case to talk about. Too near the end of a quarter, nothing is forced in.
  const left = daysBetween(b.today, quarter.end);
  if (left >= 7) {
    const lateOpen = data.deals.filter((d) => d.pipeline === main.id && open.findIndex((s) => s.id === d.stage) >= open.length - 2);
    for (const d of lateOpen.slice(0, 3)) d.close = dayAhead(b, r.int(2, left - 3));
  }
  const inQuarter = daysBetween(quarter.start, b.today);
  const wonDeals: Deal[] = [];
  // A past vendor sold once and a couple married once; a landlord lets a few homes; a firm books again and again.
  const wins = new Map<string, number>();
  const clientFor = (i: number) => {
    for (let k = 0; k < customers.length; k++) {
      const c = customers[(i + k) % customers.length];
      const cap = buysOnce(b, c) ? 1 : c.private ? 3 : Infinity;
      if ((wins.get(c.id) ?? 0) < cap) {
        wins.set(c.id, (wins.get(c.id) ?? 0) + 1);
        return c;
      }
    }
    return customers[i % customers.length];
  };
  for (let i = 0; i < wonCount && customers.length; i++) {
    const closedAgo = inQuarter + 1 + Math.round((360 - inQuarter) * r.next() ** 1.3);
    const close = day(pastWeekday(addDays(b.today, -closedAgo)));
    const d = make(clientFor(i), won, main.id, 'new', { close, created: day(addDays(close, -r.int(20, 90))), since: close });
    data.deals.push(d);
    wonDeals.push(d);
  }
  // This quarter's wins, placed so the forecast reads like a real one: part of the way to
  // target, further the later in the quarter it is, with commit left to cover the rest.
  if (inQuarter >= 3) {
    const target = config.team.reduce((n, m) => n + (m.quota || 0), 0);
    const goal = target * (0.3 + 0.45 * Math.min(1, inQuarter / 90)) * (0.9 + r.next() * 0.2);
    let sum = 0;
    // One of the person's own wins first, so their Home does not open on £0 won this quarter.
    const order = r.shuffle(wonDeals);
    const mine = order.findIndex((d) => d.owner === b.me);
    if (mine > 0) order.unshift(...order.splice(mine, 1));
    for (const d of order) {
      if (sum >= goal) break;
      if (sum > 0 && sum + d.value > goal * 1.3) continue;
      const close = day(pastWeekday(addDays(b.today, -r.int(1, inQuarter))));
      if (close < quarter.start) continue;
      d.close = close;
      d.created = day(addDays(close, -r.int(20, 90)));
      d.stage_since = close;
      sum += d.value;
    }
  }
  const lostCount = b.n(10 * pace);
  for (let i = 0; i < lostCount && prospects.length; i++) {
    const close = day(pastWeekday(addDays(b.today, -r.int(3, 300))));
    data.deals.push(make(prospects[(openCount + i) % prospects.length], lost, main.id, 'new', { close, created: day(addDays(close, -r.int(20, 80))), since: close }));
  }
  // Customers buying more: not the ones who only ever buy once.
  const growers = customers.filter((c) => !buysOnce(b, c));
  for (let i = 0; i < b.n(4) && growers.length; i++) {
    const stage = open[Math.min(open.length - 1, r.int(1, open.length - 1))];
    const created = dayAgo(b, r.int(10, 60));
    data.deals.push(make(growers[(i * 3 + 1) % growers.length], stage, main.id, 'expansion', { created, close: dayAhead(b, r.int(10, 70)), since: dayAgo(b, r.int(1, 9)) }));
  }

  // Renewals: due ones open by how close they are; past ones renewed; churned ones lost.
  const renewals = config.pipelines.find((p) => p.kind === 'renewal' && p.id !== main.id);
  if (renewals) {
    const rOpen = renewals.stages.filter((s) => s.kind === 'open');
    const rWon = renewals.stages.find((s) => s.kind === 'won');
    const rLost = renewals.stages.find((s) => s.kind === 'lost');
    for (const c of customers.filter((x) => x.renewal && daysBetween(b.today, x.renewal) <= 120)) {
      // Leave one or two for the renewals agent to open.
      if (daysBetween(b.today, c.renewal!) <= 88 && r.chance(0.3)) continue;
      const days = daysBetween(b.today, c.renewal!);
      const stage = rOpen[days > 60 ? 0 : days > 30 ? Math.min(1, rOpen.length - 1) : rOpen.length - 1];
      data.deals.push(make(c, stage, renewals.id, 'renewal', { created: dayAgo(b, r.int(5, 40)), close: c.renewal!, since: dayAgo(b, r.int(1, 12)) }));
    }
    if (rWon) for (const c of customers.filter((x) => x.renewal && daysBetween(b.today, x.renewal) > 150).slice(0, b.n(5))) {
      const close = day(pastWeekday(addDays(c.renewal!, -365)));
      if (close >= b.today) continue;
      data.deals.push(make(c, rWon, renewals.id, 'renewal', { close, created: day(addDays(close, -r.int(30, 60))), since: close }));
    }
    if (rLost) for (const c of data.companies.filter((x) => x.type === 'churned')) {
      const close = dayAgo(b, r.int(20, 160));
      data.deals.push(make(c, rLost, renewals.id, 'renewal', { close, created: day(addDays(close, -45)), since: close }));
    }
  }

  // Set pieces for the agents, on open new-business deals.
  const openNew = data.deals.filter((d) => d.pipeline === main.id && d.type === 'new' && open.some((s) => s.id === d.stage));
  const quiet = openNew.slice(0, 5);
  quiet.forEach((d) => (d.custom.__quiet = 1));
  if (openNew[5]) openNew[5].close = dayAgo(b, r.int(3, 12));
  if (openNew[6]) openNew[6].stage_since = dayAgo(b, r.int(38, 60));
  if (openNew[7]) { openNew[7].next_step = ''; openNew[7].next_date = null; }
  // The biggest late-stage deals: one talks only to one person, one is up against a rival with no decision maker involved.
  const late = openNew.filter((d) => open.findIndex((s) => s.id === d.stage) >= open.length - 3).sort((x, y) => y.value - x.value);
  if (late[0]) { if (!sector) late[0].value = Math.round(late[0].value * 1.8); late[0].buyers = late[0].buyers.slice(0, 1).map((x) => ({ ...x, role: 'Champion' })); late[0].priority = 'high'; }
  if (late[1]) { late[1].competitors = [config.competitors[0]]; late[1].buyers = late[1].buyers.map((x) => ({ ...x, role: x.role === 'Decision maker' ? 'Influencer' : x.role })); }
  if (late[2]) late[2].forecast = 'commit';

  // Lifecycles follow the deals: people on an open deal are opportunities; firms with a won deal are customers already.
  const openIds = new Set(data.deals.filter((d) => d.pipeline === main.id && open.some((s) => s.id === d.stage)).map((d) => d.company));
  for (const c of data.companies) {
    if (c.type !== 'prospect') continue;
    if (openIds.has(c.id)) c.lifecycle = 'opportunity';
  }
  const buyerIds = new Set(data.deals.filter((d) => open.some((s) => s.id === d.stage)).flatMap((d) => d.buyers.map((x) => x.id)));
  for (const p of data.contacts) {
    const c = data.companies.find((x) => x.id === p.company);
    if (!c || c.type !== 'prospect' || p.lifecycle === 'subscriber') continue;
    if (buyerIds.has(p.id)) { p.lifecycle = 'opportunity'; p.lead_status = 'Qualified'; }
    else if (openIds.has(c.id)) p.lifecycle = 'sql';
    else if (p.lifecycle === 'lead' && !p.form && r.chance(0.35)) p.lifecycle = 'mql';
  }
  // A business without recurring products: a customer's annual value is what they spent with us this year.
  for (const c of customers) {
    if (c.arr) continue;
    const spent = data.deals.filter((d) => d.company === c.id && d.stage === won.id && daysBetween(d.close, b.today) <= 365).reduce((n, d) => n + d.value, 0);
    // A person who sold through us two years ago is worth nothing a year now; only a firm gets an estimate.
    c.arr = spent || (c.private ? 0 : r.int(6, 40) * 1000);
  }
}

const CHECK_INS = [
  'A quick note to see how everything is going, and whether there is anything we can help with.',
  'Just checking in. Is there anything coming up that we should plan for together?',
  'It has been a little while, so I wanted to check all is well. Happy to catch up whenever suits.',
];

// ── History ─────────────────────────────────────────────────────────────

function seedHistory(b: Build) {
  const { r, config, preset, data } = b;
  const notes = b.pack.notes ?? NOTES;
  const replies = b.pack.replies ?? REPLIES;
  const titles: Record<string, string> = { ...MEETING_TITLES, ...b.pack.meetings };
  const add = (a: Omit<Activity, 'id'>) => data.activities.push({ ...a, id: b.next('a') });
  const openStage = (d: Deal) => config.pipelines.find((p) => p.id === d.pipeline)?.stages.find((s) => s.id === d.stage)?.kind === 'open';
  for (const d of data.deals) {
    const contact = data.contacts.find((x) => x.id === d.contact);
    const company = data.companies.find((x) => x.id === d.company)!;
    const isOpen = openStage(d);
    const quiet = d.custom.__quiet === 1;
    delete d.custom.__quiet;
    const end = isOpen ? (quiet ? dayAgo(b, r.int(12, 26)) : dayAgo(b, r.int(1, 6))) : d.close;
    const span = Math.max(3, daysBetween(d.created, end));
    const n = r.int(3, 8);
    const who = contact ? `${contact.first} ${contact.last}` : company.name;
    for (let k = 0; k < n; k++) {
      const when = pastWeekday(addDays(d.created, Math.round((span * (k + 1)) / n)));
      if (day(when) >= b.today) continue;
      const at = stamp(when, r.int(8, 17), r.pick([0, 10, 15, 30, 40, 45]));
      const kind = k === 0 ? 'email' : r.pick(['call', 'email', 'email', 'meeting', 'note'] as const);
      const base = { by: d.owner, company: company.id, contact: contact?.id ?? null, deal: d.id };
      if (kind === 'call') add({ ...base, kind, at, subject: `Call with ${who}`, body: r.pick([...preset.call_notes, ...notes]), direction: r.chance(0.7) ? 'out' : 'in', minutes: r.int(6, 42) });
      else if (kind === 'email') {
        const inbound = k > 0 && r.chance(0.4);
        const subject = r.pick(preset.email_subjects);
        add({ ...base, kind, at, subject: inbound ? `Re: ${subject}` : subject, body: inbound ? r.pick(replies) : `Hi ${contact?.first ?? 'there'},\n\n${r.pick(preset.call_notes)}\n\n${firstName(b, d.owner)}`, direction: inbound ? 'in' : 'out', opened: inbound ? undefined : r.chance(0.72) });
      } else if (kind === 'meeting') add({ ...base, kind, at, subject: `${r.pick([titles.discovery, titles.demo, titles.proposal])} with ${who}`, body: r.pick([...preset.call_notes, ...notes]), minutes: r.pick([30, 45, 60]) });
      else add({ ...base, kind, at, subject: 'Note', body: r.pick([...preset.call_notes, ...notes]) });
    }
    if (isOpen && !quiet && r.chance(0.45)) {
      add({ kind: 'agent', at: ago(b, r.int(1, 4)), by: 'agent:logger', company: company.id, contact: contact?.id ?? null, deal: d.id, subject: 'Logged a call from the calendar and set the next step', body: `${r.pick(preset.call_notes)} Next step: ${d.next_step || 'to agree'}.` });
    }
    if (!isOpen) {
      const stage = config.pipelines.find((p) => p.id === d.pipeline)?.stages.find((s) => s.id === d.stage);
      add({ kind: 'stage', at: stamp(parseDay(d.close), 16, 30), by: d.owner, company: company.id, contact: contact?.id ?? null, deal: d.id, subject: stage?.kind === 'won' ? `Marked ${stage.label.toLowerCase()}` : `Marked ${stage?.label.toLowerCase() ?? 'lost'}${d.lost_reason ? `: ${d.lost_reason.toLowerCase()}` : ''}`, body: '' });
    }
  }
  // Account management: customers hear from their owner between deals.
  for (const c of data.companies.filter((x) => x.type === 'customer')) {
    const contact = data.contacts.find((x) => x.company === c.id);
    for (let i = 0; i < r.int(1, 3); i++) {
      const picked = r.pick(['call', 'email', 'meeting'] as const);
      // No account reviews with a couple who married here or a family whose sale has completed.
      const kind = picked === 'meeting' && buysOnce(b, c) ? 'call' : picked;
      add({ kind, at: ago(b, r.int(3, 90)), by: c.owner ?? b.me, company: c.id, contact: contact?.id ?? null, deal: null, subject: kind === 'meeting' ? `${titles.qbr} with ${c.name}` : kind === 'call' ? `Check-in call with ${contact?.first ?? c.name}` : 'Checking in',
        // A call or a meeting is written up as what they said; an email is what we wrote.
        body: kind === 'email' ? r.pick(CHECK_INS) : r.pick(b.pack.account ?? ['Happy overall; asked about adding another team.', 'Raised the response time on one ticket; agreed to review at the next quarterly.', 'Wants to talk about next year in the new year.', 'Introduced us to their sister company.']), direction: 'out', minutes: kind === 'email' ? undefined : r.pick([15, 30, 45]) });
    }
  }
  // Forms people filled in.
  const formNames: Record<string, string> = { f1: 'Contact us', f2: formTwoName(config.preset, config.niche), f3: 'Newsletter sign-up' };
  for (const p of data.contacts.filter((x) => x.form)) {
    add({ kind: 'form', at: stamp(parseDay(p.created), r.int(7, 21), r.pick([3, 17, 34, 48])), by: p.id, company: p.company, contact: p.id, deal: null, subject: `Filled in "${formNames[p.form!] ?? 'a form'}"`, body: p.form === 'f3' ? 'Signed up for the newsletter.' : r.pick(b.pack.form_notes ?? ['Looking for a quote for our team. Timing: next quarter.', 'Would like to see how this works for a firm our size.', 'Our contract with our current supplier ends soon; exploring options.']) });
  }
}

// ── Meetings and tasks ──────────────────────────────────────────────────

/** Meetings that only happen at the place itself: the hotel, the venue, the site or the home. */
const AT_THE_PLACE = /^(Show-round|Menu tasting|Valuation|Rental valuation|Photos and floor plan|Property inspection|Accompanied viewing|Venue visit|Site visit|Site survey|Site appraisal|Tech recce)$/i;

function seedMeetings(b: Build) {
  const { r, config, data } = b;
  const main = config.pipelines[0];
  const open = main.stages.filter((s) => s.kind === 'open');
  const openDeals = data.deals.filter((d) => d.pipeline === main.id && open.some((s) => s.id === d.stage));
  const kindFor = (d: Deal): Meeting['kind'] => {
    if (d.type === 'renewal') return 'review';
    const i = open.findIndex((s) => s.id === d.stage);
    return i <= 0 ? 'discovery' : i < open.length / 2 ? 'demo' : i < open.length - 1 ? 'proposal' : 'review';
  };
  const add = (m: Omit<Meeting, 'id'>) => data.meetings.push({ ...m, id: b.next('m') });
  const titles: Record<string, string> = { ...MEETING_TITLES, ...b.pack.meetings };
  const forDeal = (d: Deal, start: string, status: Meeting['status'], outcome: string | null) => {
    const company = data.companies.find((c) => c.id === d.company);
    const kind = kindFor(d);
    // A hotel shows a couple round; an agent values a home: named for the stage, and about the event or the property.
    const title = d.type === 'renewal' ? (b.pack.meetings?.renewal ?? titles[kind]) : (b.pack.stage_meetings?.[open.findIndex((s) => s.id === d.stage)] ?? titles[kind]);
    const about = b.pack.on_deal ? d.name : company?.name ?? d.name;
    const drawn: Meeting['where'] = b.pack.onsite && (kind === 'discovery' || kind === 'demo') ? 'onsite' : r.chance(0.75) ? 'video' : r.chance(0.5) ? 'phone' : 'onsite';
    // What the meeting is decides where: a menu tasting or a valuation is at the place, and a call never is.
    const where: Meeting['where'] = AT_THE_PLACE.test(title) ? 'onsite' : /\bcall\b/i.test(title) && drawn === 'onsite' ? 'phone' : drawn;
    add({ title: `${title}: ${about}`, start, minutes: kind === 'discovery' ? 30 : kind === 'demo' ? 45 : 60, kind, where, contact: d.contact || null, company: d.company, deal: d.id, owner: d.owner, status, outcome });
  };
  // Today: two or three for the person using the demo.
  const mine = openDeals.filter((d) => d.owner === b.me);
  const todays = (mine.length >= 3 ? mine : openDeals).slice(0, 3);
  todays.forEach((d, i) => forDeal(d, stamp(parseDay(b.today), [10, 13, 15][i], i === 1 ? 30 : 0), 'scheduled', null));
  // The coming fortnight.
  for (let i = 0; i < b.n(12); i++) {
    const d = openDeals[(i * 2 + 3) % Math.max(1, openDeals.length)];
    if (d) forDeal(d, ahead(b, r.int(1, 12)), 'scheduled', null);
  }
  // Customer reviews and onboarding, with the clients the business looks after.
  const customers = data.companies.filter((c) => c.type === 'customer' && !buysOnce(b, c));
  for (let i = 0; i < b.n(4) && customers.length; i++) {
    const c = customers[(i * 4 + 2) % customers.length];
    const kind: Meeting['kind'] = i % 2 ? 'qbr' : 'onboarding';
    add({ title: `${titles[kind]}: ${c.name}`, start: ahead(b, r.int(1, 10)), minutes: 60, kind, where: b.pack.onsite && kind === 'onboarding' ? 'onsite' : 'video', contact: data.contacts.find((x) => x.company === c.id)?.id ?? null, company: c.id, deal: null, owner: c.owner ?? b.me, status: 'scheduled', outcome: null });
  }
  // Last fortnight: most written up, two not yet (the logging agent offers to), one no-show.
  for (let i = 0; i < b.n(10); i++) {
    const d = openDeals[(i * 3 + 1) % Math.max(1, openDeals.length)];
    if (!d) continue;
    const status: Meeting['status'] = i === 4 ? 'no_show' : 'done';
    forDeal(d, ago(b, r.int(1, 12)), status, status === 'done' && i > 1 ? r.pick([...b.preset.call_notes, ...(b.pack.notes ?? NOTES)]) : null);
  }
  data.meetings.sort((x, y) => x.start.localeCompare(y.start));
}

function seedTasks(b: Build) {
  const { r, config, data } = b;
  const main = config.pipelines[0];
  const open = main.stages.filter((s) => s.kind === 'open');
  const openDeals = data.deals.filter((d) => open.some((s) => s.id === d.stage) || d.pipeline !== main.id);
  const total = b.n(22);
  for (let i = 0; i < total; i++) {
    const d = openDeals[(i * 3) % Math.max(1, openDeals.length)];
    if (!d) break;
    const company = data.companies.find((c) => c.id === d.company);
    const offset = i < 3 ? -r.int(1, 4) : i < 8 ? 0 : r.int(1, 14);
    const kind: Task['kind'] = r.pick(['call', 'email', 'todo', 'todo', 'linkedin']);
    const verb = kind === 'call' ? 'Call' : kind === 'email' ? 'Email' : kind === 'linkedin' ? 'Connect on LinkedIn with' : '';
    const contact = data.contacts.find((x) => x.id === d.contact);
    data.tasks.push({
      id: b.next('t'),
      title: kind === 'todo' ? (d.next_step ? `${d.next_step}: ${b.pack.on_deal ? d.name : company?.name}` : `Follow up with ${company?.name}`) : `${verb} ${contact ? `${contact.first} ${contact.last}` : company?.name}`,
      due: offset < 0 ? day(pastWeekday(addDays(b.today, offset))) : offset === 0 ? b.today : dayAhead(b, offset),
      done: i >= total - 4,
      owner: i % 3 === 0 ? b.me : d.owner,
      kind,
      priority: d.priority,
      deal: d.id,
      contact: d.contact || null,
      company: d.company,
      ticket: null,
      by_agent: i % 5 === 2 ? 'logger' : null,
    });
  }
}
