-- ============================================================
-- THE PROSPECTOR SEARCHES THE WHOLE UK
--
-- December 2026: n.abl sells to B2B start-up sales teams across the UK,
-- in four niches (business/01-positioning/ideal-customer-profile.md).
-- The prospector was built for owner-run firms in two East Midlands
-- towns, and four things in it stood in the way:
--
--   1. A Companies House target had to name towns. A target with none
--      now searches the whole UK, cut into units of one SIC code and one
--      month of incorporation ("62012:2019-03"). A month keeps every unit
--      under the 10,000 results the advanced search will serve for any one
--      question; a year would not for IT consultancy (62020).
--   2. Software and IT firms were refused as "in our line of work". They
--      are now two of the four niches. Each target has its own leave-out
--      list (exclude_sic) instead, and every target that existed before
--      this migration gets the old seven codes on it, so it behaves
--      exactly as it did.
--   3. Over 50 filed employees was refused. The band is now two settings,
--      min_employees (5) and max_employees (250).
--   4. The territory (27 Midlands postcode areas) is cleared.
--
-- The old targets are stopped and set inactive, the food hygiene one
-- included (it was still pulling Beeston takeaways every five minutes).
-- Their rows, cursors and pulled companies stay: setting active = true
-- brings one back. Four UK-wide targets are added, active but not
-- running: nothing is pulled until a person presses Run.
--
-- Safe to run twice. The one-off changes (the leave-out backfill, the
-- retirements, the territory) run only on the run that adds the column.
-- ============================================================

-- ---------- 1. the leave-out list, and the one-off changes ----------

do $once$
begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'prospect_target'
                    and column_name = 'exclude_sic') then
    alter table public.prospect_target add column exclude_sic text[] not null default '{}';

    -- The old "competitor" codes, onto every Companies House target that
    -- exists now, so none of them changes what it lets in.
    update public.prospect_target
       set exclude_sic = '{62011,62012,62020,62030,62090,63110,63120}'
     where source = 'companies_house';

    -- Every target that exists now is a local one. Stopped and set aside.
    update public.prospect_target
       set running = false, active = false, updated_at = now(),
           note = concat_ws(' ', nullif(note, ''),
                  'Retired 8 December 2026 when the prospector went UK-wide; set active to bring it back.')
     where active or running;

    -- No territory: a UK-wide target has none, and a town target is
    -- already kept to its towns by the search itself.
    update public.prospect_setting set value = '[]'::jsonb where key = 'territory_areas';
  end if;
end
$once$;

alter table public.prospect_target drop constraint if exists prospect_target_exclude_sic_shape;
alter table public.prospect_target add constraint prospect_target_exclude_sic_shape
  check (array_to_string(exclude_sic, ',') ~ '^([0-9]{2,5}(,[0-9]{2,5})*)?$');

comment on column public.prospect_target.exclude_sic is
  'SIC codes or prefixes (2 to 5 digits) this target never lets in. A company with any of them is refused at the pull (puller.mjs admit).';
comment on column public.prospect_target.towns is
  'Companies House: the towns searched, one at a time. Empty means UK-wide, one SIC code and one month of incorporation at a time (cursor and exhausted_towns are then keyed "62012:2019-03").';

-- ---------- 2. the size band ----------

insert into public.prospect_setting (key, value, note) values
  ('min_employees', '5'::jsonb, 'Fewer filed employees than this: a caution (a score ceiling), not a refusal. The ICP floor.'),
  ('max_employees', '250'::jsonb, 'More filed employees than this: refused before any agent.')
on conflict (key) do nothing;

-- ---------- 3. what to pull next ----------

create or replace function public.prospect_pull_plan()
returns jsonb language plpgsql stable security definer
set search_path = public, pg_catalog as $fn$
declare
  t public.prospect_target%rowtype;
  v_low integer := coalesce((select (value)::text::integer from public.prospect_setting where key = 'queue_low_water'), 4);
  v_waiting integer;
  v_town text;
  v_unit text;
