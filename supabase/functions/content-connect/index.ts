/* ============================================================
   content-connect — the Connect buttons on the Content tab's Accounts page.

   Each network's own sign-in in place of pasted tokens: a person presses
   Connect, signs in to the network as themselves, agrees, and comes back
   connected. No password is ever asked for or kept. The tokens go into
   Vault beside the ones pasted by hand, and only the content engine reads
   them, to post. handler.mjs has the routes; oauth.mjs talks to each
   network. scripts/check-content-connect.mjs tests both in Node.

   Secrets (function secrets, set by Alex; names in oauth.mjs ENV_NAMES):
     LINKEDIN_CLIENT_ID, LINKEDIN_CLIENT_SECRET
     INSTAGRAM_APP_ID, INSTAGRAM_APP_SECRET   (Instagram Login)
     META_APP_ID, META_APP_SECRET             (Facebook pages)
     THREADS_APP_ID, THREADS_APP_SECRET
     TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET
     GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET   (YouTube)
     optional: META_GRAPH_VERSION, META_LOGIN_CONFIG_ID
   A network whose pair is not set shows "not set up" and nothing more.

   Each network's app registers this redirect address:
     https://rrkcoqopcqtowbyismcq.supabase.co/functions/v1/content-connect/callback

   Deploy (needs Alex's OK; see business/19-content/README.md):
     supabase functions deploy content-connect --no-verify-jwt
   The callback arrives from the person's browser without a session, so the
   gateway's check is off and this function checks every caller itself: a
   team member's session for status and start, the one-use state for the
   callback, the scheduled run's secret for refresh.
   ============================================================ */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { handle } from './handler.mjs'
import { ENV_NAMES } from './oauth.mjs'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } })
const REDIRECT_URI = `${SUPABASE_URL.replace(/\/+$/, '')}/functions/v1/content-connect/callback`

const ALLOWED_ORIGINS = ['https://nabl.agency', 'https://www.nabl.agency', 'http://localhost:4173', 'http://localhost:5173']
const cors = (origin: string | null) => ({
  'Access-Control-Allow-Origin': origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
})

async function rpc<T = unknown>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await admin.rpc(fn, args)
  if (error) throw new Error(`${fn}: ${error.message}`)
  return data as T
}

/* The database, as handler.mjs asks for it. Every function here is the
   service role's alone (the migration revokes them from everyone else). */
const db = {
  async account(id: string) {
    const { data, error } = await admin.from('content_account').select('id, brand_id, platform, label, external_id, route, active').eq('id', id).maybeSingle()
    if (error) throw new Error(`reading the account: ${error.message}`)
    return data
  },
  begin: ({ accountId, personId, provider, stateHash, returnTo }: Record<string, string>) =>
    rpc('content_oauth_begin', { p_account: accountId, p_person: personId, p_provider: provider, p_state_hash: stateHash, p_return_to: returnTo }),
  async take(stateHash: string) {
    const rows = await rpc<Record<string, unknown>[]>('content_oauth_take', { p_state_hash: stateHash })
    return rows?.[0] ?? null
  },
  store: ({ accountId, personId, secret, expiresAt, externalId, handle: h }: Record<string, string | null>) =>
    rpc('content_account_connect', { p_account: accountId, p_person: personId, p_secret: secret, p_expires_at: expiresAt, p_external_id: externalId, p_handle: h }),
  failed: ({ accountId, personId, note }: Record<string, string | null>) =>
    rpc('content_account_connect_failed', { p_account: accountId, p_person: personId, p_note: note }),
  toRefresh: () => rpc<{ id: string; platform: string; label: string }[]>('content_accounts_to_refresh', {}),
  token: (id: string) => rpc<string | null>('content_account_token', { p_account: id }),
  refreshed: ({ accountId, secret, expiresAt }: Record<string, string | null>) =>
    rpc('content_account_refreshed', { p_account: accountId, p_secret: secret, p_expires_at: expiresAt }),
  result: (id: string, ok: boolean, error: string | null, expired: boolean) =>
    rpc('content_account_result', { p_account: id, p_ok: ok, p_error: error, p_expired: expired }),
  verifyCron: (secret: string) => rpc<boolean>('content_verify_cron_secret', { p_secret: secret }).then(Boolean).catch(() => false),
}

/* The same rule as the rest of the CRM (public.is_team()): a signed-in
   account is the team only when its app_metadata says so, which only the
   service role can set. */
async function who(authorization: string) {
  if (!authorization.startsWith('Bearer ')) return null
  const { data, error } = await admin.auth.getUser(authorization.slice(7))
  if (error || !data?.user) return null
  return data.user.app_metadata?.team === true ? { kind: 'person', id: data.user.id } : { kind: 'outsider' }
}

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const deps = {
  env: Object.fromEntries(ENV_NAMES.map((n: string) => [n, Deno.env.get(n) ?? ''])),
  db,
  redirectUri: REDIRECT_URI,
  now: () => Date.now(),
  fetch: (url: string, init?: RequestInit) => fetch(url, init),
  signal: (ms: number) => AbortSignal.timeout(ms),
  random: (n: number) => base64url(crypto.getRandomValues(new Uint8Array(n))),
  async sha256(text: string) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
  },
  who,
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin')
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) })
  const url = new URL(req.url)
  try {
    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {}
    const out = await handle({ method: req.method, path: url.pathname, query: url.searchParams, header: (n: string) => req.headers.get(n), body }, deps)
    if ('location' in out) {
      // The code and state are spent by now; the page the person lands on
      // is told nothing of them, and nothing here is cached.
      return new Response(null, { status: out.status, headers: { Location: out.location, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } })
    }
    return new Response(JSON.stringify(out.json), { status: out.status, headers: { ...cors(origin), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })
  } catch (err) {
    // Never the error itself: it may name a database function, never a
    // token, but the person needs only to know to try again.
    console.error('content-connect', req.method, url.pathname, String((err as Error)?.message ?? err).slice(0, 300))
    if (req.method === 'GET') {
      return new Response(null, { status: 302, headers: { Location: 'https://nabl.agency/crm?view=content&connect_error=broken', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } })
    }
    return new Response(JSON.stringify({ error: 'Something went wrong. Try again in a minute.' }), { status: 500, headers: { ...cors(origin), 'Content-Type': 'application/json' } })
  }
})
