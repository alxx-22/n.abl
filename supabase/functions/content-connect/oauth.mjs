/* ============================================================
   content-connect: each network's own sign-in, for the Accounts page.

   Pure: which networks there are, the address of each one's sign-in, the
   swap of the code it hands back for tokens, the refresh, and the record
   kept in Vault. Every request goes through deps.fetch, so
   scripts/check-content-connect.mjs runs all of it against a fake network.
   handler.mjs routes requests; index.ts connects both to Deno and the
   database.

   What each network gives (from their documentation, 20 December 2026;
   business/19-content/services-and-apis.md has the sources):
     linkedin   posting as the member (w_member_social). The token lasts
                60 days, and a self-serve app gets no refresh token, so the
                Accounts page asks for a Reconnect before it runs out.
     linkedin_page
                posting as a company page (w_organization_social), through a
                second LinkedIn app of its own: LinkedIn grants the
                Community Management API only to a new app with no other
                product. The person signs in as themselves; organizationAcls
                says which pages they may post as. 60 days, as above, and a
                refresh token only if LinkedIn hands one over.
     instagram  Instagram Login, for a professional (creator or business)
                account. The one-hour token is swapped at once for a 60-day
                one, which the daily run refreshes.
     facebook   a page. Its token, made from a long-lived user token, does
                not expire.
     threads    as Instagram: one hour, swapped for 60 days, refreshed.
     tiktok     a short token and a refresh token that changes each time
                it is used.
     youtube    a one-hour token and a refresh token (Google gives one only
                with access_type=offline and prompt=consent).

   Nothing here logs. A token goes into one request to its own network and
   into the record handed back; error messages are the network's words,
   cut short, with anything shaped like a token taken out.
   ============================================================ */

/* Meta's Graph API version, moved on with the function secret
   META_GRAPH_VERSION rather than a code change. A Meta app can call only
   the versions current when it was made and later, so the default is
   recent. */
export const DEFAULT_GRAPH = 'v27.0'
export const graphVersion = (env = {}) => (/^v\d{1,3}\.\d{1,2}$/.test(String(env.META_GRAPH_VERSION || '')) ? env.META_GRAPH_VERSION : DEFAULT_GRAPH)

const THREADS_GRAPH = 'https://graph.threads.com'
const DAY = 86_400_000

