/* The checks every version passes before a person sees it, and again after
   every edit. All of it is ordinary code: the same text always gets the same
   answer, and every finding says what it found and why.

   Severity:
     block  the version cannot be approved until it is fixed (an unsupported
            figure, a guarantee, an invented client, a banned term, a broken
            platform limit, a near copy of an earlier piece)
     warn   probably wrong; a person decides
     note   worth knowing

   The claims rule is the one that matters most. A number may appear only if
   it is in an approved claim or example (and the text says where it comes
   from), in another approved brand fact, or in a source the research step
   recorded (and the text names the source). Anything else is a number a
   model made up, and the brand's first rule is that we never invent one. */

import { PLATFORMS, charCount, hashtagsIn, linksIn, spokenSeconds, threadParts } from './platforms.mjs'
import { ARTICLE_LIMITS, articleWords, articleHeadings, strayMarkup } from './article.mjs'

/* ---------- figures ---------- */

const WORD_NUM = {
  two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
  thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, hundred: 100,
}

const UNIT = {
  hour: 'hours', hours: 'hours', hr: 'hours', hrs: 'hours',
  minute: 'minutes', minutes: 'minutes', min: 'minutes', mins: 'minutes',
  day: 'days', days: 'days', week: 'weeks', weeks: 'weeks', month: 'months', months: 'months',
  year: 'years', years: 'years', yr: 'years', yrs: 'years',
  people: 'people', staff: 'people', employees: 'people', sellers: 'people', reps: 'people', salespeople: 'people',
  customers: 'orgs', clients: 'orgs', businesses: 'orgs', companies: 'orgs', firms: 'orgs',
  leads: 'count', deals: 'count', calls: 'count', emails: 'count', bookings: 'count', meetings: 'count',
  invoices: 'count', sales: 'count', projects: 'count', times: 'times',
}

const MAG = { k: 1e3, thousand: 1e3, m: 1e6, million: 1e6, bn: 1e9, billion: 1e9 }
const CURRENCY = { '£': 'gbp', gbp: 'gbp', '$': 'usd', usd: 'usd', '€': 'eur', eur: 'eur' }

const NUM = String.raw`\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?`
const WORDS = Object.keys(WORD_NUM).join('|')
const UNITS = Object.keys(UNIT).sort((a, b) => b.length - a.length).join('|')

const RX_MONEY = new RegExp(String.raw`(£|\$|€|\b(?:usd|gbp|eur)\s?)\s?(${NUM})(?:\s?(k|m|bn|million|billion|thousand)\b)?`, 'gi')
const RX_PERCENT = new RegExp(String.raw`(?<![\w.])\+?(${NUM})\s?(%|per\s?cent\b|percent\b)`, 'gi')
const RX_MULT = new RegExp(String.raw`(?<![\w.])(${NUM})\s?(?:x|×)(?=\s|$|[.,;:!?])`, 'gi')
const RX_UNIT = new RegExp(String.raw`(?<![\w.£$€])(${NUM}|${WORDS})(?:\s?(k|m|thousand|million)\b)?[\s-]+(?:more |extra |fewer |less )?(${UNITS})\b`, 'gi')

/* Phrases with numbers in them that are descriptions, not claims. */
const EXEMPT = /\b24\s?hours a day\b|\b24\/7\b|\b7 days a week\b|\bseven days a week\b|\b365 days\b|\bday or night\b/gi

const toNumber = (raw) => WORD_NUM[String(raw).toLowerCase()] ?? Number(String(raw).replace(/,/g, ''))

