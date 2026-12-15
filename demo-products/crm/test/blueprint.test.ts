import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { templateFiles } from '../src/build/templates.ts';
import { blueprint, blueprintMarkdown } from '../src/shared/blueprint.ts';
import { nichesOf } from '../src/shared/niches/index.ts';
import { defaultConfig, PRESET_IDS } from '../src/shared/presets.ts';
import { seedData } from '../src/shared/seed.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DAY = '2027-01-04';

test("every niche's blueprint holds its whole set-up, with nothing left blank", () => {
  for (const preset of PRESET_IDS) {
    for (const niche of nichesOf(preset)) {
      const config = defaultConfig(preset, null, {}, null, niche.id);
      const data = seedData(config, { seed: 3, today: DAY });
      const b = blueprint({ config, data, today: DAY });
      const md = blueprintMarkdown(b);
      const where = `${preset}/${niche.id}`;
      assert.equal(b.niche.id, niche.id, where);
      for (const s of config.pipelines[0].stages) assert.ok(md.includes(`| ${s.label}`), `${where}: stage ${s.label}`);
      for (const p of config.products) assert.ok(md.includes(`| ${p.name} |`), `${where}: product ${p.name}`);
      for (const f of data.forms) assert.ok(md.includes(`**${f.name}**`), `${where}: form ${f.name}`);
      assert.ok(b.workflows.length >= 5 && b.sequences.length >= 3, where);
      assert.ok(b.questions.length >= 8 && b.build.length >= 10, where);
      assert.ok(!/undefined|NaN|\[object|\bnull\b/.test(md), `${where}: ${md.match(/.{0,40}(undefined|NaN|\[object|\bnull\b).{0,40}/)?.[0]}`);
      // A template names people by role: the demo's team is made up.
      for (const m of config.team) assert.ok(!md.includes(m.name), `${where}: ${m.name}`);
      // Every open stage of the main pipeline has its usual meeting.
      assert.ok(b.pipelines[0].stages.every((s) => s.kind !== 'open' || s.meeting), `${where}: a stage with no meeting`);
    }
  }
});

test("a prospect's own plan is theirs: their name, their changes", () => {
  const config = defaultConfig('events', null, {}, null, 'styling');
  config.pipelines[0].stages.splice(1, 0, { id: 'studio', label: 'Studio visit', probability: 20, kind: 'open' });
  config.products = [...config.products, { id: 'px', name: 'Neon sign', description: null, price: 120, unit: 'item', category: 'Lighting', source: 'website' }];
  const data = seedData(config, { seed: 3, today: DAY });
  const md = blueprintMarkdown(blueprint({ config, data, today: DAY }, { business: 'Merrowby Event Styling' }));
  assert.ok(md.startsWith('# Merrowby Event Styling: CRM blueprint'));
  assert.ok(md.includes('| Studio visit |') && md.includes('| Neon sign |'));
  // A stage was added, so the niche's meetings no longer line up with the stages: each gets a meeting by how far along it is.
  const rows = md.split('\n').filter((l) => /^\| (Enquiry|Studio visit|Design consultation|Quote sent|Date held) \|/.test(l));
  assert.equal(rows.length, 5);
  assert.ok(rows.every((l) => !/\|\s*\|$/.test(l)), rows.join('\n'));
  assert.ok(!md.includes('Example prices'), 'their prices are their own');
});

test('templates/ is up to date with the niches (npm run templates rewrites it)', async () => {
  for (const [path, text] of templateFiles()) {
    const onDisk = await readFile(join(ROOT, 'templates', path), 'utf8').catch(() => null);
    assert.equal(onDisk, text, `templates/${path} is out of date: run npm run templates`);
  }
});
