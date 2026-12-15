// The CRM's four core objects described once: their system properties, the
// choices a property offers, how a value is read and written (custom ones
// live under `custom`), and how a saved filter matches a record. The index
// and record pages, lists, workflows and the Copilot all read from here.

import { LIFECYCLE, presetFor } from './presets.ts';
import { daysBetween } from './random.ts';
import type { CrmConfig, Deal, Filter, Forecast, ObjectType, Pipeline, PropDef, Stage, TicketStage, Value } from './types.ts';

/** "a" or "an" before a word, by its sound: an enquiry, an event, a booking, a unit. Every word a business can rename needs it. */
export const aOrAn = (word: string) => (/^(?:[aio]|e(?!u)|u(?!ni|s[aeiu]|r[aeiou]|ti)|hour|hon|heir)/i.test(word.trim()) ? 'an' : 'a');

export const COMPANY_TYPES: Record<string, string> = { prospect: 'Prospect', customer: 'Customer', partner: 'Partner', churned: 'Former customer' };
export const FORECAST_LABELS: Record<Forecast | 'closed', string> = { pipeline: 'Pipeline', best_case: 'Best case', commit: 'Commit', omitted: 'Omitted', closed: 'Closed won' };
export const PRIORITY_LABELS: Record<string, string> = { low: 'Low', medium: 'Medium', high: 'High', urgent: 'Urgent' };
export const DEAL_TYPES: Record<string, string> = { new: 'New business', expansion: 'Expansion', renewal: 'Renewal' };
export const CHANNEL_LABELS: Record<string, string> = { email: 'Email', chat: 'Chat', phone: 'Phone', form: 'Form', portal: 'Portal' };
export const TIERS: Record<string, string> = { A: 'Tier A', B: 'Tier B', C: 'Tier C' };

export const OBJECT_LABELS = (config: CrmConfig): Record<ObjectType, { one: string; many: string }> => ({
  contacts: { one: config.terms.contact, many: config.terms.contacts },
  companies: { one: config.terms.company, many: config.terms.companies },
  deals: { one: config.terms.deal, many: config.terms.deals },
  tickets: { one: 'Ticket', many: 'Tickets' },
});

// ── Pipelines ────────────────────────────────────────────────────────────

export const pipelineOf = (config: CrmConfig, id: string | null | undefined): Pipeline => config.pipelines.find((p) => p.id === id) ?? config.pipelines[0];
export const stagesOf = (config: CrmConfig, pipeline: string | null | undefined): Stage[] => pipelineOf(config, pipeline).stages;
export const allStages = (config: CrmConfig): Stage[] => config.pipelines.flatMap((p) => p.stages);

/** A deal's stage, looked up in its own pipeline first. */
export function stageOf(config: CrmConfig, stage: string, pipeline?: string | null): Stage | undefined {
  return (pipeline ? stagesOf(config, pipeline).find((s) => s.id === stage) : undefined) ?? allStages(config).find((s) => s.id === stage);
}

export const dealStage = (config: CrmConfig, d: Pick<Deal, 'stage' | 'pipeline'>) => stageOf(config, d.stage, d.pipeline);
export const isOpen = (config: CrmConfig, d: Pick<Deal, 'stage' | 'pipeline'>) => dealStage(config, d)?.kind === 'open';
export const isWon = (config: CrmConfig, d: Pick<Deal, 'stage' | 'pipeline'>) => dealStage(config, d)?.kind === 'won';
export const isLost = (config: CrmConfig, d: Pick<Deal, 'stage' | 'pipeline'>) => dealStage(config, d)?.kind === 'lost';
export const firstOpen = (config: CrmConfig, pipeline?: string | null) => stagesOf(config, pipeline).find((s) => s.kind === 'open') ?? stagesOf(config, pipeline)[0];
export const wonStage = (config: CrmConfig, pipeline?: string | null) => stagesOf(config, pipeline).find((s) => s.kind === 'won');
export const lostStage = (config: CrmConfig, pipeline?: string | null) => stagesOf(config, pipeline).find((s) => s.kind === 'lost');

export const ticketStage = (config: CrmConfig, id: string): TicketStage | undefined => config.ticket_stages.find((s) => s.id === id);
export const ticketOpen = (config: CrmConfig, t: { stage: string }) => ticketStage(config, t.stage)?.kind !== 'closed';

/** The forecast category: set by hand, or from the stage's likelihood. */
export function forecastOf(config: CrmConfig, d: Deal): Forecast | 'closed' {
  const s = dealStage(config, d);
  if (s?.kind === 'won') return 'closed';
  if (s?.kind === 'lost') return 'omitted';
  if (d.forecast) return d.forecast;
  const p = s?.probability ?? 0;
  return p >= 80 ? 'commit' : p >= 45 ? 'best_case' : 'pipeline';
}

// ── Properties ───────────────────────────────────────────────────────────

const p = (id: string, label: string, type: PropDef['type'], group: string, more: Partial<PropDef> = {}): PropDef => ({ id, label, type, group, ...more });