export const PROVIDERS = {
  linkedin: {
    name: 'LinkedIn', platform: 'linkedin',
    id: 'LINKEDIN_CLIENT_ID', secret: 'LINKEDIN_CLIENT_SECRET',
    authorize: () => 'https://www.linkedin.com/oauth/v2/authorization',
    scopes: ['openid', 'profile', 'w_member_social'], sep: ' ',
  },
  // network: the site the person signs in on, where the page's own name
  // ('LinkedIn page') would read oddly.
  linkedin_page: {
    name: 'LinkedIn page', network: 'LinkedIn', platform: 'linkedin_page',
    id: 'LINKEDIN_PAGE_CLIENT_ID', secret: 'LINKEDIN_PAGE_CLIENT_SECRET',
    authorize: () => 'https://www.linkedin.com/oauth/v2/authorization',
    // Posting, reading the page's posts, and listing the pages a person
    // manages: all three are the Community Management API's.
    scopes: ['r_organization_social', 'w_organization_social', 'rw_organization_admin'], sep: ' ',
  },
  instagram: {
    name: 'Instagram', platform: 'instagram',
    id: 'INSTAGRAM_APP_ID', secret: 'INSTAGRAM_APP_SECRET',
    authorize: () => 'https://www.instagram.com/oauth/authorize',
    scopes: ['instagram_business_basic', 'instagram_business_content_publish', 'instagram_business_manage_insights'], sep: ',',
  },
  facebook: {
    name: 'Facebook', platform: 'facebook',
    id: 'META_APP_ID', secret: 'META_APP_SECRET',
    authorize: (env) => `https://www.facebook.com/${graphVersion(env)}/dialog/oauth`,
    scopes: ['pages_show_list', 'pages_manage_posts', 'pages_read_engagement'], sep: ',',
  },
  threads: {
    name: 'Threads', platform: 'threads',
    id: 'THREADS_APP_ID', secret: 'THREADS_APP_SECRET',
    authorize: () => 'https://threads.com/oauth/authorize',
    scopes: ['threads_basic', 'threads_content_publish', 'threads_manage_insights'], sep: ',',
  },
  tiktok: {
    name: 'TikTok', platform: 'tiktok', idParam: 'client_key',
    id: 'TIKTOK_CLIENT_KEY', secret: 'TIKTOK_CLIENT_SECRET',
    authorize: () => 'https://www.tiktok.com/v2/auth/authorize/',
    scopes: ['user.info.basic', 'video.upload', 'video.publish', 'video.list'], sep: ',',
  },
  youtube: {
    name: 'YouTube', platform: 'youtube',
    id: 'GOOGLE_CLIENT_ID', secret: 'GOOGLE_CLIENT_SECRET',
    authorize: () => 'https://accounts.google.com/o/oauth2/v2/auth',
    scopes: ['https://www.googleapis.com/auth/youtube.upload', 'https://www.googleapis.com/auth/youtube.readonly'], sep: ' ',
    extra: { access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true' },
  },
}
export const PROVIDER_IDS = Object.keys(PROVIDERS)

/* The function secrets this module reads: the apps' ids and secrets, and
   two optional ones. */
export const ENV_NAMES = [...new Set(PROVIDER_IDS.flatMap((id) => [PROVIDERS[id].id, PROVIDERS[id].secret])), 'META_GRAPH_VERSION', 'META_LOGIN_CONFIG_ID']

/* The provider for a platform, or null where there is no sign-in button. */
export const providerFor = (platform) => PROVIDER_IDS.find((id) => PROVIDERS[id].platform === platform) ?? null

/* Why a platform has no Connect button, in the words the page shows. */
export const OTHER_WAYS = {
  bluesky: 'Bluesky has no sign-in button for an app like this one. Make an app password in Bluesky and paste it here; it can be revoked on its own.',
  x: 'X charges for its API. Connect X through Buffer, or post by hand.',
}

export const configured = (id, env = {}) => Boolean(PROVIDERS[id] && String(env[PROVIDERS[id].id] || '').trim() && String(env[PROVIDERS[id].secret] || '').trim())

/* The address the Connect button sends a person to. */
export function authorizeUrl(id, { env, redirectUri, state }) {
  const p = PROVIDERS[id]
  if (!p) throw new Error(`No sign-in for ${id}.`)
  const q = new URLSearchParams({ [p.idParam ?? 'client_id']: String(env[p.id]).trim(), redirect_uri: redirectUri, response_type: 'code', state })
  // Facebook Login for Business names a configuration in place of scopes.
  if (id === 'facebook' && String(env.META_LOGIN_CONFIG_ID || '').trim()) q.set('config_id', String(env.META_LOGIN_CONFIG_ID).trim())
  else q.set('scope', p.scopes.join(p.sep))
  for (const [k, v] of Object.entries(p.extra ?? {})) q.set(k, v)
  return `${p.authorize(env)}?${q}`
}

/* ---------- talking to a network ---------- */

/* JSON with long numeric ids kept as text: Threads and Instagram send some
   as bare numbers too long for a double. */
const LONG_ID = /("(?:id|user_id|open_id)"\s*:\s*)(\d{16,})/g
export function readJson(text) {
  if (!text) return null
  try { return JSON.parse(String(text).replace(LONG_ID, '$1"$2"')) } catch { return null }
}

/* The network's own reason, short, with anything shaped like a token or a
   code taken out. */
export const tidy = (s) => String(s ?? '').replace(/[A-Za-z0-9._~+/-]{32,}=*/g, '…').replace(/\s+/g, ' ').trim().slice(0, 200)

function whyNot(body, status) {
  const e = body?.error
  // TikTok answers every call with an error object; "ok" means it worked.
  if (e && typeof e === 'object' && e.code === 'ok') return status >= 200 && status < 300 ? null : `it answered ${status}`
  if (status >= 200 && status < 300 && !e && !body?.error_type) return null
  const said = (e && typeof e === 'object' ? e.message : null) ?? body?.error_description ?? body?.error_message ?? (typeof e === 'string' ? e : null) ?? body?.message
  return tidy(said || `it answered ${status}`) || `it answered ${status}`
}

/* A sign-in that has ended: the person removed the app, the refresh token
   ran out, or the network revoked it. Reconnect is the only fix. */
const ended = (body, status) => status === 401 || body?.error === 'invalid_grant' || body?.error?.code === 190 || body?.code === 190
  || body?.error?.code === 'access_token_invalid' || /\b(expired|revoked|invalid_grant|has been invalidated|session is invalid)\b/i.test(JSON.stringify(body ?? ''))

async function ask(deps, url, init, name) {
  let res
  try {
    res = await deps.fetch(url, { ...init, signal: deps.signal?.(15_000) })
  } catch (err) {
    return { failed: { ok: false, error: `${name} did not answer (${err?.name === 'TimeoutError' ? 'it took too long' : 'the connection failed'}). Try again.`, expired: false } }
  }
  const body = readJson(await res.text().catch(() => ''))
  const why = whyNot(body, res.status)
  if (why) return { failed: { ok: false, error: `${name}: ${why}`, expired: ended(body, res.status) }, status: res.status }
  return { body: body ?? {} }
}
const FORM = { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' }
const post = (deps, url, fields, name) => ask(deps, url, { method: 'POST', headers: FORM, body: new URLSearchParams(fields).toString() }, name)
const get = (deps, url, name, token = null) => ask(deps, url, { method: 'GET', headers: { accept: 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) } }, name)
const qs = (o) => new URLSearchParams(o).toString()

/* LinkedIn's versioned API (/rest) wants a month it still serves, and
   Rest.li 2.0. Two months back is always served: the same month
   content-engine/publish.mjs posts with (the connect test checks they
   agree). */
export const linkedinVersion = (now) => {
  const d = new Date(now)
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth() - 2)
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}
const linkedinRest = (deps, url, token) => ask(deps, url, {
  method: 'GET',
  headers: { accept: 'application/json', authorization: `Bearer ${token}`, 'LinkedIn-Version': linkedinVersion(deps.now()), 'X-Restli-Protocol-Version': '2.0.0' },
}, 'LinkedIn')