begin
  select * into t from public.prospect_target where running and active;
  if not found then return null; end if;

  select count(*) into v_waiting from public.prospect_candidate
   where target_id = t.id and status in ('queued', 'working');
  if v_waiting >= v_low then return null; end if;

  if t.source = 'companies_house' and cardinality(t.towns) > 0 then
    select town into v_town from unnest(t.towns) town
     where not (town = any (t.exhausted_towns))
     order by coalesce((t.cursor ->> town)::integer, 0), town
     limit 1;
    if v_town is null then return null; end if;

    return jsonb_build_object(
      'source', 'companies_house',
      'target_id', t.id, 'town', v_town,
      'start_index', coalesce((t.cursor ->> v_town)::integer, 0),
      'sic_codes', to_jsonb(t.sic_codes), 'company_types', to_jsonb(t.company_types),
      'incorporated_from', t.incorporated_from, 'incorporated_to', t.incorporated_to,
      'exclude_sic', to_jsonb(t.exclude_sic),
      'waiting', v_waiting);
  end if;

  if t.source = 'companies_house' then
    -- UK-wide: one SIC code and one month at a time. The unit read least
    -- far first, then the newest month, then the codes in the target's
    -- order (puller.mjs ukUnits is the same order, for the editor).
    select u.unit into v_unit
      from (
        select s.code || ':' || to_char(m.month, 'YYYY-MM') as unit, m.month, s.ord
          from unnest(t.sic_codes) with ordinality as s(code, ord),
               generate_series(date_trunc('month', coalesce(t.incorporated_from, date '2010-01-01')),
                               date_trunc('month', coalesce(t.incorporated_to, current_date)),
                               interval '1 month') as m(month)
      ) u
     where not (u.unit = any (t.exhausted_towns))
     order by coalesce((t.cursor ->> u.unit)::integer, 0), u.month desc, u.ord
     limit 1;
    if v_unit is null then return null; end if;

    return jsonb_build_object(
      'source', 'companies_house',
      'target_id', t.id, 'unit', v_unit,
      'start_index', coalesce((t.cursor ->> v_unit)::integer, 0),
      'sic_codes', to_jsonb(t.sic_codes), 'company_types', to_jsonb(t.company_types),
      'incorporated_from', t.incorporated_from, 'incorporated_to', t.incorporated_to,
      'exclude_sic', to_jsonb(t.exclude_sic),
      'waiting', v_waiting);
  end if;

  -- A local source is pulled a unit at a time: a council and a business
  -- type for the FSA (paged, cursor = next page), a place for OSM.
  select u into v_unit
    from (
      select a::text || ':' || b::text as u
        from jsonb_array_elements_text(coalesce(t.source_query -> 'authorities', '[]')) a,
             jsonb_array_elements_text(coalesce(t.source_query -> 'business_types', '[]')) b
       where t.source = 'fsa'
      union all
      select a from jsonb_array_elements_text(coalesce(t.source_query -> 'areas', '[]')) a
       where t.source = 'osm'
    ) units
   where not (u = any (t.exhausted_towns))
   order by coalesce((t.cursor ->> u)::integer, 0), u
   limit 1;
  if v_unit is null then return null; end if;

  return jsonb_build_object(
    'source', t.source, 'target_id', t.id, 'unit', v_unit,
    'page', greatest(coalesce((t.cursor ->> v_unit)::integer, 1), 1),
    'query', t.source_query, 'waiting', v_waiting);
end
$fn$;

-- ---------- 4. a page of companies ----------
-- p_town is the cursor key: a town, or for a UK-wide target a unit. A
-- unit is never written as a company's town; a company the register gives
-- no locality for simply has none.

create or replace function public.prospect_insert_candidates(
  p_target_id uuid, p_town text, p_next_index integer, p_exhausted boolean, p_rows jsonb)
