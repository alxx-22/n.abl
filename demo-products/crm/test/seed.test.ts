import { test } from 'node:test';
import assert from 'node:assert/strict';
import { briefing, dealHealth, draftFollowUp, forecast, isOpen, runAgents } from '../src/shared/agents.ts';
import { classify, duplicates, leadScore, triageText } from '../src/shared/insights.ts';
import { dealStage, ticketStage } from '../src/shared/objects.ts';
import { defaultConfig, PRESET_IDS, PRESETS } from '../src/shared/presets.ts';
import { isWorkingDay, parseDay } from '../src/shared/random.ts';
import { run, specFromQuestion } from '../src/shared/reports.ts';
import { seedData } from '../src/shared/seed.ts';
import { fits } from '../src/shared/seed-more.ts';
import { packFor, PACKS, type TicketIdea } from '../src/shared/content.ts';
import { nichesOf } from '../src/shared/niches/index.ts';
import type { BrandProfile, PolicyKind, Product } from '../src/shared/types.ts';
import { fillFor, matching } from '../src/shared/workflows.ts';

const today = '2026-12-13'; // a Sunday: weekend handling matters
// Ofcom's ranges kept for drama: they never ring anyone.
const PHONE = /^(0(113|114|115|116|117|118|121|131|141|151|161) 496 0\d{3}|020 7946 0\d{3}|0191 498 0\d{3}|029 2018 0\d{3}|07700 900\d{3})$/;

test('the same seed gives the same data', () => {
  const config = defaultConfig('msp', null, { name: 'Alex Morgan' });
  assert.deepEqual(seedData(config, { seed: 7, today }), seedData(config, { seed: 7, today }));
  assert.notDeepEqual(seedData(config, { seed: 7, today }).companies, seedData(config, { seed: 8, today }).companies);
});

for (const preset of PRESET_IDS) for (const niche of nichesOf(preset)) {
  test(`${preset} · ${niche.id}: the data is invented, consistent and set in the past`, () => {
    const config = defaultConfig(preset, null, {}, undefined, niche.id);
    assert.equal(config.niche, niche.id);
    const d = seedData(config, { seed: 42, today });
    assert.ok(d.companies.length >= 30 && d.deals.length >= 30, 'enough to explore');
    // Invented: .example addresses and Ofcom's drama numbers only.
    for (const c of d.companies) {
      // A person (a couple selling their home, a wedding party) has no web address.
      if (c.private) assert.equal(c.domain, '', `${c.name}: a person has no web address`);
      else assert.match(c.domain, /\.example$/);
      if (c.phone) assert.match(c.phone, PHONE, `${c.name}: ${c.phone}`);
    }
    for (const p of d.contacts) {
      assert.match(p.email, /\.example$/);
      if (p.phone) assert.match(p.phone, PHONE, `${p.first} ${p.last}: ${p.phone}`);
    }
    // Consistent: every link points at something that exists.
    const companies = new Set(d.companies.map((c) => c.id));
    const contacts = new Set(d.contacts.map((c) => c.id));
    const deals = new Set(d.deals.map((x) => x.id));
    for (const p of d.contacts) assert.ok(p.company === null || companies.has(p.company), 'a contact’s company exists');
    for (const deal of d.deals) {
      assert.ok(companies.has(deal.company), `${deal.name}: its company exists`);
      assert.ok(dealStage(config, deal), `${deal.name}: its stage is in its pipeline`);
      assert.ok(deal.value > 0 && deal.value < 2_000_000, `${deal.name}: ${deal.value}`);
      assert.ok(deal.created <= today, `${deal.name}: made in the past`);
      for (const b of deal.buyers) assert.ok(contacts.has(b.id), `${deal.name}: its buyers exist`);
    }
    for (const t of d.tickets) {
      assert.ok(ticketStage(config, t.stage), `ticket #${t.number}: its stage exists`);
      // A few new ones are left unfiled for the triage agent.
      assert.ok(!t.category || config.service.categories.includes(t.category), `ticket #${t.number}: "${t.category}" is one of ${config.service.categories.join(', ')}`);
      assert.ok(t.contact === null || contacts.has(t.contact));
    }
    for (const q of d.quotes) assert.ok(deals.has(q.deal), `${q.number}: its deal exists`);
    for (const e of d.enrollments) {
      assert.ok(contacts.has(e.contact), 'an enrolment’s contact exists');
      assert.ok(d.sequences.some((s) => s.id === e.sequence), 'an enrolment’s sequence exists');
    }
    for (const w of d.workflows) for (const st of w.steps) {
      if (st.kind === 'enrol') assert.ok(d.sequences.some((s) => s.id === st.target), `${w.name}: enrols into a sequence that exists`);
    }
    for (const m of d.meetings) assert.ok(m.deal === null || deals.has(m.deal), 'a meeting’s deal exists');
    // Nobody books a meeting at the weekend or on Christmas Day, except today's, which is whatever today is.
    for (const m of d.meetings) assert.ok(m.start.slice(0, 10) === today || isWorkingDay(parseDay(m.start.slice(0, 10))), `${m.title} on ${m.start}`);
    // History is history; the diary has a past and a future.
    for (const a of d.activities) assert.ok(a.at.slice(0, 10) <= today, `history is not in the future: ${a.at} ${a.subject}`);
    assert.ok(d.tasks.some((t) => !t.done && t.due < today), 'some tasks overdue');
    assert.ok(d.tasks.some((t) => !t.done && t.due === today), 'some tasks due today');
    assert.ok(d.meetings.some((m) => m.start.slice(0, 10) >= today && m.status === 'scheduled'), 'meetings to come');
    assert.ok(d.meetings.some((m) => m.start.slice(0, 10) < today), 'meetings that happened');
    // Every part of the CRM has something in it.
    for (const k of ['tickets', 'conversations', 'quotes', 'sequences', 'workflows', 'campaigns', 'forms', 'articles', 'lists', 'dashboards'] as const) {
      assert.ok(d[k].length > 0, `${k} are seeded`);
    }
  });
}

