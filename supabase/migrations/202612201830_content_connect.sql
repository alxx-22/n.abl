-- ============================================================
-- Connect buttons for the content department's accounts.
--
-- business/19-content/README.md ("Connecting accounts") is the design.
-- A person presses Connect on the Content tab's Accounts page. The
-- content-connect function sends them to the network's own sign-in; the
-- network sends them back to the function with a code, which it swaps for
-- tokens and keeps in Vault, beside the tokens pasted by hand. No password
-- is ever asked for or kept, and no token is ever shown or returned to a
-- person. A daily run refreshes the tokens that can be refreshed.
--
-- Needs: team_only (is_team), content_engine and content_distribution.
-- Everything here is the content-connect function's (the service role)
-- except the two token functions a person already had, which now also
-- say how the token came.
-- ============================================================

-- ---------- 1. How an account's token came ----------

alter table public.content_account
  add column if not exists auth_kind text check (auth_kind in ('pasted', 'oauth')),
  add column if not exists connected_by uuid references auth.users(id) on delete set null,
  add column if not exists connect_note text check (length(connect_note) <= 500),
  add column if not exists connect_note_at timestamptz;
comment on column public.content_account.auth_kind is
  'pasted: a person handed over a token; oauth: connected with the network''s own sign-in, and kept refreshed by content-connect. Null with no token.';
comment on column public.content_account.connected_by is 'Who pressed Connect, for an account connected with the network''s sign-in.';
comment on column public.content_account.connect_note is
  'Why the last Connect did not connect, in content-connect''s words and the network''s. Kept here rather than in the address the person comes back to, because anyone can put words in a link; the address carries only a code. Cleared when the account connects or is disconnected.';

-- ---------- 2. A sign-in in progress ----------

create table if not exists public.content_oauth_state (
  state_hash  text primary key check (state_hash ~ '^[0-9a-f]{64}$'),
  account_id  uuid not null references public.content_account(id) on delete cascade,
  provider    text not null check (provider in ('linkedin', 'linkedin_page', 'instagram', 'facebook', 'threads', 'tiktok', 'youtube')),
  person_id   uuid not null references auth.users(id) on delete cascade,
  return_to   text check (length(return_to) <= 300),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '15 minutes'
);
comment on table public.content_oauth_state is
  'One row per Connect press, for fifteen minutes: the SHA-256 of the state the network hands back, so the code that comes with it is used once, for the account and the person that asked. Only content-connect reads or writes it.';
create index if not exists content_oauth_state_person on public.content_oauth_state (person_id);

alter table public.content_oauth_state enable row level security;
revoke all on public.content_oauth_state from public, anon, authenticated;
grant select, insert, delete on public.content_oauth_state to service_role;

create or replace function public.content_oauth_begin(
  p_account uuid, p_person uuid, p_provider text, p_state_hash text, p_return_to text default null)
returns void
language plpgsql security definer set search_path = public, pg_catalog as $$
declare v public.content_account;
begin
  delete from public.content_oauth_state where expires_at < now();
  select * into v from public.content_account where id = p_account and active;
  if not found then raise exception 'No such account.' using errcode = 'no_data_found'; end if;
  -- Each network's sign-in connects its own platform's account.
  if p_provider is distinct from v.platform then
    raise exception 'That sign-in is not for this account.' using errcode = 'check_violation';
  end if;
  -- The function checked the session; this checks the person, as
  -- public.is_team() does, in case the mark was taken away since.
  if not exists (select 1 from auth.users u
                  where u.id = p_person and u.raw_app_meta_data -> 'team' = 'true'::jsonb
                    and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())) then
    raise exception 'This account is not on the n.abl team.' using errcode = 'insufficient_privilege';
  end if;
  -- Presses are not a queue: a few waiting at once is plenty.
  if (select count(*) from public.content_oauth_state where person_id = p_person) >= 10 then
    raise exception 'Too many sign-ins are waiting. Try again in a quarter of an hour.' using errcode = 'check_violation';
  end if;
  insert into public.content_oauth_state (state_hash, account_id, provider, person_id, return_to)
  values (p_state_hash, p_account, p_provider, p_person, left(p_return_to, 300));
