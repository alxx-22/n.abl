// A CRM set-up written down as a build plan. The demo is the proof of concept for a niche; its blueprint is
// where a real build for a client in that niche starts: the words, stages, fields, price list, forms,
// automation and agents the demo set up, then the questions to ask the client and the steps to build it.
// The CLI writes one for every niche into templates/; Settings downloads the prospect's own, with their changes.
// Pure, so both use the same code.

import { AGENTS } from './agents.ts';
import { MEETING_TITLES, packFor } from './content.ts';
import type { Ctx } from './insights.ts';
import { nicheOf } from './niches/index.ts';
import { aOrAn, OBJECT_LABELS } from './objects.ts';
import { PRESETS, presetFor, quantityRange, QTY_LABEL, UNIT_LABEL } from './presets.ts';
import type { ObjectType, PresetId, Stage, Terms } from './types.ts';
import { describeStep, describeTrigger } from './workflows.ts';

export interface Blueprint {
  v: 1;
  title: string;
  kind: { id: PresetId; label: string };
  niche: { id: string | null; label: string | null; blurb: string | null; words: string[] };
  /** The prospect, when it is downloaded from their workspace; null for a niche's template. */
  business: string | null;
  made: string;
  terms: Terms;
  pipelines: { name: string; purpose: string; stages: { label: string; probability: number; kind: Stage['kind']; meeting: string | null }[] }[];
  fields: { record: string; label: string; type: string; options: string[] | null }[];
  products: { name: string; category: string | null; price: number; unit: string; description: string | null; typical: string }[];
  sources: string[];
  lost_reasons: string[];
  competitors: string[];
  service: { categories: string[]; hours: string; sla: { priority: string; first_hours: number; resolve_hours: number }[]; examples: string[] };
  quotes: { terms: string; valid_days: number; max_discount: number };
  scoring: { fit: { label: string; points: number }[]; engagement: { label: string; points: number }[]; mql: number; sql: number };
  sequences: { name: string; goal: string; steps: { day: number; kind: string; subject: string; auto: boolean }[] }[];
  workflows: { name: string; when: string; then: string[]; on: boolean }[];
  forms: { name: string; creates: string; fields: string[] }[];
  articles: { title: string; category: string }[];
  agents: { name: string; does: string; on: boolean; mode: string }[];
  dashboards: { name: string; reports: string[] }[];
  modules: string[];
  questions: string[];
  build: string[];
}

