/* Brand memory, retrieved per task.

   Every agent gets the rules in full (they are short and always apply) and
   only the facts its task needs, ranked by how well they match the topic and
   cut to a word budget. A prompt that carries the whole memory every time
   costs more, and the model weighs a service it will not mention the same as
   the one the piece is about.

   No embeddings: the memory is a few hundred short facts, and matching words
   against titles, tags and bodies is free, fast and explainable (the run log
   records which facts each call was given). */

const STOP = new Set(('a an and are as at be but by for from has have how i in into is it its of on or our so that the their them they this to was we what when where which who why will with you your about after all also any can do does each get just more most not now one only out over than then there these those through up use very').split(' '))

const stem = (w) => w.replace(/(ing|ed|es|s)$/, '')

export const tokens = (s) => String(s ?? '').toLowerCase()
  .replace(/[’']/g, '').split(/[^\p{L}\p{N}]+/u)
  .filter((w) => w.length > 2 && !STOP.has(w)).map(stem)

/* What each task is given: 'all' of a kind, or the best N for the topic. */
export const NEEDS = {
  ideas:    { positioning: 'all', audience: 'all', rule: 'all', problem: 'all', service: 6, objection: 3, claim: 'all', pillar: 'all' },
  research: { positioning: 3, audience: 'all', rule: 'all', service: 3, problem: 3, claim: 'all' },
  brief:    { positioning: 'all', audience: 'all', rule: 'all', tone: 'all', service: 4, problem: 3, objection: 3, claim: 'all', example: 'all', cta: 'all', visual: 'all' },
  draft:    { positioning: 4, audience: 'all', rule: 'all', tone: 'all', term_avoid: 'all', term_use: 'all', service: 3, claim: 'all', example: 'all', cta: 'all' },
  adapt:    { rule: 'all', tone: 'all', term_avoid: 'all', claim: 'all', example: 'all' },
  critique: { positioning: 3, audience: 'all', rule: 'all', tone: 'all', term_avoid: 'all', claim: 'all', example: 'all' },
  revise:   { rule: 'all', tone: 'all', term_avoid: 'all', term_use: 'all', claim: 'all', example: 'all', cta: 'all' },
}

const KIND_HEADING = {
  positioning: 'Positioning', audience: 'Audience', problem: 'Problems we solve', service: 'What we build',
  not_offered: 'What we do not do', tone: 'Voice', rule: 'Rules (never broken)', term_avoid: 'Words not to use',
  term_use: 'Words to use', claim: 'Approved claims (the only figures you may use)', example: 'Approved examples',
  objection: 'Objections and honest answers', cta: 'Calls to action', visual: 'Look', campaign: 'Campaigns',
}

export const wordCount = (s) => String(s ?? '').split(/\s+/).filter(Boolean).length

function score(fact, queryTokens) {
  if (!queryTokens.size) return 0
  let s = 0
  for (const t of tokens(fact.title)) if (queryTokens.has(t)) s += 2
  for (const t of (fact.tags ?? []).flatMap(tokens)) if (queryTokens.has(t)) s += 3
  for (const t of tokens(fact.body)) if (queryTokens.has(t)) s += 1
  return s
}

/** The facts for one task, as text, and the keys used (for the run log).
    Not-offered facts always travel with the services, so a model that is
    told what we build is also told what we do not. */
export function contextFor(facts, task, query, { budgetWords = 1400 } = {}) {
  const needs = NEEDS[task] ?? NEEDS.draft
  const q = new Set(tokens(query))
  const approved = facts.filter((f) => (f.status ?? 'approved') === 'approved')
  const picked = []
  for (const [kind, want] of Object.entries(needs)) {
    if (kind === 'pillar') continue
    const ofKind = approved.filter((f) => f.kind === kind)
      .map((f, i) => ({ f, s: score(f, q) + (f.weight ?? 1) * 0.1, i }))
      .sort((a, b) => b.s - a.s || a.i - b.i)
    const take = want === 'all' ? ofKind : ofKind.slice(0, want)
    for (const { f, s } of take) picked.push({ f, s, all: want === 'all' })
  }
  if (needs.service) {
    for (const f of approved.filter((x) => x.kind === 'not_offered')) picked.push({ f, s: 1, all: true })
  }
  /* Over budget: drop the weakest ranked facts first, never a rule or a claim. */
  const sacred = (p) => p.f.kind === 'rule' || p.f.kind === 'claim' || p.f.kind === 'term_avoid'
  let words = picked.reduce((n, p) => n + wordCount(p.f.body) + wordCount(p.f.title), 0)
  const order = picked.map((p, i) => ({ p, i })).filter(({ p }) => !sacred(p))
    .sort((a, b) => (a.p.all - b.p.all) || (a.p.s - b.p.s))
  const dropped = new Set()
  for (const { p, i } of order) {
    if (words <= budgetWords) break
    dropped.add(i)
    words -= wordCount(p.f.body) + wordCount(p.f.title)
  }
  const kept = picked.filter((_, i) => !dropped.has(i))
  const byKind = new Map()
  for (const { f } of kept) {
    if (!byKind.has(f.kind)) byKind.set(f.kind, [])
    byKind.get(f.kind).push(f)
  }
  const blocks = [...byKind.entries()].map(([kind, list]) => `${KIND_HEADING[kind] ?? kind}:\n` + list.map((f) => {
    const extra = f.kind === 'claim' && f.attribution?.length ? ` (always say where it comes from: ${f.attribution[0]})` : ''
    return `- ${f.title}: ${f.body}${extra}`
  }).join('\n'))
  return { text: blocks.join('\n\n'), keys: kept.map(({ f }) => f.key ?? f.id), words }
}

/** The pillars, with how far each is behind its target share. */
export function pillarText(pillars, gaps = []) {
  const gapOf = new Map(gaps.map((g) => [g.code, g]))
  return pillars.filter((p) => p.active !== false).map((p) => {
    const g = gapOf.get(p.code)
    const share = g ? ` (target ${Math.round(p.target_share * 100)}%, recent ${Math.round(g.actual * 100)}%)` : ` (target ${Math.round(p.target_share * 100)}%)`
    return `- ${p.code}. ${p.name}${share}: ${p.purpose} Topics: ${(p.topics ?? []).join('; ')}.`
  }).join('\n')
}

const KNOWN_KINDS = new Set(['positioning', 'service', 'audience', 'problem', 'cta', 'objection', 'not_offered', 'rule'])

/** The parts of the memory the checks enforce, from the same facts the agents
    read, so what the writer is told and what the checker holds it to are
    one list. */
export function rulesFrom(facts) {
  const approved = facts.filter((f) => (f.status ?? 'approved') === 'approved')
  const terms = []
  for (const f of approved.filter((x) => x.kind === 'term_avoid')) {
    const severity = (f.tags ?? []).includes('warn') ? 'warn' : 'block'
    for (const t of f.tags ?? []) if (t !== 'block' && t !== 'warn') terms.push({ term: t, severity, advice: f.body, key: f.key ?? f.id })
  }
  return {
    terms,
    claims: approved.filter((f) => f.kind === 'claim' || f.kind === 'example'),
    /* Figures stated as facts about the business ("a thirty-minute call").
       The voice rules quote figures only as examples of style ("twelve hours
       a month beats significant effort"), so they support nothing. */
    known: approved.filter((f) => KNOWN_KINDS.has(f.kind)),
    notOffered: approved.filter((f) => f.kind === 'not_offered'),
  }
}

/* ---------- a brand that builds on another ----------
   Alex's own accounts (slug alex) inherit n.abl's memory: what n.abl does
   and does not do, its approved claims, its rules and words. So the claims
   check holds Alex's posts to the same evidence, and nothing has to be kept in
   step by hand. The worked example comes too: its figures are the only
   ones a post may use besides the claims, and they are as true on Alex's
   account as on n.abl's. Two kinds stay with their own brand: n.abl's visual
   facts (its faceless graphics) and its campaigns. A fact with the same key
   in the child replaces the parent's, which is how Alex's "I, me, my"
   replaces n.abl's "we". */
export const NOT_INHERITED = new Set(['visual', 'campaign'])

export function inheritFacts(own = [], parent = []) {
  const mine = new Set(own.map((f) => f.key))
  const borrowed = parent
    .filter((f) => !NOT_INHERITED.has(f.kind) && !mine.has(f.key))
    .map((f) => ({ ...f, inherited: true }))
  return [...own, ...borrowed]
}
