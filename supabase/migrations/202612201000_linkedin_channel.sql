-- ============================================================
-- LINKEDIN, A CHANNEL THE GATE KNOWS
--
-- The owner, December 2026: use their own LinkedIn for "the actual
-- messaging part". Nothing here sends anything and nothing here reads
-- LinkedIn. A person writes or edits the message in the CRM, records it,
-- and sends it by hand from their own account. As with every other channel,
-- the insert into marketing_sends is the check.
--
-- The law, as business/07-crm/linkedin-messaging-assessment-2026-12.md
-- (draft) reads it:
--
--   PECR regulation 22. The ICO counts a direct message on a social network
--   as electronic mail. Its business-to-business guidance says that someone
--   on a professional networking site is there in a personal, albeit
--   professional, capacity, so messaging them there is not B2B marketing.
--   The corporate-subscriber rule that lets us email a company's staff does
--   not reach a person's own LinkedIn account: a marketing message there
--   needs that person's consent, given to us, for this channel.
--
--   PECR regulation 23. Every message says who it is from and how to say
--   stop. On LinkedIn the way to say stop is a reply, and the drafts say so.
--
--   UK GDPR. A profile is a named person, so "no personal data" is never the
--   basis for a LinkedIn message.
--
-- What this adds:
--
--   'linkedin' in the channel lists of marketing_sends,
--                       marketing_suppression and marketing_consent
--   linkedin_profile    one way to write a profile address,
--                       linkedin.com/in/<name>, so a consent or a stop matches
--                       however the address was copied
--   a guard on marketing_consent
--                       a LinkedIn consent names a real profile, says how they
--                       agreed, is not dated in the future, and is recorded
--                       under the name of the person signed in
--   marketing_send_allowed, linkedin branch
--                       a profile address, a recorded consent from that
--                       profile, a basis that is not "no personal data", and
--                       every rule every channel already has
--
-- No monthly ceiling, and marketing_ceiling_guard is not redefined: its last
-- early return already lets every channel but email, post and phone through
-- uncounted, and that is right here. Each LinkedIn message goes to someone
-- who has said yes, and a consented email spends no allowance either.
--
-- A stop is recorded as on every channel, with apply_opt_out and the
-- channel 'linkedin', which suppresses the profile and closes the lead on
-- every channel.
-- ============================================================

-- ---------- the channel lists ----------
-- The three checks were written inline in 202608160003, so Postgres named
-- them <table>_channel_check (checked against the live project before this
-- was written). Dropped by name and added again with the new channel.

alter table public.marketing_sends drop constraint if exists marketing_sends_channel_check;
alter table public.marketing_sends add constraint marketing_sends_channel_check
  check (channel in ('email', 'phone', 'post', 'form', 'linkedin'));

alter table public.marketing_suppression drop constraint if exists marketing_suppression_channel_check;
alter table public.marketing_suppression add constraint marketing_suppression_channel_check
  check (channel in ('email', 'phone', 'post', 'form', 'linkedin'));

alter table public.marketing_consent drop constraint if exists marketing_consent_channel_check;
alter table public.marketing_consent add constraint marketing_consent_channel_check
  check (channel in ('email', 'phone', 'post', 'form', 'linkedin'));

-- ---------- a profile address, one way ----------
-- Accepts what a person copies from a browser: with or without https:// and
-- www. (or a country prefix such as uk.), with a trailing slash, a query, or
-- a sub-page such as /recent-activity/. Returns linkedin.com/in/<name> in
-- lower case, or NULL for anything that is not a member's profile
-- (a company page, a search, Sales Navigator). Letters, digits, hyphens,
-- underscores and percent-encoded characters, which is what LinkedIn puts in
-- a profile address, including for names outside the Latin alphabet.
-- The same rules as linkedinProfile in src/lib/linkedin.js.

create or replace function public.linkedin_profile(p text)
returns text language sql immutable
set search_path = pg_catalog as $fn$
  select 'linkedin.com/in/' || m[1]
    from (select regexp_match(lower(btrim(coalesce(p, ''), E' \t\r\n')),
            '^(?:https?://)?(?:[a-z]{1,3}\.)?linkedin\.com/in/([a-z0-9%_-]{3,200})(?:[/?#].*)?$') as m) x
   where m is not null;
$fn$;
revoke all on function public.linkedin_profile(text) from public, anon;
grant execute on function public.linkedin_profile(text) to authenticated;

-- ---------- a LinkedIn consent ----------
-- On email, a consent row matters only after a stop: someone who opted out
-- and later asked to hear from us again. On LinkedIn it is the whole basis,
-- so it has to hold up on its own: whose profile, when, how they said yes,
-- and who heard it. The guard fills in "who" from the session, so a signed-in
-- person cannot record a consent under someone else's name. Without a session
-- (an admin at the SQL console) recorded_by has to be given.
--
-- Rows are never edited or deleted: the table has no update or delete rule.
-- A consent that is withdrawn is answered by a later stop (apply_opt_out),
-- which the gate weighs by date.

create or replace function public.marketing_consent_linkedin_guard()
returns trigger language plpgsql
set search_path = public, pg_catalog as $fn$
declare
  v_profile text;
