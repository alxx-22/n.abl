/* ============================================================
   Posting: one approved piece to one network.

   Called only by the engine's scheduled run, and only with posts the
   database handed over (content_due_posts): a piece a person approved
   and scheduled, whose time has come, for a platform with a connected
   account. Nothing here decides whether to post.

   Routes:
     direct   the network's own API, with a token from Vault
              (LinkedIn as Alex, Facebook page, Threads, Bluesky)
     buffer   Buffer's GraphQL API (one personal key, BUFFER_API_KEY,
              for the channels connected in Buffer: X, the LinkedIn page)
     by_hand  never reaches this file

   A token goes into a request header, or the body of a POST (Meta's
   form, Bluesky's session request), and nowhere else: not into a URL,
   a log line or an error message.

   Read on 20 December 2026 (business/19-content/services-and-apis.md):
     Bluesky  https://docs.bsky.app/docs/advanced-guides/posts
     LinkedIn https://learn.microsoft.com/linkedin/marketing/community-management/shares/posts-api
     Threads  https://developers.facebook.com/docs/threads/posts
     Facebook https://developers.facebook.com/docs/pages-api/posts
     Buffer   https://developers.buffer.com/ (createPost, post)
   ============================================================ */

import { PLATFORMS, charCount, threadParts } from './platforms.mjs'

/* Where a tracked link points: the Worker's /go/<slug> (content_go). */
export const LINK_BASE = 'https://nabl.agency/go/'

export const ROUTES = { direct: 'Straight to the network', buffer: 'Through Buffer', by_hand: 'By hand' }
export const DIRECT_PLATFORMS = ['linkedin', 'linkedin_page', 'facebook', 'threads', 'bluesky']
/* Until slides and videos are made as files (phases 2 and 3), a carousel
   or a video goes out by hand, as does anything for a network that only
   takes media. The database applies the same rule (content_due_posts). */
export const MEDIA_FORMATS = ['carousel', 'script']
export const MEDIA_PLATFORMS = ['instagram', 'tiktok', 'youtube']

/* How each platform can be posted: by hand always; through Buffer or
   directly where that can post what we make today. */
export const routesFor = (platform) => (PLATFORMS[platform]?.own
  // Our own site: the database publishes the article itself.
  ? ['direct']
  : MEDIA_PLATFORMS.includes(platform)
    ? ['by_hand']
    : ['by_hand', 'buffer', ...(DIRECT_PLATFORMS.includes(platform) ? ['direct'] : [])])
export const needsMedia = (platform, format) => MEDIA_FORMATS.includes(format) || MEDIA_PLATFORMS.includes(platform)

/* What the Accounts page says about each platform. */
export const ACCOUNT_HELP = {
  linkedin: {
    idLabel: 'Your LinkedIn member id (optional)', idPlaceholder: 'urn:li:person:…, or leave it empty to look it up',
    direct: 'Posts as you through LinkedIn’s Posts API. Make an app at developer.linkedin.com with the “Share on LinkedIn” and “Sign In with LinkedIn using OpenID Connect” products, then generate a token with the openid, profile and w_member_social scopes.',
    tokenLabel: 'Access token', expires: true,
    token: 'LinkedIn’s tokens last 60 days and this kind of app cannot renew them: hand over a new one before it expires. LinkedIn does not give apps like this a member’s post numbers, so type them in on the Tests page.',
  },
  linkedin_page: {
    idLabel: 'The page’s organisation id', idPlaceholder: 'urn:li:organization:123456',
    direct: 'Posts as the page through LinkedIn’s Posts API. It needs a second LinkedIn app, new, with only the Community Management API, which LinkedIn reviews first. Until then, connect the page through Buffer or post by hand.',
    tokenLabel: 'Access token', expires: true, token: 'From the approved app, with the w_organization_social scope.',
  },
  facebook: {
    idLabel: 'The page’s id', idPlaceholder: 'the number in the page’s About section',
    direct: 'Posts to the page through Meta’s Pages API. Our own page works with a Meta app in development mode, without app review.',
    tokenLabel: 'Page access token', expires: false,
    token: 'A page token with pages_manage_posts and pages_read_engagement. One made from a long-lived user token does not expire.',
  },
  instagram: {
    idLabel: 'Instagram account id', idPlaceholder: '', direct: 'Instagram only takes images and videos, which are not made as files yet: post by hand for now.',
    tokenLabel: 'Access token', expires: true, token: '',
  },
  threads: {
    idLabel: 'Threads user id', idPlaceholder: 'the number the Threads API gives for the account',
    direct: 'Posts through the Threads API. Our own account works with a Meta app in development mode, without app review.',
    tokenLabel: 'Threads access token', expires: true, token: 'A long-lived token with threads_basic, threads_content_publish and threads_manage_insights. It lasts 60 days.',
  },
  x: {
    idLabel: '', idPlaceholder: '', direct: 'X has no free API for posting: connect it through Buffer, or post by hand.',
    tokenLabel: '', expires: false, token: '',
  },
  tiktok: {
    idLabel: '', idPlaceholder: '', direct: 'TikTok only takes videos, and its API posts privately until TikTok audits the app: post by hand for now.',
    tokenLabel: '', expires: false, token: '',
  },
  youtube: {
    idLabel: '', idPlaceholder: '', direct: 'YouTube only takes videos, and its API uploads privately until Google audits the app: post by hand for now.',
    tokenLabel: '', expires: false, token: '',
  },
  bluesky: {
    idLabel: 'Your handle', idPlaceholder: 'nabl.bsky.social',
    direct: 'Posts through Bluesky’s open API, which is free.',
    tokenLabel: 'App password', expires: false,
    token: 'Make an app password in Bluesky under Settings, Privacy and security, App passwords. Never hand over the account’s own password: an app password can be revoked on its own.',
  },
}

