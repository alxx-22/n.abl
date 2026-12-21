/* ============================================================
   content-engine — runs the content department's queued steps.

   business/19-content/README.md is the design. Everything that decides
   anything lives in the .mjs modules beside this file (tested in Node by
   scripts/check-content-engine.mjs); this file connects them to the
   database, the model providers and the clock.

   Called two ways:
     - by the scheduled run (pg_cron, every five minutes, only when a step
       or a post is due), with the x-content-secret header: { tick: true }.
       It sends the posts that are due first (posting.mjs), then runs the
       queued steps.
     - by a signed-in person from the CRM's Content view:
         { action: 'run', item_id }   run that piece's due steps now
         { action: 'ideas', count?, pillar?, seed?, brand? }
         { action: 'plan_tests', count?, brand? }  ideas for the next slots
                                      of the test of styles across platforms
       brand is the brand's slug: 'nabl' (the default; faceless, "we") or
       'alex' (Alex's own accounts; on camera, "I"). A piece already made
       carries its brand, so 'run' needs none.
         { action: 'status' }         which keys are set, what is left today,
                                      and whether the Buffer key is set
     The scheduled run also plans: a brand whose ideas have run low gets the
     next ideas of its test (content_plans_due, setting 'auto_plan'). Ideas
     only; a person still picks what is made.

   What it will not do: approve or schedule. Those are a person's, and the
   database refuses them to this function's service role. It posts only
   what a person approved and scheduled, when its time has come.

   Posting keys: BUFFER_API_KEY (Buffer's personal key, for the channels
   connected in Buffer), and optionally META_GRAPH_VERSION. Each direct
   account's token is in Vault, put there from the Accounts page.

   Deploy (needs Alex's OK; see the README):
     supabase functions deploy content-engine --no-verify-jwt
   It checks the caller itself: a person's session, or the scheduled run's
   secret, which the migration keeps in Vault. GEMINI_API_KEY is already set
   for outreach-writer. Other providers are off until their key is set and a
   row in content_model names it.
   ============================================================ */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { runTask, suggestIdeas, planTests, planWhereDue } from './runner.mjs'
import { runPosting } from './posting.mjs'
import { inheritFacts } from './brand.mjs'
import { callChain, KEY_RULE, REFUSED_KEYS, PROVIDER_IDS, DEFAULT_BASE, inUse, notInUseReason } from './providers.mjs'
import { retryAfter } from './orchestrator.mjs'
import { readPage } from './page.mjs'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

/* A Supabase function may run for 150 seconds; this leaves time to record
   how the last step ended. */
const BUDGET_MS = 130_000

const ALLOWED_ORIGINS = ['https://nabl.agency', 'https://www.nabl.agency', 'http://localhost:4173', 'http://localhost:5173']
const cors = (origin: string | null) => ({
  'Access-Control-Allow-Origin': origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
})
const json = (body: unknown, status: number, origin: string | null) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(origin), 'Content-Type': 'application/json' } })

const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })

async function rpc<T = unknown>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await admin.rpc(name, args)
  if (error) throw new Error(`${name}: ${error.message}`)
  return data as T
}
const must = <T>(r: { data: T; error: { message: string } | null }, what: string): T => {
  if (r.error) throw new Error(`${what}: ${r.error.message}`)
  return r.data
}

/* ---------- keys ----------
   A content_model row names the environment variable its key is in. The
   name is tested against the provider's shape before it is read, so no row
   can make this function read SUPABASE_SERVICE_ROLE_KEY or the second
   Google project's key. Keys go into request headers and nowhere else:
   not into prompts, logs, the database or a response. */
function keyFor(spec: { provider: string; key_secret: string }) {
  const rule = (KEY_RULE as Record<string, RegExp>)[spec.provider]
  if (!rule || !rule.test(spec.key_secret) || REFUSED_KEYS.has(spec.key_secret)) return { key: '', reason: 'that key name is not allowed' }
  if (spec.provider === 'openai_compatible' && !Deno.env.get('LOCAL_LLM_BASE_URL')) return { key: '', reason: 'LOCAL_LLM_BASE_URL is not set' }
  const key = Deno.env.get(spec.key_secret) ?? (spec.provider === 'openai_compatible' ? 'none' : '')
  return key ? { key } : { key: '', reason: `${spec.key_secret} is not set` }
}

