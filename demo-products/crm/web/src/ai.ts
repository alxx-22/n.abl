// The AI layer. Inside a claude.ai artifact the page can ask Claude, with the
// CRM's own functions as tools (platform.ts, `sample`), so the Copilot acts:
// it finds records, moves deals, logs calls, sets tasks and drafts emails.
// Changes it makes are logged as the Copilot's and can be undone; emails only
// ever become drafts in Approvals. Everything it says about the business
// comes from what the scout read on its website (the brand profile).
// Without Claude the same buttons fall back to the agents' rules and templates.

import { useEffect, useState } from 'react';
import { briefing, contactName, dealHealth, draftFollowUp, forecast, isOpen, lastTouch, stageOf } from '../../src/shared/agents.ts';
import { UNIT_LABEL } from '../../src/shared/presets.ts';
import { addDays, day, daysBetween } from '../../src/shared/random.ts';
import type { Approval, BrandProfile, Deal } from '../../src/shared/types.ts';
import { createDeal, createCompany, createTask, logActivity, moveDeal, propose, updateDeal } from './actions.ts';
import { getSample, isAiError } from './platform.ts';
import { byId, store, type Snapshot } from './store.ts';

export type AiState = 'checking' | 'on' | 'off';

let state: AiState = 'checking';
const listeners = new Set<(s: AiState) => void>();
const setState = (s: AiState) => {
  state = s;
  for (const fn of listeners) fn(state);
};
void getSample().then((s) => setState(s ? 'on' : 'off'));

/** Codes that mean Claude will not answer in this view at all: the AI features switch off and fall back. */
const FOR_GOOD = new Set(['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed']);

async function guard<T>(p: Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (isAiError(e) && FOR_GOOD.has(e.code)) setState('off');
    throw e;
  }
}

export function useAi(): AiState {
  const [s, set] = useState(state);
  useEffect(() => {
    listeners.add(set);
    set(state);
    return () => void listeners.delete(set);
  }, []);
  return s;
}

const money = (n: number) => `£${Math.round(n).toLocaleString('en-GB')}`;

/** What the AI knows about the business: only what the scout read, and the CRM's own setup. */
export function businessBrief(snap: Snapshot): string {
  const p: BrandProfile = snap.ws.profile;
  const lines = [
    `Business: ${p.name}${p.description ? `. ${p.description}` : ''}`,
    p.audience ? `Sells to: ${p.audience}` : '',
    p.tone ? `Writes in a tone that is: ${p.tone}` : '',
    `Products and prices (${snap.config.currency}):`,
    ...snap.config.products.map((x) => `- ${x.name}: ${money(x.price)} ${x.unit ? UNIT_LABEL[x.unit] : ''}${x.source === 'website' ? '' : ' (an example price, not from their website)'}${x.description ? `. ${x.description}` : ''}`),
    p.policies.filter((x) => x.summary).length ? 'Policies from their website:' : '',
    ...p.policies.filter((x) => x.summary).map((x) => `- ${x.title}: ${x.summary}`),
    p.faqs.length ? 'FAQs from their website:' : '',
    ...p.faqs.slice(0, 6).map((f) => `- Q: ${f.q} A: ${f.a}`),
  ];
  return lines.filter(Boolean).join('\n');
}

function system(snap: Snapshot): string {
  const meName = snap.config.team.find((m) => m.id === snap.config.me)?.name ?? 'the user';
  return [
    `You are the Copilot inside ${snap.ws.profile.name}'s CRM, set up by n.abl. You help ${meName} sell. Today is ${snap.today}.`,
    `The CRM's words: a ${snap.config.terms.deal.toLowerCase()} (plural ${snap.config.terms.deals.toLowerCase()}), a ${snap.config.terms.company.toLowerCase()}, a ${snap.config.terms.contact.toLowerCase()}. Stages in order: ${snap.config.stages.map((s) => `${s.label} [${s.id}]`).join(', ')}.`,
    'Use the tools to look things up before answering; never guess record details. You may change records with the tools when asked: say what you changed in one line, and mention it can be undone.',
    'Emails: you can only create drafts with draft_email; they wait in Approvals for a person. Never say an email was sent.',
    'Facts about the business (products, prices, policies) come only from business_info. If it does not say, say you do not know.',
    'All people and companies in this CRM are invented demo data. Write in British English, plainly and briefly: short paragraphs or a few bullets, no headings.',
  ].join('\n');
}

