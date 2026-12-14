// What people, agents and workflows can do to the CRM. The pages, the
// Copilot's tools and the workflow runner call the same functions, so an
// agent's change looks, logs and undoes exactly like a person's. Nothing here
// sends anything: an approved email or reply is logged on the record, marked
// as written in the demo.

import { AGENT_NAMES, draftFollowUp, roundRobin } from '../../src/shared/agents.ts';
import { triageText } from '../../src/shared/insights.ts';
import { dealStage, firstOpen, propDef, stageOf, ticketStage, wonStage } from '../../src/shared/objects.ts';
import { addDays, day, weekday } from '../../src/shared/random.ts';
import { dueFor, fillFor, matching, recordName, recordOf, resolve, type WfEvent } from '../../src/shared/workflows.ts';
import type { Activity, ActivityKind, AgentName, Approval, Company, Contact, CrmConfig, Data, Deal, Enrollment, Kind, Log, Meeting, Message, ObjectType, Quote, Task, Ticket, Value, Workflow } from '../../src/shared/types.ts';
import { byId, newId, store } from './store.ts';

export const nowStamp = () => {
  const d = new Date();
  return `${day(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** Who did it: the signed-in member unless an agent or workflow is named. */
const me = () => store().get().config.me;
const snap = () => store().get();
const inDays = (n: number) => day(weekday(addDays(snap().today, n)));

function logged(a: Omit<Activity, 'id' | 'at'> & { at?: string }): Activity {
  return { ...a, id: newId('a'), at: a.at ?? nowStamp() };
}

export function log(actor: string, action: string, object: Log['object'], record: string | null, detail: string) {
  store().stage('logs', { id: newId('l'), at: nowStamp(), actor, action, object, record, detail });
}

type Rec = Contact | Company | Deal | Ticket;
const KIND_OF: Record<ObjectType, Kind> = { contacts: 'contacts', companies: 'companies', deals: 'deals', tickets: 'tickets' };

/** A patch for one property: custom ones live under `custom`. */
export function patchFor(object: ObjectType, record: Rec, prop: string, value: Value): Partial<Rec> {
  const def = propDef(object, snap().config, prop);
  if (def?.custom) return { custom: { ...record.custom, [prop]: value } } as Partial<Rec>;
  return { [prop]: value } as Partial<Rec>;
}

// ── Records ─────────────────────────────────────────────────────────────

/**
 * Changes a record's properties. A deal's stage goes through moveDeal so the
 * timeline and the workflows see it. Workflows listening for a property fire.
 */
export function update(object: ObjectType, id: string, patch: Partial<Rec>, opts: { by?: string; toast?: string | false; note?: string } = {}): void {
  const s = store();
  const rec = byId(s.get().data[KIND_OF[object]] as Rec[], id);
  if (!rec) return;
  const by = opts.by ?? me();
  if (object === 'deals' && 'stage' in patch && patch.stage && patch.stage !== (rec as Deal).stage) {
    const { stage, ...rest } = patch as Partial<Deal>;
    s.batch(() => {
      moveDeal(id, stage!, { by, pipeline: rest.pipeline, lost_reason: rest.lost_reason ?? undefined });
      if (Object.keys(rest).length) update(object, id, rest, { ...opts, toast: false });
    }, opts.toast === false ? undefined : opts.toast);
    return;
  }
  const changed = Object.entries(patch).filter(([k, v]) => JSON.stringify((rec as unknown as Record<string, unknown>)[k]) !== JSON.stringify(v));
  if (!changed.length) return;
  const next = { ...rec, ...patch } as Rec;
  const name = recordName(object, rec);
  s.batch(() => {
    s.stage(KIND_OF[object], next as never);
    if (object === 'tickets' && 'stage' in patch) {
      const st = ticketStage(s.get().config, String(patch.stage));
      if (st?.kind === 'closed' && !(rec as Ticket).closed) s.stage('tickets', { ...(next as Ticket), closed: nowStamp() });
    }
    if (by.startsWith('agent:') || by.startsWith('workflow:') || opts.note) {
      const kind: ActivityKind = by.startsWith('workflow:') ? 'workflow' : by.startsWith('agent:') ? 'agent' : 'note';
      s.stage('activities', logged({ kind, by, ...links(object, next), subject: opts.note ?? `Updated ${changed.map(([k]) => propDef(object, s.get().config, k)?.label.toLowerCase() ?? k).join(', ')}`, body: '' }));
    }
    for (const [k, v] of changed) fire({ kind: 'property', object, id, prop: k, value: v as Value });
  }, opts.toast === false ? undefined : opts.toast ?? `${name}: saved`);
}

/** The links an activity on this record carries, so it shows on each related timeline. */
function links(object: ObjectType, r: Rec): Pick<Activity, 'company' | 'contact' | 'deal' | 'ticket'> {
  if (object === 'deals') return { company: (r as Deal).company, contact: (r as Deal).contact || null, deal: r.id, ticket: null };
  if (object === 'contacts') return { company: (r as Contact).company, contact: r.id, deal: null, ticket: null };
  if (object === 'tickets') return { company: (r as Ticket).company, contact: (r as Ticket).contact, deal: null, ticket: r.id };
  return { company: r.id, contact: null, deal: null, ticket: null };
}

export function moveDeal(id: string, stageId: string, opts: { by?: string; pipeline?: string; lost_reason?: string } = {}): string | null {
  const s = store();
  const { data, config, today } = s.get();
  const deal = byId(data.deals, id);
  if (!deal) return null;
  const pipeline = opts.pipeline ?? deal.pipeline;
  const stage = stageOf(config, stageId, pipeline);
  if (!stage || (deal.stage === stageId && deal.pipeline === pipeline)) return null;
  const from = dealStage(config, deal)?.label ?? deal.stage;
  const by = opts.by ?? me();
  s.batch(() => {
    s.stage('deals', {
      ...deal, pipeline, stage: stageId, stage_since: today,
      close: stage.kind !== 'open' ? today : deal.close,
      lost_reason: stage.kind === 'lost' ? opts.lost_reason ?? deal.lost_reason ?? config.lost_reasons[0] ?? null : null,
      forecast: stage.kind !== 'open' ? null : deal.forecast,
    });
    s.stage('activities', logged({ kind: 'stage', by, company: deal.company, contact: deal.contact || null, deal: deal.id, subject: `Moved from ${from} to ${stage.label}${stage.kind === 'lost' && opts.lost_reason ? `: ${opts.lost_reason.toLowerCase()}` : ''}`, body: '' }));
    if (stage.kind === 'won') {
      const company = byId(data.companies, deal.company);
      if (company && company.type !== 'customer') s.stage('companies', { ...company, type: 'customer', lifecycle: 'customer' });
      for (const b of deal.buyers) {
        const c = byId(data.contacts, b.id);
        if (c && c.lifecycle !== 'customer' && c.lifecycle !== 'evangelist') s.stage('contacts', { ...c, lifecycle: 'customer' });
      }
    }
    fire({ kind: 'stage', object: 'deals', id, stage: stageId, pipeline });
  }, `${deal.name}: ${stage.label}`);
  return stage.label;
}

const PREFIX: Record<ObjectType, string> = { contacts: 'p', companies: 'c', deals: 'd', tickets: 'k' };

/** A new record with sensible blanks; workflows listening for "created" fire. */
export function create<T extends Rec>(object: ObjectType, fields: Partial<T>, opts: { by?: string; toast?: string | false } = {}): T {
  const s = store();
  const { config, today, data } = s.get();
  const id = newId(PREFIX[object]);
  const owner = config.me;
  let rec: Rec;
  if (object === 'contacts') {
    rec = { id, company: null, first: '', last: '', title: '', email: '', phone: '', owner, created: today, lifecycle: 'lead', lead_status: 'New', source: 'Manual', form: null, campaign: null, opt_in: false, tags: [], custom: {}, ...(fields as Partial<Contact>) };
  } else if (object === 'companies') {
    rec = { id, name: '', domain: '', sector: '', staff: 0, town: '', phone: '', owner, source: 'Manual', created: today, notes: '', lifecycle: 'lead', type: 'prospect', tier: 'B', arr: 0, renewal: null, nps: null, tags: [], custom: {}, ...(fields as Partial<Company>) };
  } else if (object === 'deals') {
    const pipe = (fields as Partial<Deal>).pipeline ?? config.pipelines[0].id;
    rec = { id, name: '', pipeline: pipe, stage: firstOpen(config, pipe)?.id ?? '', company: '', contact: '', buyers: [], owner, value: 0, close: inDays(30), created: today, stage_since: today, source: 'Manual', type: 'new', forecast: null, priority: 'medium', competitors: [], campaign: null, next_step: '', next_date: null, lost_reason: null, items: [], custom: {}, ...(fields as Partial<Deal>) };
    if ((rec as Deal).contact && !(rec as Deal).buyers.length) (rec as Deal).buyers = [{ id: (rec as Deal).contact, role: 'Champion' }];
  } else {
    const number = Math.max(1000, ...data.tickets.map((t) => t.number)) + 1;
    const priority = (fields as Partial<Ticket>).priority ?? 'medium';
    const due = new Date(Date.now() + config.service.sla[priority].first_hours * 3600000);
    rec = { id, number, subject: '', company: null, contact: null, owner: null, stage: config.ticket_stages[0].id, priority, category: '', channel: 'email', created: nowStamp(), updated: nowStamp(), first_response: null, closed: null, sla_due: `${day(due)}T${String(due.getHours()).padStart(2, '0')}:${String(due.getMinutes()).padStart(2, '0')}`, csat: null, messages: [], tags: [], custom: {}, ...(fields as Partial<Ticket>) };
  }
  s.batch(() => {
    s.stage(KIND_OF[object], rec as never);
    const by = opts.by ?? me();
    if (by !== me()) log(by, 'create', object, id, recordName(object, rec));
    fire({ kind: 'created', object, id });
  }, opts.toast === false ? undefined : opts.toast ?? `${recordName(object, rec)} created`);
  return rec as T;
}

export function removeRecords(object: ObjectType, ids: string[]) {
  const s = store();
  s.batch(() => {
    for (const id of ids) s.remove(KIND_OF[object], id);
  }, `${ids.length} ${ids.length === 1 ? 'record' : 'records'} deleted`);
}

/** The same change on many records: the bulk bar. */
export function updateMany(object: ObjectType, ids: string[], prop: string, value: Value) {
  const s = store();
  s.batch(() => {
    for (const id of ids) {
      const rec = byId(s.get().data[KIND_OF[object]] as Rec[], id);
      if (rec) update(object, id, patchFor(object, rec, prop, value), { toast: false });
    }
  }, `${ids.length} updated`);
}

// ── Activity and tasks ─────────────────────────────────────────────────

export function logActivity(a: { kind: ActivityKind; subject: string; body?: string; deal?: string | null; contact?: string | null; company?: string | null; ticket?: string | null; minutes?: number; direction?: 'in' | 'out'; at?: string }, by = me(), toast: string | false = 'Logged'): Activity {
  const s = store();
  const { data } = s.get();
  const deal = byId(data.deals, a.deal ?? null);
  const contact = byId(data.contacts, a.contact ?? deal?.contact ?? null);
  const act = logged({ kind: a.kind, by, company: a.company ?? deal?.company ?? contact?.company ?? null, contact: contact?.id ?? null, deal: deal?.id ?? null, ticket: a.ticket ?? null, subject: a.subject, body: a.body ?? '', minutes: a.minutes, direction: a.direction, at: a.at });
  s.put('activities', act, toast === false ? undefined : toast);
  return act;
}

export function createTask(t: Partial<Task> & { title: string }, toast: string | false = 'Task added'): Task {
  const s = store();
  const task: Task = { id: newId('t'), due: s.get().today, done: false, owner: me(), kind: 'todo', priority: 'medium', deal: null, contact: null, company: null, ticket: null, by_agent: null, ...t };
  s.put('tasks', task, toast === false ? undefined : toast);
  return task;
}

export function toggleTask(id: string) {
  const s = store();
  const t = byId(s.get().data.tasks, id);
  if (t) s.put('tasks', { ...t, done: !t.done }, t.done ? 'Task reopened' : 'Task done');
}

export function updateTask(id: string, patch: Partial<Task>) {
  const s = store();
  const t = byId(s.get().data.tasks, id);
  if (t) s.put('tasks', { ...t, ...patch }, 'Task updated');
}

// ── Meetings ────────────────────────────────────────────────────────────

/** Books a meeting. In the live CRM an invite goes from the calendar; in the demo nothing is sent. */
export function createMeeting(m: Partial<Meeting> & { title: string; start: string }, toast: string | false = 'Meeting booked. No invite was sent from the demo'): Meeting {
  const s = store();
  const deal = byId(s.get().data.deals, m.deal ?? null);
  const meeting: Meeting = { id: newId('mt'), minutes: 30, kind: 'call', where: 'video', contact: deal?.contact || null, company: deal?.company ?? null, deal: null, owner: me(), status: 'scheduled', outcome: null, ...m };
  s.put('meetings', meeting, toast === false ? undefined : toast);
  return meeting;
}

/** A meeting's outcome: marks it done or a no-show and logs it on the timeline. */
export function meetingOutcome(id: string, status: Meeting['status'], outcome: string) {
  const s = store();
  const m = byId(s.get().data.meetings, id);
  if (!m) return;
  s.batch(() => {
    s.stage('meetings', { ...m, status, outcome: outcome || null });
    if (status === 'done') s.stage('activities', logged({ kind: 'meeting', by: me(), company: m.company, contact: m.contact, deal: m.deal, subject: m.title, body: outcome, minutes: m.minutes, at: m.start }));
  }, status === 'done' ? 'Meeting logged' : status === 'no_show' ? 'Marked as a no-show' : 'Meeting updated');
}

export function updateMeeting(id: string, patch: Partial<Meeting>, toast = 'Meeting updated') {
  const s = store();
  const m = byId(s.get().data.meetings, id);
  if (m) s.put('meetings', { ...m, ...patch }, toast);
}

// ── Conversations and tickets ───────────────────────────────────────────

/** A reply or an internal note. In the demo it is written on the record and goes nowhere. */
export function reply(kind: 'tickets' | 'conversations', id: string, body: string, opts: { note?: boolean; ai?: boolean; by?: string } = {}) {
  const s = store();
  const by = opts.by ?? me();
  const msg: Message = { id: newId('m'), at: nowStamp(), from: opts.note ? 'note' : 'us', by, body, ai: opts.ai, demo: !opts.note };
  if (kind === 'tickets') {
    const t = byId(s.get().data.tickets, id);
    if (!t) return;
    const progress = s.get().config.ticket_stages.find((x) => x.kind === 'open' && x.id !== s.get().config.ticket_stages[0].id)?.id;
    s.batch(() => {
      s.stage('tickets', { ...t, messages: [...t.messages, msg], updated: msg.at, first_response: t.first_response ?? (opts.note ? null : msg.at), stage: !opts.note && t.stage === s.get().config.ticket_stages[0].id && progress ? progress : t.stage });
      if (!opts.note) s.stage('activities', logged({ kind: 'email', by, company: t.company, contact: t.contact, deal: null, ticket: t.id, subject: `Re: ${t.subject}`, body, direction: 'out' }));
    }, opts.note ? 'Note added' : 'Reply written in the demo: nothing was sent');
  } else {
    const c = byId(s.get().data.conversations, id);
    if (!c) return;
    s.batch(() => {
      s.stage('conversations', { ...c, messages: [...c.messages, msg], updated: msg.at, read: true });
      if (!opts.note && c.contact) s.stage('activities', logged({ kind: 'email', by, company: c.company, contact: c.contact, deal: c.deal, subject: `Re: ${c.subject}`, body, direction: 'out' }));
    }, opts.note ? 'Note added' : 'Reply written in the demo: nothing was sent');
  }
}

export function setConversation(id: string, patch: Partial<Data['conversations'][number]>, toast?: string) {
  const s = store();
  const c = byId(s.get().data.conversations, id);
  if (c) s.put('conversations', { ...c, ...patch }, toast);
}

/** Turns a conversation into a ticket, with its messages. */
export function conversationToTicket(id: string): Ticket | null {
  const s = store();
  const c = byId(s.get().data.conversations, id);
  if (!c) return null;
  let t: Ticket | null = null;
  s.batch(() => {
    t = create<Ticket>('tickets', { subject: c.subject, company: c.company, contact: c.contact, channel: c.channel === 'chat' ? 'chat' : c.channel === 'form' ? 'form' : 'email', messages: c.messages, owner: c.owner }, { toast: false });
    s.stage('conversations', { ...c, ticket: t!.id, status: 'closed', read: true });
  }, 'Ticket opened from the conversation');
  return t;
}

/** A contact from a conversation with someone the CRM does not know yet. */
export function conversationToContact(id: string): Contact | null {
  const s = store();
  const c = byId(s.get().data.conversations, id);
  if (!c) return null;
  const [first, ...rest] = c.name.split(' ');
  let p: Contact | null = null;
  s.batch(() => {
    p = create<Contact>('contacts', { first, last: rest.join(' '), email: c.email, source: c.channel === 'form' ? 'Website enquiry' : 'Inbound', lifecycle: 'lead', company: c.company }, { toast: false });
    s.stage('conversations', { ...c, contact: p!.id });
  }, `${c.name} added as a contact`);
  return p;
}

// ── Approvals ───────────────────────────────────────────────────────────

/** Says yes to an agent's proposal, with any edits the person made to its draft. */
export function approve(a: Approval, edited?: Record<string, unknown>, opts: { by?: string; quiet?: boolean } = {}) {
  const s = store();
  const { data } = s.get();
  const payload = { ...a.payload, ...(edited ?? {}) };
  const agent = `agent:${a.agent}`;
  const by = opts.by ?? me();
  let toast = 'Done';
  s.batch(() => {
    switch (a.kind) {
      case 'send_email': {
        const deal = byId(data.deals, a.deal);
        s.stage('activities', logged({ kind: 'email', by, company: deal?.company ?? byId(data.contacts, a.contact)?.company ?? null, contact: a.contact, deal: a.deal, subject: String(payload.subject ?? 'Follow-up'), body: `${String(payload.body ?? '')}\n\n(Approved in the demo: in the live CRM this is sent from your mailbox. Here nothing was sent.)`, direction: 'out' }));
        toast = 'Approved. Logged on the record: nothing was sent from the demo';
        break;
      }
      case 'reply': {
        if (a.object === 'tickets' || a.object === 'conversations') reply(a.object, a.record!, String(payload.body ?? ''), { ai: a.ai, by: agent });
        toast = 'Reply approved. Written in the demo: nothing was sent';
        break;
      }
      case 'update': {
        if (a.object && a.object !== 'conversations' && a.record) update(a.object, a.record, (payload.patch ?? {}) as Partial<Rec>, { by: agent, toast: false, note: `${AGENT_NAMES[a.agent] ?? 'Agent'}: ${a.title}` });
        toast = a.title;
        break;
      }
      case 'create_task': {
        const t = payload as { title: string; due?: string; owner?: string; meeting?: string };
        createTask({ title: t.title, due: t.due ?? s.get().today, owner: t.owner ?? me(), deal: a.deal, contact: a.contact, company: a.object === 'companies' ? a.record : null, ticket: a.object === 'tickets' ? a.record : null, by_agent: a.agent, priority: 'high' }, false);
        toast = `Task added: ${t.title}`;
        break;
      }
      case 'create_deal': {
        const p = payload as { name: string; value: number; pipeline: string; stage: string; company: string; close: string; type: Deal['type'] };
        const company = byId(data.companies, p.company);
        const contact = data.contacts.find((c) => c.company === p.company);
        create<Deal>('deals', { name: p.name, value: p.value, pipeline: p.pipeline, stage: p.stage, company: p.company, contact: contact?.id ?? '', close: p.close, type: p.type ?? 'renewal', owner: company?.owner ?? me(), source: 'Renewal' }, { by: agent, toast: false });
        toast = `Deal created: ${p.name}`;
        break;
      }
      case 'merge': {
        mergeContacts(String(payload.keep), String(payload.drop));
        toast = 'Records merged';
        break;
      }
      case 'enrol': {
        if (a.contact) enrol([a.contact], String(payload.sequence), { toast: false, by: agent });
        toast = 'Enrolled';
        break;
      }
    }
    s.stage('approvals', { ...a, payload, status: 'approved' });
    log(agent, opts.by?.startsWith('agent:') ? 'applied' : 'approved', a.object, a.record, a.title);
  }, opts.quiet ? undefined : () => toast);
}

export function dismiss(a: Approval) {
  const s = store();
  s.batch(() => {
    s.stage('approvals', { ...a, status: 'dismissed' });
    log(`agent:${a.agent}`, 'dismissed', a.object, a.record, a.title);
  }, 'Dismissed. The agent will not suggest it again');
}

/** Agents set to act on their own: low-risk changes, applied as one undoable step. */
export function applyAuto(list: Approval[]) {
  const s = store();
  const fresh = list.filter((a) => s.get().approvals.some((x) => x.id === a.id && x.status === 'pending'));
  if (!fresh.length) return;
  s.batch(() => {
    for (const a of fresh) approve(a, undefined, { by: `agent:${a.agent}`, quiet: true });
  }, `${fresh.length === 1 ? fresh[0].title : `Agents made ${fresh.length} small changes on their own`}`);
}

/** A proposal from a person's tools (the Copilot, a workflow) that waits for approval like an agent's. */
export function propose(a: Omit<Approval, 'id' | 'created' | 'status'> & { id?: string }) {
  const s = store();
  s.put('approvals', { ...a, id: a.id ?? newId('ap'), created: nowStamp(), status: 'pending' } as Approval);
}

export function mergeContacts(keepId: string, dropId: string) {
  const s = store();
  const { data } = s.get();
  const keep = byId(data.contacts, keepId);
  const drop = byId(data.contacts, dropId);
  if (!keep || !drop) return;
  const swap = (id: string | null) => (id === dropId ? keepId : id);
  s.batch(() => {
    s.stage('contacts', { ...keep, phone: keep.phone || drop.phone, title: keep.title || drop.title, owner: keep.owner ?? drop.owner, tags: [...new Set([...keep.tags, ...drop.tags])] });
    for (const x of data.activities) if (x.contact === dropId) s.stage('activities', { ...x, contact: keepId });
    for (const x of data.tasks) if (x.contact === dropId) s.stage('tasks', { ...x, contact: keepId });
    for (const x of data.deals) if (x.contact === dropId || x.buyers.some((b) => b.id === dropId)) s.stage('deals', { ...x, contact: swap(x.contact) ?? '', buyers: x.buyers.filter((b, i, all) => all.findIndex((y) => swap(y.id) === swap(b.id)) === i).map((b) => ({ ...b, id: swap(b.id)! })) });
    for (const x of data.tickets) if (x.contact === dropId) s.stage('tickets', { ...x, contact: keepId });
    for (const x of data.conversations) if (x.contact === dropId) s.stage('conversations', { ...x, contact: keepId });
    for (const x of data.meetings) if (x.contact === dropId) s.stage('meetings', { ...x, contact: keepId });
    for (const x of data.enrollments) if (x.contact === dropId) s.stage('enrollments', { ...x, contact: keepId });
    s.remove('contacts', dropId);
    s.stage('activities', logged({ kind: 'note', by: me(), company: keep.company, contact: keepId, deal: null, subject: `Merged with a duplicate record (${drop.email || `${drop.first} ${drop.last}`})`, body: '' }));
  });
}

// ── Sequences ───────────────────────────────────────────────────────────

export function enrol(contactIds: string[], sequenceId: string, opts: { toast?: string | false; by?: string } = {}) {
  const s = store();
  const { data, today } = s.get();
  const seq = byId(data.sequences, sequenceId);
  if (!seq) return 0;
  const already = new Set(data.enrollments.filter((e) => e.sequence === sequenceId && e.status === 'active').map((e) => e.contact));
  const fresh = contactIds.filter((id) => !already.has(id) && byId(data.contacts, id));
  s.batch(() => {
    for (const id of fresh) {
      const c = byId(data.contacts, id)!;
      const e: Enrollment = { id: newId('e'), sequence: sequenceId, contact: id, step: 0, status: 'active', started: today, updated: today, opened: 0, clicked: 0, by: opts.by ?? me() };
      s.stage('enrollments', e);
      s.stage('activities', logged({ kind: 'sequence', by: opts.by ?? me(), company: c.company, contact: id, deal: null, subject: `Enrolled in "${seq.name}"`, body: `${seq.steps.length} steps. In the live CRM the first email goes from your mailbox; in the demo nothing is sent.` }));
    }
  }, opts.toast === false ? undefined : opts.toast ?? (fresh.length ? `${fresh.length} enrolled in ${seq.name}` : 'Already enrolled'));
  return fresh.length;
}

export function setEnrollment(id: string, status: Enrollment['status']) {
  const s = store();
  const e = byId(s.get().data.enrollments, id);
  if (e) s.put('enrollments', { ...e, status, updated: s.get().today }, status === 'unenrolled' ? 'Unenrolled' : status === 'paused' ? 'Paused' : 'Resumed');
}

// ── Quotes ──────────────────────────────────────────────────────────────

export function nextQuoteNumber(): string {
  const { data, today } = snap();
  const year = today.slice(0, 4);
  const n = Math.max(1000, ...data.quotes.map((q) => Number(q.number.split('-')[2]) || 0)) + 1;
  return `Q-${year}-${n}`;
}

export function saveQuote(q: Quote, toast = 'Quote saved') {
  store().put('quotes', q, toast);
}

export function setQuoteStatus(q: Quote, status: Quote['status']) {
  const s = store();
  const deal = byId(s.get().data.deals, q.deal);
  s.batch(() => {
    s.stage('quotes', { ...q, status });
    s.stage('activities', logged({ kind: 'quote', by: me(), company: deal?.company ?? null, contact: q.contact, deal: q.deal, subject: `Quote ${q.number} ${status === 'sent' ? 'marked as sent (nothing was sent from the demo)' : status}`, body: '' }));
    if (status === 'accepted' && deal) {
      const won = wonStage(s.get().config, deal.pipeline);
      if (won) moveDeal(deal.id, won.id);
    }
  }, status === 'sent' ? 'Marked as sent. Nothing left the demo' : `Quote ${status}`);
}

// ── Settings ────────────────────────────────────────────────────────────

export function setConfig(change: (c: CrmConfig) => CrmConfig, toast = 'Settings saved') {
  const s = store();
  s.setConfig(change(structuredClone(s.get().config)), toast);
}

// ── Workflows ───────────────────────────────────────────────────────────

let depth = 0;
const seen = new Set<string>();

/** Runs the workflows an event starts. A workflow never re-triggers itself on the same record. */
export function fire(event: WfEvent) {
  const s = store();
  const flows = matching(event, s.get().data.workflows);
  if (!flows.length || depth > 3) return;
  const object: ObjectType = event.kind === 'form' ? 'contacts' : event.object;
  const id = event.kind === 'form' ? event.contact : event.id;
  depth++;
  try {
    for (const w of flows) {
      const k = `${w.id}:${id}`;
      if (seen.has(k)) continue;
      seen.add(k);
      runSteps(w, object, id);
    }
  } finally {
    depth--;
    if (depth === 0) seen.clear();
  }
}

/** The steps of one workflow for one record, now. Waits push later steps' dates out rather than sleeping. */
export function runSteps(w: Workflow, object: ObjectType, id: string): string[] {
  const s = store();
  const ctx = s.ctx();
  const rec = recordOf(object, id, ctx);
  if (!rec) return [];
  const actor = `workflow:${w.id}`;
  const done: string[] = [];
  let wait = 0;
  const deal = object === 'deals' ? (rec as Deal) : null;
  const contactId = object === 'contacts' ? id : object === 'deals' ? (rec as Deal).contact || null : object === 'tickets' ? (rec as Ticket).contact : ctx.data.contacts.find((c) => c.company === id)?.id ?? null;
  const companyId = object === 'companies' ? id : (rec as Contact | Deal | Ticket).company ?? null;
  const owner = ('owner' in rec && rec.owner) || ctx.config.me;
  s.batch(() => {
    for (const step of resolve(w.steps, object, rec, ctx)) {
      const text = fillFor(step.text ?? '', object, rec, ctx);
      const after = wait ? ` (after ${wait} day${wait === 1 ? '' : 's'})` : '';
      switch (step.kind) {
        case 'wait': wait += step.days ?? 1; break;
        case 'create_task':
          createTask({ title: text, due: inDays((step.days ?? 0) + wait), owner, deal: deal?.id ?? null, contact: contactId, company: companyId, ticket: object === 'tickets' ? id : null, by_agent: null, notes: `From the workflow "${w.name}"` }, false);
          done.push(`Task: ${text}${after}`);
          break;
        case 'set_property': {
          const current = store().ctx();
          const r = recordOf(object, id, current);
          if (r) update(object, id, patchFor(object, r, String(step.prop), step.value ?? null), { by: actor, toast: false });
          done.push(`Set ${step.prop} to ${step.value}`);
          break;
        }
        case 'assign': {
          const to = step.target === 'round_robin' ? roundRobin(store().ctx(), id) : String(step.target);
          update(object, id, { owner: to } as Partial<Rec>, { by: actor, toast: false });
          done.push(`Assigned to ${ctx.config.team.find((m) => m.id === to)?.name ?? to}`);
          break;
        }
        case 'notify':
          log(actor, 'notify', object, id, text);
          done.push(`Notified: ${text}`);
          break;
        case 'enrol':
          if (contactId && step.target) {
            enrol([contactId], step.target, { toast: false, by: actor });
            done.push(`Enrolled in a sequence${after}`);
          }
          break;
        case 'draft_email': {
          const contact = byId(ctx.data.contacts, contactId);
          if (!contact) break;
          const draft = deal ? draftFollowUp(deal, ctx, 1) : { to: contact.email, subject: text, body: `Hi ${contact.first},\n\n${text}.\n\n${ctx.config.team.find((m) => m.id === owner)?.name.split(' ')[0] ?? ''}` };
          propose({ agent: 'workflow' as AgentName, kind: 'send_email', object, record: id, deal: deal?.id ?? null, contact: contact.id, title: `${w.name}: ${text}`, why: `The workflow "${w.name}" drafted this. Emails always wait for a person.`, payload: { ...draft, subject: text || draft.subject }, risk: 'high' });
          done.push(`Drafted an email for approval${after}`);
          break;
        }
        case 'create_ticket':
          create<Ticket>('tickets', { subject: text, company: companyId, contact: contactId, owner: ctx.config.team.find((m) => m.team === 'Service')?.id ?? null, channel: 'portal', category: ctx.config.service.categories[0] ?? '' }, { by: actor, toast: false });
          done.push(`Ticket: ${text}`);
          break;
        case 'create_deal': {
          const company = byId(ctx.data.companies, companyId);
          const pipe = step.target ?? ctx.config.pipelines[0].id;
          create<Deal>('deals', { name: text, pipeline: pipe, company: companyId ?? '', contact: contactId ?? '', value: company?.arr || 0, close: company?.renewal ?? inDays(30), type: ctx.config.pipelines.find((p) => p.id === pipe)?.kind === 'renewal' ? 'renewal' : 'new', owner }, { by: actor, toast: false });
          done.push(`Deal: ${text}`);
          break;
        }
        case 'branch': break;
      }
    }
    const fresh = byId(store().get().data.workflows, w.id) ?? w;
    s.stage('workflows', { ...fresh, runs: fresh.runs + 1, last_run: nowStamp() });
    log(actor, 'run', object, id, `${recordName(object, rec)}: ${done.join('; ') || 'nothing to do'}`);
  });
  return done;
}

/** "Run now" for a time-based workflow: every record it is due for. */
export function runTimed(w: Workflow): number {
  const s = store();
  const due = dueFor(w, s.ctx()).slice(0, 25);
  if (!due.length) {
    s.toast('Nothing is due for this workflow right now', false);
    return 0;
  }
  s.batch(() => {
    for (const r of due) runSteps(w, w.object, r.id);
  }, `${w.name}: ran for ${due.length} record${due.length === 1 ? '' : 's'}`);
  return due.length;
}

/** A form filled in on the website, simulated: a contact, a conversation and the workflows that listen. */
export function simulateForm(formId: string, person: { first: string; last: string; email: string; company?: string; message?: string }) {
  const s = store();
  const { data } = s.get();
  const form = byId(data.forms, formId);
  if (!form) return;
  // A company already in the CRM under that name gets the new contact; a new name is left for the steward to match.
  const named = person.company?.trim().toLowerCase();
  const company = named ? data.companies.find((x) => x.name.toLowerCase() === named)?.id ?? null : null;
  s.batch(() => {
    const c = create<Contact>('contacts', { first: person.first, last: person.last, email: person.email, company, form: formId, source: 'Website enquiry', lifecycle: 'lead', lead_status: 'New', campaign: form.campaign, opt_in: true }, { toast: false });
    s.stage('activities', logged({ kind: 'form', by: c.id, company, contact: c.id, deal: null, subject: `Filled in "${form.name}"`, body: person.message ?? '' }));
    const said = person.message?.trim();
    if (said && form.creates === 'conversation') s.stage('conversations', { id: newId('v'), channel: 'form', subject: form.name, name: `${person.first} ${person.last}`, email: person.email, contact: c.id, company, owner: null, status: 'open', created: nowStamp(), updated: nowStamp(), read: false, messages: [{ id: newId('m'), at: nowStamp(), from: 'them', by: c.id, body: said }], ticket: null, deal: null, form: formId });
    if (form.creates === 'ticket') {
      const t = triageText(said ?? form.name, s.ctx());
      create<Ticket>('tickets', { subject: said ? said.split(/[.?!\n]/)[0].slice(0, 80) : form.name, contact: c.id, company, channel: 'form', priority: t.priority, category: t.category, messages: [{ id: newId('m'), at: nowStamp(), from: 'them', by: c.id, body: said ?? `Sent "${form.name}"` }] }, { toast: false });
    }
    s.stage('forms', { ...form, views: form.views + 1 });
    fire({ kind: 'form', form: formId, contact: c.id });
  }, `${person.first} ${person.last} filled in "${form.name}" (simulated)`);
}