test('a busier demo has more in it, a quieter one less', () => {
  const quiet = seedData({ ...defaultConfig('saas', null), volume: 'light' }, { seed: 5, today });
  const busy = seedData({ ...defaultConfig('saas', null), volume: 'busy' }, { seed: 5, today });
  assert.ok(busy.deals.length > quiet.deals.length && busy.contacts.length > quiet.contacts.length);
});

test('the agents find the set pieces, and their proposals are stable', () => {
  const config = defaultConfig('saas', null);
  const data = seedData(config, { seed: 3, today });
  const ctx = { data, config, today };
  const a = runAgents(ctx);
  assert.ok(a.some((x) => x.agent === 'chaser' && x.kind === 'send_email'), 'quiet deals get a follow-up');
  assert.ok(a.some((x) => x.agent === 'hygiene' && x.kind === 'update'), 'a slipped close date or missing next step gets fixed');
  assert.ok(a.some((x) => x.agent === 'steward' && x.kind === 'merge'), 'the seeded duplicate is found');
  assert.ok(a.some((x) => x.agent === 'triage'), 'new tickets are triaged');
  for (const x of a) {
    assert.ok(x.why.length > 10, `${x.agent} says why: ${x.title}`);
    assert.ok(['low', 'high'].includes(x.risk), `${x.agent} rates its risk`);
  }
  // Anything that writes to a customer is never low risk, so "act" mode never sends it.
  for (const x of a.filter((y) => y.kind === 'send_email' || y.kind === 'reply')) assert.equal(x.risk, 'high', `${x.agent}: ${x.title}`);
  assert.deepEqual(runAgents(ctx).map((x) => x.id), a.map((x) => x.id));
  // Once decided, a proposal is not made again.
  const decided = { ...ctx, data: { ...data, approvals: [{ ...a[0], status: 'dismissed' as const }] } };
  assert.ok(!runAgents(decided).some((x) => x.id === a[0].id));
  // An agent switched off proposes nothing.
  const off = { ...ctx, config: { ...config, agents: { ...config.agents, chaser: { ...config.agents.chaser, on: false } } } };
  assert.ok(!runAgents(off).some((x) => x.agent === 'chaser'));
});

