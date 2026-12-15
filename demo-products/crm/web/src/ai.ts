// The AI layer. Inside a claude.ai artifact the page can ask Claude, with the
// CRM's own functions as tools (platform.ts, `sample`), so the Copilot acts:
// it finds records, runs reports, moves deals, logs calls, sets tasks and
// drafts emails. Changes it makes are logged as the Copilot's and can be
// undone; emails and sequence enrolments only ever become proposals in
// Approvals. Everything it says about the business comes from what the scout
// read on its website (the brand profile). Without Claude, every button here
// has a rule-based twin (shared/agents.ts, shared/reports.ts, shared/workflows.ts)
// and the page says which one answered.

import { useEffect, useState } from 'react';
import { briefing, contactName, dealHealth, draftFollowUp, draftReply, forecast, forecastStory, meetingBrief } from '../../src/shared/agents.ts';
import { companyHealth, daysQuiet, leadScore, triageText, winScore } from '../../src/shared/insights.ts';
import { dealStage, isOpen, propDef, stageOf, ticketOpen } from '../../src/shared/objects.ts';
import { presetFor, UNIT_LABEL } from '../../src/shared/presets.ts';
import { addDays, day, daysBetween } from '../../src/shared/random.ts';
import { answerLine, run, sanitise, SOURCES, specFromQuestion } from '../../src/shared/reports.ts';
import { STEP_LABELS, TRIGGER_LABELS } from '../../src/shared/workflows.ts';
import type { Approval, BrandProfile, Company, Contact, Deal, Filter, ObjectType, Quote, ReportSpec, SeqStep, Ticket, Trigger, WfStep, Workflow } from '../../src/shared/types.ts';
import { create, createTask, logActivity, moveDeal, propose, update } from './actions.ts';
import { dayLabel, inUnit, money } from './format.ts';
import { HOSTED } from './hosted.ts';
import { getSample, isAiError } from './platform.ts';
import { byId, newId, store, type Snapshot } from './store.ts';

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

export const aiOn = () => state === 'on';

/** The line under something the rules made: what the AI would do instead, and where. */
export const aiInstead = (does: string) => (HOSTED ? `When the AI is on, it ${does}.` : `Inside claude.ai the AI ${does}.`);

async function sampler() {
  const sample = await getSample();
  if (!sample) throw { code: 'unavailable', message: 'AI is not available here.' };
  return sample;
}

async function json<T>(prompt: string, tier: 'quick' | 'default' = 'quick'): Promise<T> {
  const sample = await sampler();
  return (await guard(sample.json(prompt, { modelTier: tier }))) as T;
}

async function text(prompt: string, opts: { onText?: (whole: string) => void; tier?: 'quick' | 'default' } = {}): Promise<string> {
  const sample = await sampler();
  const res = await guard<{ text?: string }>(sample(prompt, { modelTier: opts.tier ?? 'quick', onText: opts.onText ? (x: { text: string }) => opts.onText!(x.text) : undefined }));
  return String(res?.text ?? '');
}

/** What the AI knows about the business: only what the scout read, and the CRM's own setup. */
export function businessBrief(snap: Snapshot): string {
  const p: BrandProfile = snap.ws.profile;
  const lines = [
    `Business: ${p.name}${p.description ? `. ${p.description}` : ''}`,
    p.audience ? `Sells to: ${p.audience}` : '',
    p.tone ? `Writes in a tone that is: ${p.tone}` : '',
    snap.config.ai.voice ? `House style for drafts: ${snap.config.ai.voice}` : '',
    `Products and prices (GBP):`,
    ...snap.config.products.filter((x) => x.active !== false).map((x) => `- ${x.name}: ${money(x.price)} ${x.unit ? UNIT_LABEL[x.unit] : ''}${x.source === 'website' ? '' : ' (an example price, not from their website)'}${x.description ? `. ${x.description}` : ''}`),
    p.policies.filter((x) => x.summary).length ? 'Policies from their website:' : '',
    ...p.policies.filter((x) => x.summary).map((x) => `- ${x.title}: ${x.summary}`),
    p.faqs.length ? 'FAQs from their website:' : '',
    ...p.faqs.slice(0, 8).map((f) => `- Q: ${f.q} A: ${f.a}`),
    `Support hours: ${snap.config.service.hours}.`,
  ];
  return lines.filter(Boolean).join('\n');
}

const RULES = 'All people and companies in this CRM are invented demo data. Write in British English, plainly and briefly. Never invent facts about the business: products, prices and policies come only from the business information.';

function system(snap: Snapshot): string {
  const meName = snap.config.team.find((m) => m.id === snap.config.me)?.name ?? 'the user';
  return [
    `You are the Copilot inside ${snap.ws.profile.name}'s CRM, set up by n.abl. You help ${meName}. Today is ${snap.today}.`,
    `The CRM's words: ${snap.config.terms.deal.toLowerCase()} (plural ${snap.config.terms.deals.toLowerCase()}), ${snap.config.terms.company.toLowerCase()}, ${snap.config.terms.contact.toLowerCase()}, tickets for support.`,
    ...snap.config.pipelines.map((p) => `Pipeline "${p.label}" [${p.id}] stages in order: ${p.stages.map((s) => `${s.label} [${s.id}]`).join(', ')}.`),
    'Use the tools to look things up before answering; never guess record details or numbers. For any number or breakdown, use run_report.',
    'You may change records with the tools when asked: say what you changed in one line, and mention it can be undone.',
    'Emails and sequence enrolments: you can only propose them; they wait in Approvals for a person. Never say an email was sent.',
    'Facts about the business (products, prices, policies) come only from business_info. If it does not say, say you do not know.',
    'Refer to records by name, not id. Keep answers short: a few sentences or bullets, no headings.',
    RULES,
  ].join('\n');
}

// ── The Copilot's tools ───────────────────────────────────────────────────

function dealRow(snap: Snapshot, d: Deal) {
  const ctx = store().ctx();
  return {
    id: d.id, name: d.name, company: byId(snap.data.companies, d.company)?.name, pipeline: d.pipeline, stage: dealStage(snap.config, d)?.label, stage_id: d.stage,
    value: d.value, close: d.close, owner: snap.config.team.find((m) => m.id === d.owner)?.name, next_step: d.next_step || null,
    days_quiet: daysQuiet(ctx, 'deal', d.id, d.created), health: dealHealth(d, ctx).health, win_score: winScore(d, ctx).score,
  };
}

const obj = (properties: Record<string, unknown>, required: string[] = []) => ({ type: 'object', properties, required });
const str = (description: string) => ({ type: 'string', description });
const OBJECTS = ['contacts', 'companies', 'deals', 'tickets'];

