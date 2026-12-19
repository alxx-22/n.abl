/* ============================================================
   Sorting what arrives, with rules a person can read.

   Every message gets a kind (what it is), a tier (how much of the team's
   time it deserves) and the reasons, in words, so the inbox can say why
   without anyone trusting a black box. No model is asked: this runs on
   every message, it must be free and instant, and the rules are better
   written down than guessed at.

   Tiers:
     hot         a real enquiry with a fit and a reason to move now
     warm        a real enquiry, worth a reply today
     cold        real, but thin: little fit or little to go on
     not_a_lead  job seekers, sales pitches, auto-replies, bounces, "stop"
     spam        spam

   The words come from what n.abl sells (business/19-content/brand-memory
   and the services pages): Microsoft 365, spreadsheets, Power Platform,
   CRMs, reporting, automation, websites, integrations and the phone
   receptionist.
   ============================================================ */

const FREE_MAIL = new Set([
  'gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'hotmail.co.uk', 'live.com', 'live.co.uk',
  'msn.com', 'yahoo.com', 'yahoo.co.uk', 'ymail.com', 'icloud.com', 'me.com', 'mac.com', 'aol.com',
  'btinternet.com', 'btopenworld.com', 'sky.com', 'virginmedia.com', 'talktalk.net', 'tiscali.co.uk',
  'ntlworld.com', 'blueyonder.co.uk', 'protonmail.com', 'proton.me', 'gmx.com', 'gmx.co.uk', 'mail.com',
  'zoho.com', 'fastmail.com', 'hey.com', 'yandex.com', 'qq.com',
])

/* Kept in step with public.inbound_free_mail(); the check script compares
   the two lists. */
export const FREE_MAIL_DOMAINS = [...FREE_MAIL]

export const domainOf = (email) => String(email ?? '').toLowerCase().trim().split('@')[1] ?? ''
export const isFreeMail = (email) => FREE_MAIL.has(domainOf(email))

/* What we sell, as the words people use for it. Each group counts once. */
export const FIT = [
  { id: 'm365', label: 'Microsoft 365', re: /\b(microsoft 365|office 365|m365|o365|sharepoint|onedrive|outlook|teams|exchange online|intune)\b/i },
  { id: 'sheets', label: 'spreadsheets', re: /\b(excel|spreadsheets?|google sheets|macros?|vba|pivot tables?|workbooks?)\b/i },
  { id: 'power', label: 'Power Platform', re: /\b(power ?platform|power ?automate|power ?apps|power ?bi|dataverse|copilot studio|flow automation)\b/i },
  { id: 'crm', label: 'a CRM', re: /\b(crm|hubspot|salesforce|dynamics( 365)?|pipedrive|zoho crm|customer (database|records)|sales pipeline)\b/i },
  { id: 'reports', label: 'reporting', re: /\b(reports?|reporting|dashboards?|kpis?|business intelligence|analytics|management information)\b/i },
  { id: 'automation', label: 'automation', re: /\b(automat\w*|workflows?|zapier|make\.com|manual (work|process|entry)|double entry|re-?keying|admin (time|work|burden)|paperwork)\b/i },
  { id: 'web', label: 'a website', re: /\b(websites?|web ?site|landing pages?|online booking|web ?forms?|shopify|wordpress|squarespace|wix)\b/i },
  { id: 'integration', label: 'joining systems up', re: /\b(integrat\w*|apis?|connect(ing)? (our|the) systems|sync(ing)?|xero|quickbooks|sage)\b/i },
  { id: 'phones', label: 'phone answering', re: /\b(voice agents?|receptionist|answer(ing)? (the )?(phone|calls)|missed calls?|phone calls?|call handling|chat ?bots?|virtual assistant for (our )?customers)\b/i },
  { id: 'ops', label: 'quotes, invoices or bookings', re: /\b(quotes?|quoting|invoices?|invoicing|bookings?|scheduling|rota|job sheets?|stock|inventory|purchase orders?)\b/i },
]

