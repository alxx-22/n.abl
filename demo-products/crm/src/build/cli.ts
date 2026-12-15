// Issues and lists demos, and puts the artifact together.
//
//   npm run scan -- https://example.co.uk          what the scout finds, as JSON
//   npm run demo:new -- --url https://example.co.uk --for "Alex Smith"
//   npm run demo:new -- --company "Halden Ltd" --preset msp     (no website; also hospitality, realestate …)
//   npm run demo:sample [-- --preset hospitality]  the fictional samples, or just one of them
//   npm run demo:new -- --url https://example.co.uk --niche styling            (when the scout picks the wrong niche)
//   npm run demo:list
//   node src/build/cli.ts revoke <key prefix or id>
//   node src/build/cli.ts outcome <key prefix or id> talking|won|lost|quiet ["note"]
//   npm run demo:niches                            which niches win clients, from what came of each demo
//   npm run artifact [-- --only <id,id>]           dist/ ready to publish
//   npm run templates                              templates/: each niche's CRM as a build plan
//
// A key is printed once and never written down: .data/keys.json holds its
// first four characters and the workspace id, which is all list and revoke
// need. Everything under .data/ stays out of the repo.

import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { blankProfile, compileConfig } from '../shared/compile.ts';
import { formatKey, generateKey, normaliseKey, prefixOf, workspaceId } from '../shared/keys.ts';
import { nichesOf } from '../shared/niches/index.ts';
import { PRESET_IDS, presetLabel } from '../shared/presets.ts';
import { hashSeed } from '../shared/random.ts';
import type { BrandProfile, PresetId, WorkspaceFile } from '../shared/types.ts';
import { toProfile } from '../scout/profile.ts';
import { scan, ScoutError } from '../scout/scan.ts';
import { latest, OUTCOME_LABEL, OUTCOMES, reportText, type LedgerEntry, type Outcome } from './ledger.ts';
import { serveDir } from './serve.ts';
import { templateFiles } from './templates.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DATA = join(ROOT, '.data');
const SCANS = join(DATA, 'scans');
const SPACES = join(DATA, 'workspaces');
const LEDGER = join(DATA, 'keys.json');
/** Invented businesses whose made-up websites are read for the samples: one for each kind worth showing. */
const SAMPLES: { preset: PresetId; dir: string; host: string; name: string }[] = [
  { preset: 'msp', dir: 'fixtures/site', host: 'quillfield-it.example', name: 'Quillfield IT' },
  { preset: 'hospitality', dir: 'fixtures/hotel', host: 'wrenmoorhall.example', name: 'Wrenmoor Hall' },
  { preset: 'realestate', dir: 'fixtures/estate', host: 'halverly-estates.example', name: 'Halverly Estates' },
  { preset: 'events', dir: 'fixtures/events', host: 'merrowby.example', name: 'Merrowby Event Styling' },
];

function args(argv: string[]) {
  const flags: Record<string, string | boolean> = {};
  const rest: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const [k, v] = a.slice(2).split('=', 2);
      if (v !== undefined) flags[k] = v;
      else if (argv[i + 1] && !argv[i + 1].startsWith('--')) flags[k] = argv[++i];
      else flags[k] = true;
    } else rest.push(a);
  }
  return { flags, rest };
}

const str = (v: string | boolean | undefined) => (typeof v === 'string' && v.trim() ? v.trim() : null);

async function readLedger(): Promise<LedgerEntry[]> {
  return JSON.parse(await readFile(LEDGER, 'utf8').catch(() => '[]')) as LedgerEntry[];
}

async function writeLedger(list: LedgerEntry[]) {
  await mkdir(DATA, { recursive: true });
  await writeFile(LEDGER, `${JSON.stringify(list, null, 2)}\n`);
}

const stage = (s: string) => process.stderr.write(`  ${s}\n`);

