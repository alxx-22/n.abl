/* ============================================================
   inbound-intake: the HTTP side. index.ts hands every request here, so
   the Node tests drive the same code the function runs.

   POST /inbound-intake/form      the site's enquiry form (public)
   POST /inbound-intake/email     a message to hello@, from the site's
                                  Worker (shared secret INTAKE_SECRET)
   POST /inbound-intake/booking   a Cal.com webhook (BOOKING_SECRET: its
                                  signature, or the same value in a header)
   POST /inbound-intake/status    what is switched on (a team session)

   Deployed without the gateway's JWT check (--no-verify-jwt): the form,
   the Worker and Cal.com have no Supabase session. Each route checks its
   own caller instead, above.

   Writes go through public.inbound_ingest() with the service role; the
   database decides matching, new leads, opt-outs and whether a
   confirmation is due (202612191200_inbound_intake.sql).
   ============================================================ */

import { qualify, newPart } from './qualify.mjs'
import { mailSettings, confirmationFor, sendMail } from './confirm.mjs'

const SITE_ORIGINS = [
  'https://nabl.agency',
  'https://www.nabl.agency',
  'http://localhost:4173',
  'http://localhost:5173',
]

const EMAIL = /^[^\s@<>()",;:]{1,64}@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i
const MAX_BODY = 64_000
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']

const clip = (s, n) => String(s ?? '').trim().slice(0, n)
const plain = (s, n) => clip(String(s ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ''), n)

/* Same length and every character equal, without stopping at the first
   difference, so the time taken says nothing about the secret. */
export function sameSecret(a, b) {
  const x = String(a ?? ''), y = String(b ?? '')
  if (!x || !y || x.length !== y.length) return false
  let diff = 0
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i)
  return diff === 0
}

export async function hmacHex(secret, raw) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(raw))
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

const corsFor = (origin) => ({
  'Access-Control-Allow-Origin': SITE_ORIGINS.includes(origin) ? origin : SITE_ORIGINS[0],
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Vary': 'Origin',
})

export async function handle(req, env, { fetch: fetchImpl = fetch, now = () => Date.now() } = {}) {
  const origin = req.headers.get('origin') ?? ''
  const route = new URL(req.url).pathname.split('/').filter(Boolean).pop()
  const headers = { ...corsFor(origin), 'Content-Type': 'application/json' }
  const send = (status, body) => new Response(JSON.stringify(body), { status, headers })

  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsFor(origin) })
  if (req.method !== 'POST') return send(405, { error: 'POST only.' })
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return send(503, { error: 'Not set up.' })

  const raw = await req.text().catch(() => '')
  if (raw.length > MAX_BODY) return send(413, { error: 'Too long.' })
  let body
  try { body = raw ? JSON.parse(raw) : {} } catch { return send(400, { error: 'Invalid JSON.' }) }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return send(400, { error: 'Invalid JSON.' })

  const db = database(env, fetchImpl)

  try {
    if (route === 'form') return await onForm(body, { origin, env, db, send, fetchImpl, now })
    if (route === 'email') return await onEmail(body, { req, env, db, send })
    if (route === 'booking') return await onBooking(body, raw, { req, env, db, send })
    if (route === 'status') return await onStatus({ req, env, send, fetchImpl })
  } catch (e) {
    // Said plainly in the function's log; the caller only learns it failed.
    console.error('inbound-intake', route, e?.message ?? e)
    return send(500, { error: 'Could not file that just now.' })
  }
  return send(404, { error: 'No such route.' })
}

/* ---------- the database, through PostgREST, as the service role ---------- */

