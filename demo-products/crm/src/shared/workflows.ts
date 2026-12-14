// Workflows: a trigger and the steps that follow. Event triggers (a record
// created, a deal reaching a stage, a property set, a form filled in) fire as
// the demo is used; time triggers (no activity for N days, a score over N, a
// renewal within N days) are checked when someone presses "Run now". This file
// matches and describes; web/src/actions.ts carries the steps out, so a
// workflow's change looks, logs and undoes like a person's (BUILD-PLAN D10).

import { leadScore, daysQuiet, type Ctx } from './insights.ts';
import { LIFECYCLE_LABELS } from './presets.ts';
import { OBJECT_LABELS, getValue, isOpen, propDef, stageOf } from './objects.ts';
import { daysBetween } from './random.ts';
import type { Company, Contact, Deal, ObjectType, Ticket, Trigger, Value, WfStep, Workflow } from './types.ts';

export type WfEvent =
  | { kind: 'created'; object: ObjectType; id: string }
  | { kind: 'stage'; object: 'deals'; id: string; stage: string; pipeline: string }
  | { kind: 'property'; object: ObjectType; id: string; prop: string; value: Value }
  | { kind: 'form'; form: string; contact: string };

export const TRIGGER_LABELS: Record<Trigger['kind'], string> = {
  created: 'A record is created',
  stage_is: 'A deal reaches a stage',
  property_is: 'A property is set to a value',
  no_activity: 'Nothing logged for a number of days',
  form_submitted: 'A form is filled in',
  score_above: 'A lead score goes over a number',
  renewal_within: 'A renewal is due within a number of days',
};

export const STEP_LABELS: Record<WfStep['kind'], string> = {
  create_task: 'Create a task', set_property: 'Set a property', assign: 'Assign an owner', notify: 'Send an internal notification', enrol: 'Enrol in a sequence',
  draft_email: 'Draft an email for approval', create_ticket: 'Open a ticket', create_deal: 'Create a deal', wait: 'Wait', branch: 'If / then',
};

export const isTimed = (t: Trigger) => t.kind === 'no_activity' || t.kind === 'score_above' || t.kind === 'renewal_within';

/** Which enabled workflows an event starts. */
export function matching(event: WfEvent, workflows: Workflow[]): Workflow[] {
  return workflows.filter((w) => {
    if (!w.on) return false;
    const t = w.trigger;
    switch (event.kind) {
      case 'created': return t.kind === 'created' && w.object === event.object;
      case 'stage': return t.kind === 'stage_is' && w.object === 'deals' && t.key === event.stage && (!t.pipeline || t.pipeline === event.pipeline);
      case 'property': return t.kind === 'property_is' && w.object === event.object && t.key === event.prop && String(t.value ?? '').toLowerCase() === String(event.value ?? '').toLowerCase();
      case 'form': return t.kind === 'form_submitted' && t.key === event.form;
    }
  });
}

type AnyRecord = Contact | Company | Deal | Ticket;

export function recordOf(object: ObjectType, id: string, ctx: Ctx): AnyRecord | undefined {
  return (ctx.data[object] as AnyRecord[]).find((r) => r.id === id);
}

export function recordName(object: ObjectType, r: AnyRecord | undefined): string {
  if (!r) return 'record';
  if (object === 'contacts') return `${(r as Contact).first} ${(r as Contact).last}`;
  if (object === 'tickets') return `#${(r as Ticket).number} ${(r as Ticket).subject}`;
  return (r as Company | Deal).name;
}

/** Records a timed workflow would act on now. */
export function dueFor(w: Workflow, ctx: Ctx): AnyRecord[] {
  const t = w.trigger;
  const n = Number(t.value ?? 0);
  if (t.kind === 'no_activity' && w.object === 'deals') return ctx.data.deals.filter((d) => isOpen(ctx.config, d) && daysQuiet(ctx, 'deal', d.id, d.created) >= n);
  if (t.kind === 'score_above' && w.object === 'contacts') return ctx.data.contacts.filter((c) => (c.lifecycle === 'lead' || c.lifecycle === 'mql') && leadScore(c, ctx).score > n);
  if (t.kind === 'renewal_within' && w.object === 'companies') return ctx.data.companies.filter((c) => c.type === 'customer' && c.renewal && daysBetween(ctx.today, c.renewal) >= 0 && daysBetween(ctx.today, c.renewal) <= n);
  if (t.kind === 'no_activity' && w.object === 'contacts') return ctx.data.contacts.filter((c) => daysQuiet(ctx, 'contact', c.id, c.created) >= n);
  return [];
}

