// Reports: a ReportSpec in, rows out. Dashboards, the report builder, the AI's
// "ask a question" and the CLI's checks all go through run(), so a number on a
// tile is the number the drill-down lists (BUILD-PLAN D12: rules, with reasons).

import { leadScore, type Ctx } from './insights.ts';
import { LIFECYCLE } from './presets.ts';
import { CHANNEL_LABELS, COMPANY_TYPES, DEAL_TYPES, FORECAST_LABELS, PRIORITY_LABELS, TIERS, forecastOf, isLost, isOpen, isWon, stageOf, ticketOpen } from './objects.ts';
import { addDays, day, daysBetween, parseDay } from './random.ts';
import type { Activity, Company, Contact, Deal, Meeting, ReportSource, ReportSpec, Ticket } from './types.ts';

type Row = Deal | Contact | Company | Ticket | Activity | Meeting;

export type Unit = 'count' | 'money' | 'minutes' | 'hours' | 'days' | 'rating' | 'points' | 'number';

export interface ReportRow {
  key: string;
  label: string;
  /** For a tooltip: "December 2026", "Week of 7 December". */
  full: string;
  value: number;
  /** Records behind the value. */
  count: number;
  ids: string[];
}

export interface ReportResult {
  rows: ReportRow[];
  /** The whole: a sum, a count or an average over every record that passed. */
  total: number;
  count: number;
  unit: Unit;
  /** The same figure for the period before, for a number tile. */
  previous: number | null;
  /** In words: "won deals, last 90 days". */
  scope: string;
  /** Rows are in time order (line and column charts). */
  timeline: boolean;
}

// ── What can be reported on ─────────────────────────────────────────────

export interface SourceMeta {
  label: string;
  groups: Record<string, string>;
  fields: Record<string, { label: string; unit: Unit }>;
  statuses: ('open' | 'won' | 'lost' | 'any')[];
}

export const SOURCES: Record<ReportSource, SourceMeta> = {
  deals: {
    label: 'Deals',
    groups: { none: 'Nothing (one number)', month: 'Month', week: 'Week', close_month: 'Expected close month', stage: 'Stage', owner: 'Owner', source: 'Source', type: 'Deal type', pipeline: 'Pipeline', forecast: 'Forecast category', priority: 'Priority', lost_reason: 'Lost reason', campaign: 'Campaign', sector: 'Sector' },
    fields: { value: { label: 'Value', unit: 'money' }, cycle_days: { label: 'Days to close', unit: 'days' } },
    statuses: ['any', 'open', 'won', 'lost'],
  },
  contacts: {
    label: 'Contacts',
    groups: { none: 'Nothing (one number)', month: 'Month created', week: 'Week created', lifecycle: 'Lifecycle stage', source: 'Source', owner: 'Owner', lead_status: 'Lead status', campaign: 'Campaign', sector: 'Sector' },
    fields: { score: { label: 'Lead score', unit: 'points' } },
    statuses: ['any'],
  },
  companies: {
    label: 'Companies',
    groups: { none: 'Nothing (one number)', month: 'Month created', type: 'Type', sector: 'Sector', tier: 'Tier', owner: 'Owner', lifecycle: 'Lifecycle stage', source: 'Source', town: 'Town' },
    fields: { arr: { label: 'Annual value', unit: 'money' }, staff: { label: 'Staff', unit: 'number' }, nps: { label: 'NPS', unit: 'number' } },
    statuses: ['any'],
  },
  tickets: {
    label: 'Tickets',
    groups: { none: 'Nothing (one number)', month: 'Month opened', week: 'Week opened', stage: 'Status', priority: 'Priority', category: 'Category', channel: 'Channel', owner: 'Owner' },
    fields: { csat: { label: 'Satisfaction (1 to 5)', unit: 'rating' }, first_hours: { label: 'Hours to first reply', unit: 'hours' }, resolve_hours: { label: 'Hours to close', unit: 'hours' } },
    statuses: ['any', 'open'],
  },
  activities: {
    label: 'Activities',
    groups: { none: 'Nothing (one number)', month: 'Month', week: 'Week', kind: 'Kind', owner: 'Who' },
    fields: { minutes: { label: 'Minutes', unit: 'minutes' } },
    statuses: ['any'],
  },
  meetings: {
    label: 'Meetings',
    groups: { none: 'Nothing (one number)', month: 'Month', week: 'Week', kind: 'Kind', owner: 'Owner', status: 'Status' },
    fields: { minutes: { label: 'Minutes', unit: 'minutes' } },
    statuses: ['any'],
  },
};