const need = (token, name) => (typeof token?.access_token === 'string' && token.access_token
  ? null
  : { ok: false, error: `${name} did not hand over a token. Try again.`, expired: false })

/* ---------- the record kept in Vault ---------- */

const at = (now, seconds) => (Number(seconds) > 0 ? new Date(now + Number(seconds) * 1000).toISOString() : null)
const scopesOf = (token, id) => (typeof token.scope === 'string' && token.scope.trim()
  ? token.scope.split(/[\s,]+/).filter(Boolean)
  : Array.isArray(token.permissions) ? token.permissions.map(String)
    : typeof token.permissions === 'string' && token.permissions.trim() ? token.permissions.split(/[\s,]+/).filter(Boolean) : PROVIDERS[id].scopes)

export function makeRecord(id, token, now, previous = null) {
  const refresh = token.refresh_token ?? previous?.refresh_token ?? null
  return {
    v: 1, provider: id,
    access_token: token.access_token,
    ...(refresh ? { refresh_token: refresh } : {}),
    expires_at: at(now, token.expires_in),
    refresh_expires_at: token.refresh_token ? at(now, token.refresh_token_expires_in ?? token.refresh_expires_in) : previous?.refresh_expires_at ?? null,
    // A refresh answer may not list the scopes again: they have not changed.
    scopes: token.scope || token.permissions || !previous?.scopes ? scopesOf(token, id) : previous.scopes,
    obtained_at: new Date(now).toISOString(),
  }
}

