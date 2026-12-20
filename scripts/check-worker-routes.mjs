/* What the Worker does with a request that is not an API call.

   This exists because of a live outage. Adding worker/index.ts for the public
   assistant put a script in front of the site, and Workers Static Assets only
   applies not_found_handling when nothing else claims the request. Real files
   still matched, so the marketing pages and the prerendered legal routes were
   fine and nothing looked wrong. Every client-side route — /crm, /portal,
   /team — reached the script instead, which answered "Not found" with a 404.
   The CRM, the client portal and the team space were off the internet.

   vite preview cannot catch that: it serves dist directly and never runs the
   Worker. So this boots the real thing with `wrangler dev --local` and asks
   it the questions that were wrong.

   Usage: node scripts/check-worker-routes.mjs
*/

import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { createHash } from 'node:crypto'

const PORT = 8791
const BASE = `http://localhost:${PORT}`

/* A stand-in for the demo server (demo-products/voice-agent), so the /demo
   forwarding can be checked without it: it echoes what it received, answers
   /demo with a redirect, and speaks just enough WebSocket to echo a frame. */
const DEMO_PORT = 8792
const seenByDemo = []
const demo = createServer((req, res) => {
  let body = ''
  req.on('data', (c) => { body += c })
  req.on('end', () => {
    seenByDemo.push({ method: req.method, url: req.url, headers: req.headers, body })
    if (req.url === '/demo') { res.writeHead(302, { location: '/demo/' }); return res.end() }
    res.writeHead(200, { 'content-type': 'application/json', 'x-robots-tag': 'noindex, nofollow', 'permissions-policy': 'microphone=(self)' })
    res.end(JSON.stringify({ stub: 'demo', method: req.method, url: req.url, body }))
  })
})
demo.on('upgrade', (req, socket) => {
  const accept = createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`)
  socket.on('data', (buf) => {
    // One short masked text frame in; the same text back, unmasked.
    const len = buf[1] & 0x7f
    const mask = buf.subarray(2, 6)
    const text = Buffer.from(buf.subarray(6, 6 + len).map((b, i) => b ^ mask[i % 4]))
    socket.write(Buffer.concat([Buffer.from([0x81, text.length]), text]))
  })
})
await new Promise((r) => demo.listen(DEMO_PORT, r))

/* A stand-in for the site's database, for the tracked links (/go/<slug>):
   just the one function the Worker may call, content_go, answering the way
   the real one does: the link's target with its campaign tags, or null for
   a link that does not exist. Three more slugs misbehave on purpose. */
const DB_PORT = 8793
const seenByDb = []
const TARGET = 'https://nabl.agency/?utm_source=linkedin&utm_medium=social&utm_campaign=c0101&utm_content=story'
const db = createServer((req, res) => {
  let body = ''
  req.on('data', (c) => { body += c })
  req.on('end', () => {
    let args = {}
    try { args = JSON.parse(body) } catch { /* recorded as it came */ }
    seenByDb.push({ method: req.method, url: req.url, headers: req.headers, args })
    const answer = (status, value) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(value)) }
    if (req.method !== 'POST' || req.url !== '/rest/v1/rpc/content_go') return answer(404, { message: 'not this' })
    if (args.p_slug === 'k3x9m2pq') return answer(200, TARGET)
    if (args.p_slug === 'offsite1') return answer(200, 'https://example.com/phish')
    // nabl.agency.example.com and a userinfo trick: both look like ours to a lazy check.
    if (args.p_slug === 'lookalik') return answer(200, 'https://nabl.agency.example.com/')
    if (args.p_slug === 'userinfo') return answer(200, 'https://nabl.agency@example.com/')
    // A target with no path, which the database allows: the tags follow the host.
    if (args.p_slug === 'noslash1') return answer(200, 'https://nabl.agency?utm_source=x&utm_medium=social&utm_campaign=c0102&utm_content=tip')
    if (args.p_slug === 'broken01') return answer(500, { message: 'down' })
    if (args.p_slug === 'slow0001') return setTimeout(() => answer(200, TARGET), 6000)
    return answer(200, null)
  })
})
await new Promise((r) => db.listen(DB_PORT, r))

let pass = 0
let fail = 0
function check(label, ok, detail = '') {
  if (ok) { pass++; console.log(`  ✓ ${label}`) }
  else { fail++; console.log(`  ✗ ${label}${detail ? ` — ${detail}` : ''}`) }
}

/* A server already on the port would answer every check in place of the
   one started here, running whatever code and settings it was started with.
   That happened: an earlier run's wrangler outlived it and took the checks. */
const taken = await fetch(`${BASE}/`, { signal: AbortSignal.timeout(1500) }).then(() => true, () => false)
if (taken) {
  console.error(`Something is already listening on port ${PORT}: stop it first (an earlier run's wrangler, most likely).`)
  demo.close(); db.close()
  process.exit(2)
}

/* detached: wrangler runs under npx and starts workerd under itself.
   Killing npx alone leaves both running, so the whole group is stopped. */
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--local',
  '--var', `DEMO_ORIGIN:http://localhost:${DEMO_PORT}`, '--var', 'DEMO_PROXY_SECRET:route-check-secret',
  '--var', `SUPABASE_URL:http://localhost:${DB_PORT}`, '--var', 'SUPABASE_ANON_KEY:route-check-anon'], {
  stdio: ['ignore', 'pipe', 'pipe'],
  detached: true,
})
const stopDev = () => { try { process.kill(-dev.pid, 'SIGTERM') } catch { /* already gone */ } }
process.on('exit', stopDev)
let log = ''
dev.stdout.on('data', (d) => { log += d })
dev.stderr.on('data', (d) => { log += d })

