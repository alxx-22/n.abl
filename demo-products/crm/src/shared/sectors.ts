// What makes a hotel's or an estate agent's demo look like theirs. Some clients
// are people, not firms: a couple getting married, a family selling their home.
// A booking has guests and an event date; an instruction has an address, an
// asking price or a rent, and a fee worked out from them. Buyers looking for a
// home register without a client record and come to viewings. seed.ts asks
// here first and keeps its own B2B shapes for the other presets. Every address
// is made up: invented street names, house numbers and no postcodes.

import { lineValue, quantityRange } from './presets.ts';
import { addDays, day, daysBetween, parseDay, stamp, weekday } from './random.ts';
import { FIRST, TOWNS, ago, ahead, dayAgo, newPerson, newPhone, weighted, type Build } from './seed-kit.ts';
import type { Company, Contact, Custom, Deal, LineItem, PresetId, Product } from './types.ts';

export interface Person { first: string; last: string }

/** The parts of a deal a sector decides: what it is called, what is on it and what it is worth. */
export interface DealShape { name: string; items: LineItem[]; value: number; custom: Custom }

export interface Sector {
  /** A won, open or lost deal for this client. `close` is when it closed or is due to. */
  deal(b: Build, company: Company, type: Deal['type'], close: string, open: boolean): DealShape;
  /** What a customer is worth a year: a firm's room nights, a landlord's management fees. */
  arr(b: Build, company: Company): number;
  /** A contact's custom fields: their role in a booking, or whether they sell or let. */
  contact(b: Build, company: Company, k: number): Custom;
  /** Anything else the sector needs once the rest is seeded. */
  after?(b: Build): void;
}

const MAILBOXES = ['mailbox.example', 'inbox.example', 'homemail.example', 'post.example'];
export const mailbox = (b: Build) => b.r.pick(MAILBOXES);