end $$;

-- Used once: the row goes whether or not it is still good, and is handed
-- back only if it is.
create or replace function public.content_oauth_take(p_state_hash text)
returns table (account_id uuid, provider text, person_id uuid, return_to text, platform text, brand_id uuid, external_id text, label text)
language plpgsql security definer set search_path = public, pg_catalog as $$
#variable_conflict use_column
begin
  return query
  with taken as (
    delete from public.content_oauth_state s where s.state_hash = p_state_hash returning s.*
  )
  select t.account_id, t.provider, t.person_id, t.return_to, a.platform, a.brand_id, a.external_id, a.label
    from taken t
    join public.content_account a on a.id = t.account_id
   where t.expires_at > now() and a.active;
end $$;

-- ---------- 3. Keeping what the network handed over ----------

-- The secret is a JSON record (the access token, any refresh token and
-- their expiry dates) that only the engine and content-connect read.
create or replace function public.content_account_connect(
  p_account uuid, p_person uuid, p_secret text, p_expires_at timestamptz,
  p_external_id text, p_handle text default null)
returns void
language plpgsql security definer set search_path = public, vault, pg_catalog as $$
declare
  v public.content_account;
  v_secret uuid;
  v_name text := 'content_account_' || p_account::text;
begin
  select * into v from public.content_account where id = p_account and active for update;
  if not found then raise exception 'No such account.' using errcode = 'no_data_found'; end if;
  if p_secret is null or left(p_secret, 1) <> '{' or length(p_secret) > 8000 then
    raise exception 'That is not a connection record.' using errcode = 'check_violation';
  end if;
  if p_external_id is null or length(btrim(p_external_id)) = 0 or length(p_external_id) > 200 then
    raise exception 'The network did not say whose account it is.' using errcode = 'check_violation';
  end if;
  v_secret := coalesce(v.token_secret, (select id from vault.secrets where name = v_name));
  if v_secret is not null and exists (select 1 from vault.secrets where id = v_secret) then
    perform vault.update_secret(v_secret, p_secret);
  else
    v_secret := vault.create_secret(p_secret, v_name, 'Posting token for ' || v.label);
  end if;
  perform set_config('content.account', 'on', true);
  update public.content_account
     set route = 'direct', token_secret = v_secret, token_set_at = now(), token_expires_at = p_expires_at,
         external_id = btrim(p_external_id),
         handle = coalesce(nullif(left(btrim(coalesce(p_handle, '')), 120), ''), handle),
         status = 'connected', last_error = null, auth_kind = 'oauth', connected_by = p_person,
         connect_note = null, connect_note_at = null
   where id = p_account;
  perform set_config('content.account', 'off', true);
  insert into public.content_audit (brand_id, actor, action, detail)
  values (v.brand_id, 'person:' || p_person::text, 'account_token', v.label || ': connected with its own sign-in');
end $$;

-- A Connect that did not connect: why, for the Accounts page to show
-- beside the account. Nothing else about the account changes, so a failed
-- Reconnect leaves a working token working.
create or replace function public.content_account_connect_failed(p_account uuid, p_person uuid, p_note text)
returns void
language plpgsql security definer set search_path = public, pg_catalog as $$
declare v public.content_account;
begin
  select * into v from public.content_account where id = p_account for update;
  if not found then return; end if;
  perform set_config('content.account', 'on', true);
  update public.content_account
     set connect_note = left(coalesce(nullif(btrim(p_note), ''), 'The sign-in did not finish.'), 500), connect_note_at = now()
   where id = p_account;
  perform set_config('content.account', 'off', true);
  insert into public.content_audit (brand_id, actor, action, detail)
  values (v.brand_id, coalesce('person:' || p_person::text, 'content-connect'), 'account_token', v.label || ': Connect did not connect');
end $$;