function database(env, fetchImpl) {
  const base = `${env.SUPABASE_URL}/rest/v1`
  const auth = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` }
  const rpc = async (fn, args) => {
    const res = await fetchImpl(`${base}/rpc/${fn}`, {
      method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify(args),
    })
    const data = await res.json().catch(() => null)
    if (!res.ok) throw new Error(`${fn}: ${res.status} ${String(data?.message ?? '').slice(0, 160)}`)
    return data
  }
  return {
    ingest: (p) => rpc('inbound_ingest', { p }),
    confirmed: (id, result, note) => rpc('inbound_confirmed', { p_id: id, p_result: result, p_note: note ?? null }),
    /* Is this a contact we already hold? Decides whether a message is a reply. */
    async known(email) {
      if (!email) return false
      const res = await fetchImpl(`${base}/sales_contacts?select=lead_id&email_normalised=eq.${encodeURIComponent(email)}&limit=1`, { headers: auth })
      const rows = res.ok ? await res.json().catch(() => []) : []
      return Array.isArray(rows) && rows.length > 0
    },
  }
}

/* ---------- the site's form ---------- */

async function onForm(body, { origin, env, db, send, fetchImpl, now }) {
  if (!SITE_ORIGINS.includes(origin)) return send(403, { error: 'Not from the site.' })

  // A filled-in hidden field, or a form sent faster than anyone can type, is
  // a bot. It is told all went well and nothing is kept.
  if (clip(body.company_website, 200)) return send(200, { ok: true })
  const openFor = Number(body.opened_ms)
  if (Number.isFinite(openFor) && openFor >= 0 && openFor < 2500) return send(200, { ok: true })

  const email = clip(body.email, 320).toLowerCase()
  const name = plain(body.name, 200)
  const message = plain(body.message, 5000)
  if (!EMAIL.test(email)) return send(400, { error: 'That email address does not look right.' })
  if (!name) return send(400, { error: 'Please add your name.' })

  const id = /^[0-9a-f-]{36}$/i.test(String(body.id ?? '')) ? String(body.id) : crypto.randomUUID()
  const utm = {}
  for (const k of UTM_KEYS) if (body.utm?.[k]) utm[k] = clip(body.utm[k], 120)
  const meta = {
    page: clip(body.page, 200).replace(/[?#].*$/, ''),
    ...(Object.keys(utm).length ? { utm } : {}),
    ...(body.business_type ? { business_type: clip(body.business_type, 120) } : {}),
  }

  const q = qualify({ channel: 'form', from_email: email, from_name: name, company: body.business, subject: '', body: message, business_type: body.business_type })
  const filed = await db.ingest({
    channel: 'form', external_id: `form:${id}`, from_name: name, from_email: email, company: plain(body.business, 200),
    subject: 'Enquiry from the site', body: message, meta, business_type: plain(body.business_type, 120),
    ...q, create_lead: true,
  })
  if (filed?.refused) return send(429, { error: 'We have had a lot of messages just now. Please email hello@nabl.agency instead.' })

  if (filed?.confirm) {
    const cfg = mailSettings(env)
    if (!cfg.on) await db.confirmed(filed.id, 'skipped', cfg.reason)
    else {
      const mail = confirmationFor({ from_name: name, body: message }, cfg)
      const sent = await sendMail({ to: email, ...mail, idempotencyKey: `confirm-${filed.id}` }, cfg, { fetch: fetchImpl })
      await db.confirmed(filed.id, sent.ok ? 'sent' : 'failed', sent.ok ? `Resend ${sent.id}` : sent.error)
    }
  }
  return send(200, { ok: true })
}

/* ---------- a message to hello@, from the Worker ---------- */

async function onEmail(body, { req, env, db, send }) {
  if (!env.INTAKE_SECRET) return send(503, { error: 'Not set up.' })
  if (!sameSecret(req.headers.get('x-intake-secret'), env.INTAKE_SECRET)) return send(401, { error: 'Not allowed.' })

  const from = String(body.from_email ?? '').toLowerCase().trim()
  const messageId = clip(body.message_id, 400) || `${from}:${clip(body.date, 40)}:${clip(body.subject, 80)}`
  const known = await db.known(from)
  const headers = {
    auto_submitted: clip(body.headers?.auto_submitted, 60),
    precedence: clip(body.headers?.precedence, 30),
    in_reply_to: clip(body.headers?.in_reply_to, 400),
    references: clip(body.headers?.references, 400),
    x_autoreply: Boolean(body.headers?.x_autoreply),
  }
  // Sorted on what they wrote, not on our own message quoted beneath it.
  const q = qualify({
    channel: 'email', from_email: from, from_name: body.from_name, subject: body.subject, body: newPart(body.text),
    headers, known, sent_by: body.sent_by,
  })
  const filed = await db.ingest({
    channel: 'email', external_id: messageId, from_name: plain(body.from_name, 200), from_email: EMAIL.test(from) ? from : null,
    subject: plain(body.subject, 500), body: plain(body.text, 20000),
    received_at: validDate(body.date),
    meta: { to: clip(body.to, 320), ...(body.attachments ? { attachments: Math.min(Number(body.attachments) || 0, 99) } : {}) },
    ...q,
    // A real email enquiry from a stranger becomes a lead only when it is
    // worth one; a thin one stays in the inbox for a person to judge.
    create_lead: q.kind === 'enquiry' && (q.tier === 'hot' || q.tier === 'warm'),
  })
  return send(200, { ok: true, id: filed?.id ?? null, tier: q.tier, duplicate: Boolean(filed?.duplicate) })
}

function validDate(s) {
  const t = Date.parse(String(s ?? ''))
  return Number.isFinite(t) ? new Date(t).toISOString() : null
}

/* ---------- a booking, from Cal.com ---------- */

async function onBooking(body, raw, { req, env, db, send }) {
  if (!env.BOOKING_SECRET) return send(503, { error: 'Not set up.' })
  const sig = String(req.headers.get('x-cal-signature-256') ?? '').toLowerCase()
  const signed = sig && sameSecret(sig, await hmacHex(env.BOOKING_SECRET, raw))
  if (!signed && !sameSecret(req.headers.get('x-intake-secret'), env.BOOKING_SECRET)) return send(401, { error: 'Not allowed.' })

  const event = String(body.triggerEvent ?? '')
  if (event === 'PING' || !body.payload) return send(200, { ok: true, ping: true })
  const p = body.payload
  const who = Array.isArray(p.attendees) ? p.attendees[0] ?? {} : {}
  const email = String(who.email ?? p.responses?.email?.value ?? p.responses?.email ?? '').toLowerCase().trim()
  const name = plain(who.name ?? p.responses?.name?.value ?? p.responses?.name ?? '', 200)
  const notes = plain(p.responses?.notes?.value ?? p.responses?.notes ?? p.description ?? p.additionalNotes ?? '', 5000)
  const start = validDate(p.startTime)
  const when = start ? new Date(start).toLocaleString('en-GB', { timeZone: 'Europe/London', dateStyle: 'medium', timeStyle: 'short' }) : 'a time'

  const change = event === 'BOOKING_CANCELLED' ? `Cancelled the call on ${when}`
    : event === 'BOOKING_RESCHEDULED' ? `Moved the call to ${when}`
      : event === 'BOOKING_CREATED' || event === 'BOOKING_REQUESTED' ? null
        : `Booking update: ${event.toLowerCase().replace(/_/g, ' ')}`
  const q = qualify({ channel: 'booking', booking_change: change })
  const uid = clip(p.uid ?? p.bookingId ?? p.id, 200)
  if (!uid) return send(400, { error: 'No booking id.' })

  const filed = await db.ingest({
    channel: 'booking', external_id: `${uid}:${event || 'booking'}:${start ?? ''}`,
    from_name: name, from_email: EMAIL.test(email) ? email : null,
    subject: plain(p.title ?? 'A call', 500), body: notes,
    meta: { start, end: validDate(p.endTime), event, title: clip(p.title, 200), where: clip(p.location, 300) },
    ...q,
    create_lead: !change,
  })
  return send(200, { ok: true, id: filed?.id ?? null })
}

/* ---------- what is switched on, for the CRM's Connections page ---------- */

async function onStatus({ req, env, send, fetchImpl }) {
  const auth = req.headers.get('authorization') ?? ''
  if (!auth.startsWith('Bearer ')) return send(401, { error: 'Not signed in.' })
  const who = await fetchImpl(`${env.SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: env.SUPABASE_ANON_KEY ?? '', authorization: auth },
  }).catch(() => null)
  const user = who?.ok ? await who.json().catch(() => null) : null
  if (!user?.id) return send(401, { error: 'Not signed in.' })
  if (user.app_metadata?.team !== true) return send(403, { error: 'This account is not on the n.abl team.' })

  const mail = mailSettings(env)
  return send(200, {
    form: true,
    email: Boolean(env.INTAKE_SECRET),
    booking: Boolean(env.BOOKING_SECRET),
    confirmations: mail.on ? { on: true, from: mail.from } : { on: false, reason: mail.reason },
    // The booking link is public (it goes in every confirmation), so the
    // CRM may have it for reply drafts. The WhatsApp number is only said
    // to be set; the CRM has no use for the number itself.
    booking_url: mail.bookingUrl || '',
    whatsapp: Boolean(mail.whatsapp),
  })
}
