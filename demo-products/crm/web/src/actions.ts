// What people and agents can do to the CRM. The screens and the Copilot's
// tools call the same functions, so an agent's change looks, logs and undoes
// exactly like a person's.

import { day } from '../../src/shared/random.ts';
import { fmtDay, stageOf } from '../../src/shared/agents.ts';
import type { Activity, ActivityKind, Approval, Company, Contact, Deal, Task } from '../../src/shared/types.ts';
import { byId, newId, store } from './store.ts';

const nowStamp = () => {
  const d = new Date();
  return `${day(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** Who did it: the signed-in member, or an agent. */
const me = () => store().get().config.me;

function logged(a: Omit<Activity, 'id' | 'at'> & { at?: string }): Activity {
  return { ...a, id: newId('a'), at: a.at ?? nowStamp() };
}

export function moveDeal(id: string, stageId: string, by = me()): string | null {
  const s = store();
  const snap = s.get();
  const deal = byId(snap.data.deals, id);
  const stage = stageOf(snap.config, stageId);
  if (!deal || !stage || deal.stage === stageId) return null;
  const from = stageOf(snap.config, deal.stage)?.label ?? deal.stage;
  s.batch(() => {
    s.stage('deals', { ...deal, stage: stageId, stage_since: snap.today, close: stage.kind !== 'open' ? snap.today : deal.close, lost_reason: stage.kind === 'lost' ? deal.lost_reason ?? snap.config.lost_reasons[0] : null });
    s.stage('activities', logged({ kind: 'stage', by, company: deal.company, contact: deal.contact || null, deal: deal.id, subject: `Moved from ${from} to ${stage.label}`, body: '' }));
  }, `${deal.name}: moved to ${stage.label}`);
  return stage.label;
}

export function updateDeal(id: string, patch: Partial<Deal>, by = me(), note?: string): Deal | null {
  const s = store();
  const snap = s.get();
  const deal = byId(snap.data.deals, id);
  if (!deal) return null;
  if (patch.stage && patch.stage !== deal.stage) {
    moveDeal(id, patch.stage, by);
    return updateDeal(id, { ...patch, stage: undefined }, by, note);
  }
  const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) as Partial<Deal>;
  if (!Object.keys(clean).length) return deal;
  const next = { ...deal, ...clean };
  const changed = Object.keys(clean).map((k) => ({ value: 'value', close: 'close date', next_step: 'next step', next_date: 'next step date', owner: 'owner', name: 'name' } as Record<string, string>)[k] ?? k).join(', ');
  s.batch(() => {
    s.stage('deals', next);
    if (by.startsWith('agent:') || note) s.stage('activities', logged({ kind: by.startsWith('agent:') ? 'agent' : 'note', by, company: deal.company, contact: deal.contact || null, deal: deal.id, subject: note ?? `Updated ${changed}`, body: '' }));
  }, `${deal.name}: ${changed} updated`);
  return next;
}

export function logActivity(a: { kind: ActivityKind; subject: string; body: string; deal?: string | null; contact?: string | null; company?: string | null; minutes?: number; direction?: 'in' | 'out' }, by = me(), toast = true): Activity {
  const s = store();
  const snap = s.get();
  const deal = byId(snap.data.deals, a.deal ?? null);
  const contact = byId(snap.data.contacts, a.contact ?? deal?.contact ?? null);
  const act = logged({ kind: a.kind, by, deal: deal?.id ?? null, contact: contact?.id ?? null, company: a.company ?? deal?.company ?? contact?.company ?? null, subject: a.subject.slice(0, 140), body: a.body.slice(0, 2000), minutes: a.minutes, direction: a.direction });
  s.put('activities', act, toast ? `${a.kind === 'call' ? 'Call' : a.kind === 'email' ? 'Email' : a.kind === 'meeting' ? 'Meeting' : 'Note'} logged` : undefined);
  return act;
}

export function createTask(t: { title: string; due: string; deal?: string | null; contact?: string | null; owner?: string }, by = me()): Task {
  const s = store();
  const task: Task = { id: newId('t'), title: t.title.slice(0, 140), due: t.due, done: false, owner: t.owner ?? s.get().config.me, deal: t.deal ?? null, contact: t.contact ?? null, by_agent: by.startsWith('agent:') ? by.slice(6) : null };
  s.put('tasks', task, `Task added: ${task.title}`);
  return task;
}

export function toggleTask(id: string) {
  const s = store();
  const t = byId(s.get().data.tasks, id);
  if (t) s.put('tasks', { ...t, done: !t.done }, t.done ? 'Task reopened' : 'Task done');
}

export function createCompany(c: Partial<Company> & { name: string }): Company {
  const s = store();
  const snap = s.get();
  const company: Company = { id: newId('c'), domain: `${c.name.toLowerCase().replace(/[^a-z0-9]+/g, '')}.example`, sector: snap.config.icp.sectors[0] ?? 'Other', staff: 25, town: '', owner: snap.config.me, source: snap.config.sources[0] ?? 'Manual', created: snap.today, notes: '', ...c };
  s.put('companies', company);
  return company;
}

export function createContact(c: Partial<Contact> & { first: string; last: string; company: string }): Contact {
  const s = store();
  const snap = s.get();
  const company = byId(snap.data.companies, c.company);
  const contact: Contact = { id: newId('p'), title: '', email: company ? `${c.first.toLowerCase()}.${c.last.toLowerCase()}@${company.domain}` : '', phone: '', owner: snap.config.me, created: snap.today, custom: {}, ...c };
  s.put('contacts', contact, `${contact.first} ${contact.last} added`);
  return contact;
}

export function createDeal(d: { name: string; company: string; contact?: string; value: number; stage?: string; close?: string; product?: string | null }, by = me()): Deal {
  const s = store();
  const snap = s.get();
  const stage = d.stage && stageOf(snap.config, d.stage) ? d.stage : snap.config.stages.find((x) => x.kind === 'open')!.id;
  const product = byId(snap.config.products, d.product ?? null);
  const deal: Deal = {
    id: newId('d'), name: d.name.slice(0, 80), company: d.company, contact: d.contact ?? snap.data.contacts.find((c) => c.company === d.company)?.id ?? '', owner: snap.config.me,
    stage, value: Math.max(0, Math.round(d.value)), close: d.close ?? day(new Date(Date.now() + 30 * 86400000)), created: snap.today, stage_since: snap.today, source: snap.config.sources[0] ?? 'Manual',
    next_step: '', next_date: null, lost_reason: null, items: product ? [{ product: product.id, qty: 1, price: product.price }] : [], custom: {},
  };
  s.batch(() => {
    s.stage('deals', deal);
    s.stage('activities', logged({ kind: by.startsWith('agent:') ? 'agent' : 'note', by, company: deal.company, contact: deal.contact || null, deal: deal.id, subject: `Created ${snap.config.terms.deal.toLowerCase()}`, body: '' }));
  }, `${deal.name} created`);
  return deal;
}

/**
 * Says yes to an agent's proposal. An email is marked approved and logged; in
 * the live product it sends from the rep's mailbox, and here nothing leaves
 * the page, which the log says.
 */
export function approve(a: Approval, edited?: { subject?: string; body?: string }) {
  const s = store();
  const snap = s.get();
  const deal = byId(snap.data.deals, a.deal);
  const by = `agent:${a.agent}`;
  s.batch(() => {
    const payload: Approval['payload'] = { ...a.payload, ...(edited ?? {}) };
    s.stage('approvals', { ...a, payload, status: 'approved' });
    if (a.kind === 'send_email') {
      s.stage('activities', logged({ kind: 'email', by: deal?.owner ?? snap.config.me, company: deal?.company ?? byId(snap.data.contacts, a.contact)?.company ?? null, contact: a.contact, deal: a.deal, subject: String(payload.subject ?? ''), body: `${String(payload.body ?? '')}\n\n(Approved in the demo. The live CRM sends this from your mailbox; here nothing was sent.)`, direction: 'out' }));
    } else if (a.kind === 'set_close' && deal) {
      s.stage('deals', { ...deal, close: String(payload.close) });
      s.stage('activities', logged({ kind: 'agent', by, company: deal.company, contact: deal.contact || null, deal: deal.id, subject: `Close date moved to ${fmtDay(String(payload.close))} (approved)`, body: '' }));
    } else if (a.kind === 'set_next_step' && deal) {
      s.stage('deals', { ...deal, next_step: String(payload.next_step), next_date: payload.next_date ? String(payload.next_date) : null });
      s.stage('activities', logged({ kind: 'agent', by, company: deal.company, contact: deal.contact || null, deal: deal.id, subject: `Next step set: ${payload.next_step} (approved)`, body: '' }));
    } else if (a.kind === 'create_task') {
      s.stage('tasks', { id: newId('t'), title: String(payload.title), due: String(payload.due ?? snap.today), done: false, owner: deal?.owner ?? snap.config.me, deal: a.deal, contact: a.contact, by_agent: a.agent });
    } else if (a.kind === 'move_stage' && deal && payload.stage) {
      s.stage('deals', { ...deal, stage: String(payload.stage), stage_since: snap.today });
      s.stage('activities', logged({ kind: 'stage', by, company: deal.company, contact: deal.contact || null, deal: deal.id, subject: `Moved to ${stageOf(snap.config, String(payload.stage))?.label} (approved)`, body: '' }));
    }
  }, a.kind === 'send_email' ? 'Approved. In this demo nothing is sent.' : 'Approved');
}

export function dismiss(a: Approval) {
  store().put('approvals', { ...a, status: 'dismissed' }, 'Dismissed');
}

export function propose(a: Omit<Approval, 'id' | 'created' | 'status'>): Approval {
  const ap: Approval = { ...a, id: newId('ap'), created: nowStamp(), status: 'pending' };
  store().put('approvals', ap, 'Draft waiting in Approvals');
  return ap;
}
