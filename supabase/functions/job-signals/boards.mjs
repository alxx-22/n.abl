/* ============================================================
   JOB SIGNALS: PURE PARTS

   UK companies hiring sellers, from job-board APIs. A company with an
   SDR, account executive or head of sales advert open is spending money
   on pipeline now: the strongest reason to talk the plan names (B2).

   Each board is an API with a key the founder adds as a Supabase secret.
   Until its key is set, a board does nothing. Nothing here scrapes a
   page: Indeed, Glassdoor and LinkedIn have no public jobs API, so their
   listings come through SerpApi's Google Jobs results (one key), and
   LinkedIn's own pages only through the module on Alex's PC
   (scripts/linkedin/), which uploads what it saw.

   The employer an advert names is matched to Companies House by exact
   name only. Anything ambiguous is skipped, never guessed.
   index.ts does the fetching; scripts/check-job-signals.mjs tests this
   file on saved responses.
   ============================================================ */

import { roleKind } from '../lead-writer/writer.mjs'

/* What we search for: the titles of people a company hires when it is
   building a sales team. One query per call, rotated. */
export const QUERIES = [
  'sales development representative',
  'business development representative',
  'account executive saas',
  'founding account executive',
  'head of sales',
  'sales director',
  'business development manager it services',
  'revenue operations',
  'recruitment business development manager',
  'agency new business manager',
]

const enc = encodeURIComponent

/* Each board: the secrets it needs, the request for one query, and its
   answer as [{ id, employer, title, location, posted, url, agency }].
   `agency` is true when the advert is a recruiter's for an unnamed
   client: the employer named is not the company hiring. */
export const BOARDS = {
  reed: {
    label: 'Reed',
    secrets: ['REED_API_KEY'],
    terms: 'reed.co.uk/developers: free jobseeker API key, sent by email',
    request: (q, { REED_API_KEY }, page = 0) => ({
      url: `https://www.reed.co.uk/api/1.0/search?keywords=${enc(q)}&resultsToTake=100&resultsToSkip=${page * 100}`,
      headers: { authorization: `Basic ${btoa(`${REED_API_KEY}:`)}` },
    }),
    parse: (j) => (j?.results ?? []).map((x) => ({
      id: String(x.jobId ?? ''), employer: x.employerName, title: x.jobTitle, location: x.locationName,
      posted: ukDate(x.date), url: x.jobUrl ?? null,
      agency: /\bour client\b|\bon behalf of\b/i.test(x.jobDescription ?? ''),
    })),
  },
  adzuna: {
    label: 'Adzuna',
    secrets: ['ADZUNA_APP_ID', 'ADZUNA_APP_KEY'],
    terms: 'developer.adzuna.com: free app id and key; credit Adzuna where results are shown',
    request: (q, { ADZUNA_APP_ID, ADZUNA_APP_KEY }, page = 0) => ({
      url: `https://api.adzuna.com/v1/api/jobs/gb/search/${page + 1}?app_id=${enc(ADZUNA_APP_ID)}&app_key=${enc(ADZUNA_APP_KEY)}&results_per_page=50&what_phrase=${enc(q)}&max_days_old=45&content-type=application/json`,
      headers: {},
    }),
    parse: (j) => (j?.results ?? []).map((x) => ({
      id: String(x.id ?? ''), employer: x.company?.display_name, title: x.title, location: x.location?.display_name,
      posted: iso(x.created), url: x.redirect_url ?? null,
      agency: /\bour client\b|\bon behalf of\b/i.test(x.description ?? ''),
    })),
  },
  jooble: {
    label: 'Jooble',
    secrets: ['JOOBLE_API_KEY'],
    terms: 'jooble.org/api/about: free key on request',
    request: (q, { JOOBLE_API_KEY }, page = 0) => ({
      url: `https://jooble.org/api/${enc(JOOBLE_API_KEY)}`,
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ keywords: q, location: 'United Kingdom', page: String(page + 1) }),
    }),
    parse: (j) => (j?.jobs ?? []).map((x) => ({
      id: String(x.id ?? ''), employer: x.company, title: x.title, location: x.location,
      posted: iso(x.updated), url: x.link ?? null,
      agency: /\bour client\b|\bon behalf of\b/i.test(x.snippet ?? ''),
    })),
  },
  careerjet: {
    label: 'Careerjet',
    secrets: ['CAREERJET_AFFID'],
    terms: 'careerjet.co.uk/partners/api: free affiliate id; their terms ask for the user\'s IP and agent, so we send ours',
    request: (q, { CAREERJET_AFFID }, page = 0) => ({
      url: `https://public.api.careerjet.net/search?locale_code=en_GB&keywords=${enc(q)}&location=${enc('United Kingdom')}&pagesize=99&page=${page + 1}&affid=${enc(CAREERJET_AFFID)}&user_ip=127.0.0.1&user_agent=${enc('n.abl-research/1.0')}`,
      headers: {},
    }),
    parse: (j) => (j?.jobs ?? []).map((x) => ({
      id: String(x.url ?? ''), employer: x.company, title: x.title, location: x.locations,
      posted: iso(x.date), url: x.url ?? null,
      agency: /\bour client\b|\bon behalf of\b/i.test(x.description ?? ''),
    })),
  },
  serpapi: {
    label: 'Google Jobs via SerpApi (Indeed, Glassdoor, LinkedIn and others)',
    secrets: ['SERPAPI_API_KEY'],
    terms: 'serpapi.com: the free plan is 100 searches a month, so it runs a few times a day at most',
    request: (q, { SERPAPI_API_KEY }) => ({
      url: `https://serpapi.com/search.json?engine=google_jobs&q=${enc(q)}&location=${enc('United Kingdom')}&gl=uk&hl=en&api_key=${enc(SERPAPI_API_KEY)}`,
      headers: {},
    }),
    parse: (j) => (j?.jobs_results ?? []).map((x) => ({
      id: String(x.job_id ?? '').slice(0, 200), employer: x.company_name, title: x.title, location: x.location,
      posted: relativeDate(x.detected_extensions?.posted_at), url: x.share_link ?? null,
      via: x.via ?? null,
      agency: /\bour client\b|\bon behalf of\b/i.test(x.description ?? ''),
    })),
  },
}

