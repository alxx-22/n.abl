/* ============================================================
   Mock Supabase for UI end-to-end tests.

   Intercepts the REST, Auth and Storage endpoints at the network
   layer so the real supabase-js client runs unmodified — it signs
   in, stores its own session and issues real queries. That is far
   more faithful than hand-forging a session into localStorage,
   which silently breaks whenever the client's storage format moves.
   ============================================================ */

/* The CRM's own reading of a profile address: the stand-in gate has to match
   addresses exactly as the CRM and the database do. */
import { linkedinProfile } from '../src/lib/linkedin.js'
import { contentFixtures, contentInsertDefaults, contentRpc, contentEngine, contentConnect, contentView, contentReadRefusal, contentWriteRefusal, contentUpdate } from './mock-content.mjs'

export function makeDb() {
  return {
    ...contentFixtures(),
    clients: [
      { id: 'c1', business_name: 'Acme Corp', contact_name: 'Wile E. Coyote',
        contact_email: 'wile@acme.example', access_key: 'ACME-DEMO-2026',
        created_at: '2026-05-30T22:16:12Z' },
    ],
    quotes: [
      { id: 'q1', client_id: 'c1', reference: 'Q-2026-001', title: 'Reporting automation build',
        amount: 8400, status: 'sent', valid_until: '2026-12-12', pdf_url: 'c1/1700-quote.pdf',
        created_at: '2026-06-01T09:00:00Z' },
    ],
    projects: [
      { id: 'p1', client_id: 'c1', title: 'Weekly reporting pack',
        description: 'Replacing the Monday morning manual pack with a scheduled flow.',
        status: 'active', progress_percent: 65, next_milestone: 'UAT with ops team',
        next_milestone_date: '2026-09-02' },
    ],
    meetings: [
      { id: 'm1', client_id: 'c1', title: 'Kickoff call', datetime: '2026-12-01T10:00:00Z',
        location: 'Microsoft Teams', join_url: 'https://teams.example/x', status: 'scheduled' },
      { id: 'm2', client_id: 'c1', title: 'Discovery session', datetime: '2026-02-10T14:30:00Z',
        location: 'In person — Leeds', join_url: 'https://teams.example/y', status: 'completed' },
    ],
    documents: [
      { id: 'd1', client_id: 'c1', title: 'Signed service agreement', document_type: 'contract',
        uploaded_at: '2026-05-31T10:00:00Z', file_url: 'c1/1700-agreement.pdf' },
    ],
    // One seeded lead. Without it the CRM renders an empty pipeline and
    // every assertion here could only ever check that stage names appear as
    // text — nothing that happens *to* a lead was reachable.
    sales_leads: [{
      id: 'lead-1',
      company: 'Wayne Logistics',
      website: 'waynelogistics.example',
      industry: 'Logistics',
      location: 'Nottingham',
      estimated_size: '11-50',
      business_type: 'Operations-led',
      lead_score: 72,
      status: 'Meeting Scheduled',
      owner_name: 'Alex',
      notes: 'Books deliveries by phone and rekeys them into a spreadsheet.',
      signals: 'Hiring an operations assistant.',
      created_at: '2026-08-01T09:00:00.000Z',
      updated_at: '2026-08-10T09:00:00.000Z',
      /* Deliberately half-answered: a subscriber type and a source, but no
         lawful basis, so the compliance panel has something real to refuse.
         A fixture where everything is already correct cannot test the part
         that stops you. */
      subscriber_type: 'corporate',
      subscriber_type_evidence: 'Companies House 09876543',
      lawful_basis: 'unassessed',
      source: 'companies_house',
      source_detail: 'bulk register',
      source_date: '2026-08-01',
      privacy_notice_status: 'not_given',
      marketing_status: 'do_not_contact',
      opt_out: false,
    }],
    marketing_sends: [],
    marketing_suppression: [],
    marketing_consent: [],
    sales_contacts: [{
      id: 'lead-contact-1',
      lead_id: 'lead-1',
      name: 'Lucius Fox',
      role: 'Operations Manager',
      email: 'lucius@waynelogistics.example',
      confidence: 80,
      created_at: '2026-08-01T09:00:00.000Z',
    }],
    sales_activities: [],
    sales_pipeline_events: [], sales_email_drafts: [],
    /* What the intake filed (inbound-intake, 202612191200_inbound_intake).
       One of each thing the inbox has to tell apart: a hot enquiry with no
       lead yet, a reply from a known contact, a job seeker, spam, and a
       cold enquiry already dealt with. */
    inbound_message: [
      { id: 'in-1', channel: 'form', external_id: 'form:1', received_at: new Date(Date.now() - 2 * 3600e3).toISOString(),
        from_name: 'Priya Shah', from_email: 'priya@shahco.example', from_phone: null, company: 'Shah & Co Accountants',
        subject: 'Enquiry from the site', body: 'We rebuild the same month-end reports in Excel every month and it takes two of us three days. We need it sorted before year end.',
        meta: { page: '/', business_type: 'Professional services', utm: { utm_source: 'linkedin', utm_medium: 'social', utm_campaign: 'c0042' } },
        kind: 'enquiry', tier: 'hot', score: 86, reasons: ['Mentions spreadsheets and reports', 'Has a deadline or says it is urgent', 'Business email address'],
        lead_id: null, matched_by: 'none', status: 'new', handled_at: null,
        confirmation: 'skipped', confirmation_note: 'mail is not set up (MAIL_API_KEY)', confirmed_at: null },
      { id: 'in-2', channel: 'email', external_id: '<r1@waynelogistics.example>', received_at: new Date(Date.now() - 26 * 3600e3).toISOString(),
        from_name: 'Lucius Fox', from_email: 'lucius@waynelogistics.example', from_phone: null, company: null,
        subject: 'Re: The delivery bookings', body: 'Thanks Alex, Thursday works. Could you bring the example of the booking form?',
        meta: {}, kind: 'reply', tier: 'warm', score: 65, reasons: ['A reply from a contact we know'],
        lead_id: 'lead-1', matched_by: 'contact_email', status: 'new', handled_at: null,
        confirmation: 'not_needed', confirmation_note: null, confirmed_at: null },
      { id: 'in-3', channel: 'email', external_id: '<j1@gmail.example>', received_at: new Date(Date.now() - 50 * 3600e3).toISOString(),
        from_name: 'Dan Moore', from_email: 'dan.moore@gmail.example', from_phone: null, company: null,
        subject: 'Junior developer role', body: 'Hi, I am looking for a junior developer role and attach my CV.',
        meta: {}, kind: 'job_seeker', tier: 'not_a_lead', score: 5, reasons: ['Looking for a job'],
        lead_id: null, matched_by: 'none', status: 'new', handled_at: null,
        confirmation: 'not_needed', confirmation_note: null, confirmed_at: null },
      { id: 'in-4', channel: 'form', external_id: 'form:4', received_at: new Date(Date.now() - 3 * 3600e3).toISOString(),
        from_name: 'SEO King', from_email: 'win@cheap-links.example', from_phone: null, company: null,
        subject: 'Enquiry from the site', body: 'Get 10,000 backlinks today!!! Guaranteed page one.',
        meta: {}, kind: 'spam', tier: 'spam', score: 0, reasons: ['Looks like spam'],
        lead_id: null, matched_by: 'none', status: 'ignored', handled_at: null,
        confirmation: 'not_needed', confirmation_note: null, confirmed_at: null },
      { id: 'in-5', channel: 'form', external_id: 'form:5', received_at: new Date(Date.now() - 120 * 3600e3).toISOString(),
        from_name: 'Tom', from_email: 'tom@hotmail.example', from_phone: null, company: null,
        subject: 'Enquiry from the site', body: 'how much',
        meta: {}, kind: 'enquiry', tier: 'cold', score: 30, reasons: ['Very short'],
        lead_id: null, matched_by: 'none', status: 'done', handled_at: new Date(Date.now() - 100 * 3600e3).toISOString(),
        confirmation: 'sent', confirmation_note: null, confirmed_at: new Date(Date.now() - 119 * 3600e3).toISOString() },
    ],
  }
}

