/* Reading a page a person gave as a source.

   Only addresses a person typed into an idea are fetched (never links found
   on a page), at most three a piece. The server fetches them, so the rules
   that keep a fetch from reaching anything private are here:
     - http and https only, on the standard ports;
     - no host that names this machine or a private network, before the
       request and after every redirect (followed by hand, at most three);
     - ten seconds and 1.5 MB at most;
     - text and HTML only.
   The text is cut to what a prompt can carry. What a page says is data for
   the research agent, which is told so; nothing on it is followed. */

const PRIVATE_V4 = [
  [0x00000000, 8], [0x0a000000, 8], [0x64400000, 10], [0x7f000000, 8], [0xa9fe0000, 16],
  [0xac100000, 12], [0xc0000000, 24], [0xc0a80000, 16], [0xc6120000, 15], [0xe0000000, 4], [0xf0000000, 4],
]

function v4(host) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
  if (!m) return null
  const parts = m.slice(1).map(Number)
  if (parts.some((p) => p > 255)) return null
  return ((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3]
}

/** Whether a host must not be fetched: this machine, a private or reserved
    network, a cloud metadata address, or an internal name. */
export function privateHost(hostname) {
  const host = String(hostname ?? '').toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '')
  if (!host) return true
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')
      || host.endsWith('.lan') || host.endsWith('.home') || host.endsWith('.corp') || !host.includes('.') && !host.includes(':')) return true
  const n = v4(host)
  if (n != null) return PRIVATE_V4.some(([base, bits]) => (n >>> (32 - bits)) === (base >>> (32 - bits)))
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host)) return true // an address written as one number
  if (host.includes(':')) {
    // IPv6: loopback, unspecified, unique-local, link-local, and IPv4 mapped into it.
    if (host === '::1' || host === '::' || /^f[cd][0-9a-f]{2}:/.test(host) || /^fe[89ab][0-9a-f]:/.test(host)) return true
    const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(host)
    if (mapped) return privateHost(mapped[1])
    if (/^::ffff:/.test(host) || /^64:ff9b::/.test(host)) return true
  }
  return false
}

/** Whether an address may be fetched, and if not, why (in words for a person). */
export function checkUrl(raw) {
  let url
  try { url = new URL(String(raw ?? '').trim()) } catch { return { ok: false, reason: 'not a web address' } }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return { ok: false, reason: 'only web pages can be read' }
  if (url.username || url.password) return { ok: false, reason: 'an address with a password in it is not fetched' }
  if (url.port && !['80', '443'].includes(url.port)) return { ok: false, reason: 'only the standard web ports are fetched' }
  if (privateHost(url.hostname)) return { ok: false, reason: 'that address is on a private network' }
  return { ok: true, url }
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…', pound: '£', euro: '€' }
export function decodeEntities(s) {
  return String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m
    }
    return ENTITIES[e.toLowerCase()] ?? m
  })
}

const meta = (html, name) => {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*>`, 'i')
  const tag = re.exec(html)?.[0]
  const content = tag && /content=["']([^"']*)["']/i.exec(tag)?.[1]
  return content ? decodeEntities(content).trim() : ''
}

/** The readable text of an HTML page, with its title and publisher. */
export function htmlToText(html, url) {
  const src = String(html ?? '')
  const title = meta(src, 'og:title') || decodeEntities(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(src)?.[1] ?? '').replace(/\s+/g, ' ').trim()
  const publisher = meta(src, 'og:site_name') || String(url?.hostname ?? '').replace(/^www\./, '')
  const body = src
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template|iframe|head|title|nav|footer|form)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section|\/article|\/blockquote)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
  const text = decodeEntities(body).replace(/[ \t\f\v\r]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  return { title, publisher, text }
}

export const MAX_BYTES = 1_500_000
export const MAX_CHARS = 15_000

/** Fetch a page as text. Throws an Error whose message a person can read. */
export async function readPage(raw, { fetch: get = globalThis.fetch, timeoutMs = 10_000 } = {}) {
  let check = checkUrl(raw)
  if (!check.ok) throw new Error(check.reason)
  let res
  for (let hop = 0; ; hop++) {
    try {
      res = await get(check.url.href, {
        redirect: 'manual',
        headers: { accept: 'text/html, text/plain;q=0.9', 'user-agent': 'n.abl content research (+https://nabl.agency)' },
        signal: AbortSignal.timeout(timeoutMs),
      })
    } catch (err) {
      throw new Error(err?.name === 'TimeoutError' ? 'the page took too long to answer' : 'the page could not be reached')
    }
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      if (hop >= 3) throw new Error('the page redirected too many times')
      check = checkUrl(new URL(res.headers.get('location'), check.url).href)
      if (!check.ok) throw new Error(`it redirected somewhere that is not fetched: ${check.reason}`)
      continue
    }
    break
  }
  if (!res.ok) throw new Error(`the page answered ${res.status}`)
  const type = (res.headers.get('content-type') ?? '').toLowerCase()
  if (type && !/text\/html|text\/plain|application\/xhtml/.test(type)) throw new Error('it is not a web page (a PDF or a file cannot be read yet)')
  const declared = Number(res.headers.get('content-length') ?? 0)
  if (declared > MAX_BYTES) throw new Error('the page is too large to read')
  // Read at most MAX_BYTES, whatever the header said.
  const reader = res.body?.getReader?.()
  let html = ''
  if (reader) {
    const decoder = new TextDecoder()
    let size = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_BYTES) { await reader.cancel().catch(() => {}); throw new Error('the page is too large to read') }
      html += decoder.decode(value, { stream: true })
    }
    html += decoder.decode()
  } else {
    html = await res.text()
    if (html.length > MAX_BYTES) throw new Error('the page is too large to read')
  }
  const page = /text\/plain/.test(type) ? { title: '', publisher: check.url.hostname.replace(/^www\./, ''), text: html.trim() } : htmlToText(html, check.url)
  if (!page.text) throw new Error('there is no readable text on the page')
  return { url: check.url.href, title: page.title || check.url.href, publisher: page.publisher, text: page.text.slice(0, MAX_CHARS) }
}