returns integer language plpgsql security definer
set search_path = public, pg_catalog as $fn$
declare
  v_n integer;
  v_town text := case when p_town ~ '[0-9]' then null else p_town end;
begin
  with incoming as (
    select * from jsonb_to_recordset(coalesce(p_rows, '[]'::jsonb)) as x(
      company_number text, company_name text, company_type text, company_status text,
      incorporated_on date, sic_codes text[], activity text, town text, postcode text, address text)
    where company_number ~ '^[A-Z0-9]{8}$' and nullif(btrim(company_name), '') is not null
  ), fresh as (
    select i.* from incoming i
     where not exists (select 1 from public.sales_leads l
                        where l.subscriber_type_evidence = 'Companies House ' || i.company_number)
       and not exists (select 1 from public.sales_leads l
                        where upper(regexp_replace(regexp_replace(l.company, '\m(LIMITED|LTD|LLP)\M\.?', '', 'gi'), '[^A-Za-z0-9]', '', 'g'))
                            = upper(regexp_replace(regexp_replace(i.company_name, '\m(LIMITED|LTD|LLP)\M\.?', '', 'gi'), '[^A-Za-z0-9]', '', 'g')))
  ), ins as (
    insert into public.prospect_candidate
      (target_id, company_number, company_name, company_type, company_status,
       incorporated_on, sic_codes, activity, town, postcode, address)
    select p_target_id, company_number, company_name, company_type, company_status,
           incorporated_on, coalesce(sic_codes, '{}'), activity, coalesce(nullif(town, ''), v_town), postcode, address
      from fresh
    on conflict (company_number) do nothing
    returning 1)
  select count(*) into v_n from ins;

  update public.prospect_target
     set cursor = cursor || jsonb_build_object(p_town, greatest(coalesce(p_next_index, 0), 0)),
         exhausted_towns = case when p_exhausted and not (p_town = any (exhausted_towns))
                                then exhausted_towns || p_town else exhausted_towns end,
         pulled = pulled + v_n,
         updated_at = now()
   where id = p_target_id;
  return v_n;
end
$fn$;

-- ---------- 5. saving and starting a target ----------

drop function if exists public.prospect_save_target(uuid, text, text[], text[], date, date, text, jsonb);

-- p_exclude_sic null keeps what a saved target has (and is empty for a new
-- one), so a page that predates the field cannot wipe a list by saving.
create or replace function public.prospect_save_target(
  p_id uuid, p_name text, p_towns text[], p_sic_codes text[], p_incorporated_from date default null, p_incorporated_to date default null,
  p_source text default 'companies_house', p_source_query jsonb default null, p_exclude_sic text[] default null)
returns uuid language plpgsql security definer
set search_path = public, pg_catalog as $fn$
declare
  v_id uuid;
  v_source text := coalesce(nullif(btrim(p_source), ''), 'companies_house');
  v_towns text[] := array(select distinct initcap(btrim(t)) from unnest(coalesce(p_towns, '{}')) t
                           where btrim(t) <> '' and btrim(t) !~ '[0-9]');
  -- In the order given, repeats dropped: a UK-wide target reads its codes
  -- in this order, and the editor says so. (select distinct would sort
  -- them, and a re-save would then look like a changed search.)
  v_sic text[] := array(select z.s from (select btrim(x) as s, min(o) as o
                                           from unnest(coalesce(p_sic_codes, '{}')) with ordinality as u(x, o)
                                          where btrim(x) <> '' group by 1) z order by z.o);
  v_excl text[];
  v_query jsonb := '{}'::jsonb;
  v_same boolean;