async function issue(profile: BrandProfile, o: { kind: WorkspaceFile['kind']; forName: string | null; days: number; preset?: PresetId | null; niche?: string | null; scouted?: string | null }) {
  if (o.preset) profile = { ...profile, industry: o.preset };
  const config = compileConfig(profile, o.forName, o.niche ?? null);
  const key = generateKey();
  const n = normaliseKey(key)!;
  const id = await workspaceId(n);
  const issued = new Date();
  const expires = new Date(issued.getTime() + o.days * 86400000);
  const ws: WorkspaceFile = {
    v: 2, id, kind: o.kind, for: { name: o.forName, company: profile.name }, issued: issued.toISOString(), expires: expires.toISOString(),
    key_prefix: `DEMO-${prefixOf(n)}`, profile, config, seed: hashSeed(id),
  };
  await mkdir(SPACES, { recursive: true });
  await writeFile(join(SPACES, `${id}.json`), JSON.stringify(ws));
  const ledger = await readLedger();
  ledger.push({ id, prefix: prefixOf(n), kind: o.kind, for: o.forName, company: profile.name, site: profile.site, issued: ws.issued, expires: ws.expires, preset: config.preset, niche: config.niche ?? null, scouted: o.scouted ?? null });
  await writeLedger(ledger);
  return { key: formatKey(n), ws };
}

function summary(ws: WorkspaceFile) {
  const p = ws.profile;
  const t = p.theme;
  const priced = ws.config.products.filter((x) => x.source === 'website').length;
  return [
    `  ${p.name}${p.site ? ` (${p.site})` : ''}: set up as ${presetLabel(ws.config.preset, ws.config.niche)}${p.niche_signals?.length ? `, from words like ${p.niche_signals.slice(0, 3).map((w) => `"${w}"`).join(', ')}` : ''}`,
    `  look: accent ${t?.accent ?? 'default'}, header ${t?.primary ?? 'default'}, font ${t?.font_heading ?? 'default'}, logo ${p.logo ? 'yes' : 'no'}`,
    `  products: ${ws.config.products.length} (${priced} priced from the site), policies ${p.policies.length}, FAQs ${p.faqs.length}`,
    ...p.notes.map((x) => `  note: ${x}`),
  ].join('\n');
}

// ── Commands ──────────────────────────────────────────────────────────────

async function cmdScan(rest: string[], flags: Record<string, string | boolean>) {
  const url = rest[0];
  if (!url) throw new Error('Usage: scan <url>');
  const r = await scan(url, { cacheDir: flags.refresh ? null : SCANS, onStage: stage, noModel: Boolean(flags['no-model']), noRender: Boolean(flags['no-render']) });
  const p = toProfile(r);
  console.log(JSON.stringify({ ...p, logo: p.logo ? `${p.logo.slice(0, 40)}… (${p.logo.length} chars)` : null }, null, 2));
}

async function cmdNew(flags: Record<string, string | boolean>) {
  const url = str(flags.url);
  const company = str(flags.company);
  const preset = str(flags.preset) as PresetId | null;
  if (preset && !PRESET_IDS.includes(preset)) throw new Error(`--preset is one of ${PRESET_IDS.join(', ')}`);
  if (!url && !company) throw new Error('Give --url <their website>, or --company <name> for a demo without one.');
  const kind = (str(flags.kind) ?? 'private') as WorkspaceFile['kind'];
  if (kind !== 'private' && kind !== 'shared') throw new Error('--kind is private (one person) or shared (their team).');
  const days = Number(str(flags.days) ?? (kind === 'shared' ? 30 : 14));
  if (!(days >= 1 && days <= 90)) throw new Error('--days is 1 to 90.');
  const niche = str(flags.niche);
  let profile: BrandProfile;
  if (url) {
    const r = await scan(url, { cacheDir: flags.refresh ? null : SCANS, onStage: stage, noModel: Boolean(flags['no-model']), noRender: Boolean(flags['no-render']) });
    profile = toProfile(r);
    if (company) profile = { ...profile, name: company };
  } else profile = blankProfile(company!, preset ?? 'services');
  const kindOf = preset ?? profile.industry;
  if (niche && !nichesOf(kindOf).some((x) => x.id === niche)) throw new Error(`--niche for ${kindOf} is one of ${nichesOf(kindOf).map((x) => x.id).join(', ')}`);
  // What the scout found by itself, before any --niche: the niche report shows where it was wrong.
  const scouted = url && profile.industry === kindOf ? profile.niche ?? null : null;
  const { key, ws } = await issue(profile, { kind, forName: str(flags.for), days, preset, niche, scouted });
  console.log(`\n${summary(ws)}\n\n  Key: ${key}\n  Open until ${new Date(ws.expires).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. The key is shown once; it is not saved anywhere.\n  Workspace ${ws.id}. Run npm run artifact and publish dist/ to make it live.\n`);
}

