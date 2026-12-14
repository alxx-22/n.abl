import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pricesIn, policyKind } from '../src/scout/extract.ts';
import { toProfile } from '../src/scout/profile.ts';
import { scan } from '../src/scout/scan.ts';
import { assertPublicUrl } from '../src/scout/net.ts';
import { serveDir } from '../src/build/serve.ts';
import { compileConfig, productsFrom } from '../src/shared/compile.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

test('prices are read with what they are per', () => {
  const p = pricesIn('Essentials £35 per user per month. Project work £650 per day, quoted after an audit. From £1,450.');
  assert.deepEqual(p.map((x) => [x.amount, x.unit]), [[35, 'user_month'], [650, 'day'], [1450, null]]);
  assert.equal(pricesIn('Our clients save £40k a year on average').length, 0);
  assert.equal(pricesIn('Retainers from £2.5k a month')[0].amount, 2500);
});

test('service pages are not mistaken for policies', () => {
  assert.equal(policyKind('Cyber security', 'https://x.example/services/cyber-security'), null);
  assert.equal(policyKind('Terms and conditions', 'https://x.example/terms'), 'terms');
});

test('private and local addresses are refused', async () => {
  await assert.rejects(assertPublicUrl('http://127.0.0.1/'));
  await assert.rejects(assertPublicUrl('http://10.0.0.5/'));
  await assert.rejects(assertPublicUrl('http://localhost:8080/'));
});

test('the fictional site is read for its brand, offer, prices and policies', async () => {
  const server = await serveDir(join(ROOT, 'fixtures/site'));
  try {
    const r = await scan(server.url, { allowPrivate: true, paceMs: 0, noModel: true, noRender: true });
    const p = toProfile(r);
    assert.equal(p.name, 'Quillfield IT');
    assert.equal(p.industry, 'msp');
    assert.ok(p.industry_signals.includes('managed it'));
    assert.equal(p.phone, '0115 496 0123');
    assert.ok(p.theme?.accent, 'colours from the stylesheet when there is no render');
    assert.ok(Array.isArray(p.theme?.palette) && !p.theme!.palette!.includes(p.theme!.accent!), 'other brand colours, the accent not repeated');
    const essentials = p.offering.find((o) => o.name === 'Essentials');
    assert.equal(essentials?.price, 35);
    assert.equal(essentials?.unit, 'user_month');
    assert.ok(p.policies.some((x) => x.kind === 'terms' && /90 days/.test(x.summary ?? '')));
    assert.ok(p.faqs.length >= 3);
    assert.ok(p.tools_seen.includes('Calendly'));
    // Unpriced services get an example price in a matching unit, and say so.
    const products = productsFrom(p)!;
    const managed = products.find((x) => x.name === 'Managed IT support');
    assert.equal(managed?.source, 'guessed');
    assert.equal(managed?.unit, 'user_month');
    assert.ok(managed!.price < 200);
    assert.equal(compileConfig(p, 'Alex Morgan').team[0].name, 'Alex Morgan');
  } finally {
    await server.close();
  }
});
