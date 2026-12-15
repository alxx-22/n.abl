import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packFor } from '../src/shared/content.ts';
import { NICHES, nicheOf, nicheScores, nichesOf } from '../src/shared/niches/index.ts';
import { defaultConfig, PRESET_IDS, presetFor, presetLabel, UNIT_LABEL } from '../src/shared/presets.ts';

test('every kind of business has niches, the first of them the kind as it stands', () => {
  for (const preset of PRESET_IDS) {
    const list = nichesOf(preset);
    assert.ok(list.length >= 2, `${preset}: ${list.length} niches`);
    assert.equal(list[0].shape, undefined, `${preset}: the first niche changes nothing`);
    assert.equal(new Set(list.map((n) => n.id)).size, list.length, `${preset}: niche ids are unique`);
    assert.equal(nicheOf(preset, 'nonsense')?.id, list[0].id, 'an unknown niche falls back to the first');
    assert.equal(presetLabel(preset, list[0].id), presetLabel(preset, null), 'the first niche is not named twice');
    assert.match(presetLabel(preset, list[1].id), / · /, 'another niche is named beside its kind');
  }
  assert.equal(new Set(NICHES.map((n) => `${n.preset}/${n.id}`)).size, NICHES.length);
  // A demo remembers its niche; one that is not a niche of its kind is dropped for the first.
  assert.equal(defaultConfig('events', null, {}, undefined, 'styling').niche, 'styling');
  assert.equal(defaultConfig('events', null, {}, undefined, 'lettings').niche, 'planner');
});

test('each niche is a working CRM: a pipeline that ends in won and lost, priced products, tickets it can file', () => {
  for (const preset of PRESET_IDS) {
    // quantityRange finds a product's usual quantity by its name, across all of a kind's niches.
    const priced = new Map<string, string>();
    for (const n of nichesOf(preset)) {
      const p = presetFor(preset, n.id);
      const where = `${preset} · ${n.id}`;
      const kinds = p.stages.map((s) => s.kind);
      assert.equal(kinds.filter((k) => k === 'won').length, 1, `${where}: one won stage`);
      assert.equal(kinds.filter((k) => k === 'lost').length, 1, `${where}: one lost stage`);
      assert.deepEqual(kinds.slice(-2).sort(), ['lost', 'won'], `${where}: won and lost come last`);
      assert.equal(new Set(p.stages.map((s) => s.id)).size, p.stages.length, `${where}: stage ids are unique`);
      const open = p.stages.filter((s) => s.kind === 'open');
      assert.ok(open.length >= 3, `${where}: ${open.length} open stages`);
      assert.ok(open.every((s, i) => i === 0 || s.probability > open[i - 1].probability), `${where}: each stage is likelier to win than the last`);
      assert.ok(p.examples.length >= 3, `${where}: ${p.examples.length} products`);
      for (const x of p.examples) {
        assert.ok(x.price > 0 && x.unit !== null && x.unit in UNIT_LABEL, `${where}: ${x.name} has a price and a unit`);
        assert.ok(x.qty[0] >= 1 && x.qty[0] <= x.qty[1], `${where}: ${x.name} has a usual quantity`);
        const how = `${x.unit} ${x.qty.join('-')}`;
        assert.ok((priced.get(x.name) ?? how) === how, `${where}: "${x.name}" is sold differently in another niche`);
        priced.set(x.name, how);
      }
      assert.ok(p.ticket_categories.length >= 5, `${where}: ${p.ticket_categories.length} ticket categories`);
      const pack = packFor(preset, n.id);
      for (const t of pack.tickets) assert.ok(p.ticket_categories.includes(t.category), `${where}: "${t.subject}" is filed under ${t.category}, which it does not have`);
      for (const c of new Set(pack.tickets.map((t) => t.category))) assert.ok(c, `${where}: tickets have categories`);
      const jobs = (pack.sequences ?? []).map((s) => s.for);
      assert.equal(new Set(jobs).size, jobs.length, `${where}: one sequence for each job`);
      if (pack.stage_meetings) assert.equal(pack.stage_meetings.length, open.length, `${where}: a meeting for each open stage`);
      assert.ok(n.words.length >= 4 && n.blurb.length > 20, `${where}: words to be recognised by, and a line to be chosen by`);
    }
  }
});

test('a niche is recognised from its own words', () => {
  for (const preset of PRESET_IDS) {
    for (const n of nichesOf(preset)) {
      const [top] = nicheScores(`${n.label}. ${n.blurb} We offer ${n.words.join(', ')}.`, preset);
      assert.equal(top.niche.id, n.id, `${preset} · ${n.id}: read as ${top.niche.id} (${top.words.join(', ')})`);
    }
  }
});
