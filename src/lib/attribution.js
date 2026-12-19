/* ============================================================
   WHICH LINK BROUGHT THEM, FOR AN ENQUIRY ONLY

   Our posts link here with utm_ tags (utm_source=linkedin,
   utm_campaign=<the piece's code>…), so an enquiry can be traced back to
   the post that earned it. The tags are read once, when the page first
   loads, and held in this module's memory: no cookie, no storage, gone
   when the tab closes. They go nowhere unless the visitor sends the
   enquiry form, and then only with what they chose to send.

   Anonymous site events (analytics.js) never carry them: those stay free
   of query strings, as the privacy policy says.
   ============================================================ */

const KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']
const SAFE = /^[\w.\-~+ ]{1,120}$/

function read() {
  if (typeof window === 'undefined') return {}
  try {
    const params = new URLSearchParams(window.location.search)
    const out = {}
    for (const k of KEYS) {
      const v = params.get(k)
      if (v && SAFE.test(v)) out[k] = v
    }
    return out
  } catch {
    return {}
  }
}

const LANDING = read()

/** The utm_ tags the visit arrived with, if any. */
export const landingTags = () => ({ ...LANDING })
