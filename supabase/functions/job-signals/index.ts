/* ============================================================
   JOB SIGNALS

   Woken by pg_cron twice an hour. For each job board whose key is set
   as a Supabase secret, one search for a selling role in the UK (the
   queries rotate, within the board's daily allowance), the adverts a
   company placed itself kept, and then a handful of employers matched
   to Companies House by exact name and queued for the arguing agents.

   With no key set it returns { idle } and spends nothing. The keys, and
   where to get each, are in business/10-lead-sourcing/job-boards-setup.md.
   ============================================================ */

import { BOARDS, QUERIES, boardsReady, keep, nameKey, matchCompany } from './boards.mjs'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const CH_KEY = (Deno.env.get('COMPANIES_HOUSE_API_KEY') ?? '').trim()
const CH_BASE = 'https://api.company-information.service.gov.uk'

async function rpc(fn: string, args: Record<string, unknown>) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: SERVICE_KEY, authorization: `Bearer ${SERVICE_KEY}` },
    body: JSON.stringify(args),
  })
  if (!res.ok) throw new Error(`${fn}: ${res.status} ${(await res.text()).slice(0, 300)}`)
  const text = await res.text()
  return text ? JSON.parse(text) : null
}

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

Deno.serve(async (req) => {
  let allowed = false
  try {
    allowed = await rpc('outreach_verify_cron_secret', { p_secret: req.headers.get('x-outreach-secret') ?? '' }) === true
  } catch { allowed = false }
  if (!allowed) return reply({ error: 'forbidden' }, 403)

  const cfg = await rpc('job_signals_config', {})
  const settings = cfg?.settings ?? {}
  if (settings.job_signals_enabled === false) return reply({ idle: true, why: 'job_signals_enabled is false' })
  const ready = boardsReady((name: string) => Deno.env.get(name))
  const missing = Object.entries(BOARDS).filter(([n]) => !ready.some((r) => r.name === n)).map(([n, b]) => `${n}: ${b.secrets.join(' + ')}`)
  if (!ready.length) return reply({ idle: true, why: 'no job-board key is set', missing })

  const out: any = { searched: [], saved: 0, matched: [], missing }
  for (const { name, board, keys } of ready) {
    const cap = Number(settings.job_signals_daily?.[name] ?? 0)
    const idx = await rpc('job_signal_board_next', { p_provider: name, p_cap: cap })
    if (idx === null || idx === undefined) { out.searched.push({ board: name, skipped: 'daily allowance spent' }); continue }
    const q = QUERIES[idx % QUERIES.length]
    const page = Math.floor(idx / QUERIES.length) % 3
    try {
      const r = board.request(q, keys, page)
      const res = await fetch(r.url, { method: r.method ?? 'GET', headers: r.headers, body: r.body, signal: AbortSignal.timeout(20_000) })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const jobs = keep(board.parse(await res.json()))
      const n = await rpc('job_signal_save', { p_provider: name, p_rows: jobs.map((j: any) => ({ ...j, key: nameKey(j.employer) })) })
      out.saved += n
      out.searched.push({ board: name, query: q, page, kept: jobs.length, new: n })
    } catch (err) {
      /* The URL can carry a key (Adzuna, SerpApi), so only the message is kept. */
      const why = String((err as Error).message).slice(0, 200)
      await rpc('job_signal_board_error', { p_provider: name, p_error: why })
      out.searched.push({ board: name, query: q, error: why })
    }
  }

  if (!CH_KEY) return reply({ ...out, note: 'COMPANIES_HOUSE_API_KEY is not set, so no employer was matched' })
  const todo = await rpc('job_signal_unmatched', { p_limit: Number(settings.job_signals_match_per_run ?? 15) })
  for (const e of todo ?? []) {
    try {
      const res = await fetch(`${CH_BASE}/search/companies?q=${encodeURIComponent(e.employer)}&items_per_page=20`, {
        headers: { authorization: `Basic ${btoa(`${CH_KEY}:`)}` }, signal: AbortSignal.timeout(10_000),
      })
      if (res.status === 429) break
      if (!res.ok) throw new Error(`Companies House search: HTTP ${res.status}`)
      const { match, why } = matchCompany(e.employer, (await res.json())?.items ?? [])
      const status = match ? 'matched' : /share that name/.test(why) ? 'ambiguous' : 'no_match'
      const cand = await rpc('job_signal_resolve', { p_key: e.key, p_status: status, p_why: why, p_company: match })
      out.matched.push({ employer: e.employer, adverts: e.adverts, status, why, queued: Boolean(cand) })
    } catch (err) {
      out.matched.push({ employer: e.employer, error: String((err as Error).message).slice(0, 160) })
    }
  }
  return reply(out)
})
