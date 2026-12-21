-- ============================================================
-- SITE EVENTS: the names and sections the site sends today
--
-- site_events takes a closed list of event names and section ids
-- (202608160002_site_events.sql), and the list stopped matching the
-- site. Since then three things the site sends have been refused by
-- the database. The visitor never noticed, which is by design (a
-- measurement failure must never show), and neither did anyone else:
--
--   * cta_services   the booking button on /services (Services.jsx),
--                    added with that page. Its form_open, sent straight
--                    after, landed, so those bookings looked as if they
--                    came from nowhere.
--   * see-it-work    two of the home page's sections in the depth
--   * other-services list (src/lib/analytics.js, ORDER) since the site
--                    was repositioned on 29 September. A visit whose
--                    deepest section was either one recorded nothing:
--                    the live table has no row for either.
--
-- And one the site sends from now on:
--
--   * insights       the latest articles on the home page
--                    (LatestArticles.jsx), between other-services and
--                    contact. It shows only once an article is up.
--
-- The old section ids (pillars, why-nabl, toolkit, credits) stay on the
-- list: the table holds rows with them, from the site before
-- September, and a check has to accept every row already there.
--
-- scripts/check-site-events.mjs fails if the site's code sends a name
-- or a section this list does not have, so they cannot drift apart
-- again unnoticed.
--
-- Safe to run twice.
-- ============================================================

alter table public.site_events drop constraint if exists site_events_name_check;
alter table public.site_events add constraint site_events_name_check check (name in (
  'cta_primary',      -- home, hero: book a free discovery call
  'cta_secondary',    -- home, hero: see how we help
  'cta_final',        -- home, contact section: book a discovery call
  'cta_services',     -- /services: book a discovery call
  'cta_email',        -- mailto link
  'form_open',        -- discovery modal opened
  'form_submit',      -- submitted, before the network call
  'form_success',     -- provider accepted it
  'form_error',       -- provider rejected it, or the network failed
  'section_reach'     -- deepest section reached, sent once per page load
));

alter table public.site_events drop constraint if exists site_events_section_check;
alter table public.site_events add constraint site_events_section_check check (section is null or section in (
  -- the home page's sections, in the order they appear
  'hero', 'see-it-work', 'what-we-do', 'about', 'how-we-work',
  'cases', 'pricing', 'other-services', 'insights', 'contact',
  -- sections of the site before September, kept for the rows that have them
  'pillars', 'why-nabl', 'toolkit', 'credits'
));
