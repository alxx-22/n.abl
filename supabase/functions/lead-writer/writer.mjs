/* ============================================================
   THE LEAD WRITER: PURE PARTS

   Everything the lead-writer edge function decides without a network:
   which job-board embeds a page carries, which open roles are sales
   roles, who at the company we write to, which Companies House filings
   are a reason to talk now, the evidence pack every model sees, and the
   checks every model's answer must pass. index.ts does the fetching and
   the model calls; scripts/check-lead-writer.mjs tests this file on
   saved responses.

   The rule that runs through all of it: a model may only point at
   evidence it was given, by id. A hook, a trigger or a number that is
   not in the pack is struck in code before anyone reads the email.
   ============================================================ */

/* ---------- job boards a careers page embeds ---------- */

/* The slug is what each board's public API is keyed on. Matched on the
   embed or link a site carries, so "we integrate with Greenhouse" in a
   SaaS company's copy is not their own board. */
const BOARD_PATTERNS = [
  ['greenhouse', /(?:boards|job-boards(?:\.eu)?)\.greenhouse\.io\/(?:embed\/job_board(?:\/js)?\?for=)?([a-z0-9_-]{2,60})/gi],
  ['greenhouse', /greenhouse\.io\/embed\/job_board(?:\/js)?\?for=([a-z0-9_-]{2,60})/gi],
  ['lever', /jobs\.(eu\.)?lever\.co\/([a-z0-9_.-]{2,60})/gi],
  ['ashby', /jobs\.ashbyhq\.com\/([A-Za-z0-9_.%-]{2,60})/gi],
  ['workable', /apply\.workable\.com\/([a-z0-9_-]{2,60})/gi],
  ['smartrecruiters', /(?:careers|jobs)\.smartrecruiters\.com\/([A-Za-z0-9_-]{2,60})/gi],
  ['recruitee', /\/\/([a-z0-9-]{2,60})\.recruitee\.com/gi],
  ['personio', /\/\/([a-z0-9-]{2,60})\.jobs\.personio\.(?:de|com)/gi],
  ['teamtailor', /\/\/([a-z0-9-]{2,60})\.teamtailor\.com/gi],
]
const NOT_A_SLUG = new Set(['embed', 'js', 'v1', 'api', 'www', 'jobs', 'careers', 'job_board', 'apply', 'widget', 'static', 'cdn', 'assets'])

export function jobBoards(html) {
  const out = new Map()
  const text = String(html ?? '')
  for (const [provider, re] of BOARD_PATTERNS) {
    for (const m of text.matchAll(re)) {
      const eu = provider === 'lever' && Boolean(m[1])
      const slug = decodeURIComponent(provider === 'lever' ? m[2] : m[1]).replace(/[.]+$/, '')
      if (!slug || NOT_A_SLUG.has(slug.toLowerCase())) continue
      const key = `${provider}:${slug.toLowerCase()}`
      if (!out.has(key)) out.set(key, { provider, slug, ...(eu ? { region: 'eu' } : {}) })
    }
  }
  return [...out.values()].slice(0, 3)
}

/* The public, keyless endpoint for a board's open roles. Teamtailor has
   none without a key: the board is noted, its roles are not read. */
export function boardApi({ provider, slug, region }) {
  const s = encodeURIComponent(slug)
  switch (provider) {
    case 'greenhouse': return `https://boards-api.greenhouse.io/v1/boards/${s}/jobs`
    case 'lever': return `https://api.${region === 'eu' ? 'eu.' : ''}lever.co/v0/postings/${s}?mode=json`
    case 'ashby': return `https://api.ashbyhq.com/posting-api/job-board/${s}`
    case 'workable': return `https://apply.workable.com/api/v1/widget/accounts/${s}`
    case 'smartrecruiters': return `https://api.smartrecruiters.com/v1/companies/${s}/postings?limit=100`
    case 'recruitee': return `https://${s}.recruitee.com/api/offers/`
    case 'personio': return `https://${s}.jobs.personio.de/xml`
    default: return null
  }
}

const iso = (v) => {
  if (v == null || v === '') return null
  const d = typeof v === 'number' ? new Date(v) : new Date(String(v))
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10)
}
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 140)
/* The models' own sentences (a hook, a reason): kept whole up to a
   length, and cut at a word, never mid-word, with an ellipsis. */