/* The inbox's three team functions, as the database does them. Not the
   ingest: that is the intake's, and check-inbound-schema.mjs proves it. */
function inboundRpc(db, name, body, { signedIn, log, nextId }) {
  if (!signedIn) return { status: 401, body: { code: '42501', message: 'permission denied' } }
  const m = db.inbound_message.find((x) => x.id === body.p_id)
  if (!m) return { status: 400, body: { code: 'P0001', message: 'No such message.' } }
  if (name === 'inbound_handle') {
    if (!['new', 'done', 'ignored'].includes(body.p_status)) return { status: 400, body: { code: '23514', message: 'status must be new, done or ignored' } }
    m.status = body.p_status
    m.handled_at = body.p_status === 'new' ? null : new Date().toISOString()
    log.push(`RPC inbound_handle ${m.id} ${m.status}`)
    return { status: 200, body: null }
  }
  if (name === 'inbound_link') {
    if (!db.sales_leads.some((l) => l.id === body.p_lead)) return { status: 400, body: { code: 'P0001', message: 'No such lead.' } }
    m.lead_id = body.p_lead; m.matched_by = 'by_hand'
    log.push(`RPC inbound_link ${m.id} ${m.lead_id}`)
    return { status: 200, body: null }
  }
  if (name === 'inbound_make_lead') {
    if (m.lead_id) return { status: 200, body: m.lead_id }
    if (m.tier === 'spam') return { status: 400, body: { code: 'P0001', message: 'Spam is not made into a lead.' } }
    const id = `lead-in-${nextId()}`
    const now = new Date().toISOString()
    db.sales_leads.push({
      id, company: m.company || m.from_name || m.from_email, website: null, lead_score: m.score, status: 'New Lead',
      source: 'inbound_enquiry', source_detail: m.channel === 'form' ? 'Site form' : 'Email to hello@nabl.agency',
      privacy_notice_status: 'not_required', marketing_status: 'do_not_contact', lawful_basis: 'unassessed',
      subscriber_type: 'unknown', opt_out: false, created_at: now, updated_at: now,
    })
    if (m.from_email) db.sales_contacts.push({ id: `c-${id}`, lead_id: id, name: m.from_name, email: m.from_email, confidence: 90, created_at: now })
    m.lead_id = id; m.matched_by = 'new_lead'
    log.push(`RPC inbound_make_lead ${m.id} ${id}`)
    return { status: 200, body: id }
  }
  return { status: 404, body: { message: `no function ${name}` } }
}

