#!/usr/bin/env node
/* ============================================================
   inbound-intake: the sorting rules and the routes, in Node.

   Drives supabase/functions/inbound-intake/handler.mjs with a stand-in
   for PostgREST, the auth server and Resend, so nothing real is called.

   Usage: node scripts/check-inbound.mjs
   ============================================================ */

import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { qualify, newPart, FREE_MAIL_DOMAINS } from '../supabase/functions/inbound-intake/qualify.mjs'
import { confirmationFor, mailSettings, sendMail, whatsappLink, firstName } from '../supabase/functions/inbound-intake/confirm.mjs'
import { handle, sameSecret, hmacHex } from '../supabase/functions/inbound-intake/handler.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
let pass = 0, fail = 0
const ok = (n) => { pass++; console.log(`  ✓ ${n}`) }
const bad = (n, d = '') => { fail++; console.log(`  ✗ ${n}${d ? ` — ${d}` : ''}`) }
const expect = (n, cond, d) => (cond ? ok(n) : bad(n, d))
const section = (s) => console.log(`\n${s}`)

/* ---------- sorting ---------- */
section('Sorting what arrives')
const cases = [
  ['a clear enquiry with fit and urgency is hot', { channel: 'form', from_email: 'jo@harlowplumbing.co.uk', from_name: 'Jo Harlow', company: 'Harlow Plumbing',
    body: 'We run quotes and invoices through three spreadsheets and re-key everything into Xero. Can you help automate it? We need something this month, could we book a call?' }, 'enquiry', 'hot'],
  ['a decent enquiry from a business address is at least warm', { channel: 'form', from_email: 'office@greenleafdental.co.uk', from_name: 'Priya', company: 'Greenleaf Dental',
    body: 'Our reports take a day to pull together each month from Excel. Interested in what you could do.' }, 'enquiry', ['hot', 'warm']],
  ['a thin message from a personal address is cold', { channel: 'form', from_email: 'someone@gmail.com', from_name: 'Sam', body: 'hello' }, 'enquiry', 'cold'],
  ['a student is cold, not hot', { channel: 'form', from_email: 'kim@gmail.com', from_name: 'Kim', body: 'I am a student doing a dissertation on automation in small businesses, could you answer a survey?' }, 'enquiry', 'cold'],
  ['a job seeker is not a lead', { channel: 'email', from_email: 'grad@gmail.com', subject: 'Internship', body: 'Hi, I have attached my CV and wondered if you have any internship or work experience.' }, 'job_seeker', 'not_a_lead'],
  ['an SEO pitch is not a lead', { channel: 'email', from_email: 'sales@rankfast.io', subject: 'Quick question', body: 'I came across your website and we can get you on the first page of Google with our SEO services.' }, 'supplier_pitch', 'not_a_lead'],
  ['spam is spam', { channel: 'email', from_email: 'x@y.biz', subject: 'Win', body: 'Claim your prize: bitcoin investment opportunity, message me on telegram' }, 'spam', 'spam'],
  ['a wall of links is spam', { channel: 'form', from_email: 'a@b.co', from_name: 'A', body: 'http://a.co http://b.co http://c.co http://d.co http://e.co http://f.co http://g.co' }, 'spam', 'spam'],
  ['"please stop" is an opt-out', { channel: 'email', from_email: 'owner@bakery.co.uk', subject: 'Re: your email', body: 'Please remove me from your list and stop emailing.' }, 'unsubscribe', 'not_a_lead'],
  ['an out-of-office is an auto-reply', { channel: 'email', from_email: 'owner@bakery.co.uk', subject: 'Automatic reply: Spreadsheets', body: 'I am away until Monday.' }, 'auto_reply', 'not_a_lead'],
  ['Auto-Submitted marks an auto-reply whatever it says', { channel: 'email', from_email: 'owner@bakery.co.uk', subject: 'Thanks', body: 'Thanks, we will get back to you.', headers: { auto_submitted: 'auto-replied' } }, 'auto_reply', 'not_a_lead'],
  ['a bounce is a bounce', { channel: 'email', from_email: 'mailer-daemon@googlemail.com', subject: 'Delivery Status Notification (Failure)', body: 'Address not found' }, 'bounce', 'not_a_lead'],
  ['a contact saying yes is a hot reply', { channel: 'email', known: true, from_email: 'jo@acme.co.uk', subject: 'Re: invoices', body: 'Sounds good, when are you free for a call next week?' }, 'reply', 'hot'],
  ['a contact saying no is a cold reply', { channel: 'email', known: true, from_email: 'jo@acme.co.uk', subject: 'Re: invoices', body: 'Thanks but not interested, we already have someone.' }, 'reply', 'cold'],
  ['any other reply from a contact is warm', { channel: 'email', known: true, from_email: 'jo@acme.co.uk', subject: 'Re: invoices', body: 'Got this, will read it at the weekend.' }, 'reply', 'warm'],
  ['a booking is hot', { channel: 'booking' }, 'booking', 'hot'],
  ['a cancellation is a booking change', { channel: 'booking', booking_change: 'Cancelled the call on 3 Jan' }, 'booking_change', 'warm'],
  ['Web3Forms\' copy is marked as a copy', { channel: 'email', sent_by: 'web3forms', from_email: 'jo@acme.co.uk', subject: 'New submission', body: 'Name: Jo' }, 'form_copy', 'not_a_lead'],
]
for (const [name, m, kind, tier] of cases) {
  const q = qualify(m)
  const tiers = Array.isArray(tier) ? tier : [tier]
  expect(name, q.kind === kind && tiers.includes(q.tier), `got ${q.kind}/${q.tier} (${q.score}): ${q.reasons.join('; ')}`)
}
{
  const q = qualify(cases[0][1])
  expect('every result says why, in words', q.reasons.length >= 2 && q.reasons.every((r) => typeof r === 'string' && r.length > 3), q.reasons.join('; '))
  expect('scores stay between 0 and 100', cases.every(([, m]) => { const s = qualify(m).score; return s >= 0 && s <= 100 }))
  expect('"I don\'t want to be removed from anything" is not mistaken for spam', qualify({ channel: 'form', from_email: 'a@acme.co.uk', from_name: 'A', body: 'We need a CRM set up for our team of six.' }).kind === 'enquiry')
  const long = qualify({ channel: 'email', from_email: 'a@acme.co.uk', subject: 'Project', body: `${'We use Excel and Xero and need them joined up. '.repeat(20)} Also please do not contact our old address.` })
  expect('a long enquiry that mentions "do not contact" in passing is still an enquiry', long.kind === 'enquiry', `${long.kind}`)
}