/* Browsers send Sec-Fetch-Mode: navigate on a top-level navigation, and that
   is what not_found_handling keys on. A bare fetch is not the case that
   broke. */
const nav = (path) => fetch(`${BASE}${path}`, {
  redirect: 'follow',
  headers: { 'Sec-Fetch-Mode': 'navigate', accept: 'text/html' },
  signal: AbortSignal.timeout(10_000),
})

async function ready() {
  for (let i = 0; i < 40; i++) {
    try {
      await fetch(`${BASE}/`, {
        headers: { 'Sec-Fetch-Mode': 'navigate' },
        signal: AbortSignal.timeout(3_000),
      })
      return true
    } catch { /* not listening yet */ }
    await new Promise((r) => setTimeout(r, 1000))
  }
  return false
}

try {
  console.log('\nWORKER ROUTING (wrangler dev --local)\n')
  if (!await ready()) {
    console.error('wrangler dev never came up:\n' + log.slice(-1500))
    process.exit(2)
  }

  for (const path of ['/crm', '/portal', '/team', '/privacy', '/terms', '/cookies', '/']) {
    const res = await nav(path)
    const html = await res.text()
    check(`${path} is served, not 404ed by the Worker`, res.status === 200, `got ${res.status}`)
    /* 200 is not enough on its own — a 200 carrying the Worker's own text
       would pass that and still be a broken page. */
    check(`${path} returns the app shell`, /<div id="root">/.test(html))
  }

  /* A route React Router does not know about still gets the shell; the app
     renders its own 404 inside it. That is the SPA contract. */
  const missing = await nav('/definitely-not-a-page')
  check('an unknown route also gets the shell for the app to handle',
    missing.status === 200 && /<div id="root">/.test(await missing.text()))

  /* The other half: an unknown API path must stay an error. Handing it the
     shell would turn a broken fetch into a page of HTML the caller then tries
     to parse as JSON. */
  const badApi = await fetch(`${BASE}/api/not-a-thing`, { signal: AbortSignal.timeout(10_000) })
  check('an unknown /api path is a 404, not the shell', badApi.status === 404,
    `got ${badApi.status}`)

  const wrongMethod = await fetch(`${BASE}/api/chat/public`, { signal: AbortSignal.timeout(10_000) })
  check('the assistant endpoint rejects GET', wrongMethod.status === 405,
    `got ${wrongMethod.status}`)

  /* The private demos: /demo/* belongs to the demo server, not the site. A
     navigation must reach it rather than the SPA shell, its own headers must
     come back (the microphone is allowed there and nowhere else), and the
     call's WebSocket must pass through. */
  console.log('\nDEMO FORWARDING\n')
  const page = await nav('/demo/reception/live/abc?x=1')
  const pageBody = await page.text()
  check('/demo/reception is forwarded, not given the site shell', page.status === 200 && pageBody.includes('"stub":"demo"') && !/<div id="root">/.test(pageBody),
    `got ${page.status}: ${pageBody.slice(0, 80)}`)
  check('the path and query arrive unchanged', pageBody.includes('/demo/reception/live/abc?x=1'))
  check('the demo server\'s own headers come back', page.headers.get('permissions-policy') === 'microphone=(self)' && page.headers.get('x-robots-tag') === 'noindex, nofollow',
    `permissions-policy ${page.headers.get('permissions-policy')}`)
  const last = seenByDemo.at(-1)
  check('the demo server is told the site\'s host', last?.headers['x-forwarded-host'] === `localhost:${PORT}`, `got ${last?.headers['x-forwarded-host']}`)
  check('the proxy secret travels with the visitor address', last?.headers['x-nabl-proxy'] === 'route-check-secret')

  const spoofed = await fetch(`${BASE}/demo/api/me`, { headers: { 'x-nabl-proxy': 'guess', 'x-nabl-client-ip': '203.0.113.9' }, signal: AbortSignal.timeout(10_000) })
  await spoofed.text()
  check('a visitor cannot supply their own proxy secret', seenByDemo.at(-1)?.headers['x-nabl-proxy'] === 'route-check-secret')

  const post = await fetch(`${BASE}/demo/api/session`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"key":"DEMO-TEST"}', signal: AbortSignal.timeout(10_000) })
  check('a POST and its body are forwarded', (await post.text()).includes('DEMO-TEST'))

  const bare = await fetch(`${BASE}/demo`, { redirect: 'manual', signal: AbortSignal.timeout(10_000) })
  check('/demo\'s redirect comes back to the browser as it is', bare.status === 302 && bare.headers.get('location') === '/demo/', `got ${bare.status} ${bare.headers.get('location')}`)

  const echoed = await new Promise((resolve) => {
    const ws = new WebSocket(`ws://localhost:${PORT}/demo/ws/talk?workspace=x`)
    const t = setTimeout(() => resolve('timeout'), 8000)
    ws.onopen = () => ws.send('hello demo')
    ws.onmessage = (m) => { clearTimeout(t); resolve(String(m.data)); ws.close() }
    ws.onerror = () => { clearTimeout(t); resolve('error') }
  })
  check('the call\'s WebSocket passes through', echoed === 'hello demo', `got ${echoed}`)

  const outside = await nav('/demonstration')
  check('/demonstration is still the site (only /demo and /demo/* are forwarded)', /<div id="root">/.test(await outside.text()))

  /* The tracked links in our posts. Each click is counted and the visitor
     goes on to the page with the post's tags; nothing else may come of it.
     The target comes from the database, so the Worker itself has to refuse
     to send anyone off nabl.agency, or a short link is an open redirect. */
  console.log('\nTRACKED LINKS (/go/<slug>)\n')
  const PERSON = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.30.1'
  const go = (path, init = {}) => fetch(`${BASE}${path}`, { redirect: 'manual', signal: AbortSignal.timeout(10_000), ...init })
  const HOME = `${BASE}/`

  const before = seenByDb.length
  const hit = await go('/go/k3x9m2pq', { headers: { 'user-agent': PERSON, referer: 'https://www.linkedin.com/feed/' } })
  check('a known link sends the visitor on to its page, tags and all', hit.status === 302 && hit.headers.get('location') === TARGET,
    `got ${hit.status} ${hit.headers.get('location')}`)
  check('the redirect is never cached, so every click is counted', hit.headers.get('cache-control') === 'no-store', `got ${hit.headers.get('cache-control')}`)
  check('and is kept out of search results', hit.headers.get('x-robots-tag') === 'noindex')
  const call = seenByDb.at(-1)
  check('the click is counted through content_go, once', seenByDb.length === before + 1 && call?.url === '/rest/v1/rpc/content_go' && call?.args.p_slug === 'k3x9m2pq',
    `${seenByDb.length - before} calls, last ${call?.url}`)
  check('with the public anon key and nothing stronger', call?.headers.apikey === 'route-check-anon' && call?.headers.authorization === 'Bearer route-check-anon')
  check('it passes on the referring page for the database to cut to its site', call?.args.p_referrer === 'https://www.linkedin.com/feed/')
  check('a person in LinkedIn\'s own app is not taken for a bot', call?.args.p_bot === false, `p_bot ${call?.args.p_bot}`)
  check('the country is two letters or nothing, never an address', call?.args.p_country === null || /^[A-Z]{2}$/.test(call?.args.p_country ?? ''),
    `p_country ${call?.args.p_country}`)
  check('and nothing else about the visitor: no address, no agent string', JSON.stringify(Object.keys(call?.args ?? {}).sort()) === '["p_bot","p_country","p_referrer","p_slug"]',
    JSON.stringify(call?.args))

  const preview = await go('/go/k3x9m2pq', { headers: { 'user-agent': 'LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)' } })
  check('a link preview still gets the page', preview.status === 302 && preview.headers.get('location') === TARGET)
  check('but is counted as a checker, not a person', seenByDb.at(-1)?.args.p_bot === true)
  await go('/go/k3x9m2pq', { method: 'HEAD', headers: { 'user-agent': PERSON } })
  check('a HEAD is counted as a checker too', seenByDb.at(-1)?.args.p_bot === true)
  await go('/go/k3x9m2pq', { headers: { 'user-agent': '' } })
  check('so is a request with no user agent', seenByDb.at(-1)?.args.p_bot === true)

  const slash = await go('/go/k3x9m2pq/', { headers: { 'user-agent': PERSON } })
  check('a trailing slash is the same link', slash.headers.get('location') === TARGET, `got ${slash.headers.get('location')}`)

  const unknown = await go('/go/zzzzzzzz', { headers: { 'user-agent': PERSON } })
  check('a link that does not exist lands on the home page', unknown.status === 302 && unknown.headers.get('location') === HOME, `got ${unknown.headers.get('location')}`)
  const offsite = await go('/go/offsite1', { headers: { 'user-agent': PERSON } })
  check('a target off nabl.agency is never followed (no open redirect)', offsite.headers.get('location') === HOME, `got ${offsite.headers.get('location')}`)
  const lookalike = await go('/go/lookalik', { headers: { 'user-agent': PERSON } })
  const userinfo = await go('/go/userinfo', { headers: { 'user-agent': PERSON } })
  check('nor a look-alike host, nor one hidden behind an @', lookalike.headers.get('location') === HOME && userinfo.headers.get('location') === HOME,
    `${lookalike.headers.get('location')}, ${userinfo.headers.get('location')}`)
  const noslash = await go('/go/noslash1', { headers: { 'user-agent': PERSON } })
  check('a target with no path keeps its tags', noslash.headers.get('location') === 'https://nabl.agency?utm_source=x&utm_medium=social&utm_campaign=c0102&utm_content=tip',
    `got ${noslash.headers.get('location')}`)
  const broken = await go('/go/broken01', { headers: { 'user-agent': PERSON } })
  check('a database error still lands the visitor on the home page', broken.status === 302 && broken.headers.get('location') === HOME)
  const started = Date.now()
  const slow = await go('/go/slow0001', { headers: { 'user-agent': PERSON } })
  const waited = Date.now() - started
  check('a slow database is given up on rather than kept waiting for', slow.headers.get('location') === HOME && waited < 4500, `waited ${waited} ms for ${slow.headers.get('location')}`)

  const calls = seenByDb.length
  for (const bad of ['/go/UPPER123', '/go/ab', '/go/abc..def1', '/go/abcdefg%2F..', '/go/'])
    await (await go(bad, { headers: { 'user-agent': PERSON } })).text()
  check('a malformed slug goes home without touching the database', seenByDb.length === calls, `${seenByDb.length - calls} calls`)
  const posted = await go('/go/k3x9m2pq', { method: 'POST', headers: { 'user-agent': PERSON } })
  check('only GET and HEAD are links', posted.status === 405 && seenByDb.length === calls, `got ${posted.status}`)
  check('nothing but content_go was ever asked for', seenByDb.every((c) => c.method === 'POST' && c.url === '/rest/v1/rpc/content_go'))

  const goals = await nav('/goals')
  check('/goals is still the site (only /go/* is a tracked link)', /<div id="root">/.test(await goals.text()))
} finally {
  stopDev()
  demo.close()
  db.close()
}

/* On a failure, what the Worker itself logged: its errors say which step
   went wrong (a refused connection, a timeout, a bad answer). */
if (fail) console.log('\nWorker log, last lines:\n' + log.split('\n').filter((l) => /error|failure|answered|exception/i.test(l)).slice(-12).join('\n'))
console.log(`\n  ${pass} passed, ${fail} failed\n`)
process.exit(fail ? 1 : 0)