const TEAM_USER = {
  id: 'u1', aud: 'authenticated', role: 'authenticated',
  email: 'alex@nabl.agency', user_metadata: { display_name: 'Alex' }, app_metadata: {},
}

const session = () => ({
  access_token: 'mock-access-token', refresh_token: 'mock-refresh-token',
  token_type: 'bearer', expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600, user: TEAM_USER,
})

/* A page that sends the browser on to `to`, in place of a 302: Playwright
   routes the next request then, which it does not do for a redirect. */
export const handOn = (to) => ({
  status: 200, contentType: 'text/html', headers: { 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' },
  body: `<!doctype html><meta name="referrer" content="no-referrer"><script>location.replace(${JSON.stringify(to)})</script>`,
})

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-expose-headers': 'content-range',
}

/** Table name out of a PostgREST URL. */
function tableOf(url) {
  const m = url.match(/\/rest\/v1\/([A-Za-z0-9_]+)/)
  return m ? m[1] : null
}

/* A column, or a JSON path in it as PostgREST writes one (meta->utm->>utm_campaign). */
function valueAt(row, key) {
  const [col, ...path] = key.split(/->>?/)
  return path.reduce((v, p) => (v == null ? undefined : v[p]), row[col])
}

/* One filter's test, or null for an operator the stand-in does not know. */
function predicate(raw) {
  let m
  if ((m = raw.match(/^eq\.(.*)$/))) return (x) => String(x) === m[1]
  /* in.(a,b) and the comparisons, which the content tab uses. Values here
     never hold a comma or a quote, so no unquoting is attempted. */
  if ((m = raw.match(/^in\.\((.*)\)$/))) { const set = m[1].split(',').map((y) => y.replace(/^"|"$/g, '')); return (x) => set.includes(String(x)) }
  if ((m = raw.match(/^neq\.(.*)$/))) return (x) => String(x) !== m[1]
  if ((m = raw.match(/^(gte|lte|gt|lt)\.(.*)$/))) {
    const [, op, y] = m
    return (x) => x != null && (op === 'gte' ? x >= y : op === 'lte' ? x <= y : op === 'gt' ? x > y : x < y)
  }
  // ilike/like were previously ignored, which made them silent no-ops:
  // a filtered query returned every row and any code relying on the
  // filter appeared to work while matching the wrong record.
  if ((m = raw.match(/^(i?like)\.(.*)$/))) {
    const pattern = m[2].replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/\\\*/g, '.*')
    const re = new RegExp(`^${pattern}$`, m[1] === 'ilike' ? 'i' : '')
    return (x) => re.test(String(x ?? ''))
  }
  if ((m = raw.match(/^is\.(.*)$/))) {
    const want = m[1] === 'null' ? null : m[1] === 'true'
    return (x) => (want === null ? x == null : x === want)
  }
  return null
}

/** Apply the ?col=eq.value filters PostgREST uses, with not. and JSON paths. */
function applyFilters(rows, url) {
  const qs = new URL(url).searchParams
  let out = [...rows]
  for (const [k, v] of qs.entries()) {
    if (['select', 'order', 'limit', 'offset', 'apikey'].includes(k)) continue
    const raw = String(v)
    const neg = raw.startsWith('not.')
    const test = predicate(neg ? raw.slice(4) : raw)
    if (!test) continue
    out = out.filter((r) => test(valueAt(r, k)) !== neg)
  }
  const ord = qs.get('order')
  if (ord) {
    const [col, dir] = ord.split('.')
    out.sort((a, b) => {
      const x = a[col], y = b[col]
      if (x === y) return 0
      return (x > y ? 1 : -1) * (dir === 'desc' ? -1 : 1)
    })
  }
  return out
}

