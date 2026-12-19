/* ============================================================
   The inbox's judgement calls, apart from the screen, so they can be
   tested in Node (scripts/check-inbox-view.mjs).

   Nothing here sends. A reply is drafted for a person to copy into their
   own mail, and a stage move is offered as a button; the CRM's ordinary
   save does it, so the lead record and the pipeline log agree.
   ============================================================ */

export const TIERS = [
  { id: 'hot', label: 'Hot', help: 'A real enquiry with a fit and a reason to move now' },
  { id: 'warm', label: 'Warm', help: 'A real enquiry, worth a reply today' },
  { id: 'cold', label: 'Cold', help: 'Real, but thin: little fit or little to go on' },
  { id: 'not_a_lead', label: 'Not a lead', help: 'Job seekers, sales pitches, auto-replies, bounces, opt-outs' },
  { id: 'spam', label: 'Spam', help: 'Spam' },
]
export const TIER_LABEL = Object.fromEntries(TIERS.map((t) => [t.id, t.label]))

export const CHANNEL_LABEL = { form: 'Site form', email: 'Email', booking: 'Booking', whatsapp: 'WhatsApp' }

export const KIND_LABEL = {
  enquiry: 'Enquiry', reply: 'Reply', booking: 'Booked a call', booking_change: 'Booking changed', job_seeker: 'Job seeker',
  supplier_pitch: 'Selling to us', unsubscribe: 'Asked to stop', auto_reply: 'Automatic reply', bounce: 'Bounce',
  form_copy: 'Copy of a form entry', spam: 'Spam', other: 'Other',
}

/* The filters along the top, in the order they are reached for. "Needs
   you" is what a person should read first: new, and worth their time. */
export const FILTERS = [
  { id: 'needs', label: 'Needs you', test: (m) => m.status === 'new' && (m.tier === 'hot' || m.tier === 'warm') },
  { id: 'new', label: 'All new', test: (m) => m.status === 'new' && m.tier !== 'spam' },
  { id: 'cold', label: 'Cold', test: (m) => m.status === 'new' && m.tier === 'cold' },
  { id: 'not', label: 'Not a lead', test: (m) => m.tier === 'not_a_lead' },
  { id: 'done', label: 'Done', test: (m) => m.status !== 'new' && m.tier !== 'spam' },
  { id: 'spam', label: 'Spam', test: (m) => m.tier === 'spam' },
  { id: 'all', label: 'Everything', test: () => true },
]

export function counts(messages) {
  return Object.fromEntries(FILTERS.map((f) => [f.id, messages.filter(f.test).length]))
}

/* Where a lead should go now, given what just arrived. Never backwards
   past a stage it has already reached, and never on its own. */
const BEFORE_REPLY = ['New Lead', 'Researching', 'Ready To Contact', 'Contacted', 'Follow Up Required']
const BEFORE_MEETING = [...BEFORE_REPLY, 'Replied', 'Demo Sent']
export function suggestedMove(message, lead) {
  if (!message || !lead) return null
  const status = lead.status
  if (message.kind === 'booking' && BEFORE_MEETING.includes(status)) {
    return { stage: 'Meeting Scheduled', label: 'Move to Meeting Scheduled', why: 'They booked a call.' }
  }
  if (message.kind === 'reply' && message.tier === 'cold' && !['Won', 'Lost'].includes(status)) {
    return { stage: 'Lost', label: 'Move to Lost', why: 'They said no, or not now.' }
  }
  if ((message.kind === 'reply' || message.kind === 'enquiry') && (message.tier === 'hot' || message.tier === 'warm') && BEFORE_REPLY.includes(status)) {
    return { stage: 'Replied', label: 'Move to Replied', why: 'They wrote back.' }
  }
  return null
}

export function firstName(name) {
  const first = String(name ?? '').trim().split(/\s+/)[0] ?? ''
  return /^[\p{L}][\p{L}'’-]{0,30}$/u.test(first) ? first : ''
}

/* "Mentions spreadsheets and automation" -> "spreadsheets and automation". */
export function topicOf(message) {
  const r = (message?.reasons || []).find((x) => /^Mentions /.test(x))
  return r ? r.replace(/^Mentions /, '') : ''
}

const when = (iso) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' })
}

/**
 * A reply for a person to read, change and send from their own mail.
 * Returns null where no reply is the right reply (spam, pitches, robots).
 */
export function replyDraft(message, { bookingUrl = '', sender = 'Alex' } = {}) {
  if (!message) return null
  const hi = firstName(message.from_name) ? `Hi ${firstName(message.from_name)},` : 'Hello,'
  const topic = topicOf(message)
  const book = bookingUrl ? `If it is easier, you can pick a time here: ${bookingUrl}` : 'Let me know two or three times that suit you.'
  const subject = message.subject && !/^enquiry from the site$/i.test(message.subject)
    ? (/^\s*re:/i.test(message.subject) ? message.subject : `Re: ${message.subject}`)
    : 'Your enquiry to n.abl'
  const sign = `\n\nThanks,\n${sender}\nn.abl`

  switch (message.kind) {
    case 'enquiry':
      if (message.tier === 'cold') {
        return { subject, body: `${hi}\n\nThanks for getting in touch. So I can point you the right way, could you tell me a little more: what takes up the most time each week, and which systems you use today (for example Excel, Xero or a CRM)?${sign}` }
      }
      return { subject, body: `${hi}\n\nThanks for getting in touch${topic ? ` about ${topic}` : ''}. It sounds like something we can help with, and the quickest way to know for sure is a 30-minute call: you walk me through how it works today, and I'll tell you honestly what I would change and what it would take.\n\n${book}${sign}` }
    case 'reply':
      if (message.tier === 'cold') {
        return { subject, body: `${hi}\n\nThanks for letting me know, and for taking the time to reply. I won't follow up. If anything changes, hello@nabl.agency reaches me.${sign}` }
      }
      return { subject, body: `${hi}\n\nThanks for coming back to me. ${message.tier === 'hot' ? 'A short call is the best next step: 30 minutes, and you will leave with a clear view of what is worth doing.' : 'Happy to answer anything first, or we can talk it through on a short call.'}\n\n${book}${sign}` }
    case 'booking':
      return { subject: `Our call${message.meta?.start ? ` on ${when(message.meta.start).split(',')[0]}` : ''}`, body: `${hi}\n\nThanks for booking${message.meta?.start ? ` for ${when(message.meta.start)}` : ''}. To make the most of the time, it would help to know which tools you use today and the one job you would most like to take less time. A screenshot or a sample spreadsheet is ideal if you have one.\n\nTalk soon.${sign}` }
    case 'job_seeker':
      return { subject, body: `${hi}\n\nThank you for thinking of n.abl. We are not hiring at the moment, but I appreciate you getting in touch and wish you the best with the search.${sign}` }
    default:
      return null
  }
}

/* utm tags as a short line: "linkedin · c0042". */
export function cameFrom(message) {
  const u = message?.meta?.utm || {}
  return [u.utm_source, u.utm_medium, u.utm_campaign, u.utm_content].filter(Boolean).join(' · ')
}
