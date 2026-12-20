/* ============================================================
   content-connect's routes, with everything they touch handed in, so
   scripts/check-content-connect.mjs can run them without Deno, a database
   or a network. index.ts supplies the real ones.

     POST { action: 'status' }                 a team member's session
       which networks have their app's id and secret set, and the address
       to register with each as the redirect.
     POST { action: 'start', account_id, return_to? }   a team member's session
       the address of the network's sign-in for that account. The state in
       it is random, kept only as a hash, used once, and good for fifteen
       minutes.
     GET  /content-connect/callback?code&state  the person's browser, sent
       back by the network: no session, so the state is the proof. The code
       is swapped for tokens, which go into Vault, and the person is sent
       back to the Accounts page saying what happened.
     POST /content-connect/refresh              the daily scheduled run,
       with the x-content-secret header: refreshes the tokens that need it.

   Disconnecting needs no function: the Accounts page calls
   content_account_forget_token, which overwrites the token in Vault.
   ============================================================ */

import {
  PROVIDERS, PROVIDER_IDS, providerFor, configured, authorizeUrl, exchange,
  parseRecord, reconnectBy, dueForRefresh, refresh, tidy,
} from './oauth.mjs'

export const STATE_MINUTES = 15
/* Where a person may be sent back to: the CRM, here or on a laptop. */
export const RETURN_ORIGINS = ['https://nabl.agency', 'https://www.nabl.agency', 'http://localhost:4173', 'http://localhost:5173']
export const DEFAULT_RETURN = 'https://nabl.agency/crm?view=content'
/* What the address back to the CRM may say about a sign-in: one of these
   codes (connect_error) and the platform (connect_platform), never a
   sentence. Anyone can send a link to the CRM with words of their own in
   it, so the CRM says each code in its own words (ContentView.jsx), and the
   reason, which can hold the network's own words, is kept on the account
   (content_account.connect_note) for the Accounts page to show. */
export const CONNECT_ERRORS = ['not_ours', 'expired', 'cancelled', 'refused', 'no_code', 'failed', 'broken']
const RESULT_PARAMS = ['connected', 'connect_error', 'connect_platform']
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const STATE = /^[A-Za-z0-9_-]{40,100}$/

/* The CRM address to send a person back to: one of ours, or the default. */
export function safeReturn(raw) {
  try {
    const u = new URL(String(raw ?? ''))
    if (RETURN_ORIGINS.includes(u.origin) && (u.pathname === '/crm' || u.pathname.startsWith('/crm/'))) {
      u.hash = ''
      for (const k of RESULT_PARAMS) u.searchParams.delete(k)
      return u.toString()
    }
  } catch { /* not an address */ }
  return DEFAULT_RETURN
}

const back = (returnTo, params) => {
  const u = new URL(safeReturn(returnTo))
  u.searchParams.set('view', 'content')
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, String(v).slice(0, 300))
  return { status: 302, location: u.toString() }
}
const reply = (status, json) => ({ status, json })

/**
 * One request. req: { method, path, query (URLSearchParams), header(name),
 * body (parsed JSON or {}) }. deps: { env, db, redirectUri, now(),
 * fetch, signal?, random(bytes) → base64url text, sha256(text) → hex,
 * who(authorization header) → { kind: 'person', id } | { kind: 'outsider' } | null }.
 * Returns { status, json } or { status, location }.
 */
export async function handle(req, deps) {
  const path = String(req.path || '')
  if (req.method === 'GET' && /\/callback\/?$/.test(path)) return callback(req.query, deps)

  if (req.method !== 'POST') return reply(405, { error: 'POST only' })

  const secret = req.header('x-content-secret')
  if (secret) {
    if (!(await deps.db.verifyCron(secret))) return reply(401, { error: 'Not the scheduled run.' })
    return reply(200, await refreshDue(deps))
  }
  if (/\/refresh\/?$/.test(path)) return reply(401, { error: 'Not the scheduled run.' })

  const who = await deps.who(req.header('authorization') ?? '')
  if (!who) return reply(401, { error: 'Not signed in.' })
  if (who.kind !== 'person') return reply(403, { error: 'This account is not on the n.abl team.' })

  const body = req.body ?? {}
  if (body.action === 'status') return reply(200, status(deps))
  if (body.action === 'start') return start(body, who.id, deps)
  return reply(400, { error: 'Unknown action.' })
}