begin
  if nullif(btrim(coalesce(p_name, '')), '') is null then raise exception 'a target needs a name'; end if;
  if v_source not in ('companies_house', 'fsa', 'osm') then raise exception 'unknown source %', v_source; end if;

  if p_exclude_sic is null then
    v_excl := coalesce((select t.exclude_sic from public.prospect_target t where t.id = p_id), '{}');
  else
    v_excl := array(select z.s from (select btrim(x) as s, min(o) as o
                                       from unnest(p_exclude_sic) with ordinality as u(x, o)
                                      where btrim(x) <> '' group by 1) z order by z.o);
  end if;

  if v_source = 'companies_house' then
    -- Refused, not dropped: dropping "NG7" from a list of one would leave
    -- no towns, and no towns now means the whole UK.
    if exists (select 1 from unnest(coalesce(p_towns, '{}')) t where btrim(t) ~ '[0-9]') then
      raise exception 'a town, not a postcode';
    end if;
    if exists (select 1 from unnest(v_sic) s where s !~ '^[0-9]{2,5}$') then
      raise exception 'SIC codes are two to five digits';
    end if;
    if exists (select 1 from unnest(v_excl) s where s !~ '^[0-9]{2,5}$') then
      raise exception 'SIC codes to leave out are two to five digits';
    end if;
    if cardinality(v_towns) = 0 and cardinality(v_sic) = 0 then
      raise exception 'a UK-wide target (no towns) needs at least one SIC code';
    end if;
    if p_incorporated_from is not null and p_incorporated_to is not null and p_incorporated_from > p_incorporated_to then
      raise exception 'incorporated from is after incorporated to';
    end if;
  elsif v_source = 'fsa' then
    -- Whole numbers only; which councils and types exist is the edge
    -- function's list (local.mjs), and anything else is ignored there.
    v_query := jsonb_build_object(
      'authorities', coalesce((select jsonb_agg(distinct (x)::integer) from jsonb_array_elements_text(p_source_query -> 'authorities') x where x ~ '^[0-9]{1,5}$'), '[]'),
      'business_types', coalesce((select jsonb_agg(distinct (x)::integer) from jsonb_array_elements_text(p_source_query -> 'business_types') x where x ~ '^[0-9]{1,5}$'), '[]'));
    if jsonb_array_length(v_query -> 'authorities') = 0 then raise exception 'pick at least one council'; end if;
    if jsonb_array_length(v_query -> 'business_types') = 0 then raise exception 'pick at least one kind of food business'; end if;
    v_towns := '{}'; v_sic := '{}'; v_excl := '{}';
  else
    v_query := jsonb_build_object(
      'kinds', coalesce((select jsonb_agg(distinct x) from jsonb_array_elements_text(p_source_query -> 'kinds') x where x ~ '^[a-z_]{2,20}$'), '[]'),
      'areas', coalesce((select jsonb_agg(distinct x) from jsonb_array_elements_text(p_source_query -> 'areas') x where x ~ '^[A-Za-z][A-Za-z -]{1,39}$'), '[]'));
    if jsonb_array_length(v_query -> 'kinds') = 0 then raise exception 'pick at least one kind of business'; end if;
    if jsonb_array_length(v_query -> 'areas') = 0 then raise exception 'pick at least one place'; end if;
    v_towns := array(select jsonb_array_elements_text(v_query -> 'areas')); v_sic := '{}'; v_excl := '{}';
  end if;

  if p_id is null then
    insert into public.prospect_target (name, towns, sic_codes, exclude_sic, incorporated_from, incorporated_to, source, source_query)
    values (btrim(p_name), v_towns, v_sic, v_excl,
            case when v_source = 'companies_house' then p_incorporated_from end,
            case when v_source = 'companies_house' then p_incorporated_to end,
            v_source, v_query)
    returning id into v_id;
  else
    select t.source = v_source and t.sic_codes = v_sic and t.source_query = v_query
           and t.exclude_sic = v_excl
           and t.incorporated_from is not distinct from p_incorporated_from
           and t.incorporated_to is not distinct from p_incorporated_to
      into v_same from public.prospect_target t where t.id = p_id;
    if v_same is null then raise exception 'no such target'; end if;
    -- A changed search starts from page one; an unchanged one keeps its
    -- place. A UK-wide target keeps the units it has finished (they have
    -- digits in them; a town never does).
    update public.prospect_target t
       set name = btrim(p_name), towns = v_towns, sic_codes = v_sic, exclude_sic = v_excl,
           incorporated_from = case when v_source = 'companies_house' then p_incorporated_from end,
           incorporated_to = case when v_source = 'companies_house' then p_incorporated_to end,
           source = v_source, source_query = v_query,
           cursor = case when v_same then t.cursor else '{}'::jsonb end,
           exhausted_towns = case when v_same and v_source = 'companies_house'
                                  then array(select x from unnest(t.exhausted_towns) x
                                              where x = any (v_towns) or (cardinality(v_towns) = 0 and x ~ '[0-9]'))
                                  when v_same then t.exhausted_towns
                                  else '{}' end,
           updated_at = now()
     where t.id = p_id
     returning t.id into v_id;
  end if;
  return v_id;
