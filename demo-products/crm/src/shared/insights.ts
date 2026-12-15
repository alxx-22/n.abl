// What the CRM works out from its records, with its reasons: a lead score
// (fit and engagement, by the rules in Settings), a win score for each deal,
// a health score for each customer, deal risk, the triage of tickets and
// inbox messages, which help article answers a question, and likely
// duplicates. Rules, not a model: every number shows how it was made, and the
// AI explains and drafts from them (BUILD-PLAN D12).

import { dealStage, isOpen, ticketOpen } from './objects.ts';
import { daysBetween } from './random.ts';
import type { Activity, Article, BrandProfile, Company, Contact, Conversation, CrmConfig, Data, Deal, Priority, Ticket } from './types.ts';

export interface Ctx {
  data: Data;
  config: CrmConfig;
  today: string;
  profile?: BrandProfile | null;
}

export interface Reason {
  label: string;
  points: number;
}

// ── Indexes, built once per version of the data ─────────────────────────

interface Index {
  byContact: Map<string, Activity[]>;
  byDeal: Map<string, Activity[]>;
  byCompany: Map<string, Activity[]>;
  dealsByCompany: Map<string, Deal[]>;
  contactsByCompany: Map<string, Contact[]>;
  ticketsByCompany: Map<string, Ticket[]>;
  upcomingByDeal: Set<string>;
  upcomingByContact: Set<string>;
  quoteSeen: Set<string>;
}

const cache = new WeakMap<Data, Index>();

function push<K, V>(m: Map<K, V[]>, k: K | null | undefined, v: V) {
  if (k === null || k === undefined) return;
  const list = m.get(k);
  if (list) list.push(v);
  else m.set(k, [v]);
}

export function index(data: Data, today: string): Index {
  const hit = cache.get(data);
  if (hit) return hit;
  const ix: Index = { byContact: new Map(), byDeal: new Map(), byCompany: new Map(), dealsByCompany: new Map(), contactsByCompany: new Map(), ticketsByCompany: new Map(), upcomingByDeal: new Set(), upcomingByContact: new Set(), quoteSeen: new Set() };
  for (const a of data.activities) {
    if (a.kind === 'stage') continue;
    push(ix.byContact, a.contact, a);
    push(ix.byDeal, a.deal, a);
    push(ix.byCompany, a.company, a);
  }
  for (const d of data.deals) push(ix.dealsByCompany, d.company, d);
  for (const c of data.contacts) push(ix.contactsByCompany, c.company, c);
  for (const t of data.tickets) push(ix.ticketsByCompany, t.company, t);
  for (const m of data.meetings) {
    if (m.status !== 'scheduled' || m.start.slice(0, 10) < today) continue;
    if (m.deal) ix.upcomingByDeal.add(m.deal);
    if (m.contact) ix.upcomingByContact.add(m.contact);
  }
  for (const q of data.quotes) if (q.status === 'viewed' || q.status === 'accepted') ix.quoteSeen.add(q.deal);
  cache.set(data, ix);
  return ix;
}

const newest = (list: Activity[] | undefined) => (list ?? []).reduce<string | null>((m, a) => (!m || a.at > m ? a.at : m), null);

export function lastTouch(ctx: Ctx, kind: 'deal' | 'contact' | 'company', id: string): string | null {
  const ix = index(ctx.data, ctx.today);
  return newest((kind === 'deal' ? ix.byDeal : kind === 'contact' ? ix.byContact : ix.byCompany).get(id));
}

export const daysQuiet = (ctx: Ctx, kind: 'deal' | 'contact' | 'company', id: string, since: string) => daysBetween((lastTouch(ctx, kind, id) ?? since).slice(0, 10), ctx.today);

// ── Lead score ──────────────────────────────────────────────────────────

const SENIOR = /director|head|chief|cto|coo|cmo|ceo|cfo|vp|founder|owner|partner|managing|principal/i;

export interface Score {
  score: number;
  fit: number;
  engagement: number;
  reasons: Reason[];
}

