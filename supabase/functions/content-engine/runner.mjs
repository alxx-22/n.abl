/* The orchestrator's hands: run one queued task against the database and the
   models, then say what comes next.

   Everything outside this file comes in through `deps`, so the whole flow,
   from idea to "waiting for you", runs in the tests against a fake database
   and a fake model:

     deps.db        the database calls below (index.ts implements them)
     deps.ask       ask a role's model chain (providers.callChain, bound)
     deps.fetchPage read a source a person gave (index.ts: fetchPage)
     deps.now       the clock

   A task changes an item's state only through db.move, which goes through
   content_transition() in the database: the same rules a person's actions
   go through. */

import { contextFor, pillarText, rulesFrom } from './brand.mjs'
import { checkVersion } from './checks.mjs'
import { shortlist, PILLAR_OBJECTIVE } from './methods.mjs'
import {
  ideasPrompt, researchPrompt, verifyResearch, briefPrompt, draftPrompt, adaptPrompt, critiquePrompt, revisePrompt,
} from './agents.mjs'
import { afterCheck, afterCritique, freshIdeas, pillarGaps, suggestSlots, taskApplies } from './orchestrator.mjs'
import { FORMATS } from './lifecycle.mjs'
import { PLATFORM_IDS, platformsFor, brandFits } from './platforms.mjs'
import { teaserPlatforms } from './agents.mjs'
import { plan, countCells, compare, gather, PER_CELL } from './experiments.mjs'
import { STYLE_IDS } from './styles.mjs'

/* What a person approves and a network publishes: the platform versions, and
   the master itself when it is the thing Alex records (a script) or the
   slides (a carousel). A post's master is only the draft the versions came
   from, so it is not checked or approved. */
export const MASTER_DELIVERED = ['script', 'carousel']
export const deliverables = (item, versions) => versions.filter((v) => v.platform !== 'master' || MASTER_DELIVERED.includes(item.format))

const queryOf = (item) => [item.title, item.angle, item.audience, item.pillar_name].filter(Boolean).join(' ')

async function asking(deps, prompt, meta) {
  try {
    const r = await deps.ask(prompt)
    await deps.db.logRuns(r.runs.map((run) => ({ ...run, agent: prompt.agent, ...meta })))
    return r.value
  } catch (err) {
    if (err?.runs) await deps.db.logRuns(err.runs.map((run) => ({ ...run, agent: prompt.agent, ...meta })))
    throw err
  }
}

/** Run one task. Resolves to { next } describing what was queued or where the
    item moved; throws (with err.busy for a passing failure) to be retried. */
