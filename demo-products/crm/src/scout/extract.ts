// The scout's reading without a model, for any business that sells to
// businesses: structured data (Organization, Product, Service, Offer,
// FAQPage), meta tags, UK phone numbers, postcodes, email addresses, company
// numbers, social profiles, prices as sites write them, policy pages, the
// tools a site shows it uses, and words that say what kind of business it is.
// Pure and tested (test/extract.test.ts). Ported from the voice agent's
// src/scout/extract.ts, which reads restaurants.

import type { PolicyKind, PresetId, PriceUnit } from '../shared/types.ts';

export const READER = 1;

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', pound: '£', euro: '€', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…', copy: '©', reg: '®', trade: '™' };

export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style|noscript|svg|iframe|template)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(br|\/p|\/div|\/li|\/h\d|\/tr|\/section|\/article|\/header|\/footer|\/dt|\/dd|\/summary|\/details)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
      if (e[0] === '#') {
        const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1));
        return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ' ';
      }
      return ENTITIES[e.toLowerCase()] ?? m;
    })
    .replace(/[ \t\f\v ]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function jsonLd(html: string): any[] {
  const out: any[] = [];
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const flat = (x: any): void => {
        if (Array.isArray(x)) x.forEach(flat);
        else if (x && typeof x === 'object') {
          out.push(x);
          if (Array.isArray(x['@graph'])) x['@graph'].forEach(flat);
        }
      };
      flat(JSON.parse(m[1].trim()));
    } catch {
      /* broken JSON-LD is common; skip it */
    }
  }
  return out;
}

const typeOf = (x: any) => [x?.['@type']].flat().map(String).join(' ');
// A hotel or an estate agent marks itself up as one; a HotelRoom is something it sells, not the business.
const ORG_TYPES = /organization|corporation|localbusiness|professionalservice|store|onlinebusiness|\b(hotel|motel|hostel|resort|lodgingbusiness|bedandbreakfast|realestateagent)\b/i;
// A restaurant or venue is the business only on a site that names nothing else: on a hotel's site it is the hotel's.
const PLACE_TYPES = /\b(restaurant|foodestablishment|eventvenue|barorpub|cafeorcoffeeshop|winery|brewery)\b/i;

function meta(html: string, name: string): string | null {
  const re = new RegExp(`<meta[^>]+(?:name|property)=["']${name}["'][^>]*>`, 'i');
  const tag = re.exec(html)?.[0];
  const c = tag ? /content=["']([^"']*)["']/i.exec(tag)?.[1] : null;
  return c ? htmlToText(c).trim() || null : null;
}

export function absolute(u: string, base: URL): string | null {
  try {
    const x = new URL(u.replace(/&amp;/g, '&'), base);
    return x.protocol === 'http:' || x.protocol === 'https:' ? x.href : null;
  } catch {
    return null;
  }
}

// ── Prices ───────────────────────────────────────────────────────────────

export interface PriceFound {
  amount: number;
  unit: PriceUnit;
  text: string;
}

const AMOUNT = '£\\s?(\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.(\\d{1,2}))?(k)?';
const PRICE_RE = new RegExp(`(?:(from|starting at|starts at|only)\\s+)?${AMOUNT}(\\s*\\+\\s*vat)?([^\\n£]{0,48})`, 'gi');

