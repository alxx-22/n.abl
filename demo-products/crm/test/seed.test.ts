import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runAgents, dealHealth, forecast, briefing, draftFollowUp, isOpen } from '../src/shared/agents.ts';
import { defaultConfig, PRESET_IDS } from '../src/shared/presets.ts';
import { seedData } from '../src/shared/seed.ts';

const today = '2026-12-13'; // a Sunday: weekend handling matters

test('the same seed gives the same data', () => {
  const config = defaultConfig('msp', null, { name: 'Alex Morgan' });
  assert.deepEqual(seedData(config, { seed: 7, today }), seedData(config, { seed: 7, today }));
  assert.notDeepEqual(seedData(config, { seed: 7, today }).companies, seedData(config, { seed: 8, today }).companies);
});

for (const preset of PRESET_IDS) {
  test(`${preset}: the data is invented, consistent and set in the past`, () => {
    const config = defaultConfig(preset, null);
    const d = seedData(config, { seed: 42, today });
    assert.ok(d.companies.length >= 30 && d.deals.length >= 30);
    for (const c of d.companies) assert.match(c.domain, /\.example$/);
    for (const p of d.contacts) {
      assert.match(p.email, /\.example$/);
      assert.match(p.phone, /^(0115 496 0\d{3}|07700 900\d{3}|0\d{2,4} \d{3,4} \d{3,4})$/);
    }
    const ids = new Set(d.companies.map((c) => c.id));
    for (const deal of d.deals) {
      assert.ok(ids.has(deal.company), 'every deal has its company');
      assert.ok(config.stages.some((s) => s.id === deal.stage));
      assert.ok(deal.value > 0 && deal.value < 2_000_000, `${deal.name}: ${deal.value}`);
      assert.ok(deal.created <= today);
    }
    for (const a of d.activities) assert.ok(a.at.slice(0, 10) < today, `history is before today: ${a.at} ${a.subject}`);
    assert.ok(d.tasks.some((t) => !t.done && t.due < today), 'some tasks overdue');
    assert.ok(d.tasks.some((t) => !t.done && t.due === today), 'some tasks due today');
  });
}

test('the agents find the set pieces, and their proposals are stable', () => {
  const config = defaultConfig('saas', null);
  const data = seedData(config, { seed: 3, today });
  const ctx = { data, config, today };
  const a = runAgents(ctx);
  assert.ok(a.some((x) => x.agent === 'chaser' && x.kind === 'send_email'), 'quiet deals get a follow-up');
  assert.ok(a.some((x) => x.kind === 'set_close'), 'a slipped close date gets fixed');
  assert.ok(a.some((x) => x.kind === 'set_next_step'), 'a deal with no next step gets one');
  assert.deepEqual(runAgents(ctx).map((x) => x.id), a.map((x) => x.id));
  // Once decided, a proposal is not made again.
  const decided = { ...ctx, data: { ...data, approvals: [{ ...a[0], status: 'dismissed' as const }] } };
  assert.ok(!runAgents(decided).some((x) => x.id === a[0].id));
});

test('health, the briefing, the forecast and drafts make sense', () => {
  const config = defaultConfig('agency', null);
  const data = seedData(config, { seed: 11, today });
  const ctx = { data, config, today };
  assert.ok(data.deals.filter((d) => isOpen(config, d)).some((d) => dealHealth(d, ctx).health === 'risk'));
  const b = briefing(ctx);
  assert.equal(b.length, 3);
  for (const x of b) assert.ok(x.why.length > 3);
  const f = forecast(ctx);
  assert.ok(f.weighted > 0 && f.weighted < f.open);
  const draft = draftFollowUp(b[0].deal, ctx, 0);
  assert.doesNotMatch(draft.body, /just checking in|bumping/i);
  assert.match(draft.to, /\.example$/);
});