const BASE: Record<string, string> = {
  ...DEFAULT_BASE,
  gemini: Deno.env.get('GEMINI_BASE_URL') ?? DEFAULT_BASE.gemini,
  openai_compatible: Deno.env.get('LOCAL_LLM_BASE_URL') ?? '',
}

type Spec = {
  role: string; provider: string; model: string; key_secret: string; priority: number; rpd: number; gap_ms: number
  temperature: number | null; max_tokens: number | null; price_in: number; price_out: number; billed: boolean; active: boolean
}

/* Whether a key name is set, never its value. */
const hasKey = (name: string) => !!Deno.env.get(name)

async function chains(): Promise<Record<string, Spec[]>> {
  const rows = must(await admin.from('content_model').select('*').eq('active', true).order('priority'), 'reading the model chains') as Spec[]
  const out: Record<string, Spec[]> = {}
  // One Google project for this engine: its own once GEMINI_CONTENT_API_KEY
  // is set, outreach's until then (providers.mjs, inUse).
  for (const r of rows) if (PROVIDER_IDS.includes(r.provider) && inUse(r, hasKey)) (out[r.role] ??= []).push(r)
  return out
}

/* ---------- the database, as runner.mjs asks for it ---------- */
const FACT_COLUMNS = 'id, key, kind, title, body, tags, evidence, attribution, status, weight'

/* Which brand a request is for: its slug, or n.abl's when it names none. */
const BRAND_SLUG = /^[a-z0-9][a-z0-9-]{1,39}$/
function brandOf(body: Record<string, any>): string | null {
  if (body.brand === undefined || body.brand === null || body.brand === '') return 'nabl'
  return typeof body.brand === 'string' && BRAND_SLUG.test(body.brand) ? body.brand : null
}

