#!/usr/bin/env node
/* ============================================================
   content-connect: the Connect buttons, checked without a network.

   Runs supabase/functions/content-connect/handler.mjs and oauth.mjs
   against a fake database and a fake network that answers as each
   network's documentation says it does (business/19-content/
   services-and-apis.md has the sources). Checks that:
     - only a team member's session starts a sign-in, for a network whose
       app is set up, and the state is kept only as its hash, used once;
     - each network's code is swapped for the right token (Instagram's and
       Threads' for their 60-day ones), and the account's id and name are
       found;
     - a person is always sent back to the CRM, never anywhere else, told
       what happened, with no token or code in the address;
     - the daily run refreshes what is due, and marks an ended sign-in for
       a Reconnect;
     - no token is ever in an address the person sees, a reply, or a
       message.

   Usage: node scripts/check-content-connect.mjs
   ============================================================ */

import { handle, safeReturn, DEFAULT_RETURN, CONNECT_ERRORS } from '../supabase/functions/content-connect/handler.mjs'
import {
  PROVIDERS, PROVIDER_IDS, ENV_NAMES, providerFor, configured, authorizeUrl, readJson, tidy,
  makeRecord, parseRecord, reconnectBy, dueForRefresh, refresh, linkedinVersion, DEFAULT_GRAPH,
} from '../supabase/functions/content-connect/oauth.mjs'
import { tokenFrom } from '../supabase/functions/content-engine/posting.mjs'
import { publish, linkedinVersion as postingVersion } from '../supabase/functions/content-engine/publish.mjs'
import { PLATFORM_IDS } from '../supabase/functions/content-engine/platforms.mjs'

