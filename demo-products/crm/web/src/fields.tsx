// The columns and filters each object offers: its properties (system and
// custom, from shared/objects.ts) plus what the CRM works out (scores, health,
// last activity, SLA), each with how it reads, sorts, filters and draws.

import type { ReactNode } from 'react';
import { contactName } from '../../src/shared/agents.ts';
import { companyHealth, dealHealth, lastTouch, leadScore, scoreBand, slaState, winScore, type Ctx } from '../../src/shared/insights.ts';
import { allProps, COMPANY_TYPES, DEAL_TYPES, dealStage, FORECAST_LABELS, forecastOf, getValue, optionsOf, PRIORITY_LABELS, ticketStage, type Option } from '../../src/shared/objects.ts';
import { daysBetween } from '../../src/shared/random.ts';
import type { Company, Contact, Deal, Filter, ObjectType, PropDef, Ticket, Value } from '../../src/shared/types.ts';
import type { View } from './prefs.ts';
import { dayLabel, money, relDay } from './format.ts';
import { companyOptions, contactOptions, hrefOf, type AnyRecord } from './records.ts';
import { byId, member, type Snapshot } from './store.ts';
import { Avatar, Badge, CompanyTile, type Tone } from './ui/kit.tsx';

export interface FieldDef {
  id: string;
  label: string;
  type: PropDef['type'] | 'computed';
  options?: Option[];
  get: (r: AnyRecord) => Value;
  cell?: (r: AnyRecord) => ReactNode;
  align?: 'right';
  group: string;
  /** Computed by the CRM: shown with a spark, never editable. */
  computed?: boolean;
  def?: PropDef;
}

const SLA_LABEL: Record<string, [string, Tone]> = { met: ['Met', 'ok'], missed: ['Missed', 'danger'], ok: ['On track', 'plain'], due_soon: ['Due soon', 'warn'], breached: ['Breached', 'danger'] };
export const LIFECYCLE_TONE: Record<string, Tone> = { subscriber: 'plain', lead: 'info', mql: 'info', sql: 'accent', opportunity: 'accent', customer: 'ok', evangelist: 'ok', other: 'plain' };
export const PRIORITY_TONE: Record<string, Tone> = { low: 'plain', medium: 'info', high: 'warn', urgent: 'danger' };
export const HEALTH_TONE: Record<string, Tone> = { good: 'ok', watch: 'warn', risk: 'danger', healthy: 'ok', at_risk: 'danger' };
export const HEALTH_LABEL: Record<string, string> = { good: 'On track', watch: 'Watch', risk: 'At risk', healthy: 'Healthy', at_risk: 'At risk' };

export function StageBadge({ label, kind }: { label: string; kind?: string }) {
  return <Badge tone={kind === 'won' || kind === 'closed' ? 'ok' : kind === 'lost' ? 'danger' : kind === 'waiting' ? 'warn' : 'accent'} dot>{label}</Badge>;
}

export function ScorePill({ score, band }: { score: number; band?: 'hot' | 'warm' | 'cold' }) {
  const b = band ?? (score >= 70 ? 'hot' : score >= 40 ? 'warm' : 'cold');
  return <Badge tone={b === 'hot' ? 'ok' : b === 'warm' ? 'warn' : 'plain'} title={`Score ${score} of 100: ${b}`}><b className="num">{score}</b>&nbsp;{b}</Badge>;
}

function Owner({ snap, id }: { snap: Snapshot; id: string | null }) {
  const m = member(snap, id);
  if (!m) return <span className="faint">Unassigned</span>;
  return <span className="row" style={{ gap: 7 }}><Avatar name={m.name} colour={m.colour} size={22} /><span className="ellipsis">{m.name}</span></span>;
}

function DateCell({ v, today, overdue }: { v: string | null; today: string; overdue?: boolean }) {
  if (!v) return <span className="faint">—</span>;
  const late = overdue && v.slice(0, 10) < today;
  return <span className={late ? '' : undefined} style={late ? { color: 'var(--danger)', fontWeight: 600 } : undefined} title={dayLabel(v, today)}>{relDay(v, today)}</span>;
}