export function unitOf(after: string): PriceUnit {
  const s = after.toLowerCase();
  const perUser = /(per|\/|a|each)\s*(user|seat|licen[cs]e|person|head|employee|device|endpoint)/.test(s);
  const monthly = /(per|\/|a|each)\s*(month|mo\b|pcm|mth)|monthly|calendar month|p\/m\b|pm\b|\bpcm\b/.test(s);
  // A room is sold by the night, and a menu or a meeting by the head: "£129 per room per night", "£55 pp".
  if (/(per|\/|a)\s*(room\s*(per|\/|a)\s*)?night|nightly/.test(s)) return 'night';
  const perHead = /(per|\/|a|each)\s*(person|head|guest|delegate|cover)|\bpp\b|\bpppn\b/.test(s);
  if (perHead && !monthly) return 'person';
  if (perUser && (monthly || !/year|annum|annual/.test(s))) return 'user_month';
  if (monthly) return 'month';
  if (/(per|\/|a)\s*(year|yr|annum)|annual|yearly|p\.a\./.test(s)) return 'year';
  if (/(per|\/|an?)\s*(hour|hr)\b|hourly/.test(s)) return 'hour';
  if (/(per|\/|a)\s*day|day rate|daily/.test(s)) return 'day';
  // Hired or made by the piece: "£4.20 per chair", "£38 per centrepiece", "£75 each".
  if (/(per|\/|a|each)\s*(item|chair|table|piece|unit|letter|heater|cover|centrepiece|cloth)s?\b|^\s*each\b/.test(s)) return 'item';
  if (/one[- ]?off|once|setup|set-up|fixed fee|per project|project/.test(s)) return /project/.test(s) ? 'project' : 'one_off';
  return null;
}

