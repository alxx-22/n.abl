/* What the LinkedIn module keeps from a public jobs-search page: the
   advert's id, title, company, place and date. No person, no profile,
   no contact detail. Pure, so scripts/check-job-signals.mjs tests it on
   a saved card. */

import { keep } from '../../supabase/functions/job-signals/boards.mjs'

const text = (html) => String(html ?? '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'")
  .replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()

/** The job cards on linkedin.com/jobs/search (signed out). */
export function parseJobCards(html) {
  const out = []
  const cards = String(html ?? '').split(/<li\b/).slice(1)
  for (const card of cards) {
    const id = (card.match(/urn:li:jobPosting:(\d+)/) ?? [])[1]
    if (!id) continue
    const title = text((card.match(/class="[^"]*base-search-card__title[^"]*"[^>]*>([\s\S]*?)<\/h3>/) ?? [])[1])
    const employer = text((card.match(/class="[^"]*base-search-card__subtitle[^"]*"[^>]*>([\s\S]*?)<\/h4>/) ?? [])[1])
    const location = text((card.match(/class="[^"]*job-search-card__location[^"]*"[^>]*>([\s\S]*?)<\/span>/) ?? [])[1])
    const posted = (card.match(/<time[^>]*datetime="(\d{4}-\d{2}-\d{2})"/) ?? [])[1] ?? null
    out.push({ id, title, employer, location, posted, url: `https://www.linkedin.com/jobs/view/${id}` })
  }
  return out
}

/** The cards worth uploading: selling roles a company placed itself. */
export function linkedinAdverts(html) {
  return keep(parseJobCards(html))
}

/** Signs that LinkedIn wants a person, not a script: stop at once. */
export function stopSign(html, url = '') {
  return /\/authwall|\/checkpoint\/|captcha|challenge/i.test(url)
    || /<title>[^<]*(?:Security Verification|Sign Up|Log In|Sign in)[^<]*<\/title>/i.test(String(html ?? ''))
}
