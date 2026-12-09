-- Job signals: UK companies hiring sellers, from job-board APIs (9 December 2026).
--
-- supabase/functions/job-signals searches each board whose key is set
-- (Reed, Adzuna, Jooble, Careerjet, Google Jobs through SerpApi) for
-- selling roles, keeps the adverts a company placed itself, matches the
-- employer to Companies House by exact name, and queues the company for
-- the arguing agents ahead of the SIC searches. LinkedIn's adverts come
-- from the module on Alex's PC (scripts/linkedin/) through
-- job_signal_upload. With no key set, nothing runs.
--
-- The lead writer reads a company's adverts as evidence (j lines), so a
-- hook can name the exact role and how long it has been open.

create table if not exists public.job_signal (
  id              bigserial primary key,
  provider        text not null,
  external_id     text not null,
  employer        text not null,
  employer_key    text not null,
  title           text not null,
  kind            text,
  location        text,
  posted          date,
  url             text,
  via             text,
  status          text not null default 'new',
  why             text,
  company_number  text,
  candidate_id    uuid references public.prospect_candidate(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint job_signal_provider check (provider in ('reed', 'adzuna', 'jooble', 'careerjet', 'serpapi', 'linkedin')),
  constraint job_signal_status check (status in ('new', 'matched', 'ambiguous', 'no_match', 'skipped')),
  constraint job_signal_once unique (provider, external_id)
);
create index if not exists job_signal_new on public.job_signal (employer_key) where status = 'new';
create index if not exists job_signal_company on public.job_signal (company_number) where company_number is not null;

create table if not exists public.job_signal_board (
  provider    text primary key,
  usage_day   date not null default current_date,
  used        integer not null default 0,
  next_query  integer not null default 0,
  last_run    timestamptz,
  last_error  text
);

alter table public.job_signal enable row level security;
alter table public.job_signal_board enable row level security;
revoke all on public.job_signal, public.job_signal_board from anon, authenticated;

-- Where matched companies wait: a target that never pulls by itself
-- (no towns, no SIC codes), so it cannot be started. Its companies are
-- queued as requeued, which the prospector takes first.
insert into public.prospect_target (name, towns, sic_codes, active, running, note)
select 'UK companies hiring sellers (job boards)', '{}', '{}', true, false,
       'Filled by the job-signals function from job-board adverts for selling roles; not started by hand.'
 where not exists (select 1 from public.prospect_target where name = 'UK companies hiring sellers (job boards)');

insert into public.prospect_setting (key, value, note) values
  ('job_signals_enabled', 'true', 'search the job boards whose keys are set; false stops it'),
  ('job_signals_daily', '{"reed": 40, "adzuna": 40, "jooble": 30, "careerjet": 30, "serpapi": 3}', 'searches a day per board (SerpApi''s free plan is 100 a month)'),
  ('job_signals_match_per_run', '15', 'employers matched to Companies House per run')
on conflict (key) do nothing;

-- ---------- the edge function's side ----------

create or replace function public.job_signals_config()
returns jsonb language sql stable security definer
set search_path = public, pg_catalog as $fn$
  select jsonb_build_object(
    'settings', coalesce((select jsonb_object_agg(key, value) from public.prospect_setting where key like 'job\_signals\_%'), '{}'::jsonb),
    'boards', coalesce((select jsonb_object_agg(provider, to_jsonb(b) - 'provider') from public.job_signal_board b), '{}'::jsonb))
$fn$;

-- The next query for a board, or null when today's allowance is spent.
create or replace function public.job_signal_board_next(p_provider text, p_cap integer)
returns integer language plpgsql security definer
set search_path = public, pg_catalog as $fn$
declare v_next integer;
begin
  insert into public.job_signal_board (provider) values (p_provider) on conflict (provider) do nothing;
  update public.job_signal_board set used = 0, usage_day = current_date where provider = p_provider and usage_day <> current_date;
  update public.job_signal_board set used = used + 1, next_query = next_query + 1, last_run = now(), last_error = null
   where provider = p_provider and used < greatest(coalesce(p_cap, 0), 0)
  returning next_query - 1 into v_next;
  return v_next;
end
$fn$;

create or replace function public.job_signal_board_error(p_provider text, p_error text)
returns void language sql security definer
set search_path = public, pg_catalog as $fn$
  update public.job_signal_board set last_error = left(p_error, 400) where provider = p_provider
$fn$;

-- Adverts in, once each. Returns how many were new.
create or replace function public.job_signal_save(p_provider text, p_rows jsonb)
returns integer language plpgsql security definer
set search_path = public, pg_catalog as $fn$
declare v_n integer;
begin
  insert into public.job_signal (provider, external_id, employer, employer_key, title, kind, location, posted, url, via)
  select p_provider, left(r ->> 'id', 300), left(r ->> 'employer', 160), left(r ->> 'key', 160), left(r ->> 'title', 160),
         r ->> 'kind', left(r ->> 'location', 120), nullif(r ->> 'posted', '')::date, left(r ->> 'url', 600), left(r ->> 'via', 80)
    from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) r
   where coalesce(r ->> 'id', '') <> '' and coalesce(r ->> 'employer', '') <> '' and coalesce(r ->> 'key', '') <> '' and coalesce(r ->> 'title', '') <> ''
  on conflict (provider, external_id) do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end