function store(brandSlug = 'nabl') {
  return {
    async brandId(): Promise<string> {
      const row = must(await admin.from('content_brand').select('id').eq('slug', brandSlug).maybeSingle(), 'reading the brand') as { id: string } | null
      if (!row) throw new Error(`The brand memory for "${brandSlug}" has not been loaded yet (run its content_brand migration).`)
      return row.id
    },
    async item(id: string) {
      const row = must(await admin.from('content_item').select('*, pillar:content_pillar(code, name)').eq('id', id).maybeSingle(), 'reading the piece') as Record<string, any> | null
      if (!row) return null
      return { ...row, pillar_code: row.pillar?.code ?? null, pillar_name: row.pillar?.name ?? null }
    },
    async brand(brandId: string) {
      const [b, f, p] = await Promise.all([
        admin.from('content_brand').select('id, slug, name, profile').eq('id', brandId).single(),
        admin.from('content_brand_fact').select(FACT_COLUMNS).eq('brand_id', brandId).eq('status', 'approved'),
        admin.from('content_pillar').select('id, code, name, purpose, topics, target_share, active').eq('brand_id', brandId).eq('active', true).order('code'),
      ])
      const brand = must(b, 'reading the brand') as Record<string, any>
      const facts = (must(f, 'reading the brand memory') ?? []) as Record<string, any>[]
      const pillars = must(p, 'reading the pillars') ?? []
      // A brand that builds on another (Alex's on n.abl's) takes the
      // parent's approved facts too, its own winning where both have a key.
      const parentSlug = brand?.profile?.inherits
      if (typeof parentSlug !== 'string' || !parentSlug || parentSlug === brand.slug) return { brand, facts, pillars }
      const parent = must(await admin.from('content_brand').select('id').eq('slug', parentSlug).maybeSingle(), 'reading the brand it builds on') as { id: string } | null
      if (!parent) throw new Error(`This brand builds on "${parentSlug}", whose memory has not been loaded.`)
      const inherited = must(await admin.from('content_brand_fact').select(FACT_COLUMNS).eq('brand_id', parent.id).eq('status', 'approved'), 'reading the memory it builds on') ?? []
      return { brand, facts: inheritFacts(facts, inherited as Record<string, any>[]), pillars }
    },
    // The platforms this brand has an account on, posted to directly,
    // through Buffer or by hand: where its test of styles runs.
    async brandPlatforms(brandId: string): Promise<string[]> {
      const rows = must(await admin.from('content_account').select('platform').eq('brand_id', brandId).eq('active', true), 'reading the accounts') as { platform: string }[]
      return (rows ?? []).map((r) => r.platform)
    },
    async settings() {
      const rows = must(await admin.from('content_setting').select('key, value'), 'reading the settings') as { key: string; value: unknown }[]
      return Object.fromEntries((rows ?? []).map((r) => [r.key, r.value]))
    },
    async recentItems(brandId: string, days = 60) {
      const since = new Date(Date.now() - days * 86_400_000).toISOString()
      const rows = must(await admin.from('content_item').select('id, title, state, created_at, suggested_for, pillar:content_pillar(code)')
        .eq('brand_id', brandId).gte('created_at', since).order('created_at', { ascending: false }).limit(200), 'reading recent pieces') as Record<string, any>[]
      return (rows ?? []).map((r) => ({ ...r, pillar_code: r.pillar?.code ?? null }))
    },
    // Brands whose ideas have run low (content_setting 'auto_plan').
    plansDue: () => rpc<{ brand_id: string; slug: string; count: number }[]>('content_plans_due', {}),
    markPlanned: (brandId: string, note: string | null) => rpc('content_mark_planned', { p_brand: brandId, p_note: note }),
    async styles(): Promise<string[]> {
      const rows = must(await admin.from('content_style').select('id').eq('active', true).order('sort'), 'reading the styles') as { id: string }[]
      return (rows ?? []).map((r) => r.id)
    },
    // What the test has made and how it did: the pieces of the last six
    // months, their published posts, the posts' newest numbers, clicks on
    // their tracked links and the enquiries those links brought in.
    async testData(brandId: string) {
      const since = new Date(Date.now() - 180 * 86_400_000).toISOString()
      const items = must(await admin.from('content_item').select('id, code, style, format, platforms, state, created_at, brief')
        .eq('brand_id', brandId).gte('created_at', since).order('created_at', { ascending: false }).limit(500), 'reading the test pieces') as Record<string, any>[]
      const posts = must(await admin.from('content_post').select('id, item_id, platform, status, published_at, link_slug')
        .eq('brand_id', brandId).eq('status', 'published').gte('published_at', since).limit(1000), 'reading the posts') as Record<string, any>[]
      const chunks = <T>(xs: T[], n = 100) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n))
      const numbers: Record<string, any>[] = []
      for (const ids of chunks((posts ?? []).map((p) => p.id))) {
        numbers.push(...(must(await admin.from('content_post_numbers').select('*').in('post_id', ids), 'reading the numbers') as Record<string, any>[] ?? []))
      }
      const stats: Record<string, any>[] = []
      for (const slugs of chunks((posts ?? []).map((p) => p.link_slug).filter(Boolean))) {
        stats.push(...(must(await admin.from('content_link_stats').select('slug, clicks').in('slug', slugs), 'reading the clicks') as Record<string, any>[] ?? []))
      }
      // The inbox may not be switched on yet; the test runs without it.
      const asks = await admin.from('inbound_message').select('tier, meta').eq('channel', 'form').gte('received_at', since)
        .not('meta->utm->>utm_campaign', 'is', null).limit(1000)
      return { items: items ?? [], posts: posts ?? [], numbers, stats, messages: asks.error ? [] : asks.data ?? [] }
    },
    async createIdeas(brandId: string, ideas: Record<string, any>[]) {
      const pillars = must(await admin.from('content_pillar').select('id, code').eq('brand_id', brandId), 'reading the pillars') as { id: string; code: string }[]
      const byCode = new Map(pillars.map((p) => [p.code, p.id]))
      const rows = ideas.map((i) => ({
        brand_id: brandId, title: String(i.title).slice(0, 200), angle: i.angle?.slice(0, 1000) ?? null, audience: i.audience?.slice(0, 500) ?? null,
        pillar_id: byCode.get(i.pillar_code) ?? null, format: i.format, objective: i.objective ?? null,
        platforms: i.platforms?.length ? i.platforms : ['linkedin'], why: i.why ?? null, hook_options: (i.hook_options ?? []).slice(0, 5),
        suggested_for: i.suggested_for ?? null, origin: 'agent', style: i.style ?? null,
      }))
      return must(await admin.from('content_item').insert(rows).select('id, code, title, format, platforms, style, suggested_for, pillar_id'), 'saving the ideas') ?? []
    },
    async history(brandId: string, except: string) {
      // The newest pieces that got as far as a brief, with the fingerprint of
      // what went out (or would have): what the originality check compares.
      const items = must(await admin.from('content_item').select('id, code, title, brief, platforms')
        .eq('brand_id', brandId).neq('id', except).not('brief', 'is', null).not('state', 'in', '(rejected)')
        .order('created_at', { ascending: false }).limit(40), 'reading earlier pieces') as Record<string, any>[]
      if (!items?.length) return []
      const versions = must(await admin.from('content_version').select('item_id, platform, fingerprint')
        .in('item_id', items.map((i) => i.id)).eq('is_current', true).not('fingerprint', 'is', null), 'reading earlier versions') as Record<string, any>[]
      return items.map((i) => {
        const mine = (versions ?? []).filter((v) => v.item_id === i.id)
        const fp = mine.find((v) => v.platform === 'master') ?? mine.find((v) => v.platform === i.platforms?.[0]) ?? mine[0]
        return { code: i.code, title: i.title, hook: i.brief?.hook ?? null, cta: i.brief?.cta?.text ?? null, method: i.brief?.methodology?.id ?? null, fingerprint: fp?.fingerprint ?? null }
      })
    },
    async saveResearch(itemId: string, research: unknown, sources: Record<string, any>[]) {
      const item = must(await admin.from('content_item').update({ research }).eq('id', itemId).select('brand_id').single(), 'saving the research') as { brand_id: string }
      await admin.from('content_source').delete().eq('item_id', itemId)
      if (sources.length) {
        must(await admin.from('content_source').insert(sources.map((s) => ({
          item_id: itemId, brand_id: item.brand_id, url: s.url, title: s.title ?? null, publisher: s.publisher ?? null,
          excerpt: s.excerpt ?? '', facts: s.facts ?? [], error: s.error ?? null,
        }))), 'saving the sources')
      }
    },
    async saveItem(itemId: string, patch: Record<string, unknown>) {
      const allowed = ['brief', 'objective', 'auto_revisions', 'critiqued', 'critique']
      const clean = Object.fromEntries(Object.entries(patch).filter(([k]) => allowed.includes(k)))
      if (Object.keys(clean).length) must(await admin.from('content_item').update(clean).eq('id', itemId), 'saving the piece')
    },
    async move(itemId: string, to: string, reason: string, actor: string) {
      await rpc('content_transition', { p_item: itemId, p_to: to, p_reason: reason, p_actor: actor })
    },
    async queue(itemId: string, kind: string, opts: { note?: string; requested_by?: string } = {}) {
      await rpc('content_queue', { p_item: itemId, p_kind: kind, p_note: opts.note ?? null, p_requested_by: opts.requested_by ?? null })
    },
    async versions(itemId: string) {
      const rows = must(await admin.from('content_version').select('*').eq('item_id', itemId).eq('is_current', true).order('platform'), 'reading the versions') as Record<string, any>[]
      return (rows ?? []).map((v) => ({ ...v, issues: v.issues ?? [], checked: v.checked_at != null }))
    },
    async addVersions(itemId: string, versions: Record<string, unknown>[]) {
      await rpc('content_add_versions', { p_item: itemId, p_versions: versions })
    },
    async sources(itemId: string) {
      return must(await admin.from('content_source').select('*').eq('item_id', itemId), 'reading the sources') ?? []
    },
    async saveChecks(results: { version_id: string; issues: unknown; fingerprint: unknown }[]) {
      const at = new Date().toISOString()
      for (const r of results) {
        must(await admin.from('content_version').update({ issues: r.issues, fingerprint: r.fingerprint, checked_at: at }).eq('id', r.version_id), 'saving the checks')
      }
    },
    async saveReviews(reviews: { version_id: string; review: unknown }[], overall: string) {
      for (const r of reviews) must(await admin.from('content_version').update({ review: r.review }).eq('id', r.version_id), 'saving the review')
      if (reviews.length) {
        const v = must(await admin.from('content_version').select('item_id').eq('id', reviews[0].version_id).single(), 'reading the version') as { item_id: string }
        must(await admin.from('content_item').update({ critiqued: true, critique: overall?.slice(0, 4000) ?? null }).eq('id', v.item_id), 'saving the critique')
      }
    },
    async logRuns(runs: Record<string, any>[]) {
      if (!runs.length) return
      const rows = runs.map((r) => ({
        brand_id: r.brand_id ?? null, item_id: r.item_id ?? null, task_id: r.task_id ?? null, agent: r.agent,
        provider: r.provider, model: r.model, outcome: r.outcome, error: r.error ? String(r.error).slice(0, 500) : null,
        tokens_in: r.tokens_in ?? 0, tokens_out: r.tokens_out ?? 0, cost_usd: r.cost_usd ?? 0, list_cost_usd: r.list_cost_usd ?? 0,
        latency_ms: r.latency_ms ?? 0, context_keys: r.context_keys ?? [],
      }))
      const { error } = await admin.from('content_agent_run').insert(rows)
      if (error) console.error('content-engine: the run log could not be written', error.message)
    },
  }
}

