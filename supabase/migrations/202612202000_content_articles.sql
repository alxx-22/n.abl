-- ============================================================
-- Articles, and the scheduled run's own planning (20 December 2026).
--
-- An article is a content_item with format 'article'. It goes on our own
-- site in full, at https://nabl.agency/insights/<slug>, and each network
-- that takes it gets a teaser: the article's strongest point and a link
-- to the rest. So an article's platforms always include 'website', and
-- 'website' is only ever an article's (content_item_website below). The
-- engine writes the article as the master; the website version is the
-- master word for word; the other versions are the teasers.
--
-- When an approved article falls due, content_due_posts() makes its page
-- first: a content_article row, not yet public, at an address made from
-- its title. The teasers' tracked links go to that address, and they wait
-- until the page is public. The engine publishes the page
-- (content_publish_article), and the next run sends the teasers.
--
-- Anyone may read a published article: the site's pages and the Worker
-- read them with the public anon key. Nothing else here is public.
--
-- Reads are counted per article per day (content_article_seen, called by
-- the Worker when it serves the page), with nothing about the reader: no
-- address, no cookie, no session. They are the article's number in the
-- test of styles (content_article_numbers).
--
-- And the scheduled run now plans: a brand whose ideas have run low gets
-- the next ideas of its test (content_plans_due, setting 'auto_plan').
-- Ideas only. A person still picks what is made, approves it and
-- schedules it.
-- ============================================================

-- ---------- 1. Our own site is a platform ----------

create or replace function public.content_platforms()
returns text[] language sql immutable set search_path = pg_catalog as $$
  select array['linkedin', 'linkedin_page', 'instagram', 'facebook', 'threads', 'x', 'tiktok', 'youtube', 'bluesky', 'website']
$$;

alter table public.content_item drop constraint if exists content_item_platforms_check;
alter table public.content_item add constraint content_item_platforms_check check (
  cardinality(platforms) between 1 and 10 and platforms <@ public.content_platforms());

-- An article always has its page on our site; nothing else goes there.
-- Named to run before content_item_guard (triggers fire in name order),
-- so the guard judges the platforms as they will be saved. Only a change
-- of format or platforms is touched: a piece already being made keeps
-- what it has.
create or replace function public.content_item_website()
returns trigger language plpgsql set search_path = public, pg_catalog as $$
begin
  if tg_op = 'UPDATE' and new.format is not distinct from old.format and new.platforms is not distinct from old.platforms then
    return new;
  end if;
  if new.format = 'article' then
    if not ('website' = any (new.platforms)) then new.platforms := array_prepend('website', new.platforms); end if;
  elsif 'website' = any (new.platforms) then
    new.platforms := array_remove(new.platforms, 'website');
    if cardinality(new.platforms) = 0 then new.platforms := array['linkedin']; end if;
  end if;
  return new;
end $$;

drop trigger if exists content_item_a_website on public.content_item;
create trigger content_item_a_website before insert or update on public.content_item
  for each row execute function public.content_item_website();

-- ---------- 2. Styles that make an article ----------
-- styles.mjs holds the same lists; the schema check compares the two.

update public.content_style s set formats = v.formats
  from (values
    ('how_to',        array['post', 'carousel', 'script', 'thread', 'article']),
    ('myth',          array['post', 'carousel', 'script', 'thread', 'article']),
    ('mistake',       array['post', 'carousel', 'script', 'thread', 'article']),
    ('teardown',      array['post', 'carousel', 'script', 'article']),
    ('before_after',  array['post', 'carousel', 'script', 'article']),
    ('checklist',     array['post', 'carousel', 'thread', 'article']),
    ('opinion',       array['post', 'script', 'thread', 'article']),
    ('story',         array['post', 'script', 'article']),
    ('behind_scenes', array['post', 'script', 'carousel', 'article']),
    ('explainer',     array['post', 'carousel', 'script', 'article']),
    ('faq',           array['post', 'script', 'carousel', 'article'])
  ) as v(id, formats)
 where s.id = v.id;