export const RANGES: Record<NonNullable<NonNullable<ReportSpec['filter']>['range']>, string> = { '30d': 'Last 30 days', '90d': 'Last 90 days', '12m': 'Last 12 months', all: 'All time' };
export const CHARTS: Record<ReportSpec['chart'], string> = { number: 'Number', bar: 'Bar', column: 'Column', line: 'Line', funnel: 'Funnel', table: 'Table' };

const RANGE_DAYS = { '30d': 30, '90d': 90, '12m': 365, all: 0 } as const;
const TIME_GROUPS = new Set(['month', 'week', 'close_month']);
/** Groups with an order of their own; the rest are sorted biggest first. */
const ORDERED = new Set(['stage', 'lifecycle', 'priority', 'forecast', 'pipeline', 'type', 'tier', 'status', 'kind', 'channel', ...TIME_GROUPS]);

const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// ── The engine ──────────────────────────────────────────────────────────

const recordsOf = (source: ReportSource, ctx: Ctx): Row[] => ctx.data[source] as Row[];

/** The date a record is counted on: when it was won or lost, else when it began. */
function dateOf(source: ReportSource, r: Row, spec: ReportSpec): string {
  switch (source) {
    case 'deals': {
      const s = spec.filter?.status;
      return s === 'won' || s === 'lost' ? (r as Deal).close : (r as Deal).created;
    }
    case 'activities': return (r as Activity).at.slice(0, 10);
    case 'meetings': return (r as Meeting).start.slice(0, 10);
    default: return (r as Contact | Company | Ticket).created.slice(0, 10);
  }
}

function statusPasses(source: ReportSource, r: Row, status: string | undefined, ctx: Ctx): boolean {
  if (!status || status === 'any') return true;
  if (source === 'deals') {
    const d = r as Deal;
    return status === 'open' ? isOpen(ctx.config, d) : status === 'won' ? isWon(ctx.config, d) : isLost(ctx.config, d);
  }
  if (source === 'tickets') return status === 'open' ? ticketOpen(ctx.config, r as Ticket) : !ticketOpen(ctx.config, r as Ticket);
  return true;
}

const ownerOf = (source: ReportSource, r: Row): string | null => (source === 'activities' ? (r as Activity).by : ((r as { owner?: string | null }).owner ?? null));

function hoursBetween(a: string, b: string): number {
  return Math.max(0, (Date.parse(b.length === 10 ? `${b}T12:00:00` : b) - Date.parse(a.length === 10 ? `${a}T12:00:00` : a)) / 3_600_000);
}

/** The number a record adds: 1 for a count, else its field (null when it has none). */
function measureOf(source: ReportSource, r: Row, spec: ReportSpec, ctx: Ctx): number | null {
  if (spec.measure === 'count') return 1;
  switch (`${source}.${spec.field}`) {
    case 'deals.value': return (r as Deal).value;
    case 'deals.cycle_days': return isOpen(ctx.config, r as Deal) ? null : Math.max(0, daysBetween((r as Deal).created, (r as Deal).close));
    case 'companies.arr': return (r as Company).arr;
    case 'companies.staff': return (r as Company).staff;
    case 'companies.nps': return (r as Company).nps;
    case 'contacts.score': return leadScore(r as Contact, ctx).score;
    case 'tickets.csat': return (r as Ticket).csat;
    case 'tickets.first_hours': return (r as Ticket).first_response ? hoursBetween((r as Ticket).created, (r as Ticket).first_response!) : null;
    case 'tickets.resolve_hours': return (r as Ticket).closed ? hoursBetween((r as Ticket).created, (r as Ticket).closed!) : null;
    case 'activities.minutes': return (r as Activity).minutes ?? null;
    case 'meetings.minutes': return (r as Meeting).minutes;
    default: return null;
  }
}

export function unitOf(spec: Pick<ReportSpec, 'source' | 'measure' | 'field'>): Unit {
  if (spec.measure === 'count') return 'count';
  return SOURCES[spec.source]?.fields[spec.field ?? '']?.unit ?? 'number';
}

