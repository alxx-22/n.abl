// A scan becomes the BrandProfile the CRM wears: structured data first, then
// patterns, then the model, each value marked with where it came from. Prices
// are never invented: an offering the site gives no price for keeps a blank
// price here, and the workspace compiler (shared/compile.ts) gives it an
// example price that the demo labels as one.

import { signalWords } from '../shared/compile.ts';
import { nicheScores, nichesOf } from '../shared/niches/index.ts';
import { industryWords, pricesIn, type PageSignals } from './extract.ts';
import type { Page, ScanResult } from './scan.ts';
import type { BrandProfile, Offering, Policy, PolicyKind, PresetId } from '../shared/types.ts';

const POLICY_TITLE: Record<PolicyKind, string> = {
  terms: 'Terms and conditions', privacy: 'Privacy policy', refunds: 'Refunds and returns', cancellation: 'Cancellation', sla: 'Service levels',
  delivery: 'Delivery', payment: 'Payment terms', warranty: 'Guarantee', complaints: 'Complaints', cookies: 'Cookies', accessibility: 'Accessibility',
  security: 'Security', modern_slavery: 'Modern slavery statement', other: 'Policy',
};

/** Squashed whitespace, cut at a word (or sentence) boundary under n characters. */
export function clean(s: string | null | undefined, n = 200): string | null {
  const t = (s ?? '').replace(/\s+/g, ' ').trim();
  if (!t) return null;
  if (t.length <= n) return t;
  const cut = t.slice(0, n);
  const sentence = cut.lastIndexOf('. ');
  if (sentence > n * 0.5) return cut.slice(0, sentence + 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > n * 0.5 ? cut.slice(0, space) : cut).replace(/[,;:\-–—]$/, '')}…`;
}

export function industryOf(pages: Page[], model: ScanResult['model']): { industry: PresetId; signals: string[] } {
  const totals: Record<PresetId, number> = { saas: 0, msp: 0, recruitment: 0, agency: 0, hospitality: 0, events: 0, realestate: 0, services: 0 };
  pages.forEach((p, i) => {
    for (const [k, n] of Object.entries(p.signals.industry) as [PresetId, number][]) totals[k] += n * (i === 0 ? 2 : 1);
  });
  const ranked = (Object.entries(totals) as [PresetId, number][]).filter(([k]) => k !== 'services').sort((a, b) => b[1] - a[1]);
  // What the prospect sees: the words on their own site that made the call.
  const wordsFor = (id: PresetId) => signalWords(industryWords(pages.map((p) => p.text).join(' '), id)).slice(0, 5);
  if (model?.industry) return { industry: model.industry, signals: wordsFor(model.industry) };
  const [top, second] = ranked;
  // A clear lead, or it is a general services business.
  if (top[1] >= 6 && top[1] >= (second?.[1] ?? 0) * 1.4) return { industry: top[0], signals: wordsFor(top[0]) };
  return { industry: 'services', signals: [] };
}

/**
 * The niche within the kind of business: the model's pick where it made one,
 * else the niche whose own words the site uses clearly most ("chair covers",
 * "flower wall"). Null when the site does not say, so the wizard asks.
 */
export function nicheFrom(pages: Page[], industry: PresetId, model: ScanResult['model']): { niche: string | null; signals: string[] } {
  const own = nichesOf(industry);
  if (!own.length) return { niche: null, signals: [] };
  // The home page counts twice, as it does for the kind of business.
  const text = pages.map((p, i) => (i === 0 ? `${p.text}\n${p.text}` : p.text)).join('\n');
  const scores = nicheScores(text, industry);
  const picked = model?.niche && own.some((n) => n.id === model.niche) ? model.niche : null;
  if (picked) return { niche: picked, signals: signalWords(scores.find((s) => s.niche.id === picked)?.words ?? []).slice(0, 5) };
  const pick = (s: (typeof scores)[number]) => ({ niche: s.niche.id, signals: signalWords(s.words).slice(0, 5) });
  const [top, second] = scores;
  if (top && top.score >= 3 && top.score >= (second?.score ?? 0) * 1.4) return pick(top);
  // No clear winner. The first niche is the kind's all-round form (an agent who sells and lets), which does a bit of
  // everything the others do, so a site that shows it plainly is that, even when one side of it is talked about more.
  const general = scores.find((s) => s.niche.id === own[0]!.id);
  if (general && general.score >= 3) return pick(general);
  return { niche: null, signals: [] };
}

/**
 * What a price card says besides its price. Its sentences without a price, else the rest of the one with it:
 * "£395 each, in white, blush or mixed silk flowers." says "In white, blush or mixed silk flowers."
 */
export function blurbOf(after: string): string | null {
  const sentences = after.split(/(?<=[.!?])\s+/);
  const plain = sentences.filter((x) => !x.includes('£')).join(' ');
  if (plain) return clean(plain, 110);
  const rest = (sentences[0] ?? '')
    .replace(/^(from|only|just|starting at)?\s*£[\d,]+(\.\d+)?k?(\s*\+\s*vat)?(\s*(?:(?:per|an?|each)\s+|\/\s*)(?:calendar\s+)?[a-z]+)*(\s+each)?/i, '')
    .replace(/^[\s,:;–—-]+/, '');
  return rest ? clean(rest.charAt(0).toUpperCase() + rest.slice(1), 110) : null;
}

function offeringsFrom(pages: Page[], model: ScanResult['model']): Offering[] {
  const out: Offering[] = [];
  const seen = new Set<string>();
  const push = (o: Offering) => {
    const k = o.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!k || seen.has(k) || out.length >= 8) return;
    seen.add(k);
    out.push(o);
  };
  // 1. Structured data.
  for (const p of pages) for (const o of p.signals.offers) {
    push({ name: o.name, description: o.description, price_text: o.price_text, price: o.price, unit: o.unit, category: null, source: 'website', url: p.url });
  }
  // 2. Plan cards on a pricing page: a heading with a price under it.
  for (const p of pages.filter((x) => /pric|plans|packages|fees|rates/i.test(new URL(x.url).pathname))) {
    // Named as the site names the page: a hotel's rates, an agent's fees, a software firm's plans.
    const path = new URL(p.url).pathname;
    const category = /fees/i.test(path) ? 'Fees' : /rates/i.test(path) ? 'Rates' : /packages/i.test(path) ? 'Packages' : /prices|price-list/i.test(path) ? 'Prices' : 'Plans';
    // A heading with no price over a group of priced ones names that group, as a price list does: "Backdrops", "Tables and chairs".
    let section: { text: string; level: number } | null = null;
    for (const h of p.signals.headings) {
      if (h.level < 2 || h.text.length > 40 || /pric|plan|faq|question|compare|feature/i.test(h.text)) continue;
      const price = pricesIn(h.after)[0];
      if (!price) {
        if (h.text.length <= 30 && !/[?!]/.test(h.text)) section = { text: h.text, level: h.level };
        continue;
      }
      const group = section && section.level < h.level ? section.text : category;
      push({ name: h.text, description: blurbOf(h.after), price_text: price.text, price: price.amount, unit: price.unit, category: group, source: 'website', url: p.url });
    }
  }
  // 3. The model's list, its prices checked against what the pages wrote.
  for (const o of model?.offering ?? []) {
    const price = o.price_text ? pricesIn(o.price_text)[0] ?? null : null;
    push({ name: clean(o.name, 60) ?? '', description: clean(o.description, 120), price_text: price ? clean(o.price_text, 70) : null, price: price?.amount ?? null, unit: price?.unit ?? null, category: clean(o.category, 30), source: 'website' });
  }
  // 4. Services pages: each page one level down a services menu is an offering.
  for (const p of pages.slice(1)) {
    const path = new URL(p.url).pathname;
    if (!/^\/(services?|solutions?|products?|what-we-do)\/[^/]+\/?$/i.test(path)) continue;
    const h1 = p.signals.headings.find((h) => h.level === 1) ?? p.signals.headings[0];
    const name = clean(h1?.text ?? p.signals.title?.split(/\s[|\-–—]\s/)[0], 60);
    if (!name) continue;
    const price = pricesIn(p.text.slice(0, 4000))[0];
    push({ name, description: clean(h1?.after, 120), price_text: price?.text ?? null, price: price?.amount ?? null, unit: price?.unit ?? null, category: 'Services', source: 'website', url: p.url });
  }
  // 5. A services index with a short list of headings.
  if (out.length < 2) {
    const idx = pages.find((p) => /^\/(services?|solutions?|what-we-do|products?)\/?$/i.test(new URL(p.url).pathname));
    // Names of services, not marketing lines: short, capitalised, no quotes or questions.
    const nameLike = (t: string) => t.length <= 50 && t.split(/\s+/).length <= 6 && /^[A-Z0-9]/.test(t) && !/[?"“”‘’']|^(which|what|why|how|from|whatever|a |an |the |our |we |your |get |let)/i.test(t) && !/contact|get in touch|clients|testimonials|faq|pricing|about/i.test(t);
    const hs = idx?.signals.headings.filter((h) => h.level >= 2 && h.level <= 3 && nameLike(h.text)) ?? [];
    if (hs.length >= 2 && hs.length <= 10) for (const h of hs) push({ name: h.text, description: clean(h.after, 120), price_text: null, price: null, unit: null, category: 'Services', source: 'website', url: idx!.url });
  }
  return out;
}

function policiesFrom(pages: Page[], model: ScanResult['model']): Policy[] {
  const byKind = new Map<PolicyKind, Policy>();
  for (const p of pages) for (const l of p.signals.policies) {
    if (!byKind.has(l.kind)) byKind.set(l.kind, { kind: l.kind, title: POLICY_TITLE[l.kind], url: l.url, summary: null, source: 'website' });
  }
  // A sentence from a policy page that was read, where it states a period or a refund.
  for (const p of pages) {
    const pol = [...byKind.values()].find((x) => x.url && x.url.replace(/\/$/, '') === p.url.replace(/\/$/, ''));
    if (!pol || pol.summary) continue;
    // Periods written in words count too: British terms often say "six months" or "four weeks".
    const line = p.text.split(/(?<=[.!?])\s+|\n+/).find((s) => /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fourteen|fifteen|twenty|thirty|sixty|ninety)\s*(days?|weeks?|months?|hours?|working days)\b/i.test(s) && /notice|cancel|refund|terminat|response|pay|invoice|renew|deposit|balance|due/i.test(s) && s.length < 260);
    if (line) pol.summary = clean(line, 240);
  }
  for (const m of model?.policies ?? []) {
    const k = m.kind as PolicyKind;
    const cur = byKind.get(k);
    if (cur && !cur.summary) cur.summary = clean(m.summary, 240);
    else if (!cur && m.summary) byKind.set(k, { kind: k, title: POLICY_TITLE[k] ?? 'Policy', url: null, summary: clean(m.summary, 240), source: 'website' });
  }
  const order: PolicyKind[] = ['terms', 'cancellation', 'refunds', 'sla', 'payment', 'warranty', 'delivery', 'complaints', 'security', 'privacy', 'cookies', 'accessibility', 'modern_slavery', 'other'];
  return [...byKind.values()].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)).slice(0, 8);
}

export function toProfile(r: ScanResult): BrandProfile {
  const home = r.pages[0];
  const all = <K extends keyof PageSignals>(k: K) => r.pages.map((p) => p.signals[k]);
  const org = Object.assign({}, ...all('org').reverse(), home.signals.org) as PageSignals['org'];
  const name = clean(org.name ?? r.model?.name ?? home.signals.site_name ?? home.signals.title?.split(/\s[|\-–—:]\s/)[0], 60) ?? r.site;
  const emails = [...new Set(all('emails').flat())];
  const email = org.email ?? emails.find((e) => /^(hello|info|sales|enquiries|contact|team)@/.test(e)) ?? emails[0] ?? null;
  const phones = [...new Set(all('phones').flat())];
  const socials: BrandProfile['socials'] = [];
  for (const s of all('socials').flat()) if (!socials.some((x) => x.kind === s.kind)) socials.push(s);
  const { industry, signals } = industryOf(r.pages, r.model);
  const niche = nicheFrom(r.pages, industry, r.model);
  const faqs: BrandProfile['faqs'] = [];
  for (const f of [...all('faqs').flat(), ...(r.model?.faqs ?? [])]) {
    if (faqs.length >= 10) break;
    if (f.q && f.a && !faqs.some((x) => x.q.toLowerCase() === f.q.toLowerCase())) faqs.push({ q: f.q.slice(0, 200), a: f.a.slice(0, 500) });
  }
  const pricing = r.pages.find((p) => /pric|plans|packages/i.test(new URL(p.url).pathname));
  const notes = [...r.notes];
  const offering = offeringsFrom(r.pages, r.model);
  if (!offering.length) notes.push('No products or services were clear from the site, so the demo starts with example ones.');
  else if (!offering.some((o) => o.price !== null)) notes.push('The site gives no prices, so deal values use example prices. Add yours in Settings.');
  return {
    site: r.site,
    url: r.url,
    scanned_at: r.scanned_at,
    name,
    tagline: clean(r.model?.tagline, 120) ?? (() => {
      const h1 = home.signals.headings.find((h) => h.level === 1)?.text;
      return h1 && h1.length <= 80 && !/welcome|home/i.test(h1) ? h1 : clean(home.signals.description, 120);
    })(),
    description: clean(r.model?.summary ?? org.description ?? home.signals.description, 300),
    logo: r.logo,
    address: clean([org.street, org.postcode ?? all('postcodes').flat()[0]].filter(Boolean).join(', '), 160),
    town: clean(org.town, 40),
    phone: clean(org.telephone ?? phones[0], 20),
    email,
    company_number: all('company_number').find(Boolean) ?? null,
    socials: socials.slice(0, 6),
    theme: r.theme,
    industry,
    industry_signals: signals,
    niche: niche.niche,
    niche_signals: niche.signals,
    audience: clean(r.model?.audience, 80),
    offering,
    pricing_url: pricing?.url ?? null,
    policies: policiesFrom(r.pages, r.model),
    faqs,
    tone: clean(r.model?.tone, 60),
    tools_seen: [...new Set(all('tools').flat())],
    notes,
    pages_read: r.pages.map((p) => p.url),
  };
}
