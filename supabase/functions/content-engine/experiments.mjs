/* ============================================================
   Testing wide: which style works on which platform.

   Two halves, both plain arithmetic so they can be checked by hand:

   compare() reads what was published and how it did, and gives every
   cell (a style on a platform, or a format, a hook or a method) an index
   against that platform's own average, with a verdict in words. Numbers
   are compared within a platform, never across: a like on LinkedIn and
   a like on Threads are not the same thing.

   plan() says what to make next. Until every cell has had PER_CELL
   posts it fills the emptiest cells first (explore). After that it
   mostly makes more of what is winning, by sampling each cell's index
   with its uncertainty (Thompson sampling), and keeps one pick in four
   for the least-tested cells, so a style that had bad luck early gets
   another go.

   Nothing here posts, and nothing here calls a model.
   ============================================================ */

import { STYLES, STYLE_BY_ID, FORMAT_FITS, fits } from './styles.mjs'
import { PLATFORMS } from './platforms.mjs'

export const PER_CELL = 3
/** A post's numbers are compared once it is this many days old. */
export const SETTLE_DAYS = 3
/** Pseudo-posts at the platform's average that every cell starts with, so
    one lucky post cannot make a style a winner. */
export const SHRINK = 2
const DAY = 86_400_000

/* A comment or a share asks more of a reader than a like, and a click to
   the site more again. The weights are shown on the page. */
export const WEIGHTS = { reactions: 1, comments: 3, shares: 4, saves: 3, clicks: 5 }

const num = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0)

/** Weighted engagement from one snapshot of a post's numbers. */
export function engagement(m = {}) {
  return Object.entries(WEIGHTS).reduce((sum, [k, w]) => sum + w * num(m[k]), 0)
}

export const VERDICTS = {
  untried: { label: 'Untried', help: 'Nothing published in it yet.' },
  too_early: { label: 'Too early', help: 'Not yet as many posts old enough to judge as the test asks for.' },
  double_down: { label: 'Double down', help: 'Well above this platform\'s average: make more.' },
  promising: { label: 'Promising', help: 'Above average so far.' },
  average: { label: 'Average', help: 'About this platform\'s average.' },
  weak: { label: 'Weak', help: 'Below average so far.' },
  drop: { label: 'Drop', help: 'Well below average after a fair run: stop making it here.' },
}

/* perCell is the test's own setting (content_setting 'experiment'), so a
   cell is judged after the number of posts the team asked for, the same
   number the planner fills it to. */
export function verdictFor({ posts = 0, n = 0, shrunk = null }, perCell = PER_CELL) {
  if (!posts) return 'untried'
  if (n < perCell || shrunk == null) return 'too_early'
  if (shrunk >= 1.3) return 'double_down'
  if (shrunk >= 1.1) return 'promising'
  if (shrunk <= 0.6 && n >= perCell + 2) return 'drop'
  if (shrunk <= 0.85) return 'weak'
  return 'average'
}

/** The cell a piece belongs to under a lens. */
export function keyOf(item, lens = 'style') {
  if (!item) return null
  if (lens === 'format') return item.format || null
  if (lens === 'hook') return item.brief?.hook_type || null
  if (lens === 'method') return item.brief?.methodology?.id || null
  return item.style || null
}

/**
 * How each cell did, against its platform's average.
 *
 * posts:     [{ id, item_id, platform, published_at, status }]
 * items:     { [item_id]: { style, format, code, brief } }
 * metrics:   { [post_id]: latest snapshot { impressions, reactions, comments, shares, saves, clicks } }
 * clicks:    { [post_id]: clicks on our own tracked link }
 * enquiries: { [post_id]: enquiries that arrived through its link }
 */
