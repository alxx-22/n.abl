/* ============================================================
   Articles: the full piece on nabl.agency/insights/<slug>.

   An article's text is plain paragraphs with a few marks, the only ones
   the site draws:

     ## Heading           a subheading (### for one under it)
     - item  or  1. item  a list
     > words              a quotation

   Everything else is text. The site turns the blocks into React elements
   and the Worker into escaped HTML, so nothing in an article can become
   markup: no links, no images, no HTML. Stray Markdown a model adds
   (**bold**, [words](address)) is reduced to its words rather than shown
   as symbols.

   Shared by the engine's checks, the site's article page and the Worker's
   copy of the page for link previews and crawlers, so all three read an
   article the same way.
   ============================================================ */

/* What the checks hold an article to: words in the body, characters in
   the title and the standfirst, and subheadings. */
export const ARTICLE_LIMITS = { words: [500, 1600], title: 90, standfirst: 220, headings: 2 }

/* The address of an article on our site. */
export const ARTICLE_BASE = 'https://nabl.agency/insights/'

const clean = (s) => String(s ?? '')
  .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
  .replace(/\[([^\]]+)\]\((?:[^()]|\([^)]*\))*\)/g, '$1')
  .replace(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g, '$2')
  .replace(/`([^`]+)`/g, '$1')
  // a script's or a style's words are code, not the article's
  .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
  .replace(/<\/?[a-z][^>]*>/gi, '')
  .replace(/\s+/g, ' ')
  .trim()

/** The article's body as blocks: { type: 'h2' | 'h3' | 'p' | 'quote', text }
    or { type: 'ul' | 'ol', items }. A heading the body opens with that
    repeats the title is dropped: the page shows the title already. */
export function articleBlocks(body, title = '') {
  const lines = String(body ?? '').replace(/\r\n?/g, '\n').split('\n')
  const blocks = []
  let para = []
  let list = null
  const endPara = () => { if (para.length) { blocks.push({ type: 'p', text: para.join(' ') }); para = [] } }
  const endList = () => { if (list) { blocks.push(list); list = null } }
  for (const raw of lines) {
    const line = raw.trim()
    if (!line) { endPara(); endList(); continue }
    let m
    if ((m = line.match(/^(#{1,4})\s+(.+)$/))) {
      endPara(); endList()
      blocks.push({ type: m[1].length >= 3 ? 'h3' : 'h2', text: clean(m[2].replace(/\s+#+$/, '')) })
      continue
    }
    if ((m = line.match(/^[-*•]\s+(.+)$/)) || (m = line.match(/^(\d{1,2})[.)]\s+(.+)$/))) {
      const ordered = m.length === 3
      const type = ordered ? 'ol' : 'ul'
      endPara()
      if (!list || list.type !== type) { endList(); list = { type, items: [] } }
      list.items.push(clean(ordered ? m[2] : m[1]))
      continue
    }
    if ((m = line.match(/^>\s?(.*)$/))) {
      endPara(); endList()
      const last = blocks[blocks.length - 1]
      if (last?.type === 'quote') last.text = `${last.text} ${clean(m[1])}`.trim()
      else blocks.push({ type: 'quote', text: clean(m[1]) })
      continue
    }
    endList()
    para.push(clean(line))
  }
  endPara(); endList()
  const kept = blocks.filter((b) => (b.items ? b.items.some(Boolean) : b.text))
  const same = (a, b) => clean(a).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim() === clean(b).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  if (kept[0] && /^h[23]$/.test(kept[0].type) && title && same(kept[0].text, title)) kept.shift()
  return kept
}

const textOf = (blocks) => blocks.map((b) => (b.items ? b.items.join(' ') : b.text)).join(' ')

/** Words in the body, as a reader counts them. */
export const articleWords = (body) => textOf(articleBlocks(body)).split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length

/** Minutes to read, at 230 words a minute, never under one. */
export const readingMinutes = (body) => Math.max(1, Math.round(articleWords(body) / 230))

/** The subheadings, for the checks. */
export const articleHeadings = (body) => articleBlocks(body).filter((b) => b.type === 'h2' || b.type === 'h3').map((b) => b.text)

/** Marks the site will not draw, so the checks can say so. */
export function strayMarkup(body) {
  const s = String(body ?? '')
  const found = []
  if (/\[[^\]]+\]\([^)]*\)/.test(s)) found.push('a link')
  if (/!\[[^\]]*\]\(/.test(s)) found.push('an image')
  if (/\*\*[^*]+\*\*|__[^_]+__/.test(s)) found.push('bold')
  if (/<\/?[a-z][^>]*>/i.test(s)) found.push('HTML')
  if (/^\s*\|.*\|\s*$/m.test(s)) found.push('a table')
  return found
}

/** The line under the title: the one written for it, or else the body's
    first sentence, so a link preview always has words. */
export function standfirstOf(standfirst, body, max = ARTICLE_LIMITS.standfirst) {
  const given = clean(standfirst)
  if (given) return given.length > max ? `${given.slice(0, max - 1).replace(/\s+\S*$/, '')}…` : given
  const first = articleBlocks(body).find((b) => b.type === 'p')?.text ?? ''
  const sentence = first.match(/^[\s\S]*?[.!?](?=\s|$)/)?.[0] ?? first
  return sentence.length > max ? `${sentence.slice(0, max - 1).replace(/\s+\S*$/, '')}…` : sentence
}

/* ---------- as HTML, for the Worker ---------- */

export const escapeHtml = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

/** The body as HTML. Every word is escaped: the only tags are the ones
    written here. */
export function articleHtml(body, title = '') {
  return articleBlocks(body, title).map((b) => {
    if (b.items) return `<${b.type}>${b.items.map((i) => `<li>${escapeHtml(i)}</li>`).join('')}</${b.type}>`
    if (b.type === 'quote') return `<blockquote><p>${escapeHtml(b.text)}</p></blockquote>`
    return `<${b.type}>${escapeHtml(b.text)}</${b.type}>`
  }).join('\n')
}

/** A long date in British English, in London's time. */
export const articleDate = (iso) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' })
}