// ── The Copilot's tools ───────────────────────────────────────────────────

function dealRow(snap: Snapshot, d: Deal) {
  const company = byId(snap.data.companies, d.company);
  const touch = lastTouch(d, snap.data.activities);
  return {
    id: d.id, name: d.name, company: company?.name, stage: stageOf(snap.config, d.stage)?.label, value: d.value, close: d.close,
    owner: snap.config.team.find((m) => m.id === d.owner)?.name, next_step: d.next_step || null,
    days_since_last_activity: touch ? daysBetween(touch.slice(0, 10), snap.today) : null, health: dealHealth(d, { ...store().ctx() }).health,
  };
}

const obj = (properties: Record<string, unknown>, required: string[] = []) => ({ type: 'object', properties, required });
const str = (description: string) => ({ type: 'string', description });

function tools() {
  const snap = () => store().get();
  return [
    {
      name: 'business_info',
      description: 'What the business sells, its prices, policies and FAQs, as read from its website.',
      inputSchema: obj({}),
      execute: () => ({ text: businessBrief(snap()) }),
    },
    {
      name: 'search',
      description: 'Find deals, companies and contacts by name, email or words in them.',
      inputSchema: obj({ query: str('Words to look for') }, ['query']),
      execute: ({ query }: { query: string }) => {
        const s = snap();
        const q = String(query ?? '').toLowerCase().trim();
        const hit = (t: string) => t.toLowerCase().includes(q);
        return {
          deals: s.data.deals.filter((d) => hit(d.name) || hit(byId(s.data.companies, d.company)?.name ?? '')).slice(0, 8).map((d) => dealRow(s, d)),
          companies: s.data.companies.filter((c) => hit(c.name) || hit(c.sector) || hit(c.town)).slice(0, 6).map((c) => ({ id: c.id, name: c.name, sector: c.sector, town: c.town, staff: c.staff })),
          contacts: s.data.contacts.filter((c) => hit(`${c.first} ${c.last}`) || hit(c.email) || hit(c.title)).slice(0, 6).map((c) => ({ id: c.id, name: contactName(c), title: c.title, company: byId(s.data.companies, c.company)?.name, email: c.email })),
        };
      },
    },
    {
      name: 'list_deals',
      description: 'Open deals, optionally filtered. health "risk" means quiet, overdue or stuck.',
      inputSchema: obj({ stage: str('Stage id'), owner: str('Owner name'), health: { type: 'string', enum: ['good', 'watch', 'risk'] }, closing_within_days: { type: 'number' }, include_closed: { type: 'boolean' } }),
      execute: (f: { stage?: string; owner?: string; health?: string; closing_within_days?: number; include_closed?: boolean }) => {
        const s = snap();
        return s.data.deals
          .filter((d) => f.include_closed || isOpen(s.config, d))
          .filter((d) => !f.stage || d.stage === f.stage)
          .map((d) => dealRow(s, d))
          .filter((r) => !f.owner || (r.owner ?? '').toLowerCase().includes(f.owner.toLowerCase()))
          .filter((r) => !f.health || r.health === f.health)
          .filter((r) => f.closing_within_days === undefined || daysBetween(s.today, r.close) <= f.closing_within_days)
          .sort((a, b) => b.value - a.value)
          .slice(0, 25);
      },
    },
    {
      name: 'get_deal',
      description: 'One deal in full: company, contact, products, recent activity and why its health is what it is.',
      inputSchema: obj({ id: str('Deal id') }, ['id']),
      execute: ({ id }: { id: string }) => {
        const s = snap();
        const d = byId(s.data.deals, id);
        if (!d) throw new Error(`No deal ${id}`);
        const c = byId(s.data.contacts, d.contact);
        return {
          ...dealRow(s, d),
          contact: c ? { id: c.id, name: contactName(c), title: c.title, email: c.email, phone: c.phone } : null,
          products: d.items.map((i) => ({ product: byId(s.config.products, i.product)?.name, qty: i.qty, price: i.price })),
          why_health: dealHealth(d, store().ctx()).reasons,
          recent: s.data.activities.filter((a) => a.deal === d.id).slice(-8).map((a) => ({ when: a.at, kind: a.kind, subject: a.subject, body: a.body.slice(0, 240) })),
        };
      },
    },
    {
      name: 'pipeline_summary',
      description: 'Totals: open pipeline, weighted forecast, won this month and quarter, and each stage.',
      inputSchema: obj({}),
      execute: () => {
        const s = snap();
        const ctx = store().ctx();
        return {
          ...forecast(ctx),
          stages: s.config.stages.map((st) => {
            const ds = s.data.deals.filter((d) => d.stage === st.id);
            return { stage: st.label, count: ds.length, value: ds.reduce((n, d) => n + d.value, 0) };
          }),
          work_on_today: briefing(ctx).map((b) => ({ id: b.deal.id, name: b.deal.name, why: b.why })),
        };
      },
    },
    {
      name: 'update_deal',
      description: 'Change a deal: its stage (by id), value, close date (YYYY-MM-DD), next step or its date. Logged as the Copilot and can be undone.',
      inputSchema: obj({ id: str('Deal id'), stage: str('Stage id'), value: { type: 'number' }, close: str('YYYY-MM-DD'), next_step: str('The next step'), next_date: str('YYYY-MM-DD') }, ['id']),
      execute: (p: { id: string; stage?: string; value?: number; close?: string; next_step?: string; next_date?: string }) => {
        const s = snap();
        if (p.stage && !stageOf(s.config, p.stage)) throw new Error(`Unknown stage ${p.stage}. Stages: ${s.config.stages.map((x) => x.id).join(', ')}`);
        const d = updateDeal(p.id, { stage: p.stage, value: p.value, close: p.close, next_step: p.next_step, next_date: p.next_date }, 'agent:copilot', 'Updated by the Copilot');
        if (!d) throw new Error(`No deal ${p.id}`);
        return { ok: true, deal: dealRow(store().get(), byId(store().get().data.deals, p.id)!) };
      },
    },
    {
      name: 'log_activity',
      description: 'Log a call, meeting, email or note against a deal or contact.',
      inputSchema: obj({ kind: { type: 'string', enum: ['call', 'meeting', 'email', 'note'] }, subject: str('Short title'), body: str('What happened'), deal_id: str('Deal id'), contact_id: str('Contact id') }, ['kind', 'subject', 'body']),
      execute: (p: { kind: 'call' | 'meeting' | 'email' | 'note'; subject: string; body: string; deal_id?: string; contact_id?: string }) => {
        const a = logActivity({ kind: p.kind, subject: p.subject, body: p.body, deal: p.deal_id, contact: p.contact_id }, 'agent:copilot');
        return { ok: true, id: a.id };
      },
    },
    {
      name: 'create_task',
      description: 'Add a task for the user, with a due date.',
      inputSchema: obj({ title: str('What to do'), due: str('YYYY-MM-DD'), deal_id: str('Deal id') }, ['title', 'due']),
      execute: (p: { title: string; due: string; deal_id?: string }) => ({ ok: true, id: createTask({ title: p.title, due: /^\d{4}-\d{2}-\d{2}$/.test(p.due) ? p.due : day(addDays(new Date(), 1)), deal: p.deal_id ?? null }, 'agent:copilot').id }),
    },
    {
      name: 'draft_email',
      description: 'Draft an email to a contact. It waits in Approvals for a person to approve; nothing is sent.',
      inputSchema: obj({ contact_id: str('Contact id'), deal_id: str('Deal id'), subject: str('Subject'), body: str('Plain-text body, signed off with the user\'s first name') }, ['contact_id', 'subject', 'body']),
      execute: (p: { contact_id: string; deal_id?: string; subject: string; body: string }) => {
        const s = snap();
        const c = byId(s.data.contacts, p.contact_id);
        if (!c) throw new Error(`No contact ${p.contact_id}`);
        const ap = propose({ agent: 'copilot', kind: 'send_email', deal: p.deal_id ?? null, contact: c.id, title: `Email ${contactName(c)}`, why: 'Drafted by the Copilot at your request', payload: { to: c.email, subject: p.subject, body: p.body }, ai: true });
        return { ok: true, approval_id: ap.id, note: 'Waiting in Approvals. Not sent.' };
      },
    },
    {
      name: 'create_deal',
      description: 'Create a deal for a company (made if new).',
      inputSchema: obj({ company_name: str('Company'), name: str('Deal name'), value: { type: 'number' }, stage: str('Stage id') }, ['company_name', 'name', 'value']),
      execute: (p: { company_name: string; name: string; value: number; stage?: string }) => {
        const s = snap();
        const company = s.data.companies.find((c) => c.name.toLowerCase() === p.company_name.toLowerCase()) ?? createCompany({ name: p.company_name });
        const d = createDeal({ name: p.name, company: company.id, value: p.value, stage: p.stage }, 'agent:copilot');
        return { ok: true, id: d.id };
      },
    },
  ];
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * One Copilot turn. `onText` gets the whole answer so far each time. The
 * instructions are a leading user turn the page always keeps; the quick tier
 * keeps each tool round to about a second, which a live demo needs.
 */
export async function askCopilot(messages: ChatMessage[], opts: { onText?: (whole: string) => void; signal?: AbortSignal } = {}): Promise<string> {
  const sample = await getSample();
  if (!sample) throw { code: 'unavailable', message: 'AI is not available here.' };
  const snap = store().get();
  const input: ChatMessage[] = [{ role: 'user', content: system(snap) }, ...messages.slice(-12)];
  const call = (withTools: boolean) => sample(input, {
    ...(withTools ? { tools: tools() } : {}),
    onText: (x: { text: string }) => opts.onText?.(x.text),
    signal: opts.signal,
    modelTier: 'quick',
    cache: false,
  });
  try {
    return String((await guard<{ text?: string }>(call(true)))?.text ?? '');
  } catch (e) {
    // A view that cannot run page tools can still answer, from the summary in the prompt.
    if (!isAiError(e) || e.code !== 'tools_unavailable') throw e;
    input[0] = { role: 'user', content: `${system(snap)}\n\nYou cannot change records in this view. The pipeline now:\n${JSON.stringify(tools().find((t) => t.name === 'pipeline_summary')!.execute({} as never))}` };
    return String((await guard<{ text?: string }>(call(false)))?.text ?? '');
  }
}

async function json<T>(prompt: string): Promise<T> {
  const sample = await getSample();
  if (!sample) throw { code: 'unavailable', message: 'AI is not available here.' };
  return (await guard(sample.json(prompt, { modelTier: 'quick' }))) as T;
}

function dealContext(d: Deal): string {
  const snap = store().get();
  const c = byId(snap.data.contacts, d.contact);
  const company = byId(snap.data.companies, d.company);
  const acts = snap.data.activities.filter((a) => a.deal === d.id).slice(-8);
  return [
    `Deal: ${d.name} with ${company?.name} (${company?.sector}, ${company?.staff} staff, ${company?.town}). Stage ${stageOf(snap.config, d.stage)?.label}. Value ${money(d.value)}. Close ${d.close}. Next step: ${d.next_step || 'none'}.`,
    c ? `Contact: ${contactName(c)}, ${c.title}.` : '',
    'History:', ...acts.map((a) => `- ${a.at.slice(0, 10)} ${a.kind}: ${a.subject}. ${a.body.slice(0, 200)}`),
  ].filter(Boolean).join('\n');
}

export async function summariseDeal(d: Deal): Promise<string> {
  const sample = await getSample();
  if (!sample) throw { code: 'unavailable', message: 'AI is not available here.' };
  const snap = store().get();
  const res = await guard<{ text?: string }>(sample(`${businessBrief(snap)}\n\n${dealContext(d)}\n\nToday is ${snap.today}. In three short bullets for the account owner: where this stands, the main risk, and the single next action. British English, no headings, invented demo data.`, { modelTier: 'quick' }));
  return String(res?.text ?? '');
}

export async function aiDraft(d: Deal): Promise<{ subject: string; body: string }> {
  const snap = store().get();
  const owner = snap.config.team.find((m) => m.id === d.owner)?.name.split(' ')[0] ?? 'Sam';
  const out = await json<{ subject: string; body: string }>(`${businessBrief(snap)}\n\n${dealContext(d)}\n\nWrite the next follow-up email from ${owner} at ${snap.ws.profile.name}. Rules: under 90 words; a new angle tied to their situation, never "just checking in" or "bumping this"; one clear ask; mention a product or policy only if it is in the business information; no invented facts; British English; plain text; sign off "${owner}". Reply as JSON: {"subject": "...", "body": "..."}`);
  if (!out?.subject || !out?.body) throw new Error('The AI did not return a draft.');
  return { subject: String(out.subject).slice(0, 140), body: String(out.body).slice(0, 2000) };
}

export async function aiRewrite(a: Approval): Promise<{ subject: string; body: string }> {
  const snap = store().get();
  const d = byId(snap.data.deals, a.deal);
  const out = await json<{ subject: string; body: string }>(`${businessBrief(snap)}\n\n${d ? dealContext(d) : ''}\n\nRewrite this draft email in the business's own voice, keeping its ask. Under 90 words, British English, plain text, no invented facts.\nSubject: ${a.payload.subject}\n${a.payload.body}\n\nReply as JSON: {"subject": "...", "body": "..."}`);
  if (!out?.subject || !out?.body) throw new Error('The AI did not return a draft.');
  return { subject: String(out.subject).slice(0, 140), body: String(out.body).slice(0, 2000) };
}

export interface NotesPlan {
  summary: string;
  next_step: string;
  next_date: string | null;
  stage: string | null;
  tasks: { title: string; due: string }[];
}

/** Call notes in, what the logging agent would do out: a summary, the next step, maybe a new stage, tasks. */
export async function planFromNotes(d: Deal, notes: string): Promise<NotesPlan> {
  const snap = store().get();
  const out = await json<NotesPlan>(`${dealContext(d)}\n\nToday is ${snap.today}. The rep's notes from a call just now:\n"""${notes.slice(0, 3000)}"""\n\nStage ids: ${snap.config.stages.map((s) => `${s.id} (${s.label})`).join(', ')}.\nReply as JSON: {"summary": one or two sentences, "next_step": short, "next_date": "YYYY-MM-DD" or null, "stage": a stage id only if the notes clearly move the deal on, else null, "tasks": [{"title": short, "due": "YYYY-MM-DD"}] at most 3}.`);
  return {
    summary: String(out?.summary ?? notes).slice(0, 600),
    next_step: String(out?.next_step ?? '').slice(0, 120),
    next_date: /^\d{4}-\d{2}-\d{2}$/.test(String(out?.next_date)) ? String(out.next_date) : null,
    stage: out?.stage && stageOf(snap.config, String(out.stage)) && String(out.stage) !== d.stage ? String(out.stage) : null,
    tasks: Array.isArray(out?.tasks) ? out.tasks.slice(0, 3).filter((t) => t?.title).map((t) => ({ title: String(t.title).slice(0, 120), due: /^\d{4}-\d{2}-\d{2}$/.test(String(t.due)) ? String(t.due) : day(addDays(new Date(), 2)) })) : [],
  };
}

/** Without the AI: the notes as written, the deal's next step kept, one follow-up task. */
export function planWithoutAi(d: Deal, notes: string): NotesPlan {
  return { summary: notes.trim(), next_step: d.next_step, next_date: d.next_date, stage: null, tasks: [{ title: `Follow up: ${d.name}`, due: day(addDays(new Date(), 3)) }] };
}

export function applyPlan(d: Deal, plan: NotesPlan, picks: { stage: boolean; step: boolean; tasks: boolean[] }, kind: 'call' | 'meeting' | 'note' = 'call') {
  const s = store();
  s.batch(() => {
    logActivity({ kind, subject: kind === 'call' ? 'Call' : kind === 'meeting' ? 'Meeting' : 'Note', body: plan.summary, deal: d.id }, s.get().config.me, false);
    if (picks.stage && plan.stage) moveDeal(d.id, plan.stage, 'agent:logger');
    if (picks.step && plan.next_step && (plan.next_step !== d.next_step || plan.next_date !== d.next_date)) updateDeal(d.id, { next_step: plan.next_step, next_date: plan.next_date }, 'agent:logger', `Next step set: ${plan.next_step}`);
    plan.tasks.forEach((t, i) => picks.tasks[i] && createTask({ title: t.title, due: t.due, deal: d.id }, 'agent:logger'));
  }, `${kind === 'call' ? 'Call' : kind === 'meeting' ? 'Meeting' : 'Note'} logged`);
}

/** The rules-only answers the Copilot gives when the AI is off. */
export function offlineAnswer(q: string): string {
  const snap = store().get();
  const ctx = store().ctx();
  const t = q.toLowerCase();
  if (/quiet|stale|gone cold|chase|follow/.test(t)) {
    const rows = snap.data.deals.filter((d) => isOpen(snap.config, d)).map((d) => ({ d, days: daysBetween((lastTouch(d, snap.data.activities) ?? d.created).slice(0, 10), snap.today) })).filter((x) => x.days >= snap.config.agents.chaser.quiet_days).sort((a, b) => b.days - a.days);
    return rows.length ? `${rows.length} gone quiet:\n${rows.slice(0, 6).map((x) => `• ${x.d.name}: ${x.days} days, ${money(x.d.value)}`).join('\n')}\nThe chaser agent has drafts for them in Approvals.` : 'Nothing has gone quiet. Every open deal has activity in the last ' + snap.config.agents.chaser.quiet_days + ' days.';
  }
  if (/forecast|pipeline|month|quarter|number/.test(t)) {
    const f = forecast(ctx);
    return `Open pipeline ${money(f.open)} across ${f.count} ${snap.config.terms.deals.toLowerCase()}, weighted forecast ${money(f.weighted)}. Won this month ${money(f.wonThisMonth)}, last 90 days ${money(f.wonQuarter)}.`;
  }
  if (/task|todo|to do|overdue/.test(t)) {
    const due = snap.data.tasks.filter((x) => !x.done && x.due <= snap.today);
    return due.length ? `${due.length} task${due.length === 1 ? '' : 's'} due or overdue:\n${due.slice(0, 8).map((x) => `• ${x.title} (${x.due < snap.today ? 'overdue' : 'today'})`).join('\n')}` : 'No tasks due today.';
  }
  const b = briefing(ctx, snap.config.me);
  return `Here is what needs you today:\n${b.map((x) => `• ${x.deal.name}: ${x.why}`).join('\n')}\n\nThe AI is not connected in this view, so I can only answer from the CRM's rules: ask about quiet deals, the forecast or your tasks.`;
}

export function templateDraft(d: Deal, angle = 0) {
  return draftFollowUp(d, store().ctx(), angle);
}