function status({ env, redirectUri }) {
  return {
    redirect_uri: redirectUri,
    providers: Object.fromEntries(PROVIDER_IDS.map((id) => [id, {
      name: PROVIDERS[id].name, platform: PROVIDERS[id].platform, configured: configured(id, env),
      // Whose secret to set, so the page can say what is missing. Names, never values.
      secrets: [PROVIDERS[id].id, PROVIDERS[id].secret],
    }])),
  }
}

async function start(body, personId, deps) {
  const accountId = String(body.account_id ?? '')
  if (!UUID.test(accountId)) return reply(400, { error: 'Which account?' })
  const account = await deps.db.account(accountId)
  if (!account || !account.active) return reply(404, { error: 'No such account.' })
  const id = providerFor(account.platform)
  if (!id) return reply(400, { error: `There is no sign-in to connect ${account.label} with.` })
  if (!configured(id, deps.env)) {
    return reply(409, { error: `${PROVIDERS[id].name} is not set up yet: its app's id and secret (${PROVIDERS[id].id}, ${PROVIDERS[id].secret}) are not in the function's secrets.` })
  }
  const state = deps.random(32)
  await deps.db.begin({ accountId, personId, provider: id, stateHash: await deps.sha256(state), returnTo: safeReturn(body.return_to) })
  return reply(200, { url: authorizeUrl(id, { env: deps.env, redirectUri: deps.redirectUri, state }), provider: id })
}

async function callback(query, deps) {
  const state = String(query.get('state') ?? '')
  if (!STATE.test(state)) return back(null, { connect_error: 'not_ours' })
  // Taken once: a second use of the same state, or one past its fifteen
  // minutes, finds nothing.
  const taken = await deps.db.take(await deps.sha256(state))
  if (!taken) return back(null, { connect_error: 'expired' })
  const name = PROVIDERS[taken.provider]?.name ?? taken.provider
  // From here the sign-in is known to be this CRM's, so why it failed is
  // kept on its account. The code still goes back if that cannot be kept.
  const failed = async (code, note) => {
    try {
      await deps.db.failed({ accountId: taken.account_id, personId: taken.person_id, note })
    } catch { /* the Accounts page then shows no reason, only the code's words */ }
    return back(taken.return_to, { connect_error: code, connect_platform: taken.platform })
  }
  const refused = query.get('error') ?? query.get('error_code')
  if (refused) {
    const why = tidy(query.get('error_description') ?? query.get('error_message') ?? query.get('error_reason') ?? refused)
    return /denied|cancel|access_denied|user_denied/i.test(`${refused} ${why}`)
      ? failed('cancelled', `${name} was not connected: the sign-in was cancelled.`)
      : failed('refused', `${name} was not connected: ${why}`)
  }
  const code = String(query.get('code') ?? '')
  if (!code || code.length > 4000) return failed('no_code', `${name} sent no code back. Press Connect again.`)

  const r = await exchange(taken.provider, { code, env: deps.env, redirectUri: deps.redirectUri, deps, account: taken })
  if (!r.ok) return failed('failed', `${name} was not connected. ${r.error}`)
  await deps.db.store({
    accountId: taken.account_id, personId: taken.person_id, secret: JSON.stringify(r.record),
    expiresAt: reconnectBy(r.record), externalId: r.externalId, handle: r.handle,
  })
  return back(taken.return_to, { connected: taken.platform })
}

/* The daily run: every account connected with a sign-in whose token is
   due. A token that will not refresh marks its account, which the
   Accounts page shows with a Reconnect button. */
async function refreshDue(deps) {
  const out = { refreshed: [], failed: [], checked: 0 }
  for (const a of (await deps.db.toRefresh()) ?? []) {
    out.checked++
    const record = parseRecord(await deps.db.token(a.id))
    if (!record || !dueForRefresh(record, deps.now())) continue
    const r = await refresh(record, { env: deps.env, deps })
    if (r.ok) {
      await deps.db.refreshed({ accountId: a.id, secret: JSON.stringify(r.record), expiresAt: reconnectBy(r.record) })
      out.refreshed.push(a.platform)
    } else {
      await deps.db.result(a.id, false, r.expired ? `${r.error} Press Reconnect.` : r.error, r.expired)
      out.failed.push({ platform: a.platform, expired: r.expired })
    }
  }
  return out
}