section('Replies are sorted on what was written, not what was quoted')
{
  const gmail = 'Not for us, thanks.\n\nOn Tue, 16 Dec 2026 at 09:12, Alex <alex@nabl.agency> wrote:\n> Would you like to talk about automating your invoices? Let\'s talk.'
  const outlook = 'Yes please, tell me more.\n\nFrom: Alex <alex@nabl.agency>\nSent: 16 December 2026 09:12\nSubject: invoices\nNot interested? Just say.'
  expect('Gmail\'s quote is cut', newPart(gmail) === 'Not for us, thanks.')
  expect('Outlook\'s quote is cut', newPart(outlook) === 'Yes please, tell me more.')
  expect('a message with no quote is left whole', newPart('Just this.') === 'Just this.')
  expect('so a "no" above our quoted "let\'s talk" reads as no', qualify({ channel: 'email', known: true, from_email: 'jo@acme.co.uk', subject: 'Re: invoices', body: newPart(gmail) }).tier === 'cold')
  expect('and a "yes" above our quoted "not interested?" reads as yes', qualify({ channel: 'email', known: true, from_email: 'jo@acme.co.uk', subject: 'Re: invoices', body: newPart(outlook) }).tier === 'hot')
}

/* ---------- the free-mail list matches the database's ---------- */
section('Free-mail list')
{
  const sql = readFileSync(join(ROOT, 'supabase/migrations/202612191200_inbound_intake.sql'), 'utf8')
  const block = sql.split('create or replace function public.inbound_free_mail')[1]?.split('$$')[1] ?? ''
  const inSql = [...block.matchAll(/'([a-z0-9.-]+\.[a-z]{2,})'/g)].map((m) => m[1]).sort()
  const inJs = [...FREE_MAIL_DOMAINS].sort()
  expect('qualify.mjs and inbound_free_mail() list the same domains', JSON.stringify(inSql) === JSON.stringify(inJs),
    `only in SQL: ${inSql.filter((d) => !inJs.includes(d)).join(', ')}; only in JS: ${inJs.filter((d) => !inSql.includes(d)).join(', ')}`)
}