/** The fictional Quillfield IT demo: the fixture site, scanned like a real one. */
async function cmdSample(flags: Record<string, string | boolean>) {
  const want = str(flags.preset);
  const picks = want ? SAMPLES.filter((x) => x.preset === want) : SAMPLES;
  if (!picks.length) throw new Error(`--preset is one of ${SAMPLES.map((x) => x.preset).join(', ')}`);
  for (const sample of picks) await issueSample(sample);
  console.log('  The samples never expire in the app and hold nothing real, so these keys can be shared freely.\n  A sample\'s earlier key stops working at the next publish.\n');
}

async function issueSample(sample: (typeof SAMPLES)[number]) {
  const server = await serveDir(join(ROOT, sample.dir));
  try {
    const r = await scan(server.url, { allowPrivate: true, paceMs: 0, noModel: true, onStage: stage });
    const p = toProfile(r);
    if (p.industry !== sample.preset) throw new Error(`${sample.name}'s site was read as ${p.industry}, not ${sample.preset}.`);
    // It was read from a local server: show it as the invented site it is, with no links that lead nowhere.
    const local = new URL(server.url).host;
    const swap = (u: string) => u.replace(`http://${local}`, `https://${sample.host}`);
    const profile: BrandProfile = {
      // A street address or company number could belong to a real firm: leave them out.
      ...p, site: sample.host, url: `https://${sample.host}/`, pricing_url: null, address: null, company_number: null,
      policies: p.policies.map((x) => ({ ...x, url: null })), offering: p.offering.map((o) => ({ ...o, url: null })),
      socials: [], pages_read: p.pages_read.map(swap),
      notes: [...p.notes, `${sample.name} is invented: its website was made up for this demo and read the same way a real one is.`],
    };
    // Only this kind's earlier sample stops working; the other samples keep their keys.
    const ledger = await readLedger();
    for (const e of ledger.filter((x) => x.kind === 'sample' && !x.revoked && (x.preset ?? 'msp') === sample.preset)) {
      e.revoked = new Date().toISOString();
      await rm(join(SPACES, `${e.id}.json`), { force: true });
    }
    await writeLedger(ledger);
    const { key, ws } = await issue(profile, { kind: 'sample', forName: null, days: 365, scouted: p.niche ?? null });
    console.log(`\n${summary(ws)}\n\n  ${sample.name} sample key: ${key}\n`);
  } finally {
    await server.close();
  }
}

async function cmdList() {
  const ledger = await readLedger();
  if (!ledger.length) return console.log('No demos issued yet.');
  const now = Date.now();
  for (const e of ledger) {
    const state = e.revoked ? 'revoked' : e.kind !== 'sample' && Date.parse(e.expires) < now ? 'expired' : 'live';
    const live = existsSync(join(SPACES, `${e.id}.json`));
    const outcome = latest(e);
    const niche = e.preset ? presetLabel(e.preset, e.niche) : 'IT services and MSP';
    console.log(`DEMO-${e.prefix}-…  ${state.padEnd(7)} ${e.kind.padEnd(7)} ${e.company}${e.for ? ` for ${e.for}` : ''}  ${niche}  until ${e.expires.slice(0, 10)}${outcome ? `  ${OUTCOME_LABEL[outcome]}` : ''}  ${e.id}${live ? '' : ' (file gone)'}`);
  }
}

async function cmdRevoke(rest: string[]) {
  const q = (rest[0] ?? '').toUpperCase().replace(/^DEMO-/, '').replace(/-.*$/, '');
  if (!q) throw new Error('Usage: revoke <key prefix like DEMO-K7QX, or workspace id>');
  const ledger = await readLedger();
  const hits = ledger.filter((e) => !e.revoked && (e.prefix === q || e.id === rest[0]));
  if (hits.length !== 1) throw new Error(hits.length ? 'More than one demo matches: use the workspace id.' : 'No live demo matches.');
  hits[0].revoked = new Date().toISOString();
  await rm(join(SPACES, `${hits[0].id}.json`), { force: true });
  await writeLedger(ledger);
  console.log(`Revoked ${hits[0].company}. It stops opening once the artifact is published again.`);
}