$fn$;

-- Employers not yet matched, one row each, most adverts first. An
-- employer already resolved under another advert is resolved the same way.
create or replace function public.job_signal_unmatched(p_limit integer default 15)
returns jsonb language plpgsql security definer
set search_path = public, pg_catalog as $fn$
begin
  -- Seen before: settled without a search.
  update public.job_signal s set status = p.status, why = p.why, company_number = p.company_number, candidate_id = p.candidate_id, updated_at = now()
    from (select distinct on (employer_key) employer_key, status, why, company_number, candidate_id
            from public.job_signal where status <> 'new' order by employer_key, updated_at desc) p
   where s.status = 'new' and s.employer_key = p.employer_key;
  return coalesce((select jsonb_agg(jsonb_build_object('key', employer_key, 'employer', employer, 'adverts', n)) from (
      select employer_key, min(employer) as employer, count(*) as n from public.job_signal where status = 'new'
       group by employer_key order by count(*) desc, min(created_at) limit greatest(1, least(p_limit, 50))) x), '[]'::jsonb);
end
$fn$;

-- One employer settled: matched (and queued for the agents), or why not.
create or replace function public.job_signal_resolve(p_key text, p_status text, p_why text, p_company jsonb default null)
returns uuid language plpgsql security definer
set search_path = public, pg_catalog as $fn$
declare
  v_target uuid := (select id from public.prospect_target where name = 'UK companies hiring sellers (job boards)');
  v_cand uuid;
  v_number text := p_company ->> 'company_number';
begin
  if p_status = 'matched' and v_number is not null then
    insert into public.prospect_candidate (target_id, company_number, company_name, company_type, company_status, incorporated_on,
                                           town, postcode, address, source, source_ref, source_detail, requeued, status, stage)
    values (v_target, v_number, p_company ->> 'company_name', p_company ->> 'company_type', 'active',
            nullif(p_company ->> 'incorporated_on', '')::date, p_company ->> 'town', p_company ->> 'postcode', p_company ->> 'address',
            'companies_house', 'job_board', jsonb_build_object('found_by', 'job board adverts for selling roles'), true, 'queued', 'research')
    on conflict (company_number) do nothing
    returning id into v_cand;
    if v_cand is null then
      select id into v_cand from public.prospect_candidate where company_number = v_number;
    end if;
  end if;
  update public.job_signal set status = p_status, why = left(p_why, 300), company_number = v_number, candidate_id = v_cand, updated_at = now()
   where employer_key = p_key and status = 'new';
  return v_cand;
end
$fn$;

-- ---------- the LinkedIn module's side (the team, from Alex's PC) ----------
-- Adverts the module saw on LinkedIn's jobs pages. Only what an advert
-- shows: no person, no profile.
create or replace function public.job_signal_upload(p_rows jsonb)
returns integer language plpgsql security definer
set search_path = public, pg_catalog as $fn$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then raise exception 'send an array of at most 500 adverts'; end if;
  return public.job_signal_save('linkedin', p_rows);
end
$fn$;

revoke all on function public.job_signals_config(), public.job_signal_board_next(text, integer), public.job_signal_board_error(text, text),
  public.job_signal_save(text, jsonb), public.job_signal_unmatched(integer), public.job_signal_resolve(text, text, text, jsonb),
  public.job_signal_upload(jsonb) from anon, authenticated, public;
grant execute on function public.job_signal_upload(jsonb) to authenticated;

-- ---------- the lead writer reads a company's adverts ----------

create or replace function public.lead_writer_row(p_id uuid)
returns jsonb language sql stable security definer
set search_path = public, pg_catalog as $fn$
  select to_jsonb(d) || jsonb_build_object('candidate', jsonb_build_object(
           'id', c.id, 'company_number', c.company_number, 'company_name', c.company_name, 'company_type', c.company_type,
           'website', c.website, 'incorporated_on', c.incorporated_on, 'sic_codes', c.sic_codes, 'town', c.town,
           'lead_score', c.lead_score, 'services', c.services, 'state', c.state, 'target', t.name,
           'job_ads', coalesce((select jsonb_agg(jsonb_build_object('title', s.title, 'posted', s.posted, 'location', s.location,
                                                                    'board', coalesce(s.via, s.provider)) order by s.posted desc nulls last)
                                  from public.job_signal s where s.company_number = c.company_number and s.status = 'matched'), '[]'::jsonb)))
    from public.lead_draft d join public.prospect_candidate c on c.id = d.candidate_id
    left join public.prospect_target t on t.id = c.target_id
   where d.id = p_id
$fn$;
revoke all on function public.lead_writer_row(uuid) from anon, authenticated, public;

-- ---------- every half hour; idle until a key is set ----------
do $$
declare v_cmd text;
begin
  if to_regclass('cron.job') is null then return; end if;
  execute $q$select replace(command, '/functions/v1/lead-prospector', '/functions/v1/job-signals') from cron.job
               where jobname = 'lead-prospector' and not exists (select 1 from cron.job where jobname = 'job-signals')$q$ into v_cmd;
  if v_cmd is not null then
    perform cron.schedule('job-signals', '17,47 * * * *', v_cmd);
  end if;
end
$$;