test('health, scores, the briefing, the forecast and drafts make sense', () => {
  const config = defaultConfig('agency', null);
  const data = seedData(config, { seed: 11, today });
  const ctx = { data, config, today };
  assert.ok(data.deals.filter((d) => isOpen(config, d)).some((d) => dealHealth(d, ctx).health === 'risk'));
  const scores = data.contacts.map((c) => leadScore(c, ctx).score);
  assert.ok(scores.every((s) => s >= 0 && s <= 100), 'scores are out of 100');
  assert.ok(new Set(scores).size > 10, 'scores spread out');
  const b = briefing(ctx);
  assert.equal(b.length, 3);
  for (const x of b) assert.ok(x.why.length > 3);
  const f = forecast(ctx);
  assert.ok(f.weighted > 0 && f.weighted < f.open);
  assert.ok(f.commit + f.best_case + f.pipeline <= f.open, 'the forecast categories do not overlap');
  const draft = draftFollowUp(b[0].deal, ctx, 0);
  assert.doesNotMatch(draft.body, /just checking in|bumping/i);
  assert.match(draft.to, /\.example$/);
  assert.ok(duplicates(data).length >= 1, 'a duplicate to merge');
});

test('the inbox and the service desk read what people wrote', () => {
  const config = defaultConfig('saas', null);
  const data = seedData(config, { seed: 9, today });
  const ctx = { data, config, today };
  const t = triageText('Nobody can log in since this morning and our whole team is locked out. This is urgent.', ctx);
  assert.ok(['urgent', 'high'].includes(t.priority), `priority: ${t.priority}`);
  assert.notEqual(t.sentiment, 'calm');
  for (const conv of data.conversations) {
    const i = classify(conv, ctx);
    assert.ok(i.confidence > 0 && i.confidence <= 1, `${conv.subject}: confidence`);
  }
});

test('reports answer plain questions, and workflows fire on what they should', () => {
  const config = defaultConfig('msp', null);
  const data = seedData(config, { seed: 4, today });
  const ctx = { data, config, today };
  const spec = specFromQuestion('revenue won by owner this quarter', ctx);
  assert.equal(spec.source, 'deals');
  assert.equal(spec.group, 'owner');
  const res = run(spec, ctx);
  assert.ok(res.rows.length > 0 && res.total >= 0);
  const tickets = run(specFromQuestion('how many tickets by priority', ctx), ctx);
  assert.equal(tickets.unit, 'count');
  // A form's workflow fires for that form only.
  const flow = data.workflows.find((w) => w.trigger.kind === 'form_submitted');
  if (flow) {
    assert.ok(matching({ kind: 'form', form: flow.trigger.key!, contact: data.contacts[0].id }, [{ ...flow, on: true }]).length === 1);
    assert.equal(matching({ kind: 'form', form: 'not-a-form', contact: data.contacts[0].id }, [{ ...flow, on: true }]).length, 0);
  }
  const c = data.contacts[0];
  assert.equal(fillFor('Call {name} back', 'contacts', c, ctx), `Call ${c.first} ${c.last} back`);
});

test('hotels and venues: people and firms as clients, and bookings that fit the trade', () => {
  const config = defaultConfig('hospitality', null);
  const data = seedData(config, { seed: 42, today });
  const ctx = { data, config, today };
  const won = config.pipelines[0].stages.find((s) => s.kind === 'won')!.id;
  const priv = data.companies.filter((c) => c.private);
  assert.ok(priv.length >= 8 && priv.length < data.companies.length / 2, 'some couples and private parties, mostly firms');
  for (const c of priv) {
    assert.equal(c.staff, 0);
    assert.equal(c.renewal, null, `${c.name}: a wedding does not renew`);
    assert.ok(data.deals.filter((d) => d.company === c.id && d.stage === won).length <= 1, `${c.name}: one wedding, one party`);
    for (const p of data.contacts.filter((x) => x.company === c.id)) assert.match(p.email, /@(mailbox|inbox|homemail|post)\.example$/);
  }
  // Events have a date and a number of guests; corporate rates renew in their own pipeline.
  const events = data.deals.filter((d) => d.pipeline === config.pipelines[0].id && d.custom.event_type && d.custom.event_type !== 'Corporate rate');
  assert.ok(events.length > 20);
  for (const d of events) assert.ok(d.custom.event_date && Number(d.custom.guests) > 0, `${d.name}: date and guests`);
  const renewals = config.pipelines.find((p) => p.kind === 'renewal')!;
  assert.ok(data.deals.some((d) => d.pipeline === renewals.id), 'corporate rate renewals');
  // The second form asks about the event; the inbox has weddings from people and conferences from firms.
  assert.equal(data.forms.find((f) => f.id === 'f2')?.name, 'Check availability');
  const wedding = data.conversations.find((c) => /wedding enquiry/i.test(c.subject));
  assert.ok(wedding && /@(mailbox|inbox|homemail|post)\.example$/.test(wedding.email), 'a couple writes from a personal address');
  // Everything that reads the data still runs.
  assert.ok(runAgents(ctx).length > 0);
  assert.equal(briefing(ctx).length, 3);
  assert.ok(forecast(ctx).open > 0);
  for (const c of data.conversations) classify(c, ctx);
});