const say = (s, n = 360) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim()
  if (t.length <= n) return t
  return `${t.slice(0, n).replace(/\s+\S*$/, '').replace(/[\s,;:-]+$/, '')}…`
}

/** Each board's answer, as [{ title, posted, location }]. */
export function parseBoard(provider, body) {
  try {
    if (provider === 'personio') {
      const xml = String(body ?? '')
      return [...xml.matchAll(/<position>([\s\S]*?)<\/position>/g)].map((m) => ({
        title: clean((m[1].match(/<name>([\s\S]*?)<\/name>/) ?? [])[1]),
        posted: iso((m[1].match(/<createdAt>([\s\S]*?)<\/createdAt>/) ?? [])[1]),
        location: clean((m[1].match(/<office>([\s\S]*?)<\/office>/) ?? [])[1]),
      })).filter((j) => j.title)
    }
    const j = typeof body === 'string' ? JSON.parse(body) : body
    const rows = {
      greenhouse: () => (j?.jobs ?? []).map((x) => ({ title: x.title, posted: iso(x.first_published ?? x.updated_at), location: x.location?.name })),
      lever: () => (Array.isArray(j) ? j : []).map((x) => ({ title: x.text, posted: iso(x.createdAt), location: x.categories?.location })),
      ashby: () => (j?.jobs ?? []).filter((x) => x.isListed !== false).map((x) => ({ title: x.title, posted: iso(x.publishedAt), location: x.location })),
      workable: () => (j?.jobs ?? []).map((x) => ({ title: x.title, posted: iso(x.published_on ?? x.created_at), location: [x.city, x.country].filter(Boolean).join(', ') })),
      smartrecruiters: () => (j?.content ?? []).map((x) => ({ title: x.name, posted: iso(x.releasedDate), location: [x.location?.city, x.location?.country].filter(Boolean).join(', ') })),
      recruitee: () => (j?.offers ?? []).map((x) => ({ title: x.title, posted: iso(x.published_at ?? x.created_at), location: x.location ?? [x.city, x.country].filter(Boolean).join(', ') })),
    }[provider]
    return rows ? rows().map((x) => ({ title: clean(x.title), posted: x.posted ?? null, location: clean(x.location) })).filter((x) => x.title) : []
  } catch {
    return []
  }
}

/* ---------- which roles are selling roles ---------- */

const ROLE_KINDS = [
  ['leader', /\b(?:head of (?:sales|growth|revenue|business development|partnerships|commercial)|sales director|director of sales|vp,? (?:of )?sales|vice president,? (?:of )?sales|chief revenue officer|cro|commercial director|sales lead|sales manager|sales management|founding (?:ae|account executive|sales))\b/i],
  ['ops', /\b(?:revenue operations|revops|sales operations|sales ops|crm (?:manager|administrator|admin)|salesforce administrator|hubspot administrator|go[- ]to[- ]market operations|gtm operations)\b/i],
  ['sdr', /\b(?:sdr|bdr|sales development|business development (?:rep|representative|executive|associate)|lead generation|appointment setter|outbound (?:rep|specialist)|inside sales)\b/i],
  ['ae', /\b(?:account executive|ae|sales executive|new business (?:manager|executive|sales)|sales consultant|enterprise sales|mid[- ]market sales)\b/i],
  ['bd', /\b(?:business development manager|bdm|business development|partnerships? (?:manager|lead|executive)|channel (?:manager|sales))\b/i],
  ['am', /\b(?:account manager|key account|customer success manager|client services manager)\b/i],
]
/* Titles that contain a selling word but are not selling. */
const NOT_SALES = /\b(?:engineer(?:ing)? manager|software|developer|data (?:scientist|engineer)|marketing (?:designer|executive)|recruiter|talent|hr\b|people partner|accountant|finance|payroll|sales ?force developer)\b/i

export function roleKind(title) {
  const t = String(title ?? '')
  if (!t || NOT_SALES.test(t) && !/\b(?:sales|account executive|sdr|bdr|revenue)\b/i.test(t)) return null
  for (const [kind, re] of ROLE_KINDS) if (re.test(t)) return kind
  return /\bsales\b/i.test(t) ? 'sales' : null
}

/* A job title has a job noun; a menu link ("Talk to sales") does not. */
const JOB_NOUN = /\b(?:manager|management|executive|representative|rep|director|lead|head|ae|sdr|bdr|bdm|consultant|specialist|associate|officer|partner|coordinator|administrator|developer|operations|ops)\b/i
const NOT_A_ROLE = /\b(?:contact|talk to|speak to|book|call us|demo|our|we|you|your|about|meet|login|log in|sign)\b/i

