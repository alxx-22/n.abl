/* Mail for the team, handed on from Cloudflare Email Routing.

   IONOS keeps hello@nabl.agency's mailbox exactly as it is and forwards a
   copy of each message to an address on a subdomain whose mail Cloudflare
   receives (Email Routing, "send to a Worker": this one). Here the copy is
   read, cut down to what the inbox needs, and posted to the inbound-intake
   function with a shared secret. No mailbox password is stored anywhere.

   Nothing here ever rejects or bounces a message. The original is safe in
   the IONOS mailbox; a failure here is logged and the copy is dropped, so a
   fault on our side can never send a bounce back to whoever wrote in.

   Plain JavaScript beside index.ts so Node can test it
   (scripts/check-worker-email.mjs). */

import PostalMime from 'postal-mime'

const MAX_TEXT = 20000

const first = (list) => (Array.isArray(list) ? list.find((a) => a && a.address) : null) ?? null
const header = (parsed, key) => parsed.headers?.find((h) => h.key === key)?.value ?? ''

/* A message's words without its markup, for the rare email with no text
   part. Not a sanitiser: the result is stored as text and shown as text. */
export function textFromHtml(html) {
  return String(html ?? '')
    .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n\s*\n+/g, '\n\n')
    .trim()
}

/** What the intake function is sent for one parsed message. */
export function intakePayload(parsed, envelope = {}) {
  const from = parsed.from?.address ? parsed.from : null
  const viaForm = /@([a-z0-9-]+\.)*web3forms\.com$/i.test(from?.address ?? '')
  // Web3Forms' copy of a form entry is "from" Web3Forms; the person is in Reply-To.
  const person = viaForm ? first(parsed.replyTo) ?? from : from
  const text = parsed.text?.trim() ? parsed.text : textFromHtml(parsed.html)
  return {
    message_id: String(parsed.messageId ?? '').slice(0, 400),
    from_email: String(person?.address ?? envelope.from ?? '').toLowerCase().slice(0, 320),
    from_name: String(person?.name ?? '').slice(0, 200),
    sent_by: viaForm ? 'web3forms' : undefined,
    to: String(envelope.to ?? first(parsed.to)?.address ?? '').toLowerCase().slice(0, 320),
    subject: String(parsed.subject ?? '').slice(0, 500),
    text: String(text ?? '').slice(0, MAX_TEXT),
    date: parsed.date ?? null,
    attachments: Array.isArray(parsed.attachments) ? parsed.attachments.length : 0,
    headers: {
      auto_submitted: header(parsed, 'auto-submitted'),
      precedence: header(parsed, 'precedence'),
      in_reply_to: String(parsed.inReplyTo ?? '').slice(0, 400),
      references: String(parsed.references ?? '').slice(0, 400),
      x_autoreply: Boolean(header(parsed, 'x-autoreply') || header(parsed, 'x-autorespond')),
    },
  }
}

const value = async (s) => (typeof s === 'string' ? s : s && typeof s.get === 'function' ? await s.get() : '')

/**
 * The Worker's email handler. Resolves to what happened, for the log and
 * the tests; it never throws and never rejects the message.
 */
export async function handleEmail(message, env, { fetch: fetchImpl = fetch } = {}) {
  const url = String(env.INTAKE_URL ?? '').trim()
  const key = await value(env.INTAKE_SECRET).catch(() => '')
  if (!url || !key) {
    console.log('inbound email: not set up (INTAKE_URL or INTAKE_SECRET missing); dropped the copy')
    return { forwarded: false, reason: 'not set up' }
  }
  try {
    const parsed = await PostalMime.parse(message.raw)
    const payload = intakePayload(parsed, { from: message.from, to: message.to })
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-intake-secret': key },
      body: JSON.stringify(payload),
    })
    if (!res.ok) {
      console.error('inbound email: intake answered', res.status)
      return { forwarded: false, reason: `intake ${res.status}` }
    }
    return { forwarded: true }
  } catch (err) {
    console.error('inbound email: could not hand on a message:', String(err?.message ?? err).slice(0, 200))
    return { forwarded: false, reason: 'error' }
  }
}