-- A refreshed record replaces the old one; the account stays as it was.
create or replace function public.content_account_refreshed(p_account uuid, p_secret text, p_expires_at timestamptz)
returns void
language plpgsql security definer set search_path = public, vault, pg_catalog as $$
declare v public.content_account;
begin
  select * into v from public.content_account where id = p_account and active and auth_kind = 'oauth' for update;
  if not found or v.token_secret is null then raise exception 'No such connected account.' using errcode = 'no_data_found'; end if;
  if p_secret is null or left(p_secret, 1) <> '{' or length(p_secret) > 8000 then
    raise exception 'That is not a connection record.' using errcode = 'check_violation';
  end if;
  perform vault.update_secret(v.token_secret, p_secret);
  perform set_config('content.account', 'on', true);
  update public.content_account
     set token_expires_at = p_expires_at, status = 'connected', last_error = null
   where id = p_account;
  perform set_config('content.account', 'off', true);
end $$;

-- The daily run's list: accounts connected with a sign-in that still work.
create or replace function public.content_accounts_to_refresh()
returns table (id uuid, platform text, label text)
language sql stable security definer set search_path = public, pg_catalog as $$
  select a.id, a.platform, a.label from public.content_account a
   where a.active and a.auth_kind = 'oauth' and a.route = 'direct' and a.status in ('connected', 'failing')
     and a.token_secret is not null
   order by a.platform, a.id
$$;

-- ---------- 4. The person's two token functions, as before, saying how the token came ----------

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
  -- A pasted token is never a connection record, which the engine would
  -- read as one.
  if left(btrim(p_token), 1) = '{' then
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
         status = 'connected', last_error = null, auth_kind = 'pasted', connected_by = null,
         connect_note = null, connect_note_at = null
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
  update public.content_account set status = 'not_connected', token_set_at = null, token_expires_at = null, last_error = null,
         auth_kind = null, connected_by = null, connect_note = null, connect_note_at = null
   where id = p_account returning * into v;
  perform set_config('content.account', 'off', true);
  -- A sign-in still in progress for it is called off too.
  delete from public.content_oauth_state where account_id = p_account;
  insert into public.content_audit (brand_id, actor, action, detail)
  values (v.brand_id, public.content_actor(), 'account_token', v.label || ': disconnected, token forgotten');
  return v;
end $$;

-- ---------- 5. Who may call what ----------

do $$
declare f text;
begin
  -- content-connect's alone.
  foreach f in array array[
    'public.content_oauth_begin(uuid, uuid, text, text, text)', 'public.content_oauth_take(text)',
    'public.content_account_connect(uuid, uuid, text, timestamptz, text, text)',
    'public.content_account_connect_failed(uuid, uuid, text)',
    'public.content_account_refreshed(uuid, text, timestamptz)', 'public.content_accounts_to_refresh()'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
  -- A person's, as before.
  foreach f in array array['public.content_account_set_token(uuid, text, timestamptz)', 'public.content_account_forget_token(uuid)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;

-- ---------- 6. The daily refresh ----------
-- Once a day, only when there is an account connected with a sign-in.
-- Instagram and Threads tokens last 60 days and are refreshed in their
-- last month; TikTok's refresh token changes each time it is used.

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') and exists (select 1 from pg_extension where extname = 'pg_net') then
    perform cron.unschedule('content-connect-refresh') where exists (select 1 from cron.job where jobname = 'content-connect-refresh');
    perform cron.schedule('content-connect-refresh', '17 4 * * *', $job$
      select net.http_post(
        url := 'https://rrkcoqopcqtowbyismcq.supabase.co/functions/v1/content-connect/refresh',
        headers := jsonb_build_object('content-type', 'application/json', 'x-content-secret', public.content_cron_secret()),
        body := '{}'::jsonb,
        timeout_milliseconds := 60000)
      where exists (select 1 from public.content_account
                     where active and auth_kind = 'oauth' and route = 'direct' and status in ('connected', 'failing'))
    $job$);
  end if;
end $$;