/* A read's page, as Supabase serves it. .range() and .limit() arrive as
   offset and limit, and no answer is ever longer than max_rows (1,000 by
   default), asked for or not. Serving the whole table instead let code that
   never pages pass here and undercount on the real database, and code that
   does page could not be shown to fetch its second page. Reads only: a
   PATCH or DELETE matches every row its filters name. */
const MAX_ROWS = 1000
function pageOf(rows, url) {
  const qs = new URL(url).searchParams
  const offset = Number(qs.get('offset') || 0)
  const limit = qs.has('limit') ? Number(qs.get('limit')) : MAX_ROWS
  return rows.slice(offset, offset + Math.min(limit, MAX_ROWS))
}

/**
 * Install the mock onto a Playwright page.
 * @param {import('playwright').Page} page
 * @param {object} opts
 *   db            - the fixture database (mutated by writes)
 *   validKey      - access key the portal RLS accepts
 *   password      - password the team auth accepts
 *   log           - array to push a request trace into
 */
/* The conditions a UI can get wrong, as the real gate words them. Shared by
   the marketing_sends insert and the demo-keys stand-in, which asks the gate
   before it issues a code. */
function gateRefusal(db, row) {
  const lead = db.sales_leads.find((l) => l.id === row.lead_id)
  return !lead ? `no such lead: ${row.lead_id}`
    : lead.opt_out ? 'the lead has objected'
    : lead.marketing_status !== 'permitted' ? `marketing_status is ${lead.marketing_status}`
    : lead.lawful_basis === 'unassessed' ? 'no lawful basis is recorded'
    : lead.privacy_notice_status === 'not_given' ? 'no privacy notice has been given'
    : row.channel === 'email' && lead.subscriber_type !== 'corporate'
      && lead.lawful_basis !== 'consent'
      ? 'this is an individual subscriber and there is no consent'
    : row.channel === 'phone' ? 'phone needs TPS and CTPS screening'
    : row.channel === 'linkedin' ? linkedinRefusal(db, lead, row)
    : !row.opt_out_included ? 'the message carries no opt-out route'
    : null
}

/* LinkedIn, as 202612201000_linkedin_channel.sql has it: a profile address,
   never "no personal data", and a yes from that profile newer than any stop.
   Before that migration the gate knows no such channel. */
function linkedinRefusal(db, lead, row) {
  if (db._noLinkedIn) return 'there is no such channel'
  const profile = linkedinProfile(row.recipient)
  if (!profile) return 'the recipient is not a LinkedIn profile'
  if (lead.lawful_basis === 'not_personal_data') return 'a profile is a named person'
  const newest = (rows, at) => rows.reduce((m, r) => Math.max(m, Date.parse(r[at]) || 0), 0)
  const yes = newest((db.marketing_consent || []).filter((c) => c.channel === 'linkedin' && linkedinProfile(c.identifier) === profile), 'given_at')
  const stop = newest((db.marketing_suppression || []).filter((x) => x.channel === 'linkedin' && linkedinProfile(x.identifier) === profile), 'suppressed_at')
  if (!yes) return 'this profile has not said yes'
  if (stop && stop >= yes) return 'this profile asked us to stop'
  return row.opt_out_included ? null : 'the message carries no opt-out route'
}

/* The guard on marketing_consent for a LinkedIn row (same migration), with
   the database's wording, since the CRM shows those sentences as they are. */
function consentRefusal(db, row) {
  if (row.channel !== 'linkedin') return null
  if (db._noLinkedIn) {
    return 'new row for relation "marketing_consent" violates check constraint "marketing_consent_channel_check"'
  }
  if (!linkedinProfile(row.identifier)) return `not a LinkedIn profile address: ${String(row.identifier || '').slice(0, 120)} (copy it from their profile, linkedin.com/in/...)`
  if (String(row.evidence || '').trim().length < 8) return 'say how they agreed to hear from us on LinkedIn, in a few words'
  if (Date.parse(row.given_at) > Date.now() + 5 * 60e3) return 'a consent cannot be dated in the future'
  return null
}