/* The record in Vault, or null for a token pasted by hand. */
export function parseRecord(raw) {
  if (typeof raw !== 'string' || !raw.startsWith('{')) return null
  const r = readJson(raw)
  return r?.v === 1 && PROVIDERS[r.provider] && typeof r.access_token === 'string' ? r : null
}

/* When the person has to press Reconnect: the date the account page shows,
   kept in content_account.token_expires_at. Null when it never has to. */
export function reconnectBy(record) {
  switch (record.provider) {
    case 'instagram': case 'threads': return record.expires_at          // moved on by each refresh
    case 'tiktok': case 'youtube': return record.refresh_expires_at ?? null
    case 'linkedin': case 'linkedin_page': return record.refresh_token ? record.refresh_expires_at ?? null : record.expires_at
    default: return null                                                 // a Facebook page's token
  }
}

/* Whether the daily run should refresh this record now. */
export function dueForRefresh(record, now) {
  const left = record.expires_at ? Date.parse(record.expires_at) - now : Infinity
  const age = now - Date.parse(record.obtained_at)
  switch (record.provider) {
    // A long-lived token can be refreshed once it is a day old and until it
    // runs out; a month before is early enough to have thirty tries.
    case 'instagram': case 'threads': return left > 0 && left < 30 * DAY && age >= DAY
    // Each refresh gives a new refresh token: using it daily keeps it alive.
    case 'tiktok': return Boolean(record.refresh_token) && left < 12 * 3_600_000
    // The access token lasts an hour and is fetched when it is used; a
    // weekly refresh finds out early if the sign-in has ended.
    case 'youtube': return Boolean(record.refresh_token) && age >= 7 * DAY
    case 'linkedin': case 'linkedin_page': return Boolean(record.refresh_token) && left < 7 * DAY
    default: return false
  }
}

/* ---------- swapping the code ---------- */

/* The page roles that may post the page's own updates. A sponsored-content
   poster makes ads, not the page's posts. LinkedIn's Posts API page writes
   CONTENT_ADMIN for the role its role list calls CONTENT_ADMINISTRATOR. */
const PAGE_POSTERS = ['ADMINISTRATOR', 'CONTENT_ADMINISTRATOR', 'CONTENT_ADMIN']
/* A page's number, from the URN LinkedIn writes or the id a person typed. */
const organisationId = (v) => /^(?:urn:li:organization:)?(\d{1,20})$/.exec(String(v ?? '').trim())?.[1] ?? null

