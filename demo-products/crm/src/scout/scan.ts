// One scan of a prospect's site, as the voice agent's scout does it
// (voice-agent/src/scout/scan.ts), for a business that sells to businesses:
//
//   1. Fetch    robots.txt respected, an honest user agent, one request a
//               second, the home page plus up to twelve pages picked from the
//               links and sitemap: pricing, services, about, FAQs, policies.
//   2. Render   the home page in headless Chromium for the colours, fonts
//               and logo it really shows (render.ts), when Chromium is here.
//   3. Extract  structured data, contact details, prices, policies, tools and
//               the words that say what kind of business it is (extract.ts).
//   4. Model    optional: one small call that fills the gaps (model.ts).
//   5. Keep     the result cached in .data/scans for 14 days.
//
// profile.ts turns the result into the BrandProfile the CRM wears.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { READER, coloursOf, fontsOf, htmlToText, linkScore, readPage, type PageSignals } from './extract.ts';
import { askProfile, modelConfigured, type ModelConfig, type ModelOut } from './model.ts';
import { fetchChecked, imageAsDataUrl, robots, assertPublicUrl } from './net.ts';
import { renderPage, themeFrom, type Rendered } from './render.ts';
import type { Theme } from '../shared/types.ts';

export const CACHE_DAYS = 14;
const MAX_PAGES = 12;
const MAX_HTML = 1_500_000;
const MAX_TOTAL = 8_000_000;
const PACE_MS = 1000;

export interface Page {
  url: string;
  signals: PageSignals;
  text: string;
}

export interface ScanResult {
  reader: number;
  site: string;
  url: string;
  scanned_at: string;
  pages: Page[];
  theme: Theme | null;
  logo: string | null;
  model: ModelOut | null;
  notes: string[];
  requests: number;
}

export class ScoutError extends Error {}

export const siteOf = (u: URL) => u.host.replace(/^www\./, '').toLowerCase();

export interface ScanOptions {
  /** Tests read a local site. */
  allowPrivate?: boolean;
  paceMs?: number;
  cacheDir?: string | null;
  /** Skip the render even when Chromium is here (tests that do not need colours). */
  noRender?: boolean;
  /** Skip the model even when one is configured. */
  noModel?: boolean;
  /** The model to use instead of the one in the environment (the demo server's). */
  model?: ModelConfig;
  onStage?: (stage: string) => void;
}

const BLOCKED = /just a moment|checking your browser|verify you are human|captcha|access denied|attention required|enable javascript and cookies/i;

export async function scan(raw: string, opts: ScanOptions = {}): Promise<ScanResult> {
  const input = raw.trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(input) && !/^https?:\/\//i.test(input)) throw new ScoutError('Only ordinary http(s) websites.');
  let start: URL;
  try {
    start = await assertPublicUrl(input, opts.allowPrivate);
  } catch (err) {
    const m = (err as Error).message;
    throw new ScoutError(/ENOTFOUND|EAI_AGAIN|getaddrinfo/.test(m) ? 'We could not find that website. Check the address.' : m);
  }
  const site = siteOf(start);
  const cacheFile = opts.cacheDir ? join(opts.cacheDir, `${site.replace(/[^a-z0-9.-]/g, '_')}.json`) : null;
  if (cacheFile) {
    const cached = await readFile(cacheFile, 'utf8').then((s) => JSON.parse(s) as ScanResult).catch(() => null);
    if (cached && cached.reader === READER && Date.now() - Date.parse(cached.scanned_at) < CACHE_DAYS * 86400000) return cached;
  }
  const result = await runScan(start, opts);
  if (cacheFile) {
    await mkdir(opts.cacheDir!, { recursive: true });
    await writeFile(cacheFile, JSON.stringify(result));
  }
  return result;
}