export async function installMock(page, opts = {}) {
  const db = opts.db || makeDb()
  const validKey = opts.validKey ?? 'ACME-DEMO-2026'
  const password = opts.password ?? 'correct-horse'
  const log = opts.log || []
  let idSeq = 100

  // ---------- Auth ----------
  await page.route('**/auth/v1/**', async (route) => {
    const req = route.request()
    const url = req.url()
    log.push(`AUTH ${req.method()} ${url.split('/auth/v1/')[1]}`)

    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS, body: '' })

    if (url.includes('/token')) {
      let body = {}
      try { body = JSON.parse(req.postData() || '{}') } catch {}
      if (url.includes('grant_type=refresh_token')) {
        return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json',
          body: JSON.stringify(session()) })
      }
      const ok = body.password === password
      if (!ok) {
        return route.fulfill({ status: 400, headers: CORS, contentType: 'application/json',
          body: JSON.stringify({ error: 'invalid_grant', error_description: 'Invalid login credentials',
            code: 400, msg: 'Invalid login credentials' }) })
      }
      return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json',
        body: JSON.stringify(session()) })
    }

    if (url.includes('/user')) {
      return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json',
        body: JSON.stringify(TEAM_USER) })
    }
    if (url.includes('/logout')) {
      return route.fulfill({ status: 204, headers: CORS, body: '' })
    }
    return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: '{}' })
  })

  // ---------- REST ----------
  await page.route('**/rest/v1/**', async (route) => {
    const req = route.request()
    const url = req.url()
    const method = req.method()
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS, body: '' })

    // The portal signs in through the rate-limited portal_login RPC.
    if (/\/rest\/v1\/rpc\/portal_login/.test(url)) {
      let body = {}
      try { body = JSON.parse(req.postData() || '{}') } catch {}
      const key = body.p_key
      log.push(`RPC portal_login key=${key}`)
      const hit = db.clients.filter((c) => c.access_key === key)
      return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json',
        body: JSON.stringify(hit.map((c) => ({
          id: c.id, business_name: c.business_name, contact_name: c.contact_name,
          contact_email: c.contact_email, created_at: c.created_at,
        }))) })
    }

    /* apply_opt_out: a suppression row and the lead closed on every channel,
       as the database's function does. */
    if (/\/rest\/v1\/rpc\/apply_opt_out/.test(url)) {
      let body = {}
      try { body = JSON.parse(req.postData() || '{}') } catch {}
      log.push(`RPC apply_opt_out ${body.p_channel} -> ${body.p_identifier}`)
      if (body.p_channel === 'linkedin' && db._noLinkedIn) {
        return route.fulfill({ status: 400, headers: CORS, contentType: 'application/json',
          body: JSON.stringify({ code: '23514', message: 'new row for relation "marketing_suppression" violates check constraint "marketing_suppression_channel_check"', details: null, hint: null }) })
      }
      db.marketing_suppression.push({
        id: `sup${idSeq++}`, channel: body.p_channel, identifier: String(body.p_identifier || '').trim().toLowerCase(),
        scope: 'address', reason: body.p_reason, source_lead_id: body.p_lead_id, evidence: body.p_evidence,
        suppressed_at: new Date().toISOString(),
      })
      const hit = db.sales_leads.find((l) => l.id === body.p_lead_id)
      if (hit) Object.assign(hit, { opt_out: true, opt_out_at: new Date().toISOString(), opt_out_channel: body.p_channel, marketing_status: 'opted_out' })
      return route.fulfill({ status: 204, headers: CORS, body: '' })
    }

    const irpc = url.match(/\/rest\/v1\/rpc\/(inbound_[a-z_]+)/)
    if (irpc) {
      let body = {}
      try { body = JSON.parse(req.postData() || '{}') } catch {}
      const signedIn = (req.headers()['authorization'] || '').includes('mock-access-token')
      const r = inboundRpc(db, irpc[1], body, { signedIn, log, nextId: () => idSeq++ })
      return route.fulfill({ status: r.status, headers: CORS, contentType: 'application/json', body: JSON.stringify(r.body) })
    }

    /* The content_ functions refuse as the database does (mock-content.mjs). */
    const crpc = url.match(/\/rest\/v1\/rpc\/(content_[a-z_]+)/)
    if (crpc) {
      let body = {}
      try { body = JSON.parse(req.postData() || '{}') } catch {}
      const signedIn = (req.headers()['authorization'] || '').includes('mock-access-token')
      log.push(`RPC ${crpc[1]}`)
      const r = contentRpc(db, crpc[1], body, { signedIn, log })
      return route.fulfill({ status: r.status, headers: CORS, contentType: 'application/json', body: JSON.stringify(r.body) })
    }

    const table = tableOf(url)
    const headers = req.headers()
    const accessKey = headers['x-access-key']
    const bearer = headers['authorization'] || ''
    const isTeam = bearer.includes('mock-access-token')
    log.push(`REST ${method} ${table}${accessKey ? ` key=${accessKey}` : ''}${isTeam ? ' team' : ''}`)

    // PostgREST returns a single object rather than an array when the client
    // asks for one — which is what supabase-js .single() does. The mock used
    // to always return an array, so every .single() call errored and any code
    // path behind one was silently never exercised by these tests.
    const wantsObject = /vnd\.pgrst\.object\+json/.test(headers['accept'] || '')
    const shape = (rows) => (wantsObject ? (rows[0] ?? null) : rows)

    /* The content views, worked out from their tables on each read; and the
       refusal a missing migration gives (see mock-content.mjs). */
    const view = method === 'GET' ? contentView(db, table) : null
    if (view) {
      return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(shape(pageOf(applyFilters(view, url), url))) })
    }
    const unread = method === 'GET' ? contentReadRefusal(db, table, url) : null
    if (unread) return route.fulfill({ status: unread.status, headers: CORS, contentType: 'application/json', body: JSON.stringify(unread.body) })

    /* The inbox and the content tables arrive with their own migrations, and
       a database without them answers as PostgREST does: 404, PGRST205.
       An empty list instead would pass for "nothing there yet" and hide the
       pages' handling of a migration that is not applied. Other unknown
       names keep the old lenient answer. */
    if (table && !db[table] && /^(content_|inbound_)/.test(table)) {
      return route.fulfill({ status: 404, headers: CORS, contentType: 'application/json',
        body: JSON.stringify({ code: 'PGRST205', details: null, hint: null, message: `Could not find the table 'public.${table}' in the schema cache` }) })
    }
    if (!table || !db[table]) {
      return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json',
        body: JSON.stringify(wantsObject ? null : []) })
    }

    // Portal RLS: without a valid access key the client sees nothing.
    const portalScoped = accessKey !== undefined
    if (portalScoped && accessKey !== validKey) {
      return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json',
        body: JSON.stringify(wantsObject ? null : []) })
    }

    if (method === 'GET') {
      const rows = pageOf(applyFilters(db[table], url), url)
      return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json',
        body: JSON.stringify(shape(rows)) })
    }

    if (method === 'POST') {
      let payload = []
      try { payload = JSON.parse(req.postData() || '[]') } catch {}
      const list = Array.isArray(payload) ? payload : [payload]

      /* marketing_sends carries a BEFORE INSERT trigger on the real database
         that runs marketing_send_allowed and the monthly ceiling. A mock that
         accepts every insert would let a test of "the gate stops a refused
         send" pass while the gate does nothing — which is the failure mode
         this project has hit more than once. So the mock refuses too, on the
         same conditions and with a Postgres-shaped error, and the assertions
         mean something.

         Deliberately not a reimplementation of the whole function. It checks
         the conditions a UI can get wrong; the SQL harness in
         check-compliance-schema.mjs is what proves the real gate. */
      if (table === 'marketing_sends') {
        for (const row of list) {
          const why = gateRefusal(db, row)
          if (why) {
            log.push(`GATE refused ${row.channel} -> ${row.recipient}: ${why}`)
            return route.fulfill({ status: 400, headers: CORS, contentType: 'application/json',
              body: JSON.stringify({
                code: '23514',
                message: `blocked by compliance gate: ${row.recipient} on channel ${row.channel} is not permitted (${why})`,
                details: null, hint: null,
              }) })
          }
        }
      }

      if (table === 'marketing_consent') {
        for (const row of list) {
          const why = consentRefusal(db, row)
          if (why) {
            log.push(`CONSENT refused ${row.channel} -> ${row.identifier}: ${why}`)
            return route.fulfill({ status: 400, headers: CORS, contentType: 'application/json',
              body: JSON.stringify({ code: '23514', message: why, details: null, hint: null }) })
          }
          if (row.channel === 'linkedin') {
            row.identifier = linkedinProfile(row.identifier)
            row.recorded_by = TEAM_USER.id
          }
        }
      }

      const noInsert = contentWriteRefusal(table, 'insert', list)
      if (noInsert) return route.fulfill({ status: noInsert.status, headers: CORS, contentType: 'application/json', body: JSON.stringify(noInsert.body) })
      const created = list.map((r) => ({ id: `gen${idSeq++}`, created_at: new Date().toISOString(), ...contentInsertDefaults(table, r) }))
      db[table].push(...created)
      return route.fulfill({ status: 201, headers: CORS, contentType: 'application/json',
        body: JSON.stringify(shape(created)) })
    }

    if (method === 'PATCH') {
      let patch = {}
      try { patch = JSON.parse(req.postData() || '{}') } catch {}
      const noUpdate = contentWriteRefusal(table, 'update', [patch])
      if (noUpdate) return route.fulfill({ status: noUpdate.status, headers: CORS, contentType: 'application/json', body: JSON.stringify(noUpdate.body) })
      const targets = applyFilters(db[table], url)
      targets.forEach((t) => contentUpdate(table, t, patch))
      return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json',
        body: JSON.stringify(shape(targets)) })
    }

    if (method === 'DELETE') {
      const targets = applyFilters(db[table], url)
      db[table] = db[table].filter((r) => !targets.includes(r))
      return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json',
        body: JSON.stringify(targets) })
    }

    return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: '[]' })
  })

  // ---------- Edge function: demo-keys ----------
  /* A stand-in for supabase/functions/demo-keys (its logic is tested on its
     own by check-demo-keys.mjs). It asks the same gate before it issues a
     code and keeps the demo on the lead row, so the Demo tab is exercised
     against the same refusals as the Outreach tab. */
  await page.route('**/functions/v1/demo-keys', async (route) => {
    const req = route.request()
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS, body: '' })
    let body = {}
    try { body = JSON.parse(req.postData() || '{}') } catch {}
    const lead = db.sales_leads.find((l) => l.id === body.lead_id)
    const reply = (status, data) => route.fulfill({ status, headers: CORS, contentType: 'application/json', body: JSON.stringify(data) })
    log.push(`FN demo-keys ${body.action}`)
    if (!lead) return reply(404, { error: 'No such lead.' })
    const view = () => (lead.demo_key_id ? {
      products: String(lead.demo_product || '').split(',').filter(Boolean), prefix: lead.demo_key_prefix,
      sent_at: lead.demo_sent_at, expires_at: lead.demo_expires_at, first_opened_at: lead.demo_first_opened_at || null,
      last_used_at: lead.demo_last_used_at || null, summary: lead.demo_summary || null,
      revoked: Boolean(lead.demo_summary?.revoked_at), live: !lead.demo_summary?.revoked_at && Date.parse(lead.demo_expires_at) > Date.now(),
    } : null)
    if (body.action === 'status') return reply(200, { demo: view() })
    if (body.action === 'issue') {
      const why = gateRefusal(db, { lead_id: lead.id, channel: 'email', recipient: body.email, opt_out_included: true })
      if (why) return reply(403, { error: `The send gate refuses email to ${body.email} for this lead. Its Compliance tab shows what is missing.` })
      const key = 'DEMO-7KQM-4XRT-9WHN'
      Object.assign(lead, {
        demo_key_id: `key-${idSeq++}`, demo_product: body.products.join(','), demo_key_prefix: 'DEMO',
        demo_sent_at: new Date().toISOString(), demo_expires_at: new Date(Date.now() + Number(body.days || 14) * 86400000).toISOString(),
        demo_first_opened_at: null, demo_last_used_at: null, demo_summary: null,
      })
      const links = Object.fromEntries(body.products.map((p) => [p, `https://nabl.agency/demo/${p === 'crm' ? 'crm/' : 'reception'}#key=${key}`]))
      return reply(200, {
        demo: view(), key, links, magic_link: links[body.products[0]], building: body.products.includes('crm'),
        email: { subject: `Your demo for ${lead.company}`, body: `Hi ${String(body.person_name).split(' ')[0]},\n\nYour code: ${key}` },
      })
    }
    if (body.action === 'revoke') {
      lead.demo_summary = { ...(lead.demo_summary || {}), revoked_at: new Date().toISOString() }
      return reply(200, { demo: view() })
    }
    if (body.action === 'extend') {
      lead.demo_expires_at = new Date(Date.parse(lead.demo_expires_at) + 7 * 86400000).toISOString()
      return reply(200, { demo: view() })
    }
    return reply(400, { error: 'Unknown action.' })
  })

  // ---------- Edge function: content-engine ----------
  await page.route('**/functions/v1/content-engine', async (route) => {
    const req = route.request()
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS, body: '' })
    let body = {}
    try { body = JSON.parse(req.postData() || '{}') } catch {}
    const r = contentEngine(db, body, log)
    return route.fulfill({ status: r.status, headers: CORS, contentType: 'application/json', body: JSON.stringify(r.body) })
  })

  // ---------- Edge function: content-connect ----------
  /* The real routes (supabase/functions/content-connect/handler.mjs) over
     the stand-in's tables: see contentConnect in mock-content.mjs. The
     callback is a page the browser is sent to. The function answers it
     with a 302; here it is a page that moves the browser on, because
     Playwright does not route the target of a redirect it fulfilled, and
     that target must not reach the real site. */
  await page.route('**/functions/v1/content-connect**', async (route) => {
    const req = route.request()
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS, body: '' })
    let body = {}
    try { body = JSON.parse(req.postData() || '{}') } catch {}
    const r = await contentConnect(db, { method: req.method(), url: req.url(), headers: req.headers(), body }, log)
    if (r.location) return route.fulfill(handOn(r.location))
    if (r.text) return route.fulfill({ status: r.status, headers: CORS, contentType: 'text/plain', body: r.text })
    return route.fulfill({ status: r.status, headers: CORS, contentType: 'application/json', body: JSON.stringify(r.json) })
  })

  // ---------- Edge function: crm-summarise ----------
  /* A stand-in for supabase/functions/crm-summarise (tested on its own by
     check-crm-summarise.mjs). Off unless opts.summaries is set, as the
     real one is until its key is added; on, it answers from the stand-in
     database in the same shape. */
  await page.route('**/functions/v1/crm-summarise', async (route) => {
    const req = route.request()
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS, body: '' })
    let body = {}
    try { body = JSON.parse(req.postData() || '{}') } catch {}
    const reply = (status, data) => route.fulfill({ status, headers: CORS, contentType: 'application/json', body: JSON.stringify(data) })
    log.push(`FN crm-summarise ${body.action}`)
    const on = Boolean(opts.summaries)
    const reason = 'Summaries are off until a key is added to the CRM_AI_API_KEY secret.'
    const made = { model: 'gemini-flash-latest', provider: 'gemini', generated_at: new Date().toISOString() }
    if (body.action === 'status') return reply(200, on ? { on: true, provider: made.provider, model: made.model } : { on: false, reason })
    if (!on) return reply(503, { off: true, error: reason })
    if (body.action === 'lead') {
      const lead = db.sales_leads.find((l) => l.id === body.lead_id)
      if (!lead) return reply(404, { error: 'No such lead, or not one this account can see.' })
      const acts = db.sales_activities.filter((a) => a.lead_id === lead.id)
      return reply(200, {
        scope: 'lead', lead_id: lead.id, ...made,
        summary: `${lead.company} is a ${String(lead.industry || 'small').toLowerCase()} business in ${lead.location || 'an unknown town'}, at ${lead.status} with a score of ${lead.lead_score}. ${acts.length ? `${acts.length} activities are logged.` : 'Nothing has been logged yet.'}`,
        highlights: [lead.signals ? String(lead.signals).split('.')[0] : 'No signals recorded yet', `Owner: ${lead.owner_name || 'unassigned'}`],
        next_step: lead.marketing_status === 'permitted' ? 'Review the draft and approve it, or log a call.' : 'Assess the lawful basis before any contact.',
        watch: lead.marketing_status === 'permitted' ? [] : ['May not be contacted yet'],
        basis: { updated_at: lead.updated_at, activities: acts.length, contacts: db.sales_contacts.filter((c) => c.lead_id === lead.id).length },
      })
    }
    if (body.action === 'pipeline') {
      const order = ['Replied', 'Follow Up Required', 'Meeting Scheduled', 'Proposal Sent', 'Demo Sent', 'Ready To Contact']
      const open = db.sales_leads.filter((l) => order.includes(l.status))
        .sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || b.lead_score - a.lead_score).slice(0, 3)
      return reply(200, {
        scope: 'pipeline', ...made,
        headline: `${db.sales_leads.length} leads in all; ${open.length} want attention today.`,
        focus: open.map((l) => ({ lead_id: l.id, company: l.company, why: `${l.status}, score ${l.lead_score}.` })),
        watch: ['Several leads have no contact route yet.'],
        basis: { leads: db.sales_leads.length, activities: db.sales_activities.length },
      })
    }
    return reply(400, { error: 'Unknown action.' })
  })

  // ---------- Edge function: inbound-intake ----------
  /* A stand-in for supabase/functions/inbound-intake (its routes are
     tested on their own by check-inbound.mjs). The form route keeps what
     the site sent in opts.intake, so a test can check the entry reached
     the CRM as well as Web3Forms; opts.intakeDown makes it fail. */
  await page.route('**/functions/v1/inbound-intake/**', async (route) => {
    const req = route.request()
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS, body: '' })
    const r = new URL(req.url()).pathname.split('/').pop()
    let body = {}
    try { body = JSON.parse(req.postData() || '{}') } catch {}
    const reply = (status, data) => route.fulfill({ status, headers: CORS, contentType: 'application/json', body: JSON.stringify(data) })
    log.push(`FN inbound-intake/${r}`)
    if (r === 'form') {
      if (opts.intakeDown) return reply(500, { error: 'Could not file that just now.' })
      opts.intake?.push(body)
      return reply(200, { ok: true })
    }
    if (r === 'status') {
      return reply(200, opts.intakeStatus || {
        form: true, email: false, booking: false,
        confirmations: { on: false, reason: 'No mail key yet: add MAIL_API_KEY to switch confirmations on.' },
        booking_url: '', whatsapp: false,
      })
    }
    return reply(404, { error: 'No such route.' })
  })

  // ---------- Storage ----------
  await page.route('**/storage/v1/**', async (route) => {
    const req = route.request()
    const url = req.url()
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS, body: '' })
    log.push(`STORAGE ${req.method()} ${url.split('/storage/v1/')[1]?.slice(0, 60)}`)

    if (url.includes('/sign/')) {
      const path = url.split('/sign/')[1] || 'file'
      return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json',
        body: JSON.stringify({ signedURL: `/storage/v1/object/signed/${path}?token=mock` }) })
    }
    if (req.method() === 'POST') {
      return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json',
        body: JSON.stringify({ Key: 'uploaded' }) })
    }
    if (req.method() === 'DELETE') {
      return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: '[]' })
    }
    return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: '{}' })
  })

  return { db, log }
}