export function leadScore(c: Contact, ctx: Ctx): Score {
  const rules = ctx.config.scoring;
  const on = (list: typeof rules.fit, id: string) => list.find((x) => x.id === id && x.on);
  const company = ctx.data.companies.find((x) => x.id === c.company);
  const reasons: Reason[] = [];
  let fit = 0;
  const add = (rule: { label: string; points: number } | undefined, cond: boolean, points = rule?.points ?? 0, label = rule?.label ?? '') => {
    if (!rule || !cond || !points) return 0;
    reasons.push({ label, points });
    return points;
  };
  fit += add(on(rules.fit, 'sector'), Boolean(company && ctx.config.icp.sectors.includes(company.sector)));
  // Headcount only means something for a firm; a couple selling their home is the right size by definition.
  fit += add(on(rules.fit, 'size'), Boolean(company && (company.private || (company.staff >= ctx.config.icp.min_staff && company.staff <= ctx.config.icp.max_staff))));
  fit += add(on(rules.fit, 'senior'), SENIOR.test(c.title) || ctx.config.icp.titles.some((t) => t && c.title.toLowerCase() === t.toLowerCase()));
  fit += add(on(rules.fit, 'referral'), /referral|partner/i.test(c.source));
  const ix = index(ctx.data, ctx.today);
  const mine = ix.byContact.get(c.id) ?? [];
  const latest = newest(mine);
  let engagement = 0;
  const touches = on(rules.engagement, 'touches');
  if (touches && mine.length) engagement += add(touches, true, Math.min(20, mine.length * touches.points), `${mine.length} logged touch${mine.length === 1 ? '' : 'es'}`);
  const ago = latest ? daysBetween(latest.slice(0, 10), ctx.today) : 999;
  const r7 = on(rules.engagement, 'recent7');
  const r21 = on(rules.engagement, 'recent21');
  if (r7 && ago <= 7) engagement += add(r7, true);
  else if (r21 && ago <= 21) engagement += add(r21, true);
  engagement += add(on(rules.engagement, 'replied'), mine.some((a) => a.direction === 'in' && a.kind !== 'form'));
  engagement += add(on(rules.engagement, 'form'), Boolean(c.form) || mine.some((a) => a.kind === 'form'));
  engagement += add(on(rules.engagement, 'meeting'), ix.upcomingByContact.has(c.id));
  return { score: Math.max(0, Math.min(100, fit + engagement)), fit, engagement, reasons };
}

export function scoreBand(score: number, config: CrmConfig): 'hot' | 'warm' | 'cold' {
  return score >= config.scoring.sql ? 'hot' : score >= config.scoring.mql ? 'warm' : 'cold';
}

// ── Deals: risk and win score ───────────────────────────────────────────

export type Health = 'good' | 'watch' | 'risk';

export function dealHealth(d: Deal, ctx: Ctx): { health: Health; reasons: string[] } {
  if (!isOpen(ctx.config, d)) return { health: 'good', reasons: [] };
  const reasons: string[] = [];
  let points = 0;
  const quiet = daysQuiet(ctx, 'deal', d.id, d.created);
  if (quiet >= ctx.config.agents.chaser.quiet_days) { reasons.push(`Nothing logged for ${quiet} days`); points += 2; }
  if (d.close < ctx.today) { reasons.push('Close date has passed'); points += 2; }
  const inStage = daysBetween(d.stage_since, ctx.today);
  if (inStage >= ctx.config.agents.hygiene.stuck_days) { reasons.push(`${inStage} days in ${dealStage(ctx.config, d)?.label ?? 'this stage'}`); points += 1; }
  if (!d.next_step) { reasons.push('No next step'); points += 1; }
  return { health: points >= 2 ? 'risk' : points === 1 ? 'watch' : 'good', reasons };
}

/** How likely a deal is to close, 1 to 99, starting from its stage and moved by what the records show. */
export function winScore(d: Deal, ctx: Ctx): { score: number; reasons: Reason[] } {
  const stage = dealStage(ctx.config, d);
  if (stage?.kind === 'won') return { score: 100, reasons: [{ label: 'Won', points: 0 }] };
  if (stage?.kind === 'lost') return { score: 0, reasons: [{ label: 'Lost', points: 0 }] };
  const reasons: Reason[] = [{ label: `${stage?.label ?? 'Stage'}: ${stage?.probability ?? 0}% of ${ctx.config.terms.deals.toLowerCase()} here close`, points: stage?.probability ?? 0 }];
  const add = (label: string, points: number) => reasons.push({ label, points });
  const ix = index(ctx.data, ctx.today);
  const quiet = daysQuiet(ctx, 'deal', d.id, d.created);
  if (quiet <= 7) add('Active this week', 8);
  else if (quiet >= ctx.config.agents.chaser.quiet_days) add(`Quiet for ${quiet} days`, -15);
  if (d.buyers.some((x) => x.role === 'Decision maker')) add('Decision maker involved', 8);
  else add('No decision maker involved yet', -6);
  if (d.buyers.length >= 2) add(`Talking to ${d.buyers.length} people`, 5);
  else add('Only one contact', -8);
  if (d.close < ctx.today) add('Close date has passed', -12);
  if (d.competitors.length) add(`Up against ${d.competitors[0].toLowerCase()}`, -5);
  if (daysBetween(d.stage_since, ctx.today) >= ctx.config.agents.hygiene.stuck_days) add('Stuck in this stage', -8);
  if (ix.quoteSeen.has(d.id)) add('They have opened the quote', 6);
  if (ix.upcomingByDeal.has(d.id)) add('Meeting booked', 6);
  if (d.next_step) add('Next step agreed', 3);
  else add('No next step', -6);
  const score = Math.round(reasons.reduce((n, x) => n + x.points, 0));
  return { score: Math.max(1, Math.min(99, score)), reasons };
}