export function systemProps(object: ObjectType, config: CrmConfig): PropDef[] {
  const t = config.terms;
  switch (object) {
    case 'contacts': return [
      p('first', 'First name', 'text', 'About', { required: true }),
      p('last', 'Last name', 'text', 'About', { required: true }),
      p('email', 'Email', 'email', 'About'),
      p('phone', 'Phone', 'phone', 'About'),
      p('title', 'Job title', 'text', 'About'),
      p('company', t.company, 'select', 'About'),
      p('owner', 'Owner', 'owner', 'Sales'),
      p('lifecycle', 'Lifecycle stage', 'select', 'Sales'),
      p('lead_status', 'Lead status', 'select', 'Sales'),
      p('source', 'Source', 'select', 'Marketing'),
      p('opt_in', 'Agreed to marketing emails', 'checkbox', 'Marketing'),
      p('tags', 'Tags', 'multi', 'About'),
      p('created', 'Created', 'date', 'About', { readonly: true }),
    ];
    case 'companies': return [
      p('name', 'Name', 'text', 'About', { required: true }),
      p('domain', 'Web address', 'text', 'About'),
      p('sector', t.sector ?? 'Sector', 'select', 'About'),
      ...(presetFor(config.preset, config.niche).private ? [p('private', 'Private client', 'checkbox', 'About')] : []),
      p('staff', 'Employees', 'number', 'About'),
      p('town', 'Town', 'text', 'About'),
      p('phone', 'Phone', 'phone', 'About'),
      p('owner', 'Owner', 'owner', 'Sales'),
      p('type', 'Type', 'select', 'Sales'),
      p('lifecycle', 'Lifecycle stage', 'select', 'Sales'),
      p('tier', 'Tier', 'select', 'Sales'),
      p('arr', t.annual ?? 'Annual recurring revenue', 'currency', 'Customer'),
      p('renewal', t.renewal ?? 'Renewal date', 'date', 'Customer'),
      p('nps', 'Last NPS score', 'number', 'Customer'),
      p('source', 'Source', 'select', 'Marketing'),
      p('tags', 'Tags', 'multi', 'About'),
      p('created', 'Created', 'date', 'About', { readonly: true }),
    ];
    case 'deals': return [
      p('name', `${t.deal} name`, 'text', 'About', { required: true }),
      p('pipeline', 'Pipeline', 'select', 'About'),
      p('stage', 'Stage', 'select', 'About'),
      p('value', t.value, 'currency', 'About'),
      p('close', 'Close date', 'date', 'About'),
      p('owner', 'Owner', 'owner', 'About'),
      p('company', t.company, 'select', 'About'),
      p('contact', `Main ${t.contact.toLowerCase()}`, 'select', 'About'),
      p('type', 'Type', 'select', 'Sales'),
      p('forecast', 'Forecast category', 'select', 'Sales', { description: 'Leave empty to work it out from the stage.' }),
      p('priority', 'Priority', 'select', 'Sales'),
      p('next_step', 'Next step', 'text', 'Sales'),
      p('next_date', 'Next step date', 'date', 'Sales'),
      p('competitors', 'Competing with', 'multi', 'Sales'),
      p('source', 'Source', 'select', 'Marketing'),
      p('lost_reason', 'Lost reason', 'select', 'Sales'),
      p('created', 'Created', 'date', 'About', { readonly: true }),
    ];
    case 'tickets': return [
      p('subject', 'Subject', 'text', 'About', { required: true }),
      p('stage', 'Status', 'select', 'About'),
      p('priority', 'Priority', 'select', 'About'),
      p('category', 'Category', 'select', 'About'),
      p('owner', 'Owner', 'owner', 'About'),
      p('company', t.company, 'select', 'About'),
      p('contact', t.contact, 'select', 'About'),
      p('channel', 'Channel', 'select', 'About'),
      p('sla_due', 'First reply due', 'date', 'Service', { readonly: true }),
      p('csat', 'Satisfaction (1 to 5)', 'number', 'Service', { readonly: true }),
      p('tags', 'Tags', 'multi', 'About'),
      p('created', 'Created', 'date', 'About', { readonly: true }),
    ];
  }
}

export function allProps(object: ObjectType, config: CrmConfig): PropDef[] {
  return [...systemProps(object, config), ...(config.properties[object] ?? []).map((d) => ({ ...d, custom: true }))];
}

export function propDef(object: ObjectType, config: CrmConfig, id: string): PropDef | undefined {
  return allProps(object, config).find((d) => d.id === id);
}

export function getValue(record: object, def: Pick<PropDef, 'id' | 'custom'>): Value {
  const r = record as Record<string, unknown> & { custom?: Record<string, Value> };
  const v = def.custom ? r.custom?.[def.id] : r[def.id];
  return v === undefined ? null : (v as Value);
}

export function setValue<T extends object>(record: T, def: Pick<PropDef, 'id' | 'custom'>, v: Value): T {
  const r = record as T & { custom?: Record<string, Value> };
  return def.custom ? { ...r, custom: { ...(r.custom ?? {}), [def.id]: v } } : { ...r, [def.id]: v };
}