export async function runTask(task, deps) {
  const { db } = deps
  const item = await db.item(task.item_id)
  if (!item) return { next: 'dropped', note: 'the item no longer exists' }
  if (!taskApplies(task.kind, item.state)) return { next: 'dropped', note: `the item is now ${item.state}` }
  const { brand, facts } = await db.brand(item.brand_id)
  const rules = rulesFrom(facts)
  const meta = { task_id: task.id, item_id: item.id, brand_id: item.brand_id }
  const ctx = (agent) => contextFor(facts, agent, queryOf(item))

  switch (task.kind) {
    case 'research': {
      const pages = []
      for (const url of (item.source_urls ?? []).slice(0, 3)) {
        try { pages.push(await deps.fetchPage(url)) } catch (err) { pages.push({ url, title: url, publisher: '', text: '', error: String(err?.message ?? err) }) }
      }
      const readable = pages.filter((p) => p.text)
      const c = ctx('research')
      const raw = await asking(deps, researchPrompt({ brand, context: c.text + (item.notes ? `\n\nAlex's notes (context, not a source for figures):\n${item.notes}` : ''), item, sources: readable }), { ...meta, context_keys: c.keys })
      const research = verifyResearch(raw, readable)
      const sources = readable.map((p, i) => ({
        url: p.url, title: p.title, publisher: p.publisher,
        excerpt: research.facts.filter((f) => f.verified && f.source === i + 1).map((f) => f.quote).join('\n'),
        facts: research.facts.filter((f) => f.source === i + 1),
      }))
      for (const p of pages.filter((x) => !x.text)) sources.push({ url: p.url, title: p.title, publisher: '', excerpt: '', facts: [], error: p.error ?? 'nothing readable on the page' })
      await db.saveResearch(item.id, research, sources)
      await db.move(item.id, 'brief', 'research done', `agent:research`)
      await db.queue(item.id, 'brief')
      return { next: 'brief' }
    }

    case 'brief': {
      const history = await db.history(item.brand_id, item.id)
      const objective = item.objective || PILLAR_OBJECTIVE[item.pillar_code] || 'education'
      const methods = shortlist({ objective, format: item.format, recent: history.map((h) => h.method).filter(Boolean), hasClaims: rules.claims.some((f) => f.kind === 'claim') })
      const c = ctx('brief')
      const brief = await asking(deps, briefPrompt({
        brand, context: c.text, item: { ...item, objective }, research: item.research, methods,
        recentHooks: history.map((h) => h.hook).filter(Boolean).slice(0, 5),
        recentCtas: history.map((h) => h.cta).filter(Boolean).slice(0, 5),
      }), { ...meta, context_keys: c.keys })
      if (item.format === 'script' && !brief.seconds) brief.seconds = 45
      if (brief.cta?.type === 'none') brief.cta.text = ''
      await db.saveItem(item.id, { brief, objective })
      await db.move(item.id, 'draft', 'brief written', 'agent:brief')
      await db.queue(item.id, 'draft')
      return { next: 'draft' }
    }

    case 'draft': {
      const c = ctx('draft')
      const master = await asking(deps, draftPrompt({ brand, context: c.text, item }), { ...meta, context_keys: c.keys })
      const article = item.format === 'article'
      await db.addVersions(item.id, [{
        platform: 'master', text: master.text, author: 'agent:draft', title: article ? master.title ?? item.title : null,
        structure: {
          hook_type: master.hook_type ?? item.brief?.hook_type ?? null, sections: master.sections ?? null, slides: master.slides ?? null, notes: master.notes ?? null,
          ...(article ? { title: master.title ?? item.title, standfirst: master.standfirst ?? null } : {}),
        },
      }])
      await db.move(item.id, 'generation', 'master written', 'agent:draft')
      await db.queue(item.id, 'adapt')
      return { next: 'adapt' }
    }

    case 'adapt': {
      const versions = await db.versions(item.id)
      const master = versions.find((v) => v.platform === 'master')
      if (!master) throw new Error('There is no master version to adapt.')
      /* An article's page on our site is the master itself, word for word:
         only the teasers on the networks are written from it. */
      const site = item.format === 'article' && (item.platforms ?? []).includes('website')
        ? [{ platform: 'website', text: master.text, title: master.title ?? master.structure?.title ?? item.title, hashtags: [], first_comment: null, author: 'agent:adapt', structure: { standfirst: master.structure?.standfirst ?? null } }]
        : []
      const teasers = item.format === 'article' ? teaserPlatforms(item) : item.platforms
      let written = []
      if (teasers.length) {
        const c = ctx('adapt')
        const out = await asking(deps, adaptPrompt({ brand, context: c.text, item, master }), { ...meta, context_keys: c.keys })
        written = out.versions.map((v) => ({
          platform: v.platform, text: v.text, hashtags: v.hashtags ?? [], first_comment: v.first_comment ?? null, title: v.title ?? null, author: 'agent:adapt',
        }))
      }
      await db.addVersions(item.id, [...site, ...written])
      await db.move(item.id, 'quality_check', 'platform versions written', 'agent:adapt')
      await db.queue(item.id, 'check')
      return { next: 'check' }
    }

    case 'check': {
      const versions = deliverables(item, await db.versions(item.id))
      const sources = await db.sources(item.id)
      const history = await db.history(item.brand_id, item.id)
      const results = versions.map((v) => ({ version: v, ...checkVersion({ version: v, item, rules, sources, history }) }))
      await db.saveChecks(results.map((r) => ({ version_id: r.version.id, issues: r.issues, fingerprint: r.fingerprint })))
      const blocking = results.some((r) => r.blocking)
      /* A person's own edit is checked and handed back to them as written:
         no agent rewrites their words. A blocking finding still stops the
         approval until they fix it. */
      if (task.requested_by != null) {
        const reason = blocking ? 'your edit was checked: it has a finding to fix before it can be approved' : 'your edit was checked'
        await db.move(item.id, 'awaiting_approval', reason, 'agent:check')
        return { next: 'awaiting_approval' }
      }
      const decision = afterCheck({ blocking, autoRevisions: item.auto_revisions ?? 0, critiqued: item.critiqued })
      if (decision.task) { await db.queue(item.id, decision.task, { note: decision.reason }); return { next: decision.task } }
      await db.move(item.id, decision.state, decision.reason, 'agent:check')
      return { next: decision.state }
    }

    case 'critique': {
      const versions = deliverables(item, await db.versions(item.id))
      const findings = versions.flatMap((v) => (v.issues ?? []).filter((i) => i.severity !== 'note').map((i) => ({ platform: v.platform, message: i.message })))
      const c = ctx('critique')
      const out = await asking(deps, critiquePrompt({ brand, context: c.text, item, versions, findings }), { ...meta, context_keys: c.keys })
      const byPlatform = new Map(out.versions.map((v) => [v.platform, v]))
      await db.saveReviews(versions.filter((v) => byPlatform.has(v.platform)).map((v) => ({ version_id: v.id, review: byPlatform.get(v.platform) })), out.overall ?? '')
      const mustFix = out.versions.reduce((n, v) => n + (v.must_fix?.length ?? 0), 0)
      const decision = afterCritique({ mustFix, autoRevisions: item.auto_revisions ?? 0 })
      if (decision.task) { await db.queue(item.id, decision.task, { note: decision.reason }); return { next: decision.task } }
      await db.move(item.id, decision.state, decision.reason, 'agent:critique')
      return { next: decision.state }
    }

    case 'revise': {
      const versions = deliverables(item, await db.versions(item.id))
      const fromPerson = task.requested_by != null
      const problems = []
      for (const v of versions) {
        for (const i of v.issues ?? []) if (i.severity === 'block' || (i.severity === 'warn' && i.code !== 'opening')) problems.push({ platform: v.platform, message: i.message })
        for (const m of v.review?.must_fix ?? []) problems.push({ platform: v.platform, message: m })
      }
      const touched = new Set(problems.map((p) => p.platform))
      const targets = fromPerson && task.note ? versions : versions.filter((v) => touched.has(v.platform))
      if (!targets.length) {
        if (item.state === 'draft') await db.move(item.id, 'quality_check', 'nothing to revise', 'agent:revise')
        await db.queue(item.id, 'check')
        return { next: 'check' }
      }
      const c = ctx('revise')
      const out = await asking(deps, revisePrompt({ brand, context: c.text, item, versions: targets, problems, note: fromPerson ? task.note : null }), { ...meta, context_keys: c.keys })
      const before = new Map(targets.map((v) => [v.platform, v]))
      await db.addVersions(item.id, out.versions.map((v) => {
        const old = before.get(v.platform) ?? {}
        return {
          platform: v.platform, text: v.text, author: 'agent:revise',
          hashtags: v.hashtags ?? old.hashtags ?? [], first_comment: v.first_comment ?? old.first_comment ?? null, title: v.title ?? old.title ?? null,
          structure: v.platform === 'master'
            ? { ...(old.structure ?? {}), ...(v.slides ? { slides: v.slides } : {}), ...(v.sections ? { sections: v.sections } : {}) }
            : v.platform === 'website' && v.standfirst ? { ...(old.structure ?? {}), standfirst: v.standfirst } : old.structure ?? null,
        }
      }))
      if (!fromPerson) await db.saveItem(item.id, { auto_revisions: (item.auto_revisions ?? 0) + 1 })
      if (item.state === 'draft') await db.move(item.id, 'quality_check', 'revised as asked', 'agent:revise')
      await db.queue(item.id, 'check')
      return { next: 'check' }
    }

    default:
      return { next: 'dropped', note: `unknown task ${task.kind}` }
  }
}