// ── Customers: health ───────────────────────────────────────────────────

export function companyHealth(c: Company, ctx: Ctx): { score: number; band: 'healthy' | 'watch' | 'at_risk'; reasons: Reason[] } {
  const reasons: Reason[] = [];
  const add = (label: string, points: number) => reasons.push({ label, points });
  if (c.nps !== null) {
    if (c.nps >= 9) add(`NPS ${c.nps}: an advocate`, 15);
    else if (c.nps >= 7) add(`NPS ${c.nps}: content`, 5);
    else add(`NPS ${c.nps}: unhappy`, -20);
  }
  const ix = index(ctx.data, ctx.today);
  const tickets = ix.ticketsByCompany.get(c.id) ?? [];
  const open = tickets.filter((t) => ticketOpen(ctx.config, t));
  if (open.length) add(`${open.length} open ticket${open.length === 1 ? '' : 's'}`, -Math.min(20, open.length * 5));
  if (open.some((t) => t.priority === 'urgent')) add('An urgent ticket open', -10);
  const breached = tickets.filter((t) => slaState(t, ctx) === 'breached').length;
  if (breached) add(`${breached} reply${breached === 1 ? '' : 's'} later than promised`, -8);
  const rated = tickets.filter((t) => t.csat !== null && daysBetween(t.created.slice(0, 10), ctx.today) <= 120);
  if (rated.length) {
    const avg = rated.reduce((n, t) => n + (t.csat ?? 0), 0) / rated.length;
    if (avg <= 3) add(`Satisfaction ${avg.toFixed(1)} out of 5`, -10);
    else if (avg >= 4.5) add(`Satisfaction ${avg.toFixed(1)} out of 5`, 5);
  }
  const quiet = daysQuiet(ctx, 'company', c.id, c.created);
  if (quiet > 60) add(`No contact for ${quiet} days`, -10);
  else if (quiet <= 21) add('Spoken to recently', 5);
  if (c.renewal && daysBetween(ctx.today, c.renewal) <= 60) {
    const renewing = (ix.dealsByCompany.get(c.id) ?? []).some((d) => d.type === 'renewal' && isOpen(ctx.config, d));
    if (!renewing) add('Renewal within 60 days and no renewal deal', -8);
  }
  const score = Math.max(0, Math.min(100, 70 + reasons.reduce((n, x) => n + x.points, 0)));
  return { score, band: score >= 70 ? 'healthy' : score >= 45 ? 'watch' : 'at_risk', reasons };
}

// ── Help desk ───────────────────────────────────────────────────────────

export type SlaState = 'met' | 'missed' | 'ok' | 'due_soon' | 'breached';

/** Where a ticket stands against its first-reply promise. `now` is a stamp; the demo's "now" by default. */
export function slaState(t: Ticket, ctx: Pick<Ctx, 'today'> & { now?: string }): SlaState {
  if (t.first_response) return t.first_response <= t.sla_due ? 'met' : 'missed';
  if (t.stage === 'closed') return 'met';
  const now = ctx.now ?? `${ctx.today}T12:00`;
  if (now > t.sla_due) return 'breached';
  const mins = (Date.parse(`${t.sla_due}:00`) - Date.parse(`${now}:00`)) / 60000;
  return mins <= 120 ? 'due_soon' : 'ok';
}