const PURPOSE = { new: 'Winning new business', renewal: 'Keeping and growing clients', project: 'Delivery after the sale' } as const;
const MODULES: Record<string, string> = { service: 'Help desk', marketing: 'Marketing', quotes: 'Quotes', sequences: 'Sequences', renewals: 'Renewals' };
const CREATES: Record<string, string> = { contact: 'a contact', conversation: 'a conversation in the inbox', ticket: 'a ticket' };
const list = (xs: string[], n = 8) => (xs.length > n ? `${xs.slice(0, n - 2).join(', ')} and ${xs.length - n + 2} more` : xs.join(', '));
const money = (n: number) => `£${n.toLocaleString('en-GB', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const lower = (s: string) => (/^[A-Z]{2}/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));

export function blueprint(ctx: Ctx, opts: { business?: string | null; made?: string } = {}): Blueprint {
  // A niche's template names people by their role ("the service lead"), not by the demo's made-up team.
  if (!opts.business) ctx = { ...ctx, config: { ...ctx.config, team: ctx.config.team.map((m) => ({ ...m, name: `the ${m.role.replace(/\b[A-Z][a-z]+\b/g, (w) => w.toLowerCase())}` })) } };
  const { config, data } = ctx;
  const preset = presetFor(config.preset, config.niche ?? null);
  const niche = nicheOf(config.preset, config.niche ?? null);
  const pack = packFor(config.preset, config.niche ?? null);
  const t = config.terms;
  const objects = OBJECT_LABELS(config);
  const label = niche?.label ?? PRESETS[config.preset].label;

  // Each open stage's usual meeting in the main pipeline, as the demo books them: the niche's own while the stages
  // are the ones they were written for, else by how far along the stage is (a first call, a demo, a proposal, a decision).
  const titles: Record<string, string> = { ...MEETING_TITLES, ...pack.meetings };
  const meetingAt = (i: number, n: number) =>
    pack.stage_meetings?.length === n ? pack.stage_meetings[i] : titles[i <= 0 ? 'discovery' : i < n / 2 ? 'demo' : i < n - 1 ? 'proposal' : 'review'];
  const pipelines = config.pipelines.map((p, i) => {
    const open = p.stages.filter((s) => s.kind === 'open');
    return {
      name: p.label,
      purpose: PURPOSE[p.kind],
      stages: p.stages.map((s) => ({ label: s.label, probability: s.probability, kind: s.kind, meeting: i === 0 && s.kind === 'open' ? meetingAt(open.indexOf(s), open.length) ?? null : null })),
    };
  });

  const fields = (Object.keys(config.properties) as ObjectType[]).flatMap((o) =>
    config.properties[o].filter((p) => p.custom).map((p) => ({ record: objects[o].one, label: p.label, type: p.type, options: p.options?.length ? [...p.options] : null })),
  );

  const products = config.products.map((p) => {
    const [lo, hi] = quantityRange(config.preset, p);
    const qty = p.unit ? QTY_LABEL[p.unit] : 'qty';
    return {
      name: p.name, category: p.category ?? null, price: p.price, unit: p.unit ? UNIT_LABEL[p.unit] : 'one-off', description: p.description ?? null,
      typical: lo === hi ? (lo === 1 ? 'one' : `${lo} ${qty}`) : `${lo} to ${hi} ${qty}`,
    };
  });

  const sequences = data.sequences.map((s) => {
    let day = 0;
    return { name: s.name, goal: s.goal, steps: s.steps.map((x) => ({ day: (day += x.wait), kind: x.kind, subject: x.subject, auto: x.auto })) };
  });

  const workflows = data.workflows.map((w) => ({ name: w.name, when: describeTrigger(w, ctx), then: w.steps.map((s) => describeStep(s, w.object, ctx)), on: w.on }));

  // In the niche's own order, so the plan does not reshuffle when the demo data is seeded afresh; any others after.
  const order = new Map(pack.tickets.map((x, i) => [x.subject, i]));
  const examples = [...new Set(data.tickets.map((x) => x.subject))].sort((x, y) => (order.get(x) ?? 1e3) - (order.get(y) ?? 1e3)).slice(0, 8);
  const handover = pack.handover?.task?.replace(/\{name\}/g, `the ${lower(t.company)}`) ?? null;

  const questions = [
    `Which of these stages do you use, and what has to be true before ${aOrAn(t.deal)} ${lower(t.deal)} moves on? We assumed: ${pipelines[0]?.stages.filter((s) => s.kind === 'open').map((s) => s.label).join(', ')}.`,
    `How do you price, and do you quote packages or line by line? We assumed: ${list(products.slice(0, 4).map((p) => `${p.name} at ${money(p.price)} ${p.unit}`))}.`,
    `Where do ${lower(t.deals)} come from? We assumed: ${list(config.sources)}.`,
    `Who do you lose to, and why? We assumed these rivals: ${list(config.competitors.map(lower))}; and these reasons: ${list(config.lost_reasons.map(lower))}.`,
    `What do ${lower(t.companies)} ask you most? We assumed: ${list(config.service.categories)}.`,
    `What happens once ${aOrAn(t.deal)} ${lower(t.deal)} is won?${handover ? ` We assumed: ${lower(handover)}.` : ''}`,
    `What do you record about each ${lower(t.deal)} and ${lower(t.contact)} today, and where: spreadsheets, a booking system, email?`,
    `What does a good month look like: how many ${lower(t.deals)}, worth how much, and how many enquiries to win them?`,
    'Which emails may the CRM send on its own, and which must always wait for a person?',
  ];

  const build = [
    `Set the words: a deal is a "${t.deal}", a company a "${t.company}", a contact a "${t.contact}" and a deal's value its "${t.value}".`,
    ...pipelines.map((p) => `Create the "${p.name}" pipeline with its ${p.stages.length} stages, each stage's chance of winning and its usual meeting.`),
    `Add the ${fields.length} custom field${fields.length === 1 ? '' : 's'}, with their options, and check each against what the client records today.`,
    `Load the price list: ${products.length} product${products.length === 1 ? '' : 's'}, with the client's own prices and VAT at ${config.tax_pct}%.`,
    `Import their ${lower(t.companies)} and ${lower(t.contacts)}, then their open ${lower(t.deals)} at the right stage.`,
    'Connect email and calendar, so emails and meetings are logged without typing.',
    `Publish the website form${data.forms.length === 1 ? '' : 's'} (${list(data.forms.map((f) => f.name))}) and test each from the client's site.`,
    `Turn on the help desk with these categories and reply times, and write the help articles from the client's own policies.`,
    `Switch on the ${workflows.filter((w) => w.on).length} workflows and ${sequences.length} sequences one at a time, after the client has read each email.`,
    'Start every agent in suggest mode. After two weeks, let the ones the team trusts make small changes on their own.',
    'Train the team: one session for selling, one for service, and a weekly look at the forecast for the first month.',
  ];

  return {
    v: 1,
    title: opts.business ? `${opts.business}: CRM blueprint` : `${label}: CRM blueprint`,
    kind: { id: config.preset, label: PRESETS[config.preset].label },
    niche: { id: niche?.id ?? null, label: niche?.label ?? null, blurb: niche?.blurb ?? null, words: niche?.words ?? [] },
    business: opts.business ?? null,
    made: opts.made ?? ctx.today,
    terms: { ...t },
    pipelines,
    fields,
    products,
    sources: [...config.sources],
    lost_reasons: [...config.lost_reasons],
    competitors: [...config.competitors],
    service: {
      categories: [...config.service.categories],
      hours: config.service.hours,
      sla: Object.entries(config.service.sla).map(([priority, s]) => ({ priority, first_hours: s.first_hours, resolve_hours: s.resolve_hours })),
      examples,
    },
    quotes: { terms: config.quotes.terms, valid_days: config.quotes.valid_days, max_discount: config.quotes.max_discount },
    scoring: {
      fit: config.scoring.fit.filter((r) => r.on).map((r) => ({ label: r.label, points: r.points })),
      engagement: config.scoring.engagement.filter((r) => r.on).map((r) => ({ label: r.label, points: r.points })),
      mql: config.scoring.mql, sql: config.scoring.sql,
    },
    sequences,
    workflows,
    forms: data.forms.map((f) => ({ name: f.name, creates: CREATES[f.creates] ?? f.creates, fields: f.fields.map((x) => `${x.label.replace(/[?:.]$/, '')}${x.required ? '' : ' (optional)'}${x.options?.length ? ` (${x.options.join(', ')})` : ''}`) })),
    articles: data.articles.map((a) => ({ title: a.title, category: a.category })),
    agents: AGENTS.map((a) => ({ name: a.name, does: a.does, on: config.agents[a.id].on, mode: config.agents[a.id].mode === 'auto' ? 'acts on its own' : 'suggests' })),
    dashboards: data.dashboards.map((d) => ({ name: d.name, reports: d.widgets.map((w) => w.report.title).filter(Boolean) })),
    modules: Object.entries(config.modules).filter(([, on]) => on).map(([k]) => MODULES[k] ?? k),
    questions,
    build,
  };
}

