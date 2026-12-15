import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nicheReport, reportText, type LedgerEntry } from '../src/build/ledger.ts';
import { NICHES } from '../src/shared/niches/index.ts';

let n = 0;
const demo = (over: Partial<LedgerEntry>): LedgerEntry => ({
  id: `w${++n}`, prefix: `P${n}`, kind: 'private', for: null, company: `Firm ${n}`, site: `firm${n}.example`,
  issued: '2027-01-01T00:00:00Z', expires: '2027-01-15T00:00:00Z', ...over,
});
const at = '2027-01-10T00:00:00Z';

test('the niche report says which niches win clients, which to rethink and which are untried', () => {
  const ledger: LedgerEntry[] = [
    demo({ preset: 'events', niche: 'styling', scouted: 'styling', outcomes: [{ status: 'talking', note: null, at }, { status: 'won', note: 'Signed for the spring', at }] }),
    demo({ preset: 'events', niche: 'styling', scouted: 'styling', outcomes: [{ status: 'talking', note: null, at }] }),
    demo({ preset: 'events', niche: 'styling', scouted: 'hire', outcomes: [{ status: 'lost', note: null, at }] }),
    ...[0, 1, 2, 3].map((i) => demo({ preset: 'hospitality', niche: 'hotel', scouted: 'hotel', outcomes: [{ status: i % 2 ? 'quiet' : 'lost', note: null, at }] })),
    // From before the niche was kept, and a sample, which is ours and does not count.
    demo({ preset: 'msp' }),
    demo({ preset: 'events', niche: 'styling', kind: 'sample', outcomes: [{ status: 'won', note: null, at }] }),
  ];
  const rows = nicheReport(ledger);
  const styling = rows.find((r) => r.niche === 'styling')!;
  assert.deepEqual([styling.demos, styling.won, styling.talking, styling.lost, styling.scouted], [3, 1, 1, 1, 2]);
  assert.match(styling.verdict, /^Double down/);
  assert.match(rows.find((r) => r.niche === 'hotel')!.verdict, /^Rethink: no clients from 4/);
  assert.match(rows.find((r) => r.preset === 'msp' && r.niche === null)!.label, /niche not recorded/);
  assert.equal(rows.filter((r) => r.niche).length, NICHES.length, 'every niche has a row, tried or not');

  const text = reportText(ledger);
  assert.match(text, /^Demos issued: 8\. Clients won: 1\./);
  // Best first: the niche that wins comes before the one that does not.
  assert.ok(text.indexOf('Venue styling and decor') < text.indexOf('Hotels  '), text);
  assert.match(text, /set up as Venue styling and decor, scout said Marquee, furniture and equipment hire/);
  assert.match(text, new RegExp(`Untried niches \\(${NICHES.length - 2}\\)`));
});

test('with no demos yet, every niche is untried', () => {
  const text = reportText([]);
  assert.match(text, /^Demos issued: 0/);
  assert.match(text, new RegExp(`Untried niches \\(${NICHES.length}\\)`));
});