/** The boards whose secrets are all set, with their keys. */
export function boardsReady(env) {
  return Object.entries(BOARDS)
    .map(([name, b]) => ({ name, board: b, keys: Object.fromEntries(b.secrets.map((s) => [s, String(env(s) ?? '').trim()])) }))
    .filter((x) => Object.values(x.keys).every(Boolean))
}

/* ---------- dates ---------- */

function iso(v) {
  if (!v) return null
  const d = new Date(String(v))
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10)
}
/* Reed gives "dd/mm/yyyy". */
function ukDate(v) {
  const m = String(v ?? '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  return m ? `${m[3]}-${m[2]}-${m[1]}` : iso(v)
}
/* Google Jobs gives "3 days ago". Resolved against today. */
export function relativeDate(v, today = new Date()) {
  const m = String(v ?? '').match(/(\d+)\s*(hour|day|week|month)s?\s*ago/i)
  if (!m) return null
  const n = Number(m[1]) * { hour: 0, day: 1, week: 7, month: 30 }[m[2].toLowerCase()]
  return new Date(new Date(today).getTime() - n * 864e5).toISOString().slice(0, 10)
}

/* ---------- which adverts count ---------- */

const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()

/** Adverts worth keeping: a selling role, a named employer that is not a
    recruiter advertising for a client, in the UK. */
export function keep(jobs) {
  return (Array.isArray(jobs) ? jobs : [])
    .map((j) => ({ ...j, employer: clean(j.employer).slice(0, 160), title: clean(j.title).slice(0, 160), location: clean(j.location).slice(0, 120) }))
    .filter((j) => j.employer && j.title && j.id)
    .filter((j) => !j.agency)
    .filter((j) => !/^(?:confidential|anonymous|private|undisclosed|recruiter|hiring company)\b/i.test(j.employer))
    .map((j) => ({ ...j, kind: roleKind(j.title) }))
    .filter((j) => j.kind)
}

/* ---------- matching an employer to Companies House ---------- */

/** The name both sides are compared on: case, punctuation, "&"/"and",
    and the legal suffix ignored. "Acme Analytics Ltd." = "ACME ANALYTICS LIMITED". */
export function nameKey(name) {
  return String(name ?? '').toUpperCase()
    .replace(/&/g, ' AND ')
    .replace(/[’'`]/g, '')
    .replace(/[^A-Z0-9]+/g, ' ')
    .replace(/\b(?:THE)\b/g, ' ')
    .replace(/\s+(?:LIMITED|LTD|PLC|LLP|L L P|UK|U K|GB|GROUP|HOLDINGS|CO|COMPANY)(?=\s|$)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const LIVE_TYPES = new Set(['ltd', 'private-limited-guarant-nsc', 'private-limited-guarant-nsc-limited-exemption', 'llp', 'plc', 'private-unlimited'])

/** Companies House search results for an employer's name: the one live
    company whose name matches exactly, or why there is none. */
export function matchCompany(employer, items) {
  const key = nameKey(employer)
  if (!key || key.length < 3) return { match: null, why: 'name too short to match' }
  const same = (Array.isArray(items) ? items : []).filter((it) => nameKey(it?.title) === key)
  const live = same.filter((it) => it.company_status === 'active' && LIVE_TYPES.has(it.company_type))
  if (live.length === 1) {
    const it = live[0]
    return { match: { company_number: it.company_number, company_name: it.title, company_type: it.company_type,
      incorporated_on: it.date_of_creation ?? null, town: it.address?.locality ?? null, postcode: it.address?.postal_code ?? null,
      address: it.address_snippet ?? null }, why: 'one live company of exactly that name' }
  }
  if (live.length > 1) return { match: null, why: `${live.length} live companies share that name` }
  if (same.length) return { match: null, why: 'the company of that name is not live' }
  return { match: null, why: 'no company of exactly that name' }
}

/** One row per employer, its roles together, newest first. */
export function byEmployer(jobs) {
  const out = new Map()
  for (const j of jobs) {
    const k = nameKey(j.employer)
    if (!k) continue
    const e = out.get(k) ?? { key: k, employer: j.employer, roles: [] }
    if (!e.roles.some((r) => nameKey(r.title) === nameKey(j.title))) e.roles.push(j)
    out.set(k, e)
  }
  for (const e of out.values()) e.roles.sort((a, b) => String(b.posted ?? '').localeCompare(String(a.posted ?? '')))
  return [...out.values()]
}