/* ---------- the confirmation ---------- */
section('The confirmation email')
{
  const cfg = mailSettings({ MAIL_API_KEY: 're_test_0123456789abcdef', BOOKING_URL: 'https://cal.com/nabl/discovery', WHATSAPP_NUMBER: '+44 7700 900123' })
  const mail = confirmationFor({ from_name: 'Jo <script>alert(1)</script>', body: 'We need <b>help</b> with "Excel" & Xero.' }, cfg)
  expect('nothing from the form reaches the HTML unescaped', !/<script|<b>help/.test(mail.html) && mail.html.includes('&lt;b&gt;help&lt;/b&gt;'))
  expect('only the first name is used to greet, whatever follows it', mail.text.startsWith('Hi Jo,\n') && !mail.text.includes('<script'))
  expect('a "name" made of digits or symbols is not used at all', firstName('x_99') === '' && firstName('http://spam') === ''
    && confirmationFor({ from_name: '$$$ Win', body: '' }, cfg).text.startsWith('Hello,'))
  expect('a real first name is', firstName('Jo Harlow') === 'Jo' && firstName("Siobhán O'Neill") === 'Siobhán')
  expect('no tracking pixel, no images', !/<img/i.test(mail.html))
  expect('it offers the booking page and a WhatsApp chat', mail.text.includes('https://cal.com/nabl/discovery') && mail.text.includes('https://wa.me/447700900123?text='))
  expect('it makes no promise of how fast the reply comes', !/within|hours?|working day|today/i.test(mail.text))
  expect('it says why they got it', /because you used the form/.test(mail.text))
  const none = confirmationFor({ from_name: 'Jo', body: '' }, mailSettings({ MAIL_API_KEY: 're_test_0123456789abcdef' }))
  expect('without a booking page or number, neither line appears', !/WhatsApp|Pick a time|would rather not wait/.test(none.text))
  expect('a WhatsApp number of the wrong length gives no link', whatsappLink('12345', 'hi') === '')
  expect('a booking page must be https', mailSettings({ BOOKING_URL: 'http://cal.com/x' }).bookingUrl === '')
  expect('a key that is not Resend\'s leaves confirmations off', mailSettings({ MAIL_API_KEY: 'sk-whatever' }).on === false)
}
{
  const calls = []
  const cfg = mailSettings({ MAIL_API_KEY: 're_test_0123456789abcdef' })
  const fake = async (url, init) => { calls.push({ url, init }); return new Response(JSON.stringify({ id: 'msg_1' }), { status: 200 }) }
  const r = await sendMail({ to: 'jo@acme.co.uk', subject: 's', text: 't', html: 'h', idempotencyKey: 'confirm-1' }, cfg, { fetch: fake })
  const sent = JSON.parse(calls[0].init.body)
  expect('sends to Resend with reply_to and an idempotency key', r.ok && calls[0].url === 'https://api.resend.com/emails'
    && sent.reply_to === 'hello@nabl.agency' && calls[0].init.headers['idempotency-key'] === 'confirm-1')
  const refused = await sendMail({ to: 'x@y.co', subject: 's', text: 't', html: 'h' }, cfg, {
    fetch: async () => new Response(JSON.stringify({ message: 'Domain not verified' }), { status: 403 }) })
  expect('a refusal is reported without the key', !refused.ok && /403: Domain not verified/.test(refused.error) && !refused.error.includes('re_test'))
}

/* ---------- the routes ---------- */
const ENV = {
  SUPABASE_URL: 'https://db.test', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'service',
  INTAKE_SECRET: 'intake-secret-for-tests-0123456789', BOOKING_SECRET: 'booking-secret-for-tests-0123456789',
  MAIL_API_KEY: 're_test_0123456789abcdef', BOOKING_URL: 'https://cal.com/nabl/discovery',
}