begin
  if new.channel is distinct from 'linkedin' then
    return new;
  end if;
  v_profile := public.linkedin_profile(new.identifier);
  if v_profile is null then
    raise exception 'not a LinkedIn profile address: % (copy it from their profile, linkedin.com/in/...)',
      left(coalesce(new.identifier, ''), 120)
      using errcode = 'check_violation';
  end if;
  if length(btrim(coalesce(new.evidence, ''))) < 8 then
    raise exception 'say how they agreed to hear from us on LinkedIn, in a few words'
      using errcode = 'check_violation';
  end if;
  if new.given_at > now() + interval '5 minutes' then
    raise exception 'a consent cannot be dated in the future'
      using errcode = 'check_violation';
  end if;
  new.recorded_by := coalesce(auth.uid(), new.recorded_by);
  if new.recorded_by is null then
    raise exception 'a LinkedIn consent is recorded under the name of the person who heard it'
      using errcode = 'check_violation';
  end if;
  new.identifier := v_profile;
  new.evidence := left(btrim(new.evidence), 500);
  return new;
end
$fn$;
revoke all on function public.marketing_consent_linkedin_guard() from public, anon, authenticated;

drop trigger if exists marketing_consent_linkedin on public.marketing_consent;
create trigger marketing_consent_linkedin
before insert on public.marketing_consent
for each row execute function public.marketing_consent_linkedin_guard();

-- ---------- the gate ----------
-- 202609292100's function with a LinkedIn branch, and a LinkedIn profile
-- compared the way a phone number already is.

create or replace function public.marketing_send_allowed(p_lead_id uuid, p_channel text, p_recipient text)
returns boolean language sql stable security definer
set search_path = public, pg_catalog as $fn$
  -- A number is compared as E.164 and a profile as linkedin.com/in/<name>,
  -- however either was typed or copied, so "0115 496 0999" and
  -- "+441154960999" are one number to the suppression list, and
  -- "https://www.linkedin.com/in/jane-doe/" and "linkedin.com/in/jane-doe"
  -- one person.
  with target as (
    select case p_channel
             when 'phone' then coalesce(public.phone_e164(p_recipient), lower(btrim(p_recipient)))
             when 'linkedin' then coalesce(public.linkedin_profile(p_recipient), lower(btrim(p_recipient)))
             else lower(btrim(p_recipient)) end as addr),
  blocked as (
    select max(s.suppressed_at) as at
    from public.marketing_suppression s, target t
    where s.channel = p_channel
      and ((s.scope = 'address'         and (lower(btrim(s.identifier)) = t.addr
                                             or (p_channel = 'phone' and public.phone_e164(s.identifier) = t.addr)
                                             or (p_channel = 'linkedin' and public.linkedin_profile(s.identifier) = t.addr)))
        or (s.scope = 'domain'       and t.addr like '%@' || lower(btrim(s.identifier)))
        or (s.scope = 'organisation' and s.source_lead_id = p_lead_id))
  ),
  reconsent as (
    select max(c.given_at) as at
    from public.marketing_consent c, target t
    where c.channel = p_channel
      and (lower(btrim(c.identifier)) = t.addr
           or (p_channel = 'phone' and public.phone_e164(c.identifier) = t.addr)
           or (p_channel = 'linkedin' and public.linkedin_profile(c.identifier) = t.addr))
  )
  select
    exists (
      select 1 from public.sales_leads l
      where l.id = p_lead_id
        -- True of every channel. An objection is absolute in any medium.
        and l.opt_out = false
        and l.marketing_status = 'permitted'
        and l.privacy_notice_status <> 'not_given'
        and l.lawful_basis <> 'unassessed'
        -- not_personal_data is only honest while no person is in the record.
        and not (l.lawful_basis = 'not_personal_data' and public.has_named_individual(l.id))
        and (
          case p_channel
            -- PECR reg 22: corporate subscribers may be emailed without
            -- consent, individual subscribers may not, unknown counts as
            -- individual.
            when 'email' then
              l.subscriber_type <> 'unknown'
              and (l.subscriber_type = 'corporate' or l.lawful_basis = 'consent')
            -- Post is outside PECR, so subscriber type is not the question.
            when 'post' then
              l.lawful_basis in ('not_personal_data', 'legitimate_interests', 'consent', 'contract')
            -- PECR reg 21: a live call only to a number checked against both
            -- the TPS and the CTPS within 28 days and found on neither. A sole
            -- trader's number is their personal data, so "no personal data"
            -- is a basis only for a company.
            when 'phone' then
              public.phone_e164(p_recipient) is not null
              and public.phone_screen_clear(p_recipient)
              and (l.lawful_basis in ('legitimate_interests', 'consent', 'contract')
                   or (l.lawful_basis = 'not_personal_data' and l.subscriber_type = 'corporate'))
            -- PECR reg 22, as the ICO reads it for social networks: a direct
            -- message is electronic mail, and a person's own LinkedIn account
            -- is theirs, not their employer's. So whatever the business is, a
            -- message goes only to a profile that has told us yes, and never
            -- on "no personal data": a profile is a named person.
            when 'linkedin' then
              public.linkedin_profile(p_recipient) is not null
              and l.lawful_basis in ('legitimate_interests', 'consent', 'contract')
              and (select at from reconsent) is not null
            -- A form is someone contacting us, not an outbound channel.
            else false
          end
        )
    )
    and (
      (select at from blocked) is null
      -- coalesce: a NULL answer from a gate is read as permission by anything
      -- that does not expect it.
      or coalesce((select at from reconsent) > (select at from blocked), false)
    );
$fn$;
revoke all on function public.marketing_send_allowed(uuid, text, text) from public, anon;
grant execute on function public.marketing_send_allowed(uuid, text, text) to authenticated;