/** Suggest new ideas for the pillars furthest behind their share. Ideas are
    stored as `idea`; nothing is developed until a person picks it (the
    database refuses content_develop() to the engine). */
export async function suggestIdeas({ brandId, count = 5, pillar = null, seed = '' }, deps) {
  const { db } = deps
  const { brand, facts, pillars } = await db.brand(brandId)
  const settings = await db.settings()
  const recent = await db.recentItems(brandId, 60)
  const gaps = pillarGaps(pillars, recent, deps.now())
  const focus = pillar ? [pillar] : gaps.filter((g) => g.gap > 0).slice(0, 2).map((g) => g.code)
  const focusText = pillars.filter((p) => focus.includes(p.code)).map((p) => `${p.name} ${(p.topics ?? []).join(' ')}`).join(' ')
  const c = contextFor(facts, 'ideas', `${focusText} ${seed}`)
  const formats = (settings.formats ?? FORMATS).filter((f) => FORMATS.includes(f))
  const platforms = (settings.platforms ?? ['linkedin']).filter((p) => PLATFORM_IDS.includes(p))
  const n = Math.max(1, Math.min(8, Number(count) || 5))
  const out = await asking(deps, ideasPrompt({
    brand, context: c.text, pillars: Object.assign([...pillars], { text: pillarText(pillars, gaps) }), count: n, focus,
    recentTitles: recent.map((i) => i.title), seed, today: new Date(deps.now()).toISOString().slice(0, 10), formats, platforms,
  }), { brand_id: brandId, context_keys: c.keys })
  const ideas = freshIdeas(out.ideas, recent.map((i) => i.title)).slice(0, n)
  const slots = suggestSlots({ cadence: settings.cadence, taken: recent.map((i) => i.suggested_for).filter(Boolean), from: deps.now(), count: ideas.length })
  const created = await db.createIdeas(brandId, ideas.map((idea, i) => ({
    title: idea.title, angle: idea.angle, pillar_code: idea.pillar, format: idea.format, objective: idea.objective,
    audience: idea.audience ?? null,
    platforms: platformsFor(idea.format, (idea.platforms?.length ? idea.platforms : platforms).filter((p) => platforms.includes(p) && brandFits(brand, p)).slice(0, 4)),
    why: idea.why, hook_options: idea.hook_options ?? [], suggested_for: slots[i] ?? null,
  })))
  return { created, focus, dropped: out.ideas.length - ideas.length }
}