export function compare({ posts = [], items = {}, metrics = {}, clicks = {}, enquiries = {}, lens = 'style', now = Date.now(), perCell = PER_CELL }) {
  const byPlatform = {}
  for (const post of posts) {
    if (post.status !== 'published') continue
    const key = keyOf(items[post.item_id], lens)
    if (!key) continue
    const m = metrics[post.id]
    const old = now - Date.parse(post.published_at || '') >= SETTLE_DAYS * DAY
    // A click counted by the platform and by our own link is one click.
    const clicked = Math.max(num(m?.clicks), num(clicks[post.id]))
    const p = (byPlatform[post.platform] ??= { rows: [] })
    /* An article on our own site has no likes or shares: what it has is
       people reading it (content_article_numbers puts the reads in
       impressions), so reads are its number, compared per article. */
    const site = PLATFORMS[post.platform]?.own === true
    p.rows.push({
      key, settled: Boolean(m) && old,
      value: m ? (site ? num(m.impressions) : engagement({ ...m, clicks: clicked })) : 0,
      impressions: site ? 0 : num(m?.impressions), reads: site ? num(m?.impressions) : 0,
      clicks: clicked, enquiries: num(enquiries[post.id]),
    })
  }

  const platforms = {}
  for (const [platform, { rows }] of Object.entries(byPlatform)) {
    const settled = rows.filter((r) => r.settled)
    // A rate where every post says how many saw it; otherwise per post.
    // Our own site's reads are already the number, so always per article.
    const measure = !PLATFORMS[platform]?.own && settled.length && settled.every((r) => r.impressions > 0) ? 'rate' : 'per_post'
    const of = (r) => (measure === 'rate' ? r.value / r.impressions : r.value)
    const average = settled.length ? settled.reduce((s, r) => s + of(r), 0) / settled.length : null

    const cells = {}
    for (const r of rows) {
      const c = (cells[r.key] ??= { posts: 0, n: 0, total: 0, impressions: 0, reads: 0, clicks: 0, enquiries: 0 })
      c.posts++
      c.reads += r.reads
      c.clicks += r.clicks
      c.enquiries += r.enquiries
      c.impressions += r.impressions
      if (r.settled) { c.n++; c.total += of(r) }
    }
    for (const c of Object.values(cells)) {
      c.mean = c.n ? c.total / c.n : null
      c.index = c.n && average ? c.mean / average : null
      c.shrunk = c.index == null ? null : (c.n * c.index + SHRINK) / (c.n + SHRINK)
      c.verdict = verdictFor(c, perCell)
      delete c.total
    }
    platforms[platform] = {
      measure, average, settled: settled.length, posts: rows.length, cells,
      // With one kind of piece tested, every index is 1 by definition.
      comparable: Object.values(cells).filter((c) => c.n > 0).length >= 2,
    }
  }

  /* Across platforms: each platform's index, weighted by its judged
     posts. A platform where only one kind of piece has run says nothing
     about which is better (its index is 1 by definition), so it adds to
     the counts but not to the index. */
  const overall = {}
  for (const p of Object.values(platforms)) {
    for (const [key, c] of Object.entries(p.cells)) {
      const o = (overall[key] ??= { posts: 0, n: 0, weighted: 0, platforms: 0, clicks: 0, enquiries: 0 })
      o.posts += c.posts
      o.clicks += c.clicks
      o.enquiries += c.enquiries
      if (p.comparable && c.shrunk != null) { o.n += c.n; o.weighted += c.n * c.shrunk; o.platforms++ }
    }
  }
  for (const o of Object.values(overall)) {
    o.shrunk = o.n ? o.weighted / o.n : null
    o.verdict = verdictFor(o, perCell)
    delete o.weighted
  }
  return { lens, platforms, overall, weights: WEIGHTS }
}

/** The database's rows as compare() takes them. The Tests page and the
    planner both go through this, so they agree on what counts.

    items:    content_item rows (id, code, style, format, brief...)
    posts:    content_post rows (id, item_id, platform, status, published_at, link_slug)
    numbers:  content_post_numbers rows (the newest snapshot per post)
    stats:    content_link_stats rows (slug, clicks)
    messages: inbound_message rows (tier, meta) from the site form; one
              whose utm tags name a piece's code and a platform is an
              enquiry that post brought in */
export function gather({ items = [], posts = [], numbers = [], stats = [], messages = [] } = {}) {
  const metrics = Object.fromEntries(numbers.map((m) => [m.post_id, m]))
  const bySlug = Object.fromEntries(stats.map((s) => [s.slug, num(s.clicks)]))
  const clicks = Object.fromEntries(posts.filter((p) => p.link_slug).map((p) => [p.id, bySlug[p.link_slug] ?? 0]))
  const code = Object.fromEntries(items.map((i) => [i.id, i.code]))
  const postFor = new Map(posts.map((p) => [`${code[p.item_id]}|${p.platform}`, p.id]))
  const enquiries = {}
  for (const m of messages) {
    // Spam and job seekers are not enquiries, whichever post they came from.
    if (!['hot', 'warm', 'cold'].includes(m.tier)) continue
    const u = m.meta?.utm ?? {}
    const id = postFor.get(`${u.utm_campaign}|${u.utm_source}`)
    if (id) enquiries[id] = (enquiries[id] ?? 0) + 1
  }
  return { items: Object.fromEntries(items.map((i) => [i.id, i])), posts, metrics, clicks, enquiries }
}

/* ---------- planning ---------- */