/** What came of a demo: in talks, became a client, said no, or went quiet. Kept for the niche report. */
async function cmdOutcome(rest: string[]) {
  const [who, status, ...note] = rest;
  if (!who || !OUTCOMES.includes(status as Outcome)) throw new Error(`Usage: outcome <key prefix like DEMO-K7QX, or workspace id> ${OUTCOMES.join('|')} ["note"]`);
  const q = who.toUpperCase().replace(/^DEMO-/, '').replace(/-.*$/, '');
  const ledger = await readLedger();
  const hits = ledger.filter((e) => e.kind !== 'sample' && (e.prefix === q || e.id === who));
  if (hits.length !== 1) throw new Error(hits.length ? 'More than one demo matches: use the workspace id.' : 'No demo matches. Samples have no outcome.');
  const e = hits[0];
  (e.outcomes ??= []).push({ status: status as Outcome, note: note.join(' ').trim() || null, at: new Date().toISOString() });
  await writeLedger(ledger);
  console.log(`${e.company}: ${OUTCOME_LABEL[status as Outcome]}. Run npm run demo:niches to see where each niche stands.`);
}

/** Which niches to double down on: demos and what came of them, per niche, with the untried ones. */
async function cmdNiches() {
  console.log(reportText(await readLedger()));
}

/** dist/: the built page plus one w/<id>.json per live demo, for publish_files. */
async function cmdArtifact(flags: Record<string, string | boolean>) {
  const web = join(ROOT, 'web/dist');
  if (!existsSync(join(web, 'index.html'))) throw new Error('Build first: npm run build.');
  const out = resolve(ROOT, str(flags.out) ?? 'dist');
  const only = str(flags.only)?.split(',').map((x) => x.trim()) ?? null;
  await rm(out, { recursive: true, force: true });
  await cp(web, out, { recursive: true });
  await mkdir(join(out, 'w'), { recursive: true });
  const ledger = await readLedger();
  const now = Date.now();
  const files = existsSync(SPACES) ? (await readdir(SPACES)).filter((f) => f.endsWith('.json')) : [];
  const included: string[] = [];
  for (const f of files) {
    const id = f.slice(0, -5);
    const e = ledger.find((x) => x.id === id);
    if (!e || e.revoked) continue;
    if (e.kind !== 'sample' && Date.parse(e.expires) < now) continue;
    if (only && !only.includes(id) && !(only.includes('sample') && e.kind === 'sample')) continue;
    await cp(join(SPACES, f), join(out, 'w', f));
    included.push(`  w/${f}  ${e.kind.padEnd(7)} ${e.company}${e.for ? ` for ${e.for}` : ''}`);
  }
  const all = await readdir(out, { recursive: true });
  console.log(`dist/ ready: ${all.length} entries\n${included.join('\n') || '  (no demos: the page opens but no key works)'}`);
}

/** templates/: every niche's demo set-up as a build plan, in Markdown to read and JSON for tools, with an index. */
async function cmdTemplates(flags: Record<string, string | boolean>) {
  const out = resolve(ROOT, str(flags.out) ?? 'templates');
  await rm(out, { recursive: true, force: true });
  const files = templateFiles();
  for (const [path, text] of files) {
    await mkdir(dirname(join(out, path)), { recursive: true });
    await writeFile(join(out, path), text);
  }
  console.log(`templates/ ready: ${[...files.keys()].filter((f) => f.endsWith('.md') && f !== 'README.md').length} niches, each as .md and .json, with README.md as the index.`);
}

async function main() {
  const [cmd, ...argv] = process.argv.slice(2);
  const { flags, rest } = args(argv);
  switch (cmd) {
    case 'scan': return cmdScan(rest, flags);
    case 'new': return cmdNew(flags);
    case 'sample': return cmdSample(flags);
    case 'list': return cmdList();
    case 'revoke': return cmdRevoke(rest);
    case 'outcome': return cmdOutcome(rest);
    case 'niches': return cmdNiches();
    case 'artifact': return cmdArtifact(flags);
    case 'templates': return cmdTemplates(flags);
    default:
      console.log(`Commands: scan <url> · new --url <url> [--for <name>] [--company <name>] [--kind private|shared] [--days 14] [--preset ${PRESET_IDS.join('|')}] [--niche <id>] · sample [--preset ${SAMPLES.map((x) => x.preset).join('|')}] · list · revoke <prefix> · outcome <prefix> ${OUTCOMES.join('|')} ["note"] · niches · artifact [--only <id,…|sample>] · templates`);
  }
}

main().catch((err) => {
  console.error(err instanceof ScoutError ? `The scout could not read that site: ${err.message}` : `Error: ${(err as Error).message}`);
  process.exit(1);
});
