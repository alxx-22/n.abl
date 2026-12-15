// The record of every demo issued (.data/keys.json) and what came of each: the evidence for which niches to
// double down on and which to drop. Demos are issued by hand, so it is a short list and the report reads it whole.
// What prospects do inside a demo is not here: the artifact keeps that in their own storage, out of our reach.
// Once the demo is hosted, its usage joins this report (BUILD-PLAN.md, section 9).

import { nicheOf, nichesOf } from '../shared/niches/index.ts';
import { PRESET_IDS, PRESETS } from '../shared/presets.ts';
import type { PresetId, WorkspaceFile } from '../shared/types.ts';

export const OUTCOMES = ['talking', 'won', 'lost', 'quiet'] as const;
export type Outcome = (typeof OUTCOMES)[number];
export const OUTCOME_LABEL: Record<Outcome, string> = { talking: 'in talks', won: 'became a client', lost: 'said no', quiet: 'went quiet' };

export interface LedgerEntry {
  id: string;
  prefix: string;
  kind: WorkspaceFile['kind'];
  for: string | null;
  company: string;
  site: string | null;
  issued: string;
  expires: string;
  revoked?: string;
  /** The kind of business; entries from before it was kept are the IT sample. */
  preset?: PresetId;
  /** The niche the demo was set up as. Entries from before it was kept have none. */
  niche?: string | null;
  /** The niche the scout found on their site by itself: null when it could not tell or there was no site. */
  scouted?: string | null;
  /** What came of the demo, newest last. */
  outcomes?: { status: Outcome; note: string | null; at: string }[];
}

export const latest = (e: LedgerEntry): Outcome | null => e.outcomes?.at(-1)?.status ?? null;

export interface NicheRow {
  preset: PresetId;
  niche: string | null;
  label: string;
  demos: number;
  talking: number;
  won: number;
  lost: number;
  quiet: number;
  /** Demos whose site the scout read as this niche by itself. */
  scouted: number;
  verdict: string;
}

/** One row per niche, with or without demos, so the untried ones show too. Samples are ours, so they do not count. */
export function nicheReport(ledger: LedgerEntry[]): NicheRow[] {
  const demos = ledger.filter((e) => e.kind !== 'sample');
  const rows: NicheRow[] = [];
  const row = (preset: PresetId, niche: string | null, label: string) => {
    const known = (e: LedgerEntry) => nichesOf(preset).some((n) => n.id === e.niche);
    const mine = demos.filter((e) => (e.preset ?? 'msp') === preset && (niche === null ? !known(e) : e.niche === niche));
    const count = (o: Outcome) => mine.filter((e) => latest(e) === o).length;
    const r: NicheRow = { preset, niche, label, demos: mine.length, talking: count('talking'), won: count('won'), lost: count('lost'), quiet: count('quiet'), scouted: mine.filter((e) => e.niche && e.scouted === e.niche).length, verdict: '' };
    r.verdict = verdict(r);
    return r;
  };
  for (const preset of PRESET_IDS) {
    for (const n of nichesOf(preset)) rows.push(row(preset, n.id, n.label));
    // Older demos, from before the niche was kept.
    const unknown = row(preset, null, `${PRESETS[preset].label}, niche not recorded`);
    if (unknown.demos) rows.push(unknown);
  }
  return rows;
}

function verdict(r: NicheRow): string {
  const decided = r.won + r.lost + r.quiet;
  if (!r.demos) return 'Untried: no demos yet';
  if (r.won >= 2 || (r.won && r.won / decided >= 0.25)) return 'Double down: it wins clients';
  if (decided >= 4 && !r.won) return `Rethink: no clients from ${decided} decided demos`;
  if (r.talking) return 'Promising: in talks';
  return `Too early: ${r.demos} demo${r.demos === 1 ? '' : 's'}, ${decided ? 'no client yet' : 'no outcome yet'}`;
}

/** The report as a terminal prints it: niches that have been tried first, best first, then the untried. */
export function reportText(ledger: LedgerEntry[]): string {
  const rows = nicheReport(ledger);
  const rate = (r: NicheRow) => (r.won + r.lost + r.quiet ? r.won / (r.won + r.lost + r.quiet) : -1);
  const tried = rows.filter((r) => r.demos).sort((a, b) => rate(b) - rate(a) || b.won - a.won || b.talking - a.talking || b.demos - a.demos);
  const untried = rows.filter((r) => !r.demos);
  const head = ['Niche', 'Kind', 'Demos', 'In talks', 'Clients', 'Said no', 'Quiet', 'Win rate', 'Scout found it', 'Verdict'];
  const lines = tried.map((r) => {
    const decided = r.won + r.lost + r.quiet;
    return [r.label, PRESETS[r.preset].label, r.demos, r.talking, r.won, r.lost, r.quiet, decided ? `${Math.round((r.won / decided) * 100)}%` : '-', r.niche ? `${r.scouted} of ${r.demos}` : '-', r.verdict].map(String);
  });
  const widths = head.map((h, i) => Math.max(h.length, ...lines.map((l) => l[i].length)));
  const fmt = (cells: string[]) => cells.map((c, i) => c.padEnd(widths[i])).join('  ').trimEnd();
  const out: string[] = [];
  const total = ledger.filter((e) => e.kind !== 'sample').length;
  out.push(`Demos issued: ${total}. Clients won: ${rows.reduce((n, r) => n + r.won, 0)}.`, '');
  if (tried.length) out.push(fmt(head), fmt(widths.map((w) => '-'.repeat(w))), ...lines.map(fmt), '');
  // Where the scout read a site as another niche than the demo was set up as: its words for that niche need work.
  const misses = ledger.filter((e) => e.kind !== 'sample' && e.niche && e.site && e.scouted !== e.niche);
  if (misses.length) {
    out.push('The scout read these sites as another niche, or could not tell:');
    for (const e of misses) out.push(`  ${e.company} (${e.site}): set up as ${nicheOf(e.preset ?? 'msp', e.niche)?.label ?? e.niche}, scout said ${e.scouted ? nicheOf(e.preset ?? 'msp', e.scouted)?.label ?? e.scouted : 'nothing'}`);
    out.push('');
  }
  out.push(`Untried niches (${untried.length}): ${untried.map((r) => r.label).join(', ')}.`);
  out.push('', 'Record what came of a demo with: node src/build/cli.ts outcome <key prefix> talking|won|lost|quiet ["note"]');
  return out.join('\n');
}
