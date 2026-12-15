// A brand profile becomes a workspace's configuration: the preset for its
// kind of business, its own products at its own prices, and its look. Pure,
// so the CLI and the tests use the same code.

import { PRESETS, defaultConfig, presetFor } from './presets.ts';
import type { BrandProfile, CrmConfig, Product } from './types.ts';

const words = (s: string) => new Set((s.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => w.length > 2 || /\d/.test(w)));

/**
 * The words that showed what kind of business it is, each once: to a reader
 * "wedding" and "weddings" are one word. Keeps their order and the first way
 * each is written, so profiles saved before this still read well.
 */
export function signalWords(found: string[]): string[] {
  const seen = new Set<string>();
  return found.filter((w) => {
    const k = w.toLowerCase().replace(/(?<=\w{3})s$/, '');
    return !seen.has(k) && Boolean(seen.add(k));
  });
}

/** The preset's product that shares the most words with this name, if any do. */
function nearestExample(name: string, examples: (typeof PRESETS)[keyof typeof PRESETS]['examples']) {
  const mine = words(name);
  let best: (typeof examples)[number] | null = null;
  let score = 0;
  for (const e of examples) {
    const n = [...words(e.name)].filter((w) => mine.has(w)).length;
    if (n > score) [best, score] = [e, n];
  }
  return best;
}

export function productsFrom(profile: BrandProfile): Product[] | null {
  // The niche's own example products first: a guessed price for a flower wall comes from a stylist's list.
  const examples = presetFor(profile.industry, profile.niche ?? null).examples;
  if (!profile.offering.length) return null;
  const priced = profile.offering.filter((o) => o.price !== null && o.price > 0).sort((a, b) => a.price! - b.price!);
  const middle = priced.length ? priced[Math.floor(priced.length / 2)] : null;
  return profile.offering.slice(0, 8).map((o, i) => {
    if (o.price !== null && o.price > 0) {
      return { id: `p${i + 1}`, name: o.name, description: o.description, price: o.price, unit: o.unit ?? 'one_off', category: o.category, source: 'website' as const, ...(/^(from|starting at|starts at)\b/i.test(o.price_text ?? '') ? { from: true } : {}) };
    }
    // No price on the site: an example price, labelled as one. The preset's product with the
    // same words first (its price and unit belong together), else a middling price from the site.
    const ex = nearestExample(o.name, examples);
    const guess = ex ? { price: ex.price, unit: ex.unit } : middle ? { price: middle.price!, unit: middle.unit ?? 'one_off' } : { price: examples[i % examples.length].price, unit: examples[i % examples.length].unit };
    return { id: `p${i + 1}`, name: o.name, description: o.description ?? ex?.description ?? null, price: guess.price, unit: guess.unit, category: o.category ?? ex?.category ?? null, source: 'guessed' as const };
  });
}

export function compileConfig(profile: BrandProfile, forName?: string | null, niche?: string | null): CrmConfig {
  return defaultConfig(profile.industry, productsFrom(niche ? { ...profile, niche } : profile), { name: forName }, profile, niche ?? profile.niche ?? null);
}

/** A profile with nothing but a name: for a demo built without a website. */
export function blankProfile(name: string, industry: BrandProfile['industry'] = 'services'): BrandProfile {
  return {
    site: null, url: null, scanned_at: null, name, tagline: null, description: null, logo: null, address: null, town: null, phone: null, email: null,
    company_number: null, socials: [], theme: null, industry, industry_signals: [], audience: null, offering: [], pricing_url: null, policies: [], faqs: [],
    tone: null, tools_seen: [], notes: ['Built without a website: the look and the products are the CRM\'s own examples.'], pages_read: [],
  };
}