/** Fills {name}, {company}, {value} and {owner} from the record. */
export function fillFor(text: string, object: ObjectType, r: AnyRecord | undefined, ctx: Ctx): string {
  const company = r && 'company' in r && r.company ? ctx.data.companies.find((c) => c.id === r.company)?.name : object === 'companies' ? (r as Company | undefined)?.name : undefined;
  const owner = r && 'owner' in r ? ctx.config.team.find((m) => m.id === r.owner)?.name : undefined;
  return text
    .replace(/\{name\}/g, recordName(object, r))
    .replace(/\{company\}/g, company ?? 'them')
    .replace(/\{value\}/g, r && 'value' in r ? `£${Math.round((r as Deal).value).toLocaleString('en-GB')}` : '')
    .replace(/\{owner\}/g, owner ?? 'the owner');
}

/** The steps that run for a record, with branches resolved and waits kept (they are shown, not slept). */
export function resolve(steps: WfStep[], object: ObjectType, r: AnyRecord | undefined, ctx: Ctx): WfStep[] {
  const out: WfStep[] = [];
  for (const s of steps) {
    if (s.kind !== 'branch') { out.push(s); continue; }
    const def = s.prop ? propDef(object, ctx.config, s.prop) : undefined;
    const v = r && def ? getValue(r, def) : null;
    const holds = String(v ?? '').toLowerCase() === String(s.value ?? '').toLowerCase();
    out.push(...resolve((holds ? s.yes : s.no) ?? [], object, r, ctx));
  }
  return out;
}

// ── Words ───────────────────────────────────────────────────────────────

/** "a contact", "an opportunity". */
export const article = (word: string) => `${/^[aeiou]/i.test(word) ? 'an' : 'a'} ${word}`;

export function describeTrigger(w: Pick<Workflow, 'trigger' | 'object'>, ctx: Ctx): string {
  const t = w.trigger;
  const one = OBJECT_LABELS(ctx.config)[w.object].one.toLowerCase();
  switch (t.kind) {
    case 'created': return `When ${article(one)} is created`;
    case 'stage_is': return `When ${article(OBJECT_LABELS(ctx.config).deals.one.toLowerCase())} reaches ${stageOf(ctx.config, String(t.key ?? ''), t.pipeline)?.label ?? 'a stage'}`;
    case 'property_is': {
      const def = propDef(w.object, ctx.config, String(t.key ?? ''));
      return `When ${article(one)}'s ${def?.label.toLowerCase() ?? t.key} is ${valueWords(String(t.key ?? ''), t.value, ctx)}`;
    }
    case 'no_activity': return `When ${article(one)} has had nothing logged for ${t.value} days`;
    case 'form_submitted': return `When someone fills in "${ctx.data.forms.find((f) => f.id === t.key)?.name ?? 'a form'}"`;
    case 'score_above': return `When a lead's score goes over ${t.value}`;
    case 'renewal_within': return `When a customer's renewal is ${t.value} days away`;
  }
}

function valueWords(prop: string, v: Value | undefined, ctx: Ctx): string {
  if (prop === 'lifecycle') return LIFECYCLE_LABELS[String(v) as keyof typeof LIFECYCLE_LABELS] ?? String(v);
  if (prop === 'owner') return ctx.config.team.find((m) => m.id === v)?.name ?? String(v);
  return String(v ?? '').toLowerCase();
}

export function describeStep(s: WfStep, object: ObjectType, ctx: Ctx): string {
  switch (s.kind) {
    case 'create_task': return `Create a task: "${s.text}"${s.days ? `, due in ${s.days} day${s.days === 1 ? '' : 's'}` : ', due today'}`;
    case 'set_property': {
      const def = propDef(object, ctx.config, String(s.prop ?? ''));
      return `Set ${def?.label.toLowerCase() ?? s.prop} to ${valueWords(String(s.prop ?? ''), s.value, ctx)}`;
    }
    case 'assign': return s.target === 'round_robin' ? 'Assign an owner, round the sales team' : `Assign to ${ctx.config.team.find((m) => m.id === s.target)?.name ?? 'someone'}`;
    case 'notify': return `Notify the owner: "${s.text}"`;
    case 'enrol': return `Enrol in the "${ctx.data.sequences.find((q) => q.id === s.target)?.name ?? 'sequence'}" sequence`;
    case 'draft_email': return `Draft an email for approval: "${s.text}"`;
    case 'create_ticket': return `Open a ticket: "${s.text}"`;
    case 'create_deal': return `Create a deal in ${ctx.config.pipelines.find((p) => p.id === s.target)?.label ?? 'the pipeline'}: "${s.text}"`;
    case 'wait': return `Wait ${s.days} day${s.days === 1 ? '' : 's'}`;
    case 'branch': {
      const def = propDef(object, ctx.config, String(s.prop ?? ''));
      return `If ${def?.label.toLowerCase() ?? s.prop} is ${valueWords(String(s.prop ?? ''), s.value, ctx)}`;
    }
  }
}

/** A starting point for each trigger, for the builder. */
export function blankWorkflow(id: string, object: ObjectType, today: string): Workflow {
  return { id, name: 'New workflow', description: '', object, trigger: { kind: 'created' }, steps: [], on: false, created: today, runs: 0, last_run: null, ai: false };
}