const SWAP = {
  async linkedin({ code, env, redirectUri, deps }) {
    const t = await post(deps, 'https://www.linkedin.com/oauth/v2/accessToken', {
      grant_type: 'authorization_code', code, client_id: env.LINKEDIN_CLIENT_ID, client_secret: env.LINKEDIN_CLIENT_SECRET, redirect_uri: redirectUri,
    }, 'LinkedIn')
    if (t.failed) return t.failed
    const missing = need(t.body, 'LinkedIn'); if (missing) return missing
    const me = await get(deps, 'https://api.linkedin.com/v2/userinfo', 'LinkedIn', t.body.access_token)
    if (me.failed) return me.failed
    if (!me.body.sub) return { ok: false, error: 'LinkedIn did not say whose account it is.', expired: false }
    return { ok: true, token: t.body, externalId: `urn:li:person:${me.body.sub}`, handle: me.body.name ?? null }
  },

  /* The person signs in as themselves; the token then posts as a page they
     manage. A page's id on the account picks one when they manage several. */
  async linkedin_page({ code, env, redirectUri, deps, account }) {
    const t = await post(deps, 'https://www.linkedin.com/oauth/v2/accessToken', {
      grant_type: 'authorization_code', code, client_id: env.LINKEDIN_PAGE_CLIENT_ID, client_secret: env.LINKEDIN_PAGE_CLIENT_SECRET, redirect_uri: redirectUri,
    }, 'LinkedIn')
    if (t.failed) return t.failed
    const missing = need(t.body, 'LinkedIn'); if (missing) return missing
    const token = t.body.access_token
    const acls = await linkedinRest(deps, `https://api.linkedin.com/rest/organizationAcls?${qs({ q: 'roleAssignee', state: 'APPROVED', count: '100' })}`, token)
    if (acls.failed) return acls.failed
    const pages = [...new Set((acls.body.elements ?? [])
      .filter((e) => PAGE_POSTERS.includes(e?.role) && (e.state ?? 'APPROVED') === 'APPROVED')
      .map((e) => organisationId(e.organization ?? e.organizationTarget))
      .filter(Boolean))]
    const wanted = organisationId(account?.external_id)
    const id = wanted ? pages.find((p) => p === wanted) : pages.length === 1 ? pages[0] : null
    if (!id) {
      if (!pages.length) return { ok: false, expired: false, error: 'LinkedIn says this account cannot post as any company page. Sign in as one of the page\'s admins (super or content admin), then connect again.' }
      const list = pages.slice(0, 6).join(', ')
      return {
        ok: false, expired: false,
        error: wanted ? `This LinkedIn account cannot post as page ${wanted}. It can post as: ${list}.`
          : `This LinkedIn account manages more than one page: ${list}. Put the page's id on the account (the number in its admin address, linkedin.com/company/…/admin), then connect again.`,
      }
    }
    // The page's name, for the Accounts page. Only a super admin may read
    // it, and the page posts without it.
    const org = await linkedinRest(deps, `https://api.linkedin.com/rest/organizations/${id}`, token)
    const name = org.failed ? null : org.body.localizedName ?? null
    return { ok: true, token: t.body, externalId: `urn:li:organization:${id}`, handle: name }
  },

  async instagram({ code, env, redirectUri, deps }) {
    const t = await post(deps, 'https://api.instagram.com/oauth/access_token', {
      client_id: env.INSTAGRAM_APP_ID, client_secret: env.INSTAGRAM_APP_SECRET, grant_type: 'authorization_code', redirect_uri: redirectUri, code,
    }, 'Instagram')
    if (t.failed) return t.failed
    const short = Array.isArray(t.body.data) ? t.body.data[0] ?? {} : t.body
    const missing = need(short, 'Instagram'); if (missing) return missing
    // The sign-in's token lasts an hour: swap it for the 60-day one at once.
    const long = await get(deps, `https://graph.instagram.com/access_token?${qs({ grant_type: 'ig_exchange_token', client_secret: env.INSTAGRAM_APP_SECRET, access_token: short.access_token })}`, 'Instagram')
    if (long.failed) return long.failed
    const missingLong = need(long.body, 'Instagram'); if (missingLong) return missingLong
    const me = await get(deps, `https://graph.instagram.com/${graphVersion(env)}/me?${qs({ fields: 'user_id,username', access_token: long.body.access_token })}`, 'Instagram')
    if (me.failed) return me.failed
    const userId = me.body.user_id ?? me.body.id ?? short.user_id
    if (!userId) return { ok: false, error: 'Instagram did not say whose account it is.', expired: false }
    return { ok: true, token: { ...long.body, permissions: short.permissions }, externalId: String(userId), handle: me.body.username ? `@${me.body.username}` : null }
  },

  async facebook({ code, env, redirectUri, deps, account }) {
    const v = graphVersion(env)
    const base = `https://graph.facebook.com/${v}`
    const short = await get(deps, `${base}/oauth/access_token?${qs({ client_id: env.META_APP_ID, redirect_uri: redirectUri, client_secret: env.META_APP_SECRET, code })}`, 'Facebook')
    if (short.failed) return short.failed
    const missing = need(short.body, 'Facebook'); if (missing) return missing
    const long = await get(deps, `${base}/oauth/access_token?${qs({ grant_type: 'fb_exchange_token', client_id: env.META_APP_ID, client_secret: env.META_APP_SECRET, fb_exchange_token: short.body.access_token })}`, 'Facebook')
    if (long.failed) return long.failed
    const missingLong = need(long.body, 'Facebook'); if (missingLong) return missingLong
    // A page's token made from a long-lived user token does not expire.
    const pages = await get(deps, `${base}/me/accounts?${qs({ fields: 'id,name,access_token', limit: '100', access_token: long.body.access_token })}`, 'Facebook')
    if (pages.failed) return pages.failed
    const list = (pages.body.data ?? []).filter((p) => p?.id && p?.access_token)
    const wanted = String(account?.external_id ?? '').trim()
    const page = wanted ? list.find((p) => String(p.id) === wanted) : list.length === 1 ? list[0] : null
    if (!page) {
      if (!list.length) return { ok: false, error: 'Facebook shared no pages. Connect again and tick the page when Facebook asks which to share.', expired: false }
      const names = list.slice(0, 6).map((p) => `${tidy(p.name)} (${p.id})`).join(', ')
      return {
        ok: false, expired: false,
        error: wanted ? `None of the pages shared is ${tidy(wanted)}. Shared: ${names}.` : `More than one page was shared: ${names}. Put the page's id on the account, then connect again.`,
      }
    }
    return { ok: true, token: { access_token: page.access_token, scope: PROVIDERS.facebook.scopes.join(',') }, externalId: String(page.id), handle: page.name ?? null }
  },

  async threads({ code, env, redirectUri, deps }) {
    const t = await post(deps, `${THREADS_GRAPH}/oauth/access_token`, {
      client_id: env.THREADS_APP_ID, client_secret: env.THREADS_APP_SECRET, code, grant_type: 'authorization_code', redirect_uri: redirectUri,
    }, 'Threads')
    if (t.failed) return t.failed
    const missing = need(t.body, 'Threads'); if (missing) return missing
    const long = await get(deps, `${THREADS_GRAPH}/access_token?${qs({ grant_type: 'th_exchange_token', client_secret: env.THREADS_APP_SECRET, access_token: t.body.access_token })}`, 'Threads')
    if (long.failed) return long.failed
    const missingLong = need(long.body, 'Threads'); if (missingLong) return missingLong
    // The id from /me, as text: the one in the token answer is a bare number.
    const me = await get(deps, `${THREADS_GRAPH}/v1.0/me?${qs({ fields: 'id,username', access_token: long.body.access_token })}`, 'Threads')
    if (me.failed) return me.failed
    if (!me.body.id) return { ok: false, error: 'Threads did not say whose account it is.', expired: false }
    return { ok: true, token: long.body, externalId: String(me.body.id), handle: me.body.username ? `@${me.body.username}` : null }
  },

  async tiktok({ code, env, redirectUri, deps }) {
    const t = await post(deps, 'https://open.tiktokapis.com/v2/oauth/token/', {
      client_key: env.TIKTOK_CLIENT_KEY, client_secret: env.TIKTOK_CLIENT_SECRET, code, grant_type: 'authorization_code', redirect_uri: redirectUri,
    }, 'TikTok')
    if (t.failed) return t.failed
    const missing = need(t.body, 'TikTok'); if (missing) return missing
    const me = await get(deps, 'https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name', 'TikTok', t.body.access_token)
    if (me.failed) return me.failed
    const user = me.body.data?.user ?? {}
    const openId = t.body.open_id ?? user.open_id
    if (!openId) return { ok: false, error: 'TikTok did not say whose account it is.', expired: false }
    return { ok: true, token: t.body, externalId: String(openId), handle: user.display_name ?? null }
  },

  async youtube({ code, env, redirectUri, deps }) {
    const t = await post(deps, 'https://oauth2.googleapis.com/token', {
      code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: redirectUri, grant_type: 'authorization_code',
    }, 'Google')
    if (t.failed) return t.failed
    const missing = need(t.body, 'Google'); if (missing) return missing
    // Google gives a refresh token only the first time a person agrees.
    if (!t.body.refresh_token) {
      return { ok: false, expired: false, error: 'Google did not hand over a refresh token. Remove n.abl under Third-party apps in your Google account\'s security settings, then connect again.' }
    }
    const me = await get(deps, 'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', 'YouTube', t.body.access_token)
    if (me.failed) return me.failed
    const channel = me.body.items?.[0]
    if (!channel?.id) return { ok: false, error: 'That Google account has no YouTube channel. Sign in with the account that owns the channel.', expired: false }
    return { ok: true, token: t.body, externalId: String(channel.id), handle: channel.snippet?.customUrl ?? channel.snippet?.title ?? null }
  },
}

