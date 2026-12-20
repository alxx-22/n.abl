#!/usr/bin/env node
/* ============================================================
   Testing wide — the styles list, the scoring and the planner
   (supabase/functions/content-engine/styles.mjs, experiments.mjs).
   Plain arithmetic, so every figure here can be worked out by hand.

   Usage: node scripts/check-content-experiments.mjs
   ============================================================ */

import { STYLES, STYLE_IDS, FORMAT_FITS, fits } from '../supabase/functions/content-engine/styles.mjs'
import { engagement, compare, plan, countCells, verdictFor, keyOf, fitsAny, rng, PER_CELL, SETTLE_DAYS, WEIGHTS } from '../supabase/functions/content-engine/experiments.mjs'
import { PLATFORM_IDS } from '../supabase/functions/content-engine/platforms.mjs'
import { FORMATS } from '../supabase/functions/content-engine/lifecycle.mjs'

let pass = 0, fail = 0
const ok = (name, cond, detail = '') => {
  if (cond) { pass++; console.log(`  ✓ ${name}`) } else { fail++; console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`) }
}
const section = (s) => console.log(`\n${s}`)
const DAY = 86_400_000
const NOW = Date.parse('2027-02-01T12:00:00Z')
const ago = (d) => new Date(NOW - d * DAY).toISOString()

section('Styles')
ok('every style has a unique id, a label, a summary and a guide for the writer', new Set(STYLE_IDS).size === STYLES.length
  && STYLES.every((s) => /^[a-z_]{2,40}$/.test(s.id) && s.label && s.summary && s.guide.length > 40))
ok('every style is made in formats the engine knows', STYLES.every((s) => s.formats.length && s.formats.every((f) => FORMATS.includes(f))))
ok('no style asks for a figure, a client or a promise', STYLES.every((s) => !/\d+%|£\d|guarantee|client name/i.test(s.guide)))
ok('every platform says which formats it takes, and nothing else is listed', Object.keys(FORMAT_FITS).sort().join() === [...PLATFORM_IDS].sort().join())
ok('video-only platforms take only scripts', FORMAT_FITS.tiktok.join() === 'script' && FORMAT_FITS.youtube.join() === 'script')
ok('Instagram needs an image or a video, so never a text post', !FORMAT_FITS.instagram.includes('post'))
ok('a style fits a platform only in a format both allow', fits('how_to', 'post', 'linkedin') && !fits('how_to', 'post', 'tiktok') && fits('how_to', 'script', 'tiktok') && !fits('question', 'script', 'tiktok'))
ok('every style can go somewhere', STYLE_IDS.every((s) => PLATFORM_IDS.some((p) => fitsAny(s, p))))

section('Scoring one post')
ok('engagement weights a comment, a share and a click above a like', engagement({ reactions: 10, comments: 2, shares: 1, saves: 0, clicks: 1 }) === 10 + 6 + 4 + 5)
ok('missing and negative numbers count as nothing', engagement({ reactions: -3, comments: null }) === 0 && engagement() === 0)
ok('the weights are what the page will show', WEIGHTS.reactions === 1 && WEIGHTS.clicks === 5)

section('Comparing within a platform')
/* LinkedIn: four how-tos and four opinions, all settled. The how-tos get
   twice the engagement of the opinions. */
const items = {}
const posts = []
const metrics = {}
let k = 0
function publish({ style, platform, value, impressions = 0, daysAgo = 10, format = 'post', hook = 'question' }) {
  const id = `i${++k}`
  items[id] = { style, format, code: `c${k}`, brief: { hook_type: hook, methodology: { id: 'pas' } } }
  posts.push({ id: `p${k}`, item_id: id, platform, published_at: ago(daysAgo), status: 'published' })
  metrics[`p${k}`] = { reactions: value, impressions }
  return `p${k}`
}
for (let i = 0; i < 4; i++) publish({ style: 'how_to', platform: 'linkedin', value: 40 })
for (let i = 0; i < 4; i++) publish({ style: 'opinion', platform: 'linkedin', value: 20, hook: 'contrarian' })
const fresh = publish({ style: 'story', platform: 'linkedin', value: 500, daysAgo: 1 })
let r = compare({ posts, items, metrics, now: NOW })
let li = r.platforms.linkedin
ok('the platform average is over settled posts only', li.average === 30 && li.settled === 8, String(li.average))
ok('a post younger than the settling time is counted but not judged', li.cells.story.posts === 1 && li.cells.story.n === 0 && li.cells.story.verdict === 'too_early')
ok('without impressions on every post, it compares per post', li.measure === 'per_post')
ok('the how-to index is 40 / 30, shrunk toward 1 by two pseudo-posts', Math.abs(li.cells.how_to.index - 40 / 30) < 1e-9
  && Math.abs(li.cells.how_to.shrunk - (4 * (40 / 30) + 2) / 6) < 1e-9)
ok('so how-to is Promising and opinion Weak on LinkedIn', li.cells.how_to.verdict === 'promising' && li.cells.opinion.verdict === 'weak', `${li.cells.how_to.verdict} ${li.cells.opinion.verdict}`)
ok('two kinds of piece make the platform comparable', li.comparable === true)

/* Threads: two how-tos only, which is too early to call. */
publish({ style: 'how_to', platform: 'threads', value: 5 })
publish({ style: 'how_to', platform: 'threads', value: 7 })
r = compare({ posts, items, metrics, now: NOW })
ok('two posts are too early to judge', r.platforms.threads.cells.how_to.verdict === 'too_early')
ok('and one kind of piece is not comparable', r.platforms.threads.comparable === false)
ok('the across-platform view weights each platform by its judged posts', r.overall.how_to.posts === 6 && r.overall.how_to.n === 4 && r.overall.how_to.platforms === 1)

section('Rates, clicks and enquiries')
{
  const it = { a: { style: 'checklist', format: 'carousel' }, b: { style: 'tip', format: 'carousel' } }
  const ps = [
    { id: 'x1', item_id: 'a', platform: 'instagram', published_at: ago(5), status: 'published' },
    { id: 'x2', item_id: 'b', platform: 'instagram', published_at: ago(5), status: 'published' },
    { id: 'x3', item_id: 'b', platform: 'instagram', published_at: ago(5), status: 'failed' },
  ]
  const m = { x1: { reactions: 50, impressions: 1000, clicks: 2 }, x2: { reactions: 50, impressions: 500 } }
  const out = compare({ posts: ps, items: it, metrics: m, clicks: { x1: 3, x2: 1 }, enquiries: { x1: 1 }, now: NOW })
  const ig = out.platforms.instagram
  ok('with impressions on every post it compares rates', ig.measure === 'rate')
  ok('a click counted by the platform and by our link is one click (the larger)', ig.cells.checklist.clicks === 3 && ig.cells.tip.clicks === 1)
  ok('a failed post is not counted at all', ig.cells.tip.posts === 1)
  ok('the same engagement on half the impressions is twice the rate', Math.abs(ig.cells.tip.mean - 2 * ((50 + 5) / 1000)) < 1e-9 && Math.abs(ig.cells.checklist.mean - (50 + 15) / 1000) < 1e-9)
  ok('enquiries that came through the link are carried', ig.cells.checklist.enquiries === 1 && out.overall.checklist.enquiries === 1)
}

section('Verdicts')
ok('nothing published is Untried', verdictFor({ posts: 0 }) === 'untried')
ok(`under ${PER_CELL} judged posts is Too early, whatever the numbers`, verdictFor({ posts: 2, n: 2, shrunk: 3 }) === 'too_early')
ok('well above average is Double down', verdictFor({ posts: 3, n: 3, shrunk: 1.3 }) === 'double_down')
ok('Drop needs a longer run than a verdict does', verdictFor({ posts: 3, n: 3, shrunk: 0.5 }) === 'weak' && verdictFor({ posts: 5, n: 5, shrunk: 0.5 }) === 'drop')
ok('the test\'s own posts per cell decides when a cell is judged', verdictFor({ posts: 4, n: 4, shrunk: 1.3 }, 5) === 'too_early' && verdictFor({ posts: 5, n: 5, shrunk: 1.3 }, 5) === 'double_down'
  && verdictFor({ posts: 2, n: 2, shrunk: 1.3 }, 2) === 'double_down')
ok('and a longer test needs a longer run to drop', verdictFor({ posts: 5, n: 5, shrunk: 0.5 }, 5) === 'weak' && verdictFor({ posts: 7, n: 7, shrunk: 0.5 }, 5) === 'drop')
{
  const judged = compare({ posts, items, metrics, now: NOW, perCell: 99 })
  ok('compare passes the setting on to every cell', Object.values(judged.platforms).every((pl) => Object.values(pl.cells).every((c) => ['untried', 'too_early'].includes(c.verdict))))
}
ok('lenses: style, format, hook and method', keyOf(items.i1, 'style') === 'how_to' && keyOf(items.i1, 'format') === 'post' && keyOf(items.i1, 'hook') === 'question' && keyOf(items.i1, 'method') === 'pas')
{
  const byHook = compare({ posts, items, metrics, lens: 'hook', now: NOW })
  ok('the same posts compare by hook too', byHook.platforms.linkedin.cells.question.n === 4 && byHook.platforms.linkedin.cells.contrarian.n === 4)
}

section('Planning: explore first')
const first = plan({ count: 6, scripts: 1, seed: 7 })
ok('it plans the number asked for', first.length === 6)
ok('every pick explores while cells are empty', first.every((p) => p.phase === 'explore'))
ok('every platform in a pick fits its style and format', first.every((p) => p.platforms.length && p.platforms.every((pl) => fits(p.style, p.format, pl))))
ok('never the same style twice in a row', first.every((p, i) => i === 0 || p.style !== first[i - 1].style))
ok('no more recorded videos than Alex is up for', first.filter((p) => p.format === 'script').length <= 1)
ok('each says why, in words', first.every((p) => /^Tests .+ \(0 of 3 posts there so far\)\.$/.test(p.why)), first[0].why)
ok('the same seed gives the same plan', JSON.stringify(plan({ count: 6, scripts: 1, seed: 7 })) === JSON.stringify(first))
const noVideo = plan({ count: 30, scripts: 0, seed: 3 })
ok('with no videos, nothing goes to TikTok or YouTube, and Show it working is never planned', noVideo.every((p) => p.format !== 'script' && !p.platforms.includes('tiktok') && p.style !== 'demo'))
ok('a wide plan touches every style that can be made without a video', new Set(noVideo.map((p) => p.style)).size === STYLES.filter((s) => s.formats.some((f) => f !== 'script' && f !== 'article')).length)

/* A cell that already has its three is not picked again while others are empty. */
const full = Object.fromEntries(PLATFORM_IDS.map((p) => [`how_to|${p}`, 3]))
const skip = plan({ count: 10, scripts: 2, counts: full, seed: 2 })
ok('a style with a full run everywhere waits while others have none', skip.every((p) => p.style !== 'how_to'))

section('Planning: then more of what works')
const done = {}
for (const s of STYLE_IDS) for (const p of PLATFORM_IDS) if (fitsAny(s, p)) done[`${s}|${p}`] = 3
// Every style has had three posts on LinkedIn and come out average,
// except how-to (well above) and opinion (judged a drop).
const cells = Object.fromEntries(STYLE_IDS.map((s) => [s, { n: 3, shrunk: 1, verdict: 'average' }]))
cells.how_to = { n: 3, shrunk: 1.6, verdict: 'double_down' }
cells.opinion = { n: 5, shrunk: 0.4, verdict: 'drop' }
const results = { platforms: { linkedin: { cells } } }
const later = plan({ count: 8, scripts: 0, counts: done, results, platforms: ['linkedin'], seed: 11 })
ok('once every cell has had its run, most picks exploit', later.filter((p) => p.phase === 'exploit').length === 6)
ok('and one pick in four still explores the least tested', later.filter((p) => p.phase === 'explore').length === 2 && later[3].phase === 'explore' && later[7].phase === 'explore')
ok('the winner is picked most', later.filter((p) => p.style === 'how_to').length >= 3, later.map((p) => p.style).join(','))
ok('a style judged Drop on a platform is not made for it again', later.every((p) => !(p.style === 'opinion' && p.phase === 'exploit')))

section('Counting what is planned')
const counted = countCells([
  { style: 'how_to', platforms: ['linkedin', 'x'], state: 'published', created_at: ago(40) },
  { style: 'how_to', platforms: ['linkedin'], state: 'idea', created_at: ago(2) },
  { style: 'how_to', platforms: ['linkedin'], state: 'idea', created_at: ago(30) },
  { style: 'tip', platforms: ['linkedin'], state: 'archived', created_at: ago(2) },
  { style: null, platforms: ['linkedin'], state: 'published', created_at: ago(2) },
], NOW)
ok('published and fresh ideas hold their cells; stale ideas, archived pieces and unstyled ones do not', counted['how_to|linkedin'] === 2 && counted['how_to|x'] === 1 && !counted['tip|linkedin'])

section('Odds and ends')
const a = rng(5), b = rng(5)
ok('the random numbers are seeded', a() === b() && a() === b())
ok(`a post is judged after ${SETTLE_DAYS} days`, SETTLE_DAYS === 3)
ok('a fresh post nobody has measured yet is not judged', compare({ posts: [{ id: 'q', item_id: 'z', platform: 'x', published_at: ago(9), status: 'published' }], items: { z: { style: 'tip' } }, now: NOW }).platforms.x.cells.tip.n === 0)
ok('a story post published a day ago is still unjudged', r.platforms.linkedin.cells.story.n === 0 && fresh === 'p9')

section('Articles')
{
  const wide = plan({ count: 30, scripts: 0, seed: 5 })
  const arts = wide.filter((p) => p.format === 'article')
  ok('at most one article a plan unless the team asks for more', arts.length === 1, String(arts.length))
  ok('an article is tested on our own site and on networks that take a teaser', arts.every((p) => p.platforms.includes('website') && p.platforms.some((x) => x !== 'website') && !p.platforms.includes('tiktok') && !p.platforms.includes('youtube')), JSON.stringify(arts.map((p) => p.platforms)))
  ok('nothing but an article goes to our site', wide.filter((p) => p.format !== 'article').every((p) => !p.platforms.includes('website')))
  ok('with no articles asked for, none is planned', plan({ count: 30, scripts: 0, articles: 0, seed: 5 }).every((p) => p.format !== 'article' && !p.platforms.includes('website')))
  ok('more articles when the team asks', plan({ count: 30, scripts: 0, articles: 3, seed: 5 }).filter((p) => p.format === 'article').length === 3)
  const posts = [1, 2, 3].map((n) => ({ id: `w${n}`, item_id: `a${n}`, platform: 'website', published_at: ago(10), status: 'published' }))
  const items = { a1: { style: 'how_to' }, a2: { style: 'how_to' }, a3: { style: 'myth' } }
  const reads = { w1: { impressions: 120 }, w2: { impressions: 80 }, w3: { impressions: 30 } }
  const site = compare({ posts, items, metrics: reads, now: NOW }).platforms.website
  ok('an article is judged on its reads, per article: our site has no reach to divide by', site && site.measure === 'per_post' && site.cells.how_to.n === 2 && site.cells.how_to.reads === 200 && site.cells.myth.reads === 30, JSON.stringify(site?.cells))
}

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