-- ---------- 3. The articles ----------

create table if not exists public.content_article (
  id            uuid primary key default gen_random_uuid(),
  item_id       uuid not null unique references public.content_item(id) on delete cascade,
  brand_id      uuid not null references public.content_brand(id) on delete cascade,
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 80),
  title         text not null check (length(title) between 1 and 300),
  standfirst    text check (length(standfirst) <= 400),
  body          text not null check (length(body) between 1 and 20000),
  byline        text not null check (length(byline) between 1 and 120),
  -- Public from published_at until withdrawn_at, if a person takes it down.
  published_at  timestamptz,
  withdrawn_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
comment on table public.content_article is
  'Articles on nabl.agency/insights/<slug>: made when an approved article falls due, public once the engine publishes it, until a person takes it down.';
create index if not exists content_article_live on public.content_article (published_at desc)
  where published_at is not null and withdrawn_at is null;

-- Reads per article per day. Nothing about the reader.
create table if not exists public.content_article_view (
  article_id  uuid not null references public.content_article(id) on delete cascade,
  day         date not null default ((now() at time zone 'utc')::date),
  reads       integer not null default 0 check (reads >= 0),
  bots        integer not null default 0 check (bots >= 0),
  primary key (article_id, day)
);
comment on table public.content_article_view is
  'How many times each article was opened each day, by people and by automated readers. No address, cookie or anything else about the reader.';

