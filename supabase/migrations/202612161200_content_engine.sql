-- ============================================================
-- The content engine, phase 1: brand memory, content and its lifecycle,
-- the work queue, model chains and their costs, approvals and the audit.
--
-- business/19-content/README.md is the design. The rules that matter are
-- enforced here, not in the browser or the function:
--   * a piece changes state only through content_transition(), against
--     the table of allowed moves (content_move), and every move is audited;
--   * nothing reaches `approved` except content_approve(), by a person on
--     the team (public.is_team(), from 202612152000_team_only), and only
--     while no version that would go out has a blocking finding or is
--     unchecked; nor `scheduled` except content_schedule().
--     The engine cannot take either step, even by calling
--     content_transition() itself;
--   * check results are written only by the engine (service role): a person
--     edits a version by making a new one, which must be checked again;
--   * a claim cannot be stored without its evidence.
--
-- Gemini calls share outreach's daily ledger (outreach_model_usage): the
-- free allowance is per Google project and both systems spend it. Content
-- keeps a share of each model's day for outreach (content.outreach_reserve).
--
-- Every table carries brand_id, the path to more than one brand (phase 7).
-- The seed is a separate, generated migration (content_brand_<hash>.sql,
-- from business/19-content/brand-memory.json).
-- ============================================================

-- ---------- brands and brand memory ----------

