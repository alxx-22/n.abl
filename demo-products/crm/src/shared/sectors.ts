// What makes a hotel's, an events business's or an estate agent's demo look
// like theirs. Some clients are people, not firms: a couple getting married, a
// family selling their home. A booking has guests and an event date; an event
// has a venue, chairs by the guest and tables by the ten; an instruction has an
// address, an asking price or a rent, and a fee worked out from them. Buyers
// looking for a home register without a client record and come to viewings.
// seed.ts asks here first and keeps its own B2B shapes for the other presets.
// Every address and venue is made up: invented names and no postcodes.

import { lineValue, quantityRange, typicalDeal } from './presets.ts';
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

/**
 * What sort of thing a product is: "wedding", "rooms", "sale". Its name decides, and its category only when the name
 * says nothing: centrepieces filed under a website's "Tables and chairs" are for tables, not chairs.
 */
function kindOf(p: Product, kinds: Kinds, fallback: (p: Product) => string): string {
  return kinds.find(([, re]) => re.test(p.name))?.[0] ?? kinds.find(([, re]) => re.test(p.category ?? ''))?.[0] ?? fallback(p);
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

// ── Events: planners, stylists, hire firms, production and caterers ─────

/** What part a product plays in an event, from its name and category. Order matters: the first that fits wins. */
const EVENT_KINDS: Kinds = [
  ['delivery', /delivery|collection|set-?up and (break|take)down|breakdown|transport/i],
  ['crew', /\bstaff\b(?! party)|technician|\bcrew\b|waiting|waiter|bartender|steward|\bhosts?\b/i],
  ['registration', /registration|badges?\b/i],
  ['seat', /chairs?\b|seat (cover|pad)|chair covers/i],
  ['table', /\btables?\b|centrepiece|linen|tableware|crockery|cutlery|glassware|charger/i],
  ['tent', /marquee|stretch tent|tipi|pavilion|\btent\b/i],
  ['food', /breakfast|canap|menu|buffet|lunch|dinner(?! production)|hog roast|bbq|barbecue|evening food|grazing|\bmeal\b|catering/i],
  ['bar', /\bbar\b|drinks|cocktail|\bwine\b|fizz/i],
  ['backdrop', /flower wall|backdrop|starlight|drap(e|ing)|letters|neon|balloon|\barch\b|prop hire/i],
  ['extra', /heater|generator|toilet|dance floor|flooring|power/i],
  ['kit', /\bav\b|audio|sound|lighting|screen|\bled\b|stage|streaming|projector|microphone|\bpa\b|video|staging|\bset\b/i],
  ['core', /planning|coordinat|management|production|venue finding|away day|styling|package|consult|design/i],
];
const eventFallback = (p: Product) => (p.unit === 'person' ? 'food' : p.unit === 'hour' || p.unit === 'day' ? 'crew' : p.unit === 'item' ? 'backdrop' : 'core');

/** Occasions a product is only for: a wedding breakfast is not served at a conference. A product with none suits any event. */
const OCCASIONS: [string, RegExp][] = [
  ['wedding', /wedding|bridal|civil partnership|ceremony/i],
  ['party', /part(y|ies)|birthday|anniversar|christmas|festive|celebration|\bprom\b/i],
  ['corporate', /corporate|conference|delegate|awards|away day|team day|launch|\bboard\b|exhibition|seminar/i],
];
const occasionsOf = (p: Product) => OCCASIONS.filter(([, re]) => re.test(`${p.name} ${p.category ?? ''}`)).map(([o]) => o);

interface EventIdea { type: string; name: string; guests: [number, number]; families: string[]; when: 'saturday' | 'weekday' | 'friday' | 'christmas' | 'summer' }

const WEDDING: EventIdea = { type: 'Wedding', name: 'wedding', guests: [60, 160], families: ['wedding'], when: 'saturday' };
const PRIVATE_PARTIES: EventIdea[] = [
  { type: 'Birthday', name: '40th birthday party', guests: [40, 120], families: ['party'], when: 'saturday' },
  { type: 'Birthday', name: '50th birthday party', guests: [40, 120], families: ['party'], when: 'saturday' },
  { type: 'Birthday', name: '60th birthday lunch', guests: [30, 80], families: ['party'], when: 'saturday' },
  { type: 'Anniversary', name: 'ruby anniversary party', guests: [40, 100], families: ['party'], when: 'saturday' },
  { type: 'Garden party', name: 'garden party', guests: [40, 150], families: ['party'], when: 'saturday' },
  { type: 'Baby shower', name: 'baby shower', guests: [15, 40], families: ['party'], when: 'saturday' },
];
const FIRM_EVENTS: [EventIdea, number][] = [
  [{ type: 'Christmas party', name: 'Christmas party', guests: [40, 300], families: ['party', 'corporate'], when: 'christmas' }, 30],
  [{ type: 'Summer party', name: 'summer party', guests: [80, 400], families: ['party', 'corporate'], when: 'summer' }, 18],
  [{ type: 'Conference', name: 'annual conference', guests: [80, 450], families: ['corporate'], when: 'weekday' }, 18],
  [{ type: 'Awards dinner', name: 'awards dinner', guests: [150, 450], families: ['corporate'], when: 'friday' }, 10],
  [{ type: 'Product launch', name: 'product launch', guests: [60, 250], families: ['corporate'], when: 'weekday' }, 8],
  [{ type: 'Team away day', name: 'team away day', guests: [12, 60], families: ['corporate'], when: 'weekday' }, 8],
  [{ type: 'Client hospitality', name: 'client evening', guests: [20, 80], families: ['corporate'], when: 'weekday' }, 5],
  [{ type: 'Corporate lunch', name: 'board lunches', guests: [12, 40], families: ['corporate'], when: 'weekday' }, 5],
];
const GALA: EventIdea = { type: 'Charity gala', name: 'charity ball', guests: [120, 400], families: ['party', 'corporate'], when: 'saturday' };
const PROM: EventIdea = { type: 'Prom', name: 'summer ball', guests: [80, 220], families: ['party'], when: 'summer' };
const FESTIVAL: EventIdea = { type: 'Festival', name: 'summer festival', guests: [800, 5000], families: ['festival'], when: 'summer' };
const FETE: EventIdea = { type: 'Fete or show', name: 'summer fete', guests: [300, 2000], families: ['festival'], when: 'summer' };
const SPORTS: EventIdea = { type: 'Sports event', name: 'club day', guests: [200, 1200], families: ['festival', 'party'], when: 'summer' };
const FAIR: EventIdea = { type: 'Wedding fair', name: 'wedding fair', guests: [150, 600], families: ['wedding'], when: 'weekday' };
const AGENCY_EVENTS: EventIdea[] = [
  { type: 'Conference', name: 'client conference', guests: [120, 600], families: ['corporate'], when: 'weekday' },
  { type: 'Awards dinner', name: 'client awards night', guests: [200, 500], families: ['corporate'], when: 'friday' },
  { type: 'Product launch', name: 'client product launch', guests: [80, 300], families: ['corporate'], when: 'weekday' },
  { type: 'Conference', name: 'sales kick-off', guests: [150, 600], families: ['corporate'], when: 'weekday' },
];

/**
 * What each event is called in a product made for it, most specific first: a staff party package for a Christmas party
 * before a dinner, a hog roast for a summer party. Products that match equally are equally likely.
 */
const FOR_EVENT: Record<string, RegExp[]> = {
  Wedding: [/wedding|bridal/i],
  'Christmas party': [/christmas|festive/i, /staff party|party night/i, /part(y|ies)\b/i, /dinner/i],
  'Summer party': [/summer|garden/i, /hog roast|bbq|barbecue/i, /staff party/i, /part(y|ies)\b/i],
  Conference: [/conference|delegate/i, /lunch/i],
  'Awards dinner': [/awards/i, /dinner/i],
  'Product launch': [/launch/i, /canap|reception|flower wall/i],
  'Team away day': [/away day|team day/i, /lunch/i],
  'Client hospitality': [/hospitality/i, /canap|reception/i, /dinner/i],
  'Corporate lunch': [/\blunch/i],
  'Charity gala': [/gala|ball\b/i, /dinner/i],
  Prom: [/prom|ball\b/i, /dinner/i],
  Birthday: [/birthday/i, /part(y|ies)\b|celebration/i, /hog roast|bbq/i],
  Anniversary: [/anniversar/i, /part(y|ies)\b|celebration/i, /dinner/i],
  'Garden party': [/garden/i, /hog roast|bbq|afternoon tea/i, /part(y|ies)\b/i],
  'Baby shower': [/shower/i, /afternoon tea|canap/i, /part(y|ies)\b/i],
  Festival: [/festival/i, /street food|hog roast|bbq/i],
  'Fete or show': [/fete|\bshow\b/i, /hog roast|bbq/i],
  'Sports event': [/sport|club/i, /hog roast|bbq/i],
  'Wedding fair': [/fair|exhibition|stand/i],
};

// A broader option in a business's event types stands for these too: "Corporate event" covers a launch, not a board lunch.
const UNDER: Record<string, string[]> = { 'Corporate event': ['Product launch', 'Client hospitality'], 'Fete or show': ['Sports event'] };

const WEDDING_VENUES = ['Briarholt Barn', 'Thistlecombe Manor', 'Ashlinge Orangery', 'Marrowby Estate', 'Fernlow House', 'Wrenmoor Hall', 'Quillmere Barn', 'Larkhollow Hall', 'Dovecombe Court'];
const CITY_VENUES = ['Elderwick Court Hotel', 'Kestlewood Lodge', 'Marrowby Conference Centre', 'Larkhollow House', 'Wrenmoor Hall', 'The Quillmere Rooms'];
const OPEN_AIR = ['Private garden', 'Family farm', 'Village green', 'Paddock behind the house'];
const SHOWGROUNDS = ['Millbrook Showground', 'Kestlewood Park', 'Ashlinge Fields', 'Netherby Meadows'];
const COLOURS = ['Sage and ivory', 'Blush and gold', 'Navy and copper', 'Terracotta and cream', 'Black and white', 'Dusky pink and grey', 'Emerald and gold', 'Lilac and silver'];

/** The events this business takes on, from its Event type field; none listed means any. */
function takesOn(b: Build): (e: EventIdea) => boolean {
  const options = b.config.properties.deals.find((f) => f.id === 'event_type')?.options ?? [];
  if (!options.length) return () => true;
  const ok = new Set([...options, ...options.flatMap((o) => UNDER[o] ?? [])]);
  return (e) => ok.has(e.type);
}

/** The event a client is having: a couple's wedding, a firm's Christmas party, a school's summer ball. Only events the business takes on. */
function eventFor(b: Build, c: Company): EventIdea {
  const ok = takesOn(b);
  const first = sectorEvent(b, c);
  if (ok(first)) return first;
  const { r } = b;
  const people = [WEDDING, ...PRIVATE_PARTIES].filter(ok);
  const firms = [...FIRM_EVENTS, [GALA, 8] as [EventIdea, number], [PROM, 3] as [EventIdea, number], [FESTIVAL, 2] as [EventIdea, number]].filter(([e]) => ok(e));
  if (c.private && people.length) return r.pick(people);
  if (firms.length) return weighted(r, firms.map(([e]) => e), firms.map(([, w]) => w));
  return people.length ? r.pick(people) : first;
}

function sectorEvent(b: Build, c: Company): EventIdea {
  const { r } = b;
  const s = c.sector;
  if (s === 'Event agency') return r.pick(AGENCY_EVENTS);
  if (s === 'Wedding') return WEDDING;
  if (s === 'Private party') return r.pick(PRIVATE_PARTIES);
  if (s === 'Charity') return r.chance(0.7) ? GALA : FIRM_EVENTS[0][0];
  if (s === 'School' || s === 'Education') return PROM;
  if (s === 'Festival') return FESTIVAL;
  if (s === 'Local council') return FETE;
  if (s === 'Sports club') return r.chance(0.6) ? SPORTS : GALA;
  if (s === 'Venue' || s === 'Hotel') return r.chance(0.6) ? FAIR : FIRM_EVENTS[0][0];
  if (s === 'Wedding planner') return WEDDING;
  if (s === 'Event planner') return r.chance(0.5) ? WEDDING : weighted(r, FIRM_EVENTS.map(([e]) => e), FIRM_EVENTS.map(([, w]) => w));
  return weighted(r, FIRM_EVENTS.map(([e]) => e), FIRM_EVENTS.map(([, w]) => w));
}

/** When it happens: weddings on Saturdays, conferences midweek, Christmas parties in December. */
function eventDate(b: Build, e: EventIdea, base: string, open: boolean): string {
  const { r } = b;
  const y = parseDay(base).getFullYear();
  switch (e.when) {
    case 'christmas': {
      const year = y + (parseDay(base).getMonth() >= 10 ? 1 : 0);
      return next(`${year}-12-0${r.pick([1, 2, 8, 9])}`, r.pick([4, 5]));
    }
    case 'summer': {
      const year = y + (parseDay(base).getMonth() >= 5 ? 1 : 0);
      return next(`${year}-0${r.pick([6, 7])}-${String(r.int(1, 24)).padStart(2, '0')}`, e === PROM ? 5 : 6);
    }
    case 'saturday': return next(on(base, e === WEDDING ? (open ? r.int(150, 520) : r.int(120, 420)) : r.int(30, 200)), 6);
    case 'friday': return next(on(base, open ? r.int(40, 240) : r.int(20, 180)), 5);
    default: return next(on(base, open ? r.int(30, 220) : r.int(14, 160)), r.pick([2, 3, 4]));
  }
}

/** The custom field's option nearest this event type, so a value is always one the field offers. */
function fitOption(b: Build, field: string, value: string): string | null {
  const options = b.config.properties.deals.find((f) => f.id === field)?.options ?? [];
  if (!options.length || options.includes(value)) return value;
  const near: Record<string, string[]> = {
    'Civil partnership': ['Wedding'], 'Garden party': ['Birthday', 'Summer party'], 'Baby shower': ['Birthday'], 'Wedding fair': ['Corporate event', 'Exhibition'],
    'Team away day': ['Corporate event', 'Conference'], 'Client hospitality': ['Corporate event', 'Awards dinner'], 'Corporate lunch': ['Corporate event', 'Conference'],
    'Product launch': ['Corporate event', 'Exhibition'], 'Prom': ['Summer party', 'Charity gala'], 'Sports event': ['Festival', 'Summer party'], 'Fete or show': ['Festival', 'Summer party'],
    Festival: ['Summer party'], Conference: ['Corporate event'], 'Awards dinner': ['Corporate event', 'Charity gala'], 'Christmas party': ['Corporate event'], 'Summer party': ['Corporate event'],
  };
  return (near[value] ?? []).find((x) => options.includes(x)) ?? options.find((o) => /^(corporate event|other)$/i.test(o)) ?? null;
}

const events: Sector = {
  deal(b, company, type, close, open): DealShape {
    const { r } = b;
    const e = type === 'renewal' && company.private ? WEDDING : eventFor(b, company);
    const products = b.config.products.filter((p) => p.active !== false);
    const fits = (p: Product) => {
      // A firm's summer party is not "private party planning", and a couple buys no corporate package.
      if (/\bprivate\b/i.test(p.name) && !company.private) return false;
      if (/\bcorporate\b/i.test(p.name) && company.private) return false;
      const o = occasionsOf(p);
      return !o.length || o.some((x) => e.families.includes(x));
    };
    const pool = products.filter(fits);
    const usable = pool.length ? pool : products;
    const kindsOf = new Map(usable.map((p) => [p.id, kindOf(p, EVENT_KINDS, eventFallback)]));
    const kind = (p: Product) => kindsOf.get(p.id) ?? 'core';
    const big = e.guests[1] > 1000;
    const guests = big ? round(r.int(e.guests[0], e.guests[1]), 50) : r.int(e.guests[0], e.guests[1]);
    const tables = Math.ceil(guests / 10) + (e === WEDDING ? 1 : 0);
    const days = e.families.includes('festival') ? r.int(1, 3) : e.type === 'Conference' ? weighted(r, [1, 2, 3], [5, 3, 1]) : 1;
    const base = open ? b.today : close;
    const date = eventDate(b, e, base, open);
    const cold = ![4, 5, 6, 7, 8].includes(parseDay(date).getMonth());

    // The main thing they buy: what is made for this event (a wedding package, a dinner for a gala), else a package
    // for its kind of occasion, else whatever fits.
    const mains = ['core', 'tent', 'food', 'kit', 'backdrop'];
    // Never an add-on by the hour (extra planning time) as the thing they came for.
    const candidates = usable.filter((p) => mains.includes(kind(p)) && p.unit !== 'hour' && !/add-?ons?|extras?/i.test(p.category ?? ''));
    const rank = (p: Product) => {
      const i = (FOR_EVENT[e.type] ?? []).findIndex((re) => re.test(`${p.name} ${p.category ?? ''}`));
      return i < 0 ? Infinity : i;
    };
    const top = Math.min(Infinity, ...candidates.map(rank));
    const made = top < Infinity ? candidates.filter((p) => rank(p) === top) : [];
    // Else a package for this kind of occasion, or one for any: full styling, a marquee, a planning service.
    const packages = candidates.filter((p) => ['core', 'tent'].includes(kind(p)));
    const main = (made.length && r.chance(0.85) ? r.pick(made) : null)
      ?? (packages.length && r.chance(0.65) ? r.pick(packages) : null)
      ?? r.pick(candidates.length ? candidates : usable);
    const qtyFor = (p: Product): number => {
      const k = kind(p);
      const [lo, hi] = quantityRange(b.config.preset, p);
      if (p.unit === 'person') return /evening/i.test(p.name) ? Math.round(guests * 1.3) : guests;
      if (p.unit === 'item') return k === 'seat' ? guests : k === 'table' ? tables : r.int(lo, hi);
      if (p.unit === 'day') return k === 'crew' ? Math.max(lo, Math.min(hi, Math.ceil(guests / 80))) * days : days;
      if (p.unit === 'hour') return k === 'crew' ? Math.max(2, Math.ceil(guests / 20)) * r.pick([5, 6, 7]) : r.int(lo, hi);
      if (['one_off', 'project'].includes(p.unit ?? '')) return 1;
      return r.int(lo, hi);
    };
    const items: LineItem[] = main ? [{ product: main.id, qty: qtyFor(main), price: main.price }] : [];
    // Then what goes with it: chairs and tables with a marquee, staff with food, a technician with the kit.
    const chance: Record<string, number> = { seat: 0.75, table: 0.65, backdrop: 0.35, food: 0.45, bar: 0.4, crew: 0.5, extra: 0.4, kit: 0.5, registration: 0.6, tent: 0.15, core: 0.12 };
    const physical = new Set(['seat', 'table', 'tent', 'backdrop', 'extra', 'kit']);
    const usedKinds = new Set(main ? [kind(main)] : []);
    for (const p of r.shuffle(usable.filter((x) => x !== main))) {
      const k = kind(p);
      if (k === 'delivery') continue;
      // One package, one marquee and one main menu at most: beside a dinner, only canapés or evening food.
      if (['core', 'tent'].includes(k) && usedKinds.has(k)) continue;
      if (k === 'food' && usedKinds.has('food') && !/canap|evening|grazing|dessert|cake/i.test(p.name)) continue;
      // Evening food is for a wedding's or a party's evening guests, not a conference.
      if (k === 'food' && /evening/i.test(p.name) && !(e === WEDDING || (e.families.includes('party') && !e.families.includes('corporate')))) continue;
      if (k === 'registration' && (!e.families.includes('corporate') || e.families.includes('party'))) continue;
      if (big && (k === 'seat' || k === 'table')) continue;
      // Heaters in the cold months only.
      if (/heater/i.test(p.name) && !cold) continue;
      if (r.chance(chance[k] ?? 0.3)) {
        items.push({ product: p.id, qty: qtyFor(p), price: p.price });
        usedKinds.add(k);
      }
      if (items.length >= 6) break;
    }
    const delivery = usable.find((p) => kind(p) === 'delivery');
    if (delivery && [...usedKinds].some((k) => physical.has(k))) items.push({ product: delivery.id, qty: 1, price: delivery.price });

    // Who it is for, and where.
    const agencyClient = /agency|planner/i.test(company.sector);
    const what = e === WEDDING ? `${company.private ? surnames(b, company) : r.pick(['Clarke', 'Okafor', 'Shah', 'Morris', 'Bennett', 'Nowak', 'Doyle'])} wedding` : e.name;
    const year = (iso: string) => parseDay(iso).getFullYear();
    const name = company.private && e === WEDDING ? what
      : company.private ? `${company.name}: ${what}`
      : agencyClient && e === WEDDING ? `${short(company)}: ${what}`
      : `${short(company)}: ${what}${type === 'renewal' || e.when === 'christmas' || e.when === 'summer' ? ` ${year(date)}` : ''}`;
    const sells = (k: string) => products.some((p) => kindOf(p, EVENT_KINDS, eventFallback) === k);
    const venue = company.sector === 'Venue' || company.sector === 'Hotel' ? short(company)
      : e.families.includes('festival') ? r.pick(SHOWGROUNDS)
      : e === PROM ? r.pick(['School hall', 'School field', ...CITY_VENUES])
      : sells('tent') && (e === WEDDING || e.families.includes('party') || r.chance(0.5)) && r.chance(0.7) ? r.pick(OPEN_AIR)
      : sells('tent') ? r.pick(WEDDING_VENUES)
      : e.families.includes('corporate') && !e.families.includes('party') ? r.pick(CITY_VENUES)
      : r.pick(e === WEDDING ? WEDDING_VENUES : [...WEDDING_VENUES, ...CITY_VENUES]);
    const total = value(b, items);
    const budget = e === WEDDING ? round(r.int(16, 48) * 1000, 500) : e.families.includes('corporate') ? round(Math.max(total * r.int(3, 6), r.int(8, 90) * 1000), 1000) : round(r.int(4, 16) * 1000, 500);
    const food = items.map((it) => b.config.products.find((p) => p.id === it.product)).find((p) => p && kind(p) === 'food');
    const service = !food ? null : /hog roast|bbq|barbecue/i.test(food.name) ? 'Hog roast or BBQ' : /lunch|deliver/i.test(food.name) ? 'Delivered' : /breakfast|dinner|meal/i.test(food.name) ? 'Sit-down' : /canap/i.test(food.name) ? 'Canapés only' : r.pick(['Buffet', 'Sharing platters']);
    const has = new Set(b.config.properties.deals.map((f) => f.id));
    const custom: Custom = {};
    const set = (id: string, v: string | number | null) => { if (has.has(id)) custom[id] = v; };
    set('event_type', fitOption(b, 'event_type', e.type));
    set('event_date', date);
    set('guests', guests);
    set('venue', venue);
    set('budget', budget);
    set('tables', e.families.includes('festival') ? null : tables);
    set('colours', e.families.includes('wedding') || e.families.includes('party') ? r.pick(COLOURS) : null);
    set('ground', venue && OPEN_AIR.includes(venue) || e.families.includes('festival') ? weighted(r, ['Grass', 'Mixed', 'Not checked yet'], [6, 2, 2]) : weighted(r, ['Hard standing', 'Grass', 'Not checked yet'], [5, 3, 2]));
    set('days', days);
    set('service', service ? fitOption(b, 'service', service) : null);
    return { name, items, value: total, custom };
  },
  arr(b, company) {
    if (company.private) return 0;
    return round(typicalDeal(b.config.preset, b.config.products) * (0.8 + b.r.next() * 2.2), 100);
  },
  contact(b, company, k) {
    const options = b.config.properties.contacts.find((f) => f.id === 'role')?.options ?? [];
    const want = (...names: string[]) => names.find((n) => options.includes(n)) ?? options[0] ?? null;
    const s = company.sector;
    if (company.private) return { role: s === 'Wedding' ? want('Couple', 'Customer', 'Decision maker') : want('Booker', 'Customer', 'Decision maker') };
    if (/planner/i.test(s)) return { role: want('Planner', 'Event organiser', 'Booker') };
    if (s === 'Event agency') return { role: k === 0 ? want('Producer', 'Event organiser') : want('Event manager', 'Decision maker') };
    if (s === 'Venue' || s === 'Hotel') return { role: want('Venue coordinator', 'Venue technical manager', 'Site contact', 'Event organiser') };
    return { role: k === 0 ? want('Event organiser', 'Booker', 'Customer') : b.r.pick([want('Decision maker'), want('Accounts'), want('PA or EA', 'Booker')]) };
  },
  after(b) {
    // The jobs before each confirmed event in the next two months: final numbers, the run sheet, loading the van.
    const { r, config, data } = b;
    const main = config.pipelines[0];
    const won = main.stages.find((s) => s.kind === 'won')?.id;
    const job: Record<string, string> = { planner: 'Send the final run sheet', 'corporate-events': 'Print badges and the delegate list', styling: 'Confirm set-up times with the venue', hire: 'Load the lorry', production: 'Check the show files', catering: 'Order the food' };
    const task = job[config.niche ?? 'planner'] ?? job.planner;
    const soon = data.deals.filter((d) => d.pipeline === main.id && d.stage === won && typeof d.custom.event_date === 'string' && daysBetween(b.today, String(d.custom.event_date)) > 2 && daysBetween(b.today, String(d.custom.event_date)) <= 60)
      .sort((x, y) => String(x.custom.event_date).localeCompare(String(y.custom.event_date)))
      .slice(0, b.n(6));
    for (const d of soon) {
      const until = daysBetween(b.today, String(d.custom.event_date));
      const lead = Math.min(until - 1, r.pick([3, 7, 14]));
      data.tasks.push({ id: b.next('t'), title: `${task}: ${d.name}`, due: day(weekday(addDays(b.today, Math.max(0, until - lead)))), done: false, owner: d.owner, kind: 'todo', priority: until <= 14 ? 'high' : 'medium', deal: d.id, contact: d.contact || null, company: d.company, ticket: null, by_agent: null });
    }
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
  const have = catalogue(b, AGENCY_KINDS, agencyFallback);
  const sells = have.has('sale') || have.has('newhomes');
  const lets = have.has('let') || have.has('managed');
  for (let i = 0; i < total; i++) {
    const p = newPerson(b);
    const draw = r.chance(0.65);
    // A lettings agent has only renters on its books, a new homes agent only buyers.
    const buyer = sells === lets ? draw : sells;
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

export const SECTORS: Partial<Record<PresetId, Sector>> = { hospitality, events, realestate };