/* ---------- the words that go out ---------- */

const TAG = /^[\p{L}\p{N}_]{1,60}$/u
const fits = (platform, s) => charCount(s) <= PLATFORMS[platform].max

/**
 * The text for one platform: its approved version, with hashtags and the
 * tracked link where the network takes them. Nothing is reworded.
 * Returns { parts, tags, link, title }: parts is one post, or a thread's
 * posts in order; link is the tracked link if it was put in, else null.
 */
export function compose({ platform, format, version, link = null }) {
  const p = PLATFORMS[platform]
  const tags = (version.hashtags || []).map((t) => String(t).replace(/^#/, '')).filter((t) => TAG.test(t)).slice(0, p.hashtags.advise || 3)
  const parts = format === 'thread' && p.thread ? threadParts(version.text) : [String(version.text).trim()]
  const last = parts.length - 1
  /* LinkedIn's hashtags are their own markup, added by the connector;
     everywhere else they end the last part, if they fit. */
  if (platform !== 'linkedin' && platform !== 'linkedin_page' && tags.length) {
    const withTags = `${parts[last]}\n\n${tags.map((t) => `#${t}`).join(' ')}`
    if (fits(platform, withTags)) parts[last] = withTags
  }
  /* The tracked link: on Facebook it is the post's link card; where links
     are not clickable (Instagram, TikTok) it is left out; elsewhere it
     ends the last part, or the first, whichever it fits. */
  let used = null
  if (link && p.links !== 'warn' && platform !== 'facebook') {
    for (const i of [last, 0]) {
      const withLink = `${parts[i]}\n\n${link}`
      if (fits(platform, withLink)) { parts[i] = withLink; used = link; break }
    }
  }
  if (platform === 'facebook' && link) used = link
  return { parts, tags: platform === 'linkedin' || platform === 'linkedin_page' ? tags : [], link: used, title: version.title || null }
}

/* LinkedIn's "little text": these characters are markup unless escaped. */
export const littleText = (s) => String(s).replace(/[\\|{}@[\]()<>#*_~]/g, (c) => `\\${c}`)

/* ---------- talking to the networks ---------- */

const TIMEOUT_MS = 20_000

/** What a refusal means: try again later, the token is no good, or stop. */
export function verdictOf(status) {
  if (status === 401) return { retry: false, expired: true }
  if (status === 429 || status >= 500 || status === 0) return { retry: true, expired: false }
  return { retry: false, expired: false }
}

/* A network's error, short, and with the token taken out in case the
   network echoed it. */
function failure(status, body, token, what) {
  let msg = ''
  try {
    const j = typeof body === 'string' ? JSON.parse(body) : body
    msg = j?.error?.message || j?.message || j?.errors?.[0]?.message || j?.error_description || j?.error || ''
  } catch { msg = String(body || '') }
  msg = String(msg || `answered ${status}`).replace(/\s+/g, ' ').slice(0, 280)
  if (token) msg = msg.split(token).join('…')
  return { ok: false, error: `${what}: ${msg}`, status, ...verdictOf(status) }
}

async function call(deps, url, init, token, what) {
  let res
  try {
    res = await deps.fetch(url, { ...init, signal: deps.signal?.() ?? (typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(TIMEOUT_MS) : undefined) })
  } catch (err) {
    return { failed: { ok: false, error: `${what}: could not be reached (${String(err?.name || 'network error')})`, status: 0, retry: true, expired: false } }
  }
  const text = await res.text().catch(() => '')
  let body = null
  try { body = text ? JSON.parse(text) : null } catch { body = text }
  if (!res.ok) return { failed: failure(res.status, body ?? text, token, what) }
  return { res, body }
}

const form = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)]))