create table if not exists public.content_brand (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  name        text not null check (length(name) between 1 and 80),
  profile     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.content_brand is 'A brand the content engine writes for. One today (n.abl); one per customer later.';

create table if not exists public.content_brand_fact (
  id           uuid primary key default gen_random_uuid(),
  brand_id     uuid not null references public.content_brand(id) on delete cascade,
  key          text not null check (key ~ '^[a-z0-9_.-]{2,60}$'),
  kind         text not null check (kind in ('positioning', 'service', 'not_offered', 'audience', 'problem', 'tone', 'rule',
                                             'example', 'claim', 'objection', 'term_use', 'term_avoid', 'cta', 'visual', 'campaign')),
  title        text not null check (length(title) between 1 and 200),
  body         text not null check (length(body) between 1 and 4000),
  tags         text[] not null default '{}',
  evidence     text,
  attribution  text[] not null default '{}',
  source       text,
  status       text not null default 'approved' check (status in ('approved', 'draft', 'retired')),
  weight       smallint not null default 1 check (weight between 0 and 9),
  search       tsvector,
  seeded       boolean not null default false,
  edited_at    timestamptz,
  edited_by    uuid,
  created_at   timestamptz not null default now(),
  unique (brand_id, key),
  -- A claim without evidence is a number someone would like to be true. The
  -- checks also need to know what the text must say about where it comes
  -- from (the attribution), or an HPE figure reads as an n.abl result.
  constraint content_claim_has_evidence check (
    kind not in ('claim', 'example') or (length(coalesce(evidence, '')) > 0 and cardinality(attribution) > 0))
);
comment on table public.content_brand_fact is 'Brand memory, one fact a row. Agents are given the facts their task needs; the checks enforce the claims, terms and what is not offered.';

create index if not exists content_brand_fact_search on public.content_brand_fact using gin (search);
create index if not exists content_brand_fact_kind on public.content_brand_fact (brand_id, kind) where status = 'approved';

create or replace function public.content_fact_touch()
returns trigger language plpgsql set search_path = public, pg_catalog as $$
begin
  new.search := setweight(to_tsvector('english', coalesce(new.title, '')), 'A')
             || setweight(to_tsvector('english', array_to_string(coalesce(new.tags, '{}'), ' ')), 'B')
             || setweight(to_tsvector('english', coalesce(new.body, '')), 'C');
  -- A person's edit is remembered, so a later seed never overwrites it.
  -- Where a fact came from is not theirs to change: a seeded fact stays
  -- seeded (and so can be retired but not deleted, or the next seed would
  -- bring it back), and a fact a person adds is never seeded.
  if auth.uid() is not null then
    new.edited_at := now();
    new.edited_by := auth.uid();
    new.seeded := case when tg_op = 'UPDATE' then old.seeded else false end;
  end if;
  return new;
end $$;

drop trigger if exists content_fact_touch on public.content_brand_fact;
create trigger content_fact_touch before insert or update on public.content_brand_fact
  for each row execute function public.content_fact_touch();

create table if not exists public.content_pillar (
  id            uuid primary key default gen_random_uuid(),
  brand_id      uuid not null references public.content_brand(id) on delete cascade,
  code          text not null check (code ~ '^[A-Z]$'),
  name          text not null check (length(name) between 1 and 80),
  purpose       text not null default '',
  topics        text[] not null default '{}',
  target_share  numeric(4,3) not null check (target_share between 0 and 1),
  active        boolean not null default true,
  unique (brand_id, code)
);

create table if not exists public.content_campaign (
  id          uuid primary key default gen_random_uuid(),
  brand_id    uuid not null references public.content_brand(id) on delete cascade,
  name        text not null check (length(name) between 1 and 120),
  goal        text,
  pillar_id   uuid references public.content_pillar(id) on delete set null,
  starts_on   date,
  ends_on     date,
  status      text not null default 'planned' check (status in ('planned', 'running', 'done')),
  notes       text,
  created_at  timestamptz not null default now(),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);

-- ---------- content and its lifecycle ----------

create sequence if not exists public.content_item_code_seq;

create or replace function public.content_urls_ok(p text[])
returns boolean language sql immutable as $$
  -- PostgreSQL's regular expressions repeat at most 255 times, so the
  -- length is checked on its own.
  select coalesce(bool_and(u ~ '^https?://[^\s]{3,}$' and length(u) <= 2000), true) from unnest(p) as u
$$;

create table if not exists public.content_item (
  id               uuid primary key default gen_random_uuid(),
  brand_id         uuid not null references public.content_brand(id) on delete cascade,
  -- Short and stable, for links and UTM tags later (phase 5).
  code             text not null unique default ('c' || lpad(nextval('public.content_item_code_seq')::text, 4, '0')),
  title            text not null check (length(title) between 3 and 200),
  angle            text check (length(angle) <= 1000),
  audience         text check (length(audience) <= 500),
  notes            text check (length(notes) <= 4000),
  source_urls      text[] not null default '{}' check (cardinality(source_urls) <= 3 and public.content_urls_ok(source_urls)),
  pillar_id        uuid references public.content_pillar(id) on delete set null,
  campaign_id      uuid references public.content_campaign(id) on delete set null,
  format           text not null default 'post' check (format in ('post', 'script', 'carousel', 'thread', 'article')),
  platforms        text[] not null default '{linkedin}' check (
                     cardinality(platforms) between 1 and 8
                     and platforms <@ array['linkedin', 'linkedin_page', 'instagram', 'facebook', 'threads', 'x', 'tiktok', 'youtube']),
  objective        text check (objective in ('awareness', 'education', 'engagement', 'trust', 'consideration', 'conversion')),
  state            text not null default 'idea' check (state in ('idea', 'research', 'brief', 'draft', 'generation', 'quality_check',
                     'awaiting_approval', 'approved', 'scheduled', 'published', 'analytics', 'archived', 'failed', 'rejected')),
  origin           text not null default 'person' check (origin in ('person', 'agent')),
  why              text,
  hook_options     text[] not null default '{}',
  brief            jsonb,
  research         jsonb,
  critique         text,
  auto_revisions   smallint not null default 0,
  critiqued        boolean not null default false,
  failed_step      text,
  failure          text,
  suggested_for    date,
  scheduled_for    timestamptz,
  published_url    text check (published_url is null or (published_url ~ '^https://[^\s]{3,}$' and length(published_url) <= 2000)),
  published_at     timestamptz,
  created_by       uuid,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  state_changed_at timestamptz not null default now()
);
comment on table public.content_item is 'One piece of content. Its state changes only through content_transition().';

create index if not exists content_item_brand_state on public.content_item (brand_id, state);
create index if not exists content_item_created on public.content_item (brand_id, created_at desc);

-- The allowed moves. supabase/functions/content-engine/lifecycle.mjs holds
-- the same list and the schema check compares the two.
create table if not exists public.content_move (
  from_state text not null,
  to_state   text not null,
  primary key (from_state, to_state)
);
insert into public.content_move (from_state, to_state) values
  ('idea', 'research'), ('idea', 'rejected'), ('idea', 'archived'),
  ('research', 'brief'), ('research', 'failed'), ('research', 'archived'),
  ('brief', 'draft'), ('brief', 'failed'), ('brief', 'archived'),
  ('draft', 'generation'), ('draft', 'quality_check'), ('draft', 'failed'), ('draft', 'archived'),
  ('generation', 'quality_check'), ('generation', 'failed'), ('generation', 'archived'),
  ('quality_check', 'awaiting_approval'), ('quality_check', 'failed'), ('quality_check', 'archived'),
  ('awaiting_approval', 'approved'), ('awaiting_approval', 'draft'), ('awaiting_approval', 'quality_check'),
  ('awaiting_approval', 'rejected'), ('awaiting_approval', 'archived'),
  ('approved', 'scheduled'), ('approved', 'published'), ('approved', 'quality_check'), ('approved', 'archived'),
  ('scheduled', 'approved'), ('scheduled', 'published'), ('scheduled', 'failed'), ('scheduled', 'archived'),
  ('published', 'analytics'), ('published', 'archived'),
  ('analytics', 'archived'),
  ('failed', 'research'), ('failed', 'brief'), ('failed', 'draft'), ('failed', 'generation'),
  ('failed', 'quality_check'), ('failed', 'archived'),
  ('rejected', 'idea'), ('rejected', 'archived'),
  ('archived', 'idea')
on conflict do nothing;

create or replace function public.content_item_guard()
returns trigger language plpgsql set search_path = public, pg_catalog as $$
declare
  v_moving boolean := coalesce(current_setting('content.transition', true), '') = 'on';
begin
  if tg_op = 'INSERT' then
    if new.state <> 'idea' and not v_moving then
      raise exception 'A new piece starts as an idea.' using errcode = 'check_violation';
    end if;
    if new.created_by is null then new.created_by := auth.uid(); end if;
    return new;
  end if;
  if new.state is distinct from old.state then
    if not v_moving then
      raise exception 'A piece changes state only through content_transition().' using errcode = 'insufficient_privilege';
    end if;
    new.state_changed_at := now();
  end if;
  -- What is being made follows from the format and the platforms: change
  -- them before it is developed, not halfway through.
  if (new.format is distinct from old.format or new.platforms is distinct from old.platforms)
     and old.state not in ('idea', 'rejected', 'archived') then
    raise exception 'Change the format or platforms while it is still an idea.' using errcode = 'check_violation';
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists content_item_guard on public.content_item;
create trigger content_item_guard before insert or update on public.content_item
  for each row execute function public.content_item_guard();

create table if not exists public.content_version (
  id             uuid primary key default gen_random_uuid(),
  item_id        uuid not null references public.content_item(id) on delete cascade,
  brand_id       uuid not null references public.content_brand(id) on delete cascade,
  platform       text not null check (platform in ('master', 'linkedin', 'linkedin_page', 'instagram', 'facebook', 'threads', 'x', 'tiktok', 'youtube')),
  text           text not null check (length(text) <= 20000),
  title          text check (length(title) <= 300),
  hashtags       text[] not null default '{}',
  first_comment  text check (length(first_comment) <= 3000),
  structure      jsonb,
  author         text not null check (author ~ '^(agent:[a-z_]+|person)$'),
  author_id      uuid,
  is_current     boolean not null default true,
  issues         jsonb,
  checked_at     timestamptz,
  fingerprint    jsonb,
  review         jsonb,
  created_at     timestamptz not null default now()
);
comment on table public.content_version is 'Every draft and edit, per platform. Check results (issues) are written only by the engine.';

create unique index if not exists content_version_current on public.content_version (item_id, platform) where is_current;

create table if not exists public.content_source (
  id            uuid primary key default gen_random_uuid(),
  item_id       uuid not null references public.content_item(id) on delete cascade,
  brand_id      uuid not null references public.content_brand(id) on delete cascade,
  url           text not null,
  title         text,
  publisher     text,
  -- Only quotes the research step found word for word in the page: the
  -- checks accept a figure from here, and from nowhere else outside the
  -- brand memory.
  excerpt       text not null default '',
  facts         jsonb not null default '[]'::jsonb,
  error         text,
  retrieved_at  timestamptz not null default now()
);
create index if not exists content_source_item on public.content_source (item_id);

-- ---------- the orchestrator's queue ----------

create table if not exists public.content_task (
  id            uuid primary key default gen_random_uuid(),
  item_id       uuid not null references public.content_item(id) on delete cascade,
  kind          text not null check (kind in ('research', 'brief', 'draft', 'adapt', 'check', 'critique', 'revise')),
  status        text not null default 'queued' check (status in ('queued', 'running', 'done', 'failed', 'dropped')),
  note          text check (length(note) <= 4000),
  requested_by  uuid,
  attempts      smallint not null default 0,
  run_after     timestamptz not null default now(),
  claimed_at    timestamptz,
  finished_at   timestamptz,
  error         text,
  created_at    timestamptz not null default now()
);
create index if not exists content_task_due on public.content_task (run_after) where status = 'queued';
-- One waiting step per piece, so two steps never race on one item.
create unique index if not exists content_task_one_queued on public.content_task (item_id) where status = 'queued';

-- ---------- models, usage and cost ----------

create table if not exists public.content_model (
  role         text not null check (role in ('strategy', 'research', 'messaging', 'quality')),
  provider     text not null check (provider in ('gemini', 'anthropic', 'openai', 'xai', 'openai_compatible')),
  model        text not null check (model ~ '^[A-Za-z0-9._:/-]{1,100}$'),
  key_secret   text not null,
  priority     smallint not null default 1,
  rpd          integer not null default 0 check (rpd >= 0),
  gap_ms       integer not null default 4000 check (gap_ms between 0 and 120000),
  temperature  numeric(3,2) check (temperature between 0 and 2),
  max_tokens   integer check (max_tokens between 256 and 32768),
  price_in     numeric(10,4) not null default 0 check (price_in >= 0),
  price_out    numeric(10,4) not null default 0 check (price_out >= 0),
  billed       boolean not null default false,
  active       boolean not null default true,
  note         text,
  primary key (role, provider, model, key_secret),
  -- The function reads only the secret this names, and only a name its
  -- provider's keys could have. Never the second Google project: that is
  -- a second free allowance, and Google's terms forbid working around a
  -- per-project limit.
  constraint content_model_key_matches_provider check (
       (provider = 'gemini' and key_secret ~ '^GEMINI_[A-Z0-9_]*$' and key_secret <> 'GEMINI_DISCOVERY_API_KEY')
    or (provider = 'anthropic' and key_secret ~ '^ANTHROPIC_[A-Z0-9_]*$')
    or (provider = 'openai' and key_secret ~ '^OPENAI_[A-Z0-9_]*$')
    or (provider = 'xai' and key_secret ~ '^XAI_[A-Z0-9_]*$')
    or (provider = 'openai_compatible' and key_secret ~ '^LOCAL_LLM_[A-Z0-9_]*$'))
);
comment on table public.content_model is 'Model chains per role. Prices are US dollars per million tokens at list price; billed = false means a free tier (cost recorded as 0, list cost kept).';

-- The chains start as copies of the outreach writer's (Flash models) and
-- editor's (Flash-Lite), on the writer's key only: the content engine uses
-- one Google project.
insert into public.content_model (role, provider, model, key_secret, priority, rpd, gap_ms, temperature, active, note)
select r.role, 'gemini', m.model, m.key_secret, m.priority, m.rpd, m.gap_ms, null, m.active,
       'copied from outreach role ' || m.role || ' on 16 December 2026'
  from public.outreach_model m
  join (values ('strategy', 'letter'), ('research', 'letter'), ('messaging', 'letter'), ('quality', 'editor')) as r(role, source)
    on m.role = r.source
 where m.key_secret = 'GEMINI_API_KEY'
on conflict do nothing;

create table if not exists public.content_model_usage (
  usage_day       date not null default ((now() at time zone 'utc')::date),
  provider        text not null,
  model           text not null,
  key_secret      text not null,
  used            integer not null default 0,
  observed_rpd    integer,
  exhausted       boolean not null default false,
  minute_limited  integer not null default 0,
  resting_until   timestamptz,
  tokens_in       bigint not null default 0,
  tokens_out      bigint not null default 0,
  cost_usd        numeric(12,6) not null default 0,
  list_cost_usd   numeric(12,6) not null default 0,
  primary key (usage_day, provider, model, key_secret)
);
comment on table public.content_model_usage is 'The content engine''s own use of each model per day. Gemini allowances live in outreach_model_usage, shared with outreach.';

create table if not exists public.content_agent_run (
  id             bigint generated always as identity primary key,
  brand_id       uuid references public.content_brand(id) on delete cascade,
  item_id        uuid references public.content_item(id) on delete set null,
  task_id        uuid references public.content_task(id) on delete set null,
  agent          text not null check (agent in ('ideas', 'research', 'brief', 'draft', 'adapt', 'critique', 'revise')),
  provider       text not null,
  model          text not null,
  outcome        text not null check (outcome in ('ok', 'skipped', 'quota', 'unavailable', 'timeout', 'error', 'bad_answer')),
  error          text check (length(error) <= 500),
  tokens_in      integer not null default 0,
  tokens_out     integer not null default 0,
  cost_usd       numeric(12,6) not null default 0,
  list_cost_usd  numeric(12,6) not null default 0,
  latency_ms     integer not null default 0,
  context_keys   text[] not null default '{}',
  created_at     timestamptz not null default now()
);
create index if not exists content_agent_run_created on public.content_agent_run (created_at desc);
create index if not exists content_agent_run_item on public.content_agent_run (item_id);

-- ---------- decisions and the audit ----------

create table if not exists public.content_approval (
  id           uuid primary key default gen_random_uuid(),
  item_id      uuid not null references public.content_item(id) on delete cascade,
  decision     text not null check (decision in ('approved', 'changes_requested', 'rejected')),
  note         text check (length(note) <= 4000),
  version_ids  uuid[] not null default '{}',
  decided_by   uuid not null,
  decided_at   timestamptz not null default now()
);
create index if not exists content_approval_item on public.content_approval (item_id, decided_at desc);

create table if not exists public.content_audit (
  id          bigint generated always as identity primary key,
  item_id     uuid references public.content_item(id) on delete cascade,
  brand_id    uuid references public.content_brand(id) on delete cascade,
  actor       text not null,
  action      text not null,
  from_state  text,
  to_state    text,
  detail      text,
  at          timestamptz not null default now()
);
create index if not exists content_audit_item on public.content_audit (item_id, at desc);

create table if not exists public.content_setting (
  key         text primary key check (key ~ '^[a-z_]{2,40}$'),
  value       jsonb not null,
  note        text,
  updated_at  timestamptz not null default now(),
  updated_by  uuid
);
insert into public.content_setting (key, value, note) values
  ('outreach_reserve', '0.4', 'Share of each shared Gemini model''s day kept for outreach (0 to 0.9).'),
  ('paid_monthly_cap_usd', '0', 'Spending cap for billed models, in US dollars a month. 0 keeps paid models off.'),
  ('platforms', '["linkedin", "linkedin_page", "instagram", "tiktok", "youtube"]', 'Platforms ideas may be planned for.'),
  ('formats', '["post", "script", "carousel", "thread", "article"]', 'Formats ideas may use.'),
  ('cadence', '{"days": [2, 3, 4]}', 'Publishing days for suggested slots (ISO weekdays, Monday is 1).'),
  ('tick_limit', '2', 'Tasks one scheduled run takes on.')
on conflict (key) do nothing;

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
  new.updated_at := now();
  if auth.uid() is not null then new.updated_by := auth.uid(); end if;
  return new;
end $$;

drop trigger if exists content_setting_guard on public.content_setting;
create trigger content_setting_guard before insert or update on public.content_setting
  for each row execute function public.content_setting_guard();

-- ---------- the rules, as functions ----------

create or replace function public.content_actor()
returns text language sql stable set search_path = public, pg_catalog as $$
  select case when auth.uid() is not null then 'person:' || auth.uid()::text else 'system' end
$$;

-- The one way a piece changes state.
create or replace function public.content_transition(
  p_item uuid, p_to text, p_reason text default null, p_actor text default null)
returns public.content_item
language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v_item public.content_item;
  v_from text;
begin
  select * into v_item from public.content_item where id = p_item for update;
  if not found then raise exception 'No such piece.' using errcode = 'no_data_found'; end if;
  v_from := v_item.state;
  if not exists (select 1 from public.content_move where from_state = v_from and to_state = p_to) then
    raise exception 'A piece cannot go from % to %.', v_from, p_to using errcode = 'check_violation';
  end if;
  -- Approving and scheduling are a person's decisions. Only the functions
  -- a person calls set this flag, and nothing outside SQL can.
  if p_to in ('approved', 'scheduled') and coalesce(current_setting('content.decision', true), '') <> 'on' then
    raise exception 'Only a person approves or schedules a piece.' using errcode = 'insufficient_privilege';
  end if;
  perform set_config('content.transition', 'on', true);
  update public.content_item
     set state = p_to,
         failed_step = case when p_to = 'failed' then v_from else null end,
         failure = case when p_to = 'failed' then left(coalesce(p_reason, 'stopped'), 500) else null end
   where id = p_item
  returning * into v_item;
  perform set_config('content.transition', 'off', true);
  insert into public.content_audit (item_id, brand_id, actor, action, from_state, to_state, detail)
  values (p_item, v_item.brand_id, coalesce(p_actor, public.content_actor()), 'move', v_from, p_to, left(p_reason, 500));
  return v_item;
end $$;

-- Queue a step for a piece, replacing any step still waiting for it.
create or replace function public.content_queue(
  p_item uuid, p_kind text, p_note text default null, p_requested_by uuid default null, p_after_seconds integer default 0)
returns uuid
language plpgsql security definer set search_path = public, pg_catalog as $$
declare v_id uuid;
begin
  update public.content_task set status = 'dropped', finished_at = now(), error = 'replaced by a newer step'
   where item_id = p_item and status = 'queued';
  insert into public.content_task (item_id, kind, note, requested_by, run_after)
  values (p_item, p_kind, p_note, p_requested_by, now() + make_interval(secs => greatest(coalesce(p_after_seconds, 0), 0)))
  returning id into v_id;
  return v_id;
end $$;

-- The steps that are due, claimed so no other run takes them. A step left
-- running for ten minutes died with its run: it is queued again, unless a
-- later step for the piece is already waiting.
create or replace function public.content_claim_tasks(p_limit integer default 2, p_item uuid default null)
returns setof public.content_task
language plpgsql security definer set search_path = public, pg_catalog as $$
begin
  update public.content_task t
     set status = 'failed', finished_at = now(), error = 'stopped mid-step; a later step is already waiting'
   where t.status = 'running' and t.claimed_at < now() - interval '10 minutes'
     and exists (select 1 from public.content_task q where q.item_id = t.item_id and q.status = 'queued');
  update public.content_task
     set status = 'queued', claimed_at = null, run_after = now(), error = 'stopped mid-step; tried again'
   where status = 'running' and claimed_at < now() - interval '10 minutes';
  return query
  update public.content_task t
     set status = 'running', claimed_at = now(), attempts = t.attempts + 1
   where t.id in (
     select q.id from public.content_task q
      where q.status = 'queued' and q.run_after <= now()
        and (p_item is null or q.item_id = p_item)
        and not exists (select 1 from public.content_task r where r.item_id = q.item_id and r.status = 'running')
      order by q.run_after
      for update skip locked
      limit greatest(1, least(coalesce(p_limit, 2), 10)))
  returning t.*;
end $$;

-- How a step ended. `busy`: every model was out of allowance or down, which
-- is nobody's fault, so the attempt is not counted. After three counted
-- attempts the piece stops, with the reason, for a person to retry.
create or replace function public.content_finish_task(
  p_task uuid, p_outcome text, p_error text default null, p_retry_seconds integer default 600)
returns void
language plpgsql security definer set search_path = public, pg_catalog as $$
declare v_task public.content_task;
begin
  select * into v_task from public.content_task where id = p_task for update;
  if not found or v_task.status <> 'running' then return; end if;
  if p_outcome = 'done' or p_outcome = 'dropped' then
    update public.content_task set status = p_outcome, finished_at = now(), error = left(p_error, 500) where id = p_task;
  elsif (p_outcome = 'busy' or p_outcome = 'retry')
        and exists (select 1 from public.content_task q where q.item_id = v_task.item_id and q.status = 'queued') then
    -- A person asked for something newer while this step ran (changes, an
    -- edit): theirs goes ahead and this one is not tried again.
    update public.content_task set status = 'dropped', finished_at = now(), error = 'a newer step is waiting' where id = p_task;
  elsif p_outcome = 'busy' or (p_outcome = 'retry' and v_task.attempts < 3) then
    update public.content_task
       set status = 'queued', claimed_at = null, error = left(p_error, 500),
           attempts = case when p_outcome = 'busy' then greatest(v_task.attempts - 1, 0) else v_task.attempts end,
           run_after = now() + make_interval(secs => least(greatest(coalesce(p_retry_seconds, 600), 30), 21600))
     where id = p_task;
  else
    update public.content_task set status = 'failed', finished_at = now(), error = left(p_error, 500) where id = p_task;
    if exists (select 1 from public.content_item i join public.content_move m on m.from_state = i.state and m.to_state = 'failed' where i.id = v_task.item_id) then
      perform public.content_transition(v_task.item_id, 'failed', coalesce(p_error, 'the step failed'), 'agent:' || v_task.kind);
    end if;
  end if;
end $$;

-- New versions from the engine replace the current ones for their
-- platforms in one step, so a piece is never left without a current
-- version if a write fails halfway.
create or replace function public.content_add_versions(p_item uuid, p_versions jsonb)
returns setof public.content_version
language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v_brand uuid;
  v jsonb;
begin
  select brand_id into v_brand from public.content_item where id = p_item;
  if v_brand is null then raise exception 'No such piece.' using errcode = 'no_data_found'; end if;
  if jsonb_typeof(p_versions) is distinct from 'array' then raise exception 'Versions come as a list.' using errcode = 'check_violation'; end if;
  for v in select * from jsonb_array_elements(p_versions) loop
    update public.content_version set is_current = false where item_id = p_item and platform = v->>'platform' and is_current;
    return query
    insert into public.content_version (item_id, brand_id, platform, text, title, hashtags, first_comment, structure, author)
    values (p_item, v_brand, v->>'platform', v->>'text', v->>'title',
            coalesce(array(select jsonb_array_elements_text(case when jsonb_typeof(v->'hashtags') = 'array' then v->'hashtags' else '[]'::jsonb end)), '{}'),
            v->>'first_comment', nullif(v->'structure', 'null'::jsonb), coalesce(v->>'author', 'agent:draft'))
    returning *;
  end loop;
end $$;

-- ---------- what a person can do ----------

create or replace function public.content_require_person()
returns uuid language plpgsql stable set search_path = public, pg_catalog as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = 'insufficient_privilege'; end if;
  if not public.is_team() then
    raise exception 'This account is not on the n.abl team.' using errcode = 'insufficient_privilege';
  end if;
  return auth.uid();
end $$;

create or replace function public.content_develop(p_item uuid)
returns public.content_item
language plpgsql security definer set search_path = public, pg_catalog as $$
declare v_item public.content_item;
begin
  perform public.content_require_person();
  v_item := public.content_transition(p_item, 'research', 'developed by a person');
  perform public.content_queue(p_item, 'research');
  return v_item;
end $$;

-- Approval: the gate. Every version that would go out (the platform
-- versions, and the master when it is the script or the slides) must have
-- been checked, and none may have a blocking finding.
create or replace function public.content_approve(p_item uuid, p_note text default null)
returns public.content_item
language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v_person uuid := public.content_require_person();
  v_item public.content_item;
  v_versions uuid[];
begin
  select * into v_item from public.content_item where id = p_item for update;
  if not found then raise exception 'No such piece.' using errcode = 'no_data_found'; end if;
  if v_item.state <> 'awaiting_approval' then
    raise exception 'Only a piece waiting for approval can be approved (this one is %).', v_item.state using errcode = 'check_violation';
  end if;
  if exists (
    select 1 from public.content_version v
     where v.item_id = p_item and v.is_current
       and (v.platform <> 'master' or v_item.format in ('script', 'carousel'))
       and (v.checked_at is null
            or exists (select 1 from jsonb_array_elements(coalesce(v.issues, '[]'::jsonb)) e where e->>'severity' = 'block'))) then
    raise exception 'It cannot be approved while a version is unchecked or has a blocking finding. Edit it, or ask for changes.' using errcode = 'check_violation';
  end if;
  if not exists (select 1 from public.content_version v where v.item_id = p_item and v.is_current and v.platform <> 'master') then
    raise exception 'There is nothing to approve yet.' using errcode = 'check_violation';
  end if;
  select array_agg(v.id order by v.platform) into v_versions
    from public.content_version v where v.item_id = p_item and v.is_current;
  insert into public.content_approval (item_id, decision, note, version_ids, decided_by)
  values (p_item, 'approved', p_note, v_versions, v_person);
  perform set_config('content.decision', 'on', true);
  v_item := public.content_transition(p_item, 'approved', coalesce(p_note, 'approved'));
  perform set_config('content.decision', 'off', true);
  return v_item;
end $$;

create or replace function public.content_request_changes(p_item uuid, p_note text)
returns public.content_item
language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v_person uuid := public.content_require_person();
  v_item public.content_item;
begin
  if length(trim(coalesce(p_note, ''))) < 3 then raise exception 'Say what to change.' using errcode = 'check_violation'; end if;
  v_item := public.content_transition(p_item, 'draft', 'changes requested');
  insert into public.content_approval (item_id, decision, note, decided_by) values (p_item, 'changes_requested', p_note, v_person);
  perform public.content_queue(p_item, 'revise', p_note, v_person);
  return v_item;
end $$;

create or replace function public.content_reject(p_item uuid, p_note text default null)
returns public.content_item
language plpgsql security definer set search_path = public, pg_catalog as $$
declare v_person uuid := public.content_require_person();
begin
  update public.content_task set status = 'dropped', finished_at = now(), error = 'rejected' where item_id = p_item and status = 'queued';
  insert into public.content_approval (item_id, decision, note, decided_by) values (p_item, 'rejected', p_note, v_person);
  return public.content_transition(p_item, 'rejected', coalesce(p_note, 'rejected'));
end $$;

-- A person's edit is a new version, checked again before it can go out.
create or replace function public.content_edit_version(
  p_version uuid, p_text text, p_title text default null, p_hashtags text[] default null, p_first_comment text default null)
returns public.content_version
language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v_person uuid := public.content_require_person();
  v_old public.content_version;
  v_item public.content_item;
  v_new public.content_version;
begin
  select * into v_old from public.content_version where id = p_version for update;
  if not found or not v_old.is_current then raise exception 'That version has been replaced: reload and edit the current one.' using errcode = 'check_violation'; end if;
  select * into v_item from public.content_item where id = v_old.item_id for update;
  if v_item.state not in ('awaiting_approval', 'approved', 'scheduled') then
    raise exception 'It can be edited once it is waiting for you (it is %).', v_item.state using errcode = 'check_violation';
  end if;
  if length(trim(coalesce(p_text, ''))) = 0 then raise exception 'The text is empty.' using errcode = 'check_violation'; end if;
  update public.content_version set is_current = false where id = p_version;
  insert into public.content_version (item_id, brand_id, platform, text, title, hashtags, first_comment, structure, author, author_id, is_current)
  values (v_old.item_id, v_old.brand_id, v_old.platform, p_text, coalesce(p_title, v_old.title),
          coalesce(p_hashtags, v_old.hashtags), coalesce(p_first_comment, v_old.first_comment), v_old.structure, 'person', v_person, true)
  returning * into v_new;
  if v_item.state = 'scheduled' then
    -- Taken off the schedule: it goes out only once it is approved again.
    update public.content_item set scheduled_for = null where id = v_item.id;
    perform set_config('content.decision', 'on', true);
    perform public.content_transition(v_item.id, 'approved', 'edited after scheduling');
    perform set_config('content.decision', 'off', true);
  end if;
  perform public.content_transition(v_item.id, 'quality_check', 'edited by a person');
  perform public.content_queue(v_item.id, 'check', 'edited by a person', v_person);
  return v_new;
end $$;

create or replace function public.content_schedule(p_item uuid, p_at timestamptz)
returns public.content_item
language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v_item public.content_item;
  v_when text := to_char(p_at at time zone 'Europe/London', 'DD Mon YYYY HH24:MI');
begin
  perform public.content_require_person();
  if p_at is null or p_at < now() then raise exception 'Pick a time in the future.' using errcode = 'check_violation'; end if;
  select * into v_item from public.content_item where id = p_item for update;
  if not found then raise exception 'No such piece.' using errcode = 'no_data_found'; end if;
  -- Moving a scheduled piece to another time is not a new decision.
  if v_item.state = 'scheduled' then
    update public.content_item set scheduled_for = p_at where id = p_item returning * into v_item;
    insert into public.content_audit (item_id, brand_id, actor, action, detail)
    values (p_item, v_item.brand_id, public.content_actor(), 'rescheduled', 'moved to ' || v_when);
    return v_item;
  end if;
  update public.content_item set scheduled_for = p_at where id = p_item;
  perform set_config('content.decision', 'on', true);
  v_item := public.content_transition(p_item, 'scheduled', 'scheduled for ' || v_when);
  perform set_config('content.decision', 'off', true);
  return v_item;
end $$;

create or replace function public.content_unschedule(p_item uuid)
returns public.content_item
language plpgsql security definer set search_path = public, pg_catalog as $$
declare v_item public.content_item;
begin
  perform public.content_require_person();
  update public.content_item set scheduled_for = null where id = p_item;
  perform set_config('content.decision', 'on', true);
  v_item := public.content_transition(p_item, 'approved', 'unscheduled');
  perform set_config('content.decision', 'off', true);
  return v_item;
end $$;

-- Until phase 4 publishes, a person posts it and records where.
create or replace function public.content_mark_published(p_item uuid, p_url text, p_at timestamptz default null)
returns public.content_item
language plpgsql security definer set search_path = public, pg_catalog as $$
begin
  perform public.content_require_person();
  if p_url is null or p_url !~ '^https://[^\s]{3,}$' or length(p_url) > 2000 then raise exception 'Give the link to the published post.' using errcode = 'check_violation'; end if;
  update public.content_item set published_url = p_url, published_at = coalesce(p_at, now()) where id = p_item;
  return public.content_transition(p_item, 'published', 'published at ' || p_url);
end $$;

create or replace function public.content_archive(p_item uuid)
returns public.content_item
language plpgsql security definer set search_path = public, pg_catalog as $$
begin
  perform public.content_require_person();
  update public.content_task set status = 'dropped', finished_at = now(), error = 'archived' where item_id = p_item and status = 'queued';
  return public.content_transition(p_item, 'archived', 'archived');
end $$;

create or replace function public.content_restore(p_item uuid)
returns public.content_item
language plpgsql security definer set search_path = public, pg_catalog as $$
begin
  perform public.content_require_person();
  return public.content_transition(p_item, 'idea', 'brought back as an idea');
end $$;

-- "Try again" resumes at the step that stopped.
create or replace function public.content_retry(p_item uuid)
returns public.content_item
language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v_item public.content_item;
  v_step text;
begin
  perform public.content_require_person();
  select * into v_item from public.content_item where id = p_item;
  if not found or v_item.state <> 'failed' then raise exception 'Only a stopped piece can be tried again.' using errcode = 'check_violation'; end if;
  v_step := coalesce(v_item.failed_step, 'research');
  v_item := public.content_transition(p_item, v_step, 'tried again');
  perform public.content_queue(p_item, case v_step when 'research' then 'research' when 'brief' then 'brief' when 'draft' then 'draft'
                                                   when 'generation' then 'adapt' else 'check' end);
  return v_item;
end $$;

-- ---------- model budgets (service role) ----------

create or replace function public.content_setting_num(p_key text, p_default numeric)
returns numeric language sql stable set search_path = public, pg_catalog as $$
  select coalesce((select (value #>> '{}')::numeric from public.content_setting where key = p_key and jsonb_typeof(value) = 'number'), p_default)
$$;

-- What the content engine may still spend on a model today. For Gemini the
-- day is outreach's day too: content stops once the shared count reaches
-- the ceiling less outreach's reserve, when outreach uses the same model.
create or replace function public.content_model_budget(p_provider text, p_model text, p_key_secret text)
returns jsonb
language plpgsql stable security definer set search_path = public, pg_catalog as $$
declare
  v_rpd integer;
  v_billed boolean;
  v_used integer;
  v_observed integer;
  v_exhausted boolean;
  v_resting timestamptz;
  v_shared boolean;
  v_ceiling integer;
  v_share integer;
  v_cap numeric;
begin
  select max(rpd), bool_or(billed) into v_rpd, v_billed
    from public.content_model where provider = p_provider and model = p_model and key_secret = p_key_secret and active;
  if v_rpd is null then return jsonb_build_object('left', 0, 'reason', 'not in the content registry'); end if;

  if p_provider = 'gemini' then
    select u.used, u.observed_rpd, u.exhausted, u.resting_until into v_used, v_observed, v_exhausted, v_resting
      from public.outreach_model_usage u
     where u.usage_day = public.outreach_quota_day() and u.model = p_model and u.key_secret = p_key_secret;
    if v_resting > now() then return jsonb_build_object('left', 0, 'resting_until', v_resting); end if;
    if coalesce(v_exhausted, false) then return jsonb_build_object('left', 0, 'reason', 'today''s allowance is spent'); end if;
    v_shared := exists (select 1 from public.outreach_model where model = p_model and key_secret = p_key_secret and active);
    v_ceiling := coalesce(v_observed, (select max(rpd) from public.outreach_model where model = p_model and key_secret = p_key_secret and active), v_rpd);
    v_share := case when v_shared then floor(v_ceiling * (1 - public.content_setting_num('outreach_reserve', 0.4)))::int else v_ceiling end;
    if coalesce(v_used, 0) >= v_share then
      return jsonb_build_object('left', 0, 'reason', case when v_shared then 'the rest of today is kept for outreach' else 'today''s allowance is spent' end);
    end if;
    return jsonb_build_object('left', v_share - coalesce(v_used, 0));
  end if;

  if v_billed then
    v_cap := public.content_setting_num('paid_monthly_cap_usd', 0);
    if v_cap <= 0 then return jsonb_build_object('left', 0, 'reason', 'paid models are off (no monthly cap set)'); end if;
    if (select coalesce(sum(cost_usd), 0) from public.content_model_usage
         where usage_day >= date_trunc('month', now() at time zone 'utc')::date) >= v_cap then
      return jsonb_build_object('left', 0, 'reason', 'this month''s spending cap is reached');
    end if;
  end if;
  select u.used, u.observed_rpd, u.exhausted, u.resting_until into v_used, v_observed, v_exhausted, v_resting
    from public.content_model_usage u
   where u.usage_day = (now() at time zone 'utc')::date and u.provider = p_provider and u.model = p_model and u.key_secret = p_key_secret;
  if v_resting > now() then return jsonb_build_object('left', 0, 'resting_until', v_resting); end if;
  if coalesce(v_exhausted, false) then return jsonb_build_object('left', 0, 'reason', 'today''s allowance is spent'); end if;
  return jsonb_build_object('left', greatest(coalesce(v_observed, v_rpd) - coalesce(v_used, 0), 0));
end $$;

create or replace function public.content_record_call(
  p_provider text, p_model text, p_key_secret text,
  p_rate_limited boolean default false, p_minute_limited boolean default false,
  p_tokens_in integer default 0, p_tokens_out integer default 0,
  p_cost numeric default 0, p_list_cost numeric default 0)
returns void
language plpgsql security definer set search_path = public, pg_catalog as $$
begin
  insert into public.content_model_usage as u
    (usage_day, provider, model, key_secret, used, minute_limited, tokens_in, tokens_out, cost_usd, list_cost_usd, exhausted)
  values ((now() at time zone 'utc')::date, p_provider, p_model, p_key_secret, 1,
          case when p_minute_limited then 1 else 0 end, coalesce(p_tokens_in, 0), coalesce(p_tokens_out, 0),
          coalesce(p_cost, 0), coalesce(p_list_cost, 0), coalesce(p_rate_limited, false))
  on conflict (usage_day, provider, model, key_secret) do update
    set used = u.used + 1,
        minute_limited = u.minute_limited + case when p_minute_limited then 1 else 0 end,
        tokens_in = u.tokens_in + excluded.tokens_in,
        tokens_out = u.tokens_out + excluded.tokens_out,
        cost_usd = u.cost_usd + excluded.cost_usd,
        list_cost_usd = u.list_cost_usd + excluded.list_cost_usd,
        exhausted = u.exhausted or p_rate_limited,
        observed_rpd = case when p_rate_limited then u.used + 1 else u.observed_rpd end;
  -- Gemini's allowance is shared with outreach: the shared ledger counts
  -- this call too, and learns the real ceiling from a refusal.
  if p_provider = 'gemini' then
    perform public.outreach_record_call(p_model, p_rate_limited, p_minute_limited, p_key_secret);
  end if;
end $$;

create or replace function public.content_model_rest(p_provider text, p_model text, p_key_secret text, p_seconds integer default 600)
returns void
language plpgsql security definer set search_path = public, pg_catalog as $$
begin
  if p_provider = 'gemini' then
    perform public.outreach_model_rest(p_model, p_key_secret, p_seconds);
    return;
  end if;
  insert into public.content_model_usage as u (usage_day, provider, model, key_secret, resting_until)
  values ((now() at time zone 'utc')::date, p_provider, p_model, p_key_secret,
          now() + make_interval(secs => least(greatest(coalesce(p_seconds, 600), 30), 3600)))
  on conflict (usage_day, provider, model, key_secret) do update set resting_until = excluded.resting_until;
end $$;

-- ---------- the scheduled run's secret ----------

create or replace function public.content_verify_cron_secret(p_secret text)
returns boolean
language plpgsql stable security definer
set search_path to 'vault', 'extensions', 'pg_catalog', 'public' as $$
declare v_expected text;
begin
  select decrypted_secret into v_expected from vault.decrypted_secrets where name = 'content_cron_secret' limit 1;
  if v_expected is null or p_secret is null then return false; end if;
  return extensions.digest(v_expected, 'sha256') = extensions.digest(p_secret, 'sha256');
end $$;

create or replace function public.content_cron_secret()
returns text
language plpgsql stable security definer
set search_path to 'vault', 'pg_catalog', 'public' as $$
begin
  return (select decrypted_secret from vault.decrypted_secrets where name = 'content_cron_secret' limit 1);
end $$;

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'vault')
     and not exists (select 1 from vault.secrets where name = 'content_cron_secret') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'content_cron_secret',
                                'The content-engine function''s scheduled run');
  end if;
end $$;

-- Every five minutes, but only when a step is due: an idle engine costs no
-- invocations.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') and exists (select 1 from pg_extension where extname = 'pg_net') then
    perform cron.unschedule('content-engine') where exists (select 1 from cron.job where jobname = 'content-engine');
    perform cron.schedule('content-engine', '*/5 * * * *', $job$
      select net.http_post(
        url := 'https://rrkcoqopcqtowbyismcq.supabase.co/functions/v1/content-engine',
        headers := jsonb_build_object('content-type', 'application/json', 'x-content-secret', public.content_cron_secret()),
        body := jsonb_build_object('tick', true),
        timeout_milliseconds := 150000)
      where exists (select 1 from public.content_task where status = 'queued' and run_after <= now())
    $job$);
  end if;
end $$;

-- ---------- who may do what ----------

alter table public.content_brand enable row level security;
alter table public.content_brand_fact enable row level security;
alter table public.content_pillar enable row level security;
alter table public.content_campaign enable row level security;
alter table public.content_item enable row level security;
alter table public.content_move enable row level security;
alter table public.content_version enable row level security;
alter table public.content_source enable row level security;
alter table public.content_task enable row level security;
alter table public.content_model enable row level security;
alter table public.content_model_usage enable row level security;
alter table public.content_agent_run enable row level security;
alter table public.content_approval enable row level security;
alter table public.content_audit enable row level security;
alter table public.content_setting enable row level security;

do $$
declare t text;
begin
  -- The team reads everything; other signed-in accounts and anonymous
  -- visitors nothing.
  foreach t in array array['content_brand', 'content_brand_fact', 'content_pillar', 'content_campaign', 'content_item',
                           'content_move', 'content_version', 'content_source', 'content_task', 'content_model',
                           'content_model_usage', 'content_agent_run', 'content_approval', 'content_audit', 'content_setting'] loop
    execute format('revoke all on public.%I from anon', t);
    execute format('drop policy if exists "team reads %s" on public.%I', t, t);
    execute format('create policy "team reads %s" on public.%I for select to authenticated using ((select public.is_team()))', t, t);
  end loop;
end $$;

-- Brand memory, pillars and campaigns are the team's to edit. A seeded fact
-- is retired rather than deleted, so a later seed does not bring it back.
drop policy if exists "team edits brand facts" on public.content_brand_fact;
create policy "team edits brand facts" on public.content_brand_fact for insert to authenticated with check ((select public.is_team()));
drop policy if exists "team updates brand facts" on public.content_brand_fact;
create policy "team updates brand facts" on public.content_brand_fact for update to authenticated using ((select public.is_team())) with check ((select public.is_team()));
drop policy if exists "team deletes its own facts" on public.content_brand_fact;
create policy "team deletes its own facts" on public.content_brand_fact for delete to authenticated using (not seeded and (select public.is_team()));

drop policy if exists "team edits pillars" on public.content_pillar;
create policy "team edits pillars" on public.content_pillar for update to authenticated using ((select public.is_team())) with check ((select public.is_team()));
drop policy if exists "team adds pillars" on public.content_pillar;
create policy "team adds pillars" on public.content_pillar for insert to authenticated with check ((select public.is_team()));

drop policy if exists "team manages campaigns" on public.content_campaign;
create policy "team manages campaigns" on public.content_campaign for all to authenticated using ((select public.is_team())) with check ((select public.is_team()));

-- Pieces: the team adds ideas and edits what an idea is; the engine and the
-- functions above do the rest. Column grants keep the brief, the research,
-- the state and the failure out of a person's direct reach.
drop policy if exists "team adds ideas" on public.content_item;
create policy "team adds ideas" on public.content_item for insert to authenticated with check ((select public.is_team()));
drop policy if exists "team edits ideas" on public.content_item;
create policy "team edits ideas" on public.content_item for update to authenticated using ((select public.is_team())) with check ((select public.is_team()));
revoke insert, update, delete on public.content_item from authenticated;
grant insert (brand_id, title, angle, audience, notes, source_urls, pillar_id, campaign_id, format, platforms, objective, suggested_for)
  on public.content_item to authenticated;
grant update (title, angle, audience, notes, source_urls, pillar_id, campaign_id, format, platforms, objective, suggested_for)
  on public.content_item to authenticated;
-- A new piece takes its code from the sequence.
grant usage, select on sequence public.content_item_code_seq to authenticated, service_role;

-- Versions, sources, tasks, runs, approvals, the audit and usage are written
-- only by the engine and the functions above.
revoke insert, update, delete on public.content_version, public.content_source, public.content_task,
  public.content_agent_run, public.content_approval, public.content_audit, public.content_model_usage,
  public.content_move from authenticated;

-- Model chains and settings: the team may tune them; the checks above keep
-- key names and caps within bounds.
drop policy if exists "team tunes models" on public.content_model;
create policy "team tunes models" on public.content_model for all to authenticated using ((select public.is_team())) with check ((select public.is_team()));
drop policy if exists "team edits settings" on public.content_setting;
create policy "team edits settings" on public.content_setting for update to authenticated using ((select public.is_team())) with check ((select public.is_team()));
revoke insert, delete on public.content_setting from authenticated;

-- Functions: a person's actions for the team; the engine's for the service
-- role only. Supabase grants EXECUTE on new functions to anon and
-- authenticated by default, so each is revoked explicitly.
do $$
declare f text;
begin
  foreach f in array array[
    'public.content_develop(uuid)', 'public.content_approve(uuid, text)', 'public.content_request_changes(uuid, text)',
    'public.content_reject(uuid, text)', 'public.content_edit_version(uuid, text, text, text[], text)',
    'public.content_schedule(uuid, timestamptz)', 'public.content_unschedule(uuid)',
    'public.content_mark_published(uuid, text, timestamptz)', 'public.content_archive(uuid)',
    'public.content_restore(uuid)', 'public.content_retry(uuid)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
  foreach f in array array[
    'public.content_transition(uuid, text, text, text)', 'public.content_queue(uuid, text, text, uuid, integer)',
    'public.content_claim_tasks(integer, uuid)', 'public.content_finish_task(uuid, text, text, integer)',
    'public.content_add_versions(uuid, jsonb)',
    'public.content_model_budget(text, text, text)',
    'public.content_record_call(text, text, text, boolean, boolean, integer, integer, numeric, numeric)',
    'public.content_model_rest(text, text, text, integer)', 'public.content_verify_cron_secret(text)',
    'public.content_cron_secret()'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
  -- Helpers: content_urls_ok runs inside a check constraint as whoever
  -- writes the row, so the team keeps it.
  foreach f in array array[
    'public.content_actor()', 'public.content_require_person()', 'public.content_setting_num(text, numeric)',
    'public.content_urls_ok(text[])'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;