const companyOf = (ctx: Ctx, id: string | null | undefined) => (id ? ctx.data.companies.find((c) => c.id === id) : undefined);

/** Which bar a record falls in: a key, and the words to show for it. */
function keyOf(source: ReportSource, group: string, r: Row, spec: ReportSpec, ctx: Ctx): [string, string] | null {
  const team = (id: string | null) => (id ? ctx.config.team.find((m) => m.id === id)?.name ?? (id.startsWith('agent:') ? 'Agents' : id.startsWith('workflow:') ? 'Workflows' : 'Someone else') : 'No owner');
  const rec = r as unknown as Record<string, unknown>;
  switch (group) {
    case 'none': return ['all', 'All'];
    case 'month': { const d = dateOf(source, r, spec); return [d.slice(0, 7), d.slice(0, 7)]; }
    case 'close_month': { const d = (r as Deal).close; return [d.slice(0, 7), d.slice(0, 7)]; }
    case 'week': { const d = mondayOf(dateOf(source, r, spec)); return [d, d]; }
    case 'owner': { const o = ownerOf(source, r); const name = team(o); return [o?.startsWith('agent:') ? 'agents' : o?.startsWith('workflow:') ? 'workflows' : o ?? 'none', name]; }
    case 'stage': {
      if (source === 'tickets') { const s = ctx.config.ticket_stages.find((x) => x.id === (r as Ticket).stage); return [(r as Ticket).stage, s?.label ?? (r as Ticket).stage]; }
      const d = r as Deal; return [`${d.pipeline}:${d.stage}`, stageOf(ctx.config, d.stage, d.pipeline)?.label ?? d.stage];
    }
    case 'lifecycle': { const v = String(rec.lifecycle ?? 'other'); return [v, ctx.config.lifecycle_labels[v as keyof typeof ctx.config.lifecycle_labels] ?? v]; }
    case 'type': { const v = String(rec.type ?? ''); return [v, (source === 'companies' ? COMPANY_TYPES : DEAL_TYPES)[v] ?? v]; }
    case 'pipeline': { const v = (r as Deal).pipeline; return [v, ctx.config.pipelines.find((p) => p.id === v)?.label ?? v]; }
    case 'forecast': { const v = forecastOf(ctx.config, r as Deal); return [v, FORECAST_LABELS[v]]; }
    case 'priority': { const v = String(rec.priority ?? 'medium'); return [v, PRIORITY_LABELS[v] ?? v]; }
    case 'channel': { const v = String(rec.channel ?? ''); return [v, CHANNEL_LABELS[v] ?? v]; }
    case 'tier': { const v = String(rec.tier ?? ''); return [v, TIERS[v] ?? v]; }
    case 'campaign': { const v = rec.campaign as string | null; return [v ?? 'none', v ? ctx.data.campaigns.find((c) => c.id === v)?.name ?? v : 'No campaign']; }
    case 'sector': {
      const s = source === 'companies' ? (r as Company).sector : companyOf(ctx, (r as Deal | Contact).company)?.sector;
      return [s ?? 'none', s ?? 'No company'];
    }
    case 'lost_reason': { const v = (r as Deal).lost_reason; return [v ?? 'none', v ?? 'No reason given']; }
    case 'lead_status': { const v = (r as Contact).lead_status; return [v ?? 'none', v ?? 'Not set']; }
    case 'kind': case 'status': case 'source': case 'category': case 'town': {
      const v = rec[group];
      if (v === null || v === undefined || v === '') return ['none', 'Not set'];
      return [String(v), cap(String(v).replace(/_/g, ' '))];
    }
    default: return null;
  }
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function mondayOf(s: string): string {
  const d = parseDay(s);
  const back = (d.getDay() + 6) % 7;
  return day(addDays(d, -back));
}

/** The order a group's bars go in, before records are counted, so empty steps still show. */
function frame(source: ReportSource, group: string, spec: ReportSpec, ctx: Ctx, window: { from: string | null; to: string }): [string, string, string][] {
  const full = (k: string, l: string): [string, string, string] => [k, l, l];
  switch (group) {
    case 'month': case 'close_month': {
      const out: [string, string, string][] = [];
      const forward = group === 'close_month';
      const start = forward ? parseDay(ctx.today) : parseDay(window.from ?? addMonths(ctx.today, -11));
      start.setDate(1);
      const months = forward ? 6 : Math.min(24, Math.max(1, monthsBetween(day(start), window.to) + 1));
      for (let i = 0; i < months; i++) {
        const d = new Date(start.getFullYear(), start.getMonth() + i, 1);
        const y = d.getFullYear(), m = d.getMonth();
        const key = `${y}-${String(m + 1).padStart(2, '0')}`;
        const label = m === 0 || i === 0 ? `${MONTH[m]} ${String(y).slice(2)}` : MONTH[m];
        out.push([key, label, `${MONTH_FULL[m]} ${y}`]);
      }
      return out;
    }
    case 'week': {
      const out: [string, string, string][] = [];
      const last = mondayOf(window.to);
      const weeks = window.from ? Math.min(26, Math.max(1, Math.ceil(daysBetween(window.from, window.to) / 7))) : 12;
      for (let i = weeks - 1; i >= 0; i--) {
        const d = day(addDays(last, -7 * i));
        const dt = parseDay(d);
        out.push([d, `${dt.getDate()} ${MONTH[dt.getMonth()]}`, `Week of ${dt.getDate()} ${MONTH_FULL[dt.getMonth()]}`]);
      }
      return out;
    }
    case 'stage': {
      if (source === 'tickets') return ctx.config.ticket_stages.filter((s) => spec.filter?.status !== 'open' || s.kind !== 'closed').map((s) => full(s.id, s.label));
      const pipes = spec.filter?.pipeline ? ctx.config.pipelines.filter((p) => p.id === spec.filter!.pipeline) : ctx.config.pipelines;
      const status = spec.filter?.status;
      return pipes.flatMap((p) => p.stages.filter((s) => !status || status === 'any' || s.kind === status).map((s) => full(`${p.id}:${s.id}`, pipes.length > 1 ? `${s.label} (${p.label})` : s.label)));
    }
    case 'lifecycle': return LIFECYCLE.filter((l) => l !== 'other').map((l) => full(l, ctx.config.lifecycle_labels[l]));
    case 'priority': return ['urgent', 'high', 'medium', 'low'].filter((p) => source === 'tickets' || p !== 'urgent').map((p) => full(p, PRIORITY_LABELS[p]));
    case 'forecast': return (['commit', 'best_case', 'pipeline', 'omitted', 'closed'] as const).map((f) => full(f, FORECAST_LABELS[f]));
    case 'pipeline': return ctx.config.pipelines.map((p) => full(p.id, p.label));
    default: return [];
  }
}

function addMonths(s: string, n: number): string {
  const d = parseDay(s);
  return day(new Date(d.getFullYear(), d.getMonth() + n, 1));
}

function monthsBetween(a: string, b: string): number {
  const x = parseDay(a), y = parseDay(b);
  return (y.getFullYear() - x.getFullYear()) * 12 + (y.getMonth() - x.getMonth());
}

/** The dates a range covers. Twelve months means this month and the eleven before, so every bar is a whole month. */
function windowOf(spec: ReportSpec, today: string, previous = false): { from: string | null; to: string } {
  const range = spec.filter?.range ?? 'all';
  if (range === 'all') return { from: null, to: today };
  if (range === '12m') {
    const start = addMonths(today, -11);
    return previous ? { from: addMonths(today, -23), to: day(addDays(start, -1)) } : { from: start, to: today };
  }
  const n = RANGE_DAYS[range];
  const to = previous ? day(addDays(today, -n)) : today;
  return { from: day(addDays(to, -n + 1)), to };
}

function compute(spec: ReportSpec, ctx: Ctx, previous: boolean): { rows: ReportRow[]; total: number; count: number } {
  const source = spec.source;
  const window = windowOf(spec, ctx.today, previous);
  const owner = spec.filter?.owner === 'me' ? ctx.config.me : spec.filter?.owner;
  const kept = recordsOf(source, ctx).filter((r) => {
    if (!statusPasses(source, r, spec.filter?.status, ctx)) return false;
    if (spec.filter?.pipeline && source === 'deals' && (r as Deal).pipeline !== spec.filter.pipeline) return false;
    if (owner && ownerOf(source, r) !== owner) return false;
    const at = dateOf(source, r, spec);
    if (window.from && (at < window.from || at > window.to)) return false;
    // Activities and meetings ahead of today have not happened; a range never reaches into the future.
    if (window.from === null && (source === 'activities') && at > ctx.today) return false;
    return true;
  });

  const buckets = new Map<string, { label: string; full: string; sum: number; n: number; ids: string[] }>();
  for (const [k, l, f] of frame(source, spec.group, spec, ctx, window)) buckets.set(k, { label: l, full: f, sum: 0, n: 0, ids: [] });
  const fixed = buckets.size > 0;
  let sum = 0, n = 0;
  for (const r of kept) {
    const v = measureOf(source, r, spec, ctx);
    if (v === null || Number.isNaN(v)) continue;
    const key = keyOf(source, spec.group, r, spec, ctx);
    if (!key) continue;
    let b = buckets.get(key[0]);
    if (!b) {
      if (fixed) continue; // outside the frame: a month before the range, a closed stage when only open ones show
      b = { label: key[1], full: key[1], sum: 0, n: 0, ids: [] };
      buckets.set(key[0], b);
    }
    b.sum += v; b.n += 1; b.ids.push(r.id);
    sum += v; n += 1;
  }

  const avg = spec.measure === 'avg';
  let rows: ReportRow[] = [...buckets.entries()].map(([key, b]) => ({ key, label: b.label, full: b.full, value: avg ? (b.n ? b.sum / b.n : 0) : b.sum, count: b.n, ids: b.ids }));
  if (!ORDERED.has(spec.group)) {
    rows.sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
    // Nine bars or more read as noise: the tail folds into one.
    if (rows.length > 9) {
      const tail = rows.slice(8);
      const tn = tail.reduce((s, r) => s + r.count, 0);
      const tsum = tail.reduce((s, r) => s + (avg ? r.value * r.count : r.value), 0);
      rows = [...rows.slice(0, 8), { key: 'other', label: `Other (${tail.length})`, full: tail.map((r) => r.label).join(', '), value: avg ? (tn ? tsum / tn : 0) : tsum, count: tn, ids: tail.flatMap((r) => r.ids) }];
    }
  }
  return { rows, total: avg ? (n ? sum / n : 0) : sum, count: n };
}

export function run(spec: ReportSpec, ctx: Ctx): ReportResult {
  const now = compute(spec, ctx, false);
  const before = spec.chart === 'number' && (spec.filter?.range ?? 'all') !== 'all' ? compute(spec, ctx, true) : null;
  // No records before is "no comparison", not "up from nothing".
  const previous = before && before.count ? before.total : null;
  return { ...now, unit: unitOf(spec), previous, scope: scopeOf(spec, ctx), timeline: TIME_GROUPS.has(spec.group) };
}

// ── Words ───────────────────────────────────────────────────────────────

export function scopeOf(spec: ReportSpec, ctx: Ctx): string {
  const meta = SOURCES[spec.source];
  const status = spec.filter?.status && spec.filter.status !== 'any' ? `${spec.filter.status} ` : '';
  const pipe = spec.filter?.pipeline && ctx.config.pipelines.length > 1 ? ` in ${ctx.config.pipelines.find((p) => p.id === spec.filter!.pipeline)?.label ?? 'one pipeline'}` : '';
  const owner = spec.filter?.owner ? ` owned by ${spec.filter.owner === 'me' ? 'me' : ctx.config.team.find((m) => m.id === spec.filter!.owner)?.name ?? 'someone'}` : '';
  const range = spec.filter?.range && spec.filter.range !== 'all' ? `, ${RANGES[spec.filter.range].toLowerCase()}` : '';
  return `${status}${meta.label.toLowerCase()}${pipe}${owner}${range}`;
}

export function describe(spec: ReportSpec, ctx: Ctx): string {
  const meta = SOURCES[spec.source];
  const what = spec.measure === 'count' ? 'How many' : `${spec.measure === 'sum' ? 'Total' : 'Average'} ${meta.fields[spec.field ?? '']?.label.toLowerCase() ?? spec.field} of`;
  const by = spec.group === 'none' ? '' : `, by ${meta.groups[spec.group]?.toLowerCase() ?? spec.group}`;
  return `${what} ${scopeOf(spec, ctx)}${by}`;
}

/** Makes a spec the AI (or a person) wrote safe to run: unknown parts fall back. */
export function sanitise(raw: Partial<ReportSpec> | null | undefined, ctx: Ctx): ReportSpec {
  const source: ReportSource = raw?.source && raw.source in SOURCES ? raw.source : 'deals';
  const meta = SOURCES[source];
  const field = raw?.field && raw.field in meta.fields ? raw.field : Object.keys(meta.fields)[0];
  const measure = raw?.measure === 'sum' || raw?.measure === 'avg' ? raw.measure : 'count';
  const group = raw?.group && raw.group in meta.groups ? raw.group : 'none';
  const f = raw?.filter ?? {};
  const status = f.status && meta.statuses.includes(f.status) ? f.status : undefined;
  const range = f.range && f.range in RANGES ? f.range : undefined;
  const pipeline = source === 'deals' && f.pipeline && ctx.config.pipelines.some((p) => p.id === f.pipeline) ? f.pipeline : undefined;
  const owner = f.owner === 'me' || ctx.config.team.some((m) => m.id === f.owner) ? f.owner : undefined;
  const chart = raw?.chart && raw.chart in CHARTS ? raw.chart : group === 'none' ? 'number' : TIME_GROUPS.has(group) ? 'line' : 'bar';
  const spec: ReportSpec = {
    title: String(raw?.title ?? '').slice(0, 80) || 'Untitled report',
    source, measure, group, chart,
    ...(measure !== 'count' ? { field } : {}),
    filter: { ...(status ? { status } : {}), ...(range ? { range } : {}), ...(pipeline ? { pipeline } : {}), ...(owner ? { owner } : {}) },
    ...(raw?.ai ? { ai: true } : {}),
    ...(raw?.question ? { question: String(raw.question).slice(0, 200) } : {}),
  };
  // A number tile needs one number, and a funnel needs steps in order.
  if (spec.chart === 'number' && spec.group !== 'none') spec.chart = 'bar';
  if (spec.chart !== 'number' && spec.chart !== 'table' && spec.group === 'none') spec.chart = 'number';
  if (spec.chart === 'funnel' && !['stage', 'lifecycle'].includes(spec.group)) spec.chart = 'bar';
  return spec;
}

/**
 * A question in plain words to a report, by rule. The AI does this better when
 * it is on; this is what answers when it is not, and it only builds what the
 * engine can run.
 */
export function specFromQuestion(question: string, ctx: Ctx): ReportSpec {
  const q = ` ${question.toLowerCase()} `;
  const has = (re: RegExp) => re.test(q);
  const source: ReportSource =
    has(/ticket|support|satisf|csat|complain|help ?desk|sla/) ? 'tickets'
    : has(/meeting|demo(s)? booked|calendar/) ? 'meetings'
    : has(/\bcalls?\b|emails? (sent|logged)|activit|touch/) ? 'activities'
    : has(/contact|lead|subscriber|lifecycle|sign.?up|mql|sql/) ? 'contacts'
    : has(/compan|account|customers? by|arr\b|annual value|churn/) ? 'companies'
    : 'deals';
  const meta = SOURCES[source];

  let status: NonNullable<ReportSpec['filter']>['status'];
  if (source === 'deals') status = has(/\blost|lose|losing/) ? 'lost' : has(/\bwon\b|\bwin|revenue|sold|closed/) ? 'won' : has(/open|pipeline|forecast|in play/) ? 'open' : undefined;
  if (source === 'tickets' && has(/open|backlog|waiting|outstanding/)) status = 'open';

  const money = has(/how much|value|revenue|£|worth|amount|sales|pipeline|won\b|arr\b|annual value/);
  const measure: ReportSpec['measure'] =
    has(/average|mean|typical|avg/) ? 'avg'
    : has(/how many|number of|count|why|reason/) ? 'count'
    : source === 'tickets' && has(/satisf|csat|rating/) ? 'avg'
    : (source === 'deals' || source === 'companies') && money ? 'sum'
    : 'count';
  const field =
    source === 'deals' ? (has(/days|long|cycle|time to/) ? 'cycle_days' : 'value')
    : source === 'tickets' ? (has(/first (reply|response)/) ? 'first_hours' : has(/close|resolve/) ? 'resolve_hours' : 'csat')
    : source === 'companies' ? (has(/staff|size|employees/) ? 'staff' : has(/nps/) ? 'nps' : 'arr')
    : Object.keys(meta.fields)[0];

  const group =
    has(/by week|weekly|each week|per week/) ? 'week'
    : has(/by month|monthly|each month|per month|over time|trend/) ? (source === 'deals' && status === 'open' ? 'close_month' : 'month')
    : has(/by (rep|owner|person|sales ?person|member)|who |each (rep|person)|per (rep|person)/) ? 'owner'
    : has(/why|reason/) && source === 'deals' ? 'lost_reason'
    : has(/forecast|commit|best case/) && source === 'deals' ? 'forecast'
    : has(/campaign/) && 'campaign' in meta.groups ? 'campaign'
    : has(/sector|industry/) && 'sector' in meta.groups ? 'sector'
    : has(/categor|topic|about what/) && 'category' in meta.groups ? 'category'
    : has(/priority|urgent/) && 'priority' in meta.groups ? 'priority'
    : has(/channel/) && 'channel' in meta.groups ? 'channel'
    : has(/source|where .* (come|came) from|come from/) && 'source' in meta.groups ? 'source'
    : has(/lifecycle|funnel/) && 'lifecycle' in meta.groups ? 'lifecycle'
    : has(/stage|status/) && 'stage' in meta.groups ? 'stage'
    : has(/kind|type/) ? ('kind' in meta.groups ? 'kind' : 'type' in meta.groups ? 'type' : 'none')
    : has(/tier/) && 'tier' in meta.groups ? 'tier'
    : 'none';

  const range: NonNullable<ReportSpec['filter']>['range'] =
    has(/30 days|last month|this month|past month|recent/) ? '30d'
    : has(/quarter|90 days|3 months|three months/) ? '90d'
    : has(/year|12 months|twelve months|annual(ly)?\b/) ? '12m'
    : status === 'won' || status === 'lost' ? '12m'
    : group === 'week' ? '90d'
    : group === 'month' ? '12m'
    : 'all';

  const owner = has(/\b(my|mine|me)\b/) ? 'me' : undefined;
  const chart: ReportSpec['chart'] = group === 'none' ? 'number' : group === 'week' ? 'line' : group === 'month' || group === 'close_month' ? 'column' : group === 'lifecycle' || (group === 'stage' && source === 'deals') ? 'funnel' : 'bar';
  const title = question.trim().replace(/\?+$/, '').replace(/^./, (c) => c.toUpperCase()).slice(0, 80);
  return sanitise({ title, source, measure, field, group, chart, filter: { status, range, owner }, question }, ctx);
}

/** A sentence that answers the question from the result, for the AI-off path. */
export function answerLine(spec: ReportSpec, res: ReportResult, fmt: (v: number, unit: Unit) => string): string {
  if (!res.count) return `Nothing matches: no ${res.scope}.`;
  if (spec.group === 'none') {
    const lead = spec.measure === 'count' ? `${res.count.toLocaleString('en-GB')} ${res.scope}` : `${fmt(res.total, res.unit)} across ${res.count.toLocaleString('en-GB')} ${res.scope}`;
    if (res.previous === null) return `${cap(lead)}.`;
    const change = res.previous ? Math.round(((res.total - res.previous) / Math.abs(res.previous)) * 100) : null;
    return `${cap(lead)}${change === null ? '' : change === 0 ? ', the same as the period before' : `, ${Math.abs(change)}% ${change > 0 ? 'up on' : 'down on'} the period before`}.`;
  }
  const nonzero = res.rows.filter((r) => r.value > 0);
  if (!nonzero.length) return `Nothing matches: no ${res.scope}.`;
  if (res.timeline) {
    const best = [...res.rows].sort((a, b) => b.value - a.value)[0];
    if (spec.group === 'close_month') return `Most is due to close in ${best.full} (${fmt(best.value, res.unit)}); ${fmt(res.rows[0].value, res.unit)} is due this month.`;
    const last = res.rows[res.rows.length - 1];
    return `${cap(best.full)} was highest at ${fmt(best.value, res.unit)}; ${spec.group === 'week' ? 'this week so far' : 'this month so far'}: ${fmt(last.value, res.unit)}.`;
  }
  const top = [...nonzero].sort((a, b) => b.value - a.value);
  const share = spec.measure !== 'avg' && res.total ? ` (${Math.round((top[0].value / res.total) * 100)}% of the total)` : '';
  return `${top[0].label} leads with ${fmt(top[0].value, res.unit)}${share}${top[1] ? `, then ${top[1].label} with ${fmt(top[1].value, res.unit)}` : ''}.`;
}