const INTENT = /\b(quote|pricing|price|cost|how much|budget|asap|urgent|this (week|month|quarter)|start (soon|asap|in)|book (a|the) call|call me|ring me|meet|meeting|can you help|need help|looking for (someone|help|a partner)|we need|we('| a)re looking)\b/i
const IDLE = /\b(just (curious|browsing|wondering)|student|dissertation|survey|research project|school project|for (my|a) (course|assignment))\b/i
const UK = /(\.uk\b|\+44|\b0(1|2|3|7)\d{3}\s?\d{3}\s?\d{3,4}\b|\b(london|manchester|birmingham|leeds|bristol|nottingham|leicester|loughborough|derby|sheffield|liverpool|glasgow|edinburgh|cardiff|belfast|uk|united kingdom|england|scotland|wales)\b)/i

const JOB = /\b(cv|resume|résumé|curriculum vitae|internship|work experience|placement|graduate (role|job|scheme)|vacanc(y|ies)|job (opportunit\w*|opening|application)|(any|are you) hiring|looking for (a|an) (job|role|position)|apply(ing)? for (a|the) (role|position|job))\b/i
const PITCH = /\b(seo services?|rank (your|on) (website|google)|first page of google|backlinks?|guest posts?|link ?building|web design services|we (are|'re) (a|an) (leading|top|award)|lead generation (services|agency)|outsourc\w*|offshore (team|developers)|white ?label|virtual assistants? (services|for hire)|increase your (sales|traffic|leads)|book more (meetings|appointments) for you|partnership opportunity|sponsored (post|content)|i came across your (website|company) and)\b/i
const SPAM = /\b(bitcoin|crypto(currency)?|forex|casino|betting|viagra|cialis|loan (offer|approval)|payday|inheritance|lottery|winner|claim your prize|wire transfer|investment opportunity|telegram|whatsapp me at|adult|xxx|onlyfans)\b/i
const STOP = /\b(unsubscribe|opt(-| )?out|remove (me|us|my (email|address|details))|take (me|us) off|stop (emailing|contacting|messaging|sending)|do not (contact|email)|don'?t (contact|email) (me|us)|no (more|further) (emails|contact)|not to (contact|email))\b/i
const AUTO_SUBJECT = /^\s*(automatic reply|auto(-| )?reply|auto(-| )?response|out of (the )?office|ooo\b|away from (the )?office|on (annual )?leave|i am (currently )?out|thank you for your (email|message)[.!]?\s*$)/i
const BOUNCE_SUBJECT = /\b(undeliver(able|ed)|delivery (status notification|has failed|failure)|mail delivery (failed|subsystem)|returned mail|failure notice|could not be delivered|message not delivered)\b/i
const BOUNCE_FROM = /^(mailer-daemon|postmaster|mail-daemon|bounce[s]?)@/i

const POSITIVE = /\b(interested|sounds (good|great|interesting)|let'?s (talk|chat|speak|meet)|happy to (talk|chat|speak|meet)|tell me more|more (info|information|details)|keen|yes please|when (are you|would you be) (free|available)|can we (talk|chat|speak|meet)|book (a|in)|call (me|us)|how much|what (would|does) it cost|send (me|us|over) (a|the|some))\b/i
const NEGATIVE = /\b(not interested|no thanks|no thank you|not for us|not at (this|the moment|present)|we('re| are) (fine|ok|okay|sorted|happy)( as we are| with)?|already (have|use|got)|not (the )?right time|please don'?t|wrong person)\b/i

const words = (s) => String(s ?? '').split(/\s+/).filter(Boolean).length

/* The part of an email the sender wrote, without the message they were
   replying to. Our own outreach, quoted underneath, would otherwise be
   scored as if they had said it. Cut at the first quote marker. */
const QUOTE_START = [
  /^\s*On .{4,200}wrote:\s*$/im,                        // Gmail, Apple Mail
  /^\s*-{2,}\s*Original Message\s*-{2,}/im,            // Outlook, older
  /^\s*From:\s.+\n\s*(Sent|Date):\s.+/im,               // Outlook
  /^\s*_{8,}\s*$/m,                                     // Outlook's rule
  /^\s*>/m,                                             // plain quoting
]
export function newPart(text) {
  const s = String(text ?? '')
  let cut = s.length
  for (const re of QUOTE_START) {
    const m = re.exec(s)
    if (m && m.index < cut) cut = m.index
  }
  return s.slice(0, cut).trim()
}
const linkCount = (s) => (String(s ?? '').match(/https?:\/\/|www\./gi) ?? []).length

/* How the form's "type of business" answers read: the ones that are
   squarely what n.abl works with lift a little. */
const GOOD_TYPES = /\b(trade|construction|professional|services|agency|retail|hospitality|property|estate|events|manufactur|logistics|wholesale|clinic|practice|charity)\b/i

/**
 * @param {object} m
 *   channel: 'form' | 'email' | 'booking'
 *   from_email, from_name, company, subject, body, business_type
 *   headers: { auto_submitted, precedence, list_id, in_reply_to, references, x_autoreply }
 *   known: true when the sender is a contact we already hold (a reply)
 * @returns {{ kind: string, tier: string, score: number, reasons: string[] }}
 */
export function qualify(m) {
  const subject = String(m.subject ?? '')
  const body = String(m.body ?? '')
  const text = `${subject}\n${body}`
  const email = String(m.from_email ?? '').toLowerCase()
  const domain = domainOf(email)
  const h = m.headers ?? {}
  const reasons = []

  // Bookings are the clearest signal there is.
  if (m.channel === 'booking') {
    if (m.booking_change) return { kind: 'booking_change', tier: 'warm', score: 70, reasons: [m.booking_change] }
    return { kind: 'booking', tier: 'hot', score: 95, reasons: ['Booked a call'] }
  }

  // Machines first: auto-replies and bounces are never a person's time.
  if (BOUNCE_FROM.test(email) || BOUNCE_SUBJECT.test(subject)) {
    return { kind: 'bounce', tier: 'not_a_lead', score: 0, reasons: ['Looks like a bounce: check which address failed and mark it in the lead'] }
  }
  const autoHeader = (h.auto_submitted && !/^no$/i.test(h.auto_submitted)) || /^(auto_reply|bulk|junk|list)$/i.test(h.precedence ?? '') || h.x_autoreply
  if (autoHeader || AUTO_SUBJECT.test(subject)) {
    return { kind: 'auto_reply', tier: 'not_a_lead', score: 0, reasons: ['An automatic reply'] }
  }
  // The Worker marks Web3Forms' copy of a form entry (sent_by), and gives the
  // person who filled the form in as the sender.
  if (m.sent_by === 'web3forms') {
    return { kind: 'form_copy', tier: 'not_a_lead', score: 0, reasons: ['Web3Forms\' email copy of a form entry'] }
  }

  // "Please stop" outranks everything below: it is acted on at once.
  if (STOP.test(text) && words(body) < 120) {
    return { kind: 'unsubscribe', tier: 'not_a_lead', score: 0, reasons: ['Asks not to be contacted: the address is now on the suppression list'] }
  }

  const links = linkCount(body)
  if (SPAM.test(text) || links > 6 || /[\u0400-\u04FF]{12,}/.test(text)) {
    return { kind: 'spam', tier: 'spam', score: 0, reasons: [SPAM.test(text) ? 'Spam words' : links > 6 ? `${links} links` : 'Script and words of a spam run'] }
  }
  if (PITCH.test(text)) {
    return { kind: 'supplier_pitch', tier: 'not_a_lead', score: 5, reasons: ['Selling something to us'] }
  }
  if (JOB.test(text)) {
    return { kind: 'job_seeker', tier: 'not_a_lead', score: 5, reasons: ['Looking for work, not buying'] }
  }

  // A reply from someone we have already written to.
  if (m.known && m.channel === 'email') {
    const replyish = /^\s*(re|aw|sv|antw)\s*:/i.test(subject) || h.in_reply_to || h.references
    if (NEGATIVE.test(body)) {
      return { kind: 'reply', tier: 'cold', score: 20, reasons: ['A reply from a contact', 'Says no, or not now'] }
    }
    if (POSITIVE.test(body)) {
      return { kind: 'reply', tier: 'hot', score: 90, reasons: ['A reply from a contact', 'Wants to talk, or asks about price'] }
    }
    return { kind: 'reply', tier: 'warm', score: 65, reasons: [replyish ? 'A reply from a contact' : 'From a contact we hold'] }
  }

  // An enquiry: score what is there.
  let score = 40
  const fits = FIT.filter((f) => f.re.test(text))
  if (fits.length) {
    score += Math.min(30, fits.length * 8)
    reasons.push(`Mentions ${listOf(fits.map((f) => f.label))}`)
  } else {
    score -= 5
    reasons.push('Nothing in it we sell, by name')
  }

  if (domain && !FREE_MAIL.has(domain)) { score += 10; reasons.push(`Business address (${domain})`) }
  else if (domain) reasons.push('Personal email address')

  if (String(m.company ?? '').trim()) score += 5
  if (UK.test(`${text}\n${domain}\n${m.company ?? ''}`)) { score += 5; reasons.push('In the UK') }
  if (GOOD_TYPES.test(String(m.business_type ?? ''))) score += 5

  if (INTENT.test(text)) { score += 12; reasons.push('Asks for a call, a price or a start') }
  if (IDLE.test(text)) { score -= 20; reasons.push('Sounds like study or curiosity, not a need') }

  const n = words(body)
  if (n < 4) { score -= 15; reasons.push('Too short to tell') }
  else if (n >= 40) { score += 5; reasons.push('Explains the problem') }

  score = Math.max(0, Math.min(100, Math.round(score)))
  const tier = score >= 72 ? 'hot' : score >= 52 ? 'warm' : 'cold'
  return { kind: 'enquiry', tier, score, reasons: reasons.slice(0, 6) }
}

function listOf(items) {
  if (items.length <= 1) return items[0] ?? ''
  if (items.length === 2) return `${items[0]} and ${items[1]}`
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`
}
