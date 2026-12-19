-- =====================================================================
-- Inbound: what arrives for the team, filed and sorted before anyone reads it.
--
-- Three ways in, all through the inbound-intake function (service role):
--   form     the enquiry form on nabl.agency (it still posts to Web3Forms
--            too, so nothing is lost while this is not deployed)
--   email    a copy of each message to hello@nabl.agency, forwarded by IONOS
--            to an Email Routing address on Cloudflare, where the site's
--            Worker hands it on (worker/index.ts, email handler)
--   booking  a Cal.com booking, by webhook
--
-- The function sorts each one with fixed rules (inbound-intake/qualify.mjs):
-- hot, warm or cold for a real enquiry; not a lead for job seekers, sales
-- pitches, auto-replies and bounces; spam for spam. No model is asked.
--
-- What this deliberately does not do:
--   * move an existing lead's stage. The CRM saves a lead's whole row,
--     status included, from what the tab holds, so a stage changed here
--     would be undone by the next save in a tab opened earlier. The inbox
--     offers the move instead, one click, through the CRM's own save.
--   * write sales_activities, which the CRM deletes and rewrites on every
--     save of a lead. This table is the record; the lead record shows it.
--   * send marketing. The one message sent from here is the form's
--     confirmation, a reply to the person's own request, at most one an
--     address a day, never to an address that bounced or complained.
--
-- Safe to run twice. Needs public.is_team() (202612152000_team_only).
-- =====================================================================

create table if not exists public.inbound_message (
  id               uuid primary key default gen_random_uuid(),
  channel          text not null check (channel in ('form', 'email', 'booking', 'whatsapp')),

  -- The sender's own id for this message: an email's Message-ID, a booking's
  -- uid, the form's submission id. A retry or a second copy is one row.
  external_id      text not null check (length(btrim(external_id)) between 1 and 400),
  received_at      timestamptz not null default now(),

  from_name        text check (length(from_name) <= 200),
  from_email       text check (from_email is null or (length(from_email) <= 320 and from_email = lower(btrim(from_email)))),
  from_phone       text check (length(from_phone) <= 40),
  company          text check (length(company) <= 200),
  subject          text check (length(subject) <= 500),
  body             text not null default '' check (length(body) <= 20000),

  -- Where it came from and what came with it: the page, utm_* tags, the
  -- form's business type, a booking's times. Never mail headers, never an
  -- IP address, never a device.
  meta             jsonb not null default '{}'::jsonb check (jsonb_typeof(meta) = 'object' and length(meta::text) <= 8000),

  kind             text not null check (kind in ('enquiry', 'reply', 'booking', 'booking_change', 'job_seeker',
                     'supplier_pitch', 'unsubscribe', 'auto_reply', 'bounce', 'form_copy', 'spam', 'other')),
  tier             text not null check (tier in ('hot', 'warm', 'cold', 'not_a_lead', 'spam')),
  score            smallint not null check (score between 0 and 100),
  reasons          text[] not null default '{}' check (cardinality(reasons) <= 20),

  lead_id          uuid references public.sales_leads(id) on delete set null,
  matched_by       text not null default 'none' check (matched_by in ('contact_email', 'lead_domain', 'new_lead', 'by_hand', 'none')),

  status           text not null default 'new' check (status in ('new', 'done', 'ignored')),
  handled_by       uuid references auth.users(id) on delete set null,
  handled_at       timestamptz,

  confirmation     text not null default 'not_needed' check (confirmation in ('not_needed', 'due', 'sent', 'skipped', 'failed')),
  confirmation_note text check (length(confirmation_note) <= 500),
  confirmed_at     timestamptz,

  unique (channel, external_id)
);

comment on table public.inbound_message is
  'Everything that arrives for the team: site form, mail to hello@, bookings. Written only by the inbound-intake function; the team reads it and marks it done. See business/20-inbound.';

create index if not exists inbound_message_received_idx on public.inbound_message (received_at desc);
create index if not exists inbound_message_open_idx on public.inbound_message (status, tier, received_at desc);
create index if not exists inbound_message_from_idx on public.inbound_message (from_email, received_at desc);
create index if not exists inbound_message_lead_idx on public.inbound_message (lead_id, received_at desc);

