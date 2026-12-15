// What the seeder's parts share: invented names and places, the build state
// passed between them, and small helpers for ids, people and dates. Every
// company and person is invented: names from lists, web addresses on the
// reserved .example domain, and phone numbers from Ofcom's drama ranges.

import { packFor, type Pack } from './content.ts';
import { presetFor, type Preset } from './presets.ts';
import { addDays, day, pastWeekday, stamp, weekday, type Rng } from './random.ts';
import type { BrandProfile, CrmConfig, Data } from './types.ts';

export const FIRST = ['Olivia', 'James', 'Amelia', 'Harry', 'Isla', 'Oliver', 'Ava', 'George', 'Mia', 'Noah', 'Sophie', 'Jack', 'Grace', 'Leo', 'Ella', 'Arthur', 'Freya', 'Oscar', 'Chloe', 'Henry', 'Lily', 'Theo', 'Ruby', 'Alfie', 'Hannah', 'Charlie', 'Zara', 'Ethan', 'Imogen', 'Max', 'Aisha', 'Rory', 'Megan', 'Daniel', 'Niamh', 'Samuel', 'Eleanor', 'Joseph', 'Poppy', 'Callum', 'Anya', 'Marcus', 'Holly', 'Ravi', 'Fiona', 'Kwame', 'Laura', 'Owen', 'Yusuf', 'Bethany', 'Tariq', 'Rosie', 'Declan', 'Maya', 'Elliot', 'Nadia', 'Finley', 'Harriet', 'Kai', 'Esme'];
export const LAST = ['Smith', 'Jones', 'Taylor', 'Brown', 'Williams', 'Wilson', 'Johnson', 'Davies', 'Patel', 'Robinson', 'Wright', 'Thompson', 'Evans', 'Walker', 'White', 'Roberts', 'Green', 'Hall', 'Wood', 'Jackson', 'Clarke', 'Khan', 'Hughes', 'Lewis', 'Harris', 'Edwards', 'Turner', 'Murphy', 'Ahmed', 'Kaur', 'Campbell', 'Kelly', 'Morris', 'Price', 'Bennett', 'Hussain', 'Shaw', 'Chapman', 'Ellis', 'Fraser', 'Okafor', 'Nowak', 'Begum', 'Doyle', 'Fletcher', 'Gray', 'Lloyd', 'Mason', 'Barker', 'Holt', 'Iqbal', 'Lowe', 'Marsh', 'Nash', 'Osei', 'Pearce', 'Quinn', 'Rahman', 'Stone', 'Webb'];
export const PREFIX = ['Ashdown', 'Bluefen', 'Brackwell', 'Brindle', 'Copperleaf', 'Dunmore', 'Elmstead', 'Fairhaven', 'Fernley', 'Foxley', 'Glenmoor', 'Greywater', 'Halden', 'Harrowgate', 'Hollins', 'Kestrel Vale', 'Larchmont', 'Linden', 'Marlow Reach', 'Millbrook', 'Northvale', 'Oakhurst', 'Pennant', 'Quarrybank', 'Redbank', 'Ridgeway', 'Saltmarsh', 'Selwood', 'Stonebridge', 'Thornbury', 'Tidewell', 'Upton Moor', 'Westcombe', 'Wrenfield', 'Yarrow', 'Cobalt Hill', 'Evergreen Lane', 'Amberley', 'Birchwood', 'Calder', 'Draycott', 'Ember Fields', 'Gorsefield', 'Heronsgate', 'Ivybridge Row', 'Juniper', 'Kingsmead', 'Lowfield', 'Mossgate', 'Netherby', 'Orchard Way', 'Penhallow', 'Rookwood', 'Sandpiper', 'Tamsin', 'Underhill', 'Vantage Row', 'Willowmere', 'Ashcombe', 'Bramblewood', 'Castleford Row', 'Dovecote', 'Eastbrook', 'Falconer', 'Glasshouse', 'Hartwell', 'Ironbridge Lane', 'Kelso', 'Lantern', 'Meadowcroft', 'Nettlebed', 'Oxley', 'Pemberton', 'Quayside'];
export const SUFFIX: Record<string, string[]> = {
  Accountancy: ['Accountants', 'Tax Partners', 'Chartered Accountants'],
  Logistics: ['Freight', 'Logistics', 'Distribution'],
  Legal: ['Solicitors', 'Law LLP', 'Legal'],
  Healthcare: ['Health', 'Care Group', 'Clinics'],
  Dental: ['Dental', 'Dental Practice', 'Smile Clinic'],
  Manufacturing: ['Engineering', 'Manufacturing', 'Fabrication'],
  Retail: ['Retail', 'Home', 'Outfitters'],
  Construction: ['Construction', 'Builders', 'Contracting'],
  Education: ['Academy Trust', 'College', 'Learning'],
  'Financial services': ['Wealth', 'Capital', 'Financial Planning'],
  Property: ['Estates', 'Property Group', 'Lettings'],
  Charity: ['Trust', 'Foundation', 'Community Trust'],
  Architecture: ['Architects', 'Design Studio', 'Architecture'],
  Recruitment: ['Recruitment', 'Talent', 'Resourcing'],
  SaaS: ['Software', 'Labs', 'Cloud'],
  Fintech: ['Pay', 'Finance', 'Ledger'],
  'Cyber security': ['Cyber', 'Security', 'Defence'],
  'Data and AI': ['Analytics', 'Data', 'AI'],
  'E-commerce': ['Commerce', 'Store Group', 'Direct'],
  Healthtech: ['Health Tech', 'Medical Systems', 'Care Tech'],
  'IT services': ['IT', 'Technology', 'Systems'],
  Games: ['Games', 'Studios', 'Interactive'],
  'Professional services': ['Consulting', 'Partners', 'Advisory'],
  Energy: ['Energy', 'Renewables', 'Power'],
  Hospitality: ['Hotels', 'Inns', 'Hospitality'],
  Technology: ['Technologies', 'Systems', 'Digital'],
  'Event agency': ['Events', 'Live', 'Event Management'],
  Pharmaceuticals: ['Pharma', 'Life Sciences', 'Therapeutics'],
  'Travel management': ['Travel', 'Business Travel', 'Journeys'],
  Engineering: ['Engineering', 'Consulting Engineers', 'Engineers'],
  'Portfolio landlord': ['Property', 'Residential', 'Lettings'],
  Developer: ['Homes', 'Developments', 'Living'],
  'Relocation agent': ['Relocation', 'Relocations', 'Moves'],
  'Housing association': ['Housing', 'Homes Trust', 'Housing Association'],
  Investor: ['Capital', 'Investments', 'Property Partners'],
  'Corporate tenant': ['Group', 'Holdings', 'Services'],
  // Events, venues, trades and search clients.
  Corporate: ['Group', 'Holdings', 'Services'],
  Venue: ['Barn', 'Hall', 'Manor', 'House'],
  Hotel: ['Hotel', 'House Hotel', 'Lodge'],
  'Wedding planner': ['Weddings', 'Wedding Co', 'Weddings and Events'],
  'Event planner': ['Events', 'Event Co', 'Occasions'],
  Festival: ['Festival', 'Fest', 'Live'],
  School: ['School', 'Academy', 'High School'],
  'Sports club': ['Rugby Club', 'Cricket Club', 'Golf Club'],
  'Local council': ['Town Council', 'Parish Council'],
  'Membership body': ['Institute', 'Association', 'Society'],
  'Private equity': ['Capital Partners', 'Equity', 'Investments'],
  'Property management': ['Property Management', 'Estates', 'Block Management'],
  'Letting agent': ['Lettings', 'Property', 'Homes'],
  Builder: ['Builders', 'Construction', 'Developments'],
};
export const TOWNS: [string, string][] = [['Nottingham', '0115 496 0'], ['Leeds', '0113 496 0'], ['Manchester', '0161 496 0'], ['London', '020 7946 0'], ['Birmingham', '0121 496 0'], ['Bristol', '0117 496 0'], ['Sheffield', '0114 496 0'], ['Leicester', '0116 496 0'], ['Derby', '0115 496 0'], ['Cardiff', '029 2018 0'], ['Newcastle', '0191 498 0'], ['Glasgow', '0141 496 0'], ['Edinburgh', '0131 496 0'], ['Reading', '0118 496 0'], ['Liverpool', '0151 496 0'], ['Stratford-upon-Avon', '0121 496 0']];
export const ROLES_HIRED = ['Senior Backend Engineer', 'Data Engineer', 'Product Designer', 'DevOps Engineer', 'Engineering Manager', 'Head of Product', 'Frontend Developer', 'Security Analyst', 'Machine Learning Engineer', 'Solutions Architect', 'QA Lead', 'Platform Engineer'];
export const BUYER_ROLES = ['Decision maker', 'Champion', 'Influencer', 'Finance', 'User', 'Blocker'];

