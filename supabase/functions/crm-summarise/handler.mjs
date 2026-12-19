/* ============================================================
   crm-summarise: the HTTP side. index.ts hands every request here, so
   the Node tests drive the same code the function runs.

   POST { action: 'status' }                  is it switched on, and with what
   POST { action: 'lead', lead_id }            one lead's summary
   POST { action: 'pipeline' }                 today's brief on every lead

   Only the team may call it: the caller's session is checked with the
   auth server and the account must carry app_metadata.team, the same
   rule as public.is_team(). Without that, anyone holding the site's
   public key could spend the summary key.

   Records are read with the caller's own session, so the database's
   rules decide what a summary can see.
   ============================================================ */

import {
  settings, leadBrief, pipelineBrief, validateLead, validatePipeline, ask,
  LEAD_SYSTEM, PIPELINE_SYSTEM, LEAD_SCHEMA, PIPELINE_SCHEMA,
} from './summarise.mjs'

const ALLOWED_ORIGINS = [
  'https://nabl.agency',
  'https://www.nabl.agency',
  'http://localhost:4173',
  'http://localhost:5173',
]

export const cors = (origin) => ({
  'Access-Control-Allow-Origin': origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
})

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/* A brake on a stuck button or a loop, not a quota: each running copy of
   the function counts for itself. The key's own spending cap, set with
   its provider, is the real limit. */
const WINDOW_MS = 10 * 60_000
const PER_WINDOW = 40
const recent = new Map()
export function overLimit(userId, now) {
  const kept = (recent.get(userId) || []).filter((t) => now - t < WINDOW_MS)
  if (kept.length >= PER_WINDOW) { recent.set(userId, kept); return true }
  kept.push(now)
  recent.set(userId, kept)
  return false
}
export const resetLimits = () => recent.clear()