/** A seeded random number generator, so a plan can be checked. */
export function rng(seed = 1) {
  let a = (typeof seed === 'number' ? seed : [...String(seed)].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 2654435761), 1)) >>> 0
  return () => {
    a = (a + 0x6D2B79F5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const normal = (rand) => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand())

const cellId = (style, platform) => `${style}|${platform}`
const TESTED_FORMATS = ['post', 'thread', 'carousel', 'script', 'article']

/**
 * What to make next.
 *
 * counts:  { 'style|platform': pieces published or already planned }
 * results: compare(...) under the style lens, for the exploit phase
 * scripts: how many recorded videos Alex is up for in this plan
 * articles: how many full articles in this plan. An article reaches more
 *          platforms than anything else (our site and a teaser on each
 *          network), so without a cap it would win every explore pick.
 * recent:  style ids of the last few pieces, newest first, so the plan
 *          does not run the same style twice in a row
 * formats: the formats the team allows (content_setting 'formats')
 *
 * Returns [{ style, format, platforms, phase, why }].
 */
export function plan({
  styles = STYLES.map((s) => s.id), platforms = Object.keys(FORMAT_FITS), counts = {}, results = null,
  count = 5, perCell = PER_CELL, scripts = 1, articles = 1, recent = [], seed = 1, formats = null,
} = {}) {
  const rand = rng(seed)
  const have = { ...counts }
  const last = [...recent]
  let videos = Math.max(0, scripts)
  let long = Math.max(0, articles)
  const out = []
  const active = styles.filter((s) => STYLE_BY_ID[s])
  const label = (ps) => ps.map((p) => PLATFORMS[p]?.label ?? p).join(', ')

  for (let i = 0; i < count; i++) {
    const candidates = []
    for (const style of active) {
      for (const format of STYLE_BY_ID[style].formats) {
        if (!TESTED_FORMATS.includes(format)) continue
        if (formats && !formats.includes(format)) continue
        if (format === 'script' && videos <= 0) continue
        if (format === 'article' && long <= 0) continue
        const where = platforms.filter((p) => fits(style, format, p))
        if (!where.length) continue
        candidates.push({ style, format, where })
      }
    }
    if (!candidates.length) break

    /* Explore: the cells furthest short of a fair run. */
    const short = candidates
      .map((c) => {
        const open = c.where.filter((p) => (have[cellId(c.style, p)] ?? 0) < perCell)
        const deficit = open.reduce((s, p) => s + perCell - (have[cellId(c.style, p)] ?? 0), 0)
        const repeat = last.slice(0, 2).includes(c.style) ? perCell * 2 : 0
        return { ...c, open, score: deficit - repeat + rand() * 0.5 }
      })
      .filter((c) => c.open.length)

    let pick = null
    let phase = 'explore'
    if (short.length) {
      short.sort((a, b) => b.score - a.score)
      pick = { ...short[0], to: short[0].open }
    } else if (!results || i % 4 === 3) {
      /* Every cell has had its run. One pick in four (and every pick until
         there are results to go on) goes to the least-tested piece. */
      const least = candidates.map((c) => {
        const mean = c.where.reduce((s, p) => s + (have[cellId(c.style, p)] ?? 0), 0) / c.where.length
        const repeat = last[0] === c.style ? perCell : 0
        return { ...c, to: c.where, score: -mean - repeat + rand() * 0.1 }
      })
      least.sort((a, b) => b.score - a.score)
      pick = least[0]
    } else {
      /* Exploit: sample each platform's index with its uncertainty, leave
         out what has been judged a drop there, and take the best piece. */
      phase = 'exploit'
      const scored = candidates.map((c) => {
        const keep = c.where.filter((p) => results?.platforms?.[p]?.cells?.[c.style]?.verdict !== 'drop')
        if (!keep.length) return null
        const draws = keep.map((p) => {
          const cell = results?.platforms?.[p]?.cells?.[c.style]
          const mean = cell?.shrunk ?? 1
          const sd = 0.35 / Math.sqrt(Math.max(cell?.n ?? 0, 1))
          return mean + sd * normal(rand)
        })
        // Not the same style twice running, but a winner may come round
        // again every other piece.
        const repeat = last[0] === c.style ? 0.5 : 0
        return { ...c, to: keep, score: draws.reduce((s, x) => s + x, 0) / draws.length - repeat }
      }).filter(Boolean)
      if (!scored.length) break
      scored.sort((a, b) => b.score - a.score)
      pick = scored[0]
    }

    const before = pick.to.map((p) => have[cellId(pick.style, p)] ?? 0)
    for (const p of pick.to) have[cellId(pick.style, p)] = (have[cellId(pick.style, p)] ?? 0) + 1
    if (pick.format === 'script') videos--
    if (pick.format === 'article') long--
    last.unshift(pick.style)
    const s = STYLE_BY_ID[pick.style]
    out.push({
      style: pick.style, format: pick.format, platforms: pick.to, phase,
      why: phase === 'explore'
        ? `Tests ${s.label.toLowerCase()} as a ${pick.format} on ${label(pick.to)} (${Math.min(...before)} of ${perCell} posts there so far).`
        : `${s.label} is doing well on ${label(pick.to)}: more of what works.`,
    })
  }
  return out
}

/** Pieces published or planned, per style and platform, for plan(). An
    idea nobody picked up in three weeks no longer holds its cell. */
export function countCells(items = [], now = Date.now()) {
  const counts = {}
  for (const item of items) {
    if (!item.style || ['rejected', 'archived', 'failed'].includes(item.state)) continue
    if (item.state === 'idea' && now - Date.parse(item.created_at || '') > 21 * DAY) continue
    for (const p of item.platforms ?? []) counts[cellId(item.style, p)] = (counts[cellId(item.style, p)] ?? 0) + 1
  }
  return counts
}

/** Could a style go to a platform in any format being tested? */
export const fitsAny = (style, platform) =>
  Boolean(STYLE_BY_ID[style]?.formats.some((f) => TESTED_FORMATS.includes(f) && fits(style, f, platform)))