function Link({ object, id, children }: { object: string; id: string; children: ReactNode }) {
  return <a href={hrefOf(object, id)} onClick={(e) => e.stopPropagation()}>{children}</a>;
}

/** Everything a table for this object can show or filter by. */
export function fieldsFor(object: ObjectType, snap: Snapshot, ctx: Ctx): FieldDef[] {
  const { config, today, data } = snap;
  const companies = companyOptions(snap);
  const contacts = contactOptions(snap);
  const sectors = [...new Set(data.companies.map((c) => c.sector).filter(Boolean))];
  const fields: FieldDef[] = allProps(object, config).map((def) => {
    const options = def.type === 'select' || def.type === 'multi' || def.type === 'owner' ? optionsOf(object, def, config, { sectors, companies, contacts }) : undefined;
    const label = (v: Value) => options?.find((o) => o.value === v)?.label ?? (v as string);
    const f: FieldDef = { id: def.id, label: def.label, type: def.type, options, group: def.group, def, get: (r) => getValue(r, def) };
    switch (def.type) {
      case 'owner': f.cell = (r) => <Owner snap={snap} id={getValue(r, def) as string | null} />; break;
      case 'currency': f.align = 'right'; f.cell = (r) => { const v = getValue(r, def); return v === null || v === '' ? <span className="faint">—</span> : <span className="num">{money(Number(v))}</span>; }; break;
      case 'number': f.align = 'right'; f.cell = (r) => { const v = getValue(r, def); return v === null || v === '' ? <span className="faint">—</span> : <span className="num">{Number(v).toLocaleString('en-GB')}</span>; }; break;
      case 'percent': f.align = 'right'; f.cell = (r) => { const v = getValue(r, def); return v === null ? <span className="faint">—</span> : <span className="num">{String(v)}%</span>; }; break;
      case 'date': f.cell = (r) => <DateCell v={getValue(r, def) as string | null} today={today} overdue={def.id === 'close' || def.id === 'next_date'} />; break;
      case 'checkbox': f.cell = (r) => (getValue(r, def) ? <Badge tone="ok">Yes</Badge> : <span className="faint">No</span>); break;
      case 'multi': f.cell = (r) => { const v = (getValue(r, def) as string[] | null) ?? []; return v.length ? <span className="row" style={{ gap: 4 }}>{v.slice(0, 3).map((x) => <Badge key={x} tone="line">{label(x)}</Badge>)}{v.length > 3 && <span className="faint small">+{v.length - 3}</span>}</span> : <span className="faint">—</span>; }; break;
      case 'select': f.cell = (r) => { const v = getValue(r, def); return v === null || v === '' ? <span className="faint">—</span> : <span>{label(v)}</span>; }; break;
      default: f.cell = (r) => { const v = getValue(r, def); return v === null || v === '' ? <span className="faint">—</span> : <span>{String(v)}</span>; };
    }
    return f;
  });
  const set = (id: string, patch: Partial<FieldDef>) => {
    const f = fields.find((x) => x.id === id);
    if (f) Object.assign(f, patch);
  };
  const add = (f: FieldDef) => fields.push({ ...f, computed: true });
  const last = (kind: 'deal' | 'contact' | 'company') => (r: AnyRecord) => lastTouch(ctx, kind, r.id);

  if (object === 'contacts') {
    set('company', { cell: (r) => { const c = byId(data.companies, (r as Contact).company); return c ? <Link object="companies" id={c.id}>{c.name}</Link> : <span className="faint">—</span>; } });
    set('lifecycle', { cell: (r) => <Badge tone={LIFECYCLE_TONE[(r as Contact).lifecycle]}>{config.lifecycle_labels[(r as Contact).lifecycle]}</Badge> });
    fields.unshift({ id: 'name', label: 'Name', type: 'text', group: 'About', get: (r) => contactName(r as Contact), cell: (r) => { const c = r as Contact; return <span className="row" style={{ gap: 10 }}><Avatar name={contactName(c) || '?'} size={30} /><span className="col" style={{ gap: 0 }}><span className="primary-cell ellipsis"><Link object="contacts" id={c.id}>{contactName(c) || c.email}</Link></span><span className="sub ellipsis">{c.email}</span></span></span>; } });
    add({ id: 'score', label: 'Lead score', type: 'computed', group: 'Insights', align: 'right', get: (r) => leadScore(r as Contact, ctx).score, cell: (r) => { const s = leadScore(r as Contact, ctx).score; return <ScorePill score={s} band={scoreBand(s, config)} />; } });
    add({ id: 'last_activity', label: 'Last activity', type: 'date', group: 'Insights', get: last('contact'), cell: (r) => <DateCell v={lastTouch(ctx, 'contact', r.id)} today={today} /> });
    add({ id: 'open_deals', label: `Open ${config.terms.deals.toLowerCase()}`, type: 'computed', group: 'Insights', align: 'right', get: (r) => data.deals.filter((d) => (d.contact === r.id || d.buyers.some((b) => b.id === r.id)) && dealStage(config, d)?.kind === 'open').length });
  }
  if (object === 'companies') {
    set('name', { cell: (r) => { const c = r as Company; return <span className="row" style={{ gap: 10 }}><CompanyTile name={c.name || '?'} size={30} /><span className="col" style={{ gap: 0 }}><span className="primary-cell ellipsis"><Link object="companies" id={c.id}>{c.name}</Link></span><span className="sub ellipsis">{c.domain || (c.private ? 'Private client' : '')}</span></span></span>; } });
    // A person has no headcount: a dash, not a nought.
    set('staff', { cell: (r) => { const c = r as Company; return c.private || !c.staff ? <span className="faint">—</span> : <span className="num">{c.staff.toLocaleString('en-GB')}</span>; } });
    set('type', { cell: (r) => { const t = (r as Company).type; return <Badge tone={t === 'customer' ? 'ok' : t === 'churned' ? 'danger' : t === 'partner' ? 'info' : 'plain'}>{COMPANY_TYPES[t]}</Badge>; } });
    add({ id: 'health', label: 'Health', type: 'computed', group: 'Insights', align: 'right', get: (r) => ((r as Company).type === 'customer' ? companyHealth(r as Company, ctx).score : null), cell: (r) => { if ((r as Company).type !== 'customer') return <span className="faint">—</span>; const h = companyHealth(r as Company, ctx); return <Badge tone={HEALTH_TONE[h.band]} title={h.reasons.map((x) => x.label).join('; ')}><b className="num">{h.score}</b>&nbsp;{HEALTH_LABEL[h.band]}</Badge>; } });
    add({ id: 'pipeline_value', label: `Open ${config.terms.deals.toLowerCase()} value`, type: 'currency', group: 'Insights', align: 'right', get: (r) => data.deals.filter((d) => d.company === r.id && dealStage(config, d)?.kind === 'open').reduce((s, d) => s + d.value, 0), cell: (r) => { const v = data.deals.filter((d) => d.company === r.id && dealStage(config, d)?.kind === 'open').reduce((s, d) => s + d.value, 0); return v ? <span className="num">{money(v)}</span> : <span className="faint">—</span>; } });
    add({ id: 'contacts_count', label: config.terms.contacts, type: 'computed', group: 'Insights', align: 'right', get: (r) => data.contacts.filter((c) => c.company === r.id).length });
    add({ id: 'last_activity', label: 'Last activity', type: 'date', group: 'Insights', get: last('company'), cell: (r) => <DateCell v={lastTouch(ctx, 'company', r.id)} today={today} /> });
  }
  if (object === 'deals') {
    set('name', { cell: (r) => { const d = r as Deal; const c = byId(data.companies, d.company); return <span className="row" style={{ gap: 10 }}><CompanyTile name={c?.name ?? d.name} size={30} /><span className="col" style={{ gap: 0 }}><span className="primary-cell ellipsis"><Link object="deals" id={d.id}>{d.name}</Link></span><span className="sub ellipsis">{c?.name}</span></span></span>; } });
    set('stage', { cell: (r) => { const s = dealStage(config, r as Deal); return s ? <StageBadge label={s.label} kind={s.kind} /> : null; } });
    set('company', { cell: (r) => { const c = byId(data.companies, (r as Deal).company); return c ? <Link object="companies" id={c.id}>{c.name}</Link> : <span className="faint">—</span>; } });
    set('contact', { cell: (r) => { const c = byId(data.contacts, (r as Deal).contact); return c ? <Link object="contacts" id={c.id}>{contactName(c)}</Link> : <span className="faint">—</span>; } });
    set('type', { cell: (r) => <span>{DEAL_TYPES[(r as Deal).type]}</span> });
    set('forecast', { get: (r) => forecastOf(config, r as Deal), cell: (r) => <span>{FORECAST_LABELS[forecastOf(config, r as Deal)]}</span> });
    add({ id: 'status', label: 'Status', type: 'select', group: 'Insights', options: [{ value: 'open', label: 'Open' }, { value: 'won', label: 'Won' }, { value: 'lost', label: 'Lost' }], get: (r) => dealStage(config, r as Deal)?.kind ?? 'open', cell: (r) => { const k = dealStage(config, r as Deal)?.kind; return <Badge tone={k === 'won' ? 'ok' : k === 'lost' ? 'danger' : 'plain'}>{k === 'won' ? 'Won' : k === 'lost' ? 'Lost' : 'Open'}</Badge>; } });
    add({ id: 'health', label: 'Health', type: 'select', group: 'Insights', options: [{ value: 'good', label: 'On track' }, { value: 'watch', label: 'Watch' }, { value: 'risk', label: 'At risk' }], get: (r) => (dealStage(config, r as Deal)?.kind === 'open' ? dealHealth(r as Deal, ctx).health : null), cell: (r) => { if (dealStage(config, r as Deal)?.kind !== 'open') return <span className="faint">—</span>; const h = dealHealth(r as Deal, ctx); return <Badge tone={HEALTH_TONE[h.health]} dot title={h.reasons.join('; ')}>{HEALTH_LABEL[h.health]}</Badge>; } });
    add({ id: 'win', label: 'Win score', type: 'computed', group: 'Insights', align: 'right', get: (r) => (dealStage(config, r as Deal)?.kind === 'open' ? winScore(r as Deal, ctx).score : null), cell: (r) => (dealStage(config, r as Deal)?.kind === 'open' ? <ScorePill score={winScore(r as Deal, ctx).score} /> : <span className="faint">—</span>) });
    add({ id: 'stage_days', label: 'Days in stage', type: 'computed', group: 'Insights', align: 'right', get: (r) => daysBetween((r as Deal).stage_since, today) });
    add({ id: 'last_activity', label: 'Last activity', type: 'date', group: 'Insights', get: last('deal'), cell: (r) => <DateCell v={lastTouch(ctx, 'deal', r.id)} today={today} /> });
  }
  if (object === 'tickets') {
    set('subject', { cell: (r) => { const t = r as Ticket; return <span className="col" style={{ gap: 0 }}><span className="primary-cell ellipsis"><Link object="tickets" id={t.id}>{t.subject}</Link></span><span className="sub">#{t.number}</span></span>; } });
    set('stage', { cell: (r) => { const s = ticketStage(config, (r as Ticket).stage); return s ? <StageBadge label={s.label} kind={s.kind} /> : null; } });
    set('priority', { cell: (r) => <Badge tone={PRIORITY_TONE[(r as Ticket).priority]}>{PRIORITY_LABELS[(r as Ticket).priority]}</Badge> });
    set('company', { cell: (r) => { const c = byId(data.companies, (r as Ticket).company); return c ? <Link object="companies" id={c.id}>{c.name}</Link> : <span className="faint">—</span>; } });
    set('contact', { cell: (r) => { const c = byId(data.contacts, (r as Ticket).contact); return c ? <Link object="contacts" id={c.id}>{contactName(c)}</Link> : <span className="faint">—</span>; } });
    add({ id: 'open', label: 'Open or closed', type: 'select', group: 'Insights', options: [{ value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' }], get: (r) => (ticketStage(config, (r as Ticket).stage)?.kind === 'closed' ? 'closed' : 'open') });
    add({ id: 'sla', label: 'Reply promise', type: 'select', group: 'Insights', options: Object.entries(SLA_LABEL).map(([value, [label]]) => ({ value, label })), get: (r) => slaState(r as Ticket, ctx), cell: (r) => { const [l, tone] = SLA_LABEL[slaState(r as Ticket, ctx)]; return <Badge tone={tone} dot>{l}</Badge>; } });
    add({ id: 'updated', label: 'Last update', type: 'date', group: 'Insights', get: (r) => (r as Ticket).updated, cell: (r) => <DateCell v={(r as Ticket).updated} today={today} /> });
  }
  return fields;
}

export const DEFAULT_COLUMNS: Record<ObjectType, string[]> = {
  contacts: ['name', 'company', 'lifecycle', 'score', 'owner', 'last_activity', 'lead_status'],
  companies: ['name', 'type', 'sector', 'staff', 'owner', 'arr', 'health', 'renewal'],
  deals: ['name', 'stage', 'value', 'close', 'owner', 'health', 'win', 'next_step'],
  tickets: ['subject', 'stage', 'priority', 'sla', 'owner', 'company', 'category', 'created'],
};

/** The views every object starts with; people add their own. "__me" is whoever is signed in. */
export function defaultViews(object: ObjectType, snap: Snapshot): View[] {
  const v = (id: string, name: string, filters: Filter[], extra: Partial<View> = {}): View => ({ id, name, filters, sort: null, columns: null, layout: 'table', fixed: true, ...extra });
  switch (object) {
    case 'contacts': return [
      v('all', `All ${snap.config.terms.contacts.toLowerCase()}`, []),
      v('mine', 'Mine', [{ prop: 'owner', op: 'is', value: '__me' }]),
      v('hot', 'Hot leads', [{ prop: 'score', op: 'gt', value: 69 }, { prop: 'lifecycle', op: 'is_not', value: 'customer' }], { sort: { prop: 'score', dir: 'desc' } }),
      v('new', 'New this week', [{ prop: 'created', op: 'last_days', value: 7 }]),
      v('customers', 'Customers', [{ prop: 'lifecycle', op: 'is', value: 'customer' }]),
    ];
    case 'companies': return [
      v('all', `All ${snap.config.terms.companies.toLowerCase()}`, []),
      v('mine', 'Mine', [{ prop: 'owner', op: 'is', value: '__me' }]),
      v('customers', 'Customers', [{ prop: 'type', op: 'is', value: 'customer' }], { sort: { prop: 'arr', dir: 'desc' } }),
      v('renewing', 'Renewing in 90 days', [{ prop: 'renewal', op: 'next_days', value: 90 }], { sort: { prop: 'renewal', dir: 'asc' } }),
      v('risk', 'Health at risk', [{ prop: 'health', op: 'lt', value: 45 }]),
    ];
    case 'deals': return [
      v('board', 'Board', [{ prop: 'status', op: 'is', value: 'open' }], { layout: 'board' }),
      v('open', `All open ${snap.config.terms.deals.toLowerCase()}`, [{ prop: 'status', op: 'is', value: 'open' }], { sort: { prop: 'value', dir: 'desc' } }),
      v('mine', 'Mine', [{ prop: 'owner', op: 'is', value: '__me' }, { prop: 'status', op: 'is', value: 'open' }]),
      v('closing', 'Closing in 30 days', [{ prop: 'close', op: 'next_days', value: 30 }, { prop: 'status', op: 'is', value: 'open' }], { sort: { prop: 'close', dir: 'asc' } }),
      v('risk', 'At risk', [{ prop: 'health', op: 'is', value: 'risk' }], { sort: { prop: 'value', dir: 'desc' } }),
      v('won', 'Won', [{ prop: 'status', op: 'is', value: 'won' }], { sort: { prop: 'close', dir: 'desc' } }),
    ];
    case 'tickets': return [
      v('open', 'Open', [{ prop: 'open', op: 'is', value: 'open' }], { sort: { prop: 'created', dir: 'desc' } }),
      v('board', 'Board', [], { layout: 'board' }),
      v('mine', 'Mine', [{ prop: 'owner', op: 'is', value: '__me' }, { prop: 'open', op: 'is', value: 'open' }]),
      v('unassigned', 'Unassigned', [{ prop: 'owner', op: 'empty' }, { prop: 'open', op: 'is', value: 'open' }]),
      v('breached', 'Reply overdue', [{ prop: 'sla', op: 'is', value: 'breached' }]),
      v('all', 'All tickets', []),
    ];
  }
}