/** Selling roles named on a company's own careers page (not an ATS),
    read by code from its headings, links and list items: titles only,
    never a sentence, so a role counts only if the page names it. */
export function careerRoles(html) {
  const text = (x) => String(x).replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#x27;|&#39;|&rsquo;/g, "'")
    .replace(/&nbsp;|&#160;/g, ' ').replace(/&[a-z]+;|&#\d+;/gi, ' ').replace(/\s+/g, ' ').trim()
  const body = String(html ?? '').replace(/<(script|style|noscript|svg|nav|footer)\b[\s\S]*?<\/\1>/gi, ' ')
  const out = []
  const seen = new Set()
  for (const m of body.matchAll(/<(h[1-6]|a|li|dt|strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const t = text(m[2]).replace(/^[\s·•|:-]+|[\s·•|:-]+$/g, '')
    if (t.length < 3 || t.length > 80 || t.split(' ').length > 10 || /[.?!]\s/.test(t)) continue
    if (!JOB_NOUN.test(t) || NOT_A_ROLE.test(t) || !roleKind(t)) continue
    const k = t.toLowerCase()
    if (seen.has(k)) continue
    seen.add(k)
    out.push({ title: t, board: 'site' })
    if (out.length >= 8) break
  }
  return out
}

/* A role placed outside the UK is not a UK company's trigger: the UK arm
   of an overseas firm lists the parent's jobs. Read from the location
   the board gives; no location, a UK place or plain "remote" is kept. */
const UK_PLACE = /\b(?:uk|u\.k\.|united kingdom|great britain|britain|england|scotland|wales|northern ireland|london|manchester|birmingham|leeds|bristol|edinburgh|glasgow|cardiff|belfast|nottingham|sheffield|liverpool|newcastle|cambridge|oxford|reading|leicester|brighton|southampton|milton keynes|emea|europe)\b/i
const ABROAD = /\b(?:usa|u\.s\.a?\.?|united states|us|canada|canadian|montr[eé]al|toronto|vancouver|ottawa|quebec|new york|nyc|san francisco|california|texas|boston|chicago|austin|seattle|denver|atlanta|miami|australia|sydney|melbourne|new zealand|india|bangalore|bengaluru|pune|hyderabad|singapore|germany|berlin|munich|france|paris|spain|madrid|barcelona|netherlands|amsterdam|poland|warsaw|portugal|lisbon|brazil|mexico|philippines|south africa|cape town|israel|tel aviv|dubai|uae|japan|tokyo)\b/i
export function inUk(location) {
  const l = String(location ?? '').trim()
  if (!l) return true
  if (UK_PLACE.test(l)) return true
  return !ABROAD.test(l)
}

/** Open selling roles, newest first, each with how old it is. The same
    title from two places (their board and a job site) is one role. */
export function salesRoles(jobs, { today = new Date() } = {}) {
  const now = new Date(today).getTime()
  const seen = new Set()
  return (Array.isArray(jobs) ? jobs : [])
    .filter((j) => { const k = String(j?.title ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); if (!k || seen.has(k)) return false; seen.add(k); return true })
    .map((j) => ({ ...j, kind: roleKind(j.title) }))
    .filter((j) => j.kind && inUk(j.location))
    .map((j) => ({ ...j, days: j.posted ? Math.max(0, Math.round((now - new Date(j.posted).getTime()) / 864e5)) : null }))
    .sort((a, b) => (a.days ?? 9999) - (b.days ?? 9999))
    .slice(0, 8)
}

/* ---------- Companies House: who we write to, and why now ---------- */

const titleCase = (s) => String(s ?? '').toLowerCase().replace(/(^|[\s'-])([a-z])/g, (_, a, b) => a + b.toUpperCase())

/** "SMITH, Jane Anne" -> "Jane". Null when the name is not a person's. */
export function firstName(chName) {
  const m = String(chName ?? '').match(/^[^,]+,\s*([A-Za-z][A-Za-z'-]+)/)
  return m ? titleCase(m[1]) : null
}

const DECIDES = /\b(?:chief executive|ceo|founder|co-?founder|managing director|md|owner|chairman|president)\b/i
const SELLS = /\b(?:sales|revenue|commercial|business development|growth)\b/i

/** The person we write to: a serving director, the founder or chief
    executive where the register says so, otherwise the longest-serving.
    The model never sees the name; it writes {first_name}. */
const UK_HOME = /\b(?:uk|united kingdom|great britain|britain|england|scotland|wales|northern ireland)\b/i

export function pickRecipient(officers) {
  const live = (Array.isArray(officers) ? officers : [])
    .filter((o) => !o?.resigned_on && /director/.test(String(o?.officer_role ?? '')) && !/corporate/.test(String(o?.officer_role ?? '')))
    .filter((o) => firstName(o.name))
  if (!live.length) return null
  const byAge = [...live].sort((a, b) => String(a.appointed_on ?? '9999').localeCompare(String(b.appointed_on ?? '9999')))
  const lead = byAge.find((o) => DECIDES.test(o.occupation ?? '')) ?? byAge.find((o) => SELLS.test(o.occupation ?? '')) ?? byAge[0]
  return {
    first_name: firstName(lead.name),
    full_name: titleCase(String(lead.name).split(',').reverse().join(' ').trim()),
    occupation: lead.occupation ? titleCase(lead.occupation) : null,
    appointed_on: lead.appointed_on ?? null,
    why: DECIDES.test(lead.occupation ?? '') ? 'the register gives their occupation as running the company'
      : SELLS.test(lead.occupation ?? '') ? 'the director whose occupation is selling'
        : 'the longest-serving director',
    directors: live.length,
    lives: lead.country_of_residence ?? null,
    abroad: live.every((o) => o.country_of_residence && !UK_HOME.test(o.country_of_residence)),
  }
}

const daysAgo = (date, today) => Math.round((new Date(today).getTime() - new Date(date).getTime()) / 864e5)

/** Directors appointed recently: a timing note. Names are not passed on. */
export function newDirectors(officers, { today = new Date(), days = 120 } = {}) {
  return (Array.isArray(officers) ? officers : [])
    .filter((o) => !o?.resigned_on && o?.appointed_on && daysAgo(o.appointed_on, today) <= days && daysAgo(o.appointed_on, today) >= 0)
    .map((o) => ({ appointed_on: o.appointed_on, occupation: o.occupation ? titleCase(o.occupation) : null, sells: SELLS.test(o.occupation ?? '') }))
}

/** Share allotments (SH01) filed recently: new money, usually. The
    nominal capital is not what was raised, so no amount is passed on. */
export function allotments(filings, { today = new Date(), days = 365 } = {}) {
  return (Array.isArray(filings) ? filings : [])
    .filter((f) => /^SH01$/i.test(String(f?.type ?? '')) && f?.date && daysAgo(f.date, today) <= days && daysAgo(f.date, today) >= 0)
    .map((f) => ({ date: f.date, allotted_on: f?.description_values?.date ?? null }))
    .slice(0, 4)
}

/* ---------- the evidence pack ---------- */

const ATS = new Set(['greenhouse', 'lever', 'ashby', 'workable', 'smartrecruiters', 'recruitee', 'personio', 'teamtailor'])
const REGISTER_KEPT = new Set(['r_activity', 'r_age', 'r_directors', 'r_accounts', 'r_parent'])

/** One numbered list of everything known about the company, the only
    thing any model may cite. f = research facts, s = agreed signals,
    j = open selling roles, c = Companies House. */
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
/** How long, the way a person would say it, so an email can say "three
    weeks" and the linter can find it in the evidence. */
export function ageWords(days) {
  const d = Math.max(0, Math.round(Number(days) || 0))
  if (d <= 1) return 'a day or less'
  if (d < 10) return `${WORDS[d]} days`
  if (d < 49) { const w = Math.round(d / 7); return w === 1 ? 'about a week' : `about ${WORDS[w] ?? w} weeks` }
  const m = Math.round(d / 30.4)
  return m === 1 ? 'about a month' : `about ${WORDS[m] ?? m} months`
}

export function evidencePack({ state = {}, roles = [], boards = [], newDirs = [], shares = [], recipient = null, employees = null, accounts = null }) {
  const items = []
  for (const f of state.facts ?? []) {
    items.push({ id: f.id, kind: f.source === 'page' ? 'their website' : f.source === 'measured' ? 'measured on their website' : 'company register',
      text: clean(f.fact), ...(f.quote ? { quote: String(f.quote).slice(0, 240) } : {}) })
  }
  /* What code measured on their site (the tools in its code, how buyers
     reach sales) and the register lines a sales manager would use. */
  for (const m of state.measured ?? []) {
    if (m?.key && m?.text) items.push({ id: m.key, kind: 'measured on their website by code', text: clean(m.text) })
  }
  for (const r of state.register ?? []) {
    if (REGISTER_KEPT.has(r?.key) && r?.text) items.push({ id: r.key, kind: 'company register', text: clean(r.text) })
  }
  for (const s of state.signals ?? []) {
    items.push({ id: s.id, kind: s.caution ? 'caution' : 'signal agreed by the research agents', text: clean(s.signal), strength: s.strength })
  }
  roles.forEach((r, i) => items.push({ id: `j${i + 1}`, kind: r.board === 'site' ? 'open role on their own careers page' : !r.board || ATS.has(r.board) ? 'open role on their own jobs board' : `job advert on ${r.board}`,
    text: `"${r.title}"${r.location ? ` (${r.location})` : ''}${r.days != null ? `, posted ${r.days} days ago (${ageWords(r.days)})` : ', posting date not given'}`,
    quote: r.title, ...(r.posted ? { date: r.posted } : {}) }))
  if (boards.length && !roles.length) {
    items.push({ id: 'j0', kind: 'their jobs board', text: `They run a ${boards.map((b) => b.provider).join(' and ')} jobs board; no selling role is open on it` })
  }
  newDirs.forEach((d, i) => items.push({ id: `c${i + 1}`, kind: 'company register', date: d.appointed_on,
    text: `A director was appointed on ${d.appointed_on}${d.occupation ? ` (occupation: ${d.occupation})` : ''}` }))
  shares.forEach((s, i) => items.push({ id: `c${newDirs.length + i + 1}`, kind: 'company register', date: s.date,
    text: `New shares were allotted${s.allotted_on ? ` on ${s.allotted_on}` : ''} (form SH01 filed ${s.date})` }))
  if (employees != null) items.push({ id: 'c0', kind: 'company register', text: `${employees} employees on average in the last filed accounts (directors included)` })
  else if (accounts) items.push({ id: 'c0', kind: 'company register', text: `Last accounts filed as: ${accounts}` })
  if (recipient) {
    items.push({ id: 'r1', kind: 'who we would write to', text: `A serving director${recipient.occupation ? ` (occupation: ${recipient.occupation})` : ''}, appointed ${recipient.appointed_on ?? 'on an unknown date'}${recipient.lives ? `, living in ${recipient.lives}` : ''}; chosen as ${recipient.why}; ${recipient.directors} serving director(s) in all${recipient.abroad ? '; every serving director lives outside the UK, so this is probably the UK arm of an overseas company' : ''}` })
  }
  return items
}

export function packText(items) {
  return items.map((e) => `${e.id} [${e.kind}${e.date ? `, ${e.date}` : ''}] ${e.text}${e.quote && !e.text.includes(e.quote) ? `\n    their words: "${e.quote}"` : ''}`).join('\n')
}

/* ---------- a rules-only qualification, to compare with the models' ---------- */

/** Method B: what code alone can say about fit, intent and access. */
export function ruleScore({ employees = null, accounts = null, roles = [], newDirs = [], shares = [], recipient = null, agentScore = null, cautions = [] }) {
  const parts = []
  let fit = 0, intent = 0, access = 0
  if (employees != null) {
    if (employees >= 5 && employees <= 150) { fit += 40; parts.push(`${employees} filed employees: in the band`) }
    else if (employees > 150 && employees <= 250) { fit += 25; parts.push(`${employees} filed employees: large for us`) }
    /* Under 5 is fine (11 December 2026): the founder is the seller. */
    else if (employees >= 1) { fit += 30; parts.push(`${employees} filed employees: small, the founder probably sells`) }
    else parts.push('no filed employees: nobody on the payroll')
  } else if (/micro/i.test(accounts ?? '')) { fit += 10; parts.push('micro-entity accounts: size unknown, small') }
  else if (accounts) { fit += 25; parts.push(`${accounts} accounts: a real company`) }
  if (agentScore != null) { fit += Math.round(Math.min(agentScore, 100) * 0.6); parts.push(`agents agreed ${agentScore}`) }
  if (cautions.length) { fit = Math.min(fit, 35); parts.push(`caution: ${cautions[0]}`) }

  const fresh = roles.filter((r) => r.days != null && r.days <= 45)
  if (fresh.length) { intent += 60; parts.push(`${fresh.length} selling role(s) posted in the last 45 days`) }
  else if (roles.length) { intent += 35; parts.push(`${roles.length} selling role(s) open`) }
  if (roles.some((r) => r.kind === 'leader' || r.kind === 'ops')) { intent += 15; parts.push('hiring a sales leader or sales ops') }
  if (shares.length) { intent += 30; parts.push(`shares allotted ${shares[0].date}`) }
  if (newDirs.length) { intent += newDirs.some((d) => d.sells) ? 25 : 10; parts.push('a new director') }

  let stop = null
  if (recipient?.abroad) { stop = 'every serving director lives outside the UK: probably the UK arm of an overseas company, where the buyer is not'; fit = Math.min(fit, 35); parts.push(stop) }
  if (recipient) { access += 60; parts.push(`a director to write to (${recipient.why})`) }
  access += 20 // a UK limited company, so a corporate subscriber

  const clamp = (n) => Math.max(0, Math.min(100, n))
  fit = clamp(fit); intent = clamp(intent); access = clamp(access)
  const priority = fit < 30 ? 'DQ' : fit >= 55 && intent >= 50 && access >= 60 ? 'P1' : fit >= 40 && access >= 60 ? 'P2' : 'P3'
  return { fit, intent, access, priority, parts, ...(stop ? { stop } : {}) }
}

/* ---------- checking what the models say ---------- */

const PRIORITIES = ['P1', 'P2', 'P3', 'DQ']
const RATINGS = ['strong', 'partial', 'miss', 'unknown']

/** The qualifier's answer, with anything citing evidence it was not given struck. */
export function validateQualify(raw, pack) {
  const ids = new Set(pack.map((e) => e.id))
  const problems = []
  const q = raw && typeof raw === 'object' ? raw : {}
  const rate = (x) => (RATINGS.includes(String(x?.rating ?? '').toLowerCase()) ? String(x.rating).toLowerCase() : 'unknown')
  const cite = (list) => (Array.isArray(list) ? list : []).map(String).filter((id) => ids.has(id))
  const table = (obj, keys) => Object.fromEntries(keys.map((k) => [k, { rating: rate(obj?.[k]), evidence: cite(obj?.[k]?.evidence), note: say(obj?.[k]?.note, 240) }]))

  const fit = table(q.fit, ['sells_to_businesses', 'people_selling', 'size', 'decision_maker'])
  const intent = table(q.intent, ['trigger', 'timing'])
  let priority = PRIORITIES.includes(String(q.priority ?? '').toUpperCase()) ? String(q.priority).toUpperCase() : null
  if (!priority) { problems.push('no priority'); priority = 'P3' }

  const hooks = (Array.isArray(q.hooks) ? q.hooks : []).map((h, i) => ({
    id: `h${i + 1}`,
    observation: say(h?.observation),
    evidence: cite(h?.evidence),
    problem: say(h?.problem),
    strength: Math.max(1, Math.min(5, Number(h?.strength) || 1)),
  }))
  const kept = hooks.filter((h) => h.observation && h.evidence.length)
  if (hooks.length > kept.length) problems.push(`${hooks.length - kept.length} hook(s) cited no evidence we hold and were struck`)

  const disq = (Array.isArray(q.disqualifiers) ? q.disqualifiers : []).map(clean).filter(Boolean)
  if (disq.length && priority !== 'DQ') problems.push('names a disqualifier but did not disqualify')
  if (priority !== 'DQ' && priority !== 'P3' && !kept.length) {
    problems.push('no hook we can stand behind, so it cannot be written to yet')
    priority = 'P3'
  }

  return {
    priority, fit, intent, hooks: kept.sort((a, b) => b.strength - a.strength).slice(0, 3), disqualifiers: disq,
    why_now: say(q.why_now), reason: say(q.reason), angle: say(q.angle), product: clean(q.product),
    risk: say(q.risk), problems,
  }
}

const CRITERIA = ['specific', 'relevant', 'human', 'brief', 'easy_reply', 'true']

/** The sales manager's marks: each 1 to 5, the edits, and the verdict. */
export function validateCritique(raw) {
  const c = raw && typeof raw === 'object' ? raw : {}
  const scores = Object.fromEntries(CRITERIA.map((k) => [k, Math.max(1, Math.min(5, Math.round(Number(c?.scores?.[k]) || 1)))]))
  const total = Object.values(scores).reduce((a, b) => a + b, 0)
  let verdict = ['send', 'revise', 'drop'].includes(c.verdict) ? c.verdict : 'revise'
  /* A draft that fails on truth or on being about them is never "send",
     whatever the overall impression. */
  if (verdict === 'send' && (scores.true < 4 || scores.specific < 4)) verdict = 'revise'
  return {
    scores, total, verdict,
    first_read: clean(c.first_read),
    edits: (Array.isArray(c.edits) ? c.edits : []).map(clean).filter(Boolean).slice(0, 6),
    spam_risk: clean(c.spam_risk),
  }
}

/** The priority the lead goes forward with. The qualifier (a model) sets
    it; P1 also needs the rule score (code, from filed facts and measured
    signals) to see a trigger, so one method's mistake cannot make a lead
    urgent on its own. On 9 December the qualifier read a director
    appointed in 2025 as "this year" and called Data Connect P1; the rule
    had no trigger for it. A capped lead is still written to, as P2. */
export function settlePriority(qualified, rule) {
  const q = String(qualified ?? '').toUpperCase()
  if (rule?.stop && (q === 'P1' || q === 'P2')) {
    return { priority: 'P3', note: `the qualifier said ${q}; held at P3 because ${rule.stop}` }
  }
  if (q === 'P1' && rule?.priority !== 'P1') {
    return { priority: 'P2', note: `the qualifier said P1; held at P2 because the rule score found no measured trigger (${rule?.priority ?? 'no rule score'})` }
  }
  return { priority: q || 'P3', note: null }
}

/** Which hook the next draft is written on: the first, unless the critic
    has dropped drafts, each of which moves us one hook down the list. */
export function hookIndex(drafts = []) {
  return drafts.filter((d) => d?.critique?.verdict === 'drop').length
}

/** What happens after a critique. A dropped hook is not a dropped lead
    while a stronger-than-nothing hook is left: we write again on the next
    one. Otherwise the first critique can send it back once for a rewrite,
    and the second decides. */
export function afterCritique({ stage, verdict, clean, hooks = [], drafts = [], minStrength = 3 }) {
  if (verdict === 'drop') {
    const next = hooks[hookIndex(drafts)]
    if (next && Number(next.strength ?? 0) >= minStrength && drafts.length < 4) return { stage: 'write', status: 'working' }
    return { stage: 'done', status: 'dropped' }
  }
  if (stage === 'critic' && (verdict === 'revise' || !clean)) return { stage: 'revise', status: 'working' }
  return { stage: 'done', status: verdict === 'send' && clean ? 'ready' : 'needs_edit' }
}

/** The lines a reader would notice repeating across Alex's emails: the
    subject, the opening sentence and the closing question. The writer is
    shown them so a batch never settles into one template. */
export function usedLines(emails = []) {
  const out = { subjects: [], openers: [], questions: [] }
  for (const e of emails) {
    const subject = String(e?.subject ?? '').trim()
    const body = String(e?.body ?? '').replace(/^\s*hi\s+\{?first_name\}?\s*,?\s*/i, '').trim()
    const sentences = body.split(/(?<=[.?!])\s+|\n+/).map((x) => x.trim()).filter(Boolean)
    if (subject) out.subjects.push(subject)
    if (sentences[0]) out.openers.push(sentences[0])
    const q = [...sentences].reverse().find((x) => x.endsWith('?'))
    if (q) out.questions.push(q)
  }
  return out
}

/* Three shapes of first email, given out by the lead's id so a batch
   never settles into one template, and so replies can later be counted
   per shape. On 9 December all ten emails had the same three lines: a
   claim about their trade with "usually" in it, "I'd guess" the work,
   "is that still done by hand?". Each shape also says in one line what
   Alex does, which none of those ten did: the critic's first read kept
   asking "what's the pitch?". */
export const SHAPES = {
  detail_question: 'DETAIL, QUESTION, WHY YOU ASK. One fact of theirs only someone who looked would know, said plainly. Then the question: who does the work behind it, or how. Then one or two short sentences on why you ask: who Alex is, and the one job he would take off them, in plain words about their week.',
  question_first: 'QUESTION FIRST. Open with the question itself, built around one detail of theirs, so it could only go to them. Then one or two short sentences on why you ask: who Alex is, and the one job he would take off them, in plain words about their week.',
  detail_offer: 'DETAIL, GUESS, OFFER. One fact of theirs. One honest guess at the work it makes, said as a guess in your own words (not "I\'d guess" or "I\'d imagine" if Alex\'s recent emails use them). Who Alex is and the one thing he would take off them, in a sentence or two. Then a question that is easy to say no to.',
}
const SHAPE_KEYS = Object.keys(SHAPES)

export function pickShape(id) {
  let h = 0
  for (const ch of String(id ?? '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return SHAPE_KEYS[h % SHAPE_KEYS.length]
}

/* The crutches a batch slides into. One email using one is fine; the
   same crutch in this email and in two or more of Alex's last eight is
   the template showing through. */
const CRUTCHES = ["i'd guess", "i'd imagine", 'by hand', 'at your end', 'a fair bit', 'a fair chunk', 'right now', 'at the moment',
  'on top of', 'the bit that', 'usually', 'typically', 'tends to']
const plain = (s) => String(s ?? '').toLowerCase().replace(/[‘’]/g, "'")

export function repeatsRecent(body, others = [], { min = 2 } = {}) {
  const mine = plain(body)
  const theirs = others.map((o) => plain(o?.body))
  const problems = []
  for (const c of CRUTCHES) {
    const re = new RegExp(`(?:^|[^a-z'])${c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z])`)
    if (!re.test(mine)) continue
    const n = theirs.filter((t) => re.test(t)).length
    if (n >= min) problems.push(`reuses "${c}", which ${n} of Alex's last ${theirs.length} emails also use: the batch reads as one template`)
  }
  return problems
}

const SERVICE_NAMES = { automation:'back-office agent', software: 'agentic CRM', ai: 'sales co-pilot or document AI', data: 'reporting', web: 'fast replies to new inbound leads' }

/** The research agents' verdict per service, as the triage reads it. */
export function serviceLines(services = [], overall = null) {
  const rows = (Array.isArray(services) ? services : []).map((s) => {
    const name = SERVICE_NAMES[s?.service] ? `${s.service} (${SERVICE_NAMES[s.service]})` : String(s?.service ?? 'unknown')
    const score = s?.score == null ? 'no agreement' : `${s.score}${s.status ? `, ${s.status}` : ''}`
    const ask = s?.score != null && s?.confirm_question ? ` They would ask: "${clean(s.confirm_question)}"` : ''
    return `- ${name}: ${score}.${ask}`
  })
  return [`THE RESEARCH AGENTS' SCORES PER SERVICE (overall ${overall ?? 'none'}):`, ...(rows.length ? rows : ['- none'])].join('\n')
}

/** Who Alex is, for the brief. Every email says it once: two years at
    HPE building AI tools for its sales teams, now doing the same for
    smaller firms. No HPE figures in a first email, at any size. To a
    small firm the HPE part stays a passing clause, so it does not read
    as a different world. */
export function proofLine(employees) {
  const n = Number(employees)
  const small = employees == null || !(n >= 20)
  return `WHO ALEX IS: say once, in your own words, that he spent two years at HPE building AI for its enterprise sales teams before going out on his own to do it for smaller firms; no HPE figures. Say the job he would take off them in a sentence of its own, never hung off the line about him after a colon. ${small
    ? `${employees == null ? 'Their size is unknown' : `They file ${employees} staff`}: keep HPE to one short sentence and put the weight on the job.`
    : 'Keep HPE to one short sentence, then the job.'}`
}

/* ---------- names and slots ---------- */

/** "ACME SOFTWARE LTD" -> "Acme Software". What people call their own company. */
export function shortName(name) {
  let s = String(name ?? '').replace(/\s*\((?:uk|gb|england|scotland|wales)\)\s*$/i, '')
    .replace(/[,.]?\s+(?:limited|ltd\.?|plc|llp|l\.l\.p\.|uk ltd|\(uk\) ltd)\s*$/i, '').trim()
  if (s === s.toUpperCase()) s = titleCase(s).replace(/\b(Uk|Ai|It|Crm|Hr|Saas|B2b)\b/g, (w) => w.toUpperCase())
  return s
}

export function fillEmail(body, { first_name }) {
  return String(body ?? '').split('{first_name}').join(first_name || 'there')
}

/** The email as Alex sends it: body, sign-off, the notice and the opt-out. */
export function withFooter(body) {
  return `${String(body ?? '').trim()}\n\n--\nAlex\nn.abl, AI for B2B sales teams\nHow we found you and what we keep: nabl.agency/privacy\nIf this isn't relevant, say so and I won't email again.`
}