test('estate and letting agents: homes, landlords and buyers', () => {
  const config = defaultConfig('realestate', null);
  const data = seedData(config, { seed: 42, today });
  const ctx = { data, config, today };
  const main = config.pipelines[0];
  const won = main.stages.find((s) => s.kind === 'won')!.id;
  const priv = data.companies.filter((c) => c.private);
  assert.ok(priv.length > data.companies.length / 2, 'most clients are people');
  for (const c of priv) {
    const wins = data.deals.filter((d) => d.company === c.id && d.stage === won).length;
    if (c.sector === 'Private vendor') {
      assert.ok(wins <= 1, `${c.name}: sells one home`);
      assert.equal(c.renewal, null);
    }
    if (c.sector === 'Private landlord') assert.ok(wins <= 3, `${c.name}: a handful of lets`);
  }
  // A sale's fee is its asking price times the fee, near enough; a let has a rent.
  const sales = data.deals.filter((d) => d.pipeline === main.id && d.custom.instruction === 'Sale');
  assert.ok(sales.length > 10);
  for (const d of sales) {
    const fee = (Number(d.custom.price) * Number(d.custom.fee_pct)) / 100;
    assert.ok(Math.abs(d.value - fee) <= 10, `${d.name}: ${d.value} against ${fee}`);
  }
  for (const d of data.deals.filter((x) => /Let only|Fully managed/.test(String(x.custom.instruction)))) assert.ok(Number(d.custom.rent) > 0, `${d.name}: a rent`);
  // Buyers and renters with no company, each registered by a call, never with a work address.
  const applicants = data.contacts.filter((c) => c.company === null && (c.custom.role === 'Buyer' || c.custom.role === 'Tenant'));
  assert.ok(applicants.length >= 10);
  for (const a of applicants) {
    assert.match(a.email, /@(mailbox|inbox|homemail|post)\.example$/);
    assert.ok(data.activities.some((x) => x.contact === a.id && /^Registered /.test(x.subject)), `${a.first} ${a.last}: registered`);
  }
  // A tenancy renewal is worth one home's fees, not a portfolio's.
  const renewals = config.pipelines.find((p) => p.kind === 'renewal')!;
  const tenancy = data.deals.filter((d) => d.pipeline === renewals.id);
  assert.ok(tenancy.length > 0 && tenancy.every((d) => d.value < 15000), tenancy.map((d) => `${d.name} ${d.value}`).join(', '));
  // The inbox asks about a home that is on the market.
  const asking = data.conversations.find((c) => /still available/.test(c.subject));
  assert.ok(asking && !/\{address\}/.test(asking.subject) && data.deals.some((d) => asking.subject.includes(d.name)), asking?.subject);
  assert.equal(data.forms.find((f) => f.id === 'f2')?.name, 'Book a valuation');
  assert.ok(!data.forms.find((f) => f.id === 'f1')?.fields.some((f) => f.id === 'company'), 'no company to ask a homeowner for');
  assert.ok(PRESETS.realestate.private!.once.includes('Private vendor'));
  assert.ok(runAgents(ctx).length > 0);
  assert.equal(briefing(ctx).length, 3);
  for (const c of data.conversations) classify(c, ctx);
});

/** A website that has every policy a ticket can come from. */
const POLICIES: PolicyKind[] = ['refunds', 'cancellation', 'sla', 'delivery', 'complaints', 'warranty'];
const withPolicies = (preset: (typeof PRESET_IDS)[number]): BrandProfile => ({
  site: 'example.co.uk', url: 'https://example.co.uk', scanned_at: null, name: 'Example', tagline: null, description: null, logo: null,
  address: null, town: null, phone: null, email: null, company_number: null, socials: [], theme: null, industry: preset, industry_signals: [],
  audience: null, offering: [], pricing_url: null, faqs: [], tone: null, tools_seen: [], notes: [], pages_read: [],
  policies: POLICIES.map((kind) => ({ kind, title: kind, url: null, summary: null, source: 'website' as const })),
});