end
$fn$;

create or replace function public.prospect_start(p_id uuid)
returns void language plpgsql security definer
set search_path = public, pg_catalog as $fn$
begin
  if not exists (
    select 1 from public.prospect_target
     where id = p_id and active
       and ((source = 'companies_house' and (cardinality(towns) > 0 or cardinality(sic_codes) > 0))
            or (source = 'fsa' and jsonb_array_length(coalesce(source_query -> 'authorities', '[]')) > 0
                               and jsonb_array_length(coalesce(source_query -> 'business_types', '[]')) > 0)
            or (source = 'osm' and jsonb_array_length(coalesce(source_query -> 'kinds', '[]')) > 0
                               and jsonb_array_length(coalesce(source_query -> 'areas', '[]')) > 0))) then
    raise exception 'save the target with somewhere to look first: towns, or SIC codes to search the whole UK';
  end if;
  update public.prospect_target set running = false, updated_at = now() where running and id <> p_id;
  update public.prospect_target set running = true, updated_at = now() where id = p_id;
end
$fn$;

-- ---------- 6. what the Lead gen tab reads: the leave-out list too ----------

create or replace function public.prospect_dashboard()
returns jsonb language sql stable security definer
set search_path = public, pg_catalog as $fn$
  select jsonb_build_object(
    'targets', (select jsonb_agg(jsonb_build_object(
        'id', t.id, 'name', t.name, 'towns', t.towns, 'sic_codes', t.sic_codes,
        'exclude_sic', t.exclude_sic,
        'incorporated_from', t.incorporated_from, 'incorporated_to', t.incorporated_to,
        'running', t.running, 'pulled', t.pulled, 'cursor', t.cursor,
        'exhausted_towns', t.exhausted_towns, 'note', t.note,
        'source', t.source, 'source_query', t.source_query) order by t.running desc, t.name)
      from public.prospect_target t where t.active),
    'counts', (select jsonb_object_agg(status, n) from (
        select status, count(*) as n from public.prospect_candidate group by 1) z),
    'services', (select jsonb_agg(jsonb_build_object('key', k.key, 'label', k.label) order by k.key)
      from public.prospect_knowledge k where k.kind = 'service' and k.active),
    'models', (select jsonb_agg(jsonb_build_object(
        'model', u.model, 'used', u.used, 'exhausted', u.exhausted, 'observed_rpd', u.observed_rpd,
        'project', case u.key_secret when 'GEMINI_RESEARCH_API_KEY' then 'research' else 'discovery' end)
        order by u.key_secret, u.used desc)
      from public.outreach_model_usage u
     where u.usage_day = public.outreach_quota_day()
       and u.key_secret in ('GEMINI_DISCOVERY_API_KEY', 'GEMINI_RESEARCH_API_KEY')),
    'chains', (select jsonb_object_agg(c.role, c.chain) from (
        select role, jsonb_agg(model order by priority) as chain
          from public.outreach_model where active and role like 'prospect\_%' group by role) c),
    'last_run', (select to_jsonb(r) from public.prospect_runs r
                  where coalesce(r.detail ->> 'mode', '') <> 'lookup' order by r.id desc limit 1),
    'last_lookup', (select to_jsonb(r) from public.prospect_runs r
                     where r.detail ->> 'mode' = 'lookup' order by r.id desc limit 1),
    'candidates', (select jsonb_agg(d.doc order by d.rank, d.score desc nulls last, d.at desc) from (
        select
          case c.status when 'scored' then 0 when 'disputed' then 1 when 'working' then 2
                        when 'queued' then 3 when 'researching' then 4 when 'no_site' then 5
                        when 'promoted' then 6 when 'no_fit' then 7 when 'refused' then 8 else 9 end as rank,
          c.lead_score as score, coalesce(c.finished_at, c.pulled_at) as at,
          jsonb_build_object(
            'id', c.id, 'company', c.company_name, 'number', c.company_number,
            'source', c.source, 'source_ref', c.source_ref, 'source_detail', c.source_detail,
            'has_phone', c.phone is not null, 'phone_source', c.phone_source,
            'town', c.town, 'activity', c.activity, 'incorporated_on', c.incorporated_on,
            'company_type', c.company_type, 'website', c.website,
            'website_confirmed_by', c.website_confirmed_by, 'website_outcome', c.website_outcome,
            'status', c.status, 'stage', c.stage, 'score', c.lead_score,
            'services', c.services, 'error', c.error, 'attempts', c.attempts, 'note', c.note,
            'cautions', c.state -> 'cautions', 'lookup_attempts', c.lookup_attempts,
            'promoted_lead_id', c.promoted_lead_id,
            'moves', (select count(*) from public.prospect_round r where r.candidate_id = c.id)) as doc
          from public.prospect_candidate c
         where c.status <> 'dismissed'
         order by 1, 2 desc nulls last, 3 desc
         limit 400) d)
  )
