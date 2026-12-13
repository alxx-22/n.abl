// The CRM's agents, the part that works without a model: they read the
// records every time something changes and propose work, which waits in
// Approvals until a person says yes. The AI (web/src/ai.ts) rewrites their
// drafts in the business's own voice when it is available; when it is not,
// these templates stand, and say so.
//
//   chaser    open deals with nothing logged for N days: a follow-up email
//   hygiene   a close date in the past, a deal stuck in its stage, no next step
//   scorer    a 0 to 100 score per contact: fit to the ICP and engagement
//   briefing  the three deals most worth an hour today

import type { Activity, Approval, BrandProfile, Company, Contact, CrmConfig, Data, Deal } from './types.ts';
import { addDays, day, daysBetween, weekday } from './random.ts';

export interface Ctx {
  data: Data;
  config: CrmConfig;
  today: string;
  profile?: BrandProfile | null;
}

export const stageOf = (config: CrmConfig, id: string) => config.stages.find((s) => s.id === id);
export const isOpen = (config: CrmConfig, d: Deal) => stageOf(config, d.stage)?.kind === 'open';

/** The newest thing a person (or the logging agent) did on a deal. */
export function lastTouch(d: Deal, activities: Activity[]): string | null {
  let last: string | null = null;
  for (const a of activities) if (a.deal === d.id && a.kind !== 'stage' && (!last || a.at > last)) last = a.at;
  return last;
}

export type Health = 'good' | 'watch' | 'risk';

export function dealHealth(d: Deal, ctx: Ctx): { health: Health; reasons: string[] } {
  if (!isOpen(ctx.config, d)) return { health: 'good', reasons: [] };
  const reasons: string[] = [];
  let points = 0;
  const touch = lastTouch(d, ctx.data.activities);
  const quietDays = touch ? daysBetween(touch.slice(0, 10), ctx.today) : 99;
  if (quietDays >= ctx.config.agents.chaser.quiet_days) {
    reasons.push(`Nothing logged for ${quietDays} days`);
    points += 2;
  }
  if (d.close < ctx.today) {
    reasons.push('Close date has passed');
    points += 2;
  }
  const inStage = daysBetween(d.stage_since, ctx.today);
  if (inStage >= ctx.config.agents.hygiene.stuck_days) {
    reasons.push(`${inStage} days in ${stageOf(ctx.config, d.stage)?.label ?? 'this stage'}`);
    points += 1;
  }
  if (!d.next_step) {
    reasons.push('No next step');
    points += 1;
  }
  return { health: points >= 2 ? 'risk' : points === 1 ? 'watch' : 'good', reasons };
}

/** Contact score: fit (sector, size, seniority) and engagement (how recently and how often). */
export function contactScore(c: Contact, ctx: Ctx): { score: number; fit: number; engagement: number } {
  const company = ctx.data.companies.find((x) => x.id === c.company);
  let fit = 0;
  if (company) {
    if (ctx.config.icp.sectors.includes(company.sector)) fit += 30;
    if (company.staff >= ctx.config.icp.min_staff && company.staff <= ctx.config.icp.max_staff) fit += 20;
  }
  if (/director|head|chief|cto|coo|cmo|vp|founder|owner|partner|managing/i.test(c.title)) fit += 10;
  const mine = ctx.data.activities.filter((a) => a.contact === c.id);
  const latest = mine.reduce<string | null>((m, a) => (!m || a.at > m ? a.at : m), null);
  let engagement = Math.min(20, mine.length * 3);
  if (latest) {
    const ago = daysBetween(latest.slice(0, 10), ctx.today);
    engagement += ago <= 7 ? 20 : ago <= 21 ? 12 : ago <= 45 ? 5 : 0;
  }
  if (mine.some((a) => a.direction === 'in')) engagement = Math.min(40, engagement + 6);
  return { score: Math.min(100, fit + engagement), fit, engagement };
}

/** What a deal is worth today: its value weighted by stage, more if it closes soon. */
export function priority(d: Deal, ctx: Ctx): number {
  const p = (stageOf(ctx.config, d.stage)?.probability ?? 0) / 100;
  const toClose = daysBetween(ctx.today, d.close);
  const urgency = toClose < 0 ? 1.3 : toClose <= 14 ? 1.5 : toClose <= 45 ? 1.1 : 0.8;
  const h = dealHealth(d, ctx).health;
  return d.value * p * urgency * (h === 'risk' ? 1.2 : 1);
}