/**
 * Swaps the code the network handed back for a token, and finds out whose
 * account it is. Returns { ok: true, record, externalId, handle } or
 * { ok: false, error }.
 */
export async function exchange(id, { code, env, redirectUri, deps, account = null }) {
  if (!SWAP[id]) return { ok: false, error: `No sign-in for ${id}.`, expired: false }
  if (!configured(id, env)) return { ok: false, error: `${PROVIDERS[id].name} is not set up: its app's id and secret are not in the function's secrets.`, expired: false }
  const r = await SWAP[id]({ code, env, redirectUri, deps, account })
  if (!r.ok) return r
  return { ok: true, record: makeRecord(id, r.token, deps.now()), externalId: r.externalId, handle: r.handle ? tidy(r.handle).slice(0, 120) : null }
}

/* ---------- refreshing ---------- */

const RENEW = {
  instagram: ({ record, deps }) => get(deps, `https://graph.instagram.com/refresh_access_token?${qs({ grant_type: 'ig_refresh_token', access_token: record.access_token })}`, 'Instagram'),
  threads: ({ record, deps }) => get(deps, `${THREADS_GRAPH}/refresh_access_token?${qs({ grant_type: 'th_refresh_token', access_token: record.access_token })}`, 'Threads'),
  tiktok: ({ record, env, deps }) => post(deps, 'https://open.tiktokapis.com/v2/oauth/token/', {
    client_key: env.TIKTOK_CLIENT_KEY, client_secret: env.TIKTOK_CLIENT_SECRET, grant_type: 'refresh_token', refresh_token: record.refresh_token,
  }, 'TikTok'),
  youtube: ({ record, env, deps }) => post(deps, 'https://oauth2.googleapis.com/token', {
    client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, grant_type: 'refresh_token', refresh_token: record.refresh_token,
  }, 'Google'),
  linkedin: ({ record, env, deps }) => post(deps, 'https://www.linkedin.com/oauth/v2/accessToken', {
    grant_type: 'refresh_token', refresh_token: record.refresh_token, client_id: env.LINKEDIN_CLIENT_ID, client_secret: env.LINKEDIN_CLIENT_SECRET,
  }, 'LinkedIn'),
  linkedin_page: ({ record, env, deps }) => post(deps, 'https://www.linkedin.com/oauth/v2/accessToken', {
    grant_type: 'refresh_token', refresh_token: record.refresh_token, client_id: env.LINKEDIN_PAGE_CLIENT_ID, client_secret: env.LINKEDIN_PAGE_CLIENT_SECRET,
  }, 'LinkedIn'),
}

/**
 * A fresh record for one that is due, or { ok: false, error, expired }.
 * expired means the sign-in has ended and only a Reconnect will do.
 */
export async function refresh(record, { env, deps }) {
  const id = record.provider
  if (!RENEW[id]) return { ok: false, error: `${PROVIDERS[id]?.name ?? id} tokens are not refreshed.`, expired: false }
  if (['tiktok', 'youtube', 'linkedin', 'linkedin_page'].includes(id) && !configured(id, env)) return { ok: false, error: `${PROVIDERS[id].name} is not set up: its app's id and secret are not in the function's secrets.`, expired: false }
  const r = await RENEW[id]({ record, env, deps })
  if (r.failed) return r.failed
  const missing = need(r.body, PROVIDERS[id].name); if (missing) return missing
  return { ok: true, record: makeRecord(id, r.body, deps.now(), record) }
}