/* ---------- the models ---------- */
function asker(deadline: number) {
  const lastCall = new Map<string, number>()
  let loaded: Record<string, Spec[]> | null = null
  const deps = {
    fetch: (url: string, init: RequestInit) => fetch(url, init),
    now: () => Date.now(),
    sleep: (ms: number) => new Promise((r) => setTimeout(r, ms)),
    keyFor,
    base: BASE,
    lastCall,
    budget: (spec: Spec) => rpc('content_model_budget', { p_provider: spec.provider, p_model: spec.model, p_key_secret: spec.key_secret }),
    record: (spec: Spec, r: { rate_limited?: boolean; minute_limited?: boolean; usage: { input: number; output: number }; cost: { list: number; billed: number } }) =>
      rpc('content_record_call', {
        p_provider: spec.provider, p_model: spec.model, p_key_secret: spec.key_secret,
        p_rate_limited: !!r.rate_limited, p_minute_limited: !!r.minute_limited,
        p_tokens_in: r.usage.input ?? 0, p_tokens_out: r.usage.output ?? 0, p_cost: r.cost.billed ?? 0, p_list_cost: r.cost.list ?? 0,
      }),
    rest: (spec: Spec) => rpc('content_model_rest', { p_provider: spec.provider, p_model: spec.model, p_key_secret: spec.key_secret, p_seconds: 600 }),
  }
  return async (prompt: Record<string, any>) => {
    loaded ??= await chains()
    return callChain({ chain: loaded[prompt.role] ?? [], request: prompt, deps, deadline })
  }
}

