import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { industryCounts, pricesIn, policyKind } from '../src/scout/extract.ts';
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

test('rooms are priced by the night, menus and meetings by the head, rents by the month', () => {
  const p = pricesIn('Day delegate rate £55 pp. Rooms from £129 per room per night. Three-course dinner £45 per person. Flats from £950 pcm.');
  assert.deepEqual(p.map((x) => [x.amount, x.unit]), [[55, 'person'], [129, 'night'], [45, 'person'], [950, 'month']]);
});

test('hotels and estate agents are told apart by words only their trades use', () => {
  const hotel = industryCounts('Book your stay at our hotel. Weddings, private dining, meeting rooms and a day delegate rate. Afternoon tea in the garden.');
  assert.ok(hotel.hospitality >= 5 && hotel.realestate === 0, JSON.stringify(hotel));
  const agent = industryCounts('Independent estate agents and letting agents. Book a valuation. Properties for sale and homes to let. Landlords, tenants and tenancy renewals.');
  assert.ok(agent.realestate >= 6 && agent.hospitality === 0, JSON.stringify(agent));
  // Everyday words elsewhere: a software suite, a checkout, "to let you know", a multi-tenant platform.
  const software = industryCounts('Our multi-tenant platform has a full suite of tools. We want to let you know about checkout and our software.');
  assert.equal(software.realestate + software.hospitality, 0, JSON.stringify(software));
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
    assert.equal(p.niche, 'managed-it', 'an all-round support firm, though it also sells security and cloud');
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

/** One of the invented sample sites, read the way the CLI reads it (without a browser or a model). */
async function readSample(dir: string) {
  const server = await serveDir(join(ROOT, 'fixtures', dir));
  try {
    return toProfile(await scan(server.url, { allowPrivate: true, paceMs: 0, noModel: true, noRender: true }));
  } finally {
    await server.close();
  }
}

test('the fictional hotel is read as a hotel: rooms by the night, dining by the head', async () => {
  const p = await readSample('hotel');
  assert.equal(p.name, 'Wrenmoor Hall');
  assert.equal(p.industry, 'hospitality');
  assert.equal(p.niche, 'hotel', 'a hotel that also hosts weddings is still a hotel first');
  // Each word that gave it away is shown once: "weddings", not "weddings", "wedding".
  assert.equal(new Set(p.industry_signals.map((w) => w.replace(/s$/, ''))).size, p.industry_signals.length, p.industry_signals.join(', '));
  // From its Hotel markup: a hotel is not marked up as an Organization.
  assert.equal(p.phone, '0113 496 0418');
  assert.equal(p.town, 'Leeds');
  const offer = (name: string) => p.offering.find((o) => o.name === name);
  assert.deepEqual([offer('Classic double room')?.price, offer('Classic double room')?.unit, offer('Classic double room')?.category], [145, 'night', 'Rates']);
  assert.deepEqual([offer('Day delegate rate')?.price, offer('Day delegate rate')?.unit], [52, 'person']);
  assert.equal(offer('Wedding packages')?.price, 9500);
  // Its weddings page says what it sells, so it is read.
  assert.ok(p.pages_read.some((u) => /\/weddings\/?$/.test(u)));
  assert.ok(p.policies.some((x) => x.kind === 'cancellation' && /12 months/.test(x.summary ?? '')));
  assert.ok(p.faqs.some((f) => /check-in/i.test(f.q)));
  const products = productsFrom(p)!;
  assert.equal(products.find((x) => x.name === 'Wedding packages')?.from, true, '"From £9,500" is the least a wedding costs');
  assert.equal(compileConfig(p, 'Alex Morgan').preset, 'hospitality');
});

test('the fictional venue stylist is read as one: priced by the piece, grouped as its price list groups them', async () => {
  const p = await readSample('events');
  assert.equal(p.name, 'Merrowby Event Styling');
  // It talks about weddings as much as a hotel does, but chair covers and flower walls are a stylist's words.
  assert.equal(p.industry, 'events');
  assert.equal(p.niche, 'styling');
  assert.equal(p.phone, '0161 496 0582');
  assert.equal(p.town, 'Manchester');
  const offer = (name: string) => p.offering.find((o) => o.name === name);
  assert.deepEqual([offer('Chair covers and sashes')?.price, offer('Chair covers and sashes')?.unit, offer('Chair covers and sashes')?.category], [3.5, 'item', 'Tables and chairs']);
  assert.deepEqual([offer('Flower wall')?.unit, offer('Flower wall')?.category], ['item', 'Backdrops']);
  // A card that is one sentence with its price in it still says what the thing is.
  assert.equal(offer('Flower wall')?.description, 'In white, blush or mixed silk flowers.');
  // The last card on a page stops where the page does, before the footer.
  assert.ok(!/fictional|0161/.test(offer('Set-up and breakdown')?.description ?? ''), offer('Set-up and breakdown')?.description ?? '');
  // Periods written in words: "six months", "four weeks".
  assert.ok(p.policies.some((x) => x.kind === 'cancellation' && /six months/.test(x.summary ?? '')));
  assert.ok(p.faqs.some((f) => /damage deposit/i.test(f.q)));
  const config = compileConfig(p, 'Alex Morgan');
  assert.deepEqual([config.preset, config.niche], ['events', 'styling']);
  assert.equal(config.products.find((x) => x.name === 'Full venue styling')?.from, true, '"From £2,400" is the least it costs');
});

test('the fictional estate agent is read as one: fees per sale and per calendar month', async () => {
  const p = await readSample('estate');
  assert.equal(p.name, 'Halverly Estates');
  assert.equal(p.industry, 'realestate');
  // It sells and lets. It says more about lettings, which a lettings-only agent would too, so its sales words decide it.
  assert.equal(p.niche, 'sales-lettings');
  assert.ok(p.niche_signals?.includes('selling your home'), (p.niche_signals ?? []).join(', '));
  assert.equal(p.phone, '0117 496 0731');
  assert.equal(p.town, 'Bristol');
  const offer = (name: string) => p.offering.find((o) => o.name === name);
  assert.deepEqual([offer('Fully managed')?.price, offer('Fully managed')?.unit, offer('Fully managed')?.category], [95, 'month', 'Fees']);
  assert.equal(offer('Tenant find')?.price, 750);
  assert.equal(offer('Selling your home')?.price, 2950);
  assert.ok(p.pages_read.some((u) => /\/lettings\/?$/.test(u)));
  assert.ok(p.policies.some((x) => x.kind === 'complaints' && /15 working days/.test(x.summary ?? '')));
  assert.equal(compileConfig(p, 'Alex Morgan').preset, 'realestate');
  assert.equal(compileConfig(p, 'Alex Morgan').niche, 'sales-lettings');
});
