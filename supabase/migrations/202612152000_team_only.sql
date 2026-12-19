-- ============================================================
-- The team only: being signed in is no longer enough.
--
-- Until now the site's rules let in any signed-in account ("to
-- authenticated using (true)"). That was safe while every account was
-- the team's, and stops being safe the moment anyone else has one: an
-- account added by mistake, sign-ups switched back on, or a function that
-- makes accounts. From here an account is on the team when its
-- app_metadata says { "team": true }, which only the service role can
-- set (the dashboard's Authentication > Users, or the Admin API). The
-- demo server and the demo-keys function already use the same rule.
--
-- Three layers:
--   1. public.is_team() reads the flag from auth.users, not from the
--      session's token, so adding or removing someone takes effect on
--      their next request rather than when their token next refreshes. A
--      banned or deleted account is never the team.
--   2. Every rule that let any signed-in account in now asks is_team().
--      That holds however the rows are reached: the API, Storage (the
--      quotes and documents buckets) or Realtime.
--   3. A check before every API request (PostgREST's db_pre_request)
--      turns away a signed-in account that is not the team. That covers
--      the functions the CRM calls (outreach_*, prospect_* and the rest),
--      which run with their owner's rights and check nothing themselves,
--      without rewriting each one. It does not run for Storage or
--      Realtime, which is why layer 2 is there.
-- Visitors without an account are untouched: the client portal (by
-- access key), the site's events and portal_login work as before, and so
-- does the service role the functions use.
--
-- Dated before the content engine (202612161200) on purpose: that
-- migration's rules ask is_team() too, so on a fresh database this one
-- has to come first.
--
-- If the check before each request ever misbehaves, this undoes that
-- part alone; the rules stay team-only:
--   alter role authenticator reset pgrst.db_pre_request;
--   notify pgrst, 'reload config';
-- ============================================================

-- ---------- 1. who is the team ----------

create or replace function public.is_team()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce((
    select u.raw_app_meta_data -> 'team' = 'true'::jsonb
       and u.deleted_at is null
       and (u.banned_until is null or u.banned_until <= now())
      from auth.users u
     where u.id = auth.uid()
  ), false)
$$;

comment on function public.is_team() is
  'True when the signed-in account is on the n.abl team: app_metadata.team is true (only the service role can set it), and the account is neither banned nor deleted.';

-- Visitors may ask too, and always hear false (they have no account).
-- Without this, a rule or check that mentions is_team() would fail for
-- every visitor with "permission denied", even where it is never reached:
-- Postgres checks the right to call every function in an expression
-- before it evaluates any of it.
revoke all on function public.is_team() from public;
grant execute on function public.is_team() to anon, authenticated, service_role;

-- ---------- 3. the check before every API request ----------
-- (defined before the rules are rewritten; switched on at the end, once
-- the rules are known to be right)

-- Runs as the request's own role: PostgREST calls it right after
-- switching to that role, so current_user is anon, authenticated or
-- service_role. Only a signed-in account is asked anything.
create or replace function public.team_only_requests()
returns void
language plpgsql stable
set search_path = ''
as $$
begin
  -- Two steps, not one "and": the inner test is only prepared for a
  -- signed-in request, so a visitor's request never depends on it.
  if current_user = 'authenticated' then
    if not public.is_team() then
      raise exception 'This account is not on the n.abl team.'
        using errcode = '42501', hint = 'Sign in with a team account.';
    end if;
  end if;
end $$;

comment on function public.team_only_requests() is
  'PostgREST db_pre_request: refuses any API request from a signed-in account that is not on the team (see public.is_team()).';

revoke all on function public.team_only_requests() from public;
grant execute on function public.team_only_requests() to anon, authenticated, service_role;

-- ---------- 2. the rules ----------
-- Each rule below let any signed-in account in. A rule whose test was
-- "true" now asks is_team() instead; one with a test of its own (the
-- buckets) keeps it and asks is_team() as well. The rules from the
-- dashboard are not in earlier migrations, so on a fresh database some
-- are not there: those are skipped. A rule already asking is_team() is
-- left alone, so this can run again.

do $$
declare
  r record;
  p record;
  team constant text := '(select public.is_team())';
  v_using text;
  v_check text;
begin
  for r in
    select * from (values
      -- clients' records: the team's side (clients read their own by key)
      ('public', 'clients', 'clients_team_select'),
      ('public', 'clients', 'clients_team_insert'),
      ('public', 'clients', 'clients_team_update'),
      ('public', 'clients', 'clients_team_delete'),
      ('public', 'documents', 'documents_team_select'),
      ('public', 'documents', 'documents_team_insert'),
      ('public', 'documents', 'documents_team_update'),
      ('public', 'documents', 'documents_team_delete'),
      ('public', 'meetings', 'meetings_team_select'),
      ('public', 'meetings', 'meetings_team_insert'),
      ('public', 'meetings', 'meetings_team_update'),
      ('public', 'meetings', 'meetings_team_delete'),
      ('public', 'projects', 'projects_team_select'),
      ('public', 'projects', 'projects_team_insert'),
      ('public', 'projects', 'projects_team_update'),
      ('public', 'projects', 'projects_team_delete'),
      ('public', 'quotes', 'quotes_team_select'),
      ('public', 'quotes', 'quotes_team_insert'),
      ('public', 'quotes', 'quotes_team_update'),
      ('public', 'quotes', 'quotes_team_delete'),
      -- the portal's keys and sign-in attempts
      ('public', 'access_key_rotations', 'access_key_rotations_team_select'),
      ('public', 'portal_login_attempts', 'portal_login_attempts_team_select'),
      ('public', 'portal_requests', 'team manages portal requests'),
      -- marketing consent, sends and suppression
      ('public', 'marketing_consent', 'team can add consent'),
      ('public', 'marketing_consent', 'team can read consent'),
      ('public', 'marketing_sends', 'team can add sends'),
      ('public', 'marketing_sends', 'team can read sends'),
      ('public', 'marketing_suppression', 'team can add suppression'),
      ('public', 'marketing_suppression', 'team can read suppression'),
      -- the sales CRM
      ('public', 'sales_activities', 'team can manage sales activities'),
      ('public', 'sales_contacts', 'team can manage sales contacts'),
      ('public', 'sales_email_drafts', 'team can manage sales email drafts'),
      ('public', 'sales_leads', 'team can manage sales leads'),
      ('public', 'sales_pipeline_events', 'team can manage sales pipeline events'),
      -- the quotes and documents buckets
      ('storage', 'objects', 'nabl_team_storage_all'),
      ('storage', 'objects', 'team_read_documents'),
      ('storage', 'objects', 'team_read_quotes'),
      ('storage', 'objects', 'team_upload_documents'),
      ('storage', 'objects', 'team_upload_quotes'),
      ('storage', 'objects', 'team_delete_documents'),
      ('storage', 'objects', 'team_delete_quotes')
    ) as v(s, t, name)
  loop
    select pol.qual, pol.with_check into p
      from pg_policies pol
     where pol.schemaname = r.s and pol.tablename = r.t and pol.policyname = r.name;
    if not found then
      raise notice 'No rule "%" on %.%: nothing to change.', r.name, r.s, r.t;
      continue;
    end if;
    if coalesce(p.qual, '') || coalesce(p.with_check, '') like '%is_team()%' then
      continue;
    end if;
    v_using := case when p.qual is null then null
                    when p.qual = 'true' then team
                    else '(' || p.qual || ') and ' || team end;
    v_check := case when p.with_check is null then null
                    when p.with_check = 'true' then team
                    else '(' || p.with_check || ') and ' || team end;
    execute format('alter policy %I on %I.%I', r.name, r.s, r.t)
      || coalesce(' using (' || v_using || ')', '')
      || coalesce(' with check (' || v_check || ')', '');
  end loop;
end $$;

-- Nothing may still let any signed-in account in: every permissive rule
-- that applies to signed-in accounts asks is_team(), or is a client's
-- read of their own rows by access key. Anything else stops the
-- migration here, and none of it is applied.
do $$
declare
  v_open text;
begin
  select string_agg(format('%s.%s "%s"', schemaname, tablename, policyname), ', '
                    order by schemaname, tablename, policyname)
    into v_open
    from pg_policies
   where schemaname in ('public', 'storage')
     and permissive = 'PERMISSIVE'
     and roles && array['authenticated', 'public']::name[]
     and coalesce(qual, '') || coalesce(with_check, '') not like '%is_team()%'
     and coalesce(qual, '') not like '%current_client_id()%';
  if v_open is not null then
    raise exception 'Still open to any signed-in account: %', v_open;
  end if;
end $$;

-- ---------- 3, switched on ----------
-- Refuses to replace a pre-request check someone else set: two checks
-- need merging into one function, not one silently dropped.
do $$
declare
  v_now text;
begin
  if not exists (select 1 from pg_roles where rolname = 'authenticator') then
    raise notice 'No authenticator role here (not Supabase): the check before each request is not set.';
    return;
  end if;
  select substr(c, length('pgrst.db_pre_request=') + 1) into v_now
    from pg_roles r, unnest(r.rolconfig) as c
   where r.rolname = 'authenticator' and c like 'pgrst.db_pre_request=%';
  if v_now is not null and v_now not in ('', 'public.team_only_requests') then
    raise exception 'The API already runs % before each request. Merge it into public.team_only_requests() rather than replace it.', v_now;
  end if;
  alter role authenticator set pgrst.db_pre_request = 'public.team_only_requests';
end $$;

notify pgrst, 'reload config';