export function briefing(ctx: Ctx, owner?: string): { deal: Deal; why: string }[] {
  return ctx.data.deals
    .filter((d) => isOpen(ctx.config, d) && (!owner || d.owner === owner))
    .map((d) => ({ d, score: priority(d, ctx) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ d }) => {
      const { reasons } = dealHealth(d, ctx);
      const toClose = daysBetween(ctx.today, d.close);
      const why = reasons[0] ?? (toClose <= 14 ? `Closes in ${toClose} day${toClose === 1 ? '' : 's'}` : d.next_step ? `Next: ${d.next_step}${d.next_date ? `, ${fmtDay(d.next_date)}` : ''}` : 'Agree a next step');
      return { deal: d, why };
    });
}

export function forecast(ctx: Ctx): { open: number; weighted: number; wonThisMonth: number; wonQuarter: number; count: number } {
  const month = ctx.today.slice(0, 7);
  const q0 = day(addDays(ctx.today, -90));
  let open = 0, weighted = 0, wonThisMonth = 0, wonQuarter = 0, count = 0;
  for (const d of ctx.data.deals) {
    const s = stageOf(ctx.config, d.stage);
    if (!s) continue;
    if (s.kind === 'open') {
      open += d.value;
      weighted += (d.value * s.probability) / 100;
      count++;
    } else if (s.kind === 'won') {
      if (d.close.slice(0, 7) === month) wonThisMonth += d.value;
      if (d.close >= q0) wonQuarter += d.value;
    }
  }
  return { open, weighted: Math.round(weighted), wonThisMonth, wonQuarter, count };
}

// ── Drafts ───────────────────────────────────────────────────────────────

const ANGLES = [
  (p: DraftParts) => `When we spoke you mentioned ${p.topic}. ${p.offer ? `${p.offer} is usually where teams like yours start, ` : ''}and I can show you what that looks like for ${p.company} in twenty minutes.`,
  (p: DraftParts) => `One thing that comes up a lot with ${p.sector.toLowerCase()} firms at this point: the decision stalls because nobody owns the next step. Would it help if I put together a one-page summary you can share internally?`,
  (p: DraftParts) => `I've pencilled in a few times for ${p.nextStep.toLowerCase() || 'a short call'} next week. Is ${p.slot} any good, or is there a better time?`,
];

interface DraftParts {
  first: string;
  company: string;
  sector: string;
  topic: string;
  offer: string | null;
  nextStep: string;
  slot: string;
}

function slotFrom(today: string, n: number): string {
  const d = weekday(addDays(today, 2 + n));
  return `${d.toLocaleDateString('en-GB', { weekday: 'long' })} at ${n % 2 ? '2pm' : '10am'}`;
}

/** A follow-up with a new angle, never "just checking in" (business/18-sales-conversation/playbook.md). */
export function draftFollowUp(d: Deal, ctx: Ctx, angle = 0): { to: string; subject: string; body: string } {
  const contact = ctx.data.contacts.find((c) => c.id === d.contact);
  const company = ctx.data.companies.find((c) => c.id === d.company);
  const me = ctx.config.team.find((m) => m.id === d.owner) ?? ctx.config.team[0];
  const product = ctx.config.products.find((p) => p.id === d.items[0]?.product);
  const lastCall = [...ctx.data.activities].reverse().find((a) => a.deal === d.id && (a.kind === 'call' || a.kind === 'meeting' || a.kind === 'note'));
  const topic = lastCall ? lowerFirst(lastCall.body.split(/[.;]/)[0]).slice(0, 120) : 'where things stand';
  const parts: DraftParts = {
    first: contact?.first ?? 'there',
    company: company?.name ?? 'your team',
    sector: company?.sector ?? 'B2B',
    topic,
    offer: product?.name ?? null,
    nextStep: d.next_step,
    slot: slotFrom(ctx.today, angle),
  };
  const business = ctx.profile?.name ?? 'us';
  const body = [`Hi ${parts.first},`, '', ANGLES[angle % ANGLES.length](parts), '', `Best,`, `${me.name.split(' ')[0]}`, business].join('\n');
  return { to: contact?.email ?? '', subject: d.next_step ? `${d.next_step}: ${parts.company}` : `${parts.company}: next step`, body };
}

