-- ============================================================
-- Content: posting, measuring, and testing wide.
--
--   1. Bluesky joins the platforms.
--   2. Styles: the kinds of piece tested against each other (how-to,
--      myth and fact, story...). styles.mjs holds the same list and
--      scripts/check-content-schema.mjs compares the two.
--   3. Accounts: where we post, and how (straight to the network,
--      through Buffer, or by hand). A token is kept in Vault, readable
--      only by the engine; no table holds one, and no password is ever
--      asked for.
--   4. Posts: one row per piece per platform, with the network's id and
--      link, or why it failed.
--   5. Metrics: snapshots of a post's numbers, typed in or read from the
--      network.
--   6. Links: a short link per piece and platform (nabl.agency/go/...)
--      that adds the utm tags, so a click, and an enquiry after it, trace
--      back to the piece. A click is counted with its time, the host it
--      came from and a country; no IP address and no cookie.
--
-- Nothing here posts by itself. A piece reaches a network only after a
-- person approved and scheduled it (content_approve, content_schedule);
-- the engine's scheduled run hands it to the network when it is due.
-- ============================================================

-- ---------- 1. Bluesky ----------

create or replace function public.content_platforms()
returns text[] language sql immutable set search_path = pg_catalog as $$
  select array['linkedin', 'linkedin_page', 'instagram', 'facebook', 'threads', 'x', 'tiktok', 'youtube', 'bluesky']
$$;

alter table public.content_item drop constraint if exists content_item_platforms_check;
alter table public.content_item add constraint content_item_platforms_check check (
  cardinality(platforms) between 1 and 9 and platforms <@ public.content_platforms());
alter table public.content_version drop constraint if exists content_version_platform_check;
alter table public.content_version add constraint content_version_platform_check check (
  platform = 'master' or platform = any (public.content_platforms()));

-- ---------- 2. Styles ----------

create table if not exists public.content_style (
  id       text primary key check (id ~ '^[a-z_]{2,40}$'),
  label    text not null check (length(label) between 2 and 60),
  summary  text not null check (length(summary) <= 300),
  guide    text not null check (length(guide) <= 1000),
  formats  text[] not null check (cardinality(formats) >= 1 and formats <@ array['post', 'script', 'carousel', 'thread', 'article']),
  sort     smallint not null default 0,
  active   boolean not null default true
);
comment on table public.content_style is
  'The kinds of piece tested against each other, from styles.mjs. The team takes a style out of the test with active.';

insert into public.content_style (id, label, summary, guide, formats, sort) values
  ('how_to', 'How-to', 'The steps to do one specific job, in order.', 'Teach one job step by step, in the order it is done, in the tools the reader already has. End on what they will have once it is done.', array['post', 'carousel', 'script', 'thread'], 10),
  ('myth', 'Myth and fact', 'A common belief, then what is actually true.', 'Open with a belief the reader probably holds, said fairly. Then what is actually true, why, and what to do differently. Never mock the belief.', array['post', 'carousel', 'script', 'thread'], 20),
  ('mistake', 'Common mistake', 'One mistake small firms make, its cost, and the fix.', 'Name one mistake small businesses make, show what it costs them in time or errors (described, not invented figures), and give the fix.', array['post', 'carousel', 'script', 'thread'], 30),
  ('teardown', 'Teardown', 'A familiar thing taken apart to show what slows it down.', 'Take a familiar thing apart (a spreadsheet, a month-end routine, a shared inbox) and point at each part that slows it down, then at what would replace it.', array['post', 'carousel', 'script'], 40),
  ('before_after', 'Before and after', 'The same job the old way and the new way.', 'Show the same job done the old way and the new way, side by side, as scenes. Describe the difference; never invent a figure for it.', array['post', 'carousel', 'script'], 50),
  ('checklist', 'Checklist', 'Five to seven checks to save and use.', 'A list of five to seven checks the reader can run on their own business this week, one line each, worth saving.', array['post', 'carousel', 'thread'], 60),
  ('tip', 'One quick tip', 'One small trick in a tool people already use.', 'One small trick in a tool the reader already uses (Excel, Outlook, Teams, their CRM) that works today, with exactly where to click.', array['post', 'script', 'thread'], 70),
  ('opinion', 'Strong opinion', 'A clear stand on something the industry gets wrong.', 'Take one clear stand on something the industry gets wrong, argue it in plain words with the reason, and say what you would do instead. Firm, never rude.', array['post', 'script', 'thread'], 80),
  ('story', 'Story', 'Something that happened, told as a scene, with the lesson.', 'Tell something that happened as a scene (a place, a moment, what was said), to Alex or to a business like the reader''s, never naming a client. The lesson comes last, in one line.', array['post', 'script'], 90),
  ('behind_scenes', 'Behind the scenes', 'What n.abl is building or learning, honestly.', 'Show what n.abl is building or learning this week, honestly, including what did not work and what changed because of it.', array['post', 'script', 'carousel'], 100),
  ('question', 'Question to the audience', 'One specific question, with our own answer to start it off.', 'Ask the audience one specific question they will have a view on, and give our own answer first so replying is easy. No poll bait.', array['post', 'thread'], 110),
  ('explainer', 'Plain-English explainer', 'What a term or tool is, and when a small firm needs it.', 'Explain one term or tool (Power Automate, an API, a CRM) in plain English: what it is, what it is for, and when a small business does and does not need it.', array['post', 'carousel', 'script'], 120),
  ('faq', 'A question we get', 'One question prospects ask, answered straight.', 'Answer one question prospects ask, straight, including when the honest answer is that they do not need us.', array['post', 'script', 'carousel'], 130),
  ('demo', 'Show it working', 'A short screen recording of a thing working.', 'A short screen-recorded walkthrough Alex narrates: the problem in one line, the clicks, the result on screen. Every on-screen step named.', array['script'], 140),
  ('relatable', 'Relatable moment', 'A light, recognisable moment from office life.', 'A light, recognisable moment from office life (the Monday report, the spreadsheet three people edit at once). Warm, never a joke at anyone''s expense, with a small useful point.', array['post', 'script'], 150)