async function runScan(start: URL, opts: ScanOptions): Promise<ScanResult> {
  const { allowPrivate } = opts;
  const pace = opts.paceMs ?? PACE_MS;
  const stage = (s: string) => opts.onStage?.(s);
  const pages: Page[] = [];
  const notes: string[] = [];
  let total = 0;
  let requests = 0;
  let last = 0;
  const politely = async () => {
    const wait = last + pace - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    last = Date.now();
  };
  const getHtml = async (url: string): Promise<Page | null> => {
    await politely();
    requests++;
    const r = await fetchChecked(url, 'text/html,application/xhtml+xml', MAX_HTML, allowPrivate);
    if (!r) return null;
    total += r.body.length;
    if (r.status >= 400) return { url: r.url, signals: readPage('', r.url), text: `HTTP ${r.status}` };
    if (!/html/i.test(r.type)) return null;
    const html = r.body.toString('utf8');
    return { url: r.url, signals: readPage(html, r.url), text: htmlToText(html).slice(0, 60000) };
  };

  // 1. robots.txt and the home page.
  stage('Reading your home page');
  const rules = await robots(start, allowPrivate);
  requests++;
  const allowed = (u: string) => {
    try {
      const p = new URL(u).pathname;
      return !rules.disallow.some((d) => (d !== '/' ? p.startsWith(d) : true));
    } catch {
      return false;
    }
  };
  if (!allowed(start.href)) throw new ScoutError('The site asks robots not to read it, so we have not.');
  const home = await getHtml(start.href);
  if (!home) throw new ScoutError('The site did not answer.');
  if (/^HTTP (403|401|429|503)/.test(home.text)) throw new ScoutError('The site turned us away: it has bot protection, which we respect.');
  if (/^HTTP \d+/.test(home.text)) throw new ScoutError(`The site answered with an error (${home.text.slice(5)}).`);
  pages.push(home);
  const origin = new URL(home.url).origin;

  // 2. The pages worth reading: pricing, services, about, FAQs and policies.
  stage('Finding your pricing, services and policies');
  const candidates = new Map<string, number>();
  const key = (u: string) => u.replace(/#.*$/, '').replace(/\/$/, '');
  for (const l of home.signals.links) {
    const s = linkScore(l.url, l.label, origin);
    if (s > 0) candidates.set(key(l.url), Math.max(s, candidates.get(key(l.url)) ?? 0));
  }
  for (const sm of (rules.sitemaps.length ? rules.sitemaps.slice(0, 2) : ['/sitemap.xml']).map((x) => new URL(x, origin).href)) {
    await politely();
    requests++;
    const r = await fetchChecked(sm, 'application/xml,text/xml', 2_000_000, allowPrivate);
    if (!r || r.status >= 400) continue;
    for (const m of r.body.toString('utf8').matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
      let u: string;
      try {
        u = new URL(m[1].replace(/&amp;/g, '&'), origin).href;
      } catch {
        continue;
      }
      const s = linkScore(u, '', origin) - 1; // a link someone chose to show beats a sitemap entry
      if (s > 0 && !candidates.has(key(u))) candidates.set(key(u), s);
      if (candidates.size > 300) break;
    }
  }
  // At most two policy pages: the terms, and the one most likely to hold notice periods or refunds.
  const picks = [...candidates.entries()].filter(([u]) => u !== key(home.url) && allowed(u)).sort((a, b) => b[1] - a[1]).map(([u]) => u);
  const policyish = (u: string) => /terms|privacy|cookie|refund|cancel|sla|legal|polic|complaint|modern-slavery|accessib/i.test(u);
  const chosen = [...picks.filter((u) => !policyish(u)).slice(0, MAX_PAGES - 2), ...picks.filter((u) => policyish(u) && !/privacy|cookie|accessib|slavery/i.test(u)).slice(0, 2)];
  for (const u of chosen) {
    if (total > MAX_TOTAL) break;
    const p = await getHtml(u);
    if (p && !/^HTTP \d+/.test(p.text)) {
      pages.push(p);
      stage(`Reading ${new URL(p.url).pathname}`);
    }
  }

  // A services or pricing index links to its own pages: read those too, in what budget is left.
  const read = new Set(pages.map((p) => key(p.url)));
  const second = new Map<string, number>();
  for (const p of pages.slice(1)) {
    if (!/^\/(services?|solutions?|products?|what-we-do|pricing|plans)\/?$/i.test(new URL(p.url).pathname)) continue;
    for (const l of p.signals.links) {
      const k = key(l.url);
      const s = linkScore(l.url, l.label, origin);
      if (s >= 5 && !read.has(k) && allowed(k)) second.set(k, Math.max(s, second.get(k) ?? 0));
    }
  }
  for (const u of [...second.entries()].sort((a, b) => b[1] - a[1]).map(([u]) => u).slice(0, Math.max(0, MAX_PAGES + 1 - pages.length))) {
    if (total > MAX_TOTAL) break;
    const p = await getHtml(u);
    if (p && !/^HTTP \d+/.test(p.text)) {
      pages.push(p);
      stage(`Reading ${new URL(p.url).pathname}`);
    }
  }

  // 3. The look, rendered when Chromium is here.
  stage('Looking at your colours, fonts and logo');
  let rendered: Rendered | null = opts.noRender ? null : await renderPage(home.url, { allowPrivate }).catch(() => null);
  if (BLOCKED.test(home.text.slice(0, 2000)) && (!rendered || BLOCKED.test(rendered.text.slice(0, 2000)))) {
    throw new ScoutError('The site turned us away: it has bot protection, which we respect.');
  }
  if (rendered && home.text.length < 400 && rendered.text.length > home.text.length) home.text = rendered.text;
  // No render: the site's own stylesheets give fonts and colours instead.
  let cssFonts: string[] = [];
  const cssColours: Record<string, number> = {};
  if (!rendered) {
    if (!opts.noRender) notes.push('Colours were read from the site\'s stylesheets, not a rendered page.');
    for (const sheet of home.signals.stylesheets.slice(0, 2)) {
      await politely();
      requests++;
      const r = await fetchChecked(sheet, 'text/css', 600_000, allowPrivate);
      if (!r || r.status >= 400) continue;
      const css = r.body.toString('utf8');
      cssFonts = [...new Set([...cssFonts, ...fontsOf('', css).names])];
      for (const [c, n] of Object.entries(coloursOf('', css))) cssColours[c] = (cssColours[c] ?? 0) + n;
    }
  }
  const theme = themeFrom(rendered, {
    theme_color: home.signals.theme_color,
    colours: pages.slice(0, 3).reduce<Record<string, number>>((acc, p) => {
      for (const [c, n] of Object.entries(p.signals.colours)) acc[c] = (acc[c] ?? 0) + n;
      return acc;
    }, { ...cssColours }),
    fonts: [...new Set([...home.signals.fonts, ...cssFonts])],
    google: home.signals.google_fonts,
  });
  let logo = rendered?.logo ?? null;
  for (const src of [home.signals.org.logo, ...home.signals.logo_candidates].filter((x): x is string => Boolean(x))) {
    if (logo) break;
    requests++;
    logo = await imageAsDataUrl(src, allowPrivate);
  }

  // 4. The model, for the gaps.
  let model: ModelOut | null = null;
  if (!opts.noModel && modelConfigured(opts.model)) {
    stage('Putting it together');
    try {
      requests++;
      model = await askProfile(digest(pages), opts.model);
    } catch (err) {
      console.warn(`scout ${home.url}: model: ${(err as Error).message.slice(0, 200)}`);
      notes.push(/429|quota/i.test((err as Error).message) ? 'Some details could not be read this time (the free model limit was reached).' : 'Some details could not be read by the model; the code-only reading stands.');
    }
  }

  return { reader: READER, site: siteOf(start), url: home.url, scanned_at: new Date().toISOString(), pages, theme, logo, model, notes, requests };
}

/** What the model sees: never the whole site, at most about 4,000 tokens. */
export function digest(pages: Page[]): string {
  const out: string[] = [];
  const home = pages[0];
  out.push(`Site: ${home.url}`);
  if (home.signals.title) out.push(`Title: ${home.signals.title}`);
  if (home.signals.description) out.push(`Description: ${home.signals.description}`);
  if (Object.keys(home.signals.org).length) out.push(`Structured data: ${JSON.stringify(home.signals.org)}`);
  const offers = pages.flatMap((p) => p.signals.offers);
  if (offers.length) out.push(`Offers in structured data: ${JSON.stringify(offers.slice(0, 10))}`);
  const prices = [...new Set(pages.flatMap((p) => p.signals.prices.map((x) => x.text)))];
  if (prices.length) out.push(`Prices seen: ${prices.slice(0, 20).join(' | ')}`);
  out.push(`\n=== ${home.url} ===\n${home.text.slice(0, 3000)}`);
  for (const p of pages.slice(1)) {
    const policy = /terms|refund|cancel|sla|polic|legal|complaint/i.test(p.url);
    const body = policy
      ? p.text.split(/(?<=[.!?])\s+|\n+/).filter((s) => /notice|cancel|refund|terminat|days|month|response|hours|payment|invoice|renew|guarantee|liabil/i.test(s) && s.length < 400).join(' ').slice(0, 1200)
      : p.text.slice(0, 1600);
    if (body) out.push(`\n=== ${p.url} ===\n${body}`);
  }
  return out.join('\n').slice(0, 16000);
}