// An unhappy client is a complaint whatever went wrong, so the whole message is read for this before anything else.
const COMPLAINT = /complain|not happy|unhappy|disappointed|let down|not what we expect|not as (agreed|promised|described)|(did not|didn't) expect|would like to talk about it|(was|were|came( out)?|arrived) (\w+ )?late\b|waited (for )?(an hour|over an hour|\d+ minutes|twenty|thirty|forty)|queued for|was rushed/i;

const KEYWORDS: [RegExp, string[]][] = [
  // A rule only files into a category this business has, so a trade's own rules cannot catch another trade's tickets.
  // Order still matters where one business has two categories a ticket could fit: the first rule wins.
  [/gas safety|gas certificate|eicr|electrical (safety|certificate)|\bepc\b|safety certificate|smoke alarm|carbon monoxide/i, ['Safety certificates', 'Certificate request']],
  [/deposit/i, ['Deposit']],
  [/given (us )?notice|giving notice|moving out|move out|end of (the|their|my|our) tenancy|vacat/i, ['Moving out']],
  [/viewing|look round|come and see/i, ['Viewing request']],
  [/leak|repair|boiler|heating|hot water|damp|mould|blocked|dripping|broken/i, ['Repair request']],
  [/\brent\b|statement|arrears|standing order/i, ['Rent and payments']],
  [/vegan|vegetarian|coeliac|gluten|allerg|dietary|halal|kosher/i, ['Dietary requirements', 'Dietary needs']],
  [/lost property|left (a|my|our|his|her|their)\b|handed in|left behind/i, ['Lost property']],
  [/cake|early check-?in|late check-?out|anniversary|surprise|flowers|decorations?/i, ['Special request']],

  // Events, and the venues and caterers that share their words.
  // With no date category of its own, a business files a moved date under its cancellations policy, which covers it.
  [/move (the|our|it) (\w+ )?(date|wedding|event|booking|install\w*|job|visit|appointment|survey|stay)|moving (our|the) (date|wedding|event|conference|day)|move (it )?(to|from) (a|the) \w+day|change (the|our) date|new date|different date|another date|date (has )?moved|(has|have) moved to/i, ['Change of date', 'Booking change', 'Cancellations', 'Cancellation']],
  [/guest numbers|delegate numbers|change of numbers|final numbers|numbers have|(more|fewer|extra) (\w+ )?(guests|delegates|people|covers|tables)|delegates rather than|head ?count|\b(go|going) from \d+ to \d+|\b\w+ more for\b/i, ['Guest numbers', 'Delegate numbers', 'Booking change']],
  [/cut out|went (blank|down|off|dead)|stopped working|during the (panel|keynote|speech|speeches|talk|session|ceremony|dinner|show)/i, ['Fault on the day', 'On the day']],
  [/run sheet|running order|on the day|timings for the day|day itself/i, ['On the day', 'Fault on the day', 'Suppliers on the day', 'Crew and timings']],
  [/photographer|videographer|florist|\bband\b|\bdj\b|celebrant|caterer|supplier/i, ['Supplier question', 'Suppliers on the day']],
  [/weather|\bwind(s|y)?\b|gusts?\b|forecast|\brain(y|ing)?\b|\bstorm|snow|heatwave/i, ['Weather']],
  [/damage|broken|breakage|smashed|chipped|stain|missing/i, ['Damage or breakage', 'Damaged or missing items']],
  [/\bgate\b|narrow|parking|soft ground|slope|power supply|\d+.?amp\b|power in|sockets?\b|generator/i, ['Site and access', 'Venue access and power']],
  [/get-?in|get-?out|\bcrew\b|call time|what time (will|do|does|is|are|can)|arrive to set up|when will you (arrive|collect)|delivery time|the lorry/i, ['Crew and timings', 'Set-up and collection', 'Delivery and collection']],
  [/menu|main course|starter|dessert|canap|lunch(es)?\b|swap (the )?\w+ for/i, ['Menu changes']],
  [/\bwine\b|corkage|\bbar\b|drinks|cocktail|prosecco|champagne|\bbeer\b|fizz/i, ['Bar and drinks']],
  [/slides|files|playback|holding slide|presentation|showreel|logo (files?|in)/i, ['Show files and content', 'File request']],
  [/\bprint(ed|ing)?\b|proofs?\b|paper|cmyk/i, ['Print question']],
  [/feedback|concepts?\b|route (one|two|three|\d)/i, ['Feedback round']],
  [/artwork|label|packaging|font|colours?\b|palette|mood board|design/i, ['Artwork change', 'Design changes']],
  [/\b(can|could) (we|you|i) (also )?add\b|\badd(ing)? (a|an|some|another|\w+ more)\b|\b(one|two|three|four|five|six|ten|twelve|twenty|\d+) more\b|also like|upgrade/i, ['Add-on request', 'Change to order', 'Kit list changes']],

  // Other niches' own categories.
  [/\bir35\b|status determination|\bsds\b/i, ['IR35']],
  [/phase (one|two|three|\d)|programme (update|status)|steering group|actions? (are )?(slipping|late)|progress/i, ['Programme update']],
  [/scope|change request|timeline and the cost|\badd(ing)? an? (\w+ )?(site|team|phase|workstream)/i, ['Change request']],
  [/\bextend|extension/i, ['Extension']],
  [/referenc/i, ['Referencing']],
  [/confidential|discreet|(does not|doesn't) know yet/i, ['Confidentiality']],
  [/journalist|reporter|press (enquiry|request)|for (a )?comment|a comment (by|today|on)|media (request|enquiry)/i, ['Media request']],
  [/viral|being shared|backlash|crisis|negative (review|story|post|press)/i, ['Crisis']],
  [/\bsnag/i, ['Snagging']],
  [/show ?home/i, ['Show home']],
  [/brochure|photos|photograph|advert|marketing|portal listing/i, ['Marketing']],
  [/where are we (on|with)|solicitor|exchange|completion|\bchain\b|mortgage offer/i, ['Sales progress']],
  [/price list|prices? (go|going|goes) (up|down)|new prices/i, ['Price list']],
  [/reservation|reserve (a|the) plot/i, ['Reservations']],
  [/\bvat\b/i, ['VAT return']],
  [/hmrc|penalty|tax office|compliance check/i, ['HMRC letter']],
  [/tax return|self.?assessment|\butr\b/i, ['Tax return']],
  [/payroll|payslip|\bp60\b|\bp45\b|\bpaye\b/i, ['Payroll']],
  [/\bid\b|identity|passport|driving licence|proof of address|money.?laundering|\baml\b/i, ['ID checks']],
  [/again|came back|come back|same (fault|problem)|still (leaking|dripping|broken|not working)/i, ['Callback']],
  [/handset|desk phone|moving (a|the|our) (phone|line|handset)|office move|new extension/i, ['Moves and changes']],
  [/alert|abroad|overseas|unusual sign|unknown (device|location)/i, ['Security alert']],
  [/phishing|suspicious|spoof|fake (invoice|email)|link (that )?looks/i, ['Phishing report', 'Security alert']],
  [/stolen|lost (a|my|our|the) (laptop|phone|device)|ransom|incident/i, ['Incident', 'Security alert']],
  [/cyber essentials|iso 27001|certificat|reassessment/i, ['Certification']],
  [/pen ?test|vulnerab|patch(ing)?\b|findings/i, ['Vulnerability finding']],
  [/site is down|website (is )?down|error page|whole site|outage/i, ['Urgent fix']],
  [/new feature|\badd(ing)? \w+( \w+)? to (the|our) (shop|site|website|app|checkout)|could we (sell|offer)/i, ['New feature', 'Feature request']],

  [/timesheet/i, ['Timesheets']],
  [/^do you\b|do you (do|cover|offer|work)|opening hours|weekends?\b/i, ['General enquiry']],
  [/follow(ed)? up with a report|aftercare|after (the|your) (visit|job|work)/i, ['Aftercare']],
  // A new starter needs a login too, so this comes before passwords.
  [/new starter|joiner|leaver|onboard/i, ['New starter', 'Account changes']],
  [/password|locked out|log ?in|sign.?in|access|mfa|two.?factor|sso/i, ['Login and access', 'Password reset', 'Access request', 'Account changes', 'Sign-in and MFA']],
  // Where a refunds page gave the business a Refunds category, a refund goes there rather than to billing.
  [/refund|money back/i, ['Refunds']],
  [/invoice|charged|billing|payment|refund|price|\bvat\b|credit|purchase order|\bpo\b|balance|retainer|deposit/i, ['Billing', 'Invoice query', 'Invoice request', 'Payments and invoices', 'Payments and deposits', 'Refunds']],
  // A postponement is a cancellation where the policy says so, and otherwise a change of date.
  [/postpon/i, ['Cancellations', 'Cancellation', 'Change of date', 'Booking change']],
  [/cancel|notice period|terminate|end (our|the) contract/i, ['Cancellations', 'Cancellation', 'Contract change', 'Contract query']],
  // A phishing email is a security alert and a bouncing email an email problem, before "not working" makes either a fault.
  [/phishing|suspicious|bank details|virus|malware|hack|breach/i, ['Security alert']],
  [/email|outlook|bounce|365|teams/i, ['Email and Microsoft 365', 'Microsoft 365', 'Hosting and email', 'Integrations']],
  [/sync|integration|calendar/i, ['Integrations']],
  [/bug|error|broken|not working|not sending|crash|slow|outage|down\b|stopped/i, ['Bug report', 'Urgent fix', 'Hardware', 'Network and Wi-Fi', 'Broadband down']],
  [/wi.?fi|network|internet|vpn/i, ['Network and Wi-Fi']],
  [/laptop|printer|screen|hardware|charge|device|enrol/i, ['Hardware', 'Devices']],
  [/import|csv|spreadsheet|migrat/i, ['Data import']],
  [/connect/i, ['Integrations']],
  [/feature|roadmap|would like|wish/i, ['Feature request']],
  [/interview|reschedule|move .*(interview|meeting)/i, ['Interview scheduling', 'Booking change']],
  [/candidate|shortlist|offer/i, ['Candidate query']],
  [/right.?to.?work|audit|compliance/i, ['Compliance']],
  [/campaign|ads?\b|ad copy|pause/i, ['Campaign change']],
  [/report|numbers|analytics/i, ['Reporting question', 'Report question', 'Coverage report']],
  [/website|page|form/i, ['Website edit', 'Urgent fix']],
  [/booking|appointment|reschedul/i, ['Booking change']],
  [/quote|estimate/i, ['Quote question']],
  [/order|deliver|arriv/i, ['Delivery']],
  [/warranty|faulty|failed/i, ['Warranty claims', 'Warranty']],
  [/response time|sla|how quickly/i, ['Service levels']],
  [/gdpr|data protection|personal data|processing agreement/i, ['Data requests']],
  [/numbers|guests|delegates|change (the|our) (date|booking)|move (the|our) (date|booking)/i, ['Booking change']],
];

const URGENT = /urgent|asap|as soon as possible|today|right now|outage|everyone|whole team|can't work|cannot work|bank details|phishing|stopped/i;
const UPSET = /not happy|unhappy|disappointed|complain|unacceptable|again|still|frustrat|ridiculous|twice/i;

export interface Triage {
  category: string;
  priority: Priority;
  sentiment: 'calm' | 'concerned' | 'upset';
  reasons: string[];
  article: Article | null;
}

// Words in a category's name that say nothing about what a ticket is about.
const VAGUE = new Set(['request', 'question', 'query', 'change', 'chang', 'update', 'issue', 'general', 'enquiry', 'report', 'item', 'thing', 'list']);
const near = (a: string, b: string) => {
  let k = 0;
  while (k < a.length && k < b.length && a[k] === b[k]) k++;
  return k >= 4 && k >= Math.min(a.length, b.length) - 1;
};

/** A category the text names: "gales forecast, is the weather a problem?" is Weather; "a snag in the kitchen" is Snagging. */
function byName(text: string, cats: string[]): { category: string; word: string } | null {
  // The words as written, for the reason, beside the stems they are matched by.
  const said = (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => w.length > 2 && !STOP.has(w));
  const mine = said.map((w) => w.replace(/(ing|ed|es|s)$/, ''));
  let best: { category: string; at: number } | null = null;
  for (const c of cats) {
    for (const w of words(c)) {
      if (VAGUE.has(w)) continue;
      const at = mine.findIndex((x) => near(x, w));
      if (at >= 0 && (!best || at < best.at)) best = { category: c, at };
    }
  }
  return best && { category: best.category, word: said[best.at] };
}

const SEEN = new WeakMap<Ticket, Set<string>>();
const ticketWords = (t: Ticket) => {
  let w = SEEN.get(t);
  if (!w) SEEN.set(t, (w = words(`${t.subject} ${t.messages.find((m) => m.from === 'them')?.body ?? ''}`)));
  return w;
};

/**
 * How the team filed tickets like this one before. Each earlier ticket that shares at least two telling words votes for
 * its category, weighted by how alike the two are; the most alike one is named as the reason. It is how a niche's own
 * categories (a marquee firm's Weather, a builder's Snagging) get filed without a rule written for each.
 */
function byHistory(text: string, ctx: Ctx, cats: string[], except?: string): { category: string; like: Ticket } | null {
  const mine = words(text);
  if (mine.size < 2) return null;
  const votes = new Map<string, number>();
  let best: { t: Ticket; score: number } | null = null;
  for (const t of ctx.data.tickets) {
    if (t.id === except || !t.category || !cats.includes(t.category)) continue;
    const theirs = ticketWords(t);
    let n = 0;
    for (const w of mine) if (theirs.has(w)) n++;
    if (n < 2) continue;
    const score = n / Math.sqrt(mine.size * theirs.size);
    votes.set(t.category, (votes.get(t.category) ?? 0) + score);
    if (!best || score > best.score) best = { t, score };
  }
  if (!best) return null;
  const [category] = [...votes].sort((a, b) => b[1] - a[1])[0];
  const like = category === best.t.category ? best.t : ctx.data.tickets.find((t) => t.category === category && t.id !== except && ticketWords(t).size) ?? best.t;
  return { category, like };
}

export function triageText(text: string, ctx: Ctx, except?: string): Triage {
  const cats = ctx.config.service.categories;
  let category = '';
  const reasons: string[] = [];
  const subject = text.split(/[.?!]\s/)[0];
  const upsetAbout = COMPLAINT.exec(text);
  const complaint = upsetAbout && cats.find((c) => /^complaints?$/i.test(c));
  if (complaint) {
    category = complaint;
    reasons.push(`Sounds like a complaint: "${upsetAbout[0].toLowerCase()}"`);
  }
  for (const part of category ? [] : subject.length < text.length ? [subject, text] : [text]) {
    for (const [re, options] of KEYWORDS) {
      if (!re.test(part)) continue;
      const found = options.find((o) => cats.includes(o));
      if (found) {
        category = found;
        reasons.push(`Mentions ${re.exec(part)?.[0].toLowerCase()}`);
        break;
      }
    }
    if (category) break;
  }
  if (!category) {
    const named = byName(subject, cats) ?? byName(text, cats);
    if (named) {
      category = named.category;
      reasons.push(`Mentions ${named.word}`);
    }
  }
  if (!category) {
    const like = byHistory(text, ctx, cats, except);
    if (like) {
      category = like.category;
      reasons.push(`Like ticket #${like.like.number}, "${like.like.subject}"`);
    }
  }
  if (!category) category = cats.find((c) => /general/i.test(c)) ?? cats.find((c) => /enquiry|question/i.test(c)) ?? cats[0] ?? 'General';
  const urgent = URGENT.test(text);
  const upset = UPSET.test(text);
  const priority: Priority = /phishing|bank details|outage|whole team|everyone/i.test(text) ? 'urgent' : urgent ? 'high' : upset ? 'high' : /question|could you|can you|wondering/i.test(text) ? 'low' : 'medium';
  if (urgent) reasons.push('Time-sensitive wording');
  if (upset) reasons.push('Sounds unhappy');
  return { category, priority, sentiment: upset ? 'upset' : urgent ? 'concerned' : 'calm', reasons, article: bestArticle(text, ctx.data.articles) };
}

export const triageTicket = (t: Ticket, ctx: Ctx) => triageText(`${t.subject}. ${t.messages.find((m) => m.from === 'them')?.body ?? ''}`, ctx, t.id);

const STOP = new Set(['the', 'and', 'for', 'you', 'your', 'our', 'are', 'can', 'what', 'how', 'with', 'this', 'that', 'have', 'has', 'was', 'from', 'but', 'not', 'any', 'all', 'its', 'out', 'who', 'about', 'there', 'would', 'could', 'they', 'them', 'will', 'just', 'need', 'please', 'thanks', 'hi', 'hello', 'do', 'we', 'is', 'it', 'of', 'to', 'in', 'on', 'a', 'an', 'if', 'or', 'be', 'at', 'as', 'by', 'so', 'my', 'me', 'us', 'get']);
const words = (s: string) => new Set((s.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.replace(/(ing|ed|es|s)$/, '')));

/** The published article sharing the most words with a question, if it shares enough. */
export function bestArticle(text: string, articles: Article[]): Article | null {
  const mine = words(text);
  let best: Article | null = null;
  let score = 0;
  for (const a of articles) {
    if (a.status !== 'published') continue;
    const theirs = words(`${a.title} ${a.title} ${a.body}`);
    let n = 0;
    for (const w of mine) if (theirs.has(w)) n++;
    if (n > score) [best, score] = [a, n];
  }
  return score >= 2 ? best : null;
}

// ── Inbox ───────────────────────────────────────────────────────────────

export interface Intent {
  intent: 'Sales enquiry' | 'Support' | 'Billing' | 'Partnership' | 'Spam' | 'Other';
  confidence: number;
  sentiment: Triage['sentiment'];
  reasons: string[];
  article: Article | null;
}

/** How a hotel's or an estate agent's buyers ask: a wedding, a party, a show-round, a valuation, a viewing. */
const SECTOR_SALES = /wedding|getting married|(christmas|birthday|private|engagement|leaving|retirement|summer) party|party (for|of) \d|venue for|show-?round|look round|corporate rate|rate for regular|valuation|value (it|our|my)|be worth|sell (our|my|to)|selling (our|my)|let (my|our|it)\b|full management|still available|still on the market|(book|arrange) a viewing/;

export function classify(conv: Conversation, ctx: Ctx): Intent {
  const text = `${conv.subject}. ${conv.messages.find((m) => m.from === 'them')?.body ?? ''}`;
  const t = text.toLowerCase();
  const tri = triageText(text, ctx);
  const known = conv.contact ? ctx.data.contacts.find((c) => c.id === conv.contact) : undefined;
  const customer = known?.lifecycle === 'customer' || known?.lifecycle === 'evangelist';
  let intent: Intent['intent'] = 'Other';
  const reasons: string[] = [];
  if (/guarantee|limited spaces|reply yes|page one|!!/.test(t)) { intent = 'Spam'; reasons.push('Promotional wording, unknown sender'); }
  else if (/partner|referr|overlap|collaborat/.test(t)) { intent = 'Partnership'; reasons.push('Proposes working together'); }
  // "What would we be charged if we cancel?" is a question about cancelling, not an invoice.
  else if (/cancel|refund/.test(t) && !/invoice/.test(t)) { intent = 'Support'; reasons.push('About cancelling or a refund'); }
  else if (/invoice|billing|payment|charged/.test(t)) { intent = 'Billing'; reasons.push('About invoices or payment'); }
  else if ((/pric|quote|demo|team of|see it working|how (would|does) (this|it) work|work with|outgrown|webinar|contract ends/.test(t) || SECTOR_SALES.test(t)) && !customer) { intent = 'Sales enquiry'; reasons.push('Asks about buying'); }
  else if (customer || /cancel|refund|response time|gdpr|data|not working|help/.test(t)) { intent = 'Support'; reasons.push(customer ? 'From a customer' : 'A question about how things work'); }
  if (known) reasons.push(`Known ${customer ? 'customer' : 'contact'}: ${known.first} ${known.last}`);
  return { intent, confidence: intent === 'Other' ? 0.4 : intent === 'Spam' ? 0.9 : 0.8, sentiment: tri.sentiment, reasons, article: intent === 'Support' || intent === 'Sales enquiry' ? tri.article : null };
}

/** A policy from the website that answers a question, by its kind. */
export function policyFor(text: string, profile: BrandProfile | null | undefined) {
  const t = text.toLowerCase();
  const kind = /cancel|notice/.test(t) ? 'cancellation' : /refund|money back/.test(t) ? 'refunds' : /response time|sla|how quickly/.test(t) ? 'sla' : /gdpr|data|privacy/.test(t) ? 'privacy' : /pay|invoice/.test(t) ? 'payment' : null;
  if (!kind) return null;
  return profile?.policies.find((p) => p.kind === kind) ?? (kind === 'cancellation' || kind === 'refunds' ? profile?.policies.find((p) => p.kind === 'terms') ?? null : null);
}

// ── Duplicates ──────────────────────────────────────────────────────────

export interface Twin {
  keep: Contact;
  drop: Contact;
  why: string;
}

/** Contacts that look like the same person: same name at the same company, or the same email. The older, fuller one is kept. */
export function duplicates(data: Data): Twin[] {
  const out: Twin[] = [];
  const seen = new Map<string, Contact>();
  const fuller = (a: Contact, b: Contact) => [a.phone, a.title, a.owner].filter(Boolean).length - [b.phone, b.title, b.owner].filter(Boolean).length || a.created.localeCompare(b.created) * -1;
  for (const c of data.contacts) {
    const key = `${c.first} ${c.last}|${c.company ?? ''}`.toLowerCase();
    const prior = seen.get(key) ?? [...seen.values()].find((x) => x.email && x.email === c.email);
    if (prior) {
      const [keep, drop] = fuller(prior, c) >= 0 ? [prior, c] : [c, prior];
      out.push({ keep, drop, why: prior.email === c.email ? 'Same email address' : 'Same name at the same company' });
    } else seen.set(key, c);
  }
  return out;
}

/** Records missing what a team relies on: no job title, no phone, no owner. */
export function gaps(data: Data): { contact: Contact; missing: string[] }[] {
  return data.contacts
    .filter((c) => c.lifecycle !== 'subscriber')
    .map((c) => ({ contact: c, missing: [!c.title ? 'job title' : '', !c.phone ? 'phone' : '', !c.owner ? 'owner' : ''].filter(Boolean) }))
    .filter((x) => x.missing.length);
}