-- ---------------------------------------------------------------------
-- Helpers. Plain functions, so the tests can ask them directly.
-- ---------------------------------------------------------------------

-- Addresses anyone can get. A sender on one of these is not a business by
-- their address, and their domain must never match a lead's website.
create or replace function public.inbound_free_mail(p_domain text)
returns boolean
language sql
immutable
set search_path = pg_catalog
as $$
  select lower(btrim(coalesce(p_domain, ''))) = any (array[
    'gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'hotmail.co.uk', 'live.com', 'live.co.uk',
    'msn.com', 'yahoo.com', 'yahoo.co.uk', 'ymail.com', 'icloud.com', 'me.com', 'mac.com', 'aol.com',
    'btinternet.com', 'btopenworld.com', 'sky.com', 'virginmedia.com', 'talktalk.net', 'tiscali.co.uk',
    'ntlworld.com', 'blueyonder.co.uk', 'protonmail.com', 'proton.me', 'gmx.com', 'gmx.co.uk', 'mail.com',
    'zoho.com', 'fastmail.com', 'hey.com', 'yandex.com', 'qq.com'
  ])
$$;

-- A website as a bare domain: https://www.acme.co.uk/about -> acme.co.uk.
create or replace function public.inbound_site_domain(p_website text)
returns text
language sql
immutable
set search_path = pg_catalog
as $$
  select nullif(
    regexp_replace(
      regexp_replace(
        regexp_replace(lower(btrim(coalesce(p_website, ''))), '^[a-z]+://', ''),
        '^www\.', ''),
      '[/?#:].*$', ''),
    '')
$$;