export const REPLIES = [
  'Thanks, we will look at this properly this week and come back to you.',
  'Could you send the pricing as a PDF? Our finance director wants to see it before Thursday.',
  'Good timing: we talked about this at the board meeting yesterday. Can we speak this week?',
  'Sorry for the slow reply, it has been a busy month. Still very interested.',
  'Could the quote include onboarding? That was the main question from my team.',
  'We are comparing a couple of options. What makes you different?',
  'I have shared this with our operations director, who will join the next call.',
];

export const NOTES = [
  'Budget agreed for next quarter; they want to start before the busy season.',
  'Two people on the call; the finance director joins next time.',
  'Main worry is how long it takes to get going. Talked through onboarding.',
  'They have had a bad experience with a previous supplier; references would help.',
  'Asked for a case study from their sector.',
];

export const slug = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '');

export interface Build {
  r: Rng;
  config: CrmConfig;
  preset: Preset;
  pack: Pack;
  today: string;
  /** A count scaled by the chosen data volume, never below one. */
  n: (x: number) => number;
  sales: string[];
  service: string[];
  marketing: string[];
  me: string;
  profile: BrandProfile | null;
  business: string;
  data: Data;
  next: (prefix: string) => string;
  people: Set<string>;
  phoneN: number;
}

export const VOLUME: Record<CrmConfig['volume'], number> = { light: 0.6, standard: 1, busy: 1.6 };

