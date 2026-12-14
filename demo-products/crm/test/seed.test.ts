import { test } from 'node:test';
import assert from 'node:assert/strict';
import { briefing, dealHealth, draftFollowUp, forecast, isOpen, runAgents } from '../src/shared/agents.ts';
import { classify, duplicates, leadScore, triageText } from '../src/shared/insights.ts';
import { dealStage, ticketStage } from '../src/shared/objects.ts';
import { defaultConfig, PRESET_IDS } from '../src/shared/presets.ts';
import { run, specFromQuestion } from '../src/shared/reports.ts';
import { seedData } from '../src/shared/seed.ts';
import { fillFor, matching } from '../src/shared/workflows.ts';

const today = '2026-12-13'; // a Sunday: weekend handling matters
// Ofcom's ranges kept for drama: they never ring anyone.
const PHONE = /^(0(113|114|115|116|117|118|121|131|141|151|161) 496 0\d{3}|020 7946 0\d{3}|0191 498 0\d{3}|029 2018 0\d{3}|07700 900\d{3})$/;

test('the same seed gives the same data', () => {
  const config = defaultConfig('msp', null, { name: 'Alex Morgan' });
  assert.deepEqual(seedData(config, { seed: 7, today }), seedData(config, { seed: 7, today }));
  assert.notDeepEqual(seedData(config, { seed: 7, today }).companies, seedData(config, { seed: 8, today }).companies);
});

for (const preset of PRESET_IDS) {
  test(`${preset}: the data is invented, consistent and set in the past`, () => {
    const config = defaultConfig(preset, null);
    const d = seedData(config, { seed: 42, today });
    assert.ok(d.companies.length >= 30 && d.deals.length >= 30, 'enough to explore');
    // Invented: .example addresses and Ofcom's drama numbers only.
    for (const c of d.companies) {
      assert.match(c.domain, /\.example$/);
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
      assert.ok(t.contact === null || contacts.has(t.contact));
    }
    for (const q of d.quotes) assert.ok(deals.has(q.deal), `${q.number}: its deal exists`);
    for (const e of d.enrollments) {
      assert.ok(contacts.has(e.contact), 'an enrolment’s contact exists');
      assert.ok(d.sequences.some((s) => s.id === e.sequence), 'an enrolment’s sequence exists');
    }
    for (const m of d.meetings) assert.ok(m.deal === null || deals.has(m.deal), 'a meeting’s deal exists');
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