function recordSummary(object: ObjectType, id: string) {
  const s = store().get();
  const ctx = store().ctx();
  if (object === 'deals') {
    const d = byId(s.data.deals, id);
    if (!d) throw new Error('No such deal');
    const c = byId(s.data.contacts, d.contact);
    return {
      ...dealRow(s, d),
      contact: c ? { id: c.id, name: contactName(c), title: c.title, email: c.email } : null,
      buyers: d.buyers.map((b) => ({ name: contactName(byId(s.data.contacts, b.id)), role: b.role })),
      competitors: d.competitors, products: d.items.map((i) => ({ product: byId(s.config.products, i.product)?.name, qty: i.qty, price: i.price })),
      why_health: dealHealth(d, ctx).reasons, win_reasons: winScore(d, ctx).reasons.map((r) => `${r.label} (${r.points > 0 ? '+' : ''}${r.points})`),
      quotes: s.data.quotes.filter((q) => q.deal === d.id).map((q) => ({ number: q.number, status: q.status })),
      recent: s.data.activities.filter((a) => a.deal === d.id).slice(-8).map((a) => ({ when: a.at, kind: a.kind, subject: a.subject, body: a.body.slice(0, 240) })),
    };
  }
  if (object === 'contacts') {
    const c = byId(s.data.contacts, id);
    if (!c) throw new Error('No such contact');
    const sc = leadScore(c, ctx);
    return {
      id: c.id, name: contactName(c), title: c.title, email: c.email, phone: c.phone, company: byId(s.data.companies, c.company)?.name, lifecycle: s.config.lifecycle_labels[c.lifecycle], lead_status: c.lead_status, source: c.source,
      owner: s.config.team.find((m) => m.id === c.owner)?.name ?? null, score: sc.score, score_reasons: sc.reasons.map((r) => `${r.label} (${r.points > 0 ? '+' : ''}${r.points})`),
      deals: s.data.deals.filter((d) => d.contact === c.id || d.buyers.some((b) => b.id === c.id)).map((d) => dealRow(s, d)),
      recent: s.data.activities.filter((a) => a.contact === c.id).slice(-8).map((a) => ({ when: a.at, kind: a.kind, subject: a.subject, body: a.body.slice(0, 200) })),
    };
  }
  if (object === 'companies') {
    const c = byId(s.data.companies, id);
    if (!c) throw new Error('No such company');
    const h = companyHealth(c, ctx);
    return {
      id: c.id, name: c.name, sector: c.sector, ...(c.private ? { private_client: true } : { staff: c.staff }), town: c.town, type: c.type, annual_value: c.arr, renewal: c.renewal, nps: c.nps, health: h.score, health_band: h.band, health_reasons: h.reasons.map((r) => r.label),
      contacts: s.data.contacts.filter((x) => x.company === c.id).map((x) => ({ id: x.id, name: contactName(x), title: x.title })),
      deals: s.data.deals.filter((d) => d.company === c.id).map((d) => dealRow(s, d)),
      open_tickets: s.data.tickets.filter((t) => t.company === c.id && ticketOpen(s.config, t)).map((t) => ({ number: t.number, subject: t.subject, priority: t.priority })),
    };
  }
  const t = byId(s.data.tickets, id);
  if (!t) throw new Error('No such ticket');
  return { id: t.id, number: t.number, subject: t.subject, priority: t.priority, category: t.category, stage: s.config.ticket_stages.find((x) => x.id === t.stage)?.label, company: byId(s.data.companies, t.company)?.name, messages: t.messages.map((m) => ({ from: m.from, at: m.at, body: m.body.slice(0, 400) })) };
}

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
      description: 'Find contacts, companies, deals and tickets by name, email or words in them.',
      inputSchema: obj({ query: str('Words to look for') }, ['query']),
      execute: ({ query }: { query: string }) => {
        const s = snap();
        const q = String(query ?? '').toLowerCase().trim();
        const hit = (t: string | null | undefined) => (t ?? '').toLowerCase().includes(q);
        return {
          deals: s.data.deals.filter((d) => hit(d.name) || hit(byId(s.data.companies, d.company)?.name)).slice(0, 8).map((d) => dealRow(s, d)),
          companies: s.data.companies.filter((c) => hit(c.name) || hit(c.sector) || hit(c.town)).slice(0, 6).map((c) => ({ id: c.id, name: c.name, sector: c.sector, town: c.town, type: c.type })),
          contacts: s.data.contacts.filter((c) => hit(`${c.first} ${c.last}`) || hit(c.email) || hit(c.title)).slice(0, 6).map((c) => ({ id: c.id, name: contactName(c), title: c.title, company: byId(s.data.companies, c.company)?.name })),
          tickets: s.data.tickets.filter((t) => hit(t.subject) || hit(String(t.number))).slice(0, 6).map((t) => ({ id: t.id, number: t.number, subject: t.subject, priority: t.priority })),
        };
      },
    },
    {
      name: 'get_record',
      description: 'One record in full, with its scores and the reasons for them, and recent activity.',
      inputSchema: obj({ object: { type: 'string', enum: OBJECTS }, id: str('Record id') }, ['object', 'id']),
      execute: ({ object, id }: { object: ObjectType; id: string }) => recordSummary(object, id),
    },
    {
      name: 'list_deals',
      description: 'Open deals, optionally filtered. health "risk" means quiet, overdue or stuck.',
      inputSchema: obj({ pipeline: str('Pipeline id'), stage: str('Stage id'), owner: str('Owner name'), health: { type: 'string', enum: ['good', 'watch', 'risk'] }, closing_within_days: { type: 'number' }, include_closed: { type: 'boolean' } }),
      execute: (f: { pipeline?: string; stage?: string; owner?: string; health?: string; closing_within_days?: number; include_closed?: boolean }) => {
        const s = snap();
        return s.data.deals
          .filter((d) => f.include_closed || isOpen(s.config, d))
          .filter((d) => (!f.pipeline || d.pipeline === f.pipeline) && (!f.stage || d.stage === f.stage))
          .map((d) => dealRow(s, d))
          .filter((r) => !f.owner || (r.owner ?? '').toLowerCase().includes(f.owner.toLowerCase()))
          .filter((r) => !f.health || r.health === f.health)
          .filter((r) => f.closing_within_days === undefined || daysBetween(s.today, r.close) <= f.closing_within_days)
          .sort((a, b) => b.value - a.value)
          .slice(0, 25);
      },
    },
    {
      name: 'run_report',
      description: `Count, total or average records, optionally grouped. Sources and their groups: ${Object.entries(SOURCES).map(([k, v]) => `${k} (groups: ${Object.keys(v.groups).join(', ')}; fields: ${Object.keys(v.fields).join(', ')})`).join('; ')}. status: any/open/won/lost (deals), any/open (tickets). range: 30d, 90d, 12m, all.`,
      inputSchema: obj({ source: { type: 'string', enum: Object.keys(SOURCES) }, measure: { type: 'string', enum: ['count', 'sum', 'avg'] }, field: str('Field to sum or average'), group: str('Group by'), status: str('Status filter'), range: str('30d, 90d, 12m or all'), owner: str('Member id or "me"') }, ['source', 'measure', 'group']),
      execute: (p: { source: ReportSpec['source']; measure: ReportSpec['measure']; field?: string; group: string; status?: 'open' | 'won' | 'lost' | 'any'; range?: '30d' | '90d' | '12m' | 'all'; owner?: string }) => {
        const ctx = store().ctx();
        const spec = sanitise({ title: 'Copilot', source: p.source, measure: p.measure, field: p.field, group: p.group, filter: { status: p.status, range: p.range, owner: p.owner } }, ctx);
        const r = run(spec, ctx);
        return { total: inUnit(r.total, r.unit), count: r.count, scope: r.scope, previous_period: r.previous === null ? null : inUnit(r.previous, r.unit), rows: r.rows.filter((x) => x.count).slice(0, 15).map((x) => ({ label: x.full, value: inUnit(x.value, r.unit), count: x.count })) };
      },
    },
    {
      name: 'forecast',
      description: 'This quarter: won, commit, best case, pipeline against target, win rate, and the forecaster\'s summary.',
      inputSchema: obj({ owner: str('Member id, optional') }),
      execute: ({ owner }: { owner?: string }) => {
        const ctx = store().ctx();
        return { ...forecast(ctx, { pipeline: ctx.config.pipelines[0].id, owner }), story: forecastStory(ctx), work_on_today: briefing(ctx, owner).map((b) => ({ deal: b.deal.name, why: b.why })) };
      },
    },
    {
      name: 'list_tasks',
      description: 'Open tasks for the user, overdue first.',
      inputSchema: obj({ all_owners: { type: 'boolean' } }),
      execute: ({ all_owners }: { all_owners?: boolean }) => {
        const s = snap();
        return s.data.tasks.filter((t) => !t.done && (all_owners || t.owner === s.config.me)).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 25).map((t) => ({ id: t.id, title: t.title, due: t.due, overdue: t.due < s.today, deal: byId(s.data.deals, t.deal)?.name ?? null }));
      },
    },
    {
      name: 'update_record',
      description: 'Change properties on a record, e.g. {"close": "2027-01-15", "next_step": "Send pricing"} on a deal, {"lifecycle": "sql"} on a contact, {"priority": "high"} on a ticket. Use move_deal for stages. Logged as the Copilot; can be undone.',
      inputSchema: obj({ object: { type: 'string', enum: OBJECTS }, id: str('Record id'), changes: { type: 'object', description: 'Property ids and new values' } }, ['object', 'id', 'changes']),
      execute: (p: { object: ObjectType; id: string; changes: Record<string, unknown> }) => {
        const s = snap();
        const allowed: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(p.changes ?? {})) {
          const def = propDef(p.object, s.config, k);
          if (!def || def.readonly || k === 'stage' || k === 'id') continue;
          allowed[k] = v;
        }
        if (!Object.keys(allowed).length) throw new Error('No property I can change there.');
        update(p.object, p.id, allowed as never, { by: 'agent:copilot', note: 'Updated by the Copilot' });
        return { ok: true, changed: Object.keys(allowed) };
      },
    },
    {
      name: 'move_deal',
      description: 'Move a deal to a stage (by stage id). For a lost stage, give the reason.',
      inputSchema: obj({ id: str('Deal id'), stage: str('Stage id'), lost_reason: str('Why it was lost') }, ['id', 'stage']),
      execute: (p: { id: string; stage: string; lost_reason?: string }) => {
        const s = snap();
        const d = byId(s.data.deals, p.id);
        if (!d) throw new Error('No such deal');
        if (!stageOf(s.config, p.stage, d.pipeline)) throw new Error(`Unknown stage. Stages: ${s.config.pipelines.find((x) => x.id === d.pipeline)?.stages.map((x) => x.id).join(', ')}`);
        return { ok: true, stage: moveDeal(p.id, p.stage, { by: 'agent:copilot', lost_reason: p.lost_reason }) };
      },
    },
    {
      name: 'log_activity',
      description: 'Log a call, meeting, email or note against a deal, contact, company or ticket.',
      inputSchema: obj({ kind: { type: 'string', enum: ['call', 'meeting', 'email', 'note'] }, subject: str('Short title'), body: str('What happened'), deal_id: str('Deal id'), contact_id: str('Contact id'), company_id: str('Company id') }, ['kind', 'subject', 'body']),
      execute: (p: { kind: 'call' | 'meeting' | 'email' | 'note'; subject: string; body: string; deal_id?: string; contact_id?: string; company_id?: string }) => ({ ok: true, id: logActivity({ kind: p.kind, subject: p.subject, body: p.body, deal: p.deal_id, contact: p.contact_id, company: p.company_id }, 'agent:copilot').id }),
    },
    {
      name: 'create_task',
      description: 'Add a task for the user, with a due date.',
      inputSchema: obj({ title: str('What to do'), due: str('YYYY-MM-DD'), deal_id: str('Deal id'), contact_id: str('Contact id') }, ['title', 'due']),
      execute: (p: { title: string; due: string; deal_id?: string; contact_id?: string }) => ({ ok: true, id: createTask({ title: p.title, due: /^\d{4}-\d{2}-\d{2}$/.test(p.due) ? p.due : day(addDays(new Date(), 1)), deal: p.deal_id ?? null, contact: p.contact_id ?? null, by_agent: 'copilot' }).id }),
    },
    {
      name: 'draft_email',
      description: 'Draft an email to a contact. It waits in Approvals for a person to approve; nothing is sent.',
      inputSchema: obj({ contact_id: str('Contact id'), deal_id: str('Deal id'), subject: str('Subject'), body: str('Plain-text body, signed off with the user\'s first name') }, ['contact_id', 'subject', 'body']),
      execute: (p: { contact_id: string; deal_id?: string; subject: string; body: string }) => {
        const c = byId(snap().data.contacts, p.contact_id);
        if (!c) throw new Error('No such contact');
        propose({ agent: 'copilot', kind: 'send_email', object: 'contacts', record: c.id, deal: p.deal_id ?? null, contact: c.id, title: `Email ${contactName(c)}: ${p.subject}`, why: 'Drafted by the Copilot at your request', payload: { to: c.email, subject: p.subject, body: p.body }, ai: true, risk: 'high' });
        return { ok: true, note: 'Waiting in Approvals. Not sent.' };
      },
    },
    {
      name: 'enrol_in_sequence',
      description: `Propose enrolling a contact in an email sequence (waits in Approvals). Sequences: ${snap().data.sequences.map((q) => `${q.name} [${q.id}]`).join(', ')}.`,
      inputSchema: obj({ contact_id: str('Contact id'), sequence_id: str('Sequence id') }, ['contact_id', 'sequence_id']),
      execute: (p: { contact_id: string; sequence_id: string }) => {
        const s = snap();
        const c = byId(s.data.contacts, p.contact_id);
        const q = byId(s.data.sequences, p.sequence_id);
        if (!c || !q) throw new Error('No such contact or sequence');
        propose({ agent: 'copilot', kind: 'enrol', object: 'contacts', record: c.id, deal: null, contact: c.id, title: `Enrol ${contactName(c)} in "${q.name}"`, why: 'Suggested by the Copilot', payload: { sequence: q.id }, risk: 'high' });
        return { ok: true, note: 'Waiting in Approvals.' };
      },
    },
    {
      name: 'create_deal',
      description: 'Create a deal for a company (made if new).',
      inputSchema: obj({ company_name: str('Company'), name: str('Deal name'), value: { type: 'number' }, stage: str('Stage id'), close: str('YYYY-MM-DD') }, ['company_name', 'name', 'value']),
      execute: (p: { company_name: string; name: string; value: number; stage?: string; close?: string }) => {
        const s = snap();
        const company = s.data.companies.find((c) => c.name.toLowerCase() === p.company_name.toLowerCase()) ?? create<Company>('companies', { name: p.company_name }, { by: 'agent:copilot', toast: false });
        const d = create<Deal>('deals', { name: p.name, company: company.id, value: Number(p.value) || 0, ...(p.stage && stageOf(s.config, p.stage) ? { stage: p.stage } : {}), ...(p.close ? { close: p.close } : {}) }, { by: 'agent:copilot' });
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
/** What each tool did, in words, for the steps shown under a Copilot answer. */
export const TOOL_WORDS: Record<string, string> = {
  business_info: 'Read your business information', search: 'Searched the CRM', get_record: 'Opened a record', list_deals: 'Listed deals',
  run_report: 'Ran a report', forecast: 'Checked the forecast', list_tasks: 'Checked tasks', update_record: 'Updated a record',
  move_deal: 'Moved a deal', log_activity: 'Logged an activity', create_task: 'Created a task', draft_email: 'Drafted an email for approval',
  enrol_in_sequence: 'Proposed a sequence enrolment', create_deal: 'Created a deal',
};

export async function askCopilot(messages: ChatMessage[], opts: { onText?: (whole: string) => void; signal?: AbortSignal; context?: string; onTool?: (name: string) => void } = {}): Promise<string> {
  const sample = await sampler();
  const snap = store().get();
  const intro = `${system(snap)}${opts.context ? `\n\nThe user is looking at: ${opts.context}` : ''}`;
  const input: ChatMessage[] = [{ role: 'user', content: intro }, ...messages.slice(-12)];
  const call = (withTools: boolean) => sample(input, {
    ...(withTools ? { tools: tools().map((t) => ({ ...t, execute: (args: never) => { opts.onTool?.(t.name); return (t.execute as (a: never) => unknown)(args); } })) } : {}),
    onText: (x: { text: string }) => opts.onText?.(x.text),
    signal: opts.signal,
    modelTier: snap.config.ai.tier,
    cache: false,
  });
  try {
    return String((await guard<{ text?: string }>(call(true)))?.text ?? '');
  } catch (e) {
    // A view that cannot run page tools can still answer, from a summary in the prompt.
    if (!isAiError(e) || e.code !== 'tools_unavailable') throw e;
    const ctx = store().ctx();
    input[0] = { role: 'user', content: `${intro}\n\nYou cannot use tools or change records in this view. Where things stand:\n${forecastStory(ctx).join('\n')}\nWork on today: ${briefing(ctx).map((b) => `${b.deal.name} (${b.why})`).join('; ')}` };
    return String((await guard<{ text?: string }>(call(false)))?.text ?? '');
  }
}

// ── Record intelligence ─────────────────────────────────────────────────

function recordContext(object: ObjectType, id: string): string {
  return JSON.stringify(recordSummary(object, id)).slice(0, 6000);
}

/** A short read on a record for its owner. */
export async function summarise(object: ObjectType, id: string, onText?: (whole: string) => void): Promise<string> {
  const snap = store().get();
  const ask = object === 'deals' ? 'where it stands, the main risk, and the single next action'
    : object === 'contacts' ? 'who they are, how engaged they are, and the best next step'
    : object === 'companies' ? 'the relationship, its health and why, and what to do next'
    : 'what the customer needs, how urgent it is, and the next step';
  return text(`${businessBrief(snap)}\n\nRecord:\n${recordContext(object, id)}\n\nToday is ${snap.today}. In three short bullets for the owner: ${ask}. No headings. ${RULES}`, { onText });
}

/** The same read without the AI, from the scores' own reasons. */
export function summariseByRule(object: ObjectType, id: string): string {
  const ctx = store().ctx();
  const s = store().get();
  if (object === 'deals') {
    const d = byId(s.data.deals, id)!;
    const h = dealHealth(d, ctx);
    const w = winScore(d, ctx);
    return [`• ${dealStage(s.config, d)?.label}, ${money(d.value)}, closing ${dayLabel(d.close, s.today)}. Win score ${w.score}.`, `• ${h.reasons[0] ?? 'No warning signs.'}`, `• Next: ${d.next_step || 'agree a next step with them'}.`].join('\n');
  }
  if (object === 'contacts') {
    const c = byId(s.data.contacts, id)!;
    const sc = leadScore(c, ctx);
    return [`• ${c.title || 'Role not recorded'}${c.company ? ` at ${byId(s.data.companies, c.company)?.name}` : ''}; ${s.config.lifecycle_labels[c.lifecycle].toLowerCase()}.`, `• Score ${sc.score}: ${sc.reasons.slice(0, 3).map((r) => r.label.toLowerCase()).join(', ') || 'little to go on yet'}.`, `• Last in touch ${daysQuiet(ctx, 'contact', c.id, c.created)} days ago.`].join('\n');
  }
  if (object === 'companies') {
    const c = byId(s.data.companies, id)!;
    const h = companyHealth(c, ctx);
    // A person reads as one: "A landlord and a customer", not "a customer in private landlord".
    const who = presetFor(s.config.preset, s.config.niche).private?.titles[c.sector] ?? c.sector;
    const first = c.private
      ? `• A ${who.toLowerCase()}${c.type === 'customer' ? ` and a customer, worth ${money(c.arr)} this year` : c.type === 'churned' ? ', no longer a customer' : ', not yet a customer'}.`
      : `• ${c.type === 'customer' ? `Customer worth ${money(c.arr)} a year` : `A ${c.type}`} in ${c.sector.toLowerCase()}${c.staff ? `, ${c.staff} staff` : ''}.`;
    return [first, `• Health ${h.score}: ${h.reasons.slice(0, 2).map((r) => lower(r.label)).join('; ') || 'steady'}.`, c.renewal ? `• Renews ${dayLabel(c.renewal, s.today)}.` : c.private ? '' : '• No renewal date recorded.'].filter(Boolean).join('\n');
  }
  const t = byId(s.data.tickets, id)!;
  const tri = triageText(`${t.subject}. ${t.messages[0]?.body ?? ''}`, ctx, t.id);
  return [`• ${t.subject} (${t.priority} priority, ${t.category || tri.category}).`, `• Sounds ${tri.sentiment}.${tri.article ? ` The help article "${tri.article.title}" covers it.` : ''}`, `• Next: ${t.first_response ? 'follow up and close when they confirm' : 'reply inside the promised time'}.`].join('\n');
}

export async function aiFollowUp(d: Deal): Promise<{ subject: string; body: string }> {
  const snap = store().get();
  const owner = snap.config.team.find((m) => m.id === d.owner)?.name.split(' ')[0] ?? 'Sam';
  const out = await json<{ subject: string; body: string }>(`${businessBrief(snap)}\n\nDeal:\n${recordContext('deals', d.id)}\n\nWrite the next follow-up email from ${owner} at ${snap.ws.profile.name}. Under 90 words; a new angle tied to their situation, never "just checking in"; one clear ask; mention a product or policy only if it is in the business information; plain text; sign off "${owner}". ${RULES} Reply as JSON: {"subject": "...", "body": "..."}`);
  if (!out?.subject || !out?.body) throw new Error('The AI did not return a draft.');
  return { subject: String(out.subject).slice(0, 140), body: String(out.body).slice(0, 2000) };
}

export const templateFollowUp = (d: Deal, angle = 0) => draftFollowUp(d, store().ctx(), angle);

/** Rewrites a drafted email or reply in the business's own voice. */
export async function aiRewrite(a: Approval): Promise<Record<string, string>> {
  const snap = store().get();
  const isReply = a.kind === 'reply';
  const out = await json<{ subject?: string; body: string }>(`${businessBrief(snap)}\n\nRewrite this ${isReply ? 'reply to a customer' : 'email'} in the business's own voice, keeping what it asks or answers and any policy it quotes. Under 120 words, plain text. ${RULES}\n${isReply ? '' : `Subject: ${a.payload.subject}\n`}${a.payload.body}\n\nReply as JSON: {${isReply ? '' : '"subject": "...", '}"body": "..."}`);
  if (!out?.body) throw new Error('The AI did not return a draft.');
  return isReply ? { body: String(out.body).slice(0, 3000) } : { subject: String(out.subject ?? a.payload.subject).slice(0, 140), body: String(out.body).slice(0, 2000) };
}

/** A reply to a ticket or conversation, grounded in the website's policies and the help articles. */
export async function aiReply(kind: 'tickets' | 'conversations', id: string, onText?: (whole: string) => void): Promise<string> {
  const snap = store().get();
  const thread = kind === 'tickets' ? byId(snap.data.tickets, id) : byId(snap.data.conversations, id);
  if (!thread) throw new Error('Not found');
  const me = snap.config.team.find((m) => m.id === snap.config.me)?.name.split(' ')[0] ?? '';
  const articles = snap.data.articles.filter((x) => x.status === 'published').slice(0, 8).map((x) => `- ${x.title}: ${x.body.slice(0, 300)}`).join('\n');
  return text(`${businessBrief(snap)}\n\nHelp articles:\n${articles}\n\nConversation (${'subject' in thread ? thread.subject : ''}):\n${thread.messages.map((m) => `${m.from === 'them' ? 'Customer' : m.from === 'note' ? 'Internal note' : 'Us'}: ${m.body}`).join('\n\n').slice(0, 4000)}\n\nWrite our next reply, from ${me}. Answer from the policies and articles above where they apply and say which; if they do not cover it, say we will check and when we will come back (support hours: ${snap.config.service.hours}). Under 120 words, warm and plain, no promises beyond the policies. ${RULES} Reply with the email body only.`, { onText });
}

export function replyByRule(kind: 'tickets' | 'conversations', id: string): { body: string; source: string | null } {
  const ctx = store().ctx();
  const snap = store().get();
  const thread = kind === 'tickets' ? byId(snap.data.tickets, id) : byId(snap.data.conversations, id);
  if (!thread) return { body: '', source: null };
  const first = kind === 'tickets' ? byId(snap.data.contacts, (thread as Ticket).contact)?.first ?? 'there' : (thread as { name: string }).name.split(' ')[0];
  const last = [...thread.messages].reverse().find((m) => m.from === 'them');
  return draftReply(`${'subject' in thread ? thread.subject : ''}. ${last?.body ?? ''}`, ctx, { first, owner: snap.config.me });
}

// ── Notes to a plan ─────────────────────────────────────────────────────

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
  const stages = snap.config.pipelines.find((p) => p.id === d.pipeline)?.stages ?? [];
  const out = await json<NotesPlan>(`Deal:\n${recordContext('deals', d.id)}\n\nToday is ${snap.today}. The rep's notes from a call just now:\n"""${notes.slice(0, 3000)}"""\n\nStage ids: ${stages.map((s) => `${s.id} (${s.label})`).join(', ')}.\nReply as JSON: {"summary": one or two sentences, "next_step": short, "next_date": "YYYY-MM-DD" or null, "stage": a stage id only if the notes clearly move the deal on, else null, "tasks": [{"title": short, "due": "YYYY-MM-DD"}] at most 3}.`);
  return {
    summary: String(out?.summary ?? notes).slice(0, 600),
    next_step: String(out?.next_step ?? '').slice(0, 120),
    next_date: /^\d{4}-\d{2}-\d{2}$/.test(String(out?.next_date)) ? String(out.next_date) : null,
    stage: out?.stage && stageOf(snap.config, String(out.stage), d.pipeline) && String(out.stage) !== d.stage ? String(out.stage) : null,
    tasks: Array.isArray(out?.tasks) ? out.tasks.slice(0, 3).filter((t) => t?.title).map((t) => ({ title: String(t.title).slice(0, 120), due: /^\d{4}-\d{2}-\d{2}$/.test(String(t.due)) ? String(t.due) : day(addDays(new Date(), 2)) })) : [],
  };
}

/** Without the AI: the notes as written, a next step if a line starts "Next", one follow-up task. */
export function planWithoutAi(d: Deal, notes: string): NotesPlan {
  const next = notes.split('\n').find((l) => /^\s*(next|follow.?up|action)\b/i.test(l));
  return { summary: notes.trim(), next_step: next ? next.replace(/^\s*(next( step)?|follow.?up|action)s?\s*[:-]?\s*/i, '').slice(0, 120) : d.next_step, next_date: d.next_date ?? day(addDays(new Date(), 3)), stage: null, tasks: [{ title: `Follow up: ${d.name}`, due: day(addDays(new Date(), 3)) }] };
}

export function applyPlan(d: Deal, plan: NotesPlan, picks: { stage: boolean; step: boolean; tasks: boolean[] }, kind: 'call' | 'meeting' | 'note' = 'call') {
  const s = store();
  s.batch(() => {
    logActivity({ kind, subject: kind === 'call' ? 'Call' : kind === 'meeting' ? 'Meeting' : 'Note', body: plan.summary, deal: d.id }, s.get().config.me, false);
    if (picks.stage && plan.stage) moveDeal(d.id, plan.stage, { by: 'agent:logger' });
    if (picks.step && plan.next_step && (plan.next_step !== d.next_step || plan.next_date !== d.next_date)) update('deals', d.id, { next_step: plan.next_step, next_date: plan.next_date }, { by: 'agent:logger', toast: false, note: `Next step set: ${plan.next_step}` });
    plan.tasks.forEach((t, i) => picks.tasks[i] && createTask({ title: t.title, due: t.due, deal: d.id, by_agent: 'logger' }, false));
  }, `${kind === 'call' ? 'Call' : kind === 'meeting' ? 'Meeting' : 'Note'} logged`);
}

// ── Reports, workflows, sequences, articles ─────────────────────────────

/** A question in plain words to a report the engine can run: the AI when on, the rules when not. */
export async function reportFromQuestion(question: string): Promise<{ spec: ReportSpec; by: 'ai' | 'rules' }> {
  const ctx = store().ctx();
  if (state !== 'on') return { spec: specFromQuestion(question, ctx), by: 'rules' };
  try {
    const out = await json<Partial<ReportSpec> & { status?: string; range?: string; pipeline?: string; owner?: string }>(`Turn this question about a CRM into a report spec.\nQuestion: "${question.slice(0, 300)}"\nToday is ${ctx.today}. The signed-in user is "me".\nSources, groups and fields: ${Object.entries(SOURCES).map(([k, v]) => `${k}: groups ${Object.keys(v.groups).join('/')}, fields ${Object.keys(v.fields).join('/') || 'none'}, statuses ${v.statuses.join('/')}`).join('; ')}.\nPipelines: ${ctx.config.pipelines.map((p) => `${p.id} (${p.label})`).join(', ')}.\nReply as JSON: {"title": short title, "source": one source, "measure": "count"|"sum"|"avg", "field": a field when sum or avg, "group": one group or "none", "status": a status, "range": "30d"|"90d"|"12m"|"all", "pipeline": optional id, "owner": optional "me", "chart": "number"|"bar"|"column"|"line"|"funnel"|"table"}.`);
    const spec = sanitise({ ...out, filter: { status: out.status as never, range: out.range as never, pipeline: out.pipeline, owner: out.owner }, ai: true, question }, ctx);
    return { spec, by: 'ai' };
  } catch {
    return { spec: specFromQuestion(question, ctx), by: 'rules' };
  }
}

/** One or two sentences that answer the question from the report's numbers. */
export async function answerReport(spec: ReportSpec): Promise<string> {
  const ctx = store().ctx();
  const res = run(spec, ctx);
  const plain = answerLine(spec, res, (v, u) => inUnit(v, u));
  if (state !== 'on') return plain;
  try {
    return await text(`Question: "${spec.question ?? spec.title}"\nReport (${res.scope}): total ${inUnit(res.total, res.unit)} over ${res.count} records${res.previous !== null ? `, previous period ${inUnit(res.previous, res.unit)}` : ''}.\nRows: ${res.rows.filter((r) => r.count).slice(0, 12).map((r) => `${r.full}: ${inUnit(r.value, res.unit)} (${r.count})`).join('; ')}\n\nAnswer the question in at most two plain sentences, using only these numbers. British English.`);
  } catch {
    return plain;
  }
}

const STEP_KINDS = Object.keys(STEP_LABELS) as WfStep['kind'][];
const TRIGGER_KINDS = Object.keys(TRIGGER_LABELS) as Trigger['kind'][];

/** A workflow from a sentence: the AI when on, a few rules when not. Always off until a person turns it on. */
export async function workflowFromWords(words: string): Promise<{ workflow: Workflow; by: 'ai' | 'rules' }> {
  const snap = store().get();
  const blank = (w: Partial<Workflow>): Workflow => ({ id: newId('w'), name: 'New workflow', description: words.slice(0, 200), object: 'deals', trigger: { kind: 'created' }, steps: [], on: false, created: snap.today, runs: 0, last_run: null, ai: false, ...w });
  if (state === 'on') {
    try {
      const out = await json<{ name: string; object: ObjectType; trigger: Trigger; steps: WfStep[] }>(`Design a CRM workflow from this request: "${words.slice(0, 400)}"\nObjects: contacts, companies, deals, tickets.\nTriggers: ${TRIGGER_KINDS.join(', ')} (stage_is: key = stage id; property_is: key = property id, value; no_activity/score_above/renewal_within: value = number of days or points; form_submitted: key = form id).\nStages: ${snap.config.pipelines.map((p) => p.stages.map((s) => `${s.id} (${s.label})`).join(', ')).join('; ')}. Forms: ${snap.data.forms.map((f) => `${f.id} (${f.name})`).join(', ')}. Sequences: ${snap.data.sequences.map((q) => `${q.id} (${q.name})`).join(', ')}. Team: ${snap.config.team.map((m) => `${m.id} (${m.name}, ${m.team})`).join(', ')}.\nStep kinds: ${STEP_KINDS.join(', ')}. Fields: text (for tasks, notes, emails, tickets and deals; may use {name} and {company}), prop and value (set_property, branch), days (wait; task due in), target (enrol: sequence id; assign: member id or "round_robin"; create_deal: pipeline id), yes and no (branch: lists of steps).\nReply as JSON: {"name": short, "object": ..., "trigger": {...}, "steps": [{"kind": ..., ...}]} with at most 6 steps.`);
      const steps = (out.steps ?? []).filter((s) => STEP_KINDS.includes(s.kind)).slice(0, 8).map((s) => ({ ...s, id: newId('s') }));
      if (!out.trigger || !TRIGGER_KINDS.includes(out.trigger.kind) || !steps.length) throw new Error('unusable');
      return { workflow: blank({ name: String(out.name).slice(0, 60), object: OBJECTS.includes(out.object) ? out.object : 'deals', trigger: out.trigger, steps, ai: true }), by: 'ai' };
    } catch { /* fall through to the rules */ }
  }
  const t = words.toLowerCase();
  const object: ObjectType = /ticket|support|complain/.test(t) ? 'tickets' : /lead|contact|sign.?up|form/.test(t) ? 'contacts' : /customer|renew|account/.test(t) ? 'companies' : 'deals';
  const days = Number(/(\d+)\s*day/.exec(t)?.[1] ?? 0);
  const won = snap.config.pipelines[0].stages.find((s) => s.kind === 'won');
  const trigger: Trigger = /quiet|no activity|not heard|gone cold/.test(t) ? { kind: 'no_activity', value: days || 14 }
    : /renew/.test(t) ? { kind: 'renewal_within', value: days || 90 }
    : /won|closed/.test(t) && won ? { kind: 'stage_is', key: won.id }
    : /urgent/.test(t) ? { kind: 'property_is', key: 'priority', value: 'urgent' }
    : /score/.test(t) ? { kind: 'score_above', value: Number(/score\D*(\d+)/.exec(t)?.[1] ?? 70) }
    : /form|sign.?up/.test(t) ? { kind: 'form_submitted', key: snap.data.forms[0]?.id }
    : { kind: 'created' };
  const steps: WfStep[] = [];
  if (/assign|owner|route/.test(t)) steps.push({ id: newId('s'), kind: 'assign', target: 'round_robin' });
  if (/task|remind|call/.test(t)) steps.push({ id: newId('s'), kind: 'create_task', text: /call/.test(t) ? 'Call {name}' : 'Follow up with {name}', days: 1 });
  if (/email|follow.?up|chase/.test(t)) steps.push({ id: newId('s'), kind: 'draft_email', text: 'Following up' });
  if (/sequence|nurture|enrol/.test(t) && snap.data.sequences[0]) steps.push({ id: newId('s'), kind: 'enrol', target: snap.data.sequences[0].id });
  if (/notify|alert|tell/.test(t)) steps.push({ id: newId('s'), kind: 'notify', text: 'Heads up: {name}' });
  if (/ticket/.test(t) && object !== 'tickets') steps.push({ id: newId('s'), kind: 'create_ticket', text: 'Onboarding: {name}' });
  if (!steps.length) steps.push({ id: newId('s'), kind: 'create_task', text: 'Review {name}', days: 1 });
  return { workflow: blank({ name: words.replace(/^when\s+/i, '').slice(0, 48).replace(/^./, (c) => c.toUpperCase()), object, trigger, steps }), by: 'rules' };
}

/** Steps for a sequence with this goal. */
export async function sequenceSteps(goal: string, audience: string): Promise<{ steps: SeqStep[]; by: 'ai' | 'rules' }> {
  const snap = store().get();
  const me = snap.config.team.find((m) => m.id === snap.config.me)?.name.split(' ')[0] ?? '';
  if (state === 'on') {
    try {
      const out = await json<{ steps: { kind: SeqStep['kind']; wait: number; subject: string; body: string }[] }>(`${businessBrief(snap)}\n\nWrite a sales sequence. Goal: ${goal}. Audience: ${audience}. Four or five steps over about three weeks, mixing emails with a call or LinkedIn step. Emails under 90 words, each with a new angle, plain text, using {first} for the person's first name and signed "${me}". ${RULES}\nReply as JSON: {"steps": [{"kind": "email"|"call"|"linkedin"|"task", "wait": days after the step before, "subject": short, "body": text}]}`, 'default');
      const steps = (out.steps ?? []).slice(0, 7).map((s) => ({ id: newId('q'), kind: (['email', 'call', 'linkedin', 'task'] as const).includes(s.kind) ? s.kind : 'email', wait: Math.max(0, Math.min(30, Number(s.wait) || 0)), subject: String(s.subject ?? '').slice(0, 120), body: String(s.body ?? '').slice(0, 2000), auto: s.kind === 'email' }));
      if (steps.length) return { steps, by: 'ai' };
    } catch { /* the template below */ }
  }
  const product = snap.config.products[0]?.name ?? 'what we do';
  return {
    by: 'rules',
    steps: [
      { id: newId('q'), kind: 'email', wait: 0, subject: `${goal}`, body: `Hi {first},\n\nI work with ${audience || 'teams like yours'} at ${snap.ws.profile.name}. ${product} is usually where people start. Worth a short call to see if it fits?\n\n${me}`, auto: true },
      { id: newId('q'), kind: 'call', wait: 3, subject: 'Call: a quick hello', body: 'Introduce yourself, ask what prompted them to look, and offer a time.', auto: false },
      { id: newId('q'), kind: 'email', wait: 4, subject: 'One idea for you', body: `Hi {first},\n\nOne thing that helps teams like yours most is getting the basics right first. Happy to share how others did it.\n\n${me}`, auto: true },
      { id: newId('q'), kind: 'linkedin', wait: 5, subject: 'Connect on LinkedIn', body: 'A short note that refers to their business, not a pitch.', auto: false },
      { id: newId('q'), kind: 'email', wait: 7, subject: 'Close the loop?', body: `Hi {first},\n\nI will stop here so I am not cluttering your inbox. If now is not the time, just say and I will check back in a few months.\n\n${me}`, auto: true },
    ],
  };
}

/** A help article drafted from tickets that keep asking the same thing. */
export async function articleFromTickets(category: string): Promise<{ title: string; body: string; by: 'ai' | 'rules' }> {
  const snap = store().get();
  const tickets = snap.data.tickets.filter((t) => t.category === category).slice(0, 6);
  if (state === 'on' && tickets.length) {
    try {
      const out = await json<{ title: string; body: string }>(`${businessBrief(snap)}\n\nThese support tickets keep asking about "${category}":\n${tickets.map((t) => `- ${t.subject}: ${t.messages[0]?.body.slice(0, 300)}`).join('\n')}\n\nWrite a help-centre article that answers them: a clear title and a body of short steps or paragraphs, under 220 words, plain text. Quote a policy only if it is in the business information. ${RULES} Reply as JSON: {"title": "...", "body": "..."}`, 'default');
      if (out?.title && out?.body) return { title: String(out.title).slice(0, 100), body: String(out.body).slice(0, 4000), by: 'ai' };
    } catch { /* the template below */ }
  }
  return { title: `${category}: what to do`, body: `Most questions about ${category.toLowerCase()} come down to a few steps:\n\n1. Check the basics first.\n2. Note what you tried and any error message.\n3. Contact support with those details and we will pick it up within our service hours (${snap.config.service.hours}).\n\n(A starting draft from recent tickets: edit it before you publish.)`, by: 'rules' };
}

/** The forecaster's week in a short paragraph: the AI's words over the same numbers. */
export async function forecastCommentary(onText?: (whole: string) => void): Promise<string> {
  const ctx = store().ctx();
  const lines = forecastStory(ctx);
  if (state !== 'on') return lines.join(' ');
  try {
    const f = forecast(ctx, { pipeline: ctx.config.pipelines[0].id });
    return await text(`You are the forecaster agent. Numbers for ${f.quarter.label}: ${JSON.stringify(f)}.\nFindings: ${lines.join(' ')}\nWrite a three-sentence forecast note for the head of sales: where we will land, the one risk that matters most, and the one action to take this week. Use only these numbers. British English.`, { onText });
  } catch {
    return lines.join(' ');
  }
}

/** A brief for a meeting: the prep agent's rules, then the AI's wording when it is on. */
export async function meetingPrep(meetingId: string, onText?: (whole: string) => void): Promise<{ text: string; by: 'ai' | 'rules' }> {
  const ctx = store().ctx();
  const b = meetingBrief(meetingId, ctx);
  const plain = [`Who: ${b.who.join('; ') || 'not recorded'}`, ...b.context.map((x) => `• ${x}`), 'Ask:', ...b.ask.map((x) => `• ${x}`)].join('\n');
  if (state !== 'on') return { text: plain, by: 'rules' };
  try {
    const out = await text(`${businessBrief(store().get())}\n\nMeeting prep notes:\n${plain}\n\nTurn these into a crisp brief for the rep: two lines of context, then three questions to ask and one thing to avoid. Plain text with short bullets, no headings. ${RULES}`, { onText });
    return { text: out, by: 'ai' };
  } catch {
    return { text: plain, by: 'rules' };
  }
}

/** The rules-only answers the Copilot gives when the AI is off. */
export function offlineAnswer(q: string): string {
  const snap = store().get();
  const ctx = store().ctx();
  const t = q.toLowerCase();
  if (/quiet|stale|gone cold|chase|follow/.test(t)) {
    const rows = snap.data.deals.filter((d) => isOpen(snap.config, d)).map((d) => ({ d, days: daysQuiet(ctx, 'deal', d.id, d.created) })).filter((x) => x.days >= snap.config.agents.chaser.quiet_days).sort((a, b) => b.days - a.days);
    return rows.length ? `${rows.length} gone quiet:\n${rows.slice(0, 6).map((x) => `• ${x.d.name}: ${x.days} days, ${money(x.d.value)}`).join('\n')}\nThe chaser agent has drafts for them in Approvals.` : `Nothing has gone quiet: every open deal has activity in the last ${snap.config.agents.chaser.quiet_days} days.`;
  }
  if (/forecast|quarter|target|commit|land/.test(t)) return forecastStory(ctx).join('\n');
  if (/task|todo|to do|overdue/.test(t)) {
    const due = snap.data.tasks.filter((x) => !x.done && x.owner === snap.config.me && x.due <= snap.today);
    return due.length ? `${due.length} task${due.length === 1 ? '' : 's'} due or overdue:\n${due.slice(0, 8).map((x) => `• ${x.title} (${x.due < snap.today ? 'overdue' : 'today'})`).join('\n')}` : 'No tasks due today.';
  }
  if (/how many|how much|total|average|by (month|week|owner|stage|source)|report|chart/.test(t)) {
    const spec = specFromQuestion(q, ctx);
    const res = run(spec, ctx);
    return `${answerLine(spec, res, (v, u) => inUnit(v, u))}\n(Answered by the report rules: ${res.scope}.)`;
  }
  if (/ticket|support|sla|breach/.test(t)) {
    const open = snap.data.tickets.filter((x) => ticketOpen(snap.config, x));
    const urgent = open.filter((x) => x.priority === 'urgent' || x.priority === 'high');
    return `${open.length} open tickets, ${urgent.length} high or urgent:\n${urgent.slice(0, 6).map((x) => `• #${x.number} ${x.subject}`).join('\n')}`;
  }
  const b = briefing(ctx, snap.config.me);
  return `Here is what needs you today:\n${b.map((x) => `• ${x.deal.name}: ${x.why}`).join('\n')}\n\nThe AI is not connected in this view, so I answer from the CRM's rules: ask about quiet deals, the forecast, your tasks, tickets, or a number ("how much did we win by month").`;
}

// ── Quotes ──────────────────────────────────────────────────────────────

/** The short email that goes with a quote: the AI's when it is on, else a template. */
export async function coverNote(q: Quote, total: number): Promise<{ text: string; by: 'ai' | 'rules' }> {
  const snap = store().get();
  const contact = byId(snap.data.contacts, q.contact);
  const owner = snap.config.team.find((m) => m.id === q.owner)?.name.split(' ')[0] ?? 'Sam';
  const payment = snap.ws.profile.policies.find((p) => p.kind === 'payment' || p.kind === 'terms');
  const plain = [`Hi ${contact?.first ?? 'there'},`, '', `As promised, here is our quote for ${q.title}: ${money(total)} including VAT, valid until ${q.expires}.`, payment ? `Our ${payment.title.toLowerCase()} are on our website${payment.url ? ` (${payment.url})` : ''}.` : '', 'If anything needs changing, reply and I will turn it round the same day.', '', owner].filter((l, i, a) => l || a[i - 1] !== '').join('\n');
  if (state !== 'on') return { text: plain, by: 'rules' };
  try {
    const out = await text(`${businessBrief(snap)}\n\nQuote ${q.number} for ${q.title}, ${money(total)} including VAT, valid until ${q.expires}, to ${contact ? `${contact.first} ${contact.last}, ${contact.title}` : 'the customer'}. Lines: ${q.items.map((i) => `${i.qty} x ${snap.config.products.find((p) => p.id === i.product)?.name ?? 'item'}`).join(', ')}.\n\nWrite the short covering email from ${owner}: under 80 words, plain text, one line on why this fits them, the total and the expiry, one clear next step. Mention a policy only if the business information has it. Sign off "${owner}". ${RULES}`);
    return { text: out.trim() || plain, by: 'ai' };
  } catch {
    return { text: plain, by: 'rules' };
  }
}

// ── Campaigns ───────────────────────────────────────────────────────────

/** A one-page campaign brief from the website's own offer: the AI's when on, a template when not. */
export async function campaignBrief(c: { name: string; goal: string; audience: string; channels: string[] }, onText?: (whole: string) => void): Promise<{ text: string; by: 'ai' | 'rules' }> {
  const snap = store().get();
  const offer = snap.config.products.slice(0, 2).map((p) => p.name).join(' and ') || 'what you do';
  const plain = [
    `Goal: ${c.goal}.`,
    `Who: ${c.audience || snap.ws.profile.audience || 'your best-fit customers'}.`,
    `Message: lead with ${offer}${snap.ws.profile.tagline ? `, in the words your website uses ("${snap.ws.profile.tagline}")` : ''}.`,
    `Channels: ${c.channels.join(', ') || 'email'}; one call to action, the same on each.`,
    'Measure: contacts reached, replies, meetings booked, and the pipeline it creates (this CRM tracks it by campaign).',
  ].join('\n');
  if (state !== 'on') return { text: plain, by: 'rules' };
  try {
    const out = await text(`${businessBrief(snap)}\n\nWrite a one-page brief for the campaign "${c.name}". Goal: ${c.goal}. Audience: ${c.audience}. Channels: ${c.channels.join(', ')}.\nShort sections with bold-free plain headings: the one message, three subject lines or hooks, what to send on each channel, and how to measure it. Use only products and claims in the business information. Under 220 words. ${RULES}`, { onText, tier: 'default' });
    return { text: out.trim() || plain, by: 'ai' };
  } catch {
    return { text: plain, by: 'rules' };
  }
}

// ── Lists from words ────────────────────────────────────────────────────

/** What the list builder tells the AI about a field it may filter on. */
export interface FieldBrief { id: string; label: string; type: string; options?: { value: string; label: string }[] }

const OPS_BY_TYPE = (type: string): Filter['op'][] => type === 'date' ? ['next_days', 'last_days', 'older_days', 'empty', 'not_empty']
  : ['number', 'currency', 'percent', 'computed'].includes(type) ? ['gt', 'lt', 'is', 'empty', 'not_empty']
  : ['select', 'owner', 'multi', 'checkbox'].includes(type) ? ['is', 'is_not', 'empty', 'not_empty'] : ['contains', 'is', 'is_not', 'empty', 'not_empty'];

const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const amount = (m: RegExpMatchArray | null): number | null => {
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, ''));
  return Number.isFinite(n) ? n * (/k/i.test(m[2] ?? '') ? 1000 : /m/i.test(m[2] ?? '') ? 1_000_000 : 1) : null;
};