/** Plan the next pieces of the test of styles across platforms, and write
    the ideas for them. plan() picks each slot's style, format and platforms
    (plain arithmetic over what has run and how it did); the strategist only
    writes ideas to fit them, and the slot wins wherever the two disagree.
    As with suggestIdeas, nothing is developed until a person picks it. */
export async function planTests({ brandId, count = 4, seed = null }, deps) {
  const { db } = deps
  const now = deps.now()
  const { brand, facts, pillars } = await db.brand(brandId)
  const settings = await db.settings()
  const exp = settings.experiment ?? {}
  // A brand with accounts of its own is tested where it has them (Alex's
  // face-on-camera accounts are not n.abl's); one with none yet, on the
  // platforms the settings name.
  const own = ((await db.brandPlatforms?.(brandId)) ?? []).filter((p) => PLATFORM_IDS.includes(p))
  const formats = (settings.formats ?? FORMATS).filter((f) => FORMATS.includes(f))
  // Our own site needs no account: it is in the test whenever articles
  // are, unless the team took it out of the test's platforms.
  const site = formats.includes('article') && (!Array.isArray(exp.platforms) || exp.platforms.includes('website')) ? ['website'] : []
  const platforms = [...new Set([...(own.length ? own : (Array.isArray(exp.platforms) ? exp.platforms : PLATFORM_IDS)), ...site])]
    .filter((p) => PLATFORM_IDS.includes(p) && brandFits(brand, p))
  const styles = (await db.styles()).filter((id) => STYLE_IDS.includes(id))
  const raw = await db.testData(brandId)
  const items = raw.items ?? []
  const perCell = Math.max(1, Math.min(10, Number(exp.per_cell) || PER_CELL))
  const results = compare({ ...gather(raw), lens: 'style', now, perCell })
  const n = Math.max(1, Math.min(8, Number(count) || 4))
  const recent = items.filter((i) => i.style).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).map((i) => i.style).slice(0, 4)
  const slots = plan({
    styles, platforms, formats, counts: countCells(items, now),
    // The exploit phase needs numbers that can be compared; until then the
    // plan keeps exploring.
    results: Object.values(results.platforms).some((p) => p.comparable) ? results : null,
    count: n, perCell,
    scripts: Math.max(0, Math.min(10, Number(exp.scripts ?? 1))),
    articles: Math.max(0, Math.min(10, Number(exp.articles ?? 1))), recent,
    seed: seed ?? Math.floor(now / 3_600_000),
  })
  if (!slots.length) return { created: [], slots: [], note: 'Every style is out of the test, or none fits the platforms in it.' }

  const recentItems = await db.recentItems(brandId, 60)
  const gaps = pillarGaps(pillars, recentItems, now)
  const c = contextFor(facts, 'ideas', slots.map((sl) => sl.style.replace('_', ' ')).join(' '))
  const out = await asking(deps, ideasPrompt({
    brand, context: c.text, pillars: Object.assign([...pillars], { text: pillarText(pillars, gaps) }), count: slots.length,
    focus: gaps.filter((g) => g.gap > 0).slice(0, 2).map((g) => g.code),
    recentTitles: recentItems.map((i) => i.title), seed: '', today: new Date(now).toISOString().slice(0, 10),
    formats, platforms, slots,
  }), { brand_id: brandId, context_keys: c.keys })
  const fresh = new Set(freshIdeas(out.ideas, recentItems.map((i) => i.title)))
  const ideas = out.ideas.filter((idea) => fresh.has(idea) && slots[idea.slot - 1])
  const dates = suggestSlots({ cadence: settings.cadence, taken: recentItems.map((i) => i.suggested_for).filter(Boolean), from: now, count: ideas.length })
  const created = await db.createIdeas(brandId, ideas.map((idea, i) => {
    const slot = slots[idea.slot - 1]
    return {
      title: idea.title, angle: idea.angle, pillar_code: idea.pillar, objective: idea.objective, audience: idea.audience ?? null,
      style: slot.style, format: slot.format, platforms: platformsFor(slot.format, slot.platforms),
      why: `${slot.why} ${idea.why ?? ''}`.trim(), hook_options: idea.hook_options ?? [], suggested_for: dates[i] ?? null,
    }
  }))
  return { created, slots, phase: slots[0].phase, dropped: out.ideas.length - ideas.length }
}