/* ---------- posting ----------
   The database calls posting.mjs makes. Every one is the engine's own
   (service role only), and a token read here goes straight into one
   request to its network. */
function postingStore() {
  return {
    duePosts: (limit: number) => rpc<Record<string, any>[]>('content_due_posts', { p_limit: limit }),
    accountToken: (id: string) => rpc<string | null>('content_account_token', { p_account: id }),
    accountResult: (id: string, ok: boolean, error: string | null, expired: boolean) =>
      rpc('content_account_result', { p_account: id, p_ok: ok, p_error: error, p_expired: expired }),
    postResult: (id: string, ok: boolean, externalId: string | null, url: string | null, error: string | null, retry: boolean) =>
      rpc('content_post_result', { p_post: id, p_ok: ok, p_external_id: externalId, p_url: url, p_error: error, p_retry: retry }),
    postHanded: (id: string, externalId: string) => rpc('content_post_handed', { p_post: id, p_external_id: externalId }),
    postToPerson: (id: string, reason: string) => rpc('content_post_to_person', { p_post: id, p_reason: reason }),
    postsToConfirm: (limit: number) => rpc<Record<string, any>[]>('content_posts_to_confirm', { p_limit: limit }),
    metricsDue: (limit: number) => rpc<Record<string, any>[]>('content_metrics_due', { p_limit: limit }),
    recordMetrics: (id: string, numbers: Record<string, number>, source: string) =>
      rpc('content_record_metrics', { p_post: id, p_numbers: numbers, p_source: source }),
    metricsTried: (id: string) => rpc('content_metrics_tried', { p_post: id }),
    // Our own site: the article's page, and its reads.
    publishArticle: (id: string) => rpc<string>('content_publish_article', { p_post: id }),
    articleNumbers: (id: string) => rpc('content_article_numbers', { p_post: id }),
  }
}
const postingDeps = () => ({
  fetch: (url: string, init?: RequestInit) => fetch(url, init),
  now: () => Date.now(),
  sleep: (ms: number) => new Promise((r) => setTimeout(r, ms)),
  env: { BUFFER_API_KEY: Deno.env.get('BUFFER_API_KEY') ?? '', META_GRAPH_VERSION: Deno.env.get('META_GRAPH_VERSION') ?? '' },
})
/* Posting goes first and has the first 50 seconds at most; the queued
   steps have what is left. */