/** A personal address on a reserved domain, for a client who is a person. */
export function personalEmail(b: Build, p: Person): string {
  return `${p.first}.${p.last}@${mailbox(b)}`.toLowerCase().replace(/'/g, '');
}

/** The people behind a private client, and what the record is called: "Olivia and James Harris". */
export function privateClient(b: Build, sector: string): { name: string; people: Person[] } {
  const { r } = b;
  const one = newPerson(b);
  const couple = sector === 'Wedding' || (/vendor|landlord/i.test(sector) && r.chance(0.55));
  if (!couple) return { name: `${one.first} ${one.last}`, people: [one] };
  if (sector === 'Wedding') {
    const two = newPerson(b);
    return { name: `${one.first} ${one.last} and ${two.first} ${two.last}`, people: [one, two] };
  }
  let first = r.pick(FIRST);
  for (let i = 0; (first === one.first || b.people.has(`${first} ${one.last}`)) && i < 20; i++) first = r.pick(FIRST);
  b.people.add(`${first} ${one.last}`);
  return { name: `${one.first} and ${first} ${one.last}`, people: [one, { first, last: one.last }] };
}

/** Whether this kind of client only ever buys once: a past vendor, a wedding couple. */
export const buysOnce = (b: Build, c: Pick<Company, 'sector' | 'private'>) => Boolean(c.private && b.preset.private?.once.includes(c.sector));

// ── Shared helpers ───────────────────────────────────────────────────────

type Kinds = [string, RegExp][];

/** What sort of thing a product is, from its name and category: "wedding", "rooms", "sale". */
function kindOf(p: Product, kinds: Kinds, fallback: (p: Product) => string): string {
  const text = `${p.name} ${p.category ?? ''}`;
  return kinds.find(([, re]) => re.test(text))?.[0] ?? fallback(p);
}

function catalogue(b: Build, kinds: Kinds, fallback: (p: Product) => string): Map<string, Product[]> {
  const out = new Map<string, Product[]>();
  for (const p of b.config.products.filter((x) => x.active !== false)) {
    const k = kindOf(p, kinds, fallback);
    out.set(k, [...(out.get(k) ?? []), p]);
  }
  return out;
}

/** A kind this client buys, weighted, from the kinds the business sells; any kind if none fit. */
function choose(b: Build, have: Map<string, Product[]>, prefs: [string, number][]): string | null {
  const ok = prefs.filter(([k]) => have.has(k));
  if (ok.length) return weighted(b.r, ok.map(([k]) => k), ok.map(([, w]) => w));
  return have.size ? b.r.pick([...have.keys()]) : null;
}

const short = (c: Company) => c.name.replace(/ (Ltd|LLP|Group)$/, '');
const round = (n: number, to: number) => Math.round(n / to) * to;
const on = (base: string, days: number) => day(addDays(base, days));
/** The next given weekday (0 Sunday … 6 Saturday) on or after a date. */
const next = (iso: string, dow: number) => {
  const d = parseDay(iso);
  d.setDate(d.getDate() + ((dow - d.getDay() + 7) % 7));
  return day(d);
};
const value = (b: Build, items: LineItem[]) => Math.round(items.reduce((s, it) => {
  const p = b.config.products.find((x) => x.id === it.product);
  return s + (p ? lineValue(p, it.qty, it.price, it.discount) : 0);
}, 0));

// ── Hotels, venues and hospitality ───────────────────────────────────────

const VENUE_KINDS: Kinds = [
  ['wedding', /wedding|ceremony|civil partnership/i],
  ['party', /christmas|festive|part(y|ies)|new year|celebration/i],
  ['dining', /dining|dinner|lunch|afternoon tea|menu|restaurant|banquet/i],
  ['meeting', /delegate|meeting|conference|event|hire|away day|training/i],
  ['rooms', /room rate|corporate rate|accommodation|bedroom|\bstay|overnight|b&b|bed and breakfast|\brooms?\b/i],
];
const venueFallback = (p: Product) => (p.unit === 'night' ? 'rooms' : 'meeting');

const DAY_EVENTS = ['board away day', 'client seminar', 'team away day', 'graduate induction', 'product launch', 'training day'];
const STAY_EVENTS = ['annual conference', 'sales kick-off', 'leadership offsite', 'partner summit', 'training course'];
const DINNERS = ['client dinner', 'board dinner', 'awards dinner', 'retirement dinner'];
const MEALS = ['50th birthday dinner', 'christening lunch', 'anniversary dinner', 'retirement lunch'];
const PARTIES = ['40th birthday party', '18th birthday party', 'retirement party', 'engagement party'];
// An afternoon tea is named as one: no "awards dinner" served as scones.
const TEAS = ['client afternoon tea', 'team afternoon tea', 'thank-you afternoon tea'];
const PRIVATE_TEAS = ['birthday afternoon tea', 'baby shower afternoon tea', 'christening afternoon tea'];

/** Surnames on a private record: "Clarke and Reid", or "Harris" for a couple who share one. */
function surnames(b: Build, c: Company): string {
  const lasts = [...new Set(b.data.contacts.filter((x) => x.company === c.id).map((x) => x.last))];
  return lasts.length ? lasts.join(' and ') : c.name;
}

const hospitality: Sector = {
  deal(b, company, type, close, open): DealShape {
    const { r } = b;
    const have = catalogue(b, VENUE_KINDS, venueFallback);
    const kind = type === 'renewal' ? choose(b, have, [['rooms', 1]])
      : company.sector === 'Wedding' ? choose(b, have, [['wedding', 1]])
      : company.sector === 'Private party' ? choose(b, have, [['dining', 3], ['party', 2]])
      : company.sector === 'Event agency' ? choose(b, have, [['meeting', 1]])
      : company.sector === 'Travel management' ? choose(b, have, [['rooms', 1]])
      : choose(b, have, [['meeting', 45], ['rooms', 20], ['party', 20], ['dining', 15]]);
    const product = kind ? r.pick(have.get(kind)!) : null;
    if (!product) return { name: `${short(company)}: booking`, items: [], value: r.int(4, 40) * 250, custom: {} };
    const [lo, hi] = quantityRange(b.config.preset, product);
    // A rate renewal is this year's room nights again, give or take. A package (a wedding, exclusive use) is booked once.
    const once = !['night', 'person', 'day', 'hour'].includes(product.unit ?? '');
    const qty = type === 'renewal' && company.arr && product.unit === 'night' ? Math.max(10, Math.round((company.arr / product.price) * (0.95 + r.next() * 0.15))) : once ? (r.int(lo, hi), 1) : Math.max(1, r.int(lo, hi));
    const items: LineItem[] = [{ product: product.id, qty, price: product.price }];
    // Rooms for the wedding party or the speakers, now and then.
    const rooms = have.get('rooms')?.[0];
    const stay = /24|residential|overnight|conference/i.test(product.name);
    if (rooms && rooms !== product && ((kind === 'wedding' && r.chance(0.4)) || (kind === 'meeting' && !stay && r.chance(0.25)))) items.push({ product: rooms.id, qty: r.int(6, 30), price: rooms.price });

    const base = open ? b.today : close;
    const year = (iso: string) => parseDay(iso).getFullYear() + (parseDay(iso).getMonth() >= 9 ? 1 : 0);
    const rate = type === 'renewal' || /corporate|rate|account/i.test(product.name);
    let name: string;
    let eventType: string;
    let date: string | null;
    let guests: number | null = product.unit === 'person' ? qty : null;
    switch (kind) {
      case 'wedding':
        name = `${surnames(b, company)} wedding`;
        eventType = 'Wedding';
        date = next(on(base, open ? r.int(200, 520) : r.int(90, 400)), 6);
        break;
      case 'party': {
        const christmas = /christmas|festive/i.test(product.name);
        name = company.private ? `${company.name}: ${r.pick(christmas ? ['family Christmas party', 'Christmas get-together'] : PARTIES)}` : `${short(company)}: ${christmas ? 'Christmas party' : 'summer party'}`;
        eventType = 'Party';
        // A Christmas party is the next December: in November and December, firms book next year's.
        const y = parseDay(base).getFullYear() + (parseDay(base).getMonth() >= 10 ? 1 : 0);
        date = christmas ? next(`${y}-12-0${r.pick([1, 2, 8, 9])}`, 5) : next(on(base, open ? r.int(30, 150) : r.int(14, 90)), 5);
        break;
      }
      case 'dining': {
        const tea = /afternoon tea|cream tea/i.test(product.name);
        name = company.private ? `${company.name}: ${r.pick(tea ? PRIVATE_TEAS : MEALS)}` : `${short(company)}: ${r.pick(tea ? TEAS : DINNERS)}`;
        eventType = 'Private dining';
        date = next(on(base, open ? r.int(14, 120) : r.int(7, 60)), r.pick([4, 5, 6]));
        break;
      }
      case 'rooms':
        if (rate) {
          name = `${short(company)}: corporate rate ${year(type === 'renewal' ? close : base)}`;
          eventType = 'Corporate rate';
          date = null;
          guests = null;
        } else {
          name = `${short(company)}: group stay`;
          eventType = 'Group stay';
          date = day(weekday(addDays(base, open ? r.int(20, 150) : r.int(7, 90))));
          guests = Math.max(6, Math.round(qty / r.int(2, 3)));
        }
        break;
      default:
        name = `${short(company)}: ${r.pick(stay ? STAY_EVENTS : DAY_EVENTS)}`;
        eventType = stay || qty >= 60 ? 'Conference' : 'Meeting';
        date = day(weekday(addDays(base, open ? r.int(30, 180) : r.int(14, 120))));
    }
    return { name, items, value: value(b, items), custom: { event_type: eventType, event_date: date, guests } };
  },
  arr(b, company) {
    if (company.private) return 0;
    const rooms = catalogue(b, VENUE_KINDS, venueFallback).get('rooms')?.[0];
    return rooms ? Math.round(rooms.price * b.r.int(60, 500)) : b.r.int(6, 40) * 1000;
  },
  contact(b, company, k) {
    if (company.private) return { role: 'Decision maker' };
    return { role: company.sector === 'Travel management' ? 'Travel manager' : company.sector === 'Event agency' ? 'Event organiser' : k === 0 ? 'Booker' : b.r.pick(['Decision maker', 'Event organiser', 'Accounts']) };
  },
};

// ── Real estate and lettings ─────────────────────────────────────────────

const AGENCY_KINDS: Kinds = [
  ['newhomes', /new homes?|new build|development|plots?|\bland\b/i],
  ['renewal', /renewal|renew/i],
  ['managed', /managed|management|rent collection/i],
  ['let', /\blet|letting|tenant|rental|\brent/i],
  ['sale', /sale|sell|sold|agency|valuation|estate/i],
];
const agencyFallback = (p: Product) => (p.unit === 'month' ? 'managed' : 'sale');

const STREETS = ['Larkspur', 'Linnet', 'Sorrel', 'Foxglove', 'Juniper', 'Kestrel', 'Bramble', 'Heron', 'Thistle', 'Rowan', 'Alder', 'Bluebell', 'Hawthorn', 'Chestnut', 'Wrenfield', 'Pelham', 'Cranmer', 'Granby', 'Ashby', 'Elmtree', 'Saxon', 'Lavender', 'Primrose', 'Fernbank', 'Beacon', 'Copperfield', 'Holly', 'Marlowe', 'Teasel', 'Damson'];
const STREET_TYPES = ['Road', 'Street', 'Avenue', 'Lane', 'Close', 'Grove', 'Crescent', 'Gardens', 'Way', 'Drive'];
const BLOCKS = ['Wren Court', 'Linden House', 'Heron Court', 'Chestnut House', 'The Old Bakery', 'Quayside Lofts', 'Albion Mansions', 'Kestrel House', 'Sorrel Court', 'Foundry Lofts', 'Mill View', 'Larch House'];
const SITES = ['Fields', 'Park', 'Gardens', 'Meadows', 'Place', 'Rise', 'Green'];
const SALE_TYPES: [string, number][] = [['Semi-detached', 30], ['Terraced', 25], ['Detached', 18], ['Flat', 17], ['Bungalow', 10]];
const LET_TYPES: [string, number][] = [['Flat', 50], ['Terraced', 25], ['Semi-detached', 18], ['Detached', 7]];
const BEDS: Record<string, [number, number]> = { Flat: [1, 2], Terraced: [2, 3], 'Semi-detached': [2, 4], Detached: [3, 5], Bungalow: [2, 3] };
/** Pounds: a base and so much a bedroom, before the area. */
const PRICE: Record<string, [number, number]> = { Flat: [110000, 50000], Terraced: [125000, 48000], 'Semi-detached': [150000, 55000], Detached: [190000, 78000], Bungalow: [150000, 62000] };
const RENT: Record<string, [number, number]> = { Flat: [500, 320], Terraced: [560, 270], 'Semi-detached': [600, 280], Detached: [700, 320], Bungalow: [600, 260] };
/** How dear homes are in each town next to the middle of the country. */
const AREA: Record<string, number> = { London: 2, Reading: 1.35, 'Stratford-upon-Avon': 1.3, Bristol: 1.25, Edinburgh: 1.2, Manchester: 1.05, Leeds: 0.95, Birmingham: 0.95, Cardiff: 0.95, Nottingham: 0.9, Leicester: 0.9, Derby: 0.85, Sheffield: 0.85, Glasgow: 0.8, Liverpool: 0.8, Newcastle: 0.8 };

/** Addresses already used in this demo, and each client's let homes, so a renewal names a home the client has. */
const used = new WeakMap<Build, { addresses: Set<string>; homes: Map<string, string[]> }>();
function state(b: Build) {
  let s = used.get(b);
  if (!s) used.set(b, (s = { addresses: new Set(), homes: new Map() }));
  return s;
}

function address(b: Build, type: string): string {
  const { r } = b;
  const { addresses } = state(b);
  const street = () => `${r.pick(STREETS)} ${r.pick(STREET_TYPES)}`;
  for (let i = 0; i < 40; i++) {
    const a = type === 'Flat'
      ? (r.chance(0.5) ? `Flat ${r.int(1, 24)}, ${r.pick(BLOCKS)}` : `Flat ${r.int(1, 6)}, ${r.int(2, 140)} ${street()}`)
      : `${r.int(1, 160)} ${street()}`;
    if (!addresses.has(a)) {
      addresses.add(a);
      return a;
    }
  }
  return `${r.int(161, 240)} ${street()}`;
}

/** A home: its type, bedrooms, what it would sell for and what it would let for in this town. */
function home(b: Build, town: string, types: [string, number][]) {
  const { r } = b;
  const type = weighted(r, types.map(([t]) => t), types.map(([, w]) => w));
  const [lo, hi] = BEDS[type] ?? [2, 3];
  const beds = r.int(lo, hi);
  const area = AREA[town] ?? 1;
  const wobble = () => 0.92 + r.next() * 0.16;
  const [pb, pr] = PRICE[type] ?? PRICE.Terraced;
  const [rb, rr] = RENT[type] ?? RENT.Terraced;
  return { type, beds, price: round((pb + pr * beds) * area * wobble(), 5000), rent: round((rb + rr * beds) * area ** 0.9 * wobble(), 25) };
}

/** A website's few-thousand-pound new homes fee is for each plot sold ("£1,500 a plot"), not for the whole site. */
const perPlot = (p: Product | null) => Boolean(p && p.source === 'website' && p.price < 5000);

/** Homes buyers view and make offers on: one for sale, or a plot or show home on a new development. */
const forSale = (d: Deal) => d.custom.instruction === 'Sale' || d.custom.instruction === 'New homes';

const realestate: Sector = {
  deal(b, company, type) {
    const { r } = b;
    const have = catalogue(b, AGENCY_KINDS, agencyFallback);
    const s = company.sector;
    const kind = type === 'renewal' ? 'renewal'
      : s === 'Private vendor' ? choose(b, have, [['sale', 1]])
      : s === 'Private landlord' ? choose(b, have, [['managed', 55], ['let', 45]])
      : /portfolio|investor|housing/i.test(s) ? choose(b, have, [['managed', 65], ['let', 35]])
      : s === 'Developer' ? choose(b, have, [['newhomes', 60], ['sale', 40]])
      : /relocation|tenant/i.test(s) ? choose(b, have, [['let', 1]])
      : choose(b, have, [['sale', 3], ['let', 1]]);
    const pick = (k: string) => have.get(k)?.[0] ?? null;
    const many = /portfolio|investor|housing/i.test(s);
    const homes = state(b).homes;
    const remember = (a: string) => homes.set(company.id, [...(homes.get(company.id) ?? []), a]);

    if (kind === 'newhomes' && pick('newhomes')) {
      const p = pick('newhomes')!;
      const plots = r.int(12, 48);
      const items: LineItem[] = perPlot(p) ? [{ product: p.id, qty: plots, price: p.price }] : [{ product: p.id, qty: 1, price: p.source === 'website' ? p.price : round(p.price * (0.6 + plots / 48), 500) }];
      return { name: `${r.pick(STREETS)} ${r.pick(SITES)}: new homes (${plots} plots)`, items, value: value(b, items), custom: { instruction: 'New homes', property_type: null, bedrooms: null, price: null, rent: null, fee_pct: null } };
    }
    if (kind === 'sale' || kind === null || (kind === 'newhomes' && !pick('newhomes'))) {
      const saleP = pick('sale');
      // A developer's single plot is new homes work, charged at the site's rate for a plot where it has one.
      const dev = s === 'Developer';
      const plotP = dev && perPlot(pick('newhomes')) ? pick('newhomes') : null;
      const p = plotP ?? saleP ?? b.config.products[0];
      const h = home(b, company.town, s === 'Developer' ? [['Detached', 3], ['Semi-detached', 2]] : SALE_TYPES);
      const price = s === 'Developer' ? round(h.price * 1.1, 5000) : h.price;
      const drawn = weighted(r, [1, 1.2, 1.25, 1.5], [2, 4, 2, 1]);
      // Developers selling plot by plot pay about half the rate of a one-off sale.
      const pct = dev ? drawn / 2 : drawn;
      // The website's own fee wins: a fixed fee as it stands, a "from" fee as the least it charges.
      const own = plotP ?? (saleP?.source === 'website' ? saleP : null);
      const fee = own ? (own.from ? Math.max(own.price, round((price * pct) / 100, 10)) : own.price) : round((price * pct) / 100, 10);
      const name = dev ? `Plot ${r.int(1, 60)}, ${r.pick(STREETS)} ${r.pick(SITES)}` : address(b, h.type);
      return { name, items: p ? [{ product: p.id, qty: 1, price: fee }] : [], value: fee, custom: { instruction: dev ? 'New homes' : 'Sale', property_type: h.type, bedrooms: h.beds, price, rent: null, fee_pct: own && !own.from ? null : pct } };
    }
    // Lettings: one home, or a block for a landlord with several.
    const h = home(b, company.town, many ? [['Flat', 1]] : LET_TYPES);
    const units = many ? r.int(3, 8) : 1;
    const block = many ? `Flats 1 to ${units}, ${r.pick(BLOCKS)}` : null;
    const where = type === 'renewal' && homes.get(company.id)?.length ? r.pick(homes.get(company.id)!) : block ?? address(b, h.type);
    const rent = h.rent * units;
    const managedP = pick('managed');
    if (kind === 'renewal') {
      const renewP = pick('renewal');
      const managedNow = Boolean(company.arr && managedP);
      // The renewal is worth this home's fees for another year, not the landlord's whole portfolio.
      const here = Number(/^Flats 1 to (\d+)/.exec(where)?.[1] ?? 0) || 1;
      const rentHere = h.rent * here;
      const items: LineItem[] = [];
      if (renewP) items.push({ product: renewP.id, qty: here, price: renewP.price });
      if (managedNow) items.push({ product: managedP!.id, qty: 12, price: managedP!.source === 'website' && managedP!.unit === 'month' ? managedP!.price * here : Math.round((rentHere * 12) / 100) });
      return { name: `${where.replace(/ \((managed|to let)\)$/, '')}: tenancy renewal`, items, value: value(b, items) || 180, custom: { instruction: managedNow ? 'Fully managed' : 'Let only', property_type: h.type, bedrooms: h.beds, price: null, rent: rentHere, fee_pct: managedNow ? 12 : null } };
    }
    if (kind === 'managed' && managedP) {
      const pct = weighted(r, [10, 12, 15], [1, 3, 1]);
      const monthly = managedP.source === 'website' && managedP.unit === 'month' ? managedP.price * units : Math.round((rent * pct) / 100);
      const items: LineItem[] = [{ product: managedP.id, qty: 12, price: monthly }];
      remember(where);
      return { name: `${where} (managed)`, items, value: value(b, items), custom: { instruction: 'Fully managed', property_type: h.type, bedrooms: h.beds, price: null, rent, fee_pct: pct } };
    }
    const letP = pick('let') ?? managedP ?? b.config.products[0];
    const fee = letP?.source === 'website' && letP.unit !== 'month' ? letP.price * units : rent;
    remember(where);
    return { name: `${where} (to let)`, items: letP ? [{ product: letP.id, qty: 1, price: fee }] : [], value: fee, custom: { instruction: 'Let only', property_type: h.type, bedrooms: h.beds, price: null, rent, fee_pct: null } };
  },
  arr(b, company) {
    const { r } = b;
    const managed = catalogue(b, AGENCY_KINDS, agencyFallback).get('managed')?.[0];
    const monthly = managed?.price ?? 150;
    if (company.sector === 'Private landlord') return r.chance(0.6) ? Math.round(monthly * r.int(9, 13) / 10) * 12 : 0;
    if (/portfolio|investor|housing/i.test(company.sector)) return monthly * r.int(3, 25) * 12;
    if (/relocation|tenant/i.test(company.sector)) return r.int(4, 20) * 1000;
    return 0;
  },
  contact(_b, company) {
    const s = company.sector;
    const role = s === 'Private vendor' ? 'Vendor' : /landlord|investor|housing/i.test(s) ? 'Landlord' : s === 'Developer' ? 'Developer' : /relocation/i.test(s) ? 'Agent' : /tenant/i.test(s) ? 'Tenant' : 'Vendor';
    return { role, budget: null, position: null };
  },
  after(b) {
    applicants(b);
  },
};

const VIEWING_NOTES = [
  'Liked the garden; not sure about the size of the second bedroom.',
  'Booked a second viewing for Saturday.',
  'Not for them: too close to the main road.',
  'Keen; speaking to their broker before making an offer.',
  'Loved it. Expect an offer by Monday.',
  'Good light, but the kitchen needs work. Thinking it over.',
];

/**
 * Buyers and renters looking for a home: contacts with no client record, who
 * register their budget and position, view homes on the market and make the
 * offers on the ones that are agreed.
 */
function applicants(b: Build) {
  const { r, config, data } = b;
  const main = config.pipelines[0];
  const open = main.stages.filter((s) => s.kind === 'open');
  const at = (d: Deal) => open.findIndex((s) => s.id === d.stage);
  const market = open.findIndex((s) => /market/i.test(s.label));
  const live = data.deals.filter((d) => d.pipeline === main.id && market >= 0 && at(d) === market);
  const agreed = data.deals.filter((d) => d.pipeline === main.id && market >= 0 && at(d) > market);
  const people: Contact[] = [];
  const total = b.n(16);
  for (let i = 0; i < total; i++) {
    const p = newPerson(b);
    const buyer = r.chance(0.65);
    const [town] = r.pick(TOWNS);
    const budget = round((AREA[town] ?? 1) * r.int(150, 520) * 1000, 5000);
    const contact: Contact = {
      id: b.next('p'), company: null, first: p.first, last: p.last, title: buyer ? 'Buyer' : 'Renter',
      email: personalEmail(b, p), phone: newPhone(b, town, true), owner: r.chance(0.85) ? r.pick(b.sales) : null,
      created: dayAgo(b, r.int(2, 70)), lifecycle: weighted(r, ['lead', 'mql'] as const, [3, 1]),
      lead_status: weighted(r, ['New', 'Attempting to contact', 'Connected', 'Qualified'], [1, 1, 3, 2]),
      source: weighted(r, ['Portal enquiry', 'Board in the street', 'Referral'], [5, 2, 1]), form: null, campaign: null, opt_in: r.chance(0.8),
      tags: [buyer ? 'Buyer' : 'Renter'],
      custom: { role: buyer ? 'Buyer' : 'Tenant', budget: buyer ? budget : null, position: buyer ? weighted(r, ['First-time buyer', 'Nothing to sell', 'Sold, subject to contract', 'On the market', 'Not yet on the market', 'Investor'], [3, 1, 1, 2, 2, 1]) : null },
    };
    data.contacts.push(contact);
    people.push(contact);
    const beds = r.int(1, 4);
    const rent = round((RENT.Flat[0] + RENT.Flat[1] * beds) * (AREA[town] ?? 1) ** 0.9, 25);
    data.activities.push({
      id: b.next('a'), kind: 'call', at: stamp(parseDay(contact.created), r.int(9, 17), r.pick([0, 15, 30, 45])), by: contact.owner ?? b.me, company: null, contact: contact.id, deal: null,
      subject: `Registered ${p.first} ${p.last}`,
      body: buyer ? `Looking for a ${beds}-bed home up to £${budget.toLocaleString('en-GB')}. ${String(contact.custom.position)}.` : `Looking for a ${beds}-bed home to rent, up to £${rent.toLocaleString('en-GB')} a month.`,
      direction: 'in', minutes: r.int(4, 15),
    });
    // Viewings they have been to, written up on the home's own record so the vendor sees the feedback.
    // Buyers view homes for sale; renters view homes to let.
    for (const d of r.shuffle(live.filter((x) => forSale(x) === buyer)).slice(0, r.int(0, 2))) {
      const when = Math.max(1, Math.min(daysBetween(contact.created, b.today) - 1, r.int(1, 20)));
      data.activities.push({ id: b.next('a'), kind: 'meeting', at: ago(b, when, r.int(10, 18), r.pick([0, 30])), by: d.owner, company: d.company, contact: contact.id, deal: d.id, subject: `Viewing: ${d.name}`, body: r.pick(VIEWING_NOTES), minutes: 30 });
    }
  }
  // The offers behind the agreed sales and lets.
  const buyers = people.filter((x) => x.custom.role === 'Buyer');
  const renters = people.filter((x) => x.custom.role === 'Tenant');
  agreed.forEach((d, i) => {
    const sale = forSale(d);
    const who = (sale ? buyers : renters)[i % Math.max(1, (sale ? buyers : renters).length)];
    if (!who) return;
    const asking = Number(d.custom.price) || 0;
    const offer = sale && asking ? round(asking * (0.95 + r.next() * 0.04), 1000) : null;
    // A whole development has no one asking price: a buyer reserves a plot on it instead.
    const plot = sale && !asking ? (i * 7) % 30 + 1 : null;
    data.activities.push({
      id: b.next('a'), kind: 'note', at: ago(b, Math.max(2, Math.min(30, daysBetween(d.stage_since, b.today) + 1))), by: d.owner, company: d.company, contact: who.id, deal: d.id,
      subject: plot ? 'Plot reserved' : sale ? 'Offer accepted' : 'Holding deposit taken',
      body: plot ? `${who.first} ${who.last} reserved plot ${plot} and paid the reservation fee. ${String(who.custom.position ?? '')}.` : sale ? `Offer of £${(offer ?? 0).toLocaleString('en-GB')} from ${who.first} ${who.last} accepted. ${String(who.custom.position ?? '')}.` : `${who.first} ${who.last} paid the holding deposit; referencing has started.`,
    });
  });
  // Viewings in the diary: one or two today, more this week.
  const diary = r.shuffle(live).slice(0, Math.min(live.length, b.n(6)));
  diary.forEach((d, i) => {
    const pool = people.filter((x) => (x.custom.role === 'Buyer') === forSale(d));
    const who = pool[(i * 3) % Math.max(1, pool.length)];
    if (!who) return;
    data.meetings.push({ id: b.next('m'), title: `Accompanied viewing: ${d.name}`, start: ahead(b, i < 2 ? 0 : r.int(1, 6), i === 0 ? 11 : i === 1 ? 17 : r.int(10, 17), r.pick([0, 30])), minutes: 30, kind: 'demo', where: 'onsite', contact: who.id, company: d.company, deal: d.id, owner: i === 0 ? b.me : d.owner, status: 'scheduled', outcome: null });
  });
  data.meetings.sort((x, y) => x.start.localeCompare(y.start));
}

export const SECTORS: Partial<Record<PresetId, Sector>> = { hospitality, realestate };