/** Every price a page writes, with what it is per. Pence-only amounts and prices in sentences about savings are skipped. */
export function pricesIn(text: string): PriceFound[] {
  const out: PriceFound[] = [];
  for (const m of text.matchAll(PRICE_RE)) {
    const whole = Number(m[2].replace(/,/g, ''));
    let amount = whole + (m[3] ? Number(m[3].padEnd(2, '0')) / 100 : 0);
    if (m[4]) amount *= 1000;
    const before = text.slice(Math.max(0, (m.index ?? 0) - 40), m.index ?? 0).toLowerCase();
    if (/sav(e|ing)|worth|cost (you|the uk|businesses)|lose|lost|turnover|revenue|raised|funding|fine/.test(before)) continue;
    if (!amount || amount > 5_000_000) continue;
    // What the price is per runs to the end of its phrase, not into the next sentence.
    const after = (m[6] ?? '').split(/[.,;:!?(]\s|[.;:!?(]$|\s[-–—]\s/)[0];
    const lead = m[1] ? `${m[1]} ` : '';
    const written = m[0].slice(lead.length, m[0].length - (m[6] ?? '').length);
    out.push({ amount, unit: unitOf(after), text: `${lead}${written}${after}`.replace(/\s+/g, ' ').trim().slice(0, 70) });
  }
  return out;
}

// ── Kinds of business ────────────────────────────────────────────────────

const INDUSTRY_WORDS: [PresetId, RegExp][] = [
  ['saas', /\b(saas|software|platform|app\b|api|integrations?|free trial|start (your )?trial|per user|per seat|dashboard|cloud-based|no credit card)\b/gi],
  ['msp', /\b(managed it|it support|managed service|msp|helpdesk|help desk|cyber ?security|microsoft 365|office 365|cyber essentials|network(s|ing)?|backup|disaster recovery|it services|it partner|endpoint)\b/gi],
  ['recruitment', /\b(recruit(ment|ing|er)s?|candidates?|vacanc(y|ies)|talent|hiring|placements?|headhunt|executive search|job seekers?|jobs board|cv)\b/gi],
  ['agency', /\b(agency|marketing|seo|ppc|paid (search|social)|lead generation|demand gen|branding|brand strategy|content marketing|social media|campaigns?|creative|web design|digital marketing|growth marketing)\b/gi],
  // Words that only these trades use: "suite", "checkout", "to let" and "multi-tenant" are everyday words elsewhere.
  ['hospitality', /\b(hotels?|guest ?rooms?|bedrooms (and|&) suites|book (a|your) (room|table|stay)|afternoon tea|restaurant|spa (days?|breaks?|treatments?)|weddings?|wedding venue|banqueting|conference (venue|centre|facilities)|meeting rooms?|private dining|day delegate( rate)?|events? (venue|space)s?|function rooms?|bed (and|&) breakfast|overnight stays?|room rates?|best rate guarantee)\b/gi],
  // Planners, stylists, hire firms, production companies and caterers: words a hotel rarely uses.
  ['events', /\b(wedding planners?|wedding planning|event planners?|event planning|events? (company|agency|management|organisers?|coordinators?)|on[- ]the[- ]day coordinat(ion|or)|venue (styling|stylists?|dressing|decor)|event styling|wedding styl(ing|ists?)|chair covers?|chair sashes|centrepieces?|flower walls?|starlight backdrops?|light[- ]up letters|balloon arch(es)?|marquees?|marquee hire|stretch tents?|tipis?|furniture hire|event hire|equipment hire|dance floors?|audio[- ]visual|av (hire|production)|event production|technical production|staging|stage hire|led (screens?|walls?)|live[- ]?stream(ing)?|event caterers?|event catering|wedding catering|caterers?|canap[eé]s|hog roasts?|grazing tables?|mobile bars?|corporate events?|conference management|awards (dinners?|ceremon(y|ies))|delegate (registration|management))\b/gi],
  ['realestate', /\b(estate agents?|estate agency|letting agents?|lettings|letting (and|&) management|property management|(properties|homes|houses|flats|apartments) (for sale|to (let|rent))|free valuation|instant valuation|book a valuation|market appraisal|landlords?|(?<!multi-)tenants?|tenanc(y|ies)|first[- ]time buyers?|sales progression|new homes|conveyancing|rightmove|zoopla|onthemarket|stamp duty|asking price|right to rent|block management|sell(ing)? your (home|property|house))\b/gi],
];

/** The words that matched for one kind of business, most frequent first: "managed it", "helpdesk". */
export function industryWords(text: string, id: PresetId): string[] {
  const re = INDUSTRY_WORDS.find(([k]) => k === id)?.[1];
  if (!re) return [];
  const counts = new Map<string, number>();
  for (const m of text.match(re) ?? []) counts.set(m.toLowerCase(), (counts.get(m.toLowerCase()) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([w]) => w);
}

export function industryCounts(text: string): Record<PresetId, number> {
  const out: Record<PresetId, number> = { saas: 0, msp: 0, recruitment: 0, agency: 0, hospitality: 0, events: 0, realestate: 0, services: 0 };
  for (const [id, re] of INDUSTRY_WORDS) out[id] = (text.match(re) ?? []).length;
  return out;
}

// ── Tools and policies ───────────────────────────────────────────────────

const TOOLS: [RegExp, string][] = [
  [/js\.hs-scripts\.com|hs-analytics|hsforms|hubspot/i, 'HubSpot'],
  [/salesforce\.com|pardot|webto(lead|case)/i, 'Salesforce'],
  [/pipedrive/i, 'Pipedrive'],
  [/zoho\.(com|eu)\/crm|zohopublic|salesiq/i, 'Zoho'],
  [/intercom(cdn)?\.(io|com)|widget\.intercom/i, 'Intercom'],
  [/drift\.com|js\.driftt/i, 'Drift'],
  [/calendly\.com/i, 'Calendly'],
  [/chilipiper/i, 'Chili Piper'],
  [/js\.stripe\.com|checkout\.stripe/i, 'Stripe'],
  [/cdn\.shopify|myshopify/i, 'Shopify'],
  [/zendesk/i, 'Zendesk'],
  [/freshdesk|freshworks/i, 'Freshworks'],
  [/mailchimp|list-manage\.com/i, 'Mailchimp'],
  [/typeform/i, 'Typeform'],
  [/tawk\.to/i, 'Tawk.to'],
  [/livechatinc|livechat\.com/i, 'LiveChat'],
  [/wp-content|wordpress/i, 'WordPress'],
  [/webflow/i, 'Webflow'],
  [/wixstatic|wix\.com/i, 'Wix'],
  [/squarespace/i, 'Squarespace'],
  [/bullhorn/i, 'Bullhorn'],
  [/vincere/i, 'Vincere'],
  [/xero\.com/i, 'Xero'],
  [/gocardless/i, 'GoCardless'],
];

const POLICY_WORDS: [PolicyKind, RegExp][] = [
  ['terms', /terms( (and|&) conditions| of (service|business|use))?|t&cs?\b|conditions of sale/i],
  ['privacy', /privacy|data protection|gdpr/i],
  ['refunds', /refunds?|returns?/i],
  ['cancellation', /cancell?ation|notice period/i],
  ['sla', /\bsla\b|service level/i],
  ['delivery', /delivery|shipping/i],
  ['payment', /payment terms|billing/i],
  ['warranty', /warrant(y|ies)|guarantee/i],
  ['complaints', /complaints?/i],
  ['cookies', /cookies?/i],
  ['accessibility', /accessibility/i],
  ['security', /security|trust centre|trust center/i],
  ['modern_slavery', /modern slavery/i],
];

export function policyKind(label: string, url: string): PolicyKind | null {
  const path = (() => { try { return new URL(url).pathname; } catch { return ''; } })();
  // "Cyber security" under /services is something they sell, not a policy.
  if (/\/(services?|solutions|products?|features|what-we-do|industries)(\/|$)/i.test(path)) return null;
  const s = `${label} ${path.replace(/[-_/]/g, ' ')}`;
  if (!/polic|terms|privacy|cookie|refund|return|cancel|sla|service level|complain|accessib|modern slavery|legal|gdpr|warrant|guarantee|delivery|shipping|payment|security|trust/i.test(s)) return null;
  for (const [k, re] of POLICY_WORDS) if (re.test(s)) return k;
  return /polic|legal/i.test(s) ? 'other' : null;
}

const SOCIAL: [RegExp, string][] = [
  [/linkedin\.com\/(company|in)\//i, 'LinkedIn'],
  [/(twitter|x)\.com\/[A-Za-z0-9_]+\/?$/i, 'X'],
  [/facebook\.com\//i, 'Facebook'],
  [/instagram\.com\//i, 'Instagram'],
  [/youtube\.com\/(c\/|channel\/|@|user\/)/i, 'YouTube'],
  [/tiktok\.com\/@/i, 'TikTok'],
];

const UK_PHONE = /(?:\+44\s?\(?0?\)?\s?|\b0)(?:\d[\s-]?){9,10}\b/g;
const POSTCODE = /\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})\b/g;
const EMAIL = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const COMPANY_NO = /(?:company|registration|registered)\s*(?:no\.?|number|num)\s*[:.]?\s*((?:SC|NI|OC)?\d{6,8})/i;

// ── Fonts and colours from the page's own styles ─────────────────────────

export function fontsOf(html: string, css = ''): { names: string[]; google: string[] } {
  const out = new Map<string, number>();
  const google: string[] = [];
  const add = (f: string, w = 1) => {
    const name = f.replace(/["']/g, '').replace(/\+/g, ' ').replace(/:.*$/, '').trim();
    if (!name || /^(inherit|initial|sans-serif|serif|monospace|cursive|system-ui|-apple-system|blinkmacsystemfont|segoe ui|roboto|helvetica neue|helvetica|arial|var\(.*|ui-.*|emoji|apple color emoji|segoe ui emoji|segoe ui symbol|noto color emoji|fontawesome.*|font awesome.*|icomoon|dashicons|eicons|glyphicons.*|slick|swiper-icons|wix.*|madefor.*|material (icons|symbols).*)$/i.test(name)) return;
    out.set(name, (out.get(name) ?? 0) + w);
  };
  for (const m of html.matchAll(/fonts\.googleapis\.com\/css2?\?([^"'\s>]+)/gi)) {
    for (const fam of m[1].replace(/&amp;/g, '&').split('&').filter((p) => p.startsWith('family=')).flatMap((p) => p.slice(7).split('|'))) {
      const name = decodeURIComponent(fam).replace(/\+/g, ' ').replace(/:.*$/, '').trim();
      google.push(name);
      add(name, 5);
    }
  }
  const all = `${html}\n${css}`;
  for (const m of all.matchAll(/@font-face\s*{[^}]*font-family:\s*([^;}]+)/gi)) add(m[1].split(',')[0], 2);
  for (const m of all.matchAll(/font-family:\s*([^;}"]+|"[^"]+"[^;}]*)/gi)) add(m[1].split(',')[0], 1);
  return { names: [...out.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k).slice(0, 6), google: [...new Set(google)] };
}

export function isGrey(hex: string): boolean {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return Math.max(r, g, b) - Math.min(r, g, b) < 18;
}

export function coloursOf(html: string, css = ''): Record<string, number> {
  const out: Record<string, number> = {};
  const styles = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>|style=["']([^"']+)["']/gi)].map((m) => m[1] ?? m[2]).join('\n') + css;
  for (const m of styles.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)) {
    let h = m[1].toLowerCase();
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    if (isGrey(`#${h}`)) continue;
    out[`#${h}`] = (out[`#${h}`] ?? 0) + 1;
  }
  return out;
}

// ── One page ─────────────────────────────────────────────────────────────

export interface PageSignals {
  reader: number;
  title: string | null;
  site_name: string | null;
  description: string | null;
  og_image: string | null;
  theme_color: string | null;
  org: { name?: string; legal_name?: string; telephone?: string; email?: string; street?: string; town?: string; postcode?: string; logo?: string; same_as?: string[]; description?: string };
  /** Products, services and offers in the page's structured data. */
  offers: { name: string; description: string | null; price: number | null; unit: PriceUnit; price_text: string | null }[];
  faqs: { q: string; a: string }[];
  headings: { level: number; text: string; after: string }[];
  phones: string[];
  postcodes: string[];
  emails: string[];
  company_number: string | null;
  socials: { kind: string; url: string }[];
  tools: string[];
  prices: PriceFound[];
  industry: Record<PresetId, number>;
  fonts: string[];
  google_fonts: string[];
  colours: Record<string, number>;
  links: { url: string; label: string }[];
  policies: { kind: PolicyKind; url: string; label: string }[];
  logo_candidates: string[];
  stylesheets: string[];
}

export function readPage(html: string, url: string): PageSignals {
  const base = new URL(url);
  const text = htmlToText(html);
  const ld = jsonLd(html);
  const orgLd = ld.find((x) => ORG_TYPES.test(typeOf(x)) && (x.name || x.url)) ?? ld.find((x) => PLACE_TYPES.test(typeOf(x)) && (x.name || x.url)) ?? {};
  const addr = Array.isArray(orgLd.address) ? orgLd.address[0] : orgLd.address;
  const org: PageSignals['org'] = {};
  if (typeof orgLd.name === 'string') org.name = htmlToText(orgLd.name).trim();
  if (typeof orgLd.legalName === 'string') org.legal_name = orgLd.legalName.trim();
  if (typeof orgLd.telephone === 'string') org.telephone = orgLd.telephone.trim();
  if (typeof orgLd.email === 'string') org.email = orgLd.email.replace(/^mailto:/i, '').trim();
  if (typeof orgLd.description === 'string') org.description = htmlToText(orgLd.description).trim().slice(0, 300);
  if (addr && typeof addr === 'object') {
    if (addr.streetAddress) org.street = String(addr.streetAddress).trim();
    if (addr.addressLocality) org.town = String(addr.addressLocality).trim();
    if (addr.postalCode) org.postcode = String(addr.postalCode).trim().toUpperCase();
  }
  const logo = typeof orgLd.logo === 'string' ? orgLd.logo : orgLd.logo?.url;
  if (logo) org.logo = absolute(String(logo), base) ?? undefined;
  if (orgLd.sameAs) org.same_as = [orgLd.sameAs].flat().map(String).slice(0, 8);

  // Offers: Product, Service and SoftwareApplication, with their Offer prices.
  const offers: PageSignals['offers'] = [];
  for (const x of ld) {
    if (!/\b(product|service|softwareapplication|offer)\b/i.test(typeOf(x)) || typeof x.name !== 'string') continue;
    const o = [x.offers].flat().filter(Boolean)[0] ?? (/offer/i.test(typeOf(x)) ? x : null);
    const spec = o?.priceSpecification ? [o.priceSpecification].flat()[0] : null;
    const rawPrice = o?.price ?? o?.lowPrice ?? spec?.price;
    const price = rawPrice !== undefined && Number.isFinite(Number(rawPrice)) ? Number(rawPrice) : null;
    const unitText = [spec?.unitText, spec?.referenceQuantity?.unitText, o?.unitText, spec?.billingDuration].filter(Boolean).join(' ');
    const currency = o?.priceCurrency ?? spec?.priceCurrency;
    if (currency && !/gbp/i.test(String(currency))) continue;
    offers.push({ name: htmlToText(x.name).slice(0, 80), description: typeof x.description === 'string' ? htmlToText(x.description).slice(0, 200) : null, price, unit: unitText ? unitOf(` per ${unitText}`) : null, price_text: price !== null ? `£${price}${unitText ? ` ${unitText}` : ''}` : null });
  }

  // FAQs: FAQPage data, then <details>, then question headings with the paragraph under them.
  const faqs: PageSignals['faqs'] = [];
  for (const x of ld.filter((y) => /faqpage/i.test(typeOf(y)))) {
    for (const q of [x.mainEntity].flat().filter(Boolean)) {
      const a = q.acceptedAnswer?.text;
      if (typeof q.name === 'string' && typeof a === 'string') faqs.push({ q: htmlToText(q.name).slice(0, 200), a: htmlToText(a).slice(0, 500) });
    }
  }
  for (const m of html.matchAll(/<details[^>]*>\s*<summary[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi)) {
    const q = htmlToText(m[1]);
    const a = htmlToText(m[2]);
    if (q.length > 8 && a.length > 8 && !faqs.some((f) => f.q === q)) faqs.push({ q: q.slice(0, 200), a: a.slice(0, 500) });
  }

  const headings: PageSignals['headings'] = [];
  for (const m of html.matchAll(/<h([1-4])[^>]*>([\s\S]*?)<\/h\1>(?=([\s\S]{0,1600}))/gi)) {
    const t = htmlToText(m[2]).replace(/\s+/g, ' ').trim();
    if (!t || t.length > 90) continue;
    // Up to the next heading, or the end of the page's content: the last card on a page is not followed by the footer's words.
    const after = htmlToText(m[3].split(/<h[1-4][^>]*>|<\/main>|<footer\b|<\/article>|<\/section>|<\/body>/i)[0]).replace(/\s+/g, ' ').trim().slice(0, 300);
    headings.push({ level: Number(m[1]), text: t, after });
    if (/\?$/.test(t) && after.length > 20 && !faqs.some((f) => f.q === t)) faqs.push({ q: t, a: after });
  }

  const links: PageSignals['links'] = [];
  const logos: string[] = [];
  const socials: PageSignals['socials'] = [];
  const policies: PageSignals['policies'] = [];
  const emails = new Set<string>();
  for (const m of html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    if (/^mailto:/i.test(m[1])) {
      const e = m[1].slice(7).split('?')[0].trim();
      if (EMAIL.test(e)) emails.add(e.toLowerCase());
      EMAIL.lastIndex = 0;
      continue;
    }
    const u = absolute(m[1], base);
    if (!u) continue;
    const label = htmlToText(m[2]).slice(0, 80);
    links.push({ url: u, label });
    for (const [re, kind] of SOCIAL) if (re.test(u) && !socials.some((s) => s.kind === kind)) socials.push({ kind, url: u.split('?')[0] });
    if (new URL(u).host === base.host && !/^\/(services?|solutions?|products?|features|what-we-do|industries)\//i.test(new URL(u).pathname)) {
      const k = policyKind(label, u);
      if (k && !policies.some((p) => p.url === u)) policies.push({ kind: k, url: u, label: label || k });
    }
  }
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    const src = /\ssrc=["']([^"']+)["']/i.exec(tag)?.[1] ?? /data-src=["']([^"']+)["']/i.exec(tag)?.[1];
    if (src && /logo/i.test(tag)) {
      const u = absolute(src, base);
      if (u) logos.push(u);
    }
  }
  const icon = /<link[^>]+rel=["'](?:apple-touch-icon|icon)["'][^>]*href=["']([^"']+)["']/i.exec(html)?.[1];
  const stylesheets: string[] = [];
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    if (!/rel=["']?stylesheet/i.test(m[0])) continue;
    const href = /href=["']([^"']+)["']/i.exec(m[0])?.[1];
    const u = href ? absolute(href, base) : null;
    if (u && !/fonts\.googleapis|use\.typekit|fontawesome|wp-includes|plugins\/|jquery|bootstrap/i.test(u)) stylesheets.push(u);
  }
  for (const m of text.matchAll(EMAIL)) {
    const e = m[0].toLowerCase();
    if (!/\.(png|jpe?g|webp|svg|gif)$/.test(e) && !/example\.|sentry|wixpress/.test(e)) emails.add(e);
  }
  const phones = [...new Set([...text.matchAll(UK_PHONE)].map((m) => m[0].replace(/[\s-]+/g, ' ').trim()).filter((p) => p.replace(/\D/g, '').length >= 10))].slice(0, 4);
  const postcodes = [...new Set([...text.toUpperCase().matchAll(POSTCODE)].map((m) => `${m[1]} ${m[2]}`))].slice(0, 4);
  const fonts = fontsOf(html);

  return {
    reader: READER,
    title: htmlToText(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '') || null,
    site_name: meta(html, 'og:site_name') ?? meta(html, 'application-name'),
    description: meta(html, 'description') ?? meta(html, 'og:description'),
    og_image: (() => { const x = meta(html, 'og:image'); return x ? absolute(x, base) : null; })(),
    theme_color: (() => { const c = meta(html, 'theme-color'); return c && /^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : null; })(),
    org,
    offers,
    faqs: faqs.slice(0, 20),
    headings: headings.slice(0, 60),
    phones,
    postcodes,
    emails: [...emails].slice(0, 4),
    company_number: COMPANY_NO.exec(text)?.[1] ?? null,
    socials,
    tools: [...new Set(TOOLS.filter(([re]) => re.test(html)).map(([, n]) => n))],
    prices: pricesIn(text),
    industry: industryCounts(text),
    fonts: fonts.names,
    google_fonts: fonts.google,
    colours: coloursOf(html),
    links,
    policies,
    logo_candidates: [...new Set([...logos, ...(icon ? [absolute(icon, base)].filter((x): x is string => Boolean(x)) : [])])],
    stylesheets: [...new Set(stylesheets)].slice(0, 4),
  };
}

/** How much a link is worth reading for a B2B profile. Zero means skip it. */
export function linkScore(url: string, label: string, origin: string): number {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return 0;
  }
  if (u.origin !== origin) return 0;
  if (/\.(jpe?g|png|gif|webp|svg|mp4|zip|ics|pdf)(\?|$)/i.test(u.pathname)) return 0;
  if (/wp-admin|wp-login|\/cart|\/basket|\/checkout|\/account|\/login|\/sign-?in|\/sign-?up|\/register|\/admin|\/feed|\/tag\/|\/category\/|\/author\/|\/page\/\d|\/(blog|news|insights|articles|resources)\/./i.test(u.pathname)) return 0;
  const s = `${u.pathname} ${label}`.toLowerCase();
  let n = 0;
  if (/pricing|prices|plans|packages|cost|fees|rates/.test(s)) n += 7;
  if (/services?|solutions?|products?|features|platform|what we do|how it works|offering/.test(s)) n += 5;
  if (/faq|questions|help/.test(s)) n += 4;
  if (/terms|privacy|refund|cancell?ation|sla|service level|policy|policies|legal|returns|complaints/.test(s)) n += 3;
  if (/about|who we are|our story|company|team/.test(s)) n += 3;
  if (/contact|get in touch|book|demo|quote/.test(s)) n += 3;
  if (/case stud|clients|customers|work\b|portfolio/.test(s)) n += 1;
  if (/industr|sectors|who we help|for-/.test(s)) n += 2;
  // A hotel's rooms, weddings and meetings pages, and an agent's selling and letting pages, say what they sell.
  if (/\b(rooms|stay|accommodation|weddings?|meetings?|conferences?|events|dining|venue|selling|lettings?|landlords?|valuations?|new homes)\b/.test(s)) n += 3;
  // A page one level down a services or products menu is an offering in itself.
  if (/^\/(services?|solutions?|products?|features)\/[^/]+\/?$/.test(u.pathname)) n += 2;
  return n;
}
