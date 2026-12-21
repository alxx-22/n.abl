-- ============================================================
-- The content engine on a Google project of its own, and planned pieces
-- that arrive as drafts.
--
-- 1. Its own key. Until now the engine borrowed outreach's GEMINI_API_KEY
--    and left outreach a reserve of each model's day. These rows copy its
--    chains onto GEMINI_CONTENT_API_KEY, a function secret Alex adds from a
--    new Google project (business/KEYS.md). The function uses one project
--    at a time (providers.mjs, inUse): these rows once that secret is set,
--    the GEMINI_API_KEY rows until then. Never both on one day: pooling
--    two projects' free allowances for one job is what Google restricts
--    projects for, and a restriction would stop outreach too.
--    content_model_budget() needs no change: no outreach model is on this
--    key, so the engine has each model's whole day.
--
-- 2. Drafts by themselves. auto_plan gains "develop": with it on, the
--    ideas the scheduled run plans go straight into the making and come
--    back waiting for approval. The engine still never approves, schedules
--    or posts (content_transition() refuses it those moves). So that
--    unread drafts do not pile up while nobody looks, "below" then counts
--    every piece waiting on the team, not only ideas.
-- ============================================================

-- ---------- 1. The engine's own Google project ----------

insert into public.content_model (role, provider, model, key_secret, priority, rpd, gap_ms, temperature, max_tokens,
                                  price_in, price_out, billed, active, note)
select m.role, m.provider, m.model, 'GEMINI_CONTENT_API_KEY', m.priority, m.rpd, m.gap_ms, m.temperature, m.max_tokens,
       m.price_in, m.price_out, m.billed, m.active,
       'the engine''s own project: a copy of the ' || m.key_secret || ' row, 21 December 2026'
  from public.content_model m
 where m.provider = 'gemini' and m.key_secret = 'GEMINI_API_KEY'
on conflict do nothing;

-- ---------- 2. Planned pieces arrive as drafts ----------

create or replace function public.content_setting_guard()
returns trigger language plpgsql set search_path = public, pg_catalog as $$
begin
  if new.key = 'outreach_reserve' and not (jsonb_typeof(new.value) = 'number' and (new.value #>> '{}')::numeric between 0 and 0.9) then
    raise exception 'outreach_reserve is a share between 0 and 0.9.' using errcode = 'check_violation';
  end if;
  if new.key = 'paid_monthly_cap_usd' and not (jsonb_typeof(new.value) = 'number' and (new.value #>> '{}')::numeric between 0 and 500) then
    raise exception 'paid_monthly_cap_usd is a number of dollars from 0 to 500.' using errcode = 'check_violation';
  end if;
  if new.key = 'tick_limit' and not (jsonb_typeof(new.value) = 'number' and (new.value #>> '{}')::int between 1 and 5) then
    raise exception 'tick_limit is from 1 to 5.' using errcode = 'check_violation';
  end if;
  if new.key = 'experiment' and not (
       jsonb_typeof(new.value) = 'object'
       and jsonb_typeof(new.value -> 'per_cell') = 'number' and (new.value ->> 'per_cell')::numeric between 1 and 10
       and jsonb_typeof(new.value -> 'scripts') = 'number' and (new.value ->> 'scripts')::numeric between 0 and 10
       and (not (new.value ? 'articles') or (jsonb_typeof(new.value -> 'articles') = 'number' and (new.value ->> 'articles')::numeric between 0 and 10))
       and jsonb_typeof(new.value -> 'platforms') = 'array'
       and (select coalesce(bool_and(x = any (public.content_platforms())), true) from jsonb_array_elements_text(new.value -> 'platforms') x)) then
    raise exception 'experiment needs per_cell (1 to 10), scripts (0 to 10), articles if given (0 to 10) and a list of platforms.' using errcode = 'check_violation';
  end if;
  if new.key = 'link_target' and not (jsonb_typeof(new.value) = 'string' and (new.value #>> '{}') ~ '^https://(www\.)?nabl\.agency(/[^\s?#]*)?$') then
    raise exception 'link_target is a page on https://nabl.agency.' using errcode = 'check_violation';
  end if;
  if new.key = 'auto_plan' and not (
       jsonb_typeof(new.value) = 'object'
       and jsonb_typeof(new.value -> 'on') = 'boolean'
       and jsonb_typeof(new.value -> 'below') = 'number' and (new.value ->> 'below')::numeric between 0 and 20
       and jsonb_typeof(new.value -> 'count') = 'number' and (new.value ->> 'count')::numeric between 1 and 8
       and jsonb_typeof(new.value -> 'every_hours') = 'number' and (new.value ->> 'every_hours')::numeric between 1 and 720
       and (not (new.value ? 'develop') or jsonb_typeof(new.value -> 'develop') = 'boolean')) then
    raise exception 'auto_plan needs on (true or false), below (0 to 20), count (1 to 8), every_hours (1 to 720) and, if given, develop (true or false).' using errcode = 'check_violation';
  end if;
  new.updated_at := now();
  if auth.uid() is not null then new.updated_by := auth.uid(); end if;
  return new;
end $$;

-- Brands due a plan: planning on, fewer pieces waiting on the team than
-- 'below' (from the last three weeks; older ones no longer hold their place
-- in the test either), memory loaded, and not planned within 'every_hours'.
-- Waiting means ideas, or with 'develop' on everything up to the approval.
create or replace function public.content_plans_due()
returns table (brand_id uuid, slug text, count integer)
language sql stable security definer set search_path = public, pg_catalog as $$
  with s as (select coalesce((select value from public.content_setting where key = 'auto_plan'), '{}'::jsonb) as v)
  select b.id, b.slug, least(greatest(coalesce((s.v ->> 'count')::int, 4), 1), 8)
    from public.content_brand b, s
   where coalesce((s.v ->> 'on')::boolean, false)
     and (b.planned_at is null
          or b.planned_at < now() - make_interval(hours => least(greatest(coalesce((s.v ->> 'every_hours')::int, 24), 1), 720)))
     and (select count(*) from public.content_item i
           where i.brand_id = b.id and i.created_at > now() - interval '21 days'
             and i.state = any (case when coalesce((s.v ->> 'develop')::boolean, false)
                                     then array['idea', 'research', 'brief', 'draft', 'generation', 'quality_check', 'awaiting_approval']
                                     else array['idea'] end))
         < least(greatest(coalesce((s.v ->> 'below')::int, 3), 0), 20)
     and exists (select 1 from public.content_pillar p where p.brand_id = b.id and p.active)
   order by b.planned_at nulls first, b.slug
$$;

update public.content_setting
   set value = value || '{"develop": true}'::jsonb,
       note = 'The scheduled run plans the next pieces of the test for each brand with fewer than "below" pieces waiting on the team, "count" at a time, at most once every "every_hours" hours. With "develop" on it writes them too, so they arrive as drafts for approval; approving and posting stay a person''s.'
 where key = 'auto_plan' and jsonb_typeof(value) = 'object' and not (value ? 'develop');