-- ---------------------------------------------------------------------
-- A lead from a message: the business, the person as its contact, and the
-- safe compliance default (nothing marketing can go to it until a person
-- decides). Used by inbound_ingest() and, by hand, inbound_make_lead().
-- ---------------------------------------------------------------------
create or replace function public.inbound_create_lead(
  p_channel text, p_name text, p_email text, p_phone text, p_company text,
  p_business_type text, p_score integer, p_reasons text[]
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_domain text := nullif(split_part(coalesce(p_email, ''), '@', 2), '');
  v_business boolean;
  v_lead uuid;
begin
  v_business := v_domain is not null and not public.inbound_free_mail(v_domain);
  insert into public.sales_leads (
    company, website, business_type, lead_score, status, recommendation_reason,
    source, source_detail, source_date, privacy_notice_status, last_activity_at
  ) values (
    coalesce(nullif(btrim(p_company), ''),
             case when v_business then initcap(regexp_replace(split_part(v_domain, '.', 1), '[-_]+', ' ', 'g')) end,
             nullif(btrim(p_name), ''), p_email, 'Unknown sender'),
    case when v_business then v_domain end,
    nullif(left(btrim(coalesce(p_business_type, '')), 120), ''),
    least(greatest(coalesce(p_score, 50), 1), 100),
    'New Lead',
    left('Came in by ' || case p_channel when 'form' then 'the site''s form' when 'email' then 'email to hello@'
           when 'booking' then 'a booking' else p_channel end
         || coalesce(': ' || nullif(array_to_string(p_reasons[1:3], '; '), ''), ''), 1000),
    'inbound_enquiry',
    case p_channel when 'form' then 'Site form' when 'email' then 'Email to hello@nabl.agency'
         when 'booking' then 'Booking' else initcap(p_channel) end,
    current_date,
    -- Article 14 is for data not obtained from the person. They gave it.
    'not_required',
    now()
  )
  returning id into v_lead;

  if p_email is not null or nullif(btrim(p_name), '') is not null then
    insert into public.sales_contacts (lead_id, name, email, phone, source, confidence)
    values (v_lead, coalesce(nullif(btrim(p_name), ''), p_email), p_email,
            nullif(left(btrim(coalesce(p_phone, '')), 40), ''), 'Inbound ' || p_channel, 90);
  end if;
  return v_lead;
end;
$$;

-- ---------------------------------------------------------------------
-- Filing a message. Called by the inbound-intake function only.
--
-- p: { channel, external_id, from_name, from_email, from_phone, company,
--      subject, body, meta, kind, tier, score, reasons, create_lead,
--      business_type, received_at }
--
-- Returns { id, lead_id, matched_by, created_lead, duplicate, confirm,
--           refused }.
-- ---------------------------------------------------------------------
create or replace function public.inbound_ingest(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_channel  text := p->>'channel';
  v_ext      text := left(btrim(coalesce(p->>'external_id', '')), 400);
  v_email    text := nullif(lower(btrim(coalesce(p->>'from_email', ''))), '');
  v_kind     text := coalesce(p->>'kind', 'other');
  v_tier     text := coalesce(p->>'tier', 'cold');
  v_score    integer := least(greatest(coalesce((p->>'score')::integer, 0), 0), 100);
  v_name     text := nullif(left(btrim(coalesce(p->>'from_name', '')), 200), '');
  v_company  text := nullif(left(btrim(coalesce(p->>'company', '')), 200), '');
  v_domain   text;
  v_lead     uuid;
  v_matched  text := 'none';
  v_created  boolean := false;
  v_status   text := 'new';
  v_confirm  text := 'not_needed';
  v_id       uuid;
  v_count    integer;
  v_reasons  text[] := coalesce((select array_agg(left(r, 200)) from jsonb_array_elements_text(coalesce(p->'reasons', '[]'::jsonb)) r), '{}');
begin
  if v_ext = '' then
    raise exception 'inbound_ingest: a message needs its external_id' using errcode = 'check_violation';
  end if;

  -- A retry, or a second copy of the same message: the row already there.
  select m.id, m.lead_id into v_id, v_lead
    from public.inbound_message m
   where m.channel = v_channel and m.external_id = v_ext;
  if v_id is not null then
    return jsonb_build_object('id', v_id, 'lead_id', v_lead, 'duplicate', true, 'confirm', false);
  end if;

  -- The form is open to the internet: a brake on floods, before anything
  -- is stored. Sixty an hour is far past any real day.
  if v_channel = 'form' then
    select count(*) into v_count from public.inbound_message
     where channel = 'form' and received_at > now() - interval '1 hour';
    if v_count >= 60 then
      return jsonb_build_object('refused', 'busy');
    end if;
    if v_email is not null then
      select count(*) into v_count from public.inbound_message
       where channel = 'form' and from_email = v_email and received_at > now() - interval '1 hour';
      if v_count >= 3 then
        return jsonb_build_object('refused', 'repeat');
      end if;
    end if;
  end if;

  v_domain := nullif(split_part(coalesce(v_email, ''), '@', 2), '');

  -- Who is it? A contact we hold by this exact address first; then a lead
  -- whose website is on the sender's own (not free-mail) domain.
  if v_email is not null then
    select c.lead_id into v_lead
      from public.sales_contacts c
     where c.email_normalised = v_email
     order by c.created_at desc
     limit 1;
    if v_lead is not null then v_matched := 'contact_email'; end if;
  end if;
  if v_lead is null and v_domain is not null and not public.inbound_free_mail(v_domain) then
    select l.id into v_lead
      from public.sales_leads l
     where public.inbound_site_domain(l.website) = v_domain
     order by l.updated_at desc
     limit 1;
    if v_lead is not null then v_matched := 'lead_domain'; end if;
  end if;

  -- A real enquiry from someone we do not know becomes a lead, so it is in
  -- the pipeline without anyone retyping it. Its compliance state is the
  -- safe default: nothing marketing can go to it until a person decides.
  if v_lead is null
     and coalesce((p->>'create_lead')::boolean, false)
     and v_tier in ('hot', 'warm', 'cold')
     and v_kind in ('enquiry', 'booking') then
    v_lead := public.inbound_create_lead(v_channel, v_name, v_email, p->>'from_phone', v_company,
                                         p->>'business_type', v_score, v_reasons);
    v_matched := 'new_lead';
    v_created := true;
  end if;

  -- "Please stop": honoured now, below the interface, whoever reads it later.
  if v_kind = 'unsubscribe' and v_email is not null then
    if v_lead is not null then
      perform public.apply_opt_out(v_lead, 'email', v_email, 'reply_asking_to_stop',
                                   'Inbound ' || v_channel || ' ' || v_ext);
    else
      insert into public.marketing_suppression (channel, identifier, scope, reason, evidence)
      values ('email', v_email, 'address', 'reply_asking_to_stop', 'Inbound ' || v_channel || ' ' || v_ext)
      on conflict (channel, scope, identifier) do nothing;
    end if;
  end if;

  -- Web3Forms emails hello@ a copy of each form entry. When the form's own
  -- record is already here, the copy is filed as done.
  if v_kind = 'form_copy' and v_email is not null and exists (
       select 1 from public.inbound_message m
        where m.channel = 'form' and m.from_email = v_email
          and m.received_at > now() - interval '1 day') then
    v_status := 'done';
  end if;
  if v_tier = 'spam' then v_status := 'ignored'; end if;

  -- The form's confirmation: a reply to their own request. Not to spam, not
  -- twice in a day, never to an address that bounced or complained.
  if v_channel = 'form' and v_tier in ('hot', 'warm', 'cold') and v_email is not null then
    if exists (
         select 1 from public.marketing_suppression s
          where s.channel = 'email' and s.reason in ('hard_bounce', 'complaint')
            and ((s.scope = 'address' and lower(btrim(s.identifier)) = v_email)
                 or (s.scope = 'domain' and v_email like '%@' || lower(btrim(s.identifier))))) then
      v_confirm := 'skipped';
    elsif exists (
         select 1 from public.inbound_message m
          where m.from_email = v_email and m.confirmation in ('due', 'sent')
            and m.received_at > now() - interval '1 day') then
      v_confirm := 'skipped';
    else
      v_confirm := 'due';
    end if;
  end if;

  insert into public.inbound_message (
    channel, external_id, received_at, from_name, from_email, from_phone, company, subject, body, meta,
    kind, tier, score, reasons, lead_id, matched_by, status, confirmation, confirmation_note
  ) values (
    v_channel, v_ext,
    coalesce(least((p->>'received_at')::timestamptz, now()), now()),
    v_name, v_email,
    nullif(left(btrim(coalesce(p->>'from_phone', '')), 40), ''),
    v_company,
    nullif(left(btrim(coalesce(p->>'subject', '')), 500), ''),
    left(coalesce(p->>'body', ''), 20000),
    coalesce(p->'meta', '{}'::jsonb),
    v_kind, v_tier, v_score, v_reasons, v_lead, v_matched, v_status, v_confirm,
    case when v_confirm = 'skipped' then 'Already confirmed today, or the address bounced or complained before.' end
  )
  returning id into v_id;

  if v_lead is not null and not v_created then
    -- Touch the lead so it rises in "recently active". last_activity_at is
    -- also in the CRM's row, but an older tab writing it back costs nothing.
    update public.sales_leads set last_activity_at = now() where id = v_lead;
  end if;

  return jsonb_build_object(
    'id', v_id, 'lead_id', v_lead, 'matched_by', v_matched,
    'created_lead', v_created, 'duplicate', false, 'confirm', v_confirm = 'due');
end;
$$;

-- The confirmation's outcome, from the function after it tried.
create or replace function public.inbound_confirmed(p_id uuid, p_result text, p_note text default null)
returns void
language sql
security definer
set search_path = public, pg_catalog
as $$
  update public.inbound_message
     set confirmation = case when p_result in ('sent', 'skipped', 'failed') then p_result else 'failed' end,
         confirmation_note = left(p_note, 500),
         confirmed_at = case when p_result = 'sent' then now() else confirmed_at end
   where id = p_id and confirmation = 'due';
$$;

-- ---------------------------------------------------------------------
-- The team's side: mark a message done or not a lead, or put it with a
-- lead. Who and when are recorded here, not by the browser.
-- ---------------------------------------------------------------------
create or replace function public.inbound_handle(p_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if not public.is_team() then
    raise exception 'inbound_handle: not on the team' using errcode = 'insufficient_privilege';
  end if;
  if p_status not in ('new', 'done', 'ignored') then
    raise exception 'inbound_handle: % is not a status', p_status using errcode = 'check_violation';
  end if;
  update public.inbound_message
     set status = p_status,
         handled_by = case when p_status = 'new' then null else auth.uid() end,
         handled_at = case when p_status = 'new' then null else now() end
   where id = p_id;
end;
$$;

create or replace function public.inbound_link(p_id uuid, p_lead uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
begin
  if not public.is_team() then
    raise exception 'inbound_link: not on the team' using errcode = 'insufficient_privilege';
  end if;
  if p_lead is not null and not exists (select 1 from public.sales_leads where id = p_lead) then
    raise exception 'inbound_link: no such lead' using errcode = 'foreign_key_violation';
  end if;
  update public.inbound_message
     set lead_id = p_lead,
         matched_by = case when p_lead is null then 'none' else 'by_hand' end
   where id = p_id;
end;
$$;

-- A message the rules did not make a lead (a thin email, someone on a
-- personal address) can be made one by hand. Its lead is returned; a
-- message already with a lead just returns that one.
create or replace function public.inbound_make_lead(p_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  m public.inbound_message;
  v_lead uuid;
begin
  if not public.is_team() then
    raise exception 'inbound_make_lead: not on the team' using errcode = 'insufficient_privilege';
  end if;
  select * into m from public.inbound_message where id = p_id for update;
  if not found then
    raise exception 'inbound_make_lead: no such message' using errcode = 'no_data_found';
  end if;
  if m.lead_id is not null then return m.lead_id; end if;
  if m.tier = 'spam' then
    raise exception 'inbound_make_lead: spam is not made a lead' using errcode = 'check_violation';
  end if;
  v_lead := public.inbound_create_lead(m.channel, m.from_name, m.from_email, m.from_phone, m.company,
                                       m.meta->>'business_type', m.score, m.reasons);
  update public.inbound_message set lead_id = v_lead, matched_by = 'by_hand' where id = p_id;
  return v_lead;
end;
$$;

-- ---------------------------------------------------------------------
-- Keeping it tidy. Spam goes after 30 days; messages that were not leads
-- (job seekers, pitches, auto-replies) after 180, once someone has dealt
-- with them. Enquiries stay with their lead, under the CRM's own review.
-- ---------------------------------------------------------------------
create or replace function public.inbound_prune()
returns integer
language sql
security definer
set search_path = public, pg_catalog
as $$
  with gone as (
    delete from public.inbound_message
     where (tier = 'spam' and received_at < now() - interval '30 days')
        or (tier = 'not_a_lead' and status <> 'new' and received_at < now() - interval '180 days')
    returning 1
  )
  select count(*)::integer from gone;
$$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('inbound-prune', '17 3 * * *', 'select public.inbound_prune()');
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Access. The team reads; only the function writes; nobody signed out
-- sees anything. Functions are revoked from PUBLIC first, because
-- PostgreSQL grants EXECUTE on a new function to everyone by default.
-- ---------------------------------------------------------------------
alter table public.inbound_message enable row level security;

drop policy if exists "team reads inbound" on public.inbound_message;
create policy "team reads inbound" on public.inbound_message
  for select to authenticated using ((select public.is_team()));

revoke all on public.inbound_message from anon, authenticated;
grant select on public.inbound_message to authenticated;
grant all on public.inbound_message to service_role;

revoke all on function public.inbound_ingest(jsonb) from public, anon, authenticated;
revoke all on function public.inbound_confirmed(uuid, text, text) from public, anon, authenticated;
revoke all on function public.inbound_prune() from public, anon, authenticated;
grant execute on function public.inbound_ingest(jsonb) to service_role;
grant execute on function public.inbound_confirmed(uuid, text, text) to service_role;
grant execute on function public.inbound_prune() to service_role;

revoke all on function public.inbound_create_lead(text, text, text, text, text, text, integer, text[]) from public, anon, authenticated;
grant execute on function public.inbound_create_lead(text, text, text, text, text, text, integer, text[]) to service_role;

revoke all on function public.inbound_handle(uuid, text) from public, anon;
revoke all on function public.inbound_make_lead(uuid) from public, anon;
grant execute on function public.inbound_make_lead(uuid) to authenticated, service_role;
revoke all on function public.inbound_link(uuid, uuid) from public, anon;
grant execute on function public.inbound_handle(uuid, text) to authenticated, service_role;
grant execute on function public.inbound_link(uuid, uuid) to authenticated, service_role;

grant execute on function public.inbound_free_mail(text) to anon, authenticated, service_role;
grant execute on function public.inbound_site_domain(text) to anon, authenticated, service_role;