export interface Option {
  value: string;
  label: string;
}

const opts = (list: string[]): Option[] => list.map((x) => ({ value: x, label: x }));
const optsOf = (map: Record<string, string>): Option[] => Object.entries(map).map(([value, label]) => ({ value, label }));

/**
 * The choices a select, multi or owner property offers. `record` matters for
 * a deal's stage (its own pipeline's stages); `names` lists companies and
 * contacts for the association pickers.
 */
export function optionsOf(object: ObjectType, def: PropDef, config: CrmConfig, ctx: { record?: object; sectors?: string[]; companies?: Option[]; contacts?: Option[] } = {}): Option[] {
  if (def.custom) return opts(def.options ?? []);
  switch (def.id) {
    case 'owner': return config.team.map((m) => ({ value: m.id, label: m.name }));
    case 'lifecycle': return LIFECYCLE.map((l) => ({ value: l, label: config.lifecycle_labels[l] }));
    case 'lead_status': return opts(config.lead_statuses);
    case 'source': return opts(config.sources);
    case 'sector': return opts([...new Set([...(ctx.sectors ?? []), ...config.icp.sectors])].sort());
    case 'type': return object === 'companies' ? optsOf(COMPANY_TYPES) : optsOf(DEAL_TYPES);
    case 'tier': return optsOf(TIERS);
    case 'pipeline': return config.pipelines.map((x) => ({ value: x.id, label: x.label }));
    case 'stage':
      if (object === 'tickets') return config.ticket_stages.map((s) => ({ value: s.id, label: s.label }));
      return stagesOf(config, (ctx.record as Deal | undefined)?.pipeline).map((s) => ({ value: s.id, label: s.label }));
    case 'forecast': return optsOf({ pipeline: 'Pipeline', best_case: 'Best case', commit: 'Commit', omitted: 'Omitted' });
    case 'priority': return object === 'tickets' ? optsOf(PRIORITY_LABELS) : optsOf({ low: 'Low', medium: 'Medium', high: 'High' });
    case 'category': return opts(config.service.categories);
    case 'channel': return optsOf(CHANNEL_LABELS);
    case 'lost_reason': return opts(config.lost_reasons);
    case 'competitors': return opts(config.competitors);
    case 'company': return ctx.companies ?? [];
    case 'contact': return ctx.contacts ?? [];
    default: return opts(def.options ?? []);
  }
}

// ── Filters ──────────────────────────────────────────────────────────────

const asText = (v: Value) => (Array.isArray(v) ? v.join(' ') : v === null ? '' : String(v)).toLowerCase();

/** Does a value pass one filter? Dates compare as YYYY-MM-DD against today. */
export function passes(v: Value, f: Filter, today: string): boolean {
  const want = f.value ?? null;
  switch (f.op) {
    case 'is':
      if (Array.isArray(v)) return v.map(String).includes(String(want));
      if (typeof v === 'boolean') return v === (want === true || want === 'true' || want === 'yes');
      return asText(v) === asText(want);
    case 'is_not':
      if (Array.isArray(v)) return !v.map(String).includes(String(want));
      return asText(v) !== asText(want);
    case 'contains': return asText(v).includes(asText(want));
    case 'gt': return v !== null && v !== '' && (typeof v === 'number' ? v > Number(want) : String(v) > String(want));
    case 'lt': return v !== null && v !== '' && (typeof v === 'number' ? v < Number(want) : String(v) < String(want));
    case 'empty': return v === null || v === '' || (Array.isArray(v) && !v.length);
    case 'not_empty': return !(v === null || v === '' || (Array.isArray(v) && !v.length));
    case 'next_days': {
      if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(v)) return false;
      const d = daysBetween(today, v.slice(0, 10));
      return d >= 0 && d <= Number(want);
    }
    case 'last_days': {
      if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(v)) return false;
      const d = daysBetween(v.slice(0, 10), today);
      return d >= 0 && d <= Number(want);
    }
    case 'older_days': {
      if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(v)) return false;
      return daysBetween(v.slice(0, 10), today) > Number(want);
    }
  }
}

export const FILTER_OPS: Record<string, string> = {
  is: 'is', is_not: 'is not', contains: 'contains', gt: 'is more than', lt: 'is less than', empty: 'is empty', not_empty: 'is known',
  next_days: 'is in the next … days', last_days: 'was in the last … days', older_days: 'is more than … days ago',
};

/** Ops that make sense for a type of property. */
export function opsFor(type: PropDef['type'] | 'computed'): string[] {
  if (type === 'number' || type === 'currency' || type === 'percent' || type === 'computed') return ['gt', 'lt', 'is', 'empty', 'not_empty'];
  if (type === 'date') return ['next_days', 'last_days', 'older_days', 'empty', 'not_empty'];
  if (type === 'select' || type === 'owner' || type === 'multi' || type === 'checkbox') return ['is', 'is_not', 'empty', 'not_empty'];
  return ['contains', 'is', 'is_not', 'empty', 'not_empty'];
}