test('the ticket sorter files each niche’s own tickets where they belong', () => {
  for (const preset of PRESET_IDS) for (const niche of nichesOf(preset)) {
    const config = defaultConfig(preset, null, {}, undefined, niche.id);
    const data = seedData(config, { seed: 1, today });
    const pack = packFor(preset, niche.id);
    // The sorter also files a ticket the way the team filed ones like it. Tickets seeded from the same idea are hidden,
    // so each idea has to be recognised from its words, not from a copy of itself.
    const blind = (t: TicketIdea) => ({ data: { ...data, tickets: data.tickets.filter((k) => k.subject !== t.subject) }, config, today });
    const wrong = pack.tickets.filter((t) => triageText(`${t.subject}. ${t.body}`, blind(t)).category !== t.category).map((t) => t.subject);
    assert.ok(wrong.length <= 1, `${preset} · ${niche.id}: ${wrong.join('; ')}`);
    // A trade's own policy tickets, with the categories its website's policies add.
    const profile = withPolicies(preset);
    const full = defaultConfig(preset, null, {}, profile, niche.id);
    const fullCtx = { data: seedData(full, { seed: 1, today, profile }), config: full, today };
    // Only those the seeder would raise: a category the business has.
    for (const t of Object.values(pack.policy_tickets ?? {}).filter((x): x is TicketIdea => Boolean(x) && full.service.categories.includes(x!.category))) {
      assert.equal(triageText(`${t.subject}. ${t.body}`, fullCtx).category, t.category, `${preset} · ${niche.id}: ${t.subject}`);
    }
  }
});

test('tickets come from the kind of client who would raise them', () => {
  for (const preset of PRESET_IDS) for (const niche of nichesOf(preset)) {
    const profile = withPolicies(preset);
    const config = defaultConfig(preset, null, {}, profile, niche.id);
    const pack = packFor(preset, niche.id);
    // A complaints page does not add Complaints beside the trade's own Complaint.
    const cats = config.service.categories.map((c) => c.toLowerCase().replace(/s$/, ''));
    assert.equal(new Set(cats).size, cats.length, `${preset} · ${niche.id}: ${config.service.categories.join(', ')}`);
    const own = pack.policy_tickets ?? {};
    for (const seed of [3, 42]) {
      const d = seedData(config, { seed, today, profile });
      const ideas = new Map([...pack.tickets, ...Object.values(own)].filter((x): x is TicketIdea => Boolean(x)).map((t) => [t.subject, t]));
      for (const t of d.tickets) {
        const idea = ideas.get(t.subject);
        const company = d.companies.find((c) => c.id === t.company) ?? null;
        if (idea) assert.ok(fits(idea, company), `${preset} · ${niche.id}: "${t.subject}" from ${company?.name} (${company?.sector})`);
      }
      // Spread across the clients who could ask, not a handful raising them all.
      const per = new Map<string | null, number>();
      for (const t of d.tickets) per.set(t.company, (per.get(t.company) ?? 0) + 1);
      assert.ok(Math.max(...per.values()) <= 6 && per.size >= 10, `${preset} · ${niche.id}: ${per.size} clients, up to ${Math.max(...per.values())} tickets each`);
    }
  }
});