const POSTING_MS = 50_000

/* ---------- running the queue ---------- */
type Task = { id: string; item_id: string; kind: string; attempts: number; note: string | null; requested_by: string | null }

async function runDue({ itemId = null, limit = 2, started = Date.now() }: { itemId?: string | null; limit?: number; started?: number }) {
  const deadline = started + BUDGET_MS
  const db = store()
  const deps = { db, ask: asker(deadline), fetchPage: (url: string) => readPage(url), now: () => Date.now() }
  const done: Record<string, unknown>[] = []
  // One step at a time, so a step is only claimed when there is time to run it.
  while (done.length < limit && deadline - Date.now() > 30_000) {
    const claimed = await rpc<Task[]>('content_claim_tasks', { p_limit: 1, p_item: itemId })
    const task = claimed?.[0]
    if (!task) break
    try {
      const r = await runTask(task, deps)
      await rpc('content_finish_task', { p_task: task.id, p_outcome: r.next === 'dropped' ? 'dropped' : 'done', p_error: r.note ?? null })
      done.push({ task: task.kind, next: r.next })
    } catch (err) {
      const e = err as { message?: string; busy?: boolean }
      const message = String(e?.message ?? err).slice(0, 500)
      await rpc('content_finish_task', {
        p_task: task.id, p_outcome: e?.busy ? 'busy' : 'retry', p_error: message,
        p_retry_seconds: retryAfter(task.attempts, !!e?.busy),
      }).catch((x) => console.error('content-engine: could not record the step', x))
      done.push({ task: task.kind, error: message, busy: !!e?.busy })
    }
  }
  return done
}

/* ---------- who is calling ---------- */
async function caller(req: Request): Promise<{ kind: 'cron' } | { kind: 'person'; id: string } | { kind: 'outsider' } | null> {
  const secret = req.headers.get('x-content-secret')
  if (secret) {
    try { return (await rpc('content_verify_cron_secret', { p_secret: secret })) === true ? { kind: 'cron' } : null } catch { return null }
  }
  const auth = req.headers.get('authorization') ?? ''
  if (!auth.startsWith('Bearer ')) return null
  // The same rule as the rest of the CRM (public.is_team()): a signed-in
  // account is the team only when its app_metadata says so, which only the
  // service role can set. Everything after this runs as the service role.
  const { data, error } = await admin.auth.getUser(auth.slice(7))
  if (error || !data?.user) return null
  return data.user.app_metadata?.team === true ? { kind: 'person', id: data.user.id } : { kind: 'outsider' }
}

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined

Deno.serve(async (req) => {
  const origin = req.headers.get('origin')
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) })
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405, origin)
  const started = Date.now()

  const who = await caller(req)
  if (!who) return json({ error: 'Not signed in.' }, 401, origin)
  if (who.kind === 'outsider') return json({ error: 'This account is not on the n.abl team.' }, 403, origin)
  const body = await req.json().catch(() => ({})) as Record<string, any>
  const action = who.kind === 'cron' ? 'tick' : String(body.action ?? '')

  try {
    if (action === 'tick' || action === 'run') {
      if (action === 'run' && !/^[0-9a-f-]{36}$/i.test(String(body.item_id ?? ''))) return json({ error: 'Which piece?' }, 400, origin)
      const settings = await store().settings()
      const limit = action === 'run' ? 8 : Math.max(1, Math.min(Number(settings.tick_limit) || 2, 5))
      const work = (async () => {
        const posted = action === 'tick'
          ? await runPosting({ deadline: started + POSTING_MS }, { db: postingStore(), deps: postingDeps() })
            .catch((err) => { console.error('content-engine: posting stopped', String((err as Error)?.message ?? err)); return null })
          : null
        const done = await runDue({ itemId: action === 'run' ? body.item_id : null, limit, started })
        // Planning last, and only with a minute in hand: a piece already
        // being made matters more than the next idea.
        const planned = action === 'tick' && started + BUDGET_MS - Date.now() > 60_000
          ? await planWhereDue({ db: store(), ask: asker(started + BUDGET_MS), fetchPage: readPage, now: () => Date.now() })
            .catch((err) => { console.error('content-engine: planning stopped', String((err as Error)?.message ?? err)); return null })
          : null
        return { posted, done, planned }
      })().catch((err) => console.error('content-engine: the run stopped', err))
      // The steps carry on after the answer: the Content view watches the
      // piece move rather than waiting on a request for two minutes.
      if (typeof EdgeRuntime !== 'undefined') { EdgeRuntime.waitUntil(work); return json({ started: true }, 202, origin) }
      return json(await work, 200, origin)
    }

    if ((action === 'ideas' || action === 'plan_tests') && !brandOf(body)) return json({ error: 'Which brand?' }, 400, origin)

    if (action === 'ideas') {
      const db = store(brandOf(body)!)
      const brandId = await db.brandId()
      const deps = { db, ask: asker(started + 100_000), fetchPage: readPage, now: () => Date.now() }
      const result = await suggestIdeas({
        brandId, count: Number(body.count) || 5,
        pillar: /^[A-Z]$/.test(String(body.pillar ?? '')) ? body.pillar : null,
        seed: String(body.seed ?? '').slice(0, 500),
      }, deps)
      return json(result, 200, origin)
    }

    if (action === 'plan_tests') {
      const db = store(brandOf(body)!)
      const brandId = await db.brandId()
      const deps = { db, ask: asker(started + 100_000), fetchPage: readPage, now: () => Date.now() }
      return json(await planTests({ brandId, count: Number(body.count) || 4 }, deps), 200, origin)
    }

    if (action === 'status') {
      const models = must(await admin.from('content_model').select('role, provider, model, key_secret, priority, rpd, billed, active').order('role').order('priority'), 'reading the model chains') as Spec[]
      const rows = await Promise.all((models ?? []).map(async (m) => {
        const used = inUse(m, hasKey)
        const key = used ? keyFor(m) : { key: '', reason: notInUseReason(m, hasKey) }
        const budget = m.active && used ? await rpc<Record<string, unknown>>('content_model_budget', { p_provider: m.provider, p_model: m.model, p_key_secret: m.key_secret }).catch(() => null) : null
        // Whether a key is set, never the key.
        return { role: m.role, provider: m.provider, model: m.model, key_secret: m.key_secret, priority: m.priority, billed: m.billed, active: m.active, in_use: used, key_set: !!key.key, key_note: key.reason ?? null, budget }
      }))
      return json({
        models: rows,
        providers: Object.fromEntries(PROVIDER_IDS.map((p) => [p, rows.some((r) => r.provider === p && r.key_set)])),
        // Whether the Buffer key is set, never the key.
        posting: { buffer_key: !!Deno.env.get('BUFFER_API_KEY') },
      }, 200, origin)
    }

    return json({ error: 'Unknown action.' }, 400, origin)
  } catch (err) {
    const message = String((err as Error)?.message ?? err)
    console.error('content-engine', action, message)
    // A ChainError's message names the models and why each could not help;
    // nothing in it is secret.
    return json({ error: /No model could do this|No models are registered|has not been loaded/.test(message) ? message : 'Something went wrong in the content engine. Try again in a minute.' }, 500, origin)
  }
})
