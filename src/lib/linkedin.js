/* ============================================================
   LINKEDIN: the profile address, the drafts and the search link.

   Nothing here touches LinkedIn. The CRM drafts a message, the database's
   gate decides whether it may be sent, and a person sends it by hand from
   their own account. LinkedIn is never read by software here: its terms ban
   scraping and automated messaging, and the content brief says not to get
   round a platform's rules.

   Why a LinkedIn message needs the person's own OK, even at a company:
   the ICO counts a direct message on a social network as electronic mail
   (PECR regulation 22), and its business-to-business guidance says someone
   on a professional networking site is there in a personal capacity. So the
   rule that lets us email a company's staff does not reach their LinkedIn
   account. See business/07-crm/linkedin-messaging-assessment-2026-12.md.
   ============================================================ */

/* The same rules as public.linkedin_profile in
   supabase/migrations/202612201000_linkedin_channel.sql, so a consent and a
   stop match however the address was copied. The compliance harness runs
   both over the same addresses and fails if they disagree.

   Only spaces, tabs and line breaks are trimmed, as btrim(E' \t\r\n') does,
   and [\s\S] stands in for Postgres's ".", which matches a line break too. */
const PROFILE = /^(?:https?:\/\/)?(?:[a-z]{1,3}\.)?linkedin\.com\/in\/([a-z0-9%_-]{3,200})(?:[/?#][\s\S]*)?$/

export function linkedinProfile(raw) {
  const s = String(raw ?? '').replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, '').toLowerCase()
  const m = s.match(PROFILE)
  return m ? `linkedin.com/in/${m[1]}` : null
}

/* Where a profile address opens. Always https://www., whatever was pasted. */
export const profileUrl = (profile) => (profile ? `https://www.${profile}` : '')

/* LinkedIn's own people search, opened in a new tab for a person to look
   through. The CRM learns nothing from it: the profile address is copied back
   by hand. */
export function peopleSearchUrl(name, company) {
  const words = [name, company].map((w) => String(w || '').trim()).filter(Boolean).join(' ')
  return `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(words)}`
}

/* A connection note's length limit. LinkedIn does not publish it in one
   place; the figures most sources agree on (December 2026) are 200
   characters on a free account and 300 on Premium. The counter warns at 200
   and refuses nothing: the person sending knows which account they have. */
export const NOTE_LIMIT = { free: 200, premium: 300 }

const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || ''
const signOff = (sender) => (String(sender || '').trim() ? `${String(sender).trim().split(/\s+/)[0]} at n.abl` : 'n.abl')

/* Short and plain: it goes to someone who has said yes, so it says that, says
   who it is from, and says how to stop. No pitch: the message that follows
   carries the substance. */
export function connectionNote({ contactName, company, sender }) {
  const hi = firstName(contactName) ? `Hi ${firstName(contactName)}, thanks` : 'Thanks'
  const about = String(company || '').trim() ? ` for ${String(company).trim()}` : ''
  return `${hi} for saying I could message you here. Connecting so I can send over the idea${about}. ${signOff(sender)} (just say if you'd rather I didn't)`
}

/* The message itself. The middle line is what the team wrote about the
   business, when it is short enough to read as a sentence; a long list of
   signals is left out rather than pasted in. Every message ends with who it
   is from and how to say stop (PECR regulation 23): on LinkedIn, a reply. */
export function linkedinMessage({ contactName, company, sender, context }) {
  const name = firstName(contactName)
  const about = String(context || '').trim()
  const lines = [
    name ? `Hi ${name},` : 'Hi,',
    '',
    `Thanks for saying I could message you here${String(company || '').trim() ? ` about ${String(company).trim()}` : ''}.`,
  ]
  if (about && about.length <= 280) lines.push('', about)
  lines.push(
    '',
    'At n.abl we take a job that is costing a business time or accuracy and build the right fix for it: sometimes an automation, sometimes a small piece of software, sometimes the tool you already pay for set up properly. Fixed price, agreed before we start.',
    '',
    'Would a short call next week be useful?',
    '',
    signOff(sender),
    'n.abl · nabl.agency',
    '',
    "If you'd rather I didn't message you here, just reply and say so, and I won't again.",
  )
  return lines.join('\n')
}
