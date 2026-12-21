/* ============================================================
   HOW FAR DOWN THE HOME PAGE A VISIT GOT: the rules, apart from the
   tracker (analytics.js), so that a check can read them without a
   browser or the site's settings.

   Every id in ORDER must be on the database's list of sections
   (site_events_section_check, 202612210900_site_events_names.sql), or
   the visit's event is refused and nothing at all is recorded.
   scripts/check-site-events.mjs checks they match, and that each id is
   still a section on the page.
   ============================================================ */

/* The home page's sections, in document order. see-it-work is the
   anchor at the top of what-we-do, so a visit that only glimpses the
   products still counts for more than the hero. */
export const ORDER = [
  'hero', 'see-it-work', 'what-we-do', 'about', 'how-we-work',
  'cases', 'pricing', 'other-services', 'insights', 'contact',
]

/* A section counts as reached once 40% of it is on screen, or, for one
   taller than two and a half screens, once it fills 40% of the screen.
   40% of a section ten screens tall is never on screen at once
   (what-we-do, with its scrolling product stage), so on the ratio alone
   it would never count. */
export const reached = (ratio, seenHeight, screenHeight) =>
  ratio >= 0.4 || (screenHeight > 0 && seenHeight >= 0.4 * screenHeight)

/* Steps of 2.5% between 0 and 40%, so the observer reports a tall
   section while it fills the screen, not only as it enters and leaves:
   a section ten screens tall never passes 10%. */
export const STEPS = Array.from({ length: 17 }, (_, i) => i / 40)