test('a website’s own prices shape the deals: minimum fees, fees per plot, one wedding package', () => {
  const product = (id: string, name: string, price: number, unit: Product['unit'], from = false): Product => ({ id, name, description: null, price, unit, category: null, source: 'website', ...(from ? { from } : {}) });
  const agent = defaultConfig('realestate', [product('p1', 'Selling your home', 2950, 'one_off', true), product('p2', 'New homes', 1500, 'one_off', true), product('p3', 'Tenant find', 750, 'one_off'), product('p4', 'Fully managed', 95, 'month')]);
  const homes = seedData(agent, { seed: 9, today });
  const sales = homes.deals.filter((d) => d.custom.instruction === 'Sale');
  assert.ok(sales.length && sales.every((d) => d.value >= 2950), 'no sale below the site’s "from £2,950"');
  assert.ok(sales.some((d) => d.value > 2950), 'and more where the percentage is higher');
  const newHomes = homes.deals.filter((x) => x.custom.instruction === 'New homes');
  for (const d of newHomes) {
    const plots = Number(/\((\d+) plots\)/.exec(d.name)?.[1] ?? 0);
    if (plots) assert.equal(d.value, plots * 1500, `${d.name}: £1,500 for each plot`);
    else assert.ok(/^Plot \d+, /.test(d.name) && d.value >= 1500 && d.items[0]?.product === 'p2', `${d.name}: one plot at the new homes rate, not a private sale fee`);
  }
  assert.ok(newHomes.some((d) => /^Plot /.test(d.name)) && !sales.some((d) => /^Plot /.test(d.name)), 'single plots are new homes work');
  const hotel = defaultConfig('hospitality', [product('p1', 'Classic double room', 145, 'night'), product('p2', 'Wedding packages', 9500, 'one_off', true), product('p3', 'Afternoon tea', 34, 'person'), product('p4', 'Private dining', 65, 'person')]);
  const stays = seedData(hotel, { seed: 9, today });
  for (const d of stays.deals) {
    const wedding = d.items.find((i) => i.product === 'p2');
    if (wedding) assert.equal(wedding.qty, 1, `${d.name}: one wedding package`);
    if (d.items.some((i) => i.product === 'p3')) assert.match(d.name, /afternoon tea/, 'an afternoon tea is named as one');
  }
});

test('a product is counted by what it is, whatever group the website files it under', () => {
  // As Merrowby's price list groups them: centrepieces under "Tables and chairs" are one a table, not one a guest.
  const product = (id: string, name: string, price: number, unit: Product['unit'], category: string): Product => ({ id, name, description: null, price, unit, category, source: 'website' });
  const stylist = defaultConfig('events', [
    product('p1', 'Full venue styling', 2400, 'one_off', 'Packages'), product('p2', 'Centrepieces', 38, 'item', 'Tables and chairs'),
    product('p3', 'Chair covers and sashes', 3.5, 'item', 'Tables and chairs'), product('p4', 'Table styling', 45, 'item', 'Tables and chairs'),
  ], {}, null, 'styling');
  const data = seedData(stylist, { seed: 9, today });
  let checked = 0;
  for (const d of data.deals.filter((x) => typeof x.custom.tables === 'number')) {
    for (const i of d.items) {
      if (i.product === 'p2' || i.product === 'p4') assert.equal(i.qty, d.custom.tables, `${d.name}: one a table`);
      if (i.product === 'p3') assert.equal(i.qty, d.custom.guests, `${d.name}: one a guest`);
      checked++;
    }
  }
  assert.ok(checked > 50, `${checked} lines checked`);
  const values = data.deals.filter((d) => d.pipeline === stylist.pipelines[0].id).map((d) => d.value);
  assert.ok(Math.max(...values) < 12000, `a stylist's biggest booking is thousands, not tens of thousands (${Math.max(...values)})`);
});

test('every open stage of the main pipeline has deals, more early than late, whatever the seed', () => {
  for (const preset of PRESET_IDS) {
    for (const niche of nichesOf(preset)) {
      const config = defaultConfig(preset, null, { name: 'Alex Morgan' }, null, niche.id);
      const main = config.pipelines[0];
      const open = main.stages.filter((s) => s.kind === 'open');
      const totals = open.map(() => 0);
      for (const seed of [1, 2, 3, 1904210188]) {
        const data = seedData(config, { seed, today });
        const counts = open.map((s) => data.deals.filter((d) => d.pipeline === main.id && d.stage === s.id && d.type === 'new').length);
        assert.ok(counts.every((n) => n > 0), `${preset}/${niche.id} seed ${seed}: ${open.map((s, i) => `${s.label} ${counts[i]}`).join(', ')}`);
        counts.forEach((n, i) => (totals[i] += n));
      }
      assert.ok(totals[0] > totals[totals.length - 1], `${preset}/${niche.id}: the first stage is fuller than the last (${totals.join(', ')})`);
    }
  }
});

test('"a" or "an" goes by the word a business renamed', async () => {
  const { aOrAn } = await import('../src/shared/objects.ts');
  assert.deepEqual(['Opportunity', 'Enquiry', 'Instruction', 'Event', 'Booking', 'Deal', 'Unit', 'Hour', 'User'].map((w) => `${aOrAn(w)} ${w.toLowerCase()}`),
    ['an opportunity', 'an enquiry', 'an instruction', 'an event', 'a booking', 'a deal', 'a unit', 'an hour', 'a user']);
});