const lowerFirst = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s);

// ── The agents' run ──────────────────────────────────────────────────────

/**
 * Proposals the agents would make now. Ids are stable per deal and kind, so
 * a proposal someone approved or dismissed is never made again.
 */
export function runAgents(ctx: Ctx): Approval[] {
  const out: Approval[] = [];
  const known = new Set(ctx.data.approvals.map((a) => a.id));
  const now = `${ctx.today}T08:00`;
  const { agents } = ctx.config;
  for (const d of ctx.data.deals) {
    if (!isOpen(ctx.config, d)) continue;
    const company = ctx.data.companies.find((c) => c.id === d.company);
    const name = company?.name ?? d.name;
    const touch = lastTouch(d, ctx.data.activities);
    const quiet = touch ? daysBetween(touch.slice(0, 10), ctx.today) : 99;
    if (agents.chaser.on && quiet >= agents.chaser.quiet_days) {
      const id = `ap-chase-${d.id}-${touch?.slice(0, 10) ?? 'none'}`;
      if (!known.has(id)) {
        const draft = draftFollowUp(d, ctx, Number(d.id.replace(/\D/g, '')) % 3);
        out.push({ id, agent: 'chaser', kind: 'send_email', deal: d.id, contact: d.contact || null, title: `Follow up with ${name}`, why: `Nothing logged for ${quiet} days`, payload: draft, created: now, status: 'pending' });
      }
    }
    if (agents.hygiene.on && d.close < ctx.today) {
      const id = `ap-close-${d.id}-${d.close}`;
      const to = day(addDays(ctx.today, 21));
      if (!known.has(id)) out.push({ id, agent: 'hygiene', kind: 'set_close', deal: d.id, contact: null, title: `Move ${name}'s close date to ${fmtDay(to)}`, why: `The close date (${fmtDay(d.close)}) has passed and the deal is still open`, payload: { close: to }, created: now, status: 'pending' });
    }
    const inStage = daysBetween(d.stage_since, ctx.today);
    if (agents.hygiene.on && inStage >= agents.hygiene.stuck_days) {
      const id = `ap-stuck-${d.id}-${d.stage}`;
      if (!known.has(id)) out.push({ id, agent: 'hygiene', kind: 'create_task', deal: d.id, contact: d.contact || null, title: `Review ${name}: ${inStage} days in ${stageOf(ctx.config, d.stage)?.label}`, why: 'Deals this long in one stage close less often. Agree a date to move it or close it.', payload: { title: `Decide next move on ${name}`, due: day(weekday(addDays(ctx.today, 1))) }, created: now, status: 'pending' });
    }
    if (agents.hygiene.on && !d.next_step) {
      const id = `ap-step-${d.id}`;
      const step = suggestStep(d, ctx);
      if (!known.has(id)) out.push({ id, agent: 'hygiene', kind: 'set_next_step', deal: d.id, contact: null, title: `Set the next step on ${name}: "${step}"`, why: 'A deal with no next step is the one that goes quiet', payload: { next_step: step, next_date: day(weekday(addDays(ctx.today, 3))) }, created: now, status: 'pending' });
    }
  }
  return out;
}

function suggestStep(d: Deal, ctx: Ctx): string {
  const stages = ctx.config.stages.filter((s) => s.kind === 'open');
  const i = stages.findIndex((s) => s.id === d.stage);
  const nextStage = stages[i + 1];
  return nextStage ? `Agree move to ${nextStage.label.toLowerCase()}` : 'Agree the close date';
}

export function fmtDay(s: string): string {
  const d = new Date(`${s.slice(0, 10)}T12:00`);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function contactName(c: Contact | undefined): string {
  return c ? `${c.first} ${c.last}` : '';
}

export function companyOf(data: Data, id: string): Company | undefined {
  return data.companies.find((c) => c.id === id);
}