function stand({ ingest = { id: 'm1', confirm: true }, contacts = [], user = null } = {}) {
  const log = { rpc: [], mail: [], confirmed: [] }
  const fake = async (url, init = {}) => {
    const u = String(url)
    if (u.startsWith('https://db.test/rest/v1/rpc/inbound_ingest')) { log.rpc.push(JSON.parse(init.body).p); return new Response(JSON.stringify(ingest), { status: 200 }) }
    if (u.startsWith('https://db.test/rest/v1/rpc/inbound_confirmed')) { log.confirmed.push(JSON.parse(init.body)); return new Response('null', { status: 200 }) }
    if (u.startsWith('https://db.test/rest/v1/sales_contacts')) return new Response(JSON.stringify(contacts), { status: 200 })
    if (u.startsWith('https://db.test/auth/v1/user')) return user ? new Response(JSON.stringify(user), { status: 200 }) : new Response('{}', { status: 401 })
    if (u === 'https://api.resend.com/emails') { log.mail.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: 'msg_9' }), { status: 200 }) }
    return new Response('not found', { status: 404 })
  }
  return { fake, log }
}
const post = (path, body, headers = {}) => new Request(`https://fn.test/functions/v1/inbound-intake/${path}`, {
  method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) })
const SITE = { origin: 'https://nabl.agency' }
const FORM = { id: '6f0c1a8e-3b9d-4c2e-9f71-2a5b8c0d4e11', name: 'Jo Harlow', business: 'Harlow Plumbing', email: 'Jo@HarlowPlumbing.co.uk',
  business_type: 'Trades and construction', message: 'We need our quotes and invoices automated, can we book a call?', opened_ms: 41000,
  page: '/?utm_source=linkedin#contact', utm: { utm_source: 'linkedin', utm_campaign: 'c0042', utm_evil: 'x' } }

section('The form')
{
  const { fake, log } = stand()
  const res = await handle(post('form', FORM, SITE), ENV, { fetch: fake })
  const filed = log.rpc[0]
  expect('a good entry is filed and answered 200', res.status === 200 && log.rpc.length === 1)
  expect('as a form entry, with the address lower-cased and a lead asked for', filed.channel === 'form' && filed.from_email === 'jo@harlowplumbing.co.uk' && filed.create_lead === true)
  expect('its id makes a retry one row', filed.external_id === `form:${FORM.id}`)
  expect('the page is kept without its query string, and only utm_ tags', filed.meta.page === '/' && filed.meta.utm.utm_source === 'linkedin' && !('utm_evil' in filed.meta.utm))
  expect('sorted before filing', filed.tier === 'hot' && filed.kind === 'enquiry' && filed.reasons.length > 0)
  expect('the confirmation goes once, to them, and is recorded', log.mail.length === 1 && log.mail[0].to[0] === 'jo@harlowplumbing.co.uk'
    && log.confirmed[0]?.p_result === 'sent')
  const body = await res.json()
  expect('the public answer gives nothing away about the sorting', JSON.stringify(body) === '{"ok":true}')
}
{
  const { fake, log } = stand()
  const res = await handle(post('form', FORM, { origin: 'https://evil.example' }), ENV, { fetch: fake })
  expect('another site cannot post to it', res.status === 403 && log.rpc.length === 0)
}
{
  const { fake, log } = stand()
  const r1 = await handle(post('form', { ...FORM, company_website: 'http://spam.example' }, SITE), ENV, { fetch: fake })
  const r2 = await handle(post('form', { ...FORM, opened_ms: 900 }, SITE), ENV, { fetch: fake })
  expect('a bot (hidden field filled, or sent in under 2.5 seconds) is told yes and nothing is kept', r1.status === 200 && r2.status === 200 && log.rpc.length === 0)
}
{
  const { fake, log } = stand()
  const r = await handle(post('form', { ...FORM, email: 'not-an-address' }, SITE), ENV, { fetch: fake })
  const r2 = await handle(post('form', { ...FORM, name: '' }, SITE), ENV, { fetch: fake })
  expect('a bad address or no name is refused, in words', r.status === 400 && r2.status === 400 && log.rpc.length === 0)
}
{
  const { fake, log } = stand({ ingest: { refused: 'busy' } })
  const r = await handle(post('form', FORM, SITE), ENV, { fetch: fake })
  expect('when the database says busy, the form says so and nothing is sent', r.status === 429 && log.mail.length === 0)
}
{
  const { fake, log } = stand()
  const r = await handle(post('form', FORM, SITE), { ...ENV, MAIL_API_KEY: '' }, { fetch: fake })
  expect('without a mail key the entry is still filed, and the confirmation marked skipped with why', r.status === 200 && log.mail.length === 0
    && log.confirmed[0]?.p_result === 'skipped' && /MAIL_API_KEY/.test(log.confirmed[0]?.p_note))
}
{
  const { fake, log } = stand({ ingest: { id: 'm1', confirm: false } })
  await handle(post('form', FORM, SITE), ENV, { fetch: fake })
  expect('when the database says no confirmation is due, none is sent', log.mail.length === 0 && log.confirmed.length === 0)
}
{
  const { fake } = stand()
  const r = await handle(post('form', 'x'.repeat(70_000), SITE), ENV, { fetch: fake })
  expect('an oversized body is refused before it is read as JSON', r.status === 413)
}