/** Every figure in a text: what kind, its value, and where it is. */
export function figuresIn(text) {
  const t = String(text ?? '').replace(/\bhttps?:\/\/\S+/g, ' ').replace(EXEMPT, (m) => ' '.repeat(m.length))
  const out = []
  const taken = []
  const overlaps = (s, e) => taken.some(([a, b]) => s < b && e > a)
  const add = (m, cls, value) => {
    const s = m.index, e = m.index + m[0].length
    if (overlaps(s, e)) return
    taken.push([s, e])
    out.push({ raw: m[0].trim(), cls, value, index: s })
  }
  for (const m of t.matchAll(RX_MONEY)) {
    const cur = CURRENCY[m[1].trim().toLowerCase()] ?? 'money'
    add(m, `money:${cur}`, toNumber(m[2]) * (MAG[(m[3] ?? '').toLowerCase()] ?? 1))
  }
  for (const m of t.matchAll(RX_PERCENT)) add(m, 'percent', toNumber(m[1]))
  for (const m of t.matchAll(RX_MULT)) add(m, 'multiple', toNumber(m[1]))
  for (const m of t.matchAll(RX_UNIT)) {
    const n = toNumber(m[1])
    if (!Number.isFinite(n) || n <= 1) continue
    add(m, UNIT[m[3].toLowerCase()], n * (MAG[(m[2] ?? '').toLowerCase()] ?? 1))
  }
  return out.sort((a, b) => a.index - b.index)
}

const same = (a, b) => a.cls === b.cls && Math.abs(a.value - b.value) <= Math.max(1e-9, Math.abs(b.value) * 1e-9)

/* The sentence a position falls in, for judging how a figure is used. */
function sentenceAt(text, index) {
  const before = text.slice(0, index)
  const start = Math.max(before.lastIndexOf('. '), before.lastIndexOf('\n'), before.lastIndexOf('? '), before.lastIndexOf('! ')) + 1
  const rest = text.slice(index)
  const m = rest.search(/[.!?](\s|$)|\n/)
  return text.slice(start, m === -1 ? text.length : index + m + 1)
}

const CLAIM_CUE = /\b(sav(e|ed|es|ing)|cut|reduc(e|ed|es|ing)|faster|quicker|increas(e|ed|es)|grew|grow(th|s)?|revenue|more|less|fewer|lost|los(e|es|ing)|wast(e|ed|es|ing)|driv(e|en|es)|boost(ed|s)?|improv(e|ed|es)|roi|result(s|ed)?|up by|down (to|by)|instead of)\b/i

const mentions = (text, words) => (words ?? []).some((w) => new RegExp(`(^|[^\\p{L}])${escapeRe(w)}($|[^\\p{L}])`, 'iu').test(text))

export const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Figures that no approved fact or recorded source supports, or that are
    used without saying where they come from. */
