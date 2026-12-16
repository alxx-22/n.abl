/* The decisions the orchestrator makes, as plain functions: what to work on,
   what comes after a step, when to stop and ask a person. No model is asked
   anything here. */

import { MAX_AUTO_REVISIONS } from './lifecycle.mjs'

const DAY = 86_400_000
const iso = (d) => new Date(d).toISOString().slice(0, 10)

/** How far each pillar is from its target share, over the pieces made or
    planned in the window. Rejected and archived ideas do not count: an idea
    nobody wanted has not served the pillar. */
export function pillarGaps(pillars, items, now = Date.now(), windowDays = 30) {
  const since = now - windowDays * DAY
  const counted = items.filter((i) => !['rejected', 'archived'].includes(i.state) && new Date(i.created_at).getTime() >= since)
  const total = counted.length
  return pillars.filter((p) => p.active !== false).map((p) => {
    const n = counted.filter((i) => i.pillar_code === p.code).length
    const actual = total ? n / total : 0
    return { code: p.code, name: p.name, target: Number(p.target_share), actual, gap: Number(p.target_share) - actual, count: n }
  }).sort((a, b) => b.gap - a.gap || a.code.localeCompare(b.code))
}

/** The next free publishing days on the cadence (ISO weekdays, Monday = 1),
    from tomorrow, skipping days already taken. */
export function suggestSlots({ cadence = { days: [2, 3, 4] }, taken = [], from = Date.now(), count = 1 }) {
  const days = new Set((cadence.days?.length ? cadence.days : [2, 3, 4]).map(Number))
  const busy = new Set(taken.map((d) => iso(d)))
  const out = []
  for (let t = from + DAY, guard = 0; out.length < count && guard < 400; t += DAY, guard++) {
    const wd = ((new Date(t).getUTCDay() + 6) % 7) + 1
    const d = iso(t)
    if (days.has(wd) && !busy.has(d)) { out.push(d); busy.add(d) }
  }
  return out
}

const words = (s) => new Set(String(s ?? '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w.length > 3))
const overlap = (a, b) => {
  const A = words(a), B = words(b)
  if (!A.size || !B.size) return 0
  let n = 0
  for (const w of A) if (B.has(w)) n++
  return n / Math.min(A.size, B.size)
}

/** Ideas that are not near copies of each other or of recent titles. */
export function freshIdeas(ideas, recentTitles = []) {
  const kept = []
  for (const idea of ideas) {
    const against = [...recentTitles, ...kept.map((k) => k.title)]
    if (against.some((t) => overlap(idea.title, t) >= 0.75)) continue
    kept.push(idea)
  }
  return kept
}

/** After the checks: revise, ask the editor, or hand to a person. */
export function afterCheck({ blocking, autoRevisions = 0, critiqued = false }) {
  if (blocking) return autoRevisions < MAX_AUTO_REVISIONS ? { task: 'revise', reason: 'checks' } : { state: 'awaiting_approval', reason: 'the checks still block after two revisions: a person must edit it' }
  if (!critiqued) return { task: 'critique' }
  return { state: 'awaiting_approval', reason: 'checks passed' }
}

/** After the editor: revise once more if it found something a reader would
    notice, otherwise hand to a person. */
export function afterCritique({ mustFix = 0, autoRevisions = 0 }) {
  if (mustFix > 0 && autoRevisions < MAX_AUTO_REVISIONS) return { task: 'revise', reason: 'critique' }
  return { state: 'awaiting_approval', reason: mustFix ? 'the editor still has points: shown for a person to judge' : 'the editor passed it' }
}

/** Which task kinds still make sense in a state. A task queued before a
    person moved the item on is dropped, not run. */
export const TASK_STATES = {
  research: ['research'], brief: ['brief'], draft: ['draft'], adapt: ['generation'],
  check: ['quality_check'], critique: ['quality_check'], revise: ['quality_check', 'draft'],
}
export const taskApplies = (kind, state) => (TASK_STATES[kind] ?? []).includes(state)

/** How long to wait before trying a task again: longer each time, and a busy
    model is not the task's fault (no attempt is counted for it). */
export function retryAfter(attempts, busy) {
  if (busy) return 10 * 60
  return Math.min(60 * 2 ** Math.max(0, attempts - 1), 3600)
}

export const MAX_ATTEMPTS = 3