section('Email to hello@')
{
  const { fake, log } = stand()
  const mail = { message_id: '<abc@mail.acme.co.uk>', from_email: 'Owner@Acme.co.uk', from_name: 'Owner', subject: 'Help with reports',
    text: 'Our Power BI reports are a mess and we need them rebuilt this quarter. Could we have a call?', date: 'Thu, 18 Dec 2026 10:01:00 +0000', to: 'hello@nabl.agency' }
  const none = await handle(post('email', mail), ENV, { fetch: fake })
  const wrong = await handle(post('email', mail, { 'x-intake-secret': 'nope' }), ENV, { fetch: fake })
  expect('without the shared secret nothing is filed', none.status === 401 && wrong.status === 401 && log.rpc.length === 0)
  const r = await handle(post('email', mail, { 'x-intake-secret': ENV.INTAKE_SECRET }), ENV, { fetch: fake })
  const filed = log.rpc[0]
  expect('with it, the message is filed by its Message-ID', r.status === 200 && filed.external_id === '<abc@mail.acme.co.uk>' && filed.channel === 'email')
  expect('a hot email enquiry from someone new asks for a lead', filed.tier === 'hot' && filed.create_lead === true)
  expect('the date is kept as an ISO time', filed.received_at === '2026-12-18T10:01:00.000Z')
  expect('no confirmation is ever sent to an email', log.mail.length === 0)
  const off = await handle(post('email', mail, { 'x-intake-secret': 'x' }), { ...ENV, INTAKE_SECRET: '' }, { fetch: fake })
  expect('with no secret set up, the route says so', off.status === 503)
}
{
  const { fake, log } = stand({ contacts: [{ lead_id: 'L1' }] })
  await handle(post('email', { message_id: '<r@acme>', from_email: 'jo@acme.co.uk', subject: 'Re: invoices', text: 'Sounds good, tell me more.' },
    { 'x-intake-secret': ENV.INTAKE_SECRET }), ENV, { fetch: fake })
  expect('from a contact we hold it is a reply, and no new lead is asked for', log.rpc[0].kind === 'reply' && log.rpc[0].create_lead === false)
}

