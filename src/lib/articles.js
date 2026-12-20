import { SUPABASE_URL, SUPABASE_ANON_KEY } from './supabaseConfig.js'

/* ============================================================
   OUR ARTICLES, AS THE SITE READS THEM

   Articles are written by the content engine and approved by a person
   (supabase/migrations/202612202000_content_articles.sql). They are not
   in the build: they appear after the site is deployed. So the pages
   read them from the database with the public anon key, which may read a
   published article's words and nothing else: not which piece or brand
   it came from, not the counts, not one that is not out yet.

   A page the Worker served (worker/index.ts, serveInsights) arrives with
   its article already in it, as data beside the markup, so the first
   view needs no second request. Moving between articles inside the site
   reads them here.

   Plain fetch, not the SDK: this runs on public pages, and the SDK is
   200 KB a visitor would download for one query (see supabaseConfig.js).
   ============================================================ */

const HEADERS = { apikey: SUPABASE_ANON_KEY, authorization: `Bearer ${SUPABASE_ANON_KEY}`, accept: 'application/json' }
/* The columns the anon key may read. Asking for more is refused. */
const LIST = 'slug,title,standfirst,byline,published_at,updated_at'
const FULL = `${LIST},body`
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

async function read(query) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/content_article?${query}`, { headers: HEADERS })
  if (!res.ok) throw new Error(`The articles could not be read (${res.status}).`)
  const rows = await res.json()
  return Array.isArray(rows) ? rows : []
}

/** The newest articles, without their bodies. */
export const latestArticles = (n = 3) => read(`select=${LIST}&order=published_at.desc&limit=${Math.max(1, Math.min(50, n))}`)

/** One article, or null if there is none at that address. */
export async function articleBySlug(slug) {
  if (!SLUG.test(slug ?? '') || slug.length > 80) return null
  const rows = await read(`select=${FULL}&slug=eq.${slug}&limit=1`)
  return rows[0] ?? null
}

/* ---------- what the Worker put in the page ---------- */

let boot
let used = false
function bootData() {
  if (boot === undefined) {
    boot = null
    try {
      const el = typeof document !== 'undefined' ? document.getElementById('nabl-insights') : null
      if (el) boot = JSON.parse(el.textContent || 'null')
    } catch { boot = null }
  }
  return used ? null : boot
}

/** The article the Worker served this page with, if it is this one:
    { article } or { missing: true }, else null. */
export function servedArticle(slug) {
  const b = bootData()
  if (b?.kind === 'article' && b.article?.slug === slug) return { article: b.article }
  if (b?.kind === 'missing' && b.slug === slug) return { missing: true }
  return null
}

/** The list the Worker served /insights with, else null. */
export function servedList() {
  const b = bootData()
  return b?.kind === 'list' && Array.isArray(b.articles) ? b.articles : null
}

/** The served data has been shown once: anything after is read afresh. */
export function servedUsed() { used = true }

/* ---------- a read ---------- */

/* Counted per article per day, with nothing about the reader (no
   address, cookie or identifier), and not at all when the browser asks
   not to be tracked. The Worker counts a page it serves itself; this
   counts the reads it never sees, an article opened from inside the
   site. Failure is silent: reading never depends on counting. */
export function countRead(slug) {
  if (typeof navigator === 'undefined' || !SLUG.test(slug ?? '')) return
  if (navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true) return
  try {
    fetch(`${SUPABASE_URL}/rest/v1/rpc/content_article_seen`, {
      method: 'POST',
      keepalive: true,
      headers: { ...HEADERS, 'content-type': 'application/json' },
      body: JSON.stringify({ p_slug: slug, p_bot: false }),
    }).catch(() => {})
  } catch { /* nothing to do */ }
}