export function emptyData(): Data {
  return {
    companies: [], contacts: [], deals: [], activities: [], tasks: [], approvals: [], tickets: [], conversations: [], meetings: [], quotes: [],
    sequences: [], enrollments: [], workflows: [], campaigns: [], forms: [], articles: [], lists: [], dashboards: [], goals: [], logs: [],
  };
}

export function makeBuild(r: Rng, config: CrmConfig, today: string, profile: BrandProfile | null): Build {
  const k = VOLUME[config.volume] ?? 1;
  const counters = new Map<string, number>();
  const ofTeam = (team: string) => config.team.filter((m) => m.team === team).map((m) => m.id);
  const sales = ofTeam('Sales');
  return {
    r, config, today, profile,
    preset: presetFor(config.preset, config.niche),
    pack: packFor(config.preset, config.niche),
    n: (x) => Math.max(1, Math.round(x * k)),
    sales: sales.length ? sales : config.team.map((m) => m.id),
    service: ofTeam('Service').length ? ofTeam('Service') : [config.me],
    marketing: ofTeam('Marketing').length ? ofTeam('Marketing') : [config.me],
    me: config.me,
    business: profile?.name ?? 'us',
    data: emptyData(),
    next: (prefix) => {
      const n = (counters.get(prefix) ?? 0) + 1;
      counters.set(prefix, n);
      return `${prefix}${n}`;
    },
    people: new Set(),
    phoneN: r.int(100, 600),
  };
}