-- The address from the title: lowercase words joined by hyphens, cut at a
-- word under 60 characters.
create or replace function public.content_article_slug(p_title text)
returns text language plpgsql immutable set search_path = pg_catalog as $$
declare s text;
begin
  s := lower(translate(coalesce(p_title, ''),
    'ÀÁÂÃÄÅàáâãäåÈÉÊËèéêëÌÍÎÏìíîïÒÓÔÕÖØòóôõöøÙÚÛÜùúûüÝýÿÑñÇç',
    'AAAAAAaaaaaaEEEEeeeeIIIIiiiiOOOOOOooooooUUUUuuuuYyyNnCc'));
  -- Our name is one word ("n.abl's" is "nabls"), and "&" is "and".
  s := replace(replace(replace(replace(s, 'n.abl', 'nabl'), '''', ''), '’', ''), '&', ' and ');
  s := btrim(regexp_replace(s, '[^a-z0-9]+', '-', 'g'), '-');
  if length(s) > 60 then
    s := left(s, 61);
    if position('-' in s) > 0 then s := regexp_replace(s, '-[^-]*$', ''); end if;
    s := btrim(left(s, 60), '-');
  end if;
  return coalesce(nullif(s, ''), 'article');
end $$;

-- The article's page, not yet public: made when the article falls due,
-- so its teasers' links can point at its address. Answers the address.
create or replace function public.content_article_prepare(p_item uuid)
returns text
language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v_item public.content_item;
  v_version public.content_version;
  v_byline text;
  v_base text;
  v_slug text;
  v_n integer := 1;
begin
  select * into v_item from public.content_item where id = p_item;
  if not found or v_item.format <> 'article' then raise exception 'No such article.' using errcode = 'no_data_found'; end if;
  select slug into v_slug from public.content_article where item_id = p_item;
  if v_slug is not null then return 'https://nabl.agency/insights/' || v_slug; end if;
  select * into v_version from public.content_version where item_id = p_item and platform = 'website' and is_current;
  if not found then raise exception 'The article has no page version.' using errcode = 'no_data_found'; end if;
  select name into v_byline from public.content_brand where id = v_item.brand_id;
  v_base := public.content_article_slug(coalesce(nullif(btrim(v_version.title), ''), v_item.title));
  v_slug := v_base;
  loop
    begin
      insert into public.content_article (item_id, brand_id, slug, title, standfirst, body, byline)
      values (p_item, v_item.brand_id, v_slug, coalesce(nullif(btrim(v_version.title), ''), v_item.title),
              left(nullif(btrim(v_version.structure ->> 'standfirst'), ''), 400), v_version.text, coalesce(v_byline, 'n.abl'));
      return 'https://nabl.agency/insights/' || v_slug;
    exception when unique_violation then
      -- The address is taken by another article: the next number.
      select slug into v_slug from public.content_article where item_id = p_item;
      if v_slug is not null then return 'https://nabl.agency/insights/' || v_slug; end if;
      v_n := v_n + 1;
      if v_n > 50 then raise exception 'Could not find a free address for the article.'; end if;
      v_slug := left(v_base, 60) || '-' || v_n;
    end;
  end loop;
end $$;

-- The page goes public, from the article's current version. Every teaser
-- link the piece has goes to it from now on, including one made before
-- the page had an address. Answers the address.
create or replace function public.content_article_put_up(p_item uuid)
returns text
language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v_version public.content_version;
  v_url text;
begin
  v_url := public.content_article_prepare(p_item);
  select * into v_version from public.content_version where item_id = p_item and platform = 'website' and is_current;
  update public.content_article a
     set title = coalesce(nullif(btrim(v_version.title), ''), a.title),
         standfirst = coalesce(left(nullif(btrim(v_version.structure ->> 'standfirst'), ''), 400), a.standfirst),
         body = coalesce(v_version.text, a.body),
         published_at = coalesce(a.published_at, now()), withdrawn_at = null, updated_at = now()
   where a.item_id = p_item;
  update public.content_link set target = v_url where item_id = p_item and target is distinct from v_url;
  return v_url;
end $$;

-- The engine's: put the page up and settle its post, as any other post.
create or replace function public.content_publish_article(p_post uuid)
returns text
language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v_post public.content_post;
  v_url text;
begin
  select * into v_post from public.content_post where id = p_post;
  if not found or v_post.platform <> 'website' then raise exception 'No such article page.' using errcode = 'no_data_found'; end if;
  if v_post.status <> 'sending' then raise exception 'That page is not being published.' using errcode = 'check_violation'; end if;
  v_url := public.content_article_put_up(v_post.item_id);
  perform public.content_post_result(p_post, true, 'article:' || substr(v_url, length('https://nabl.agency/insights/') + 1), v_url, null, false);
  return v_url;
end $$;

-- A person's: take an article off the site, or put it back.
create or replace function public.content_article_withdraw(p_item uuid, p_down boolean default true)
returns public.content_article
language plpgsql security definer set search_path = public, pg_catalog as $$
declare v public.content_article;
begin
  perform public.content_require_person();
  update public.content_article
     set withdrawn_at = case when p_down then now() end, updated_at = now()
   where item_id = p_item and published_at is not null
  returning * into v;
  if not found then raise exception 'That piece has no published article.' using errcode = 'no_data_found'; end if;
  insert into public.content_audit (item_id, brand_id, actor, action, detail)
  values (p_item, v.brand_id, public.content_actor(), case when p_down then 'article_withdrawn' else 'article_restored' end, v.slug);
  return v;
end $$;

-- The Worker's, for anyone: one more read today. An unknown or hidden
-- article is not counted, and a day stops counting at 5,000, so a script
-- calling this cannot make an article look read without limit.
create or replace function public.content_article_seen(p_slug text, p_bot boolean default false)
returns void
language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v_id uuid;
  v_bot boolean := coalesce(p_bot, false);
begin
  if p_slug is null or length(p_slug) > 80 or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then return; end if;
  select id into v_id from public.content_article
   where slug = p_slug and published_at is not null and published_at <= now() and withdrawn_at is null;
  if v_id is null then return; end if;
  insert into public.content_article_view as v (article_id, reads, bots)
  values (v_id, case when v_bot then 0 else 1 end, case when v_bot then 1 else 0 end)
  on conflict (article_id, day) do update
    set reads = least(v.reads + excluded.reads, 5000), bots = least(v.bots + excluded.bots, 5000);
end $$;

-- The engine's: the article's reads so far, as the website post's number
-- (impressions), through the same function as every other post's numbers.
create or replace function public.content_article_numbers(p_post uuid)
returns bigint
language plpgsql security definer set search_path = public, pg_catalog as $$
declare v_reads integer;
begin
  select coalesce(sum(w.reads), 0) into v_reads
    from public.content_post p
    join public.content_article a on a.item_id = p.item_id
    left join public.content_article_view w on w.article_id = a.id
   where p.id = p_post and p.platform = 'website';
  return public.content_record_metrics(p_post, jsonb_build_object('impressions', v_reads), 'network');
end $$;

-- Our own site's numbers are read by the engine itself. publish.mjs holds
-- the same list (READABLE).
create or replace function public.content_readable(p_route text, p_platform text)
returns boolean
language sql immutable set search_path = public, pg_catalog as $$
  select coalesce(p_route = 'buffer' or (p_route = 'direct' and p_platform in ('bluesky', 'threads', 'facebook', 'website')), false)
$$;

-- A teaser waits until its article's page is public: its link goes there.
create or replace function public.content_post_waits(p_item uuid, p_platform text)
returns boolean
language sql stable set search_path = public, pg_catalog as $$
  -- Until the page is up, and while a person has it taken down: a teaser
  -- sent then would link to a page that says the article is not there.
  select p_platform <> 'website' and (
    exists (select 1 from public.content_post w where w.item_id = p_item and w.platform = 'website' and w.status <> 'published')
    or exists (select 1 from public.content_article a where a.item_id = p_item and a.withdrawn_at is not null))
$$;

-- ---------- 4. Posting, with an article's page first ----------

-- As before (202612191300_content_distribution.sql), and for an article:
-- its page is made first, as a post the engine publishes itself (route
-- 'direct', no account), and every teaser's tracked link goes to it.
-- Teasers wait until the page is public. A page left 'sending' by a run
-- that stopped is queued again: publishing it is one database step, so
-- it either happened (and the post says so) or did not.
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
  v_target text;
  v_page_error text;
begin
  for v_stuck in
    select id from public.content_post
     where status = 'sending' and external_id is null and claimed_at < now() - interval '15 minutes' and platform = 'website'
     for update skip locked
  loop
    update public.content_post set status = 'queued', run_after = now(), updated_at = now() where id = v_stuck;
  end loop;
  -- A post the engine took but never answered for (the run stopped
  -- mid-send) may be out or not. A person checks, rather than the engine
  -- risk posting it twice.
  for v_stuck in
    select id from public.content_post
     where status = 'sending' and external_id is null and claimed_at < now() - interval '15 minutes' and platform <> 'website'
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
    v_target := null;
    v_page_error := null;
    if v_item.format = 'article' and 'website' = any (v_item.platforms) then
      begin
        v_target := public.content_article_prepare(v_item.id);
      exception when others then
        v_page_error := left('The article''s page could not be made: ' || sqlerrm, 1000);
      end;
    end if;
    foreach v_platform in array v_item.platforms loop
      if v_platform = 'website' then
        insert into public.content_post (item_id, brand_id, platform, account_id, route, status, link_slug, error)
        values (v_item.id, v_item.brand_id, 'website', null, 'direct',
                case when v_page_error is null then 'queued' else 'failed' end, null, v_page_error)
        on conflict on constraint content_post_item_id_platform_key do nothing;
        continue;
      end if;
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
              public.content_link_for(v_item.id, v_platform, v_target),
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
       and not public.content_post_waits(p.item_id, p.platform)
     -- An article's page before anything else that is due.
     order by (p.platform = 'website') desc, p.run_after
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

-- ---------- 4b. Links, sending again, and posting by hand ----------

-- As before, and an article's teaser links to the article itself. The
-- page's address is fixed the first time a teaser's link is asked for: by
-- the engine when the piece falls due, or by a person who posts a teaser
-- by hand before then. The page has no tracked link: it is where they go.
create or replace function public.content_link_for(p_item uuid, p_platform text, p_target text default null)
returns text
language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v_slug text;
  v_brand uuid;
  v_format text;
  v_target text := nullif(btrim(p_target), '');
  v_try integer := 0;
begin
  if auth.uid() is not null then perform public.content_require_person(); end if;
  select brand_id, format into v_brand, v_format from public.content_item where id = p_item and p_platform = any (platforms);
  if v_brand is null then raise exception 'No such piece for that platform.' using errcode = 'no_data_found'; end if;
  if p_platform = 'website' then
    raise exception 'The article''s own page needs no tracked link: the teasers'' links go to it.' using errcode = 'check_violation';
  end if;
  select slug into v_slug from public.content_link where item_id = p_item and platform = p_platform;
  if v_slug is not null then return v_slug; end if;
  if v_target is null and v_format = 'article' then
    begin
      v_target := public.content_article_prepare(p_item);
    exception when others then
      -- No page version yet: the usual page for now. Putting the article
      -- up points the link at it (content_article_put_up).
      v_target := null;
    end;
  end if;
  v_target := coalesce(v_target, (select value #>> '{}' from public.content_setting where key = 'link_target'), 'https://nabl.agency/');
  if v_target !~ '^https://(www\.)?nabl\.agency(/[^\s?#]*)?$' or length(v_target) > 500 then
    raise exception 'A link only goes to a page on https://nabl.agency.' using errcode = 'check_violation';
  end if;
  loop
    -- Eight random hex characters: four billion to guess from.
    v_slug := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
    begin
      insert into public.content_link (slug, item_id, brand_id, platform, target) values (v_slug, p_item, v_brand, p_platform, v_target);
      return v_slug;
    exception when unique_violation then
      select slug into v_slug from public.content_link where item_id = p_item and platform = p_platform;
      if v_slug is not null then return v_slug; end if;
    end;
    v_try := v_try + 1;
    if v_try > 20 then raise exception 'Could not make a link.'; end if;
  end loop;
end $$;

-- As before, and the article's page is the engine's to try again: it
-- needs no account.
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
  if v.platform = 'website' then
    update public.content_post
       set account_id = null, route = 'direct', status = 'queued', external_id = null, claimed_at = null,
           attempts = 0, run_after = now(), error = null, updated_at = now()
     where id = p_post returning * into v;
  else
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
  end if;
  insert into public.content_audit (item_id, brand_id, actor, action, detail)
  values (v.item_id, v.brand_id, public.content_actor(), 'post_retry', v.platform);
  return v;
end $$;

-- As before, and for an article: its page is ours, so it is never posted
-- by hand; and a teaser posted by hand puts the page up first, so the
-- teaser's link works.
create or replace function public.content_record_post(p_item uuid, p_platform text, p_url text, p_at timestamptz default null)
returns public.content_post
language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v public.content_post;
  v_item public.content_item;
  v_at timestamptz := coalesce(p_at, now());
  v_page text;
begin
  perform public.content_require_person();
  if p_platform = 'website' then
    raise exception 'The article''s page goes up by itself when the piece is due, or when you record a teaser.' using errcode = 'check_violation';
  end if;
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
  if v_item.format = 'article' and 'website' = any (v_item.platforms)
     and not exists (select 1 from public.content_post where item_id = p_item and platform = 'website' and status = 'published') then
    v_page := public.content_article_put_up(p_item);
    insert into public.content_post (item_id, brand_id, platform, route, status, external_id, url, published_at, created_by)
    values (p_item, v_item.brand_id, 'website', 'direct', 'published',
            'article:' || substr(v_page, length('https://nabl.agency/insights/') + 1), v_page, now(), auth.uid())
    on conflict on constraint content_post_item_id_platform_key do update
      set status = 'published', route = 'direct', account_id = null, external_id = excluded.external_id, url = excluded.url,
          published_at = excluded.published_at, error = null, claimed_at = null, updated_at = now();
    insert into public.content_audit (item_id, brand_id, actor, action, detail)
    values (p_item, v_item.brand_id, public.content_actor(), 'posted', 'website: ' || v_page);
  end if;
  insert into public.content_post (item_id, brand_id, platform, route, status, url, published_at, created_by, link_slug)
  values (p_item, v_item.brand_id, p_platform, 'by_hand', 'published', p_url, v_at, auth.uid(), public.content_link_for(p_item, p_platform))
  on conflict on constraint content_post_item_id_platform_key do update
    set status = 'published', url = excluded.url, published_at = excluded.published_at, error = null, updated_at = now()
  returning * into v;
  if v_item.state in ('approved', 'scheduled') then
    update public.content_item set published_url = coalesce(published_url, coalesce(v_page, p_url)), published_at = coalesce(published_at, v_at) where id = p_item;
    perform public.content_transition(p_item, 'published', 'posted by hand to ' || p_platform);
  end if;
  insert into public.content_audit (item_id, brand_id, actor, action, detail)
  values (p_item, v_item.brand_id, public.content_actor(), 'posted', p_platform || ': ' || p_url);
  return v;
end $$;

-- ---------- 5. The scheduled run plans ----------

alter table public.content_brand add column if not exists planned_at timestamptz;
alter table public.content_brand add column if not exists plan_note text check (plan_note is null or length(plan_note) <= 300);
comment on column public.content_brand.planned_at is 'When the scheduled run last planned ideas for this brand (content_plans_due).';
comment on column public.content_brand.plan_note is 'Why the last planning did not finish, if it did not.';

insert into public.content_setting (key, value, note) values
  ('auto_plan', '{"on": true, "below": 3, "count": 4, "every_hours": 24}',
   'The scheduled run plans the next ideas of the test for each brand with fewer than "below" ideas waiting, "count" at a time, at most once every "every_hours" hours. Ideas only: a person picks what is made.')
on conflict (key) do nothing;
-- One article per plan, and our site in the test, unless the team chose otherwise.
update public.content_setting set value = value || '{"articles": 1}'::jsonb
 where key = 'experiment' and jsonb_typeof(value) = 'object' and not (value ? 'articles');
update public.content_setting set value = jsonb_set(value, '{platforms}', (value -> 'platforms') || '["website"]'::jsonb)
 where key = 'experiment' and jsonb_typeof(value -> 'platforms') = 'array' and not ((value -> 'platforms') ? 'website');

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
       and jsonb_typeof(new.value -> 'every_hours') = 'number' and (new.value ->> 'every_hours')::numeric between 1 and 720) then
    raise exception 'auto_plan needs on (true or false), below (0 to 20), count (1 to 8) and every_hours (1 to 720).' using errcode = 'check_violation';
  end if;
  new.updated_at := now();
  if auth.uid() is not null then new.updated_by := auth.uid(); end if;
  return new;
end $$;

-- Brands due a plan: planning on, fewer ideas waiting than 'below' (ideas
-- from the last three weeks; older ones no longer hold their place in the
-- test either), memory loaded, and not planned within 'every_hours'.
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
           where i.brand_id = b.id and i.state = 'idea' and i.created_at > now() - interval '21 days')
         < least(greatest(coalesce((s.v ->> 'below')::int, 3), 0), 20)
     and exists (select 1 from public.content_pillar p where p.brand_id = b.id and p.active)
   order by b.planned_at nulls first, b.slug
$$;

-- Marked before the strategist is asked. A plan that did not finish is
-- tried again in half an hour rather than the next day.
create or replace function public.content_mark_planned(p_brand uuid, p_note text default null)
returns void
language plpgsql security definer set search_path = public, pg_catalog as $$
declare
  v_every integer := least(greatest(coalesce(((select value from public.content_setting where key = 'auto_plan') ->> 'every_hours')::int, 24), 1), 720);
begin
  update public.content_brand
     set planned_at = case when p_note is null then now() else now() - make_interval(hours => v_every) + interval '30 minutes' end,
         plan_note = left(p_note, 300)
   where id = p_brand;
end $$;

-- Whether the five-minute job should wake the engine: a step, a post, a
-- confirmation or numbers are due, or a brand is due a plan. One function,
-- so the job's condition and the engine's work cannot drift apart.
create or replace function public.content_needs_wake()
returns boolean
language sql stable security definer set search_path = public, pg_catalog as $$
  select exists (select 1 from public.content_task where status = 'queued' and run_after <= now())
      or exists (select 1 from public.content_item where state in ('scheduled', 'published', 'analytics') and scheduled_for <= now() and posts_made_at is null)
      or exists (select 1 from public.content_post p where p.status = 'queued' and p.run_after <= now()
                   and not public.content_post_waits(p.item_id, p.platform))
      or exists (select 1 from public.content_post where status = 'sending' and run_after <= now()
                   and (route = 'buffer' and external_id is not null or external_id is null and claimed_at < now() - interval '15 minutes'))
      or exists (select 1 from public.content_post where status = 'published' and public.content_readable(route, platform) and external_id is not null
                   and published_at > now() - interval '30 days' and coalesce(metrics_at, published_at) < now() - interval '1 day')
      or exists (select 1 from public.content_plans_due())
$$;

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
      where public.content_needs_wake()
    $job$);
  end if;
end $$;

-- ---------- 6. Who may do what ----------

alter table public.content_article enable row level security;
alter table public.content_article_view enable row level security;

revoke all on public.content_article, public.content_article_view from anon, authenticated;

-- Anyone reads a published article, through the public key the site's
-- pages and the Worker use: only the words on the page, never which piece
-- or brand it came from. A signed-in account reads them only if it is the
-- team's (team_only).
drop policy if exists "anyone reads published articles" on public.content_article;
create policy "anyone reads published articles" on public.content_article for select to anon
  using (published_at is not null and published_at <= now() and withdrawn_at is null);
grant select (slug, title, standfirst, body, byline, published_at, updated_at) on public.content_article to anon;

-- The team reads everything, taken-down articles and reads included.
drop policy if exists "team reads articles" on public.content_article;
create policy "team reads articles" on public.content_article for select to authenticated using ((select public.is_team()));
grant select on public.content_article to authenticated;
drop policy if exists "team reads article reads" on public.content_article_view;
create policy "team reads article reads" on public.content_article_view for select to authenticated using ((select public.is_team()));
grant select on public.content_article_view to authenticated;

do $$
declare f text;
begin
  -- The engine's.
  foreach f in array array[
    'public.content_article_prepare(uuid)', 'public.content_article_put_up(uuid)', 'public.content_publish_article(uuid)',
    'public.content_article_numbers(uuid)',
    'public.content_due_posts(integer)', 'public.content_readable(text, text)', 'public.content_post_waits(uuid, text)',
    'public.content_plans_due()', 'public.content_mark_planned(uuid, text)', 'public.content_needs_wake()'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
  -- A person's.
  revoke all on function public.content_article_withdraw(uuid, boolean) from public, anon;
  grant execute on function public.content_article_withdraw(uuid, boolean) to authenticated, service_role;
  -- The Worker's, for anyone.
  revoke all on function public.content_article_seen(text, boolean) from public, authenticated;
  grant execute on function public.content_article_seen(text, boolean) to anon, service_role;
  -- Pure helpers, open as content_platforms() is.
  grant execute on function public.content_article_slug(text) to anon, authenticated, service_role;
end $$;