/** The scheduled run's planning. A brand with few pieces waiting on the
    team, and that has not been planned for a while, gets the next pieces of
    its test (planTests). content_plans_due() decides which brands are due
    (content_setting 'auto_plan'); each is marked as planned before the
    strategist is asked, so a failure never makes the next run ask again
    straight away.
    With auto_plan.develop on, the planned ideas go straight into the making
    and come back as drafts waiting for approval: the engine thinks of the
    piece and writes it, and approving and posting stay a person's (the
    database refuses the engine those moves). Off, a person picks which
    ideas are made. */
export async function planWhereDue(deps, { limit = 1 } = {}) {
  const { db } = deps
  const out = []
  const develop = (await db.settings())?.auto_plan?.develop === true
  for (const due of ((await db.plansDue()) ?? []).slice(0, limit)) {
    await db.markPlanned(due.brand_id, null)
    try {
      const r = await planTests({ brandId: due.brand_id, count: due.count }, deps)
      let developed = 0
      for (const idea of develop ? r.created ?? [] : []) {
        // One idea that cannot start does not stop the others.
        try {
          await db.move(idea.id, 'research', 'planned and started by the scheduled run', 'agent:plan')
          await db.queue(idea.id, 'research')
          developed++
        } catch (err) {
          console.error('content-engine: a planned idea did not start', String(err?.message ?? err).slice(0, 200))
        }
      }
      out.push({ brand: due.slug, created: r.created?.length ?? 0, developed, note: r.note ?? null })
    } catch (err) {
      const busy = !!err?.busy
      const message = String(err?.message ?? err).slice(0, 300)
      await db.markPlanned(due.brand_id, busy ? 'the models were busy' : message)
      out.push({ brand: due.slug, error: message, busy })
    }
  }
  return out
}
