/* ============================================================
   demo-keys — send a lead a private demo, and follow what they do with it.

   The demos (the CRM and the AI receptionist) run on the demo server at
   nabl.agency/demo (demo-products/voice-agent). The demo server issues the
   codes, for the team only: it checks the signed-in person's own site
   session, which this function passes on. There is no shared secret. The
   browser sends a lead id and a session, and gets the code back once. The
   code itself is never stored here.

   Called from the CRM's Demo tab by a signed-in person:

     issue   { lead_id, products, person_name, email, website?, days?, replace? }
     status  { lead_id }          what they have done, fresh from the demo server
     extend  { lead_id, days? }
     revoke  { lead_id }

   In order, for every action:
     1. Who is calling   — a team account's Supabase session, or nothing
     2. Which lead       — read with the service role
     3. The action       — demo.mjs, which asks the send gate before a code
                           is issued, so a refused lead never gets one

   The CRM records the email itself (marketing_sends) before it opens the
   draft: that insert runs the gate again with the monthly ceiling, and if it
   refuses, the CRM revokes the code it was just given.

   Deploy:
     supabase functions deploy demo-keys
   Optional: DEMO_API_URL (default https://nabl.agency/demo/api). The
   person's account needs { "team": true } in its app_metadata (or its
   address in the server's TEAM_EMAILS): the demo server checks the login
   this function passes on (demo-products/voice-agent/src/server/team.ts).
   ============================================================ */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { Refusal, runAction } from './demo.mjs'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const DEMO_API = (Deno.env.get('DEMO_API_URL') ?? 'https://nabl.agency/demo/api').replace(/\/+$/, '')

const ALLOWED_ORIGINS = [
  'https://nabl.agency',
  'https://www.nabl.agency',
  'http://localhost:4173',
  'http://localhost:5173',
]

const cors = (origin: string | null) => ({
  'Access-Control-Allow-Origin': origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
})

const json = (body: unknown, status: number, origin: string | null) =>
  new Response(JSON.stringify(body), {
    status, headers: { ...cors(origin), 'Content-Type': 'application/json' },
  })

const LEAD_COLUMNS = 'id, company, website, status, demo_key_id, demo_product, demo_key_prefix, demo_sent_at, demo_expires_at, demo_first_opened_at, demo_last_used_at, demo_summary'

/* The demo server's admin API, as the person asking: their own session goes
   with the request. Its own sentence comes back on a refusal ("No such
   key.") so the CRM can show it. */
async function api(session: string, path: string, init: { method?: string; body?: unknown } = {}) {
  let res: Response
  try {
    res = await fetch(`${DEMO_API}/admin${path}`, {
      method: init.method ?? 'GET',
      headers: { authorization: session, 'content-type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(20_000),
    })
  } catch {
    throw new Refusal(502, 'The demo server is not answering. Try again in a minute.')
  }
  const body = await res.json().catch(() => ({}))
  if (res.status === 401) throw new Refusal(401, 'The demo server did not accept your sign-in. Sign out, sign in again and retry.')
  if (res.status === 403) throw new Refusal(403, 'The demo server says this account is not on the n.abl team.')
  if (!res.ok) throw new Refusal(res.status, body.error || `The demo server answered ${res.status}.`)
  return body
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin')
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) })
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405, origin)

  /* ---- 1. who is calling ----
     A team account: app_metadata.team, which only the service role can set.
     Anyone can make an account on the site's login, so being signed in is
     not enough. The demo server checks the same session again. */
  const authHeader = req.headers.get('authorization') ?? ''
  if (!authHeader.startsWith('Bearer ')) return json({ error: 'Not signed in.' }, 401, origin)
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })
  const { data: userData, error: userErr } = await admin.auth.getUser(authHeader.replace('Bearer ', ''))
  const user = userData?.user
  if (userErr || !user) return json({ error: 'Not signed in.' }, 401, origin)
  if (user.app_metadata?.team !== true) return json({ error: 'This account is not on the n.abl team.' }, 403, origin)

  let body: Record<string, unknown>
  try { body = await req.json() } catch { return json({ error: 'Invalid JSON.' }, 400, origin) }
  const action = String(body.action ?? '')
  const leadId = String(body.lead_id ?? '')
  if (!leadId) return json({ error: 'No lead specified.' }, 400, origin)

  /* ---- 2. which lead ---- */
  const { data: lead } = await admin.from('sales_leads').select(LEAD_COLUMNS).eq('id', leadId).single()
  if (!lead) return json({ error: 'No such lead.' }, 404, origin)

  /* ---- 3. the action ---- */
  try {
    const result = await runAction({ action, body, lead, user }, {
      api: (path: string, init?: { method?: string; body?: unknown }) => api(authHeader, path, init),
      gate: async (id: string, email: string) => {
        const { data, error } = await admin.rpc('marketing_send_allowed', { p_lead_id: id, p_channel: 'email', p_recipient: email })
        if (error) throw new Error(`send gate: ${error.message}`)
        return data === true
      },
      save: async (id: string, columns: Record<string, unknown>) => {
        const { data, error } = await admin.from('sales_leads').update(columns).eq('id', id).select(LEAD_COLUMNS).single()
        if (error) throw new Error(`saving the demo on the lead: ${error.message}`)
        return data
      },
    })
    return json(result, 200, origin)
  } catch (err) {
    if (err instanceof Refusal) return json({ error: err.message }, err.status, origin)
    console.error('demo-keys', action, err)
    return json({ error: 'Something went wrong with the demo. Try again in a minute.' }, 500, origin)
  }
})