/** A reason in the middle of a sentence: "nothing logged", but "NPS 7", not "nps 7". */
function lower(label: string): string {
  return /^[A-Z]{2}/.test(label) ? label : label.charAt(0).toLowerCase() + label.slice(1);
}

/** "Customers in healthcare with over 50 staff, quiet for 60 days" as filters, by pattern. */
export function filtersByRule(words: string, fields: FieldBrief[], team: { id: string; name: string }[]): Filter[] {
  const t = ` ${words.toLowerCase()} `;
  const out: Filter[] = [];
  const has = (id: string) => fields.some((f) => f.id === id);
  const put = (f: Filter) => { if (has(f.prop) && !out.some((x) => x.prop === f.prop && x.op === f.op)) out.push(f); };
  for (const f of fields) {
    if (!f.options || f.type === 'owner' || ['company', 'contact'].includes(f.id)) continue;
    for (const o of f.options) {
      const l = o.label.toLowerCase();
      if (l.length < 3) continue;
      const re = new RegExp(`[^a-z](not |no |non-)?${esc(l)}s?[^a-z]`);
      const m = t.match(re);
      if (m && !/score/.test(t.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 7))) put({ prop: f.id, op: m[1] ? 'is_not' : 'is', value: o.value });
    }
  }
  if (/\b(my|mine)\b/.test(t)) put({ prop: 'owner', op: 'is', value: '__me' });
  for (const m of team) if (new RegExp(`\\b(owned by|owner is|for|belonging to) ${esc(m.name.split(' ')[0].toLowerCase())}\\b`).test(t)) put({ prop: 'owner', op: 'is', value: m.id });
  if (/\b(no owner|unassigned|nobody owns)\b/.test(t)) put({ prop: 'owner', op: 'empty' });
  const staff = amount(t.match(/(?:over|more than|at least|above)\s+(\d[\d,]*)\s*(k)?\s*(?:staff|employees|people)/));
  if (staff !== null) put({ prop: 'staff', op: 'gt', value: staff });
  const fewer = amount(t.match(/(?:under|fewer than|less than|below)\s+(\d[\d,]*)\s*(k)?\s*(?:staff|employees|people)/));
  if (fewer !== null) put({ prop: 'staff', op: 'lt', value: fewer });
  const worth = amount(t.match(/(?:over|more than|above|worth over|bigger than)\s+£?\s?(\d[\d,.]*)\s*(k|m)?\b(?!\s*(?:staff|employees|people|days))/));
  if (worth !== null) put({ prop: has('value') ? 'value' : 'arr', op: 'gt', value: worth });
  const score = amount(t.match(/score (?:over|above|of more than|more than|at least)\s+(\d+)()/));
  if (score !== null) put({ prop: 'score', op: 'gt', value: score });
  if (/\b(hot)\b/.test(t) && has('score')) put({ prop: 'score', op: 'gt', value: 69 });
  const quiet = t.match(/(?:quiet|no activity|not touched|nothing logged|no contact)\D{0,20}(\d+)\s*days/);
  if (quiet) put({ prop: 'last_activity', op: 'older_days', value: Number(quiet[1]) });
  const fresh = t.match(/(?:created|added|new) (?:in the )?(?:last|past) (\d+) days/) ?? (/\bnew this week\b/.test(t) ? ['', '7'] : null) ?? (/\bnew this month\b/.test(t) ? ['', '30'] : null);
  if (fresh) put({ prop: 'created', op: 'last_days', value: Number(fresh[1]) });
  const closing = t.match(/clos\w* (?:in|within) (?:the next )?(\d+) days/) ?? (/clos\w* this month/.test(t) ? ['', '30'] : null);
  if (closing) put({ prop: 'close', op: 'next_days', value: Number(closing[1]) });
  const renewing = t.match(/renew\w* (?:in|within) (?:the next )?(\d+) days/) ?? (/renew\w* this quarter/.test(t) ? ['', '90'] : null);
  if (renewing) put({ prop: 'renewal', op: 'next_days', value: Number(renewing[1]) });
  if (/\bat risk\b/.test(t)) put({ prop: 'health', op: has('health') && fields.find((f) => f.id === 'health')?.type === 'select' ? 'is' : 'lt', value: fields.find((f) => f.id === 'health')?.type === 'select' ? 'risk' : 45 });
  if (/\bno email\b|\bmissing email\b/.test(t)) put({ prop: 'email', op: 'empty' });
  if (/\b(opted in|agreed to marketing|can email)\b/.test(t)) put({ prop: 'opt_in', op: 'is', value: true });
  return out;
}

