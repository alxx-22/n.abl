-- The lead writer reads the companies waiting for evidence even when
-- every model is out.
--
-- lead_writer_next takes an optional stage, so that when the Flash
-- allowance is spent the writer can still run the enrich step
-- (Companies House, their careers page, their jobs board, no model) on
-- the companies behind it. On 9 Dec nine companies sat unread from
-- 06:00 to 08:00 behind one waiting for the allowance, so their
-- evidence and rule score were missing when it came back.
--
-- The critique stays on the writer's key: the research key belongs to
-- the website lookup alone (outreach_model_lookup_uses_research_project,
-- ai-discovery.md section 3).

drop function if exists public.lead_writer_next();

create or replace function public.lead_writer_next(p_stage text default null)
returns jsonb language plpgsql security definer
set search_path = public, pg_catalog as $fn$
declare
  v_id    uuid;
  v_min   integer := coalesce((select (value #>> '{}')::integer from public.prospect_setting where key = 'writer_min_score'), 40);
  v_since timestamptz := coalesce((select (value #>> '{}')::timestamptz from public.prospect_setting where key = 'writer_since'), '2026-12-09'::timestamptz);
  v_ttl   interval := make_interval(secs => coalesce((select (value #>> '{}')::integer from public.prospect_setting where key = 'claim_ttl_seconds'), 600));
  v_max   integer := coalesce((select (value #>> '{}')::integer from public.prospect_setting where key = 'max_attempts'), 3);
begin
  -- Companies the agents have just scored high enough come in.
  insert into public.lead_draft (candidate_id)
  select c.id from public.prospect_candidate c
   where c.status = 'scored' and coalesce(c.lead_score, 0) >= v_min and c.finished_at >= v_since
     and not exists (select 1 from public.lead_draft d where d.candidate_id = c.id)
   order by c.lead_score desc, c.finished_at
   limit 10
  on conflict (candidate_id) do nothing;

  select d.id into v_id from public.lead_draft d
   where d.stage <> 'done' and (p_stage is null or d.stage = p_stage)
     and d.attempts < v_max and (d.claimed_at is null or d.claimed_at < now() - v_ttl)
   order by d.created_at
   limit 1 for update skip locked;
  if v_id is null then return null; end if;
  update public.lead_draft set claimed_at = now(), updated_at = now() where id = v_id;

  return public.lead_writer_row(v_id);
end
$fn$;

revoke all on function public.lead_writer_next(text) from anon, authenticated, public;
grant execute on function public.lead_writer_next(text) to service_role;