export function newPerson(b: Build): { first: string; last: string } {
  let first = b.r.pick(FIRST);
  let last = b.r.pick(LAST);
  for (let tries = 0; b.people.has(`${first} ${last}`) && tries < 20; tries++) {
    first = b.r.pick(FIRST);
    last = b.r.pick(LAST);
  }
  b.people.add(`${first} ${last}`);
  return { first, last };
}

export function newPhone(b: Build, town: string, mobile = b.r.chance(0.5)): string {
  b.phoneN = (b.phoneN + b.r.int(7, 41)) % 1000;
  const prefix = TOWNS.find(([t]) => t === town)?.[1] ?? '0115 496 0';
  return mobile ? `07700 900${String(b.phoneN).padStart(3, '0')}` : `${prefix}${String(b.phoneN).padStart(3, '0')}`;
}

/** A working-day time n days ago (1 to …), never today or later. */
export function ago(b: Build, daysAgo: number, hour = b.r.int(8, 17), minute = b.r.pick([0, 5, 15, 20, 30, 40, 45, 50])): string {
  const d = pastWeekday(addDays(b.today, -Math.max(1, daysAgo)));
  return stamp(d, hour, minute);
}

/** A working-day time n days ahead (0 is today). */
export function ahead(b: Build, daysAhead: number, hour = b.r.int(9, 16), minute = b.r.pick([0, 30])): string {
  const d = daysAhead === 0 ? addDays(b.today, 0) : weekday(addDays(b.today, daysAhead));
  return stamp(d, hour, minute);
}

export const dayAgo = (b: Build, n: number) => day(pastWeekday(addDays(b.today, -Math.max(1, n))));
export const dayAhead = (b: Build, n: number) => day(n === 0 ? addDays(b.today, 0) : weekday(addDays(b.today, n)));

export function weighted<T>(r: Rng, items: T[], weights: number[]): T {
  const total = weights.reduce((a, c) => a + c, 0);
  let x = r.next() * total;
  for (let i = 0; i < items.length; i++) {
    x -= weights[i];
    if (x <= 0) return items[i];
  }
  return items[items.length - 1];
}

/**
 * n picks shared over the items in proportion to their weights, shuffled. Unlike n weighted picks, no item
 * with weight is left out by chance while n allows one each: a pipeline board never opens on an empty stage.
 * The weights are nudged a little, so two demos do not have the same counts.
 */
export function spread<T>(r: Rng, items: T[], n: number, weights: number[]): T[] {
  const nudged = weights.map((w) => w * (0.8 + r.next() * 0.4));
  const total = nudged.reduce((a, c) => a + c, 0) || 1;
  const exact = nudged.map((w) => (n * w) / total);
  const counts = exact.map(Math.floor);
  // What rounding down left over goes to the largest remainders.
  const byRemainder = exact.map((x, i) => [x - Math.floor(x), i] as const).sort((x, y) => y[0] - x[0]);
  for (let left = n - counts.reduce((a, c) => a + c, 0), k = 0; left > 0; left--, k++) counts[byRemainder[k % byRemainder.length][1]]++;
  if (n >= items.length) {
    for (let i = 0; i < counts.length; i++) {
      if (counts[i] > 0 || !(weights[i] > 0)) continue;
      counts[counts.indexOf(Math.max(...counts))]--;
      counts[i]++;
    }
  }
  return r.shuffle(items.flatMap((x, i) => Array.from({ length: counts[i] }, () => x)));
}

export const firstName = (b: Build, member: string) => (b.config.team.find((m) => m.id === member)?.name ?? 'Sam').split(' ')[0];

/** The second website form, named for the kind of business and its niche. */
export function formTwoName(preset: CrmConfig['preset'], niche?: string | null): string {
  return packFor(preset, niche)?.form?.name ?? (preset === 'saas' ? 'Book a demo' : preset === 'recruitment' ? 'Register a vacancy' : 'Request a quote');
}