export async function handle(req, env, { fetch: fetchImpl = fetch, now = () => Date.now(), base } = {}) {
  const origin = req.headers.get('origin')
  const headers = { ...cors(origin), 'Content-Type': 'application/json' }
  const send = (status, body) => new Response(JSON.stringify(body), { status, headers })

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) })
  if (req.method !== 'POST') return send(405, { error: 'POST only.' })

  // Who is calling: a team member's session, or nothing.
  const auth = req.headers.get('authorization') ?? ''
  if (!auth.startsWith('Bearer ')) return send(401, { error: 'Not signed in.' })
  const who = await fetchImpl(`${env.SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: env.SUPABASE_ANON_KEY ?? '', authorization: auth },
  }).catch(() => null)
  const user = who?.ok ? await who.json().catch(() => null) : null
  if (!user?.id) return send(401, { error: 'Not signed in.' })
  if (user.app_metadata?.team !== true) return send(403, { error: 'This account is not on the n.abl team.' })

  let body
  try { body = await req.json() } catch { return send(400, { error: 'Invalid JSON.' }) }
  const action = String(body?.action ?? '')
  const cfg = settings(env)

  // Free to ask: no model is called and the key is never in the answer.
  if (action === 'status') {
    return send(200, cfg.on ? { on: true, provider: cfg.provider, model: cfg.model } : { on: false, reason: cfg.reason })
  }
  if (action !== 'lead' && action !== 'pipeline') return send(400, { error: 'Unknown action.' })
  if (!cfg.on) return send(503, { off: true, error: cfg.reason })
  if (overLimit(user.id, now())) return send(429, { error: 'That is a lot of summaries in ten minutes. Give it a moment.' })

  const read = async (path) => {
    const res = await fetchImpl(`${env.SUPABASE_URL}/rest/v1/${path}`, {
      headers: { apikey: env.SUPABASE_ANON_KEY ?? '', authorization: auth, accept: 'application/json' },
    }).catch(() => null)
    if (!res?.ok) return null
    const rows = await res.json().catch(() => null)
    return Array.isArray(rows) ? rows : null
  }
  const stamp = new Date(now()).toISOString()
  const done = (value, extra) => send(200, { ...value, ...extra, model: cfg.model, provider: cfg.provider, generated_at: stamp })

  if (action === 'lead') {
    const id = String(body?.lead_id ?? '')
    if (!UUID.test(id)) return send(400, { error: 'Which lead? Save it to the server first.' })
    const leads = await read(`sales_leads?id=eq.${id}&select=*`)
    if (leads === null) return send(502, { error: 'Could not read the lead.' })
    if (!leads.length) return send(404, { error: 'No such lead, or not one this account can see.' })
    /* The children are best effort: a summary of the lead alone is still
       worth having if one of them cannot be read. */
    const [contacts, activities, drafts, moves, sends] = await Promise.all([
      read(`sales_contacts?lead_id=eq.${id}&select=role,email,phone,contact_form_url`),
      read(`sales_activities?lead_id=eq.${id}&select=activity_type,description,created_at&order=created_at.desc&limit=40`),
      read(`sales_email_drafts?lead_id=eq.${id}&select=subject,body,approved_at,created_at&order=created_at.desc&limit=1`),
      read(`sales_pipeline_events?lead_id=eq.${id}&select=from_status,to_status,created_at&order=created_at.desc&limit=20`),
      read(`marketing_sends?lead_id=eq.${id}&select=channel,outcome,sent_at,approved_at&order=approved_at.desc&limit=10`),
    ])
    const lead = leads[0]
    const record = { lead, contacts: contacts || [], activities: activities || [], draft: drafts?.[0] || null, moves: moves || [], sends: sends || [] }
    const asked = await ask({
      cfg, system: LEAD_SYSTEM, user: `THE RECORD\n\n${leadBrief(record, now())}`,
      schema: LEAD_SCHEMA, maxTokens: 4096, fetchImpl, base,
    })
    if (!asked.ok) return send(asked.status, { error: asked.error })
    const checked = validateLead(asked.json)
    if (!checked.ok) return send(502, { error: 'The model\'s answer could not be used. Try again.' })
    return done(checked.value, {
      scope: 'lead',
      lead_id: id,
      basis: { updated_at: lead.updated_at, activities: record.activities.length, contacts: record.contacts.length },
    })
  }

  // The pipeline brief.
  const since = new Date(now() - 14 * 86_400_000).toISOString()
  const [leads, activities, contacts] = await Promise.all([
    read('sales_leads?select=id,company,status,lead_score,owner_name,location,marketing_status,opt_out,updated_at,last_activity_at&order=updated_at.desc&limit=400'),
    read(`sales_activities?select=lead_id,activity_type,description,created_at&created_at=gte.${encodeURIComponent(since)}&order=created_at.desc&limit=120`),
    read('sales_contacts?select=lead_id,email,phone,contact_form_url&limit=3000'),
  ])
  if (leads === null) return send(502, { error: 'Could not read the pipeline.' })
  if (!leads.length) return send(200, { scope: 'pipeline', empty: true, headline: '', focus: [], watch: [] })
  const routes = new Map()
  for (const c of contacts || []) {
    const r = routes.get(c.lead_id) || {}
    routes.set(c.lead_id, { email: r.email || Boolean(c.email), phone: r.phone || Boolean(c.phone), form: r.form || Boolean(c.contact_form_url) })
  }
  const brief = pipelineBrief({ leads, activities: activities || [], routes }, now())
  const asked = await ask({
    cfg, system: PIPELINE_SYSTEM, user: `THE PIPELINE\n\n${brief.text}`,
    schema: PIPELINE_SCHEMA, maxTokens: 6144, fetchImpl, base,
  })
  if (!asked.ok) return send(asked.status, { error: asked.error })
  const checked = validatePipeline(asked.json, brief.refs)
  if (!checked.ok) return send(502, { error: 'The model\'s answer could not be used. Try again.' })
  const names = new Map(leads.map((l) => [l.id, l.company]))
  return done({
    ...checked.value,
    focus: checked.value.focus.map((f) => ({ ...f, company: names.get(f.lead_id) || '' })),
  }, { scope: 'pipeline', basis: { leads: leads.length, activities: (activities || []).length } })
}