$fn$;

-- ---------- 7. four UK-wide targets, one per niche ----------
-- Active, not running. Incorporated by the end of 2024, so every company
-- has filed at least one set of accounts, and with it the headcount the
-- size band is read from. Codes checked against SIC 2007 (sic-2007.mjs):
-- 62011 is games software and 78100 does not exist, so neither is here.

insert into public.prospect_target (name, towns, sic_codes, exclude_sic, incorporated_from, incorporated_to, source, note)
select v.name, '{}', v.sic, '{}', v.f, date '2024-12-31', 'companies_house', v.note
  from (values
    ('UK B2B SaaS', '{62012,58290}'::text[], date '2012-01-01',
     'Business software development (62012) and other software publishing (58290). ICP niche 1.'),
    ('UK IT services and MSPs', '{62020,62030,62090,63110}'::text[], date '2005-01-01',
     'IT consultancy, facilities management, other IT services, data processing and hosting. ICP niche 2.'),
    ('UK tech recruitment', '{78109,78200}'::text[], date '2008-01-01',
     'Employment placement (78109) and temporary employment (78200); the agents sort tech from the rest. ICP niche 3.'),
    ('UK B2B marketing and lead-gen agencies', '{73110,70210}'::text[], date '2008-01-01',
     'Advertising agencies (73110) and PR and communications (70210). ICP niche 4.')
  ) as v(name, sic, f, note)
 where not exists (select 1 from public.prospect_target t where t.name = v.name);

-- ---------- grants ----------

revoke all on function public.prospect_pull_plan() from anon, authenticated, public;
revoke all on function public.prospect_insert_candidates(uuid, text, integer, boolean, jsonb) from anon, authenticated, public;
revoke all on function public.prospect_save_target(uuid, text, text[], text[], date, date, text, jsonb, text[]) from anon, public;
revoke all on function public.prospect_start(uuid) from anon, public;
revoke all on function public.prospect_dashboard() from anon, public;
grant execute on function public.prospect_save_target(uuid, text, text[], text[], date, date, text, jsonb, text[]) to authenticated;
grant execute on function public.prospect_start(uuid) to authenticated;
grant execute on function public.prospect_dashboard() to authenticated;