/* ---------- Bluesky ---------- */

const BSKY = 'https://bsky.social/xrpc'
const BSKY_PUBLIC = 'https://public.api.bsky.app/xrpc'
const utf8 = (s) => new TextEncoder().encode(s).length

/** Links and hashtags as Bluesky's facets: byte ranges in UTF-8. */
export function bskyFacets(text) {
  const facets = []
  for (const m of text.matchAll(/https?:\/\/[^\s)]+/g)) {
    const start = utf8(text.slice(0, m.index))
    facets.push({ index: { byteStart: start, byteEnd: start + utf8(m[0]) }, features: [{ $type: 'app.bsky.richtext.facet#link', uri: m[0] }] })
  }
  for (const m of text.matchAll(/(^|\s)#([\p{L}\p{N}_]{1,60})/gu)) {
    const at = m.index + m[1].length
    const start = utf8(text.slice(0, at))
    facets.push({ index: { byteStart: start, byteEnd: start + utf8(`#${m[2]}`) }, features: [{ $type: 'app.bsky.richtext.facet#tag', tag: m[2] }] })
  }
  return facets
}

async function bluesky({ account, token, composed, deps }) {
  const s = await call(deps, `${BSKY}/com.atproto.server.createSession`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ identifier: account.external_id, password: token }),
  }, token, 'Bluesky')
  if (s.failed) return s.failed
  const { accessJwt, did, handle } = s.body ?? {}
  if (!accessJwt || !did) return { ok: false, error: 'Bluesky: no session came back', retry: true }
  let root = null
  let parent = null
  for (const text of composed.parts) {
    const facets = bskyFacets(text)
    const record = {
      $type: 'app.bsky.feed.post', text, createdAt: new Date(deps.now()).toISOString(), langs: ['en'],
      ...(facets.length ? { facets } : {}),
      ...(parent ? { reply: { root, parent } } : {}),
    }
    const r = await call(deps, `${BSKY}/com.atproto.repo.createRecord`, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${accessJwt}` },
      body: JSON.stringify({ repo: did, collection: 'app.bsky.feed.post', record }),
    }, accessJwt, 'Bluesky')
    if (r.failed) {
      // A thread that stopped halfway is out there: say so rather than retry.
      return root ? { ok: true, id: root.uri, url: bskyUrl(handle || did, root.uri), note: 'the thread stopped before its last part' } : r.failed
    }
    parent = { uri: r.body.uri, cid: r.body.cid }
    root ??= parent
  }
  return { ok: true, id: root.uri, url: bskyUrl(handle || did, root.uri) }
}
const bskyUrl = (who, uri) => `https://bsky.app/profile/${who}/post/${String(uri).split('/').pop()}`

async function blueskyNumbers({ post, deps }) {
  const r = await call(deps, `${BSKY_PUBLIC}/app.bsky.feed.getPosts?uris=${encodeURIComponent(post.external_id)}`, { method: 'GET' }, null, 'Bluesky')
  if (r.failed) return r.failed
  const p = r.body?.posts?.[0]
  if (!p) return { ok: false, error: 'Bluesky: the post is gone', retry: false }
  return { ok: true, numbers: { reactions: p.likeCount ?? 0, comments: p.replyCount ?? 0, shares: (p.repostCount ?? 0) + (p.quoteCount ?? 0) } }
}

/* ---------- LinkedIn ---------- */

/* LinkedIn wants the month of the API version it is asked for, and
   supports each for a year: two months back is always current. */
export const linkedinVersion = (now) => {
  const d = new Date(now)
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth() - 2)
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

async function linkedin({ platform, account, token, composed, deps }) {
  let author = String(account.external_id || '').trim()
  if (platform === 'linkedin_page' && /^\d+$/.test(author)) author = `urn:li:organization:${author}`
  if (platform === 'linkedin' && author && !author.startsWith('urn:')) author = `urn:li:person:${author}`
  if (!author && platform === 'linkedin') {
    const me = await call(deps, 'https://api.linkedin.com/v2/userinfo', { method: 'GET', headers: { authorization: `Bearer ${token}` } }, token, 'LinkedIn')
    if (me.failed) return me.failed
    if (!me.body?.sub) return { ok: false, error: 'LinkedIn: the token does not say whose it is; add your member id under Accounts', retry: false }
    author = `urn:li:person:${me.body.sub}`
  }
  if (!/^urn:li:(person|organization):[A-Za-z0-9_-]+$/.test(author)) return { ok: false, error: 'LinkedIn: the account id is not a LinkedIn URN', retry: false }
  const commentary = [littleText(composed.parts[0]), composed.tags.map((t) => `{hashtag|\\#|${t}}`).join(' ')].filter(Boolean).join('\n\n')
  const r = await call(deps, 'https://api.linkedin.com/rest/posts', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`, 'content-type': 'application/json',
      'LinkedIn-Version': linkedinVersion(deps.now()), 'X-Restli-Protocol-Version': '2.0.0',
    },
    body: JSON.stringify({
      author, commentary, visibility: 'PUBLIC',
      distribution: { feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: [] },
      lifecycleState: 'PUBLISHED', isReshareDisabledByAuthor: false,
    }),
  }, token, 'LinkedIn')
  if (r.failed) return r.failed
  const urn = r.res.headers.get('x-restli-id') || r.res.headers.get('x-linkedin-id') || r.body?.id
  if (!urn) return { ok: false, error: 'LinkedIn took the post but did not say its id: check LinkedIn and record the link by hand', retry: false }
  return { ok: true, id: urn, url: `https://www.linkedin.com/feed/update/${urn}/` }
}

/* ---------- Meta: Facebook page and Threads ---------- */

/* Meta's Graph API version, which can be moved on with a function secret
   rather than a code change; anything not shaped like one is ignored. A
   Meta app can call only the versions current when it was made and later,
   so the default is recent (content-connect uses the same). */
const graphVersion = (deps) => (/^v\d{1,3}\.\d{1,2}$/.test(String(deps.env?.META_GRAPH_VERSION || '')) ? deps.env.META_GRAPH_VERSION : 'v27.0')

async function facebook({ account, token, composed, deps }) {
  const v = graphVersion(deps)
  const r = await call(deps, `https://graph.facebook.com/${v}/${encodeURIComponent(account.external_id)}/feed`, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: form({ message: composed.parts[0], link: composed.link, access_token: token }),
  }, token, 'Facebook')
  if (r.failed) return r.failed
  if (!r.body?.id) return { ok: false, error: 'Facebook did not say the post’s id', retry: false }
  return { ok: true, id: r.body.id, url: `https://www.facebook.com/${r.body.id}` }
}

async function facebookNumbers({ post, token, deps }) {
  const v = graphVersion(deps)
  const fields = 'shares,reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0)'
  const r = await call(deps, `https://graph.facebook.com/${v}/${encodeURIComponent(post.external_id)}?fields=${encodeURIComponent(fields)}`, {
    method: 'GET', headers: { authorization: `Bearer ${token}` },
  }, token, 'Facebook')
  if (r.failed) return r.failed
  const b = r.body ?? {}
  return { ok: true, numbers: { reactions: b.reactions?.summary?.total_count ?? 0, comments: b.comments?.summary?.total_count ?? 0, shares: b.shares?.count ?? 0 } }
}

// Threads' API host, as its documentation now gives it.
const THREADS = 'https://graph.threads.com/v1.0'
async function threads({ account, token, composed, deps }) {
  const user = encodeURIComponent(account.external_id)
  const posting = { 'content-type': 'application/x-www-form-urlencoded' }
  let first = null
  let previous = null
  for (const text of composed.parts) {
    const made = await call(deps, `${THREADS}/${user}/threads`, { method: 'POST', headers: posting, body: form({ media_type: 'TEXT', text, reply_to_id: previous, access_token: token }) }, token, 'Threads')
    if (made.failed) return first ? { ok: true, id: first, url: null, note: 'the thread stopped before its last part' } : made.failed
    // Threads asks for a moment between making a post and publishing it.
    await deps.sleep?.(1500)
    const pub = await call(deps, `${THREADS}/${user}/threads_publish`, { method: 'POST', headers: posting, body: form({ creation_id: made.body?.id, access_token: token }) }, token, 'Threads')
    if (pub.failed) return first ? { ok: true, id: first, url: null, note: 'the thread stopped before its last part' } : pub.failed
    previous = pub.body?.id
    first ??= previous
  }
  const link = await call(deps, `${THREADS}/${encodeURIComponent(first)}?fields=permalink`, { method: 'GET', headers: { authorization: `Bearer ${token}` } }, token, 'Threads')
  return { ok: true, id: first, url: link.failed ? null : link.body?.permalink ?? null }
}

async function threadsNumbers({ post, token, deps }) {
  const r = await call(deps, `${THREADS}/${encodeURIComponent(post.external_id)}/insights?metric=views,likes,replies,reposts,quotes,shares`, {
    method: 'GET', headers: { authorization: `Bearer ${token}` },
  }, token, 'Threads')
  if (r.failed) return r.failed
  const got = Object.fromEntries((r.body?.data ?? []).map((m) => [m.name, Number(m.total_value?.value ?? m.values?.[0]?.value ?? 0) || 0]))
  return { ok: true, numbers: { impressions: got.views ?? 0, reactions: got.likes ?? 0, comments: got.replies ?? 0, shares: (got.reposts ?? 0) + (got.quotes ?? 0) + (got.shares ?? 0) } }
}

/* ---------- Buffer ---------- */

const BUFFER = 'https://api.buffer.com'
async function gql(deps, query) {
  const key = deps.env?.BUFFER_API_KEY
  if (!key) return { failed: { ok: false, error: 'Buffer: BUFFER_API_KEY is not set', retry: false, byHand: true } }
  const r = await call(deps, BUFFER, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify({ query }) }, key, 'Buffer')
  if (r.failed) return r
  if (r.body?.errors?.length) return { failed: failure(400, r.body, key, 'Buffer') }
  return r
}

/* The values go in as GraphQL string literals (JSON's escaping is
   GraphQL's), so nothing depends on the names of Buffer's input types. */
const lit = (s) => JSON.stringify(String(s))
const CREATE = (text, channelId) => `mutation {
  createPost(input: { text: ${lit(text)}, channelId: ${lit(channelId)}, schedulingType: automatic, mode: shareNow }) {
    __typename
    ... on PostActionSuccess { post { id status externalLink } }
    ... on MutationError { message }
  }
}`
const READ = (id) => `query {
  post(input: { id: ${lit(id)} }) { id status externalLink sentAt error { message } metrics { type name value } }
}`

async function buffer({ format, account, composed, deps }) {
  // Buffer takes threads through per-network settings this engine does not
  // send yet: a thread goes out by hand.
  if (composed.parts.length > 1 || format === 'thread') return { ok: false, byHand: true, error: 'Buffer cannot take a thread from here yet: post it by hand.' }
  const r = await gql(deps, CREATE(composed.parts[0], account.external_id))
  if (r.failed) return r.failed
  const out = r.body?.data?.createPost
  if (!out?.post?.id) {
    const limited = /limit/i.test(out?.__typename || '') || /limit/i.test(out?.message || '')
    return { ok: false, error: `Buffer: ${String(out?.message || 'it did not take the post').slice(0, 280)}`, retry: limited, expired: /unauthori[sz]ed/i.test(out?.__typename || '') }
  }
  /* Buffer has taken it and sends it now. It is published once Buffer
     says it was sent, which the next run asks. */
  return { ok: true, handed: true, id: `buffer:${out.post.id}`, url: out.post.externalLink || null }
}

/** Whether Buffer sent a post it took. */
export async function confirmBuffer({ post, deps }) {
  const r = await gql(deps, READ(String(post.external_id).replace(/^buffer:/, '')))
  // Buffer has the post: not being able to ask about it now is no reason
  // to call it failed. After two hours a person looks (content_posts_to_confirm).
  if (r.failed) return { ...r.failed, waiting: true }
  const p = r.body?.data?.post
  const status = String(p?.status || '').toLowerCase()
  if (status === 'sent') return { ok: true, url: p.externalLink || null }
  if (status === 'error') return { ok: false, error: `Buffer could not send it: ${String(p.error?.message || 'no reason given').slice(0, 280)}`, retry: false }
  return { ok: false, waiting: true }
}

const BUFFER_METRICS = {
  impressions: 'impressions', views: 'impressions', reach: 'reach', reactions: 'reactions', likes: 'reactions', favorites: 'reactions',
  comments: 'comments', replies: 'comments', shares: 'shares', reposts: 'shares', retweets: 'shares', quotes: 'shares',
  saves: 'saves', clicks: 'clicks', linkclicks: 'clicks', link_clicks: 'clicks',
}
async function bufferNumbers({ post, deps }) {
  const r = await gql(deps, READ(String(post.external_id).replace(/^buffer:/, '')))
  if (r.failed) return r.failed
  const numbers = {}
  for (const m of r.body?.data?.post?.metrics ?? []) {
    const ours = BUFFER_METRICS[String(m.type || m.name || '').toLowerCase().replace(/\s+/g, '_')]
    if (ours) numbers[ours] = (numbers[ours] ?? 0) + Math.max(0, Math.round(Number(m.value) || 0))
  }
  return Object.keys(numbers).length ? { ok: true, numbers } : { ok: false, error: 'Buffer has no numbers for it yet', retry: true }
}

/* ---------- the two calls the engine makes ---------- */

const DIRECT = { bluesky, linkedin, linkedin_page: linkedin, facebook, threads }

/**
 * Send one post. post is a row from content_due_posts (with its version's
 * text, title and hashtags); token is the account's, from Vault, for a
 * direct post. Resolves to { ok, id, url, handed?, note? } or
 * { ok: false, error, retry, expired, byHand? }. Never throws.
 */
export async function publish({ post, token = null, deps }) {
  try {
    if (needsMedia(post.platform, post.format)) return { ok: false, byHand: true, error: 'It needs its slides or video as files, which are not made yet: post it by hand.' }
    if (!post.text) return { ok: false, error: 'There is no approved version for this platform.', retry: false }
    const composed = compose({ platform: post.platform, format: post.format, version: post, link: post.link })
    const account = { external_id: post.external_account }
    if (post.route === 'buffer') {
      if (!account.external_id) return { ok: false, byHand: true, error: 'No Buffer channel is set for this platform.' }
      return await buffer({ format: post.format, account, composed, deps })
    }
    const send = DIRECT[post.platform]
    if (!send) return { ok: false, byHand: true, error: 'This platform is not posted to directly.' }
    if (!token) return { ok: false, byHand: true, error: 'The account has no token: connect it under Accounts, or post this one by hand.' }
    if (post.platform !== 'linkedin' && !account.external_id) return { ok: false, byHand: true, error: 'The account has no id: add it under Accounts.' }
    return await send({ platform: post.platform, format: post.format, account, token, composed, deps })
  } catch (err) {
    return { ok: false, error: `It could not be sent: ${String(err?.message || err).slice(0, 200)}`, retry: true }
  }
}

/** Read a published post's numbers. Resolves to { ok, numbers } or a failure. */
export async function readNumbers({ post, token = null, deps }) {
  try {
    if (post.route === 'buffer') return await bufferNumbers({ post, deps })
    if (post.platform === 'bluesky') return await blueskyNumbers({ post, deps })
    if (!token) return { ok: false, error: 'no token', retry: false }
    if (post.platform === 'threads') return await threadsNumbers({ post, token, deps })
    if (post.platform === 'facebook') return await facebookNumbers({ post, token, deps })
    return { ok: false, error: 'this network does not hand over its numbers', retry: false }
  } catch (err) {
    return { ok: false, error: String(err?.message || err).slice(0, 200), retry: true }
  }
}

/** The networks whose numbers the engine reads by itself (content_metrics_due holds the same list). */
export const READABLE = { direct: ['bluesky', 'threads', 'facebook', 'website'], buffer: 'all' }