const hours = (n: number) => (n >= 48 && n % 24 === 0 ? `${n / 24} days` : `${n} hour${n === 1 ? '' : 's'}`);
const cell = (s: string | number | null | undefined) => String(s ?? '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim();
const table = (head: string[], rows: (string | number | null | undefined)[][]) =>
  rows.length ? [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)].join('\n') : '_None._';

/** The blueprint as a document a person reads: Markdown, with tables. */
export function blueprintMarkdown(b: Blueprint): string {
  const s: string[] = [];
  s.push(`# ${b.title}`);
  s.push(b.business
    ? `The set-up of ${b.business}'s demo on ${b.made}: ${b.kind.label}${b.niche.label ? `, ${b.niche.label}` : ''}. A real build starts here, with the questions below answered first.`
    : `The starting point for a real CRM build for ${b.niche.label ? lower(b.niche.label) : lower(b.kind.label)}: what the demo sets up, the questions to ask the client and the steps to build it.`);
  if (b.niche.blurb) s.push(`**Who it is for:** ${b.niche.blurb}`);
  if (b.niche.words.length) s.push(`**How the scout recognises one:** ${b.niche.words.slice(0, 10).map((w) => `"${w}"`).join(', ')}.`);

  s.push('## Words', table(['Thing', 'Called'], [['Deal', b.terms.deal], ['Company', b.terms.company], ['Contact', b.terms.contact], ['Value', b.terms.value], ...(b.terms.sector ? [['Sector', b.terms.sector]] : []), ...(b.terms.renewal ? [['Renewal', b.terms.renewal]] : [])]));

  for (const p of b.pipelines) {
    const stage = (x: (typeof p.stages)[number]) => (x.kind === 'open' || x.label.toLowerCase().includes(x.kind) ? x.label : `${x.label} (${x.kind})`);
    const met = p.stages.some((x) => x.meeting);
    s.push(`## Pipeline: ${p.name}`, `${p.purpose}.`, table(['Stage', 'Chance of winning', ...(met ? ['Usual meeting'] : [])], p.stages.map((x) => [stage(x), `${x.probability}%`, ...(met ? [x.meeting ?? ''] : [])])));
  }

  s.push('## Custom fields', table(['On', 'Field', 'Type', 'Options'], b.fields.map((f) => [f.record, f.label, f.type, f.options?.join(', ') ?? ''])));
  s.push('## Price list', ...(b.business ? [] : ["Example prices for the niche: a real build uses the client's own."]), table(['Product', 'Group', 'Price', 'Typical order', 'What it is'], b.products.map((p) => [p.name, p.category ?? '', `${money(p.price)} ${p.unit}`, p.typical, p.description ?? ''])));
  s.push('## Where business comes from, and why it is lost',
    `**Sources:** ${b.sources.join(', ')}.`, `**Lost because:** ${b.lost_reasons.join(', ')}.`, `**Up against:** ${b.competitors.join(', ')}.`);
  s.push('## Quotes', `${b.quotes.terms}`, `Valid for ${b.quotes.valid_days} days; discounts over ${b.quotes.max_discount}% need approval.`);
  s.push('## Lead scoring', table(['Rule', 'Points'], [...b.scoring.fit, ...b.scoring.engagement].map((r) => [r.label, r.points > 0 ? `+${r.points}` : r.points])),
    `Marketing qualified at ${b.scoring.mql} points, sales qualified at ${b.scoring.sql}.`);
  s.push('## Help desk', `**Categories:** ${b.service.categories.join(', ')}.`, `**Hours:** ${b.service.hours}.`,
    table(['Priority', 'First reply within', 'Resolved within'], b.service.sla.map((x) => [x.priority.charAt(0).toUpperCase() + x.priority.slice(1), hours(x.first_hours), hours(x.resolve_hours)])),
    ...(b.service.examples.length ? ['**What clients write in about:**', b.service.examples.map((x) => `- ${x}`).join('\n')] : []));
  s.push('## Website forms', ...b.forms.map((f) => `**${f.name}** makes ${f.creates}. It asks for: ${f.fields.join('; ')}.`));
  s.push('## Sequences', ...b.sequences.map((q) => `**${q.name}**: ${lower(q.goal)}.\n\n${q.steps.map((x) => `- Day ${x.day}, ${x.kind}${x.kind === 'email' && !x.auto ? ' sent by a person' : ''}: ${x.subject}`).join('\n')}`));
  s.push('## Workflows', ...b.workflows.map((w) => `**${w.name}**${w.on ? '' : ' (off at the start)'}: ${w.when}\n\n${w.then.map((x) => `- ${x}`).join('\n')}`));
  s.push('## Help articles', b.articles.length ? b.articles.map((a) => `- ${a.title} (${a.category})`).join('\n') : '_None._');
  s.push('## AI agents', table(['Agent', 'What it does', 'At the start'], b.agents.map((a) => [a.name, a.does, a.on ? a.mode : 'off'])),
    'Emails and replies always wait for a person. Every change an agent makes says why and can be undone.');
  if (b.dashboards.length) s.push('## Dashboards', ...b.dashboards.map((d) => `**${d.name}:** ${d.reports.join(', ')}.`));
  s.push('## Modules', `${b.modules.join(', ')}.`);
  s.push('## Questions for the client', b.questions.map((q, i) => `${i + 1}. ${q}`).join('\n'));
  s.push('## Build steps', b.build.map((x, i) => `${i + 1}. ${x}`).join('\n'));
  return `${s.join('\n\n')}\n`;
}
