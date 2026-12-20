#!/usr/bin/env node
/* ============================================================
   Posting — the words that go out and the calls to each network
   (supabase/functions/content-engine/publish.mjs).

   Every network here is a fake: it answers the way the network's own
   documentation says it does, and records each request, so the checks
   can look at exactly what would have been sent. Nothing leaves this
   machine.

   Usage: node scripts/check-content-publish.mjs
   ============================================================ */

import {
  compose, littleText, bskyFacets, linkedinVersion, verdictOf, publish, readNumbers, confirmBuffer,
  needsMedia, routesFor, LINK_BASE, ACCOUNT_HELP, DIRECT_PLATFORMS, READABLE,
} from '../supabase/functions/content-engine/publish.mjs'
import { PLATFORM_IDS, NETWORK_IDS, charCount } from '../supabase/functions/content-engine/platforms.mjs'
import { runPosting, tokenFrom } from '../supabase/functions/content-engine/posting.mjs'

let pass = 0, fail = 0
const ok = (name, cond, detail = '') => {
  if (cond) { pass++; console.log(`  ✓ ${name}`) } else { fail++; console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`) }
}
const section = (s) => console.log(`\n${s}`)

const NOW = Date.parse('2026-12-20T09:30:00Z')
const L = `${LINK_BASE}ab12cd34`
const TOKENS = { bsky: 'app-pass-SECRET-1', jwt: 'jwt-SECRET-1', li: 'li-TOKEN-SECRET-9', fb: 'fb-TOKEN-SECRET-9', th: 'th-TOKEN-SECRET-9', buffer: 'buffer-KEY-SECRET-9', connected: 'li-CONNECTED-SECRET-7', refresh: 'refresh-SECRET-7' }
const ALL_CALLS = []
const ALL_RESULTS = []

/* A fake network: routes are [prefix or regex, answer], tried in order. An
   answer is { status, body, headers }, a function of the request giving
   one, or an Error to throw as fetch would. */
function net(routes) {
  const calls = []
  const fetch = async (url, init = {}) => {
    const call = { url: String(url), method: init.method || 'GET', headers: Object.fromEntries(Object.entries(init.headers || {}).map(([k, v]) => [k.toLowerCase(), v])), body: init.body == null ? null : String(init.body) }
    calls.push(call)
    ALL_CALLS.push(call)
    for (const [match, answer] of routes) {
      if (typeof match === 'string' ? call.url.startsWith(match) : match.test(call.url)) {
        const a = typeof answer === 'function' ? answer(call, calls) : answer
        if (a instanceof Error) throw a
        if (a === null) return null
        return reply(a)
      }
    }
    return reply({ status: 404, body: { error: 'no such route' } })
  }
  return { fetch, calls }
}
const reply = ({ status = 200, body = {}, headers = {} }) => ({
  ok: status >= 200 && status < 300, status,
  text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
  headers: { get: (k) => headers[k.toLowerCase()] ?? null },
})
const slept = []
const depsFor = (n, env = {}) => ({ fetch: n.fetch, now: () => NOW, sleep: async (ms) => { slept.push(ms) }, signal: () => undefined, env })
const json = (call) => JSON.parse(call.body)
const formOf = (call) => Object.fromEntries(new URLSearchParams(call.body))
async function send(args) {
  const r = await publish(args)
  ALL_RESULTS.push(r)
  return r
}
async function numbers(args) {
  const r = await readNumbers(args)
  ALL_RESULTS.push(r)
  return r
}
const post = (over) => ({ post_id: 'p1', item_id: 'i1', route: 'direct', format: 'post', title: null, hashtags: [], first_comment: null, structure: null, code: 'c0042', link: L, ...over })

section('Which way each platform goes')
ok('every network can be posted by hand', NETWORK_IDS.every((p) => routesFor(p).includes('by_hand')))
ok('our own site is only ever the engine\'s: no account, no Buffer, never by hand', routesFor('website').join() === 'direct' && !NETWORK_IDS.includes('website') && PLATFORM_IDS.includes('website'))
ok('Instagram, TikTok and YouTube only by hand, until images and videos are made as files', ['instagram', 'tiktok', 'youtube'].every((p) => routesFor(p).join() === 'by_hand'))
ok('the rest through Buffer too', NETWORK_IDS.filter((p) => !['instagram', 'tiktok', 'youtube'].includes(p)).every((p) => routesFor(p).includes('buffer')))
ok('only LinkedIn, the Facebook page, Threads and Bluesky are posted to directly', NETWORK_IDS.filter((p) => routesFor(p).includes('direct')).sort().join() === [...DIRECT_PLATFORMS].sort().join()
  && !routesFor('x').includes('direct') && !routesFor('instagram').includes('direct'))
ok('every network has its own help on the Accounts page', NETWORK_IDS.every((p) => ACCOUNT_HELP[p] && ACCOUNT_HELP[p].direct))
ok('no help text asks for an account\'s own password', Object.values(ACCOUNT_HELP).every((h) => !/your password|account password/i.test(`${h.direct} ${h.token}`)))
ok('slides and videos are posted by hand until they are made as files', needsMedia('linkedin', 'carousel') && needsMedia('x', 'script') && needsMedia('instagram', 'post') && needsMedia('tiktok', 'script') && !needsMedia('linkedin', 'post') && !needsMedia('x', 'thread'))
ok('a tracked link goes through our own site', LINK_BASE === 'https://nabl.agency/go/')
ok('the engine reads numbers itself only where the network gives them, and our own site\'s reads', READABLE.direct.sort().join() === 'bluesky,facebook,threads,website' && READABLE.buffer === 'all')

section('The words that go out')
{
  const li = compose({ platform: 'linkedin', format: 'post', version: { text: 'Quotes take a day.', hashtags: ['#CRM', 'small business', 'Automation', 'Ops', 'Extra'] }, link: L })
  ok('LinkedIn: the approved text, then the link', li.parts.length === 1 && li.parts[0] === `Quotes take a day.\n\n${L}` && li.link === L)
  ok('LinkedIn: hashtags go to LinkedIn\'s own markup, cleaned, at most three', li.tags.join() === 'CRM,Automation,Ops')

  const x = compose({ platform: 'x', format: 'post', version: { text: 'Quotes take a day.', hashtags: ['CRM', 'Ops', 'Extra'] }, link: L })
  ok('X: the text, its two hashtags, then the link', x.parts[0] === `Quotes take a day.\n\n#CRM #Ops\n\n${L}`, JSON.stringify(x.parts[0]))
  const full = 'a'.repeat(276)
  const xFull = compose({ platform: 'x', format: 'post', version: { text: full, hashtags: ['CRM'] }, link: L })
  ok('X: nothing is added that would take a post past 280', xFull.parts[0] === full && xFull.link === null)

  const thread = compose({ platform: 'x', format: 'thread', version: { text: 'One.\n---\nTwo.\n---\nThree.', hashtags: [] }, link: L })
  ok('a thread becomes its parts, with the link on the last', thread.parts.length === 3 && thread.parts[0] === 'One.' && thread.parts[2] === `Three.\n\n${L}`)
  const longLast = compose({ platform: 'x', format: 'thread', version: { text: `One.\n---\n${'b'.repeat(275)}`, hashtags: [] }, link: L })
  ok('if the last part is full, the link goes on the first', longLast.parts[0] === `One.\n\n${L}` && longLast.parts[1].length === 275)

  const ig = compose({ platform: 'instagram', format: 'post', version: { text: 'Caption', hashtags: [] }, link: L })
  ok('Instagram: no link, where it cannot be clicked', !ig.parts[0].includes('http') && ig.link === null)
  const fb = compose({ platform: 'facebook', format: 'post', version: { text: 'On our page.', hashtags: ['CRM'] }, link: L })
  ok('Facebook: the link goes as the post\'s link card, not in the text', fb.parts[0] === 'On our page.\n\n#CRM' && fb.link === L)
  const th = compose({ platform: 'threads', format: 'thread', version: { text: 'All in one.', hashtags: [] }, link: L })
  ok('Threads takes a thread as one post', th.parts.length === 1)
  const plain = compose({ platform: 'bluesky', format: 'post', version: { text: '  Spaces round it.  ', hashtags: null }, link: null })
  ok('with no link and no tags, the text goes as it was approved', plain.parts[0] === 'Spaces round it.' && plain.link === null)
}

section('LinkedIn\'s little text')
ok('every character LinkedIn treats as markup is escaped', littleText('a (b) #c @d [e] {f} <g> h_i*j~k|l\\m') === 'a \\(b\\) \\#c \\@d \\[e\\] \\{f\\} \\<g\\> h\\_i\\*j\\~k\\|l\\\\m')
ok('ordinary words and links are left alone', littleText(`Plain words, a link: ${L}`) === `Plain words, a link: ${L}`)

section('Bluesky\'s links and hashtags')
{
  const text = `£5 a month — see ${L} #CRM and #Ops`
  const bytes = new TextEncoder().encode(text)
  const cut = (f) => new TextDecoder().decode(bytes.slice(f.index.byteStart, f.index.byteEnd))
  const facets = bskyFacets(text)
  const link = facets.find((f) => f.features[0].$type === 'app.bsky.richtext.facet#link')
  const tags = facets.filter((f) => f.features[0].$type === 'app.bsky.richtext.facet#tag')
  ok('the link is marked by its UTF-8 bytes, after a £ and a dash', link && cut(link) === L && link.features[0].uri === L)
  ok('each hashtag is marked, without the #', tags.length === 2 && cut(tags[0]) === '#CRM' && tags[0].features[0].tag === 'CRM' && cut(tags[1]) === '#Ops')
  ok('a # inside a word is not a hashtag', bskyFacets('issue#4 is fine').length === 0)
}

section('LinkedIn\'s API version')
ok('asks for the version from two months back', linkedinVersion(NOW) === '202610')
ok('across a new year', linkedinVersion(Date.parse('2027-01-15T00:00:00Z')) === '202611' && linkedinVersion(Date.parse('2027-02-28T00:00:00Z')) === '202612')
ok('at the end of a long month', linkedinVersion(Date.parse('2027-03-31T00:00:00Z')) === '202701')

section('When a network says no')
ok('401: the token is no good', verdictOf(401).expired && !verdictOf(401).retry)
ok('429 and 5xx, or no answer: try again later', verdictOf(429).retry && verdictOf(503).retry && verdictOf(0).retry)
ok('anything else: stop and say why', !verdictOf(400).retry && !verdictOf(400).expired && !verdictOf(403).retry)

section('Bluesky')
{
  let n = 0
  const bsky = net([
    ['https://bsky.social/xrpc/com.atproto.server.createSession', { body: { accessJwt: TOKENS.jwt, did: 'did:plc:abc', handle: 'nabl.bsky.social' } }],
    ['https://bsky.social/xrpc/com.atproto.repo.createRecord', () => { n++; return { body: { uri: `at://did:plc:abc/app.bsky.feed.post/3kxyz${n}`, cid: `cid${n}` } } }],
  ])
  const r = await send({ post: post({ platform: 'bluesky', external_account: 'nabl.bsky.social', text: 'Quotes take a day. #CRM' }), token: TOKENS.bsky, deps: depsFor(bsky) })
  ok('posts, and gives the post\'s address and link', r.ok && r.id === 'at://did:plc:abc/app.bsky.feed.post/3kxyz1' && r.url === 'https://bsky.app/profile/nabl.bsky.social/post/3kxyz1', JSON.stringify(r))
  const [session, record] = bsky.calls
  ok('the app password goes only in the session request\'s body', json(session).identifier === 'nabl.bsky.social' && json(session).password === TOKENS.bsky && !session.headers.authorization)
  const rec = json(record)
  ok('the post is made with the session, not the app password', record.headers.authorization === `Bearer ${TOKENS.jwt}` && !record.body.includes(TOKENS.bsky))
  ok('the record holds the text, the time, the language and the link and hashtag', rec.repo === 'did:plc:abc' && rec.collection === 'app.bsky.feed.post'
    && rec.record.text === `Quotes take a day. #CRM\n\n${L}` && rec.record.createdAt === new Date(NOW).toISOString() && rec.record.langs[0] === 'en'
    && rec.record.facets.length === 2 && !rec.record.reply)

  n = 0
  const threadNet = net([
    ['https://bsky.social/xrpc/com.atproto.server.createSession', { body: { accessJwt: TOKENS.jwt, did: 'did:plc:abc', handle: 'nabl.bsky.social' } }],
    ['https://bsky.social/xrpc/com.atproto.repo.createRecord', () => { n++; return { body: { uri: `at://did:plc:abc/app.bsky.feed.post/t${n}`, cid: `c${n}` } } }],
  ])
  const t = await send({ post: post({ platform: 'bluesky', format: 'thread', external_account: 'nabl.bsky.social', text: 'One.\n---\nTwo.\n---\nThree.' }), token: TOKENS.bsky, deps: depsFor(threadNet) })
  const parts = threadNet.calls.filter((c) => c.url.endsWith('createRecord')).map(json)
  ok('a thread is posted as replies, each to the one before', t.ok && parts.length === 3 && !parts[0].record.reply
    && parts[1].record.reply.root.uri.endsWith('/t1') && parts[1].record.reply.parent.uri.endsWith('/t1')
    && parts[2].record.reply.root.uri.endsWith('/t1') && parts[2].record.reply.parent.uri.endsWith('/t2') && t.url.endsWith('/post/t1'))

  n = 0
  const halfway = net([
    ['https://bsky.social/xrpc/com.atproto.server.createSession', { body: { accessJwt: TOKENS.jwt, did: 'did:plc:abc', handle: 'nabl.bsky.social' } }],
    ['https://bsky.social/xrpc/com.atproto.repo.createRecord', () => { n++; return n === 2 ? { status: 502, body: { message: 'upstream' } } : { body: { uri: `at://did:plc:abc/app.bsky.feed.post/h${n}`, cid: `c${n}` } } }],
  ])
  const h = await send({ post: post({ platform: 'bluesky', format: 'thread', external_account: 'nabl.bsky.social', text: 'One.\n---\nTwo.\n---\nThree.' }), token: TOKENS.bsky, deps: depsFor(halfway) })
  ok('a thread that stops halfway is out there, so it is not tried again', h.ok && h.url.endsWith('/post/h1') && /stopped/.test(h.note))

  const wrong = net([['https://bsky.social/xrpc/com.atproto.server.createSession', { status: 401, body: { error: 'AuthenticationRequired', message: 'Invalid identifier or password' } }]])
  const w = await send({ post: post({ platform: 'bluesky', external_account: 'nabl.bsky.social', text: 'Hello' }), token: TOKENS.bsky, deps: depsFor(wrong) })
  ok('a revoked app password marks the account expired, with Bluesky\'s reason', !w.ok && w.expired && !w.retry && w.error === 'Bluesky: Invalid identifier or password')

  const pub = net([['https://public.api.bsky.app/xrpc/app.bsky.feed.getPosts', { body: { posts: [{ likeCount: 12, replyCount: 3, repostCount: 2, quoteCount: 1 }] } }]])
  const nums = await numbers({ post: { platform: 'bluesky', route: 'direct', external_id: 'at://did:plc:abc/app.bsky.feed.post/3kxyz1' }, deps: depsFor(pub) })
  ok('its numbers come from Bluesky\'s public API, without the app password', nums.ok && nums.numbers.reactions === 12 && nums.numbers.comments === 3 && nums.numbers.shares === 3
    && !pub.calls[0].headers.authorization && pub.calls[0].url.includes(encodeURIComponent('at://did:plc:abc/app.bsky.feed.post/3kxyz1')))
}

section('LinkedIn')
{
  const li = net([
    ['https://api.linkedin.com/v2/userinfo', { body: { sub: 'abc123' } }],
    ['https://api.linkedin.com/rest/posts', { status: 201, body: '', headers: { 'x-restli-id': 'urn:li:share:7000' } }],
  ])
  const r = await send({ post: post({ platform: 'linkedin', external_account: null, text: 'Quotes take a day (or two).', hashtags: ['CRM'] }), token: TOKENS.li, deps: depsFor(li) })
  ok('posts as Alex, looking up whose token it is', r.ok && r.id === 'urn:li:share:7000' && r.url === 'https://www.linkedin.com/feed/update/urn:li:share:7000/' && li.calls[0].url.endsWith('/v2/userinfo'), JSON.stringify(r))
  const sent = li.calls[1]
  const body = json(sent)
  ok('with the token in the header and the API version LinkedIn asks for', sent.headers.authorization === `Bearer ${TOKENS.li}` && sent.headers['linkedin-version'] === '202610' && sent.headers['x-restli-protocol-version'] === '2.0.0')
  ok('the post is public, on the feed, as the member', body.author === 'urn:li:person:abc123' && body.visibility === 'PUBLIC' && body.lifecycleState === 'PUBLISHED' && body.distribution.feedDistribution === 'MAIN_FEED')
  ok('the text is escaped, and the hashtag is LinkedIn\'s markup', body.commentary === `Quotes take a day \\(or two\\).\n\n${L}\n\n{hashtag|\\#|CRM}`, JSON.stringify(body.commentary))

  const bare = net([['https://api.linkedin.com/rest/posts', { status: 201, body: '', headers: { 'x-restli-id': 'urn:li:share:7001' } }]])
  await send({ post: post({ platform: 'linkedin', external_account: 'abc123', text: 'Hi' }), token: TOKENS.li, deps: depsFor(bare) })
  ok('a member id given without its prefix is made a URN, with no lookup', bare.calls.length === 1 && json(bare.calls[0]).author === 'urn:li:person:abc123')

  const page = net([['https://api.linkedin.com/rest/posts', { status: 201, body: '', headers: { 'x-restli-id': 'urn:li:share:7002' } }]])
  await send({ post: post({ platform: 'linkedin_page', external_account: '123456', text: 'Hi' }), token: TOKENS.li, deps: depsFor(page) })
  ok('the page posts as the organisation', json(page.calls[0]).author === 'urn:li:organization:123456')

  const odd = net([])
  const o = await send({ post: post({ platform: 'linkedin', external_account: 'https://www.linkedin.com/in/alex', text: 'Hi' }), token: TOKENS.li, deps: depsFor(odd) })
  ok('a profile link is not a member id: nothing is sent', !o.ok && /not a LinkedIn URN/.test(o.error) && odd.calls.length === 0)

  const expired = net([['https://api.linkedin.com/rest/posts', { status: 401, body: { message: 'Invalid access token', serviceErrorCode: 65600 } }]])
  const e = await send({ post: post({ platform: 'linkedin', external_account: 'urn:li:person:abc123', text: 'Hi' }), token: TOKENS.li, deps: depsFor(expired) })
  ok('an expired token says so', !e.ok && e.expired && e.error === 'LinkedIn: Invalid access token')

  const noId = net([['https://api.linkedin.com/rest/posts', { status: 201, body: '' }]])
  const ni = await send({ post: post({ platform: 'linkedin', external_account: 'urn:li:person:abc123', text: 'Hi' }), token: TOKENS.li, deps: depsFor(noId) })
  ok('if LinkedIn takes it without saying its id, a person records the link (no second post)', !ni.ok && !ni.retry && /record the link by hand/.test(ni.error))

  const none = await numbers({ post: { platform: 'linkedin', route: 'direct', external_id: 'urn:li:share:7000' }, token: TOKENS.li, deps: depsFor(net([])) })
  ok('LinkedIn does not give a member\'s numbers to apps, so none are asked for', !none.ok && !none.retry && /does not hand over/.test(none.error))
}

section('Facebook page')
{
  const fb = net([[/^https:\/\/graph\.facebook\.com\/v27\.0\/12345\/feed$/, { body: { id: '12345_678' } }]])
  const r = await send({ post: post({ platform: 'facebook', external_account: '12345', text: 'On our page.' }), token: TOKENS.fb, deps: depsFor(fb) })
  const f = formOf(fb.calls[0])
  ok('posts to the page, with the link as its card', r.ok && r.id === '12345_678' && r.url === 'https://www.facebook.com/12345_678' && f.message === 'On our page.' && f.link === L)
  ok('the page token goes in the form, not the address or a header', f.access_token === TOKENS.fb && !fb.calls[0].url.includes(TOKENS.fb) && !fb.calls[0].headers.authorization)

  const v24 = net([[/^https:\/\/graph\.facebook\.com\/v24\.0\//, { body: { id: '1_2' } }]])
  await send({ post: post({ platform: 'facebook', external_account: '12345', text: 'Hi' }), token: TOKENS.fb, deps: depsFor(v24, { META_GRAPH_VERSION: 'v24.0' }) })
  ok('the Graph API version can be moved on without a code change', v24.calls[0].url.startsWith('https://graph.facebook.com/v24.0/12345/feed'))

  const echo = net([[/graph\.facebook\.com/, { status: 400, body: { error: { message: `(#200) The token ${TOKENS.fb} cannot post to this page`, code: 200 } } }]])
  const e = await send({ post: post({ platform: 'facebook', external_account: '12345', text: 'Hi' }), token: TOKENS.fb, deps: depsFor(echo) })
  ok('a network that repeats the token back has it cut from the error', !e.ok && !e.error.includes(TOKENS.fb) && /cannot post to this page/.test(e.error))

  const read = net([[/graph\.facebook\.com\/v27\.0\/12345_678\?fields=/, { body: { shares: { count: 2 }, reactions: { summary: { total_count: 7 } }, comments: { summary: { total_count: 3 } } } }]])
  const nums = await numbers({ post: { platform: 'facebook', route: 'direct', external_id: '12345_678' }, token: TOKENS.fb, deps: depsFor(read) })
  ok('its reactions, comments and shares are read, the token in a header', nums.ok && nums.numbers.reactions === 7 && nums.numbers.comments === 3 && nums.numbers.shares === 2
    && read.calls[0].headers.authorization === `Bearer ${TOKENS.fb}` && !read.calls[0].url.includes(TOKENS.fb))
}

section('Threads')
{
  slept.length = 0
  const th = net([
    [/graph\.threads\.com\/v1\.0\/1789\/threads$/, { body: { id: 'container-1' } }],
    [/graph\.threads\.com\/v1\.0\/1789\/threads_publish$/, { body: { id: 'thread-1' } }],
    [/graph\.threads\.com\/v1\.0\/thread-1\?fields=permalink/, { body: { permalink: 'https://www.threads.net/@nabl/post/abc' } }],
  ])
  const r = await send({ post: post({ platform: 'threads', external_account: '1789', text: 'A question for owners of small teams.' }), token: TOKENS.th, deps: depsFor(th) })
  const made = formOf(th.calls[0])
  ok('makes the post, waits as Threads asks, publishes it and gets its link', r.ok && r.id === 'thread-1' && r.url === 'https://www.threads.net/@nabl/post/abc' && slept.includes(1500) && th.calls.length === 3, JSON.stringify(r))
  ok('a text post, with the link, and the token in the form', made.media_type === 'TEXT' && made.text === `A question for owners of small teams.\n\n${L}` && made.access_token === TOKENS.th && !made.reply_to_id
    && formOf(th.calls[1]).creation_id === 'container-1' && th.calls.every((c) => !c.url.includes(TOKENS.th)))

  const insights = net([[/graph\.threads\.com\/v1\.0\/thread-1\/insights/, { body: { data: [
    { name: 'views', values: [{ value: 140 }] }, { name: 'likes', total_value: { value: 9 } }, { name: 'replies', total_value: { value: 2 } },
    { name: 'reposts', total_value: { value: 1 } }, { name: 'quotes', total_value: { value: 1 } }, { name: 'shares', total_value: { value: 0 } },
  ] } }]])
  const nums = await numbers({ post: { platform: 'threads', route: 'direct', external_id: 'thread-1' }, token: TOKENS.th, deps: depsFor(insights) })
  ok('its views, likes, replies and shares are read', nums.ok && nums.numbers.impressions === 140 && nums.numbers.reactions === 9 && nums.numbers.comments === 2 && nums.numbers.shares === 2)
}

section('Buffer (X and the LinkedIn page)')
{
  const noKey = await send({ post: post({ platform: 'x', route: 'buffer', external_account: 'buf-channel-1', text: 'Hi' }), deps: depsFor(net([])) })
  ok('without the Buffer key, the post waits for a person', !noKey.ok && noKey.byHand && /BUFFER_API_KEY/.test(noKey.error))

  const text = 'Quotes "take" a day.\nReally.'
  const buf = net([['https://api.buffer.com', { body: { data: { createPost: { __typename: 'PostActionSuccess', post: { id: 'b-1', status: 'sending', externalLink: null } } } } }]])
  const r = await send({ post: post({ platform: 'x', route: 'buffer', external_account: 'buf-channel-1', text, hashtags: ['CRM'] }), deps: depsFor(buf, { BUFFER_API_KEY: TOKENS.buffer }) })
  const q = json(buf.calls[0]).query
  ok('Buffer takes it to send now; it counts as published once Buffer says it was sent', r.ok && r.handed && r.id === 'buffer:b-1')
  ok('the channel and the words go in as escaped literals, the key in the header', q.includes('channelId: "buf-channel-1"') && q.includes(JSON.stringify(`${text}\n\n#CRM\n\n${L}`))
    && q.includes('mode: shareNow') && buf.calls[0].headers.authorization === `Bearer ${TOKENS.buffer}`)

  const limited = net([['https://api.buffer.com', { body: { data: { createPost: { __typename: 'LimitReachedError', message: 'You have reached the limit of scheduled posts' } } } }]])
  const lr = await send({ post: post({ platform: 'x', route: 'buffer', external_account: 'buf-channel-1', text: 'Hi' }), deps: depsFor(limited, { BUFFER_API_KEY: TOKENS.buffer }) })
  ok('a limit is tried again later', !lr.ok && lr.retry && /limit/.test(lr.error))
  const broken = net([['https://api.buffer.com', { body: { errors: [{ message: 'Cannot query field "sentAt"' }] } }]])
  const br = await send({ post: post({ platform: 'x', route: 'buffer', external_account: 'buf-channel-1', text: 'Hi' }), deps: depsFor(broken, { BUFFER_API_KEY: TOKENS.buffer }) })
  ok('a GraphQL error is reported as Buffer wrote it, and not retried', !br.ok && !br.retry && br.error === 'Buffer: Cannot query field "sentAt"')
  const th = await send({ post: post({ platform: 'x', route: 'buffer', format: 'thread', external_account: 'buf-channel-1', text: 'One.\n---\nTwo.' }), deps: depsFor(net([]), { BUFFER_API_KEY: TOKENS.buffer }) })
  ok('a thread through Buffer waits for a person (Buffer\'s thread settings are not sent yet)', !th.ok && th.byHand)
  const noChannel = await send({ post: post({ platform: 'x', route: 'buffer', external_account: null, text: 'Hi' }), deps: depsFor(net([]), { BUFFER_API_KEY: TOKENS.buffer }) })
  ok('so does a post with no Buffer channel', !noChannel.ok && noChannel.byHand)

  const ask = (status, extra = {}) => net([['https://api.buffer.com', { body: { data: { post: { id: 'b-1', status, externalLink: status === 'sent' ? 'https://x.com/nabl/status/1' : null, ...extra } } } }]])
  const deps = (n) => depsFor(n, { BUFFER_API_KEY: TOKENS.buffer })
  const sent = await confirmBuffer({ post: { external_id: 'buffer:b-1' }, deps: deps(ask('sent')) })
  const failed = await confirmBuffer({ post: { external_id: 'buffer:b-1' }, deps: deps(ask('error', { error: { message: 'X refused it' } })) })
  const waiting = await confirmBuffer({ post: { external_id: 'buffer:b-1' }, deps: deps(ask('sending')) })
  ok('Buffer is asked whether it was sent: yes, with the post\'s link', sent.ok && sent.url === 'https://x.com/nabl/status/1')
  ok('no, with Buffer\'s reason', !failed.ok && !failed.waiting && /X refused it/.test(failed.error))
  ok('not yet', !waiting.ok && waiting.waiting)
  const cannotAsk = await confirmBuffer({ post: { external_id: 'buffer:b-1' }, deps: deps(net([['https://api.buffer.com', { body: { errors: [{ message: 'Cannot query field' }] } }]])) })
  ok('if Buffer cannot be asked now, it is asked again later: a post it has is never failed for that', !cannotAsk.ok && cannotAsk.waiting)
  const idSent = ask('sent')
  await confirmBuffer({ post: { external_id: 'buffer:b-1' }, deps: deps(idSent) })
  ok('(asking by Buffer\'s own id)', json(idSent.calls[0]).query.includes('id: "b-1"'))

  const metrics = net([['https://api.buffer.com', { body: { data: { post: { id: 'b-1', status: 'sent', metrics: [
    { type: 'impressions', value: 300 }, { type: 'likes', value: 12 }, { type: 'comments', value: 2 }, { type: 'reposts', value: 1 }, { type: 'quotes', value: 1 }, { type: 'link_clicks', value: 4 }, { type: 'mystery', value: 99 },
  ] } } } }]])
  const nums = await numbers({ post: { platform: 'x', route: 'buffer', external_id: 'buffer:b-1' }, deps: deps(metrics) })
  ok('its numbers come from Buffer, mapped to ours', nums.ok && nums.numbers.impressions === 300 && nums.numbers.reactions === 12 && nums.numbers.comments === 2 && nums.numbers.shares === 2 && nums.numbers.clicks === 4 && !('mystery' in nums.numbers), JSON.stringify(nums))
  const empty = await numbers({ post: { platform: 'x', route: 'buffer', external_id: 'buffer:b-1' }, deps: deps(net([['https://api.buffer.com', { body: { data: { post: { id: 'b-1', metrics: [] } } } }]])) })
  ok('no numbers yet: asked again another day', !empty.ok && empty.retry)
}

section('What is never sent')
{
  const quiet = net([])
  const carousel = await send({ post: post({ platform: 'linkedin', format: 'carousel', external_account: 'urn:li:person:abc123', text: 'Slide words' }), token: TOKENS.li, deps: depsFor(quiet) })
  const reel = await send({ post: post({ platform: 'instagram', external_account: '1', text: 'Caption' }), token: TOKENS.li, deps: depsFor(quiet) })
  ok('a carousel, or anything for Instagram, goes to a person, and nothing is sent', carousel.byHand && reel.byHand && quiet.calls.length === 0)
  const noToken = await send({ post: post({ platform: 'bluesky', external_account: 'nabl.bsky.social', text: 'Hi' }), token: null, deps: depsFor(quiet) })
  ok('a direct post with no token goes to a person', !noToken.ok && noToken.byHand && quiet.calls.length === 0)
  const noAccount = await send({ post: post({ platform: 'threads', external_account: null, text: 'Hi' }), token: TOKENS.th, deps: depsFor(quiet) })
  ok('as does one whose account has no id', !noAccount.ok && noAccount.byHand && quiet.calls.length === 0)
  const noText = await send({ post: post({ platform: 'bluesky', external_account: 'nabl.bsky.social', text: null }), token: TOKENS.bsky, deps: depsFor(quiet) })
  ok('nothing is posted without an approved version', !noText.ok && !noText.retry && quiet.calls.length === 0)
  const down = await send({ post: post({ platform: 'bluesky', external_account: 'nabl.bsky.social', text: 'Hi' }), token: TOKENS.bsky, deps: depsFor(net([[/./, new TypeError('fetch failed')]])) })
  ok('a network that cannot be reached is tried again later', !down.ok && down.retry && /could not be reached/.test(down.error))
  const strange = await send({ post: post({ platform: 'bluesky', external_account: 'nabl.bsky.social', text: 'Hi' }), token: TOKENS.bsky, deps: depsFor(net([[/./, null]])) })
  ok('an answer that makes no sense is caught, not thrown', !strange.ok && strange.retry)
}

section('The scheduled run')
{
  /* A fake database: the rows the engine is handed, and every call it makes. */
  const fakeDb = ({ due = [], confirm = [], metrics = [], tokens = {} }) => {
    const calls = []
    const log = (name) => async (...args) => { calls.push([name, ...args]) }
    return {
      calls,
      duePosts: async () => { calls.push(['duePosts']); return due.length ? [due.shift()] : [] },
      accountToken: async (id) => { calls.push(['accountToken', id]); return tokens[id] ?? null },
      postResult: log('postResult'), postHanded: log('postHanded'), postToPerson: log('postToPerson'),
      accountResult: log('accountResult'), recordMetrics: log('recordMetrics'), metricsTried: log('metricsTried'),
      postsToConfirm: async () => { calls.push(['postsToConfirm']); return confirm },
      metricsDue: async () => { calls.push(['metricsDue']); return metrics },
    }
  }
  const row = (over) => ({ attempts: 1, format: 'post', title: null, hashtags: [], first_comment: null, structure: null, code: 'c0042', link_slug: 'ab12cd34', ...over })
  let n = 0
  const world = net([
    ['https://bsky.social/xrpc/com.atproto.server.createSession', (c) => (json(c).password === TOKENS.bsky ? { body: { accessJwt: TOKENS.jwt, did: 'did:plc:abc', handle: 'nabl.bsky.social' } } : { status: 401, body: { message: 'Invalid identifier or password' } })],
    ['https://bsky.social/xrpc/com.atproto.repo.createRecord', () => { n++; return { body: { uri: `at://did:plc:abc/app.bsky.feed.post/r${n}`, cid: `c${n}` } } }],
    ['https://api.linkedin.com/rest/posts', { status: 503, body: { message: 'Service unavailable' } }],
    ['https://api.buffer.com', (c) => (json(c).query.includes('createPost')
      ? { body: { data: { createPost: { __typename: 'PostActionSuccess', post: { id: 'b-9', status: 'sending' } } } } }
      : json(c).query.includes('"b-1"') ? { body: { data: { post: { id: 'b-1', status: 'sent', externalLink: 'https://x.com/nabl/status/1', metrics: [{ type: 'impressions', value: 50 }] } } } }
        : { body: { data: { post: { id: 'b-2', status: 'sending', metrics: [] } } } })],
    ['https://public.api.bsky.app/xrpc/app.bsky.feed.getPosts', { body: { posts: [] } }],
  ])
  const db = fakeDb({
    due: [
      row({ post_id: 'bsky', platform: 'bluesky', route: 'direct', account_id: 'acct-b', external_account: 'nabl.bsky.social', text: 'Quotes take a day.' }),
      row({ post_id: 'li', platform: 'linkedin', route: 'direct', account_id: 'acct-l', external_account: 'urn:li:person:abc', text: 'Hi' }),
      row({ post_id: 'x', platform: 'x', route: 'buffer', account_id: 'acct-x', external_account: 'buf-channel-1', text: 'Hi' }),
      row({ post_id: 'xt', platform: 'x', route: 'buffer', format: 'thread', account_id: 'acct-x', external_account: 'buf-channel-1', text: 'One.\n---\nTwo.' }),
      row({ post_id: 'old', platform: 'bluesky', route: 'direct', account_id: 'acct-old', external_account: 'old.bsky.social', text: 'Hi' }),
    ],
    confirm: [{ post_id: 'xb1', platform: 'x', external_id: 'buffer:b-1' }, { post_id: 'xb2', platform: 'x', external_id: 'buffer:b-2' }],
    metrics: [
      { post_id: 'm-x', platform: 'x', route: 'buffer', external_id: 'buffer:b-1' },
      { post_id: 'm-b', platform: 'bluesky', route: 'direct', account_id: 'acct-b', external_id: 'at://did:plc:abc/app.bsky.feed.post/gone' },
    ],
    tokens: { 'acct-b': TOKENS.bsky, 'acct-l': TOKENS.li, 'acct-old': 'revoked-app-password' },
  })
  const out = await runPosting({ deadline: NOW + 130_000 }, { db, deps: depsFor(world, { BUFFER_API_KEY: TOKENS.buffer }) })
  ALL_RESULTS.push(out, db.calls)
  const called = (name, id) => db.calls.filter((c) => c[0] === name && (id == null || c[1] === id))
  ok('every due post is claimed one at a time, and the run asks until none is left', called('duePosts').length === 6)
  ok('Bluesky is published, with its link, and the account marked well', called('postResult', 'bsky')[0]?.slice(2, 4).join() === 'true,at://did:plc:abc/app.bsky.feed.post/r1'
    && called('postResult', 'bsky')[0][4] === 'https://bsky.app/profile/nabl.bsky.social/post/r1' && called('accountResult', 'acct-b')[0]?.[2] === true)
  ok('with its tracked link in the words', json(world.calls.find((c) => c.url.endsWith('createRecord'))).record.text.endsWith(`${LINK_BASE}ab12cd34`))
  ok('LinkedIn is down: tried again later, and the account is not blamed', called('postResult', 'li')[0]?.[2] === false && called('postResult', 'li')[0][6] === true && called('accountResult', 'acct-l').length === 0)
  ok('X goes to Buffer, which has it: not yet published', called('postHanded', 'x')[0]?.[2] === 'buffer:b-9' && called('postResult', 'x').length === 0)
  ok('an X thread goes to a person, saying why', /thread/.test(called('postToPerson', 'xt')[0]?.[2] ?? '') && called('postResult', 'xt').length === 0)
  ok('a revoked app password: the post fails and the account shows it has expired', called('postResult', 'old')[0]?.[2] === false && called('postResult', 'old')[0][6] === false
    && called('accountResult', 'acct-old')[0]?.slice(2).join() === 'false,Bluesky: Invalid identifier or password,true')
  ok('Buffer says one it took was sent: published with its link; the other is left to be asked again',
    called('postResult', 'xb1')[0]?.slice(2, 5).join() === 'true,buffer:b-1,https://x.com/nabl/status/1' && called('postResult', 'xb2').length === 0)
  ok('numbers from Buffer are recorded as Buffer\'s', called('recordMetrics', 'm-x')[0]?.[2]?.impressions === 50 && called('recordMetrics', 'm-x')[0][3] === 'buffer')
  ok('a post with no numbers to read is tried again tomorrow, not every five minutes', called('metricsTried', 'm-b').length === 1 && called('recordMetrics', 'm-b').length === 0)
  ok('the run says what it did', out.sent.map((s) => s.outcome).join() === 'published,again_later,with_buffer,to_person,failed' && out.confirmed.length === 1 && out.read.length === 1)

  const late = fakeDb({ due: [row({ post_id: 'p', platform: 'bluesky', route: 'direct', account_id: 'a', external_account: 'h', text: 'Hi' })] })
  {
    // An article's page on our site: the database puts it up and settles
    // its post. No network is called, and no token is read.
    const pages = fakeDb({ due: [row({ post_id: 'page', platform: 'website', route: 'direct', account_id: null, external_account: null, format: 'article', link_slug: null, text: 'The article.' })],
      metrics: [{ post_id: 'm-page', platform: 'website', route: 'direct', account_id: null, external_id: 'article:quotes-that-wait' }] })
    pages.publishArticle = async (id) => { pages.calls.push(['publishArticle', id]); return 'https://nabl.agency/insights/quotes-that-wait' }
    pages.articleNumbers = async (id) => { pages.calls.push(['articleNumbers', id]); return 1 }
    const quiet = net([])
    const r = await runPosting({ deadline: NOW + 130_000 }, { db: pages, deps: depsFor(quiet) })
    const names = pages.calls.map((c) => c[0])
    ok('an article\'s page is put up by the database, not posted to any network', names.includes('publishArticle') && quiet.calls.length === 0 && !names.includes('accountToken'))
    ok('the page is not settled twice: the database settles it as it puts it up', !pages.calls.some((c) => c[0] === 'postResult' && c[1] === 'page'))
    ok('the run reports the page and its address', r.sent.some((x) => x.post === 'page' && x.outcome === 'published' && x.url === 'https://nabl.agency/insights/quotes-that-wait'))
    ok('the page\'s reads are its numbers, from the database, not a network', pages.calls.some((c) => c[0] === 'articleNumbers' && c[1] === 'm-page') && !names.includes('recordMetrics'))

    const broken = fakeDb({ due: [row({ post_id: 'page2', platform: 'website', route: 'direct', account_id: null, format: 'article', link_slug: null, text: 'The article.' })] })
    broken.publishArticle = async () => { throw new Error('The article has no page version.') }
    const r2 = await runPosting({ deadline: NOW + 130_000 }, { db: broken, deps: depsFor(net([])) })
    const res = broken.calls.find((c) => c[0] === 'postResult' && c[1] === 'page2')
    ok('a page that did not go up is tried again later, with why', res && res[2] === false && res[6] === true && /no page version/.test(res[5]) && r2.sent.some((x) => x.post === 'page2' && x.outcome === 'again_later'))
  }
  const lateOut = await runPosting({ deadline: NOW + 30_000 }, { db: late, deps: depsFor(net([])) })
  ok('with too little time left, no post is claimed (so none is left half-sent)', !late.calls.some((c) => c[0] === 'duePosts') && lateOut.sent.length === 0)

  const quiet = fakeDb({})
  await runPosting({ deadline: NOW + 130_000 }, { db: quiet, deps: depsFor(net([])) })
  ok('with nothing due, the run asks the database three questions and calls no network', quiet.calls.map((c) => c[0]).join() === 'duePosts,postsToConfirm,metricsDue')
}

section('Accounts connected with the network\'s own sign-in')
{
  const record = JSON.stringify({ v: 1, access_token: TOKENS.connected, refresh_token: TOKENS.refresh, expires_at: '2027-02-18T09:00:00Z', scopes: ['w_member_social'] })
  ok('a connected account\'s record gives up its access token and nothing else', tokenFrom(record) === TOKENS.connected)
  ok('a pasted token or a Bluesky app password is used as it is', tokenFrom(TOKENS.bsky) === TOKENS.bsky)
  ok('a broken record, or one with no access token, gives nothing rather than the record', tokenFrom('{"access_token":') === null && tokenFrom(JSON.stringify({ refresh_token: TOKENS.refresh })) === null && tokenFrom('') === null && tokenFrom(null) === null)
  const li = net([
    ['https://api.linkedin.com/v2/userinfo', { body: { sub: 'abc123' } }],
    ['https://api.linkedin.com/rest/posts', { status: 201, body: '', headers: { 'x-restli-id': 'urn:li:share:7001' } }],
  ])
  const calls = []
  const db = {
    duePosts: async () => (calls.push('due') === 1 ? [{ post_id: 'c1', platform: 'linkedin', route: 'direct', account_id: 'acct-c', external_account: 'urn:li:person:abc123', attempts: 1, format: 'post', title: null, hashtags: [], first_comment: null, structure: null, code: 'c0043', link_slug: null, text: 'Hi' }] : []),
    accountToken: async () => record,
    postResult: async (...a) => { calls.push(['postResult', ...a]) }, accountResult: async (...a) => { calls.push(['accountResult', ...a]) },
    postHanded: async () => {}, postToPerson: async () => {}, postsToConfirm: async () => [], metricsDue: async () => [], recordMetrics: async () => {}, metricsTried: async () => {},
  }
  const out = await runPosting({ deadline: NOW + 130_000 }, { db, deps: depsFor(li) })
  ALL_RESULTS.push(out, calls)
  const sent = li.calls.find((c) => c.url === 'https://api.linkedin.com/rest/posts')
  ok('a post from a connected account goes out with the access token alone', out.sent[0]?.outcome === 'published' && sent?.headers.authorization === `Bearer ${TOKENS.connected}`
    && li.calls.every((c) => !JSON.stringify(c).includes(TOKENS.refresh)), JSON.stringify(out))
}

section('Tokens stay secret')
const secrets = Object.values(TOKENS)
ok(`no token is ever in an address (${ALL_CALLS.length} requests)`, ALL_CALLS.every((c) => secrets.every((t) => !c.url.includes(t))))
ok(`no token is in anything handed back (${ALL_RESULTS.length} results)`, ALL_RESULTS.every((r) => secrets.every((t) => !JSON.stringify(r).includes(t))))
ok('every post fits its network', ALL_CALLS.filter((c) => c.url.endsWith('createRecord')).every((c) => charCount(json(c).record.text) <= 300))

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
