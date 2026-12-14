// The CRM's agents, the part that works without a model. They read the
// records every time something changes and propose work, which waits in
// Approvals until a person says yes, or, for an agent set to act on its own,
// is applied straight away when it is low-risk (dates, next steps, owners,
// categories). Emails and replies always wait for a person. The AI
// (web/src/ai.ts) rewrites their drafts in the business's own voice when it
// is available; when it is not, these templates stand, and say so.
//
//   chaser      open deals with nothing logged for N days: a follow-up email
//   hygiene     close dates in the past, deals stuck in a stage, no next step
//   qualifier   new leads: an owner, a lifecycle stage from the score, a first reply
//   triage      tickets: a category, a priority, an owner and a reply from the help articles
//   renewals    customers due to renew: a renewal deal; unhealthy ones: a check-in
//   steward     duplicates to merge, missing owners
//   coach       big deals with one contact, a rival and no decision maker, no quote
//   logger      meetings that happened but were never written up
//   prep        briefs for today's meetings (shown on the meeting, no approvals)
//   forecaster  the week's forecast in words (shown on Home and Forecast)

import { bestArticle, classify, companyHealth, daysQuiet, dealHealth, duplicates, lastTouch, leadScore, policyFor, slaState, triageTicket, winScore, type Ctx } from './insights.ts';
import { DEAL_TYPES, dealStage, firstOpen, forecastOf, isOpen, isWon, isLost, stageOf, ticketOpen } from './objects.ts';
import { addDays, currentQuarter, day, daysBetween, weekday } from './random.ts';
import type { AgentName, AgentSettings, Approval, Company, Contact, Conversation, Data, Deal, Ticket } from './types.ts';

export type { Ctx };
export { dealHealth, lastTouch, stageOf, isOpen, currentQuarter };

export const AGENTS: { id: keyof AgentSettings; name: string; does: string; acts: string }[] = [
  { id: 'chaser', name: 'Follow-up writer', does: 'Spots deals gone quiet and drafts a follow-up with a fresh angle, never "just checking in".', acts: 'Drafts only: emails always wait for you.' },
  { id: 'hygiene', name: 'Pipeline keeper', does: 'Moves close dates that have passed, flags deals stuck in a stage and sets missing next steps.', acts: 'Can update dates and next steps on its own.' },
  { id: 'qualifier', name: 'Lead qualifier', does: 'Scores new leads, gives each an owner, marks the hot ones sales-qualified and drafts the first reply.', acts: 'Can assign owners and lifecycle stages on its own.' },
  { id: 'triage', name: 'Service triage', does: 'Sorts new tickets by category and priority, routes them and drafts replies from your help articles and policies.', acts: 'Can categorise and route on its own; replies wait for you.' },
  { id: 'renewals', name: 'Renewals watcher', does: 'Opens a renewal deal ahead of each renewal date and flags customers whose health is slipping.', acts: 'Can open renewal deals on its own.' },
  { id: 'steward', name: 'Data steward', does: 'Finds duplicate contacts to merge and records with no owner.', acts: 'Can fill in owners on its own; merges wait for you.' },
  { id: 'coach', name: 'Deal coach', does: 'Reads each big deal like a sales manager: one contact, a rival with no decision maker, no quote yet.', acts: 'Suggests tasks for the deal owner.' },
  { id: 'logger', name: 'Meeting logger', does: 'Logs calls from the calendar and asks you to write up meetings that happened with no notes.', acts: 'Can add write-up tasks on its own.' },
  { id: 'prep', name: 'Meeting prep', does: 'Writes a one-page brief before each meeting: who is coming, where the deal stands, what to ask.', acts: 'Briefs appear on the meeting.' },
  { id: 'forecaster', name: 'Forecast analyst', does: 'Reads the pipeline each week and writes what moved, what slipped and what is at risk.', acts: 'Writes the summary on Home and Forecast.' },
];

export const AGENT_NAMES: Record<string, string> = Object.fromEntries([...AGENTS.map((a) => [a.id, a.name]), ['copilot', 'Copilot'], ['workflow', 'Workflow']]);