/** The same with the AI when it is on: any wording, checked against the fields before use. */
export async function filtersFromWords(words: string, fields: FieldBrief[], team: { id: string; name: string }[]): Promise<{ filters: Filter[]; by: 'ai' | 'rules' }> {
  const rules = filtersByRule(words, fields, team);
  if (state !== 'on') return { filters: rules, by: 'rules' };
  try {
    const brief = fields.map((f) => `${f.id} (${f.type}${f.options ? `: ${f.options.slice(0, 30).map((o) => o.value).join(' | ')}` : ''}) ops ${OPS_BY_TYPE(f.type).join('/')}`).join('\n');
    const out = await json<{ filters: Filter[] }>(`Turn this description of a CRM list into filters. Use only these fields, their option values exactly, and their ops. Dates: next_days, last_days and older_days take a number of days. The signed-in person is "__me". Team: ${team.map((m) => `${m.name} = ${m.id}`).join(', ')}.\n\nFields:\n${brief}\n\nDescription: "${words.slice(0, 300)}"\n\nReply as JSON: {"filters": [{"prop": "...", "op": "...", "value": ...}]}`);
    const ok = (out?.filters ?? []).filter((f) => {
      const field = fields.find((x) => x.id === f.prop);
      if (!field || !OPS_BY_TYPE(field.type).includes(f.op)) return false;
      if (f.op === 'empty' || f.op === 'not_empty') return true;
      if (field.options && field.type !== 'owner' && !field.options.some((o) => o.value === String(f.value))) return false;
      return f.value !== undefined && f.value !== null && f.value !== '';
    }).slice(0, 8);
    return ok.length ? { filters: ok, by: 'ai' } : { filters: rules, by: 'rules' };
  } catch {
    return { filters: rules, by: 'rules' };
  }
}