section('Bookings from Cal.com')
{
  const { fake, log } = stand()
  const payload = { triggerEvent: 'BOOKING_CREATED', createdAt: '2026-12-18T10:00:00Z', payload: { uid: 'bk_1', title: 'Discovery call', startTime: '2027-01-06T10:00:00Z',
    endTime: '2027-01-06T10:30:00Z', attendees: [{ name: 'Jo Harlow', email: 'jo@harlowplumbing.co.uk', timeZone: 'Europe/London' }], responses: { notes: { value: 'Invoices' } } } }
  const raw = JSON.stringify(payload)
  const sig = await hmacHex(ENV.BOOKING_SECRET, raw)
  const unsigned = await handle(post('booking', raw), ENV, { fetch: fake })
  const forged = await handle(post('booking', raw, { 'x-cal-signature-256': await hmacHex('wrong', raw) }), ENV, { fetch: fake })
  expect('an unsigned or wrongly signed webhook is refused', unsigned.status === 401 && forged.status === 401 && log.rpc.length === 0)
  const r = await handle(post('booking', raw, { 'x-cal-signature-256': sig }), ENV, { fetch: fake })
  const filed = log.rpc[0]
  expect('a signed booking is filed as hot, with its times, and asks for a lead', r.status === 200 && filed.kind === 'booking' && filed.tier === 'hot'
    && filed.meta.start === '2027-01-06T10:00:00.000Z' && filed.create_lead === true && filed.from_email === 'jo@harlowplumbing.co.uk')
  const viaHeader = await handle(post('booking', raw, { 'x-intake-secret': ENV.BOOKING_SECRET }), ENV, { fetch: fake })
  expect('the secret in a custom header works too', viaHeader.status === 200)
  const cancel = JSON.stringify({ ...payload, triggerEvent: 'BOOKING_CANCELLED' })
  await handle(post('booking', cancel, { 'x-cal-signature-256': await hmacHex(ENV.BOOKING_SECRET, cancel) }), ENV, { fetch: fake })
  const last = log.rpc.at(-1)
  expect('a cancellation is a change, not a new lead', last.kind === 'booking_change' && last.create_lead === false && /Cancelled the call/.test(last.reasons[0]))
  const ping = JSON.stringify({ triggerEvent: 'PING' })
  const p = await handle(post('booking', ping, { 'x-cal-signature-256': await hmacHex(ENV.BOOKING_SECRET, ping) }), ENV, { fetch: fake })
  expect('Cal.com\'s test ping is answered without filing anything', p.status === 200 && (await p.json()).ping === true)
}

section('Status, for the CRM')
{
  const asTeam = stand({ user: { id: 'u1', app_metadata: { team: true } } })
  const r = await handle(post('status', {}, { authorization: 'Bearer t' }), { ...ENV, MAIL_API_KEY: '' }, { fetch: asTeam.fake })
  const s = await r.json()
  expect('the team sees what is switched on, and why not', r.status === 200 && s.email === true && s.booking === true && s.confirmations.on === false && /MAIL_API_KEY/.test(s.confirmations.reason))
  const outsider = stand({ user: { id: 'u2', app_metadata: {} } })
  const r2 = await handle(post('status', {}, { authorization: 'Bearer t' }), ENV, { fetch: outsider.fake })
  expect('an account that is not on the team is refused', r2.status === 403)
  expect('and nobody signed out learns anything', (await handle(post('status', {}), ENV, { fetch: asTeam.fake })).status === 401)
  expect('no answer carries a secret', !JSON.stringify(s).includes('secret-for-tests') && !JSON.stringify(s).includes('re_test'))
  const withLink = await (await handle(post('status', {}, { authorization: 'Bearer t' }), { ...ENV, BOOKING_URL: 'https://cal.com/nabl/30min' }, { fetch: asTeam.fake })).json()
  expect('the public booking link is passed on for reply drafts; a link that is not https is not', withLink.booking_url === 'https://cal.com/nabl/30min'
    && (await (await handle(post('status', {}, { authorization: 'Bearer t' }), { ...ENV, BOOKING_URL: 'http://cal.com/x' }, { fetch: asTeam.fake })).json()).booking_url === '')
}

section('Odds and ends')
expect('secrets compare whole, and different lengths never match', sameSecret('abc', 'abc') && !sameSecret('abc', 'abd') && !sameSecret('abc', 'abcd') && !sameSecret('', ''))
{
  const { fake } = stand()
  const get = await handle(new Request('https://fn.test/functions/v1/inbound-intake/form', { method: 'GET' }), ENV, { fetch: fake })
  const nowhere = await handle(post('nowhere', {}, SITE), ENV, { fetch: fake })
  expect('only POST, and only the four routes', get.status === 405 && nowhere.status === 404)
}

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