export function fmtDay(s: string): string {
  const d = new Date(`${s.slice(0, 10)}T12:00`);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export const contactName = (c: Contact | undefined | null) => (c ? `${c.first} ${c.last}` : '');
export const companyOf = (data: Data, id: string | null | undefined): Company | undefined => (id ? data.companies.find((c) => c.id === id) : undefined);
const memberFirst = (ctx: Ctx, id: string | null | undefined) => (ctx.config.team.find((m) => m.id === id) ?? ctx.config.team[0]).name.split(' ')[0];
const money = (n: number) => `£${Math.round(n).toLocaleString('en-GB')}`;
/** "Proposal" to "proposal" mid-sentence, but "IT audit" and "SLA" stay as they are. */
export const lowerFirst = (s: string) => (!s || /^[A-Z]{2}/.test(s) ? s : s[0].toLowerCase() + s.slice(1));

// ── Priorities, briefing and forecast ───────────────────────────────────

/** What a deal is worth today: its value weighted by its win score, more if it closes soon or is at risk. */
export function priority(d: Deal, ctx: Ctx): number {
  const p = winScore(d, ctx).score / 100;
  const toClose = daysBetween(ctx.today, d.close);
  const urgency = toClose < 0 ? 1.3 : toClose <= 14 ? 1.5 : toClose <= 45 ? 1.1 : 0.8;
  return d.value * p * urgency * (dealHealth(d, ctx).health === 'risk' ? 1.2 : 1);
}

export function briefing(ctx: Ctx, owner?: string, n = 3): { deal: Deal; why: string }[] {
  return ctx.data.deals
    .filter((d) => isOpen(ctx.config, d) && (!owner || d.owner === owner))
    .map((d) => ({ d, score: priority(d, ctx) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map(({ d }) => {
      const { reasons } = dealHealth(d, ctx);
      const toClose = daysBetween(ctx.today, d.close);
      const why = reasons[0] ?? (toClose <= 14 ? `Closes in ${toClose} day${toClose === 1 ? '' : 's'}` : d.next_step ? `Next: ${d.next_step}${d.next_date ? `, ${fmtDay(d.next_date)}` : ''}` : 'Agree a next step');
      return { deal: d, why };
    });
}

export interface ForecastSummary {
  open: number;
  weighted: number;
  commit: number;
  best_case: number;
  pipeline: number;
  wonThisMonth: number;
  wonQuarter: number;
  wonLast90: number;
  count: number;
  winRate: number;
  quarter: { start: string; end: string; label: string };
  target: number;
}

export function forecast(ctx: Ctx, opts: { pipeline?: string; owner?: string } = {}): ForecastSummary {
  const month = ctx.today.slice(0, 7);
  const quarter = currentQuarter(ctx.today, ctx.config.fiscal_start);
  const q0 = day(addDays(ctx.today, -90));
  const year0 = day(addDays(ctx.today, -365));
  const out: ForecastSummary = { open: 0, weighted: 0, commit: 0, best_case: 0, pipeline: 0, wonThisMonth: 0, wonQuarter: 0, wonLast90: 0, count: 0, winRate: 0, quarter, target: 0 };
  let won = 0;
  let lost = 0;
  for (const d of ctx.data.deals) {
    if (opts.pipeline && d.pipeline !== opts.pipeline) continue;
    if (opts.owner && d.owner !== opts.owner) continue;
    const s = dealStage(ctx.config, d);
    if (!s) continue;
    if (s.kind === 'open') {
      out.open += d.value;
      out.weighted += (d.value * s.probability) / 100;
      out.count++;
      const f = forecastOf(ctx.config, d);
      if (d.close <= quarter.end) {
        if (f === 'commit') out.commit += d.value;
        else if (f === 'best_case') out.best_case += d.value;
        else if (f === 'pipeline') out.pipeline += d.value;
      }
    } else if (s.kind === 'won') {
      if (d.close.slice(0, 7) === month) out.wonThisMonth += d.value;
      if (d.close >= quarter.start && d.close <= quarter.end) out.wonQuarter += d.value;
      if (d.close >= q0) out.wonLast90 += d.value;
      if (d.close >= year0) won++;
    } else if (d.close >= year0) lost++;
  }
  out.weighted = Math.round(out.weighted);
  out.winRate = won + lost ? Math.round((won / (won + lost)) * 100) : 0;
  out.target = ctx.config.team.filter((m) => !opts.owner || m.id === opts.owner).reduce((n, m) => n + (m.quota || 0), 0);
  return out;
}

/** The forecaster's weekly summary, in words, from the numbers. */
export function forecastStory(ctx: Ctx): string[] {
  const f = forecast(ctx, { pipeline: ctx.config.pipelines[0].id });
  const lines: string[] = [];
  const pct = f.target ? Math.round((f.wonQuarter / f.target) * 100) : 0;
  lines.push(`${f.quarter.label}: ${money(f.wonQuarter)} won${f.target ? ` of a ${money(f.target)} target (${pct}%)` : ''}. Commit ${money(f.commit)}, best case ${money(f.best_case)} more.`);
  const gap = f.target - f.wonQuarter - f.commit;
  if (f.target) lines.push(gap > 0 ? `Commit leaves ${money(gap)} to find: ${f.best_case >= gap ? 'best case covers it if half of it lands' : 'best case alone does not cover it'}.` : 'Won plus commit already beats the target.');
  const risky = ctx.data.deals.filter((d) => isOpen(ctx.config, d) && d.close <= f.quarter.end && dealHealth(d, ctx).health === 'risk').sort((a, b) => b.value - a.value);
  if (risky.length) lines.push(`At risk this quarter: ${risky.slice(0, 3).map((d) => `${d.name} (${money(d.value)}, ${lowerFirst(dealHealth(d, ctx).reasons[0])})`).join('; ')}.`);
  const slipped = ctx.data.deals.filter((d) => isOpen(ctx.config, d) && d.close < ctx.today);
  if (slipped.length) lines.push(`${slipped.length} deal${slipped.length === 1 ? ' has' : 's have'} a close date in the past and need${slipped.length === 1 ? 's' : ''} a new one.`);
  lines.push(`Win rate over the last twelve months: ${f.winRate}%.`);
  return lines;
}

// ── Drafts ──────────────────────────────────────────────────────────────

interface DraftParts {
  first: string;
  company: string;
  sector: string;
  topic: string;
  offer: string | null;
  nextStep: string;
  slot: string;
}

const ANGLES = [
  (p: DraftParts) => `When we spoke you mentioned ${p.topic}. ${p.offer ? `${p.offer} is usually where teams like yours start, ` : ''}and I can show you what that looks like for ${p.company} in twenty minutes.`,
  (p: DraftParts) => `One thing that comes up a lot with ${lowerFirst(p.sector)} firms at this point: the decision stalls because nobody owns the next step. Would it help if I put together a one-page summary you can share internally?`,
  (p: DraftParts) => `I've pencilled in a few times for ${lowerFirst(p.nextStep) || 'a short call'} next week. Is ${p.slot} any good, or is there a better time?`,
];

function slotFrom(today: string, n: number): string {
  const d = weekday(addDays(today, 2 + n));
  return `${d.toLocaleDateString('en-GB', { weekday: 'long' })} at ${n % 2 ? '2pm' : '10am'}`;
}


/** A follow-up with a new angle, never "just checking in". */
export function draftFollowUp(d: Deal, ctx: Ctx, angle = 0): { to: string; subject: string; body: string } {
  const contact = ctx.data.contacts.find((c) => c.id === d.contact);
  const company = ctx.data.companies.find((c) => c.id === d.company);
  const product = ctx.config.products.find((p) => p.id === d.items[0]?.product);
  const lastCall = [...ctx.data.activities].reverse().find((a) => a.deal === d.id && (a.kind === 'call' || a.kind === 'meeting' || a.kind === 'note'));
  const topic = lastCall ? lowerFirst(lastCall.body.split(/[.;]/)[0]).slice(0, 120) : 'where things stand';
  const parts: DraftParts = { first: contact?.first ?? 'there', company: company?.name ?? 'your team', sector: company?.sector ?? 'B2B', topic, offer: product?.name ?? null, nextStep: d.next_step, slot: slotFrom(ctx.today, angle) };
  const body = [`Hi ${parts.first},`, '', ANGLES[angle % ANGLES.length](parts), '', 'Best,', memberFirst(ctx, d.owner), ctx.profile?.name ?? ''].join('\n').trim();
  return { to: contact?.email ?? '', subject: d.next_step ? `${d.next_step}: ${parts.company}` : `${parts.company}: next step`, body };
}

/** A reply to a ticket or a message, built from the matching help article or website policy. */
export function draftReply(text: string, ctx: Ctx, to: { first: string; owner: string | null }, sla?: number): { body: string; source: string | null } {
  const article = bestArticle(text, ctx.data.articles);
  const policy = policyFor(text, ctx.profile);
  const sign = `${memberFirst(ctx, to.owner)}\n${ctx.profile?.name ?? ''}`.trim();
  let middle: string;
  let source: string | null = null;
  if (policy?.summary) {
    middle = `Our ${lowerFirst(policy.title)} covers this: ${policy.summary.replace(/\.?$/, '.')}${policy.url ? ` The full policy is here: ${policy.url}` : ''}`;
    source = `Your website: ${policy.title}`;
  } else if (article) {
    middle = `${article.body.split(/(?<=\.)\s/).slice(0, 2).join(' ')}${article.status === 'published' ? ` There is more in our help article "${article.title}".` : ''}`;
    source = `Help article: ${article.title}`;
  } else if (policy) {
    middle = `Our ${lowerFirst(policy.title)} has the details${policy.url ? `: ${policy.url}` : ''}. If anything in it is unclear, reply here and I will explain.`;
    source = `Your website: ${policy.title}`;
  } else {
    middle = `I'm looking into this now and will come back to you${sla ? ` within ${sla} hour${sla === 1 ? '' : 's'}` : ' today'}.`;
  }
  return { body: `Hi ${to.first},\n\nThanks for getting in touch. ${middle}\n\n${sign}`, source };
}

// ── The agents' run ─────────────────────────────────────────────────────

function proposal(ctx: Ctx, a: Omit<Approval, 'created' | 'status' | 'object' | 'record' | 'deal' | 'contact'> & Partial<Pick<Approval, 'object' | 'record' | 'deal' | 'contact'>>): Approval {
  return { object: null, record: null, deal: null, contact: null, ...a, created: `${ctx.today}T08:00`, status: 'pending' };
}

export function roundRobin(ctx: Ctx, seed: string): string {
  const sales = ctx.config.team.filter((m) => m.team === 'Sales');
  const pool = sales.length ? sales : ctx.config.team;
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  // The person with the fewest open new leads first, then by the record's id, so it spreads evenly.
  const load = (id: string) => ctx.data.contacts.filter((c) => c.owner === id && (c.lifecycle === 'lead' || c.lifecycle === 'mql')).length;
  return [...pool].sort((a, b) => load(a.id) - load(b.id) || ((h + a.id.charCodeAt(1)) % 7) - ((h + b.id.charCodeAt(1)) % 7))[0].id;
}

/**
 * Proposals the agents would make now. Ids are stable per record and reason,
 * so a proposal someone approved or dismissed is never made again.
 */
export function runAgents(ctx: Ctx): Approval[] {
  const out: Approval[] = [];
  const known = new Set(ctx.data.approvals.map((a) => a.id));
  const add = (a: Approval) => !known.has(a.id) && out.push(a);
  const { agents } = ctx.config;
  const main = ctx.config.pipelines[0];

  // The coach speaks up on the biggest deals only: a long list of advice is one nobody reads.
  const coaching: { value: number; a: Approval }[] = [];
  const coach = (d: Deal, a: Approval) => coaching.push({ value: d.value, a });
  for (const d of ctx.data.deals) {
    if (!isOpen(ctx.config, d)) continue;
    const company = companyOf(ctx.data, d.company);
    const name = company?.name ?? d.name;
    const touch = lastTouch(ctx, 'deal', d.id);
    const quiet = daysQuiet(ctx, 'deal', d.id, d.created);
    if (agents.chaser.on && quiet >= agents.chaser.quiet_days) {
      const draft = draftFollowUp(d, ctx, Number(d.id.replace(/\D/g, '')) % 3);
      add(proposal(ctx, { id: `ap-chase-${d.id}-${touch?.slice(0, 10) ?? 'none'}`, agent: 'chaser', kind: 'send_email', deal: d.id, contact: d.contact || null, object: 'deals', record: d.id, title: `Follow up with ${name}`, why: `Nothing logged for ${quiet} days`, payload: draft, risk: 'high' }));
    }
    if (agents.hygiene.on && d.close < ctx.today) {
      const to = day(weekday(addDays(ctx.today, 21)));
      add(proposal(ctx, { id: `ap-close-${d.id}-${d.close}`, agent: 'hygiene', kind: 'update', object: 'deals', record: d.id, deal: d.id, title: `Move ${name}'s close date to ${fmtDay(to)}`, why: `The close date (${fmtDay(d.close)}) has passed and the deal is still open`, payload: { patch: { close: to } }, risk: 'low' }));
    }
    const inStage = daysBetween(d.stage_since, ctx.today);
    if (agents.hygiene.on && inStage >= agents.hygiene.stuck_days) {
      add(proposal(ctx, { id: `ap-stuck-${d.id}-${d.stage}`, agent: 'hygiene', kind: 'create_task', deal: d.id, contact: d.contact || null, title: `Review ${name}: ${inStage} days in ${dealStage(ctx.config, d)?.label}`, why: 'Deals this long in one stage close less often. Agree a date to move it on, or close it.', payload: { title: `Decide the next move on ${name}`, due: day(weekday(addDays(ctx.today, 1))), owner: d.owner }, risk: 'low' }));
    }
    if (agents.hygiene.on && !d.next_step) {
      const stages = ctx.config.pipelines.find((p) => p.id === d.pipeline)?.stages.filter((s) => s.kind === 'open') ?? [];
      const nextStage = stages[stages.findIndex((s) => s.id === d.stage) + 1];
      const step = nextStage ? `Agree the move to ${lowerFirst(nextStage.label)}` : 'Agree the close date';
      add(proposal(ctx, { id: `ap-step-${d.id}`, agent: 'hygiene', kind: 'update', object: 'deals', record: d.id, deal: d.id, title: `Set the next step on ${name}: "${step}"`, why: 'A deal with no next step is the one that goes quiet', payload: { patch: { next_step: step, next_date: day(weekday(addDays(ctx.today, 3))) } }, risk: 'low' }));
    }
    if (agents.coach.on && d.pipeline === main.id) {
      const stages = main.stages.filter((s) => s.kind === 'open');
      const late = stages.findIndex((s) => s.id === d.stage) >= Math.floor(stages.length / 2);
      if (late && d.value >= 15000 && d.buyers.length <= 1) coach(d, proposal(ctx, { id: `ap-thread-${d.id}`, agent: 'coach', kind: 'create_task', deal: d.id, contact: d.contact || null, title: `Meet a second person at ${name}`, why: `${money(d.value)} rests on one contact. If they leave or go quiet, the deal stalls.`, payload: { title: `Ask for an introduction to the decision maker at ${name}`, due: day(weekday(addDays(ctx.today, 2))), owner: d.owner }, risk: 'low' }));
      if (late && d.competitors.length && !d.buyers.some((x) => x.role === 'Decision maker')) coach(d, proposal(ctx, { id: `ap-rival-${d.id}`, agent: 'coach', kind: 'create_task', deal: d.id, contact: d.contact || null, title: `Get the decision maker into ${name}`, why: `Up against ${lowerFirst(d.competitors[0])} and the person who signs has not been in a meeting.`, payload: { title: `Book a call with the decision maker at ${name}`, due: day(weekday(addDays(ctx.today, 3))), owner: d.owner }, risk: 'low' }));
      const probability = dealStage(ctx.config, d)?.probability ?? 0;
      if (ctx.config.modules.quotes && probability >= 45 && probability < 100 && !ctx.data.quotes.some((q) => q.deal === d.id)) coach(d, proposal(ctx, { id: `ap-quote-${d.id}`, agent: 'coach', kind: 'create_task', deal: d.id, contact: d.contact || null, title: `Send ${name} a quote`, why: `It is at ${dealStage(ctx.config, d)?.label} with no quote. Deals with a quote out close faster.`, payload: { title: `Build and send the quote for ${d.name}`, due: day(weekday(addDays(ctx.today, 1))), owner: d.owner }, risk: 'low' }));
    }
  }

  for (const { a } of coaching.sort((x, y) => y.value - x.value).slice(0, 6)) add(a);

  if (agents.qualifier.on) {
    // New or newly active leads only: older ones were qualified when they came in.
    const fresh = ctx.data.contacts
      .filter((c) => (c.lifecycle === 'lead' || c.lifecycle === 'mql') && (daysBetween(c.created, ctx.today) <= 30 || daysQuiet(ctx, 'contact', c.id, c.created) <= 10))
      .map((c) => ({ c, s: leadScore(c, ctx) }))
      .sort((a, b) => b.s.score - a.s.score)
      .slice(0, 12);
    for (const { c, s } of fresh) {
      if (!c.owner && daysBetween(c.created, ctx.today) <= 30) {
        const owner = agents.qualifier.assign === 'me' ? ctx.config.me : roundRobin(ctx, c.id);
        add(proposal(ctx, { id: `ap-owner-${c.id}`, agent: 'qualifier', kind: 'update', object: 'contacts', record: c.id, contact: c.id, title: `Give ${contactName(c)} to ${ctx.config.team.find((m) => m.id === owner)?.name}`, why: `New lead with no owner. ${agents.qualifier.assign === 'me' ? 'Set to come to you.' : 'Next in the round robin.'} Score ${s.score}.`, payload: { patch: { owner } }, risk: 'low' }));
      }
      if (s.score >= ctx.config.scoring.sql && c.owner) add(proposal(ctx, { id: `ap-sql-${c.id}`, agent: 'qualifier', kind: 'update', object: 'contacts', record: c.id, contact: c.id, title: `Mark ${contactName(c)} sales-qualified`, why: `Score ${s.score}: ${s.reasons.slice(0, 3).map((x) => lowerFirst(x.label)).join(', ')}.`, payload: { patch: { lifecycle: 'sql', lead_status: 'Qualified' } }, risk: 'low' }));
      else if (c.lifecycle === 'lead' && s.score >= ctx.config.scoring.mql) add(proposal(ctx, { id: `ap-mql-${c.id}`, agent: 'qualifier', kind: 'update', object: 'contacts', record: c.id, contact: c.id, title: `Mark ${contactName(c)} marketing-qualified`, why: `Score ${s.score}, over the ${ctx.config.scoring.mql} line.`, payload: { patch: { lifecycle: 'mql' } }, risk: 'low' }));
    }
    for (const v of ctx.data.conversations) {
      if (v.status !== 'open' || v.messages.some((m) => m.from === 'us')) continue;
      const intent = classify(v, ctx);
      if (intent.intent !== 'Sales enquiry') continue;
      const draft = draftReply(v.messages[0]?.body ?? '', ctx, { first: v.name.split(' ')[0], owner: v.owner });
      const body = draft.source ? draft.body : `Hi ${v.name.split(' ')[0]},\n\nThanks for getting in touch. The quickest way to answer properly is a twenty-minute call: could you do ${slotFrom(ctx.today, 1)}? If not, send me two times that suit and I'll fit around you.\n\n${memberFirst(ctx, v.owner)}\n${ctx.profile?.name ?? ''}`.trim();
      add(proposal(ctx, { id: `ap-lead-reply-${v.id}`, agent: 'qualifier', kind: 'reply', object: 'conversations', record: v.id, contact: v.contact, title: `Reply to ${v.name}: "${v.subject}"`, why: 'A sales enquiry with no reply yet. Fast replies win more of these.', payload: { body, source: draft.source }, risk: 'high' }));
    }
  }

  if (agents.triage.on) {
    const lead = ctx.config.team.find((m) => m.team === 'Service')?.id ?? ctx.config.me;
    for (const t of ctx.data.tickets) {
      if (!ticketOpen(ctx.config, t)) continue;
      const tri = triageTicket(t, ctx);
      if (!t.category) add(proposal(ctx, { id: `ap-cat-${t.id}`, agent: 'triage', kind: 'update', object: 'tickets', record: t.id, contact: t.contact, title: `Ticket #${t.number}: ${tri.category}, ${tri.priority} priority`, why: tri.reasons.join('; ') || 'From the words in the message', payload: { patch: { category: tri.category, priority: tri.priority } }, risk: 'low' }));
      if (!t.owner) add(proposal(ctx, { id: `ap-route-${t.id}`, agent: 'triage', kind: 'update', object: 'tickets', record: t.id, contact: t.contact, title: `Route ticket #${t.number} to ${ctx.config.team.find((m) => m.id === lead)?.name}`, why: 'Unassigned. Service tickets go to the service lead first.', payload: { patch: { owner: lead } }, risk: 'low' }));
      if (!t.messages.some((m) => m.from === 'us')) {
        const contact = ctx.data.contacts.find((c) => c.id === t.contact);
        const draft = draftReply(`${t.subject}. ${t.messages[0]?.body ?? ''}`, ctx, { first: contact?.first ?? 'there', owner: t.owner ?? lead }, ctx.config.service.sla[t.priority].first_hours);
        add(proposal(ctx, { id: `ap-reply-${t.id}`, agent: 'triage', kind: 'reply', object: 'tickets', record: t.id, contact: t.contact, title: `Reply to ticket #${t.number}: "${t.subject}"`, why: slaState(t, ctx) === 'breached' ? 'Past its reply-by time. Reply now.' : draft.source ? `Answered from ${lowerFirst(draft.source)}` : 'A holding reply inside the promised time', payload: { body: draft.body, source: draft.source }, risk: 'high' }));
      }
    }
    for (const v of ctx.data.conversations) {
      if (v.status !== 'open' || v.messages.some((m) => m.from === 'us')) continue;
      const intent = classify(v, ctx);
      if (intent.intent !== 'Support' && intent.intent !== 'Billing') continue;
      const draft = draftReply(v.messages[0]?.body ?? '', ctx, { first: v.name.split(' ')[0], owner: v.owner ?? lead });
      add(proposal(ctx, { id: `ap-help-${v.id}`, agent: 'triage', kind: 'reply', object: 'conversations', record: v.id, contact: v.contact, title: `Answer ${v.name}: "${v.subject}"`, why: draft.source ? `Answered from ${lowerFirst(draft.source)}` : 'A question with no reply yet', payload: { body: draft.body, source: draft.source }, risk: 'high' }));
    }
  }

  if (agents.renewals.on && ctx.config.modules.renewals) {
    const pipe = ctx.config.pipelines.find((p) => p.kind === 'renewal');
    for (const c of ctx.data.companies) {
      if (c.type !== 'customer') continue;
      if (pipe && c.renewal && daysBetween(ctx.today, c.renewal) <= agents.renewals.days && daysBetween(ctx.today, c.renewal) >= 0) {
        const has = ctx.data.deals.some((d) => d.company === c.id && d.type === 'renewal' && d.pipeline === pipe.id && (isOpen(ctx.config, d) || d.close >= day(addDays(ctx.today, -30))));
        if (!has) add(proposal(ctx, { id: `ap-renew-${c.id}-${c.renewal}`, agent: 'renewals', kind: 'create_deal', object: 'companies', record: c.id, title: `Open the renewal for ${c.name}`, why: `Renews ${fmtDay(c.renewal)} (${daysBetween(ctx.today, c.renewal)} days) and there is no renewal deal yet.`, payload: { name: `${c.name.replace(/ (Ltd|LLP|Group)$/, '')}: renewal`, value: Math.round(c.arr || 0), pipeline: pipe.id, stage: firstOpen(ctx.config, pipe.id)?.id, company: c.id, close: c.renewal, type: 'renewal' }, risk: 'low' }));
      }
      const h = companyHealth(c, ctx);
      if (h.band === 'at_risk') add(proposal(ctx, { id: `ap-health-${c.id}-${h.score}`, agent: 'renewals', kind: 'create_task', object: 'companies', record: c.id, title: `Check in with ${c.name}: health ${h.score}`, why: h.reasons.filter((x) => x.points < 0).map((x) => x.label).slice(0, 3).join('; '), payload: { title: `Call ${c.name} about how things are going`, due: day(weekday(addDays(ctx.today, 1))), owner: c.owner ?? ctx.config.me }, risk: 'low' }));
    }
  }

  if (agents.steward.on) {
    for (const t of duplicates(ctx.data)) add(proposal(ctx, { id: `ap-merge-${t.keep.id}-${t.drop.id}`, agent: 'steward', kind: 'merge', object: 'contacts', record: t.keep.id, contact: t.keep.id, title: `Merge two records for ${contactName(t.keep)}`, why: `${t.why}. Keeps ${t.keep.email} and its history; adds the other's activity to it.`, payload: { keep: t.keep.id, drop: t.drop.id }, risk: 'high' }));
    for (const c of ctx.data.contacts) {
      if (c.owner || !c.company || daysBetween(c.created, ctx.today) <= 30) continue;
      const company = companyOf(ctx.data, c.company);
      if (company?.owner) add(proposal(ctx, { id: `ap-fill-${c.id}`, agent: 'steward', kind: 'update', object: 'contacts', record: c.id, contact: c.id, title: `Give ${contactName(c)} the account owner, ${ctx.config.team.find((m) => m.id === company.owner)?.name}`, why: `No owner; ${company.name} is looked after by ${ctx.config.team.find((m) => m.id === company.owner)?.name}.`, payload: { patch: { owner: company.owner } }, risk: 'low' }));
    }
  }

  if (agents.logger.on) {
    for (const m of ctx.data.meetings) {
      if (m.status !== 'done' || m.outcome || m.start.slice(0, 10) >= ctx.today) continue;
      add(proposal(ctx, { id: `ap-writeup-${m.id}`, agent: 'logger', kind: 'create_task', deal: m.deal, contact: m.contact, title: `Write up "${m.title}"`, why: `It happened on ${fmtDay(m.start)} and has no notes. Paste rough notes and the logger turns them into the record.`, payload: { title: `Write up: ${m.title}`, due: ctx.today, owner: m.owner, meeting: m.id }, risk: 'low' }));
    }
  }

  return out;
}

// ── Meeting prep ────────────────────────────────────────────────────────

/** The prep agent's brief for a meeting: who, where things stand, what to ask. */
export function meetingBrief(meetingId: string, ctx: Ctx): { who: string[]; context: string[]; ask: string[] } {
  const m = ctx.data.meetings.find((x) => x.id === meetingId);
  if (!m) return { who: [], context: [], ask: [] };
  const deal = ctx.data.deals.find((d) => d.id === m.deal);
  const company = companyOf(ctx.data, m.company);
  const contact = ctx.data.contacts.find((c) => c.id === m.contact);
  const who = [contact ? `${contactName(contact)}, ${contact.title || 'role not recorded'}` : '', ...(deal?.buyers ?? []).filter((x) => x.id !== m.contact).map((x) => { const p = ctx.data.contacts.find((c) => c.id === x.id); return p ? `${contactName(p)} (${x.role.toLowerCase()})` : ''; })].filter(Boolean);
  const context: string[] = [];
  if (company) context.push(`${company.name}: ${company.sector}${company.private || !company.staff ? '' : `, ${company.staff} staff`}, ${company.town}${company.type === 'customer' ? `, a customer paying ${money(company.arr)} a year` : ''}.`);
  if (deal) {
    const w = winScore(deal, ctx);
    context.push(`${deal.name}: ${money(deal.value)} at ${dealStage(ctx.config, deal)?.label}, closing ${fmtDay(deal.close)}. Win score ${w.score}.`);
    const last = [...ctx.data.activities].reverse().find((a) => a.deal === deal.id && (a.kind === 'call' || a.kind === 'meeting' || a.kind === 'note'));
    if (last) context.push(`Last time (${fmtDay(last.at)}): ${last.body}`);
    if (deal.competitors.length) context.push(`They are also talking to ${deal.competitors.map(lowerFirst).join(', ')}.`);
  }
  const open = ctx.data.tickets.filter((t) => t.company === m.company && ticketOpen(ctx.config, t));
  if (open.length) context.push(`${open.length} open support ticket${open.length === 1 ? '' : 's'}: ${open.slice(0, 2).map((t) => lowerFirst(t.subject)).join('; ')}. Worth knowing before you ask for more business.`);
  const ask: string[] = [];
  if (deal && !deal.buyers.some((x) => x.role === 'Decision maker')) ask.push('Who else needs to be comfortable before this goes ahead, and how do they decide?');
  if (deal?.competitors.length) ask.push(`What would make them choose us over ${lowerFirst(deal.competitors[0])}?`);
  if (deal && deal.close < ctx.today) ask.push('The close date has slipped: what is the realistic date now, and what has to happen first?');
  ask.push(m.kind === 'discovery' ? 'What happens if they change nothing this year?' : m.kind === 'qbr' ? 'What would they need from us to renew happily, and is anyone else in the business who should hear about us?' : 'What is the next step, and can we put a date on it before the call ends?');
  return { who, context, ask };
}

/** What a deal type is called, for the Copilot and the record pages. */
export const dealTypeLabel = (d: Deal) => DEAL_TYPES[d.type] ?? d.type;

export { isWon, isLost, winScore };

/** Proposals by agent, for the agent hub. */
export function byAgent(approvals: Approval[]): Record<AgentName, Approval[]> {
  const out = {} as Record<AgentName, Approval[]>;
  for (const a of approvals) (out[a.agent] ??= []).push(a);
  return out;
}

/** The sender line of a conversation or ticket message. */
export function senderOf(msg: { from: string; by: string }, ctx: Ctx, conv?: Conversation | Ticket): string {
  if (msg.by.startsWith('agent:')) return AGENT_NAMES[msg.by.slice(6)] ?? 'Agent';
  const member = ctx.config.team.find((m) => m.id === msg.by);
  if (member) return member.name;
  const contact = ctx.data.contacts.find((c) => c.id === msg.by);
  if (contact) return contactName(contact);
  if (conv && 'name' in conv) return conv.name;
  return 'Customer';
}