// ── Reading people from pasted text ─────────────────────────────────────

export interface PersonGuess { first: string; last: string; title: string; email: string; phone: string; company: string }

const ROLE = /(director|manager|head|lead|officer|owner|founder|partner|chief|ceo|cfo|cto|coo|engineer|consultant|administrator|coordinator|executive|assistant|specialist|analyst|accountant|recruiter|designer|controller|principal)/i;
const ORG = /(ltd|limited|llp|plc|group|partners|& co|associates|solutions|services|consulting|agency|studio|holdings|trust|council|school|clinic)/i;

/** An email signature or a few lines about someone, split into fields by pattern. */
export function personByRule(t: string): PersonGuess {
  const email = t.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/)?.[0] ?? '';
  const phone = t.match(/(\+44\s?\(?0?\)?\s?|0)\d[\d\s]{8,12}\d/)?.[0]?.replace(/\s+/g, ' ').trim() ?? '';
  const lines = t.split(/\n|\||·/).map((l) => l.replace(/^[-–—•*\s]+/, '').trim()).filter((l) => l && !l.includes('@') && !/\d{5,}/.test(l.replace(/\s/g, '')) && !/^(m|t|tel|mob|mobile|e|w|www)[:.]/i.test(l));
  const nameLine = lines.find((l) => /^[A-Z][a-z'’-]+(\s+[A-Z][a-z'’-]+){1,2}$/.test(l)) ?? '';
  const [first = '', ...rest] = nameLine.split(/\s+/);
  const title = lines.find((l) => l !== nameLine && ROLE.test(l) && l.length < 60) ?? '';
  let company = lines.find((l) => l !== nameLine && l !== title && ORG.test(l) && l.length < 60) ?? '';
  if (!company && email) {
    const domain = email.split('@')[1].split('.')[0];
    if (!/gmail|outlook|hotmail|yahoo|icloud|btinternet|example/.test(domain)) company = domain.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }
  return { first, last: rest.join(' '), title, email, phone, company };
}

/** The same with the AI when it is on: it copes with any layout. */
export async function personFromText(t: string): Promise<{ guess: PersonGuess; by: 'ai' | 'rules' }> {
  const rules = personByRule(t);
  if (state !== 'on') return { guess: rules, by: 'rules' };
  try {
    const out = await json<Partial<PersonGuess>>(`Pull the person's details out of this text (an email signature, a note or a LinkedIn snippet). Use only what is written; leave a field "" when it is not there.\n\n${t.slice(0, 2000)}\n\nReply as JSON: {"first": "", "last": "", "title": "", "email": "", "phone": "", "company": ""}`);
    const pick = (k: keyof PersonGuess) => String(out?.[k] ?? '').slice(0, 120) || rules[k];
    return { guess: { first: pick('first'), last: pick('last'), title: pick('title'), email: pick('email'), phone: pick('phone'), company: pick('company') }, by: 'ai' };
  } catch {
    return { guess: rules, by: 'rules' };
  }
}

export type { Contact };