on conflict (id) do update set label = excluded.label, summary = excluded.summary, guide = excluded.guide,
  formats = excluded.formats, sort = excluded.sort;
-- (active is the team's choice, so a replay leaves it alone.)

alter table public.content_item add column if not exists style text references public.content_style(id) on delete set null;
-- Set when the scheduled run has made the piece's posts, so it is not done twice.
alter table public.content_item add column if not exists posts_made_at timestamptz;
-- Pieces already out when posting arrives were posted by a person: their
-- time has passed, so the engine must not make posts for them now.
update public.content_item set posts_made_at = coalesce(published_at, now())
 where posts_made_at is null and state in ('published', 'analytics') and (scheduled_for is null or scheduled_for <= now());
create index if not exists content_item_style on public.content_item (brand_id, style) where style is not null;

-- The guard as before, with the style fixed alongside the format and the
-- platforms: a test is only fair if a piece stays what it was planned as.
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
  if (new.format is distinct from old.format or new.platforms is distinct from old.platforms or new.style is distinct from old.style)
     and old.state not in ('idea', 'rejected', 'archived') then
    raise exception 'Change the format, platforms or style while it is still an idea.' using errcode = 'check_violation';
  end if;
  -- Taken off the schedule before anything went out: the posts waiting to
  -- go (or waiting for a person, or failed) go with it, and are made again
  -- when it is next due. One already being sent cannot be called back.
  if old.state = 'scheduled' and new.state in ('approved', 'archived') then
    new.posts_made_at := null;
    delete from public.content_post where item_id = old.id and status in ('queued', 'by_hand', 'failed');
  end if;
  new.updated_at := now();
  return new;
end $$;

-- ---------- 3. Accounts ----------

create table if not exists public.content_account (
  id               uuid primary key default gen_random_uuid(),
  brand_id         uuid not null references public.content_brand(id) on delete cascade,
  platform         text not null check (platform = any (public.content_platforms())),
  label            text not null check (length(label) between 2 and 80),
  handle           text check (length(handle) <= 120),
  -- direct: the network's own API, with a token in Vault.
  -- buffer: through Buffer (its key is the function secret BUFFER_API_KEY);
  --         external_id is the Buffer channel's id.
  -- by_hand: a person posts it and records the link.
  route            text not null default 'by_hand' check (route in ('direct', 'buffer', 'by_hand')),
  -- What the network calls the account: a LinkedIn person URN, a page or
  -- Instagram user id, a Bluesky handle, a Buffer channel id. Not secret.
  external_id      text check (length(external_id) <= 200),
  token_secret     uuid,
  token_set_at     timestamptz,
  token_expires_at timestamptz,
  status           text not null default 'not_connected' check (status in ('not_connected', 'connected', 'expired', 'failing')),
  last_error       text check (length(last_error) <= 500),
  last_ok_at       timestamptz,
  active           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
comment on table public.content_account is
  'Where pieces are posted. Tokens live in Vault (token_secret is the secret''s id) and only the engine can read them.';
create unique index if not exists content_account_one_active on public.content_account (brand_id, platform) where active;

create or replace function public.content_account_touch()
returns trigger language plpgsql set search_path = public, pg_catalog as $$
declare
  v_changed boolean := false;
begin
  new.updated_at := now();
  -- The token functions and the engine's reports set the status themselves.
  if coalesce(current_setting('content.account', true), '') = 'on' then return new; end if;
  if tg_op = 'UPDATE' then
    v_changed := new.route is distinct from old.route or new.external_id is distinct from old.external_id;
  end if;
  -- A person's edit: the status follows the route.
  if new.route = 'by_hand' then
    new.status := 'not_connected';
  elsif new.route = 'buffer' then
    -- Buffer's key is the function secret; the channel id is all we keep.
    if new.external_id is null then
      new.status := 'not_connected';
    elsif tg_op = 'INSERT' or v_changed then
      new.status := 'connected';
    end if;
  elsif tg_op = 'INSERT' then
    new.status := 'not_connected';
  elsif new.route is distinct from old.route then
    new.status := case when new.token_set_at is not null then 'connected' else 'not_connected' end;
  end if;
  return new;
end $$;
drop trigger if exists content_account_touch on public.content_account;
create trigger content_account_touch before insert or update on public.content_account
  for each row execute function public.content_account_touch();

-- A person hands over a token; it goes into Vault and is never returned.
create or replace function public.content_account_set_token(p_account uuid, p_token text, p_expires_at timestamptz default null)
returns public.content_account
language plpgsql security definer set search_path = public, vault, pg_catalog as $$
declare
  v public.content_account;
  v_secret uuid;
  v_name text := 'content_account_' || p_account::text;
begin
  perform public.content_require_person();
  select * into v from public.content_account where id = p_account for update;
  if not found then raise exception 'No such account.' using errcode = 'no_data_found'; end if;
  if v.route <> 'direct' then raise exception 'Only an account posted to directly needs a token here.' using errcode = 'check_violation'; end if;
  if p_token is null or length(btrim(p_token)) < 8 or length(p_token) > 4000 or btrim(p_token) ~ '\s' then
    raise exception 'That does not look like a token.' using errcode = 'check_violation';
  end if;
  if p_expires_at is not null and p_expires_at <= now() then
    raise exception 'That token has already expired.' using errcode = 'check_violation';
  end if;
  v_secret := coalesce(v.token_secret, (select id from vault.secrets where name = v_name));
  if v_secret is not null and exists (select 1 from vault.secrets where id = v_secret) then
    perform vault.update_secret(v_secret, btrim(p_token));
  else
    v_secret := vault.create_secret(btrim(p_token), v_name, 'Posting token for ' || v.label);
  end if;
  perform set_config('content.account', 'on', true);
  update public.content_account
     set token_secret = v_secret, token_set_at = now(), token_expires_at = p_expires_at,
         status = 'connected', last_error = null
   where id = p_account returning * into v;
  perform set_config('content.account', 'off', true);
  insert into public.content_audit (brand_id, actor, action, detail)
  values (v.brand_id, public.content_actor(), 'account_token', v.label || ': token saved');
  return v;
end $$;

create or replace function public.content_account_forget_token(p_account uuid)
returns public.content_account
language plpgsql security definer set search_path = public, vault, pg_catalog as $$
declare v public.content_account;
begin
  perform public.content_require_person();
  select * into v from public.content_account where id = p_account for update;
  if not found then raise exception 'No such account.' using errcode = 'no_data_found'; end if;
  -- Overwritten rather than deleted: Vault keeps no history of a value.
  if v.token_secret is not null and exists (select 1 from vault.secrets where id = v.token_secret) then
    perform vault.update_secret(v.token_secret, 'forgotten');
  end if;
  perform set_config('content.account', 'on', true);
  update public.content_account set status = 'not_connected', token_set_at = null, token_expires_at = null, last_error = null
   where id = p_account returning * into v;
  perform set_config('content.account', 'off', true);
  insert into public.content_audit (brand_id, actor, action, detail)
  values (v.brand_id, public.content_actor(), 'account_token', v.label || ': token forgotten');
  return v;
end $$;

-- The engine, and only the engine, reads a token.
create or replace function public.content_account_token(p_account uuid)
returns text
language plpgsql stable security definer set search_path = vault, public, pg_catalog as $$
begin
  return (select d.decrypted_secret from vault.decrypted_secrets d
            join public.content_account a on a.token_secret = d.id
           where a.id = p_account and a.route = 'direct' and a.status in ('connected', 'failing') and a.active
           limit 1);
end $$;

create or replace function public.content_account_result(p_account uuid, p_ok boolean, p_error text default null, p_expired boolean default false)
returns void
language plpgsql security definer set search_path = public, pg_catalog as $$
begin
  perform set_config('content.account', 'on', true);
  update public.content_account
     set status = case when p_ok then 'connected' when p_expired then 'expired' else 'failing' end,
         last_error = case when p_ok then null else left(p_error, 500) end,
         last_ok_at = case when p_ok then now() else last_ok_at end
   where id = p_account and status <> 'not_connected';
  perform set_config('content.account', 'off', true);
end $$;

-- ---------- 4. Posts ----------

create table if not exists public.content_post (
  id           uuid primary key default gen_random_uuid(),
  item_id      uuid not null references public.content_item(id) on delete cascade,
  brand_id     uuid not null references public.content_brand(id) on delete cascade,
  platform     text not null check (platform = any (public.content_platforms())),
  account_id   uuid references public.content_account(id) on delete set null,
  route        text not null check (route in ('direct', 'buffer', 'by_hand')),
  status       text not null default 'queued' check (status in ('queued', 'sending', 'by_hand', 'published', 'failed', 'removed')),
  external_id  text check (length(external_id) <= 300),
  url          text check (url is null or (url ~ '^https://[^\s]{3,}$' and length(url) <= 2000)),
  link_slug    text,
  attempts     smallint not null default 0,
  run_after    timestamptz not null default now(),
  -- When the engine last took it to send: a post left 'sending' long
  -- after this may or may not be out, so a person checks it.
  claimed_at   timestamptz,
  error        text check (length(error) <= 1000),
  published_at timestamptz,
  metrics_at   timestamptz,
  created_by   uuid,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (item_id, platform)
);
comment on table public.content_post is
  'One piece on one platform: queued for the engine, or for a person to post by hand, then published (with the network''s id) or failed (with why).';
create index if not exists content_post_due on public.content_post (run_after) where status = 'queued';
create index if not exists content_post_published on public.content_post (brand_id, published_at desc) where status = 'published';

-- ---------- 5. Metrics ----------

create table if not exists public.content_metric (
  id             bigint generated always as identity primary key,
  post_id        uuid not null references public.content_post(id) on delete cascade,
  captured_at    timestamptz not null default now(),
  source         text not null check (source in ('by_hand', 'network', 'buffer')),
  impressions    integer check (impressions >= 0),
  reach          integer check (reach >= 0),
  reactions      integer check (reactions >= 0),
  comments       integer check (comments >= 0),
  shares         integer check (shares >= 0),
  saves          integer check (saves >= 0),
  clicks         integer check (clicks >= 0),
  video_views    integer check (video_views >= 0),
  watch_seconds  integer check (watch_seconds >= 0),
  followers      integer check (followers >= 0),
  profile_visits integer check (profile_visits >= 0),
  entered_by     uuid
);
comment on table public.content_metric is 'Snapshots of a post''s numbers. The newest is what counts; older ones show the curve.';
create index if not exists content_metric_post on public.content_metric (post_id, captured_at desc);

create or replace view public.content_post_numbers with (security_invoker = true) as
  select distinct on (m.post_id) m.*
    from public.content_metric m
   order by m.post_id, m.captured_at desc;

-- ---------- 6. Links ----------

create table if not exists public.content_link (
  slug        text primary key check (slug ~ '^[a-z0-9]{6,12}$'),
  item_id     uuid not null references public.content_item(id) on delete cascade,
  brand_id    uuid not null references public.content_brand(id) on delete cascade,
  platform    text not null check (platform = any (public.content_platforms())),
  -- Our own site only: a short link that could send anyone anywhere is
  -- an open redirect.
  target      text not null check (target ~ '^https://(www\.)?nabl\.agency(/[^\s?#]*)?$' and length(target) <= 500),
  created_at  timestamptz not null default now(),
  unique (item_id, platform)
);

create table if not exists public.content_link_click (
  id        bigint generated always as identity primary key,
  slug      text not null references public.content_link(slug) on delete cascade,
  at        timestamptz not null default now(),
  referrer  text check (referrer ~ '^[a-z0-9.-]{1,120}$'),
  country   text check (country ~ '^[A-Z]{2}$'),
  bot       boolean not null default false
);
comment on table public.content_link_click is 'A click on a tracked link: when, from which site and country. No IP address, no cookie, nothing about the person.';
create index if not exists content_link_click_slug on public.content_link_click (slug, at desc);

create or replace view public.content_link_stats with (security_invoker = true) as
  select l.slug, l.item_id, l.platform,
         count(c.id) filter (where not c.bot) as clicks,
         max(c.at) filter (where not c.bot) as last_click_at
    from public.content_link l
    left join public.content_link_click c on c.slug = l.slug
   group by l.slug, l.item_id, l.platform;

create or replace function public.content_link_for(p_item uuid, p_platform text, p_target text default null)
returns text
language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v_slug text;
  v_brand uuid;
  v_target text := coalesce(nullif(btrim(p_target), ''),
                            (select value #>> '{}' from public.content_setting where key = 'link_target'),
                            'https://nabl.agency/');
  v_try integer := 0;
begin
  if auth.uid() is not null then perform public.content_require_person(); end if;
  select brand_id into v_brand from public.content_item where id = p_item and p_platform = any (platforms);
  if v_brand is null then raise exception 'No such piece for that platform.' using errcode = 'no_data_found'; end if;
  if v_target !~ '^https://(www\.)?nabl\.agency(/[^\s?#]*)?$' or length(v_target) > 500 then
    raise exception 'A link only goes to a page on https://nabl.agency.' using errcode = 'check_violation';
  end if;
  select slug into v_slug from public.content_link where item_id = p_item and platform = p_platform;
  if v_slug is not null then return v_slug; end if;
  loop
    -- Eight random hex characters: four billion to guess from.
    v_slug := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
    begin
        insert into public.content_link (slug, item_id, brand_id, platform, target) values (v_slug, p_item, v_brand, p_platform, v_target);
        return v_slug;
      exception when unique_violation then
        -- Either the slug is taken (try another) or the piece got its link
        -- a moment ago from someone else (use that one).
        select slug into v_slug from public.content_link where item_id = p_item and platform = p_platform;
        if v_slug is not null then return v_slug; end if;
    end;
    v_try := v_try + 1;
    if v_try > 20 then raise exception 'Could not make a link.'; end if;
  end loop;
end $$;

-- The Worker's /go/<slug>: count the click, answer with where to send
-- them, tagged. Anyone may call it, so it holds nothing to read and
-- stops counting a link past 300 clicks an hour.
create or replace function public.content_go(p_slug text, p_referrer text default null, p_country text default null, p_bot boolean default false)
returns text
language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v_link public.content_link;
  v_code text;
  v_style text;
  v_ref text := nullif(left(lower(regexp_replace(coalesce(p_referrer, ''), '^https?://([^/:?#]+).*$', '\1')), 120), '');
begin
  if p_slug is null or p_slug !~ '^[a-z0-9]{6,12}$' then return null; end if;
  select * into v_link from public.content_link where slug = p_slug;
  if not found then return null; end if;
  select code, style into v_code, v_style from public.content_item where id = v_link.item_id;
  if (select count(*) from public.content_link_click where slug = p_slug and at > now() - interval '1 hour') < 300 then
    insert into public.content_link_click (slug, referrer, country, bot)
    values (p_slug,
            case when v_ref ~ '^[a-z0-9.-]{1,120}$' then v_ref end,
            case when upper(p_country) ~ '^[A-Z]{2}$' and upper(p_country) <> 'XX' then upper(p_country) end,
            coalesce(p_bot, false));
  end if;
  return v_link.target
    || case when position('?' in v_link.target) > 0 then '&' else '?' end
    || 'utm_source=' || v_link.platform || '&utm_medium=social&utm_campaign=' || v_code
    || '&utm_content=' || coalesce(v_style, 'unstyled');
end $$;

-- ---------- the engine's side of posting ----------

-- Make the posts for every piece whose time has come, then hand back up
-- to p_limit posts to send. A platform with a connected account goes to
-- the engine; one without waits for a person, as does a carousel or a
-- video (or anything for Instagram, TikTok or YouTube) until slides and
-- videos are made as files. publish.mjs holds the same rule (needsMedia).
create or replace function public.content_due_posts(p_limit integer default 5)
returns table (post_id uuid, item_id uuid, platform text, route text, account_id uuid, external_account text,
               link_slug text, attempts smallint, text text, title text, hashtags text[], first_comment text,
               structure jsonb, format text, code text)
language plpgsql security definer set search_path = public, pg_catalog as $$
#variable_conflict use_column
declare
  v_item public.content_item;
  v_platform text;
  v_account public.content_account;
  v_media boolean;
  v_stuck uuid;
begin
  -- A post the engine took but never answered for (the run stopped
  -- mid-send) may be out or not. A person checks, rather than the engine
  -- risk posting it twice.
  for v_stuck in
    select id from public.content_post
     where status = 'sending' and external_id is null and claimed_at < now() - interval '15 minutes'
     for update skip locked
  loop
    perform public.content_post_to_person(v_stuck,
      'The engine stopped while sending this. Look on the network: if it is there, record its link; if not, post it yourself or send it again.');
  end loop;

  for v_item in
    select * from public.content_item
     -- Published too: a piece posted by hand on one platform before its
     -- time still goes out on the others when it falls due. A piece never
     -- scheduled has no scheduled_for, and gets no posts.
     where state in ('scheduled', 'published', 'analytics') and scheduled_for <= now() and posts_made_at is null
     order by scheduled_for
     for update skip locked
  loop
    foreach v_platform in array v_item.platforms loop
      v_media := v_item.format in ('carousel', 'script') or v_platform in ('instagram', 'tiktok', 'youtube');
      if not v_media then
        select * into v_account from public.content_account a
         where a.brand_id = v_item.brand_id and a.platform = v_platform and a.active
           and (a.route = 'buffer' and a.external_id is not null or a.route = 'direct' and a.status in ('connected', 'failing'))
         limit 1;
      end if;
      insert into public.content_post (item_id, brand_id, platform, account_id, route, status, link_slug, error)
      values (v_item.id, v_item.brand_id, v_platform, v_account.id,
              coalesce(v_account.route, 'by_hand'),
              case when v_account.id is null then 'by_hand' else 'queued' end,
              public.content_link_for(v_item.id, v_platform),
              case when v_media then 'It needs its slides or video as files, which are not made yet: post it by hand, with its tracked link.' end)
      on conflict on constraint content_post_item_id_platform_key do nothing;
      v_account := null;
    end loop;
    update public.content_item set posts_made_at = now() where id = v_item.id;
    insert into public.content_audit (item_id, brand_id, actor, action, detail)
    values (v_item.id, v_item.brand_id, 'system', 'posts_made',
            (select string_agg(p.platform || ' ' || p.status, ', ' order by p.platform) from public.content_post p where p.item_id = v_item.id));
  end loop;

  return query
  with picked as (
    select p.id from public.content_post p
      join public.content_item i on i.id = p.item_id
     where p.status = 'queued' and p.run_after <= now() and i.state in ('scheduled', 'published', 'analytics')
     order by p.run_after
     limit greatest(1, least(coalesce(p_limit, 5), 20))
     for update of p skip locked
  ), sent as (
    update public.content_post p set status = 'sending', attempts = p.attempts + 1, claimed_at = now(), updated_at = now()
      from picked where p.id = picked.id
    returning p.*
  )
  select s.id, s.item_id, s.platform, s.route, s.account_id, a.external_id, s.link_slug, s.attempts,
         v.text, v.title, v.hashtags, v.first_comment, coalesce(v.structure, m.structure), i.format, i.code
    from sent s
    join public.content_item i on i.id = s.item_id
    left join public.content_account a on a.id = s.account_id
    left join public.content_version v on v.item_id = s.item_id and v.platform = s.platform and v.is_current
    left join public.content_version m on m.item_id = s.item_id and m.platform = 'master' and m.is_current;
end $$;

-- What the network said. A piece is published when its first post is;
-- it fails only when none got out and none is still on its way.
create or replace function public.content_post_result(
  p_post uuid, p_ok boolean, p_external_id text default null, p_url text default null,
  p_error text default null, p_retry boolean default false)
returns public.content_post
language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v public.content_post;
  v_item public.content_item;
begin
  select * into v from public.content_post where id = p_post for update;
  if not found then raise exception 'No such post.' using errcode = 'no_data_found'; end if;
  if v.status <> 'sending' then raise exception 'That post is not being sent.' using errcode = 'check_violation'; end if;
  if p_ok then
    update public.content_post
       set status = 'published', external_id = left(p_external_id, 300),
           url = case when p_url ~ '^https://[^\s]{3,}$' and length(p_url) <= 2000 then p_url end,
           -- On success p_error is a note, such as a thread that stopped
           -- before its last part.
           published_at = now(), error = left(p_error, 1000), updated_at = now()
     where id = p_post returning * into v;
  elsif p_retry and v.attempts < 3 then
    update public.content_post
       set status = 'queued', error = left(p_error, 1000), run_after = now() + make_interval(mins => 15 * v.attempts), updated_at = now()
     where id = p_post returning * into v;
  else
    update public.content_post set status = 'failed', error = left(coalesce(p_error, 'failed'), 1000), updated_at = now()
     where id = p_post returning * into v;
  end if;

  select * into v_item from public.content_item where id = v.item_id for update;
  if p_ok and v_item.state in ('scheduled', 'approved') then
    update public.content_item set published_url = coalesce(published_url, v.url), published_at = coalesce(published_at, now()) where id = v.item_id;
    perform public.content_transition(v.item_id, 'published', 'posted to ' || v.platform, 'system');
  elsif not p_ok and v_item.state = 'scheduled'
        and not exists (select 1 from public.content_post where item_id = v.item_id and status in ('queued', 'sending', 'by_hand', 'published')) then
    perform public.content_transition(v.item_id, 'failed', 'no post got out: ' || left(coalesce(p_error, 'failed'), 300), 'system');
  end if;
  insert into public.content_audit (item_id, brand_id, actor, action, detail)
  values (v.item_id, v.brand_id, 'system', case when p_ok then 'posted' else 'post_failed' end,
          v.platform || case when p_ok then coalesce(': ' || v.url, '') else ': ' || left(coalesce(p_error, 'failed'), 300) end);
  return v;
end $$;

-- Buffer took the post and sends it itself: it stays 'sending', with
-- Buffer's id, until Buffer says it went (content_posts_to_confirm).
create or replace function public.content_post_handed(p_post uuid, p_external_id text)
returns void
language plpgsql security definer set search_path = public, pg_catalog as $$
begin
  if p_external_id is null or length(p_external_id) > 300 then raise exception 'Give Buffer''s id for the post.' using errcode = 'check_violation'; end if;
  update public.content_post
     set external_id = p_external_id, run_after = now() + interval '2 minutes', error = null, updated_at = now()
   where id = p_post and status = 'sending' and route = 'buffer';
  if not found then raise exception 'That post is not being sent through Buffer.' using errcode = 'check_violation'; end if;
end $$;

-- The posts to ask Buffer about. Each is asked at most every five
-- minutes; one Buffer has not sent in two hours goes to a person.
create or replace function public.content_posts_to_confirm(p_limit integer default 10)
returns table (post_id uuid, platform text, external_id text)
language plpgsql security definer set search_path = public, pg_catalog as $$
#variable_conflict use_column
declare
  v_late uuid;
begin
  for v_late in
    select id from public.content_post
     where status = 'sending' and route = 'buffer' and external_id is not null and claimed_at < now() - interval '2 hours'
     for update skip locked
  loop
    perform public.content_post_to_person(v_late,
      'Buffer took this but did not say it was sent within two hours. Look in Buffer: if it went out, record its link here.');
  end loop;
  return query
  with picked as (
    select p.id from public.content_post p
     where p.status = 'sending' and p.route = 'buffer' and p.external_id is not null and p.run_after <= now()
     order by p.run_after
     limit greatest(1, least(coalesce(p_limit, 10), 20))
     for update skip locked
  ), asked as (
    update public.content_post p set run_after = now() + interval '5 minutes', updated_at = now()
      from picked where p.id = picked.id
    returning p.id, p.platform, p.external_id
  )
  select * from asked;
end $$;

-- The engine cannot send this one (a thread through Buffer, no token,
-- no account id): it waits for a person, with the reason.
create or replace function public.content_post_to_person(p_post uuid, p_reason text)
returns void
language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v public.content_post;
begin
  update public.content_post
     set status = 'by_hand', error = left(coalesce(p_reason, 'Post this one by hand.'), 1000), updated_at = now()
   where id = p_post and status = 'sending' returning * into v;
  if not found then raise exception 'That post is not being sent.' using errcode = 'check_violation'; end if;
  insert into public.content_audit (item_id, brand_id, actor, action, detail)
  values (v.item_id, v.brand_id, 'system', 'post_to_person', v.platform || ': ' || left(coalesce(p_reason, ''), 300));
end $$;

-- A read of a post's numbers that got nothing: asked again tomorrow, not
-- at every run.
create or replace function public.content_metrics_tried(p_post uuid)
returns void
language sql security definer set search_path = public, pg_catalog as $$
  update public.content_post set metrics_at = now(), updated_at = now() where id = p_post and status = 'published';
$$;

-- "Try again" on a piece whose posts all failed sends them again: it goes
-- back on the schedule (the person pressing it decides that, and the
-- approved words have not changed), and each failed post is queued again,
-- or left to a person if its account is no longer connected. Any other
-- stop resumes at the step that stopped, as before.
insert into public.content_move (from_state, to_state) values ('failed', 'scheduled') on conflict do nothing;

create or replace function public.content_retry(p_item uuid)
returns public.content_item
language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v_item public.content_item;
  v_step text;
  v_post public.content_post;
  v_account public.content_account;
begin
  perform public.content_require_person();
  select * into v_item from public.content_item where id = p_item;
  if not found or v_item.state <> 'failed' then raise exception 'Only a stopped piece can be tried again.' using errcode = 'check_violation'; end if;
  v_step := coalesce(v_item.failed_step, 'research');
  if v_step = 'scheduled' then
    perform set_config('content.decision', 'on', true);
    v_item := public.content_transition(p_item, 'scheduled', 'posting tried again');
    perform set_config('content.decision', 'off', true);
    for v_post in select * from public.content_post where item_id = p_item and status = 'failed' for update loop
      select * into v_account from public.content_account a
       where a.brand_id = v_post.brand_id and a.platform = v_post.platform and a.active
         and (a.route = 'buffer' and a.external_id is not null or a.route = 'direct' and a.status in ('connected', 'failing'))
       limit 1;
      update public.content_post
         set account_id = v_account.id, route = coalesce(v_account.route, 'by_hand'),
             status = case when v_account.id is null then 'by_hand' else 'queued' end,
             external_id = null, claimed_at = null, attempts = 0, run_after = now(), error = null, updated_at = now()
       where id = v_post.id;
      v_account := null;
    end loop;
    return v_item;
  end if;
  v_item := public.content_transition(p_item, v_step, 'tried again');
  perform public.content_queue(p_item, case v_step when 'research' then 'research' when 'brief' then 'brief' when 'draft' then 'draft'
                                                   when 'generation' then 'adapt' else 'check' end);
  return v_item;
end $$;

-- A person sends a post again: one that failed (the network was down,
-- the token has been renewed), or one left to them that they now want
-- the engine to send (an account was connected since, or the engine
-- stopped mid-send and the post is not out). A failed post whose account
-- is no longer connected waits for a person instead.
create or replace function public.content_post_retry(p_post uuid)
returns public.content_post
language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v public.content_post;
  v_state text;
  v_format text;
  v_account public.content_account;
begin
  perform public.content_require_person();
  select * into v from public.content_post where id = p_post for update;
  if not found then raise exception 'No such post.' using errcode = 'no_data_found'; end if;
  if v.status not in ('failed', 'by_hand') then
    raise exception 'Only a failed post, or one left to a person, is sent again.' using errcode = 'check_violation';
  end if;
  select state, format into v_state, v_format from public.content_item where id = v.item_id;
  if v_state not in ('scheduled', 'published', 'analytics') then
    raise exception 'Schedule the piece again instead.' using errcode = 'check_violation';
  end if;
  if v_format in ('carousel', 'script') or v.platform in ('instagram', 'tiktok', 'youtube') then
    raise exception 'This one needs its slides or video as files, which are not made yet: post it yourself.' using errcode = 'check_violation';
  end if;
  select * into v_account from public.content_account a
   where a.brand_id = v.brand_id and a.platform = v.platform and a.active
     and (a.route = 'buffer' and a.external_id is not null or a.route = 'direct' and a.status in ('connected', 'failing'))
   limit 1;
  if v.status = 'by_hand' and v_account.id is null then
    raise exception 'Connect an account for this platform first, or post it yourself.' using errcode = 'check_violation';
  end if;
  update public.content_post
     set account_id = v_account.id, route = coalesce(v_account.route, 'by_hand'),
         status = case when v_account.id is null then 'by_hand' else 'queued' end,
         external_id = null, claimed_at = null,
         attempts = 0, run_after = now(), error = null, updated_at = now()
   where id = p_post returning * into v;
  insert into public.content_audit (item_id, brand_id, actor, action, detail)
  values (v.item_id, v.brand_id, public.content_actor(), 'post_retry', v.platform);
  return v;
end $$;

-- A person posted it themselves (or the network did and they want it on
-- record): the link, and the piece is published.
create or replace function public.content_record_post(p_item uuid, p_platform text, p_url text, p_at timestamptz default null)
returns public.content_post
language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v public.content_post;
  v_item public.content_item;
  v_at timestamptz := coalesce(p_at, now());
begin
  perform public.content_require_person();
  if p_url is null or p_url !~ '^https://[^\s]{3,}$' or length(p_url) > 2000 then
    raise exception 'Give the link to the published post.' using errcode = 'check_violation';
  end if;
  if v_at > now() + interval '5 minutes' then raise exception 'A post cannot be published in the future.' using errcode = 'check_violation'; end if;
  select * into v_item from public.content_item where id = p_item for update;
  if not found then raise exception 'No such piece.' using errcode = 'no_data_found'; end if;
  if v_item.state not in ('approved', 'scheduled', 'published', 'analytics') then
    raise exception 'Only an approved piece can be published.' using errcode = 'check_violation';
  end if;
  if not (p_platform = any (v_item.platforms)) then
    raise exception 'This piece was not made for %.', p_platform using errcode = 'check_violation';
  end if;
  insert into public.content_post (item_id, brand_id, platform, route, status, url, published_at, created_by, link_slug)
  values (p_item, v_item.brand_id, p_platform, 'by_hand', 'published', p_url, v_at, auth.uid(), public.content_link_for(p_item, p_platform))
  on conflict on constraint content_post_item_id_platform_key do update
    set status = 'published', url = excluded.url, published_at = excluded.published_at, error = null, updated_at = now()
  returning * into v;
  if v_item.state in ('approved', 'scheduled') then
    update public.content_item set published_url = coalesce(published_url, p_url), published_at = coalesce(published_at, v_at) where id = p_item;
    perform public.content_transition(p_item, 'published', 'posted by hand to ' || p_platform);
  end if;
  insert into public.content_audit (item_id, brand_id, actor, action, detail)
  values (p_item, v_item.brand_id, public.content_actor(), 'posted', p_platform || ': ' || p_url);
  return v;
end $$;

-- A post's numbers, typed in by a person or read by the engine.
create or replace function public.content_record_metrics(p_post uuid, p_numbers jsonb, p_source text default 'by_hand')
returns bigint
language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v_post public.content_post;
  v_last public.content_post_numbers;
  v_key text;
  v_id bigint;
  v_n integer := 0;
  v_keys text[] := array['impressions', 'reach', 'reactions', 'comments', 'shares', 'saves', 'clicks', 'video_views',
                         'watch_seconds', 'followers', 'profile_visits'];
begin
  if auth.uid() is not null then
    perform public.content_require_person();
    if p_source <> 'by_hand' then raise exception 'A person''s numbers are typed in.' using errcode = 'check_violation'; end if;
  elsif p_source not in ('network', 'buffer') then
    raise exception 'The engine''s numbers come from the network or Buffer.' using errcode = 'check_violation';
  end if;
  if jsonb_typeof(p_numbers) is distinct from 'object' then raise exception 'Numbers come as an object.' using errcode = 'check_violation'; end if;
  for v_key in select jsonb_object_keys(p_numbers) loop
    if not (v_key = any (v_keys)) then raise exception 'Not a number we keep: %.', v_key using errcode = 'check_violation'; end if;
    if jsonb_typeof(p_numbers -> v_key) = 'null' then continue; end if;
    if jsonb_typeof(p_numbers -> v_key) <> 'number' or (p_numbers ->> v_key)::numeric < 0
       or (p_numbers ->> v_key)::numeric > 1000000000 or (p_numbers ->> v_key)::numeric <> trunc((p_numbers ->> v_key)::numeric) then
      raise exception '% must be a whole number, 0 or more.', v_key using errcode = 'check_violation';
    end if;
    v_n := v_n + 1;
  end loop;
  if v_n = 0 then raise exception 'Give at least one number.' using errcode = 'check_violation'; end if;
  select * into v_post from public.content_post where id = p_post;
  if not found or v_post.status <> 'published' then raise exception 'Only a published post has numbers.' using errcode = 'check_violation'; end if;

  -- The newest snapshot is the one that counts, so a number left out keeps
  -- its last value: these counts only grow, and a person typing in the
  -- reactions alone must not wipe the impressions typed in last week.
  select * into v_last from public.content_post_numbers where post_id = p_post;
  insert into public.content_metric (post_id, source, impressions, reach, reactions, comments, shares, saves, clicks,
                                     video_views, watch_seconds, followers, profile_visits, entered_by)
  values (p_post, p_source,
          coalesce((p_numbers ->> 'impressions')::integer, v_last.impressions), coalesce((p_numbers ->> 'reach')::integer, v_last.reach),
          coalesce((p_numbers ->> 'reactions')::integer, v_last.reactions), coalesce((p_numbers ->> 'comments')::integer, v_last.comments),
          coalesce((p_numbers ->> 'shares')::integer, v_last.shares), coalesce((p_numbers ->> 'saves')::integer, v_last.saves),
          coalesce((p_numbers ->> 'clicks')::integer, v_last.clicks), coalesce((p_numbers ->> 'video_views')::integer, v_last.video_views),
          coalesce((p_numbers ->> 'watch_seconds')::integer, v_last.watch_seconds), coalesce((p_numbers ->> 'followers')::integer, v_last.followers),
          coalesce((p_numbers ->> 'profile_visits')::integer, v_last.profile_visits), auth.uid())
  returning id into v_id;
  update public.content_post set metrics_at = now(), updated_at = now() where id = p_post;
  -- A piece with numbers coming in is being measured.
  if exists (select 1 from public.content_item where id = v_post.item_id and state = 'published') then
    perform public.content_transition(v_post.item_id, 'analytics', 'numbers recorded');
  end if;
  return v_id;
end $$;

-- Whose numbers the engine can read: everything through Buffer, and
-- Bluesky, Threads and the Facebook page directly. LinkedIn does not give
-- apps a member's numbers, so those are typed in. publish.mjs holds the
-- same list (READABLE).
create or replace function public.content_readable(p_route text, p_platform text)
returns boolean
language sql immutable set search_path = public, pg_catalog as $$
  select coalesce(p_route = 'buffer' or (p_route = 'direct' and p_platform in ('bluesky', 'threads', 'facebook')), false)
$$;

-- Posts whose numbers are due a read: published through the engine in
-- the last 30 days, on a network that gives its numbers, and not read
-- (or tried) for a day.
create or replace function public.content_metrics_due(p_limit integer default 10)
returns table (post_id uuid, platform text, route text, account_id uuid, external_account text, external_id text, published_at timestamptz)
language sql stable security definer set search_path = public, pg_catalog as $$
  select p.id, p.platform, p.route, p.account_id, a.external_id, p.external_id, p.published_at
    from public.content_post p left join public.content_account a on a.id = p.account_id
   where p.status = 'published' and public.content_readable(p.route, p.platform) and p.external_id is not null
     and p.published_at > now() - interval '30 days'
     and coalesce(p.metrics_at, p.published_at) < now() - interval '1 day'
   order by coalesce(p.metrics_at, p.published_at)
   limit greatest(1, least(coalesce(p_limit, 10), 50))
$$;

-- ---------- settings ----------

insert into public.content_setting (key, value, note) values
  ('experiment', '{"per_cell": 3, "scripts": 1, "platforms": ["linkedin", "linkedin_page", "facebook", "threads", "x", "bluesky", "instagram", "tiktok", "youtube"]}',
   'Testing wide: posts per style and platform before a verdict, recorded videos per plan, and the platforms in the test.'),
  ('link_target', '"https://nabl.agency/"', 'Where the tracked links in posts go (our own site only).')
on conflict (key) do nothing;
-- Ideas may now be planned for every platform, unless the team chose a
-- different list already.
update public.content_setting
   set value = '["linkedin", "linkedin_page", "facebook", "threads", "x", "bluesky", "instagram", "tiktok", "youtube"]'
 where key = 'platforms' and value = '["linkedin", "linkedin_page", "instagram", "tiktok", "youtube"]'::jsonb;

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
       and jsonb_typeof(new.value -> 'platforms') = 'array'
       and (select coalesce(bool_and(x = any (public.content_platforms())), true) from jsonb_array_elements_text(new.value -> 'platforms') x)) then
    raise exception 'experiment needs per_cell (1 to 10), scripts (0 to 10) and a list of platforms.' using errcode = 'check_violation';
  end if;
  if new.key = 'link_target' and not (jsonb_typeof(new.value) = 'string' and (new.value #>> '{}') ~ '^https://(www\.)?nabl\.agency(/[^\s?#]*)?$') then
    raise exception 'link_target is a page on https://nabl.agency.' using errcode = 'check_violation';
  end if;
  new.updated_at := now();
  if auth.uid() is not null then new.updated_by := auth.uid(); end if;
  return new;
end $$;

-- ---------- the scheduled run wakes for posts too ----------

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
         or exists (select 1 from public.content_item where state in ('scheduled', 'published', 'analytics') and scheduled_for <= now() and posts_made_at is null)
         or exists (select 1 from public.content_post where status = 'queued' and run_after <= now())
         or exists (select 1 from public.content_post where status = 'sending' and run_after <= now()
                      and (route = 'buffer' and external_id is not null or external_id is null and claimed_at < now() - interval '15 minutes'))
         or exists (select 1 from public.content_post where status = 'published' and public.content_readable(route, platform) and external_id is not null
                      and published_at > now() - interval '30 days' and coalesce(metrics_at, published_at) < now() - interval '1 day')
    $job$);
  end if;
end $$;

-- ---------- who may do what ----------

alter table public.content_style enable row level security;
alter table public.content_account enable row level security;
alter table public.content_post enable row level security;
alter table public.content_metric enable row level security;
alter table public.content_link enable row level security;
alter table public.content_link_click enable row level security;

do $$
declare t text;
begin
  foreach t in array array['content_style', 'content_account', 'content_post', 'content_metric', 'content_link', 'content_link_click'] loop
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke insert, update, delete on public.%I from authenticated', t);
    execute format('drop policy if exists "team reads %s" on public.%I', t, t);
    execute format('create policy "team reads %s" on public.%I for select to authenticated using ((select public.is_team()))', t, t);
  end loop;
end $$;
revoke all on public.content_post_numbers, public.content_link_stats from anon;
grant select on public.content_post_numbers, public.content_link_stats to authenticated, service_role;

-- The team takes a style in or out of the test, and sets up accounts;
-- tokens go only through content_account_set_token.
drop policy if exists "team switches styles" on public.content_style;
create policy "team switches styles" on public.content_style for update to authenticated using ((select public.is_team())) with check ((select public.is_team()));
grant update (active) on public.content_style to authenticated;

drop policy if exists "team adds accounts" on public.content_account;
create policy "team adds accounts" on public.content_account for insert to authenticated with check ((select public.is_team()));
drop policy if exists "team edits accounts" on public.content_account;
create policy "team edits accounts" on public.content_account for update to authenticated using ((select public.is_team())) with check ((select public.is_team()));
grant insert (brand_id, platform, label, handle, route, external_id, active) on public.content_account to authenticated;
grant update (label, handle, route, external_id, active) on public.content_account to authenticated;

-- A piece's style is the team's to set while it is an idea (the guard).
grant insert (style) on public.content_item to authenticated;
grant update (style) on public.content_item to authenticated;

do $$
declare f text;
begin
  -- A person's actions.
  foreach f in array array[
    'public.content_account_set_token(uuid, text, timestamptz)', 'public.content_account_forget_token(uuid)',
    'public.content_record_post(uuid, text, text, timestamptz)', 'public.content_record_metrics(uuid, jsonb, text)',
    'public.content_post_retry(uuid)',
    'public.content_link_for(uuid, text, text)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
  -- The engine's.
  foreach f in array array[
    'public.content_account_token(uuid)', 'public.content_account_result(uuid, boolean, text, boolean)',
    'public.content_due_posts(integer)', 'public.content_post_result(uuid, boolean, text, text, text, boolean)',
    'public.content_post_handed(uuid, text)', 'public.content_posts_to_confirm(integer)',
    'public.content_post_to_person(uuid, text)', 'public.content_metrics_tried(uuid)',
    'public.content_readable(text, text)', 'public.content_metrics_due(integer)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
  -- The Worker's /go/<slug>, for anyone.
  revoke all on function public.content_go(text, text, text, boolean) from public;
  grant execute on function public.content_go(text, text, text, boolean) to anon, authenticated, service_role;
  -- content_platforms() stays open to all: the tables' checks call it, and
  -- it returns only the list of platform names.
end $$;