export function claimIssues(text, rules, sources = []) {
  const issues = []
  const claimFigures = rules.claims.flatMap((f) => figuresIn(`${f.title}. ${f.body}`).map((x) => ({ ...x, fact: f })))
  const knownFigures = rules.known.flatMap((f) => figuresIn(`${f.title}. ${f.body}`).map((x) => ({ ...x, fact: f })))
  const sourceFigures = sources.flatMap((s) => figuresIn(s.excerpt ?? '').map((x) => ({ ...x, source: s })))
  for (const fig of figuresIn(text)) {
    if (knownFigures.some((k) => same(fig, k))) continue
    const claim = claimFigures.find((c) => same(fig, c))
    if (claim) {
      if (!mentions(text, claim.fact.attribution ?? [])) {
        issues.push({
          code: 'claim_context', severity: 'block', at: fig.raw,
          message: `"${fig.raw}" is from "${claim.fact.title}". Say where it comes from (${(claim.fact.attribution ?? ['its source'])[0]}): it is not an n.abl client result.`,
        })
      }
      continue
    }
    const src = sourceFigures.find((s) => same(fig, s))
    if (src) {
      const named = [src.source.publisher, src.source.title].filter(Boolean)
      if (!mentions(text, named)) {
        issues.push({ code: 'source_not_named', severity: 'warn', at: fig.raw, message: `"${fig.raw}" comes from ${src.source.publisher || src.source.url}: name the source in the post.` })
      }
      continue
    }
    const sentence = sentenceAt(text, fig.index)
    const hard = fig.cls.startsWith('money') || fig.cls === 'percent' || fig.cls === 'multiple' || CLAIM_CUE.test(sentence)
    issues.push({
      code: 'unsupported_figure', severity: hard ? 'block' : 'warn', at: fig.raw,
      message: hard
        ? `"${fig.raw}" is not in an approved claim or a recorded source. Use an approved figure, add a source, or take it out.`
        : `"${fig.raw}": check this number is real, or take it out.`,
    })
  }

  const negated = (t, i) => /\b(no|not|never|without|n't|nor)\b[^.!?\n]{0,50}$/i.test(t.slice(Math.max(0, i - 60), i))
  const scan = (rx, code, message, severity = 'block') => {
    for (const m of String(text).matchAll(rx)) {
      if (negated(text, m.index)) continue
      issues.push({ code, severity, at: m[0], message: message(m[0]) })
    }
  }
  scan(/\b(guarantee[sd]?|guaranteeing|we promise|promised results|risk[- ]free|no risk|never fails?|always works|100% (accurate|guaranteed|success|reliable))\b/gi,
    'guarantee', (m) => `"${m}": n.abl never promises results. Say what it does and what it depends on.`)
  const proof = (m) => `"${m}": n.abl has no client results, testimonials or case studies yet. Never write one.`
  scan(/\b(our (clients?|customers?) (saw|see|achieved|achieve|saved|save|got|get|report(ed)?|love|loved|told us)|a client of ours|one of our (clients?|customers?)|case stud(y|ies)|testimonials?|trusted by|as featured in|award[- ]winning)\b/gi, 'invented_proof', proof)
  scan(/\b[Ww]e helped [A-Z][\w&-]+/g, 'invented_proof', proof)
  scan(/\b(studies (show|have shown|suggest)|research (shows|has shown|suggests)|statistics show|data shows|experts (say|agree)|according to (a |one )?(recent )?(study|survey|report))\b/gi,
    'vague_source', (m) => `"${m}": name the source and add it to the research, or take it out.`)
  scan(/\b(\d+% off|discount(ed|s)?|special offer|limited[- ]time|free trial|act now|book now before)\b/gi,
    'offer', (m) => `"${m}": there is no price list and no offer. The only free thing is the discovery call.`)

  for (const f of rules.notOffered) {
    for (const term of f.tags ?? []) {
      const rx = new RegExp(`[^.!?\\n]*\\b${escapeRe(term)}\\b[^.!?\\n]*`, 'gi')
      for (const m of String(text).matchAll(rx)) {
        const sentence = m[0]
        const offer = /\b(we|n\.abl|us|our team|i)\b[^.!?]{0,50}\b(build|builds|offer|offers|provide|provides|deliver|delivers|sell|sells|run|runs|do|does|set up|create|develop|develops)\b/i.test(sentence)
          || new RegExp(`\\b(our|n\\.abl's)\\s+${escapeRe(term)}\\b`, 'i').test(sentence)
        const refused = /\b(not|never|don't|do not|doesn't|won't|no)\b/i.test(sentence)
        if (offer && !refused) {
          issues.push({ code: 'not_offered', severity: 'block', at: term, message: `"${term}": ${f.body}` })
        }
      }
    }
  }
  return issues
}

/* ---------- voice ---------- */

const US_WORDS = {
  color: 'colour', colors: 'colours', behavior: 'behaviour', behaviors: 'behaviours', favorite: 'favourite',
  favorites: 'favourites', center: 'centre', centers: 'centres', catalog: 'catalogue', labeled: 'labelled',
  labeling: 'labelling', modeling: 'modelling', canceled: 'cancelled', canceling: 'cancelling', traveling: 'travelling',
  fulfill: 'fulfil', enrollment: 'enrolment', defense: 'defence', offense: 'offence', gray: 'grey',
}
const IZE_OK = new Set(['res', 'downs', 'overs', 'ups', 'caps', 'bites'])

const TELLS = [
  { rx: /\b(it'?s|this is|that'?s) not (just |only |simply )?(about )?[^.!?\n]{2,60}?[,;:—–-]\s*(it'?s|this is|that'?s)\b/gi, what: 'the "it\'s not X, it\'s Y" construction' },
  { rx: /\bnot (just|only|merely) [^.!?\n]{2,60}?,? but (also )?\b/gi, what: 'the "not just X but Y" construction' },
  { rx: /(^|\n)\s*(ever wondered|picture this|imagine (a world|this|if)|let'?s (dive|talk about|be honest)|here'?s the thing|in today'?s|in the (world|age|era) of|are you (tired|struggling)|did you know|have you ever)/gi, what: 'a stock opening' },
  { rx: /\b(i hope (this|you)|hope you'?re well|without further ado|let'?s dive (in|into)|deep dive|at the end of the day|the bottom line is|it'?s worth noting|needless to say|in conclusion|to sum up|a testament to|navigate the (complexities|landscape)|plays? a (crucial|pivotal|vital) role)\b/gi, what: 'filler a model writes' },
]

/** House style: banned and weak words from the brand memory, the name, British
    spelling, punctuation that reads as machine-written. */
export function voiceIssues(text, rules) {
  const t = String(text ?? '')
  const issues = []
  const seen = new Set()
  for (const { term, severity, advice, key } of rules.terms) {
    const rx = new RegExp(`(^|[^\\p{L}\\p{N}])(${escapeRe(term).replace(/[-\s]+/g, '[-\\s]?')})(?=$|[^\\p{L}\\p{N}])`, 'giu')
    for (const m of t.matchAll(rx)) {
      const at = m[2]
      const id = `${key}:${at.toLowerCase()}`
      if (seen.has(id)) continue
      seen.add(id)
      issues.push({ code: 'term', severity, at, message: `"${at}": ${advice}` })
    }
  }
  for (const m of t.matchAll(/(?<![\w@./-])(N\.abl|N\.ABL|NABL|Nabl)(?![\w])/g)) {
    issues.push({ code: 'name', severity: 'block', at: m[1], message: `"${m[1]}": the name is always "n.abl", lowercase, with the full stop.` })
  }
  for (const m of t.matchAll(/(?<![\w@./-])nabl(?!\.agency|[\w-])/g)) {
    issues.push({ code: 'name', severity: 'warn', at: m[0], message: 'Write the name as "n.abl", with the full stop.' })
  }
  if (/\bn\.abl\.(\s|$)/.test(t)) {
    issues.push({ code: 'name_end', severity: 'note', at: 'n.abl.', message: 'A sentence ends on the name: rewrite so "n.abl" is not the last word.' })
  }
  for (const m of t.matchAll(/\b([a-z]{3,})iz(e|ed|es|ing|ation|ations)\b/gi)) {
    if (IZE_OK.has(m[1].toLowerCase())) continue
    issues.push({ code: 'spelling', severity: 'warn', at: m[0], message: `"${m[0]}": British spelling is "${m[1]}is${m[2]}".` })
  }
  for (const m of t.matchAll(/\b([a-z]+)yz(e|ed|es|ing)\b/gi)) {
    issues.push({ code: 'spelling', severity: 'warn', at: m[0], message: `"${m[0]}": British spelling is "${m[1]}ys${m[2]}".` })
  }
  for (const m of t.matchAll(/\b[a-z]+\b/gi)) {
    const uk = US_WORDS[m[0].toLowerCase()]
    if (uk) issues.push({ code: 'spelling', severity: 'warn', at: m[0], message: `"${m[0]}": British spelling is "${uk}".` })
  }
  const dashes = (t.match(/—|\s–\s/g) ?? []).length
  if (dashes > 1) issues.push({ code: 'dash', severity: 'warn', at: '—', message: `${dashes} em dashes: the house style is one at most, usually none. Use a comma, colon or full stop.` })
  else if (dashes === 1) issues.push({ code: 'dash', severity: 'note', at: '—', message: 'An em dash: usually a comma, colon or full stop reads better.' })
  const bangs = (t.match(/!/g) ?? []).length
  if (bangs > 1) issues.push({ code: 'exclamation', severity: 'warn', at: '!', message: `${bangs} exclamation marks: say it plainly instead.` })
  const emoji = (t.match(/\p{Extended_Pictographic}/gu) ?? []).length
  if (emoji > 2) issues.push({ code: 'emoji', severity: 'warn', at: '', message: `${emoji} emojis: few or none.` })
  for (const { rx, what } of TELLS) {
    for (const m of t.matchAll(rx)) issues.push({ code: 'tell', severity: 'warn', at: m[0].trim().slice(0, 60), message: `Reads as machine-written: ${what}.` })
  }
  const bait = t.trim().match(/(\b(agree|thoughts|what do you think|let me know (below|in the comments)|drop a comment|comment below|like and share)\b[^\n]*)$/i)
  if (bait) issues.push({ code: 'bait', severity: 'note', at: bait[1].slice(0, 60), message: 'Ends on a stock engagement question: end on the point, or ask something specific.' })
  return issues
}

/* ---------- platform limits ---------- */

/** What the network will see: the text and any hashtags kept separately. */
export const composed = (v) => [v.text ?? '', (v.hashtags ?? []).length ? (v.hashtags ?? []).map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ') : '']
  .filter(Boolean).join('\n\n')

export function platformIssues(version, format, { targetSeconds = 45, platforms = [] } = {}) {
  const issues = []
  const p = PLATFORMS[version.platform]
  const text = String(version.text ?? '').trim()
  if (!text) return [{ code: 'empty', severity: 'block', at: '', message: 'There is no text.' }]

  if (version.platform === 'master') {
    if (format === 'script') {
      const secs = spokenSeconds(text)
      if (secs > targetSeconds * 1.3) issues.push({ code: 'length', severity: 'warn', at: `${secs}s`, message: `About ${secs} seconds spoken; the brief asked for ${targetSeconds}.` })
      if (secs < targetSeconds * 0.5) issues.push({ code: 'length', severity: 'note', at: `${secs}s`, message: `About ${secs} seconds spoken; the brief asked for ${targetSeconds}.` })
      for (const id of platforms) {
        const max = PLATFORMS[id]?.video_max_s
        if (max && secs > max) issues.push({ code: 'too_long', severity: 'block', at: `${secs}s`, message: `About ${secs} seconds: ${PLATFORMS[id].label} takes up to ${max} seconds.` })
      }
      const first = text.split(/(?<=[.!?])\s|\n/)[0] ?? ''
      if (first.split(/\s+/).length > 18) issues.push({ code: 'hook', severity: 'warn', at: first.slice(0, 60), message: 'The first line runs long: the hook has about three seconds.' })
    }
    if (format === 'carousel') {
      const slides = version.structure?.slides ?? []
      if (slides.length < 3) issues.push({ code: 'slides', severity: 'block', at: String(slides.length), message: 'A carousel needs at least three slides.' })
      if (slides.length > 20 && platforms.some((id) => PLATFORMS[id]?.carousel_max === 20)) issues.push({ code: 'slides', severity: 'block', at: String(slides.length), message: `${slides.length} slides: Instagram and Threads take up to 20.` })
      slides.forEach((s, i) => {
        const words = `${s.heading ?? ''} ${s.body ?? ''}`.split(/\s+/).filter(Boolean).length
        if (words > 40) issues.push({ code: 'slide_words', severity: 'warn', at: `slide ${i + 1}`, message: `Slide ${i + 1} has ${words} words: keep a slide under 40.` })
      })
    }
    return issues
  }
  if (!p) return [{ code: 'platform', severity: 'block', at: version.platform, message: `Unknown platform "${version.platform}".` }]
  if (p.own) return articleIssues(version, format)

  const full = composed(version)
  if (p.thread && format === 'thread') {
    threadParts(full).forEach((part, i) => {
      const n = charCount(part)
      if (n > p.max) issues.push({ code: 'too_long', severity: 'block', at: `part ${i + 1}`, message: `Part ${i + 1} is ${n} characters: ${p.label} allows ${p.max}.` })
    })
  } else {
    const n = charCount(full)
    if (n > p.max) issues.push({ code: 'too_long', severity: 'block', at: `${n}`, message: `${n} characters: ${p.label} allows ${p.max}.` })
  }
  const firstLine = text.split('\n')[0]
  if (charCount(firstLine) > p.visible) issues.push({ code: 'hook', severity: 'note', at: firstLine.slice(0, 50), message: `The first line is longer than the ${p.visible} characters ${p.label} shows before "more".` })
  const tags = [...new Set([...hashtagsIn(text), ...(version.hashtags ?? []).map((h) => (h.startsWith('#') ? h : `#${h}`))])]
  if (p.hashtags.max != null && tags.length > p.hashtags.max) issues.push({ code: 'hashtags', severity: 'block', at: String(tags.length), message: `${tags.length} hashtags: ${p.label} allows ${p.hashtags.max}.` })
  else if (tags.length > p.hashtags.advise) issues.push({ code: 'hashtags', severity: 'warn', at: String(tags.length), message: `${tags.length} hashtags: ${p.hashtags.advise} or fewer reads better on ${p.label}.` })
  const links = linksIn(text)
  if (links.length && p.links === 'warn') issues.push({ code: 'link', severity: 'warn', at: links[0], message: `Links in a ${p.label} caption cannot be clicked: point to the profile instead.` })
  else if (links.length && format === 'article') issues.push({ code: 'link', severity: 'warn', at: links[0], message: 'Take the address out: the article\'s tracked link is added when it posts.' })
  else if (links.length && p.links === 'note') issues.push({ code: 'link', severity: 'note', at: links[0], message: 'A link in the post: some people put it in the first comment instead.' })
  /* A teaser has one job beyond being worth reading: sending people to the
     article. Where a link cannot be clicked, the caption must say where it is. */
  if (format === 'article' && p.links === 'warn' && !/link in (the )?bio|link on (my|our) profile/i.test(text)) {
    issues.push({ code: 'teaser_link', severity: 'warn', at: '', message: `Say where the article is: end with "Full article: link in bio." (${p.label} captions cannot carry a link).` })
  }
  if (version.platform === 'youtube') {
    const title = String(version.title ?? '').trim()
    if (!title) issues.push({ code: 'title', severity: 'block', at: '', message: 'A YouTube Short needs a title.' })
    else if (charCount(title) > p.title_max) issues.push({ code: 'title', severity: 'block', at: title.slice(0, 40), message: `The title is ${charCount(title)} characters: YouTube allows ${p.title_max}.` })
    if (/[<>]/.test(title)) issues.push({ code: 'title', severity: 'block', at: title.slice(0, 40), message: 'YouTube titles cannot contain < or >.' })
  }
  return issues
}

/* ---------- an article on our own site ---------- */

/** The checks for the article itself: long enough to be one, short enough
    to finish, with the subheadings that let it be skimmed, a title, and a
    standfirst for link previews. The site draws only paragraphs, ##
    subheadings, lists and quotations, so other markup is reported. */
export function articleIssues(version, format) {
  const issues = []
  const text = String(version.text ?? '')
  if (format !== 'article') return [{ code: 'platform', severity: 'block', at: version.platform, message: 'Only an article goes on our website.' }]
  const title = String(version.title ?? '').trim()
  if (!title) issues.push({ code: 'title', severity: 'block', at: '', message: 'An article needs a title.' })
  else if (charCount(title) > ARTICLE_LIMITS.title) issues.push({ code: 'title', severity: 'warn', at: title.slice(0, 40), message: `The title is ${charCount(title)} characters: under ${ARTICLE_LIMITS.title} fits a link preview.` })
  const words = articleWords(text)
  const [few, many] = ARTICLE_LIMITS.words
  if (words < 300) issues.push({ code: 'length', severity: 'block', at: `${words} words`, message: `${words} words is a post, not an article: it needs ${few} or more.` })
  else if (words < few) issues.push({ code: 'length', severity: 'warn', at: `${words} words`, message: `${words} words: short for an article. Ours run 700 to 1,100.` })
  else if (words > many) issues.push({ code: 'length', severity: 'warn', at: `${words} words`, message: `${words} words: long for one sitting. Cut to the one argument, or split it in two.` })
  const heads = articleHeadings(text).length
  if (heads < ARTICLE_LIMITS.headings) issues.push({ code: 'headings', severity: 'warn', at: String(heads), message: `${heads === 0 ? 'No' : 'Only one'} subheading: give it ${ARTICLE_LIMITS.headings} or more, each a line starting "## ", so it can be skimmed.` })
  const standfirst = String(version.structure?.standfirst ?? '').trim()
  if (!standfirst) issues.push({ code: 'standfirst', severity: 'warn', at: '', message: 'No standfirst: link previews will show the first sentence instead.' })
  else if (charCount(standfirst) > ARTICLE_LIMITS.standfirst) issues.push({ code: 'standfirst', severity: 'warn', at: standfirst.slice(0, 40), message: `The standfirst is ${charCount(standfirst)} characters: keep it under ${ARTICLE_LIMITS.standfirst}.` })
  const stray = strayMarkup(text)
  if (stray.length) issues.push({ code: 'markup', severity: 'warn', at: stray[0], message: `The site shows plain paragraphs, ## subheadings, lists and quotations only: ${stray.join(', ')} will show as plain words.` })
  if (hashtagsIn(text).length) issues.push({ code: 'hashtags', severity: 'note', at: hashtagsIn(text)[0], message: 'Hashtags in an article read as clutter: they belong on the teasers.' })
  if (charCount(text) > PLATFORMS[version.platform].max) issues.push({ code: 'too_long', severity: 'block', at: `${charCount(text)}`, message: `${charCount(text)} characters: the site takes ${PLATFORMS[version.platform].max}.` })
  return issues
}

/* ---------- originality ---------- */

const norm = (s) => String(s ?? '').toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim()

function fnv1a(s) {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
  return h >>> 0
}

const SKETCH = 128

/** A small description of a version for comparing against later ones: its
    opening, a sketch of its five-word phrases, its call to action, and the
    shape of the piece. */
export function fingerprint(version, extra = {}) {
  const text = String(version.text ?? '')
  const words = norm(text).split(' ').filter(Boolean)
  const shingles = new Set()
  for (let i = 0; i + 5 <= words.length; i++) shingles.add(fnv1a(words.slice(i, i + 5).join(' ')))
  if (!shingles.size && words.length) shingles.add(fnv1a(words.join(' ')))
  const firstSentence = text.split(/(?<=[.!?])\s|\n/).find((s) => s.trim()) ?? ''
  const paras = text.split(/\n\s*\n/).filter((p) => p.trim())
  return {
    opening: norm(firstSentence).split(' ').slice(0, 30).join(' '),
    sketch: [...shingles].sort((a, b) => a - b).slice(0, SKETCH),
    cta: norm(extra.cta ?? paras.at(-1) ?? '').slice(0, 160),
    hook_type: extra.hook_type ?? null,
    method: extra.method ?? null,
    shape: extra.sections ?? paras.length,
    words: words.length,
  }
}

/** How alike two sketches are, from 0 to 1 (bottom-k estimate of Jaccard). */
export function likeness(a = [], b = []) {
  if (!a.length || !b.length) return 0
  const A = new Set(a), B = new Set(b)
  const union = [...new Set([...a, ...b])].sort((x, y) => x - y).slice(0, SKETCH)
  const both = union.filter((h) => A.has(h) && B.has(h)).length
  return both / union.length
}

const wordJaccard = (x, y) => {
  const A = new Set(String(x).split(' ').filter(Boolean)), B = new Set(String(y).split(' ').filter(Boolean))
  if (!A.size || !B.size) return 0
  let n = 0
  for (const w of A) if (B.has(w)) n++
  return n / (A.size + B.size - n)
}

/** Repeats against earlier pieces: history is the other items' versions, newest
    first, as { code, title, fingerprint }. */
export function originalityIssues(fp, history = []) {
  const issues = []
  let worst = null
  for (const h of history) {
    const sim = likeness(fp.sketch, h.fingerprint?.sketch)
    if (!worst || sim > worst.sim) worst = { sim, h }
  }
  if (worst && worst.sim >= 0.5) issues.push({ code: 'copy', severity: 'block', at: worst.h.code, message: `Mostly the same words as ${worst.h.code} ("${worst.h.title}"). Write it fresh.` })
  else if (worst && worst.sim >= 0.2) issues.push({ code: 'copy', severity: 'warn', at: worst.h.code, message: `Shares a lot of phrasing with ${worst.h.code} ("${worst.h.title}").` })
  const opener = history.find((h) => fp.opening && h.fingerprint?.opening && wordJaccard(fp.opening, h.fingerprint.opening) >= 0.6)
  if (opener) issues.push({ code: 'opening', severity: 'warn', at: opener.code, message: `Opens like ${opener.code} ("${opener.title}").` })
  const recent = history.slice(0, 5)
  const sameCta = recent.filter((h) => fp.cta && h.fingerprint?.cta && wordJaccard(fp.cta, h.fingerprint.cta) >= 0.7)
  if (sameCta.length >= 2) issues.push({ code: 'cta_repeat', severity: 'warn', at: sameCta[0].code, message: `The same call to action as ${sameCta.map((h) => h.code).join(', ')}.` })
  else if (sameCta.length === 1) issues.push({ code: 'cta_repeat', severity: 'note', at: sameCta[0].code, message: `The same call to action as ${sameCta[0].code}.` })
  if (fp.hook_type && recent.filter((h) => h.fingerprint?.hook_type === fp.hook_type).length >= 3) {
    issues.push({ code: 'hook_repeat', severity: 'note', at: fp.hook_type, message: `A "${fp.hook_type}" hook again: three of the last five used it.` })
  }
  if (fp.method && recent.length >= 2 && recent.slice(0, 2).every((h) => h.fingerprint?.method === fp.method)) {
    issues.push({ code: 'method_repeat', severity: 'note', at: fp.method, message: 'The same method as the last two pieces.' })
  }
  return issues
}

/* ---------- all of it ---------- */

const RANK = { block: 0, warn: 1, note: 2 }

/** Every check for one version. `history` must not include this item. */
export function checkVersion({ version, item, rules, sources = [], history = [] }) {
  const text = [version.title, version.structure?.standfirst, version.text, version.first_comment,
    ...(version.structure?.slides ?? []).map((s) => `${s.heading ?? ''}. ${s.body ?? ''}`),
    version.structure?.on_screen?.join?.('\n')].filter(Boolean).join('\n')
  const fp = fingerprint(version, {
    cta: item.brief?.cta?.text, hook_type: version.structure?.hook_type ?? item.brief?.hook_type,
    method: item.brief?.methodology?.id, sections: version.structure?.sections?.length,
  })
  const issues = [
    ...platformIssues(version, item.format, { targetSeconds: item.brief?.seconds ?? 45, platforms: item.platforms ?? [] }),
    ...claimIssues(text, rules, sources),
    ...voiceIssues(text, rules),
    ...(version.platform === 'master' || (item.platforms ?? [])[0] === version.platform ? originalityIssues(fp, history) : []),
  ].sort((a, b) => RANK[a.severity] - RANK[b.severity])
  const count = (s) => issues.filter((i) => i.severity === s).length
  return { issues, fingerprint: fp, blocking: count('block') > 0, summary: { block: count('block'), warn: count('warn'), note: count('note') } }
}
