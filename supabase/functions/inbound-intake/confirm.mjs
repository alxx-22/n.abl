/* ============================================================
   The form's confirmation email, and the one mail provider behind it.

   A reply to the person's own request: it says the message arrived, who
   will answer, and offers two ways to move faster (book a time, or open a
   WhatsApp chat, which they start, so it is free and their choice). No
   marketing, no tracking pixel, no promise of how fast the reply comes.

   Sent through Resend (free plan: 3,000 a month, 100 a day, received mail
   counted too). MAIL_API_KEY holds its key; until it does, nothing is sent
   and the inbox says so. Another provider is one function here.
   ============================================================ */

const RESEND = 'https://api.resend.com/emails'

export function mailSettings(env) {
  const key = String(env.MAIL_API_KEY ?? '').trim()
  const on = /^re_[A-Za-z0-9_-]{8,}$/.test(key)
  return {
    on,
    reason: on ? null : key ? 'MAIL_API_KEY is not a Resend key (they start re_).' : 'No mail key yet: add MAIL_API_KEY to switch confirmations on.',
    key,
    from: String(env.MAIL_FROM ?? '').trim() || 'n.abl <hello@nabl.agency>',
    replyTo: String(env.MAIL_REPLY_TO ?? '').trim() || 'hello@nabl.agency',
    bookingUrl: safeUrl(env.BOOKING_URL),
    whatsapp: String(env.WHATSAPP_NUMBER ?? '').replace(/[^\d]/g, ''),
  }
}

function safeUrl(raw) {
  try {
    const u = new URL(String(raw ?? '').trim())
    return u.protocol === 'https:' ? u.toString() : ''
  } catch { return '' }
}

/* A WhatsApp link the person opens themselves: a chat they start costs
   nothing and is plainly their choice. */
export function whatsappLink(number, text) {
  const n = String(number ?? '').replace(/[^\d]/g, '')
  if (n.length < 10 || n.length > 15) return ''
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

export function firstName(name) {
  const first = String(name ?? '').trim().split(/\s+/)[0] ?? ''
  // A name with digits or symbols in it is not one to greet anyone by.
  return /^[\p{L}][\p{L}'’-]{0,30}$/u.test(first) ? first : ''
}

/** The confirmation for one form entry. */
export function confirmationFor(message, cfg) {
  const name = firstName(message.from_name)
  const quote = String(message.body ?? '').trim().replace(/\s+/g, ' ')
  const shown = quote.length > 300 ? `${quote.slice(0, 297)}…` : quote
  const wa = cfg.whatsapp ? whatsappLink(cfg.whatsapp, `Hi n.abl, I've just sent a message through your website (${name || 'from the form'}).`) : ''

  const lines = [
    name ? `Hi ${name},` : 'Hello,',
    '',
    'Thanks for getting in touch with n.abl. This is a quick note to say your message reached us. Alex will reply to you personally.',
  ]
  if (cfg.bookingUrl || wa) {
    lines.push('', 'If you would rather not wait:')
    if (cfg.bookingUrl) lines.push(`- Pick a time for a free 30-minute call: ${cfg.bookingUrl}`)
    if (wa) lines.push(`- Or message us on WhatsApp: ${wa}`)
  }
  if (shown) lines.push('', 'What you sent:', `"${shown}"`)
  lines.push(
    '', 'n.abl', 'hello@nabl.agency',
    '', 'You are getting this one email because you used the form at nabl.agency. It does not add you to any list.',
  )

  const p = (s) => `<p style="margin:0 0 14px">${s}</p>`
  const html = [
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#1c1916;max-width:560px">',
    p(esc(name ? `Hi ${name},` : 'Hello,')),
    p('Thanks for getting in touch with n.abl. This is a quick note to say your message reached us. Alex will reply to you personally.'),
    cfg.bookingUrl || wa ? p('If you would rather not wait:') : '',
    cfg.bookingUrl ? p(`<a href="${esc(cfg.bookingUrl)}" style="color:#7a3d12">Pick a time for a free 30-minute call</a>`) : '',
    wa ? p(`<a href="${esc(wa)}" style="color:#7a3d12">Message us on WhatsApp</a>`) : '',
    shown ? p(`What you sent:<br><span style="color:#4a443d">“${esc(shown)}”</span>`) : '',
    p('n.abl<br><a href="mailto:hello@nabl.agency" style="color:#7a3d12">hello@nabl.agency</a>'),
    `<p style="margin:18px 0 0;font-size:12px;color:#5e574f">You are getting this one email because you used the form at nabl.agency. It does not add you to any list.</p>`,
    '</div>',
  ].join('')

  return {
    subject: 'We have your message | n.abl',
    text: lines.join('\n'),
    html,
  }
}

/**
 * Send one email. Resolves to { ok, id } or { ok: false, error, retry }.
 * The idempotency key makes a retry within a day a no-op at Resend.
 */
export async function sendMail({ to, subject, text, html, idempotencyKey }, cfg, { fetch: fetchImpl = fetch } = {}) {
  if (!cfg.on) return { ok: false, error: cfg.reason, retry: false }
  let res
  try {
    res = await fetchImpl(RESEND, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${cfg.key}`,
        'content-type': 'application/json',
        ...(idempotencyKey ? { 'idempotency-key': String(idempotencyKey).slice(0, 256) } : {}),
      },
      body: JSON.stringify({
        from: cfg.from,
        to: [to],
        subject,
        text,
        html,
        reply_to: cfg.replyTo,
        tags: [{ name: 'kind', value: 'form_confirmation' }],
      }),
    })
  } catch (e) {
    return { ok: false, error: 'Could not reach the mail service.', retry: true }
  }
  const data = await res.json().catch(() => ({}))
  if (res.ok && data?.id) return { ok: true, id: String(data.id) }
  // The provider's message, never the key or the request.
  const said = String(data?.message ?? data?.error ?? '').slice(0, 200)
  return { ok: false, error: `The mail service said no (${res.status}${said ? `: ${said}` : ''}).`, retry: res.status === 429 || res.status >= 500 }
}