let pass = 0, fail = 0
const ok = (name, cond, detail = '') => {
  if (cond) { pass++; console.log(`  ✓ ${name}`) } else { fail++; console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`) }
}
const section = (s) => console.log(`\n${s}`)

const NOW = Date.parse('2026-12-20T09:30:00Z')
const DAY = 86_400_000
const REDIRECT = 'https://rrkcoqopcqtowbyismcq.supabase.co/functions/v1/content-connect/callback'
const ALEX = '11111111-1111-4111-8111-111111111111'
const ACCOUNT = { linkedin: 'aaaaaaaa-0000-4000-8000-000000000001', instagram: 'aaaaaaaa-0000-4000-8000-000000000002', facebook: 'aaaaaaaa-0000-4000-8000-000000000003',
  threads: 'aaaaaaaa-0000-4000-8000-000000000004', tiktok: 'aaaaaaaa-0000-4000-8000-000000000005', youtube: 'aaaaaaaa-0000-4000-8000-000000000006', bluesky: 'aaaaaaaa-0000-4000-8000-000000000007',
  linkedin_page: 'aaaaaaaa-0000-4000-8000-000000000008' }

/* Every secret and token the fake world hands out, to look for afterwards. */
const SECRET = {
  LINKEDIN_CLIENT_SECRET: 'li-app-SECRET-1', LINKEDIN_PAGE_CLIENT_SECRET: 'lp-app-SECRET-1', INSTAGRAM_APP_SECRET: 'ig-app-SECRET-1', META_APP_SECRET: 'fb-app-SECRET-1',
  THREADS_APP_SECRET: 'th-app-SECRET-1', TIKTOK_CLIENT_SECRET: 'tt-app-SECRET-1', GOOGLE_CLIENT_SECRET: 'gg-app-SECRET-1',
}
const TOKEN = {
  li: 'li-ACCESS-TOKEN-1', igShort: 'ig-SHORT-TOKEN-1', igLong: 'ig-LONG-TOKEN-1', igNew: 'ig-REFRESHED-TOKEN-1',
  fbShort: 'fb-SHORT-TOKEN-1', fbLong: 'fb-LONG-USER-TOKEN-1', fbPage: 'fb-PAGE-TOKEN-1', fbOther: 'fb-OTHER-PAGE-TOKEN-1',
  thShort: 'th-SHORT-TOKEN-1', thLong: 'th-LONG-TOKEN-1', ttAccess: 'tt-ACCESS-TOKEN-1', ttRefresh: 'tt-REFRESH-TOKEN-1',
  ttAccess2: 'tt-ACCESS-TOKEN-2', ttRefresh2: 'tt-REFRESH-TOKEN-2', ggAccess: 'gg-ACCESS-TOKEN-1', ggRefresh: 'gg-REFRESH-TOKEN-1',
  lp: 'lp-ACCESS-TOKEN-1', lpRefresh: 'lp-REFRESH-TOKEN-1', lpNew: 'lp-ACCESS-TOKEN-2',
}
const CODE = 'AQT-the-code-the-network-sent-back-123456'
const ENV = {
  LINKEDIN_CLIENT_ID: 'li-client', LINKEDIN_PAGE_CLIENT_ID: 'lp-client', INSTAGRAM_APP_ID: '990001', META_APP_ID: '880001', THREADS_APP_ID: '770001',
  TIKTOK_CLIENT_KEY: 'tt-client-key', GOOGLE_CLIENT_ID: 'gg-client.apps.googleusercontent.com', ...SECRET,
}
const ALL_SECRETS = [...Object.values(SECRET), ...Object.values(TOKEN), CODE]

/* ---------- a fake network ---------- */
const ALL_CALLS = []
function net(routes) {
  const calls = []
  const fetch = async (url, init = {}) => {
    const call = { url: String(url), method: init.method || 'GET', headers: Object.fromEntries(Object.entries(init.headers || {}).map(([k, v]) => [k.toLowerCase(), v])), body: init.body == null ? null : String(init.body) }
    calls.push(call)
    ALL_CALLS.push(call)
    for (const [match, answer] of routes) {
      if (typeof match === 'string' ? call.url.startsWith(match) : match.test(call.url)) {
        const a = typeof answer === 'function' ? answer(call) : answer
        if (a instanceof Error) throw a
        const status = a.status ?? 200
        return { ok: status >= 200 && status < 300, status, text: async () => (typeof a.body === 'string' ? a.body : JSON.stringify(a.body ?? {})) }
      }
    }
    return { ok: false, status: 404, text: async () => '{"error":"no such route"}' }
  }
  return { fetch, calls }
}
const form = (call) => Object.fromEntries(new URLSearchParams(call.body ?? ''))
const query = (call) => Object.fromEntries(new URL(call.url).searchParams)

/* Each network, answering as its documentation shows. */
const WORLD = [
  ['https://www.linkedin.com/oauth/v2/accessToken', (c) => {
    const f = form(c)
    // The page's own app, with its own id and secret.
    if (f.client_id === ENV.LINKEDIN_PAGE_CLIENT_ID) {
      if (f.client_secret !== SECRET.LINKEDIN_PAGE_CLIENT_SECRET) return { status: 401, body: { error: 'invalid_client', error_description: 'Client authentication failed' } }
      if (f.grant_type === 'authorization_code' && f.code === CODE && f.redirect_uri === REDIRECT) return LI_PAGE_SWAP
      if (f.grant_type === 'refresh_token' && f.refresh_token === TOKEN.lpRefresh) {
        return { body: { access_token: TOKEN.lpNew, expires_in: 5184000, refresh_token: TOKEN.lpRefresh, refresh_token_expires_in: 26000000, scope: 'r_organization_social,w_organization_social,rw_organization_admin' } }
      }
      return { status: 400, body: { error: 'invalid_grant', error_description: 'The provided authorization grant or refresh token is invalid, expired or revoked.' } }
    }
    return f.code === CODE && f.client_secret === SECRET.LINKEDIN_CLIENT_SECRET && f.redirect_uri === REDIRECT
      ? { body: { access_token: TOKEN.li, expires_in: 5184000, scope: 'openid,profile,w_member_social', token_type: 'Bearer' } }
      : { status: 400, body: { error: 'invalid_request', error_description: 'Unable to retrieve access token: appid/redirect uri/code verifier does not match authorization code.' } }
  }],
  // The versioned API, which wants a month and Rest.li 2.0 on every call.
  ['https://api.linkedin.com/rest/organizationAcls', (c) => (c.headers.authorization === `Bearer ${TOKEN.lp}` && /^\d{6}$/.test(c.headers['linkedin-version'] ?? '')
    && c.headers['x-restli-protocol-version'] === '2.0.0' && query(c).q === 'roleAssignee'
    ? LI_ACLS : { status: 403, body: { status: 403, serviceErrorCode: 100, code: 'ACCESS_DENIED', message: 'Not enough permissions to access: organizationAcls.FINDER-roleAssignee.20261001' } })],
  [/^https:\/\/api\.linkedin\.com\/rest\/organizations\/\d+$/, (c) => {
    const org = LI_ORGS[c.url.split('/').pop()]
    return c.headers.authorization === `Bearer ${TOKEN.lp}` && org && c.headers['x-restli-protocol-version'] === '2.0.0'
      ? { body: org } : { status: 403, body: { status: 403, serviceErrorCode: 100, code: 'ACCESS_DENIED', message: 'Not enough permissions to access: organizations.GET.20261001' } }
  }],
  ['https://api.linkedin.com/v2/userinfo', (c) => (c.headers.authorization === `Bearer ${TOKEN.li}` ? { body: { sub: 'xK9-abc', name: 'Alex Example' } } : { status: 401, body: { message: 'Invalid access token' } })],

  ['https://api.instagram.com/oauth/access_token', (c) => (form(c).code === CODE && form(c).grant_type === 'authorization_code'
    // The documented answer wraps it in data; the user id is a long bare number.
    ? { body: `{"data":[{"access_token":"${TOKEN.igShort}","user_id":17841400123456789,"permissions":"instagram_business_basic,instagram_business_content_publish"}]}` }
    : { status: 400, body: { error_type: 'OAuthException', code: 400, error_message: 'Matching code was not found or was already used' } })],
  [/^https:\/\/graph\.instagram\.com\/access_token\?/, (c) => (query(c).grant_type === 'ig_exchange_token' && query(c).access_token === TOKEN.igShort && query(c).client_secret === SECRET.INSTAGRAM_APP_SECRET
    ? { body: { access_token: TOKEN.igLong, token_type: 'bearer', expires_in: 5183944 } } : { status: 400, body: { error: { message: 'Invalid OAuth access token', type: 'OAuthException', code: 190 } } })],
  [/^https:\/\/graph\.instagram\.com\/v\d+\.\d+\/me\?/, (c) => (query(c).access_token === TOKEN.igLong
    ? { body: '{"user_id":"17841400123456789","username":"nabl.agency","id":"24000000000000000"}' } : { status: 400, body: { error: { message: 'Invalid OAuth access token', code: 190 } } })],
  [/^https:\/\/graph\.instagram\.com\/refresh_access_token\?/, (c) => (query(c).access_token === TOKEN.igLong
    ? { body: { access_token: TOKEN.igNew, token_type: 'bearer', expires_in: 5184000 } }
    : { status: 400, body: { error: { message: 'Error validating access token: Session has expired', type: 'OAuthException', code: 190 } } })],

  [/^https:\/\/graph\.facebook\.com\/v\d+\.\d+\/oauth\/access_token\?/, (c) => {
    const q = query(c)
    if (q.code === CODE && q.client_secret === SECRET.META_APP_SECRET && q.redirect_uri === REDIRECT) return { body: { access_token: TOKEN.fbShort, token_type: 'bearer', expires_in: 5183000 } }
    if (q.grant_type === 'fb_exchange_token' && q.fb_exchange_token === TOKEN.fbShort) return { body: { access_token: TOKEN.fbLong, token_type: 'bearer', expires_in: 5183000 } }
    return { status: 400, body: { error: { message: 'Invalid verification code format.', type: 'OAuthException', code: 100 } } }
  }],
  [/^https:\/\/graph\.facebook\.com\/v\d+\.\d+\/me\/accounts\?/, () => FB_PAGES],

  ['https://graph.threads.com/oauth/access_token', (c) => (form(c).code === CODE
    ? { body: `{"access_token":"${TOKEN.thShort}","user_id":26000000000000123}` } : { status: 400, body: { error: { message: 'Invalid code', code: 100 } } })],
  [/^https:\/\/graph\.threads\.com\/access_token\?/, (c) => (query(c).grant_type === 'th_exchange_token' && query(c).access_token === TOKEN.thShort
    ? { body: { access_token: TOKEN.thLong, token_type: 'bearer', expires_in: 5184000 } } : { status: 400, body: { error: { message: 'bad token', code: 190 } } })],
  [/^https:\/\/graph\.threads\.com\/v1\.0\/me\?/, (c) => (query(c).access_token === TOKEN.thLong
    ? { body: '{"id":"26000000000000123","username":"nabl.agency"}' } : { status: 400, body: { error: { message: 'bad token', code: 190 } } })],

  ['https://open.tiktokapis.com/v2/oauth/token/', (c) => {
    const f = form(c)
    if (f.grant_type === 'authorization_code' && f.code === CODE && f.client_key === ENV.TIKTOK_CLIENT_KEY) {
      return { body: { access_token: TOKEN.ttAccess, expires_in: 86400, open_id: '-000OpenId123', refresh_expires_in: 31536000, refresh_token: TOKEN.ttRefresh, scope: 'user.info.basic,video.upload,video.publish,video.list', token_type: 'Bearer' } }
    }
    if (f.grant_type === 'refresh_token' && f.refresh_token === TOKEN.ttRefresh) {
      return { body: { access_token: TOKEN.ttAccess2, expires_in: 86400, open_id: '-000OpenId123', refresh_expires_in: 31536000, refresh_token: TOKEN.ttRefresh2, scope: 'user.info.basic,video.upload,video.publish,video.list', token_type: 'Bearer' } }
    }
    // TikTok says no with a 200 and an error in the body.
    return { body: { error: 'invalid_grant', error_description: 'Authorization code is expired.', log_id: '2026122009300001' } }
  }],
  ['https://open.tiktokapis.com/v2/user/info/', (c) => (c.headers.authorization === `Bearer ${TOKEN.ttAccess}`
    ? { body: { data: { user: { open_id: '-000OpenId123', display_name: 'Alex makes things' } }, error: { code: 'ok', message: '', log_id: '1' } } }
    : { status: 401, body: { data: {}, error: { code: 'access_token_invalid', message: 'The access token is invalid or not found in the request.', log_id: '2' } } })],

  ['https://oauth2.googleapis.com/token', (c) => {
    const f = form(c)
    if (f.grant_type === 'authorization_code' && f.code === CODE) return GOOGLE_SWAP
    if (f.grant_type === 'refresh_token' && f.refresh_token === TOKEN.ggRefresh) return GOOGLE_REFRESH
    return { status: 400, body: { error: 'invalid_grant', error_description: 'Bad Request' } }
  }],
  ['https://www.googleapis.com/youtube/v3/channels', (c) => (c.headers.authorization === `Bearer ${TOKEN.ggAccess}`
    ? { body: { items: [{ id: 'UCabc123', snippet: { title: 'Alex', customUrl: '@alexmakes' } }] } } : { status: 401, body: { error: { code: 401, message: 'Request had invalid authentication credentials.' } } })],
]
let FB_PAGES = { body: { data: [{ id: '1050000000001', name: 'n.abl', access_token: TOKEN.fbPage, category: 'Software' }] } }
const LI_PAGE_SWAP = { body: { access_token: TOKEN.lp, expires_in: 5184000, scope: 'r_organization_social,w_organization_social,rw_organization_admin', token_type: 'Bearer' } }
/* One of a member's page roles, as organizationAcls lists them. */
const ROLE = (id, role = 'ADMINISTRATOR', state = 'APPROVED') => ({ role, organization: `urn:li:organization:${id}`, roleAssignee: 'urn:li:person:xK9-abc', state })
// Alex is the n.abl page's super admin, and only an analyst of another.
const LI_ACLS_START = { body: { paging: { count: 100, start: 0, links: [] }, elements: [ROLE('2414183'), ROLE('5550001', 'ANALYST')] } }
let LI_ACLS = LI_ACLS_START
// Only a super admin may read a page's details; the n.abl page answers.
const LI_ORGS = { 2414183: { id: 2414183, localizedName: 'n.abl', vanityName: 'nabl-agency' } }
let GOOGLE_SWAP = { body: { access_token: TOKEN.ggAccess, expires_in: 3599, refresh_token: TOKEN.ggRefresh, scope: 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly', token_type: 'Bearer' } }
let GOOGLE_REFRESH = { body: { access_token: 'gg-ACCESS-TOKEN-2', expires_in: 3599, scope: 'https://www.googleapis.com/auth/youtube.upload', token_type: 'Bearer' } }

/* ---------- a fake database ---------- */
function fakeDb() {
  const calls = []
  const states = new Map()
  const vault = new Map()
  const accounts = new Map(Object.entries(ACCOUNT).map(([platform, id]) => [id, { id, brand_id: 'brand-nabl', platform, label: `n.abl on ${platform}`, external_id: null, route: 'by_hand', active: true }]))
  return {
    calls, states, vault, accounts,
    account: async (id) => { calls.push(['account', id]); return accounts.get(id) ?? null },
    begin: async (a) => { calls.push(['begin', a]); states.set(a.stateHash, { ...a, expires: NOW + 15 * 60_000 }) },
    take: async (hash) => {
      calls.push(['take', hash])
      const s = states.get(hash)
      states.delete(hash)
      if (!s || s.expires < NOW) return null
      const a = accounts.get(s.accountId)
      return { account_id: s.accountId, provider: s.provider, person_id: s.personId, return_to: s.returnTo, platform: a.platform, brand_id: a.brand_id, external_id: a.external_id, label: a.label }
    },
    store: async (a) => { calls.push(['store', a]); vault.set(a.accountId, a.secret); Object.assign(accounts.get(a.accountId), { route: 'direct', external_id: a.externalId, handle: a.handle, expires_at: a.expiresAt, auth_kind: 'oauth' }) },
    toRefresh: async () => [...accounts.values()].filter((a) => a.auth_kind === 'oauth' && vault.has(a.id)).map((a) => ({ id: a.id, platform: a.platform, label: a.label })),
    token: async (id) => vault.get(id) ?? null,
    refreshed: async (a) => { calls.push(['refreshed', a]); vault.set(a.accountId, a.secret) },
    result: async (...a) => { calls.push(['result', ...a]) },
    failed: async (a) => { calls.push(['failed', a]); Object.assign(accounts.get(a.accountId), { connect_note: a.note }) },
    verifyCron: async (s) => s === 'the-cron-secret',
  }
}

/* sha256 and random as Deno has them, from Node's crypto. */
const { createHash, randomBytes } = await import('node:crypto')
const sha256 = async (t) => createHash('sha256').update(t).digest('hex')
const random = (n) => randomBytes(n).toString('base64url')
const SESSIONS = { 'Bearer alex-session': { kind: 'person', id: ALEX }, 'Bearer olly-session': { kind: 'outsider' } }
const depsFor = (db, world = WORLD, env = ENV, now = NOW) => ({
  env, db, redirectUri: REDIRECT, now: () => now, fetch: net(world).fetch, random, sha256,
  who: async (h) => SESSIONS[h] ?? null,
})
const ALL_OUT = []
async function call(deps, { method = 'POST', path = '/content-connect', body = {}, auth = 'Bearer alex-session', headers = {}, q = '' } = {}) {
  const hs = { authorization: auth, ...headers }
  const out = await handle({ method, path, query: new URLSearchParams(q), header: (n) => hs[n.toLowerCase()] ?? null, body }, deps)
  ALL_OUT.push(out)
  return out
}
const landed = (out) => (out.location ? Object.fromEntries(new URL(out.location).searchParams) : {})
/* Why the last Connect failed, as kept on its account (never in the address). */
const noteOf = (db) => db.calls.filter((c) => c[0] === 'failed').at(-1)?.[1]?.note ?? ''

/* One whole Connect: start, the network's sign-in, and back. */
async function connect(platform, { world = WORLD, env = ENV, db = fakeDb(), returnTo = 'https://nabl.agency/crm?view=content' } = {}) {
  const deps = depsFor(db, world, env)
  const started = await call(deps, { body: { action: 'start', account_id: ACCOUNT[platform], return_to: returnTo } })
  if (started.status !== 200) return { started, db }
  const state = new URL(started.json.url).searchParams.get('state')
  const back = await call(deps, { method: 'GET', path: '/content-connect/callback', q: new URLSearchParams({ code: CODE, state }).toString(), auth: null })
  const stored = db.calls.filter((c) => c[0] === 'store').at(-1)?.[1] ?? null
  return { started, state, back, stored, record: stored ? JSON.parse(stored.secret) : null, db, deps }
}

/* ============================================================ */

section('Which networks have a Connect button')
ok('one for each network with a sign-in an app like this can use', PROVIDER_IDS.join() === 'linkedin,linkedin_page,instagram,facebook,threads,tiktok,youtube')
ok('each is a platform the engine knows', PROVIDER_IDS.every((id) => PLATFORM_IDS.includes(PROVIDERS[id].platform)))
ok('Bluesky and X have none (an app password, Buffer)', ['bluesky', 'x'].every((p) => providerFor(p) === null))
ok('the LinkedIn page has its own, with its own app, apart from the member sign-in', providerFor('linkedin_page') === 'linkedin_page'
  && PROVIDERS.linkedin_page.id === 'LINKEDIN_PAGE_CLIENT_ID' && PROVIDERS.linkedin_page.secret === 'LINKEDIN_PAGE_CLIENT_SECRET')
ok('a network is set up only when both its id and its secret are', configured('linkedin', ENV) && !configured('linkedin', { LINKEDIN_CLIENT_ID: 'x' }) && !configured('linkedin', { ...ENV, LINKEDIN_CLIENT_SECRET: '  ' }))
ok('the function reads only the secrets it names', ENV_NAMES.includes('LINKEDIN_CLIENT_SECRET') && ENV_NAMES.includes('META_LOGIN_CONFIG_ID') && !ENV_NAMES.some((n) => /SERVICE_ROLE|GEMINI|BUFFER/.test(n)))

section('The address of each sign-in')
{
  const u = (id, env = ENV) => new URL(authorizeUrl(id, { env, redirectUri: REDIRECT, state: 'S'.repeat(43) }))
  const li = u('linkedin')
  ok('LinkedIn: its own page, the member posting scopes, space-separated', li.origin + li.pathname === 'https://www.linkedin.com/oauth/v2/authorization' && li.searchParams.get('scope') === 'openid profile w_member_social'
    && li.searchParams.get('response_type') === 'code' && li.searchParams.get('client_id') === 'li-client' && li.searchParams.get('redirect_uri') === REDIRECT)
  const lp = u('linkedin_page')
  ok('LinkedIn page: LinkedIn\'s page, the page app\'s id, the Community Management scopes', lp.origin + lp.pathname === 'https://www.linkedin.com/oauth/v2/authorization'
    && lp.searchParams.get('client_id') === 'lp-client' && lp.searchParams.get('scope') === 'r_organization_social w_organization_social rw_organization_admin')
  const ig = u('instagram')
  ok('Instagram: Instagram Login, comma-separated business scopes', ig.origin + ig.pathname === 'https://www.instagram.com/oauth/authorize' && ig.searchParams.get('scope') === 'instagram_business_basic,instagram_business_content_publish,instagram_business_manage_insights')
  const fb = u('facebook')
  ok(`Facebook: the dialog at Graph ${DEFAULT_GRAPH}, the page scopes`, fb.toString().startsWith(`https://www.facebook.com/${DEFAULT_GRAPH}/dialog/oauth?`) && fb.searchParams.get('scope') === 'pages_show_list,pages_manage_posts,pages_read_engagement')
  const fbb = u('facebook', { ...ENV, META_LOGIN_CONFIG_ID: '123456', META_GRAPH_VERSION: 'v28.0' })
  ok('Facebook Login for Business: a configuration in place of scopes, and a newer version from its secret', fbb.searchParams.get('config_id') === '123456' && !fbb.searchParams.has('scope') && fbb.pathname === '/v28.0/dialog/oauth')
  ok('a version secret not shaped like one is ignored', u('facebook', { ...ENV, META_GRAPH_VERSION: '../x' }).pathname === `/${DEFAULT_GRAPH}/dialog/oauth`)
  const th = u('threads')
  ok('Threads: its own page and scopes', th.origin + th.pathname === 'https://threads.com/oauth/authorize' && th.searchParams.get('scope') === 'threads_basic,threads_content_publish,threads_manage_insights')
  const tt = u('tiktok')
  ok('TikTok: a client key rather than a client id', tt.origin + tt.pathname === 'https://www.tiktok.com/v2/auth/authorize/' && tt.searchParams.get('client_key') === 'tt-client-key' && !tt.searchParams.has('client_id') && tt.searchParams.get('scope') === 'user.info.basic,video.upload,video.publish,video.list')
  const yt = u('youtube')
  ok('YouTube: offline access and the consent screen, so Google gives a refresh token', yt.origin === 'https://accounts.google.com' && yt.searchParams.get('access_type') === 'offline' && yt.searchParams.get('prompt') === 'consent'
    && yt.searchParams.get('scope') === 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly')
  ok('no address carries a secret', PROVIDER_IDS.every((id) => !Object.values(SECRET).some((s) => authorizeUrl(id, { env: ENV, redirectUri: REDIRECT, state: 'S'.repeat(43) }).includes(s))))
}

section('Who may start one')
{
  const db = fakeDb()
  const deps = depsFor(db)
  ok('signed out: no', (await call(deps, { body: { action: 'start', account_id: ACCOUNT.linkedin }, auth: null })).status === 401)
  ok('signed in, not on the team: no', (await call(deps, { body: { action: 'start', account_id: ACCOUNT.linkedin }, auth: 'Bearer olly-session' })).status === 403)
  ok('an account id that is not one is refused', (await call(deps, { body: { action: 'start', account_id: "1' or '1'='1" } })).status === 400)
  ok('an account that does not exist is not found', (await call(deps, { body: { action: 'start', account_id: 'bbbbbbbb-0000-4000-8000-000000000009' } })).status === 404)
  const bsky = await call(deps, { body: { action: 'start', account_id: ACCOUNT.bluesky } })
  ok('Bluesky has no sign-in to start', bsky.status === 400 && /no sign-in/.test(bsky.json.error))
  const unset = await call(depsFor(db, WORLD, { ...ENV, TIKTOK_CLIENT_SECRET: '' }), { body: { action: 'start', account_id: ACCOUNT.tiktok } })
  ok('a network whose app is not set up says which secrets it needs, and nothing else', unset.status === 409 && /TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET/.test(unset.json.error) && !unset.json.error.includes('tt-client-key'))
  ok('nothing was started for any of those', !db.calls.some((c) => c[0] === 'begin'))
  const st = await call(deps, { body: { action: 'status' } })
  ok('the team sees which networks are set up and the address to register, never a secret', st.status === 200 && st.json.redirect_uri === REDIRECT && st.json.providers.linkedin.configured === true
    && st.json.providers.linkedin.secrets.join() === 'LINKEDIN_CLIENT_ID,LINKEDIN_CLIENT_SECRET' && !ALL_SECRETS.some((s) => JSON.stringify(st.json).includes(s)))
  ok('the LinkedIn page names its own app\'s secrets', st.json.providers.linkedin_page?.configured === true && st.json.providers.linkedin_page.secrets.join() === 'LINKEDIN_PAGE_CLIENT_ID,LINKEDIN_PAGE_CLIENT_SECRET')
  ok('outsiders do not', (await call(deps, { body: { action: 'status' }, auth: 'Bearer olly-session' })).status === 403)
  ok('an unknown action is refused', (await call(deps, { body: { action: 'delete_everything' } })).status === 400)
  ok('anything but POST, or the callback, is refused', (await call(deps, { method: 'GET', path: '/content-connect' })).status === 405)
}

section('LinkedIn, start to finish')
{
  const r = await connect('linkedin')
  ok('the sign-in address comes back', r.started.status === 200 && r.started.json.url.startsWith('https://www.linkedin.com/oauth/v2/authorization?'))
  const begun = r.db.calls.find((c) => c[0] === 'begin')[1]
  ok('the state is random, long, and kept only as its hash', /^[A-Za-z0-9_-]{43}$/.test(r.state) && begun.stateHash === await sha256(r.state) && !JSON.stringify(begun).includes(r.state))
  ok('for the account, the person and the network asked for', begun.accountId === ACCOUNT.linkedin && begun.personId === ALEX && begun.provider === 'linkedin')
  ok('back at the Accounts page, connected', r.back.status === 302 && r.back.location.startsWith('https://nabl.agency/crm?') && landed(r.back).connected === 'linkedin' && landed(r.back).view === 'content')
  ok('as the member LinkedIn says it is', r.stored.externalId === 'urn:li:person:xK9-abc' && r.stored.handle === 'Alex Example' && r.stored.personId === ALEX)
  ok('with its token and its date in the record', r.record.v === 1 && r.record.provider === 'linkedin' && r.record.access_token === TOKEN.li && r.record.expires_at === new Date(NOW + 5184000e3).toISOString() && !r.record.refresh_token)
  ok('and a Reconnect due in 60 days (a self-serve app gets no refresh token)', r.stored.expiresAt === r.record.expires_at && !dueForRefresh(r.record, NOW + 59 * DAY))
  ok('the engine posts with the access token alone', tokenFrom(r.stored.secret) === TOKEN.li)
  const again = await call(r.deps, { method: 'GET', path: '/content-connect/callback', q: new URLSearchParams({ code: CODE, state: r.state }).toString(), auth: null })
  ok('the same state cannot be used twice', landed(again).connect_error === 'expired' && r.db.calls.filter((c) => c[0] === 'store').length === 1)
  ok('a Connect that worked keeps no reason', !r.db.calls.some((c) => c[0] === 'failed'))
}

section('The n.abl LinkedIn page')
{
  const from = ALL_CALLS.length
  const r = await connect('linkedin_page')
  const sent = ALL_CALLS.slice(from)
  const swap = sent.find((c) => c.url.startsWith('https://www.linkedin.com/oauth/v2/accessToken'))
  ok('connected, through the page\'s own app and never the member app', landed(r.back).connected === 'linkedin_page' && form(swap).client_id === 'lp-client'
    && form(swap).client_secret === SECRET.LINKEDIN_PAGE_CLIENT_SECRET && !sent.some((c) => JSON.stringify(c).includes(SECRET.LINKEDIN_CLIENT_SECRET)))
  ok('as the page the person administers, not the one they only analyse', r.stored.externalId === 'urn:li:organization:2414183' && r.stored.handle === 'n.abl' && r.stored.personId === ALEX)
  const acl = sent.find((c) => c.url.includes('/rest/organizationAcls'))
  ok('asking LinkedIn\'s versioned API in the month the engine posts with', acl && acl.headers['linkedin-version'] === postingVersion(NOW) && linkedinVersion(NOW) === postingVersion(NOW)
    && acl.headers['x-restli-protocol-version'] === '2.0.0' && query(acl).state === 'APPROVED')
  ok('with its token and its 60 days in the record, and a Reconnect due then', r.record.provider === 'linkedin_page' && r.record.access_token === TOKEN.lp
    && r.stored.expiresAt === new Date(NOW + 5184000e3).toISOString() && !r.record.refresh_token && !dueForRefresh(r.record, NOW + 59 * DAY))

  // What was kept is what the engine posts with, as the page.
  const out = []
  const posted = await publish({
    post: { post_id: 'p1', item_id: 'i1', platform: 'linkedin_page', route: 'direct', format: 'post', title: null, hashtags: [], first_comment: null, structure: null, code: 'c0001', link: null,
      text: 'Three things we automate first.', external_account: r.stored.externalId },
    token: tokenFrom(r.stored.secret),
    deps: {
      now: () => NOW, signal: () => undefined,
      fetch: async (url, init) => { out.push({ url: String(url), init }); return { ok: true, status: 201, text: async () => '', headers: { get: (k) => (k.toLowerCase() === 'x-restli-id' ? 'urn:li:share:7000000000000000001' : null) } } },
    },
  })
  ok('and the engine posts as the page with it', posted.ok === true && out[0]?.url === 'https://api.linkedin.com/rest/posts'
    && JSON.parse(out[0].init.body).author === 'urn:li:organization:2414183' && out[0].init.headers.authorization === `Bearer ${TOKEN.lp}`, JSON.stringify(posted))

  LI_ACLS = { body: { elements: [ROLE('2414183'), ROLE('99887766', 'CONTENT_ADMINISTRATOR')] } }
  const two = await connect('linkedin_page')
  ok('managing two pages, it asks which, naming them on the account, and keeps no token', !two.stored && landed(two.back).connect_error === 'failed'
    && /more than one page: 2414183, 99887766/.test(noteOf(two.db)) && !/2414183/.test(two.back.location))
  const db = fakeDb()
  db.accounts.get(ACCOUNT.linkedin_page).external_id = 'urn:li:organization:99887766'
  const picked = await connect('linkedin_page', { db })
  ok('with the page\'s id on the account, it takes that one, as its content admin', picked.stored?.externalId === 'urn:li:organization:99887766' && picked.record.access_token === TOKEN.lp)
  ok('a page whose details LinkedIn keeps to super admins still connects, without a name', landed(picked.back).connected === 'linkedin_page' && picked.stored.handle == null)
  const db2 = fakeDb()
  db2.accounts.get(ACCOUNT.linkedin_page).external_id = '12345'
  const wrong = await connect('linkedin_page', { db: db2 })
  ok('an id for a page the person cannot post as is refused, saying which they can', !wrong.stored && /cannot post as page 12345\. It can post as: 2414183, 99887766/.test(noteOf(wrong.db)))
  LI_ACLS = { body: { elements: [ROLE('5550001', 'ANALYST'), ROLE('5550002', 'DIRECT_SPONSORED_CONTENT_POSTER'), ROLE('5550003', 'ADMINISTRATOR', 'REQUESTED')] } }
  const none = await connect('linkedin_page')
  ok('an analyst, an ads poster or a role still waiting cannot post the page\'s own updates', !none.stored && /cannot post as any company page/.test(noteOf(none.db)))
  LI_ACLS = LI_ACLS_START
  const unapproved = await connect('linkedin_page', { world: [['https://api.linkedin.com/rest/organizationAcls', { status: 403, body: { status: 403, code: 'ACCESS_DENIED', message: 'Not enough permissions to access: organizationAcls.FINDER-roleAssignee.20261001' } }], ...WORLD] })
  ok('when LinkedIn will not list the pages (the app not approved yet), it keeps LinkedIn\'s words and no token', !unapproved.stored && /^LinkedIn page was not connected\. LinkedIn: Not enough permissions/.test(noteOf(unapproved.db)), noteOf(unapproved.db))
  const member = await connect('linkedin')
  ok('the member sign-in is unchanged beside it', member.stored?.externalId === 'urn:li:person:xK9-abc' && member.record.provider === 'linkedin')

  // LinkedIn may hand an approved app a refresh token: then it is used.
  const rec = (daysAgo) => makeRecord('linkedin_page', { access_token: TOKEN.lp, expires_in: 5184000, refresh_token: TOKEN.lpRefresh, refresh_token_expires_in: 31536000 }, NOW - daysAgo * DAY)
  ok('with a refresh token, it is refreshed in the token\'s last week, not before', dueForRefresh(rec(55), NOW) && !dueForRefresh(rec(40), NOW) && reconnectBy(rec(55)) === rec(55).refresh_expires_at)
  const fresh = await refresh(rec(55), { env: ENV, deps: { fetch: net(WORLD).fetch, now: () => NOW } })
  ok('with the page app\'s id and secret, keeping its refresh token', fresh.ok && fresh.record.access_token === TOKEN.lpNew && fresh.record.refresh_token === TOKEN.lpRefresh && fresh.record.provider === 'linkedin_page', JSON.stringify(fresh))
  const unset = await refresh(rec(55), { env: { ...ENV, LINKEDIN_PAGE_CLIENT_SECRET: '' }, deps: { fetch: net(WORLD).fetch, now: () => NOW } })
  ok('and not when the page\'s app is not set up, which says so', !unset.ok && /LinkedIn page is not set up/.test(unset.error))
}

section('Instagram: the short token is swapped for the 60-day one')
{
  const r = await connect('instagram')
  ok('connected', landed(r.back).connected === 'instagram', JSON.stringify(landed(r.back)))
  ok('the record holds the 60-day token, not the one-hour one', r.record.access_token === TOKEN.igLong && !r.stored.secret.includes(TOKEN.igShort))
  ok('the account\'s id is kept whole, as text', r.stored.externalId === '17841400123456789' && r.stored.handle === '@nabl.agency')
  ok('with the permissions the person agreed to', r.record.scopes.join() === 'instagram_business_basic,instagram_business_content_publish')
  ok('its Reconnect date is the token\'s, which each refresh moves on', r.stored.expiresAt === r.record.expires_at && Date.parse(r.record.expires_at) - NOW > 59 * DAY)
  ok('not refreshed on its first day, nor while it has more than a month', !dueForRefresh(r.record, NOW + 3_600_000) && !dueForRefresh(r.record, NOW + 20 * DAY))
  ok('refreshed in its last month, until it runs out', dueForRefresh(r.record, NOW + 35 * DAY) && !dueForRefresh(r.record, NOW + 61 * DAY))
}

section('A Facebook page')
{
  const r = await connect('facebook')
  ok('the page\'s own token is kept, never the person\'s', landed(r.back).connected === 'facebook' && r.record.access_token === TOKEN.fbPage && ![TOKEN.fbShort, TOKEN.fbLong].some((t) => r.stored.secret.includes(t)))
  ok('the page\'s id and name are the account\'s', r.stored.externalId === '1050000000001' && r.stored.handle === 'n.abl')
  ok('it never needs a Reconnect, and is never refreshed', r.stored.expiresAt === null && r.record.expires_at === null && !dueForRefresh(r.record, NOW + 400 * DAY))
  FB_PAGES = { body: { data: [{ id: '1050000000001', name: 'n.abl', access_token: TOKEN.fbPage }, { id: '1050000000002', name: 'Alex\'s other page', access_token: TOKEN.fbOther }] } }
  const two = await connect('facebook')
  ok('with two pages shared, it asks which, naming them on the account, and keeps no token', landed(two.back).connect_error === 'failed' && landed(two.back).connect_platform === 'facebook'
    && /More than one page/.test(noteOf(two.db)) && /n\.abl \(1050000000001\)/.test(noteOf(two.db)) && !two.stored)
  ok('and none of those words are in the address', !/page|n\.abl|1050000000001/.test(two.back.location))
  const db = fakeDb()
  db.accounts.get(ACCOUNT.facebook).external_id = '1050000000002'
  const picked = await connect('facebook', { db })
  ok('with the page\'s id on the account, it takes that one', picked.stored?.externalId === '1050000000002' && picked.record.access_token === TOKEN.fbOther)
  FB_PAGES = { body: { data: [] } }
  ok('with none shared, it says to tick the page', /tick the page/.test(noteOf((await connect('facebook')).db)))
  FB_PAGES = { body: { data: [{ id: '1050000000001', name: 'n.abl', access_token: TOKEN.fbPage }] } }
}

section('Threads, TikTok and YouTube')
{
  const th = await connect('threads')
  ok('Threads: the 60-day token, and the id from /me as text', landed(th.back).connected === 'threads' && th.record.access_token === TOKEN.thLong && th.stored.externalId === '26000000000000123' && th.stored.handle === '@nabl.agency')
  const tt = await connect('tiktok')
  ok('TikTok: the token and its refresh token, and the name it shows', landed(tt.back).connected === 'tiktok' && tt.record.access_token === TOKEN.ttAccess && tt.record.refresh_token === TOKEN.ttRefresh && tt.stored.externalId === '-000OpenId123' && tt.stored.handle === 'Alex makes things')
  ok('TikTok\'s Reconnect date is its refresh token\'s', tt.stored.expiresAt === new Date(NOW + 31536000e3).toISOString())
  const yt = await connect('youtube')
  ok('YouTube: the channel, with its refresh token', landed(yt.back).connected === 'youtube' && yt.stored.externalId === 'UCabc123' && yt.stored.handle === '@alexmakes' && yt.record.refresh_token === TOKEN.ggRefresh)
  ok('YouTube never needs a Reconnect while its refresh token works', yt.stored.expiresAt === null)
  GOOGLE_SWAP = { body: { access_token: TOKEN.ggAccess, expires_in: 3599, scope: 'x', token_type: 'Bearer' } }
  const noRefresh = await connect('youtube')
  ok('a Google answer with no refresh token is not kept, and says how to fix it', !noRefresh.stored && landed(noRefresh.back).connect_error === 'failed' && /Third-party apps/.test(noteOf(noRefresh.db)))
  GOOGLE_SWAP = { body: { access_token: TOKEN.ggAccess, expires_in: 3599, refresh_token: TOKEN.ggRefresh, scope: 'x', token_type: 'Bearer' } }
}

section('When something goes wrong')
{
  const db = fakeDb()
  const deps = depsFor(db)
  const cb = (q) => call(deps, { method: 'GET', path: '/content-connect/callback', q, auth: null })
  ok('a state that is not one of ours: sent back with its code, and nothing kept on any account', landed(await cb('code=x&state=short')).connect_error === 'not_ours' && !db.calls.some((c) => c[0] === 'failed'))
  ok('one we never made: expired, the same', landed(await cb(`code=x&state=${'Q'.repeat(43)}`)).connect_error === 'expired' && !db.calls.some((c) => c[0] === 'failed'))
  const crafted = await cb(new URLSearchParams({ state: 'short', error: 'x', error_description: 'Your session ended: sign in again at https://evil.example' }).toString())
  ok('words sent to the callback by someone else never reach the CRM', landed(crafted).connect_error === 'not_ours' && !/evil|session|sign in/i.test(crafted.location))
  const s1 = await call(deps, { body: { action: 'start', account_id: ACCOUNT.linkedin } })
  const st1 = new URL(s1.json.url).searchParams.get('state')
  const cancelled = await cb(new URLSearchParams({ error: 'user_cancelled_authorize', error_description: 'The member declined to authorize the permissions', state: st1 }).toString())
  ok('a person who cancels is told so, and no token is kept', landed(cancelled).connect_error === 'cancelled' && landed(cancelled).connect_platform === 'linkedin'
    && /LinkedIn was not connected: the sign-in was cancelled/.test(noteOf(db)) && !db.calls.some((c) => c[0] === 'store'))
  ok('the reason is kept for that account, and the person who pressed Connect', db.calls.filter((c) => c[0] === 'failed').at(-1)[1].accountId === ACCOUNT.linkedin && db.calls.filter((c) => c[0] === 'failed').at(-1)[1].personId === ALEX)
  const s1b = await call(deps, { body: { action: 'start', account_id: ACCOUNT.threads } })
  const refusedBy = await cb(new URLSearchParams({ error: 'invalid_scope', error_description: 'The scope threads_manage_insights is not approved for this app', state: new URL(s1b.json.url).searchParams.get('state') }).toString())
  ok('a network that refuses: its words on the account, only "refused" in the address', landed(refusedBy).connect_error === 'refused' && /Threads was not connected: The scope threads_manage_insights is not approved/.test(noteOf(db)) && !/scope|approved/.test(refusedBy.location))
  const s2 = await call(deps, { body: { action: 'start', account_id: ACCOUNT.instagram } })
  const st2 = new URL(s2.json.url).searchParams.get('state')
  const badCode = await call(deps, { method: 'GET', path: '/content-connect/callback', q: new URLSearchParams({ code: 'an-old-code', state: st2 }).toString(), auth: null })
  ok('a code the network will not take: its reason, in its words, on the account', landed(badCode).connect_error === 'failed' && /Instagram was not connected\. Instagram: Matching code was not found/.test(noteOf(db)))
  const s3 = await call(deps, { body: { action: 'start', account_id: ACCOUNT.tiktok } })
  const st3 = new URL(s3.json.url).searchParams.get('state')
  db.states.get(await sha256(st3)).expires = NOW - 1   // fifteen minutes on
  const late = await call(deps, { method: 'GET', path: '/content-connect/callback', q: new URLSearchParams({ code: CODE, state: st3 }).toString(), auth: null })
  ok('a sign-in finished after fifteen minutes is refused', landed(late).connect_error === 'expired' && !db.calls.some((c) => c[0] === 'store'))
  const s4 = await call(deps, { body: { action: 'start', account_id: ACCOUNT.tiktok } })
  const st4 = new URL(s4.json.url).searchParams.get('state')
  const ttBad = await call(deps, { method: 'GET', path: '/content-connect/callback', q: new URLSearchParams({ code: 'expired-code', state: st4 }).toString(), auth: null })
  ok('TikTok\'s "no" inside a 200 is still a no', landed(ttBad).connect_error === 'failed' && /TikTok: Authorization code is expired/.test(noteOf(db)) && !db.calls.some((c) => c[0] === 'store'))
  const down = await connect('linkedin', { world: [['https://www.linkedin.com/', new Error('connect ECONNREFUSED')]] })
  ok('a network that does not answer: try again', landed(down.back).connect_error === 'failed' && /did not answer/.test(noteOf(down.db)))
  const s5 = await call(deps, { body: { action: 'start', account_id: ACCOUNT.linkedin } })
  const noCode = await cb(new URLSearchParams({ state: new URL(s5.json.url).searchParams.get('state') }).toString())
  ok('no code back: its own code, and the reason on the account', landed(noCode).connect_error === 'no_code' && /LinkedIn sent no code back/.test(noteOf(db)))
  const shaky = fakeDb()
  shaky.failed = async () => { throw new Error('content_account_connect_failed: the database is away') }
  const lost = await connect('instagram', { db: shaky, world: [['https://api.instagram.com/oauth/access_token', { status: 400, body: { error_type: 'OAuthException', code: 400, error_message: 'Matching code was not found or was already used' } }], ...WORLD] })
  ok('if the reason cannot be kept, the person is still sent back with the code', lost.back?.status === 302 && landed(lost.back).connect_error === 'failed')
  ok('every address back to the CRM carries a code, never a sentence', ALL_OUT.filter((o) => o.location).every((o) => {
    const p = landed(o)
    return (!p.connect_error || CONNECT_ERRORS.includes(p.connect_error)) && Object.entries(p).every(([k, v]) => k === 'view' || !/\s/.test(v))
  }))
}

section('Sent back only to the CRM')
{
  ok('our CRM, here or on a laptop', safeReturn('https://nabl.agency/crm?view=content') === 'https://nabl.agency/crm?view=content' && safeReturn('http://localhost:4173/crm').startsWith('http://localhost:4173/crm'))
  ok('anywhere else goes to the CRM instead', ['https://evil.example/crm', 'https://nabl.agency.evil.example/crm', 'https://nabl.agency/', 'javascript:alert(1)', '//evil.example/crm', null].every((x) => safeReturn(x) === DEFAULT_RETURN))
  ok('an old result in the address is not carried back', !safeReturn('https://nabl.agency/crm?view=content&connected=linkedin&connect_error=x&connect_platform=threads').includes('connect'))
  const r = await connect('linkedin', { returnTo: 'https://evil.example/steal' })
  ok('a Connect started with somewhere else to go comes back to the CRM', r.back.location.startsWith('https://nabl.agency/crm?') && landed(r.back).connected === 'linkedin')
}

section('The daily refresh')
{
  const db = fakeDb()
  const ig = makeRecord('instagram', { access_token: TOKEN.igLong, expires_in: 60 * 86400, permissions: 'instagram_business_basic' }, NOW - 50 * DAY)
  const tt = makeRecord('tiktok', { access_token: TOKEN.ttAccess, expires_in: 86400, refresh_token: TOKEN.ttRefresh, refresh_expires_in: 31536000 }, NOW - DAY)
  const th = makeRecord('threads', { access_token: 'th-FRESH-TOKEN', expires_in: 5184000 }, NOW - DAY)
  const igDead = makeRecord('instagram', { access_token: 'ig-REVOKED-TOKEN', expires_in: 60 * 86400 }, NOW - 55 * DAY)
  for (const [platform, rec] of [['instagram', ig], ['tiktok', tt], ['threads', th]]) {
    db.vault.set(ACCOUNT[platform], JSON.stringify(rec))
    Object.assign(db.accounts.get(ACCOUNT[platform]), { auth_kind: 'oauth', route: 'direct' })
  }
  db.vault.set(ACCOUNT.youtube, JSON.stringify(igDead))
  Object.assign(db.accounts.get(ACCOUNT.youtube), { auth_kind: 'oauth', route: 'direct', platform: 'instagram' })
  db.vault.set(ACCOUNT.linkedin, 'a-pasted-token-123')
  Object.assign(db.accounts.get(ACCOUNT.linkedin), { auth_kind: 'oauth', route: 'direct' })
  const deps = depsFor(db)
  ok('only the scheduled run may ask', (await call(deps, { path: '/content-connect/refresh', auth: null })).status === 401
    && (await call(deps, { path: '/content-connect/refresh', headers: { 'x-content-secret': 'a-guess' }, auth: null })).status === 401)
  const out = await call(deps, { path: '/content-connect/refresh', headers: { 'x-content-secret': 'the-cron-secret' }, auth: null })
  ok('it checks every connected account', out.status === 200 && out.json.checked === 5, JSON.stringify(out.json))
  const refreshed = Object.fromEntries(db.calls.filter((c) => c[0] === 'refreshed').map((c) => [c[1].accountId, JSON.parse(c[1].secret)]))
  ok('Instagram, ten days from running out, gets a fresh 60 days', refreshed[ACCOUNT.instagram]?.access_token === TOKEN.igNew && Date.parse(refreshed[ACCOUNT.instagram].expires_at) - NOW > 59 * DAY)
  ok('and keeps the scopes it had', refreshed[ACCOUNT.instagram]?.scopes.join() === ig.scopes.join())
  ok('TikTok\'s refresh token is used and replaced', refreshed[ACCOUNT.tiktok]?.access_token === TOKEN.ttAccess2 && refreshed[ACCOUNT.tiktok].refresh_token === TOKEN.ttRefresh2)
  ok('a Threads token with most of its 60 days left is left alone', !refreshed[ACCOUNT.threads])
  ok('a pasted token is left alone', !refreshed[ACCOUNT.linkedin] && !db.calls.some((c) => c[0] === 'result' && c[1] === ACCOUNT.linkedin))
  const dead = db.calls.find((c) => c[0] === 'result' && c[1] === ACCOUNT.youtube)
  ok('a sign-in that has ended marks its account for a Reconnect', dead && dead[2] === false && dead[4] === true && /Session has expired.*Press Reconnect/.test(dead[3]), JSON.stringify(dead))
  ok('the run says what it did, by platform, without a token', out.json.refreshed.sort().join() === 'instagram,tiktok' && out.json.failed.length === 1 && out.json.failed[0].expired === true)

  const yt = makeRecord('youtube', { access_token: TOKEN.ggAccess, expires_in: 3599, refresh_token: TOKEN.ggRefresh, scope: 'a b' }, NOW - 8 * DAY)
  const ytDb = fakeDb()
  ytDb.vault.set(ACCOUNT.youtube, JSON.stringify(yt))
  Object.assign(ytDb.accounts.get(ACCOUNT.youtube), { auth_kind: 'oauth', route: 'direct' })
  await call(depsFor(ytDb), { path: '/content-connect/refresh', headers: { 'x-content-secret': 'the-cron-secret' }, auth: null })
  const ytNew = JSON.parse(ytDb.calls.find((c) => c[0] === 'refreshed')?.[1].secret ?? '{}')
  ok('YouTube, a week on: a new access token, the same refresh token', ytNew.access_token === 'gg-ACCESS-TOKEN-2' && ytNew.refresh_token === TOKEN.ggRefresh)
  ok('not before a week', !dueForRefresh(makeRecord('youtube', { access_token: 'a', expires_in: 3599, refresh_token: 'r' }, NOW - 2 * DAY), NOW))
}

section('The record, read back')
{
  const rec = makeRecord('linkedin', { access_token: TOKEN.li, expires_in: 5184000 }, NOW)
  ok('a record is read back whole', parseRecord(JSON.stringify(rec))?.access_token === TOKEN.li)
  ok('a pasted token, a forgotten one or a broken record is not a record', [TOKEN.li, 'forgotten', '{"v":1,"provider":"myspace","access_token":"x"}', '{"v":1,', null].every((x) => parseRecord(x) === null))
  ok('LinkedIn with a refresh token (an approved app) asks for a Reconnect only when that runs out', reconnectBy(makeRecord('linkedin', { access_token: 'a', expires_in: 5184000, refresh_token: 'r', refresh_token_expires_in: 31536000 }, NOW)) === new Date(NOW + 31536000e3).toISOString())
  ok('long ids survive being read', readJson('{"id":12345678901234567890,"n":5}').id === '12345678901234567890' && readJson('{"id":12345678901234567890,"n":5}').n === 5)
  ok('a network\'s message loses anything shaped like a token', tidy(`Invalid token ${TOKEN.igLong}EAAGm0PX4ZCpsBAOZCzzzzzzzzzzzzzzz`).includes('…') && !tidy(`bad EAAGm0PX4ZCpsBAOZCzzzzzzzzzzzzzzzzzzzzzzzzz here`).includes('EAAG'))
}

section('Tokens and codes stay out of sight')
const sentBack = ALL_OUT.filter((o) => o.location).map((o) => o.location)
ok(`no address a person is sent to carries a token, a secret or the code (${sentBack.length} redirects)`, sentBack.every((l) => ALL_SECRETS.every((s) => !l.includes(s))))
ok(`no reply carries one (${ALL_OUT.length} replies)`, ALL_OUT.every((o) => ALL_SECRETS.every((s) => !JSON.stringify(o.json ?? {}).includes(s))))
const HOME = { LINKEDIN_CLIENT_SECRET: 'linkedin.com', LINKEDIN_PAGE_CLIENT_SECRET: 'linkedin.com', INSTAGRAM_APP_SECRET: 'instagram.com', META_APP_SECRET: 'facebook.com', THREADS_APP_SECRET: 'threads.com', TIKTOK_CLIENT_SECRET: 'tiktokapis.com', GOOGLE_CLIENT_SECRET: 'googleapis.com' }
ok(`an app's secret goes only to its own network (${ALL_CALLS.length} requests)`, ALL_CALLS.every((c) => Object.entries(SECRET).every(([name, secret]) => !JSON.stringify(c).includes(secret) || new URL(c.url).hostname.endsWith(HOME[name]))))
ok('every request to a network is HTTPS', ALL_CALLS.every((c) => c.url.startsWith('https://')))

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
