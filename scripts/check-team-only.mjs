#!/usr/bin/env node
/* ============================================================
   The team only: behavioural check of 202612152000_team_only.

   Stands up a throwaway PostgreSQL with stand-ins for Supabase (the API
   roles, auth.users, auth.uid() as Supabase defines it, Storage's objects
   table) and the site's tables with their rules exactly as the live
   project had them before this migration: "to authenticated using
   (true)". Then applies the migration, twice, and checks:
     - the team still reads and writes everything it did;
     - a signed-in account that is not on the team gets nothing, from the
       tables, the quotes and documents buckets, or a function that runs
       with its owner's rights (refused before the request starts);
     - adding, removing, banning or deleting someone takes effect on their
       next request, and a flag they could set themselves counts for
       nothing;
     - the client portal (by access key), the site's events and the
       service role work as before;
     - the migration refuses to finish while any rule still lets any
       signed-in account in, or if another pre-request check is set.

   Needs PostgreSQL server binaries locally (initdb, pg_ctl, psql).
   Nothing here touches the live project.

   Usage: node scripts/check-team-only.mjs
   ============================================================ */

import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync, existsSync, readdirSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const MIGRATIONS = join(ROOT, 'supabase', 'migrations')
const PORT = 55438
let pass = 0, fail = 0
const line = (s) => console.log(s)
const ok = (n) => { pass++; line(`  ✓ ${n}`) }
const bad = (n, d = '') => { fail++; line(`  ✗ ${n}${d ? ` — ${d}` : ''}`) }
const section = (s) => line(`\n${s}`)

function pgBin() {
  for (const r of ['/usr/lib/postgresql', '/usr/local/pgsql', '/usr/pgsql']) {
    if (!existsSync(r)) continue
    for (const v of readdirSync(r).sort().reverse()) {
      const b = join(r, v, 'bin')
      if (existsSync(join(b, 'initdb'))) return b
    }
  }
  return existsSync('/usr/bin/initdb') ? '/usr/bin' : null
}
const BIN = pgBin()
if (!BIN) {
  line('\n  · PostgreSQL server binaries not found: skipping.')
  line('    This check needs initdb and pg_ctl locally; it never touches the live project.\n')
  process.exit(0)
}

const AS_POSTGRES = process.getuid && process.getuid() === 0
const DIR = mkdtempSync(join(tmpdir(), 'nabl-team-'))
const DATA = join(DIR, 'data')
const sh = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: 'pipe' })
const run = (cmdline) => (AS_POSTGRES ? sh('su', ['postgres', '-c', cmdline]) : sh('bash', ['-lc', cmdline]))

/* Every statement goes through a file, and a block runs in one
   transaction, so a refusal anywhere in it leaves nothing behind. */
let n = 0
function psql(sql) {
  const file = join(DIR, `q${++n}.sql`)
  writeFileSync(file, `begin;\n${sql}\n;commit;\n`)
  return run(`${BIN}/psql -h ${DIR} -p ${PORT} -U postgres -X -At -q -v ON_ERROR_STOP=1 -f ${file}`)
}
const errText = (e) => String(e.stderr || e.message).replace(/psql:[^:]*:\d+: /g, '').replace(/\s+/g, ' ').trim()
function refuses(name, sql, expect) {
  try { psql(sql); bad(name, 'it was allowed') } catch (e) {
    const msg = errText(e)
    if (expect && !expect.test(msg)) bad(name, msg.slice(0, 200)); else ok(name)
  }
}
function allows(name, sql) {
  try { psql(sql); ok(name); return true } catch (e) { bad(name, errText(e).slice(0, 300)); return false }
}
const val = (sql) => psql(sql).trim().split('\n').filter(Boolean).at(-1) ?? ''
function equals(name, sql, expected) {
  try {
    const got = val(sql)
    if (got === String(expected)) ok(name); else bad(name, `got ${JSON.stringify(got)}, expected ${JSON.stringify(String(expected))}`)
  } catch (e) { bad(name, errText(e).slice(0, 240)) }
}

const ALEX = '11111111-1111-4111-8111-111111111111'   // on the team
const OLLY = '33333333-3333-4333-8333-333333333333'   // an account, not on the team
const KEY_A = 'KEY-AAAA-AAAA', KEY_B = 'KEY-BBBB-BBBB'

/* An API request as PostgREST makes it: the request's role, the token's
   claims as one JSON setting (PostgREST 12 sets no per-claim settings),
   the pre-request check, then the query. GET requests run read-only. */
const claims = (role, sub) => JSON.stringify(sub ? { role, sub } : { role })
function request(sql, { role = 'authenticated', sub = ALEX, key = null, readOnly = false } = {}) {
  const headers = key ? JSON.stringify({ 'x-access-key': key }) : '{}'
  return [
    readOnly ? 'set transaction read only;' : '',
    `set local role ${role};`,
    `select set_config('request.jwt.claims', '${claims(role, sub)}', true);`,
    `select set_config('request.headers', '${headers}', true);`,
    `select public.team_only_requests();`,
    sql,
  ].join('\n')
}
// The same, without the pre-request check: how Storage and Realtime reach
// the tables, so only the rules stand in the way.
function direct(sql, { role = 'authenticated', sub = ALEX, key = null } = {}) {
  const headers = key ? JSON.stringify({ 'x-access-key': key }) : '{}'
  return [
    `set local role ${role};`,
    `select set_config('request.jwt.claims', '${claims(role, sub)}', true);`,
    `select set_config('request.headers', '${headers}', true);`,
    sql,
  ].join('\n')
}
const asTeam = (sql, o = {}) => request(sql, { sub: ALEX, ...o })
const asOlly = (sql, o = {}) => request(sql, { sub: OLLY, ...o })

/* ---------- the live project's shape, before the migration ---------- */
const CLIENT_TABLES = ['clients', 'documents', 'meetings', 'projects', 'quotes']
const ONE_RULE = [
  // [table, policy, command, using, with check]
  ['access_key_rotations', 'access_key_rotations_team_select', 'select', 'true', null],
  ['portal_login_attempts', 'portal_login_attempts_team_select', 'select', 'true', null],
  ['portal_requests', 'team manages portal requests', 'all', 'true', 'true'],
  ['marketing_consent', 'team can add consent', 'insert', null, 'true'],
  ['marketing_consent', 'team can read consent', 'select', 'true', null],
  ['marketing_sends', 'team can add sends', 'insert', null, 'true'],
  ['marketing_sends', 'team can read sends', 'select', 'true', null],
  ['marketing_suppression', 'team can add suppression', 'insert', null, 'true'],
  ['marketing_suppression', 'team can read suppression', 'select', 'true', null],
  ['sales_activities', 'team can manage sales activities', 'all', 'true', 'true'],
  ['sales_contacts', 'team can manage sales contacts', 'all', 'true', 'true'],
  ['sales_email_drafts', 'team can manage sales email drafts', 'all', 'true', 'true'],
  ['sales_leads', 'team can manage sales leads', 'all', 'true', 'true'],
  ['sales_pipeline_events', 'team can manage sales pipeline events', 'all', 'true', 'true'],
]
const rule = (t, p, cmd, using, check, roles = 'authenticated', schema = 'public') =>
  `create policy "${p}" on ${schema}.${t} for ${cmd} to ${roles}${using ? ` using (${using})` : ''}${check ? ` with check (${check})` : ''};`

const BOOTSTRAP = `
create schema if not exists auth;
create schema if not exists storage;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticator') then create role authenticator noinherit login; end if;
end $$;
grant anon, authenticated, service_role to authenticator;
-- As on the live project: the API's connection has settings of its own.
alter role authenticator set statement_timeout = '8s';

create table auth.users (
  id uuid primary key, email text,
  raw_app_meta_data jsonb not null default '{}', raw_user_meta_data jsonb not null default '{}',
  deleted_at timestamptz, banned_until timestamptz);
revoke all on auth.users from public, anon, authenticated;
insert into auth.users (id, raw_app_meta_data) values ('${ALEX}', '{"team": true}'), ('${OLLY}', '{}');
-- auth.uid() exactly as Supabase defines it.
create or replace function auth.uid() returns uuid language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
                  (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'))::uuid $$;
grant usage on schema auth, storage, public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

-- Clients and what they see by key (their rules are forced, as live).
create table public.clients (id uuid primary key default gen_random_uuid(), business_name text, access_key text unique);
${CLIENT_TABLES.slice(1).map((t) => `create table public.${t} (id uuid primary key default gen_random_uuid(), client_id uuid references public.clients(id), title text);`).join('\n')}
create or replace function public.current_client_id() returns uuid language sql stable security definer set search_path to 'public' as $$
  select id from public.clients where access_key = nullif(current_setting('request.headers', true)::json ->> 'x-access-key', '') limit 1 $$;
${CLIENT_TABLES.map((t) => `alter table public.${t} enable row level security; alter table public.${t} force row level security;
${rule(t, `${t}_select_by_key`, 'select', t === 'clients' ? 'id = current_client_id()' : 'client_id = current_client_id()', null, 'anon, authenticated')}
${rule(t, `${t}_team_select`, 'select', 'true', null)}
${rule(t, `${t}_team_insert`, 'insert', null, 'true')}
${rule(t, `${t}_team_update`, 'update', 'true', 'true')}
${rule(t, `${t}_team_delete`, 'delete', 'true', null)}`).join('\n')}

-- The tables with one or two rules each.
${[...new Set(ONE_RULE.map((r) => r[0]))].map((t) => `create table public.${t} (id uuid primary key default gen_random_uuid(), note text);
alter table public.${t} enable row level security;`).join('\n')}
${ONE_RULE.map((r) => rule(...r)).join('\n')}

-- The site's own events: visitors add them.
create table public.site_events (id bigserial primary key, kind text);
alter table public.site_events enable row level security;
${rule('site_events', 'site_events_anon_insert', 'insert', null, 'true', 'anon')}

-- A function the CRM calls that runs with its owner's rights and checks
-- nothing itself, like outreach_dashboard() and prospect_dashboard().
create function public.sales_report() returns bigint language sql stable security definer set search_path = public as $$
  select count(*) from public.sales_leads $$;

-- Storage's objects table, and the buckets' rules as the dashboard made them.
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
create function storage.foldername(name text) returns text[] language sql immutable as $$
  select (string_to_array(name, '/'))[1:cardinality(string_to_array(name, '/')) - 1] $$;
alter table storage.objects enable row level security;
grant all on storage.objects to anon, authenticated, service_role;
create policy nabl_portal_storage_read on storage.objects for select to anon using (
  (bucket_id = any (array['quotes'::text, 'documents'::text]))
  and ((storage.foldername(name))[1] in (select clients.id::text from public.clients
        where clients.access_key = (current_setting('request.headers'::text, true)::json ->> 'x-access-key'::text))));
${rule('objects', 'nabl_team_storage_all', 'all', `bucket_id = any (array['quotes'::text, 'documents'::text])`, `bucket_id = any (array['quotes'::text, 'documents'::text])`, 'authenticated', 'storage')}
${['documents', 'quotes'].map((b) => [
  rule('objects', `team_read_${b}`, 'select', `bucket_id = '${b}'`, null, 'authenticated', 'storage'),
  rule('objects', `team_upload_${b}`, 'insert', null, `bucket_id = '${b}'`, 'authenticated', 'storage'),
  rule('objects', `team_delete_${b}`, 'delete', `bucket_id = '${b}'`, null, 'authenticated', 'storage'),
].join('\n')).join('\n')}

-- Some rows: two clients, their records and files, and the team's leads.
insert into public.clients (id, business_name, access_key) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'Client A', '${KEY_A}'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'Client B', '${KEY_B}');
${CLIENT_TABLES.slice(1).map((t) => `insert into public.${t} (client_id, title) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'A''s ${t}'), ('bbbbbbbb-0000-4000-8000-000000000002', 'B''s ${t}');`).join('\n')}
${[...new Set(ONE_RULE.map((r) => r[0]))].map((t) => `insert into public.${t} (note) values ('one'), ('two'), ('three');`).join('\n')}
insert into storage.objects (bucket_id, name) values
  ('quotes', 'aaaaaaaa-0000-4000-8000-000000000001/quote.pdf'),
  ('documents', 'aaaaaaaa-0000-4000-8000-000000000001/plan.pdf'),
  ('documents', 'bbbbbbbb-0000-4000-8000-000000000002/plan.pdf'),
  ('avatars', 'someone/face.png');
`

const TEAM = readdirSync(MIGRATIONS).find((f) => /_team_only\.sql$/.test(f))
const apply = () => `\\i ${join(DIR, TEAM)}`
const ALL_RULES = CLIENT_TABLES.length * 4 + ONE_RULE.length + 7

try {
  if (!TEAM) throw new Error('the team-only migration is missing')
  if (AS_POSTGRES) {
    try { sh('id', ['postgres']) } catch { sh('useradd', ['-m', 'postgres']) }
    sh('chown', ['-R', 'postgres:postgres', DIR])
  }
  run(`${BIN}/initdb -D ${DATA} -U postgres --auth=trust`)
  run(`${BIN}/pg_ctl -D ${DATA} -o "-k ${DIR} -p ${PORT} -c listen_addresses=" -l ${join(DIR, 'log')} start`)
  for (let i = 0; i < 20; i++) { try { psql('select 1'); break } catch { sh('sleep', ['0.3']) } }
  copyFileSync(join(MIGRATIONS, TEAM), join(DIR, TEAM))
  if (AS_POSTGRES) sh('chown', ['postgres:postgres', join(DIR, TEAM)])

  section('Before: any signed-in account is let in')
  allows('the stand-ins for Supabase and the live rules', BOOTSTRAP)
  equals('an account that is not on the team reads every lead (the hole)', direct(`select count(*) from sales_leads`, { sub: OLLY }), 3)
  equals('and every client\'s files', direct(`select count(*) from storage.objects where bucket_id in ('quotes', 'documents')`, { sub: OLLY }), 3)

  section('Applying')
  allows(`${TEAM} applies`, apply())
  allows('and applies again over itself', apply())
  equals('every one of the live rules now asks is_team()', `select count(*) from pg_policies where schemaname in ('public', 'storage') and coalesce(qual, '') || coalesce(with_check, '') like '%is_team()%'`, ALL_RULES)
  equals('none of them twice', `select count(*) from pg_policies where coalesce(qual, '') like '%is_team()%is_team()%' or coalesce(with_check, '') like '%is_team()%is_team()%'`, 0)
  equals('a bucket rule keeps its own test as well', `select qual from pg_policies where policyname = 'team_read_quotes'`, `((bucket_id = 'quotes'::text) AND ( SELECT is_team() AS is_team))`)
  equals('the clients\' rules by key are left as they were', `select string_agg(qual, ' | ' order by policyname) from pg_policies where policyname like '%_select_by_key'`, '(id = current_client_id()) | (client_id = current_client_id()) | (client_id = current_client_id()) | (client_id = current_client_id()) | (client_id = current_client_id())')
  equals('the API runs the check before every request', `select string_agg(c, ',' order by c) from pg_roles r, unnest(r.rolconfig) c where r.rolname = 'authenticator'`, 'pgrst.db_pre_request=public.team_only_requests,statement_timeout=8s')

  section('The team')
  equals('reads the leads', asTeam(`select count(*) from sales_leads`), 3)
  allows('adds, changes and removes a lead', asTeam(`
    insert into sales_leads (note) values ('four');
    update sales_leads set note = 'FOUR' where note = 'four';
    delete from sales_leads where note = 'FOUR'`))
  equals('reads every client\'s records', asTeam(`select (select count(*) from clients) || ':' || (select count(*) from documents) || ':' || (select count(*) from quotes)`), '2:2:2')
  allows('adds a client and a document', asTeam(`
    insert into clients (business_name, access_key) values ('Client C', 'KEY-CCCC-CCCC');
    insert into documents (client_id, title) select id, 'C''s plan' from clients where business_name = 'Client C'`))
  allows('records consent, a send and a suppression', asTeam(`
    insert into marketing_consent (note) values ('yes'); insert into marketing_sends (note) values ('sent');
    insert into marketing_suppression (note) values ('stop')`))
  equals('reads the portal\'s sign-in attempts and key rotations', asTeam(`select (select count(*) from portal_login_attempts) + (select count(*) from access_key_rotations)`), 6)
  equals('gets the report from a function that checks nothing itself', asTeam(`select sales_report()`), 3)
  equals('a GET (read-only) request works too', asTeam(`select count(*) from sales_leads`, { readOnly: true }), 3)
  equals('reads the quotes and documents buckets through Storage', direct(`select count(*) from storage.objects`), 3)
  allows('uploads and deletes a file', direct(`
    insert into storage.objects (bucket_id, name) values ('documents', 'aaaaaaaa-0000-4000-8000-000000000001/new.pdf');
    delete from storage.objects where name = 'aaaaaaaa-0000-4000-8000-000000000001/new.pdf'`))
  refuses('but not into another bucket (the bucket test still holds)', direct(`insert into storage.objects (bucket_id, name) values ('avatars', 'x/y.png')`), /row-level security/)

  section('Signed in, not on the team')
  refuses('every API request is refused before it starts', asOlly(`select count(*) from sales_leads`), /This account is not on the n\.abl team\./)
  allows('with the code that the API sends back as 403', direct(`do $$ begin
      perform public.team_only_requests();
      raise exception 'it was let through';
    exception when insufficient_privilege then null; end $$`, { sub: OLLY }))
  refuses('so the function that checks nothing itself is out of reach', asOlly(`select sales_report()`), /not on the n\.abl team/)
  refuses('a read-only request too', asOlly(`select 1`, { readOnly: true }), /not on the n\.abl team/)
  equals('past the check (Storage, Realtime), the rules show no leads', direct(`select count(*) from sales_leads`, { sub: OLLY }), 0)
  equals('no clients or their records', direct(`select (select count(*) from clients) || ':' || (select count(*) from documents) || ':' || (select count(*) from meetings) || ':' || (select count(*) from projects) || ':' || (select count(*) from quotes)`, { sub: OLLY }), '0:0:0:0:0')
  equals('no consent, sends, suppression, sign-in attempts or portal requests', direct(`select (select count(*) from marketing_consent) + (select count(*) from marketing_sends) + (select count(*) from marketing_suppression) + (select count(*) from portal_login_attempts) + (select count(*) from access_key_rotations) + (select count(*) from portal_requests)`, { sub: OLLY }), 0)
  equals('no files in either bucket', direct(`select count(*) from storage.objects`, { sub: OLLY }), 0)
  refuses('adds no lead', direct(`insert into sales_leads (note) values ('mine')`, { sub: OLLY }), /row-level security/)
  refuses('nor a client', direct(`insert into clients (business_name) values ('Mine')`, { sub: OLLY }), /row-level security/)
  refuses('nor a suppression', direct(`insert into marketing_suppression (note) values ('x')`, { sub: OLLY }), /row-level security/)
  refuses('nor a file', direct(`insert into storage.objects (bucket_id, name) values ('documents', 'aaaaaaaa-0000-4000-8000-000000000001/mine.pdf')`, { sub: OLLY }), /row-level security/)
  equals('changes and deletes nothing', direct(`
    with u as (update sales_leads set note = 'changed' returning 1), d as (delete from documents returning 1), o as (delete from storage.objects returning 1)
    select (select count(*) from u) + (select count(*) from d) + (select count(*) from o)`, { sub: OLLY }), 0)
  equals('(everything is still there)', `select (select count(*) from sales_leads where note <> 'changed') || ':' || (select count(*) from documents) || ':' || (select count(*) from storage.objects)`, '3:3:4')
  refuses('cannot mark themselves as the team', direct(`update auth.users set raw_app_meta_data = '{"team": true}' where id = '${OLLY}'`, { sub: OLLY }), /permission denied/)
  refuses('a session with no account behind it is refused too', request(`select 1`, { sub: '44444444-4444-4444-8444-444444444444' }), /not on the n\.abl team/)

  section('Changes take effect on the next request')
  allows('(Olly is added to the team)', `update auth.users set raw_app_meta_data = '{"team": true, "provider": "email"}' where id = '${OLLY}'`)
  equals('their next request reads the leads', asOlly(`select count(*) from sales_leads`), 3)
  allows('(and taken off it)', `update auth.users set raw_app_meta_data = '{"provider": "email"}' where id = '${OLLY}'`)
  refuses('their next request is refused', asOlly(`select count(*) from sales_leads`), /not on the n\.abl team/)
  allows('(their own profile says team, which anyone can set for themselves)', `update auth.users set raw_user_meta_data = '{"team": true}' where id = '${OLLY}'`)
  refuses('counts for nothing', asOlly(`select 1`), /not on the n\.abl team/)
  allows('(team written as the word "true")', `update auth.users set raw_app_meta_data = '{"team": "true"}' where id = '${OLLY}'`)
  refuses('is not the team either (the same rule as the demo server)', asOlly(`select 1`), /not on the n\.abl team/)
  allows('(Alex is banned until tomorrow)', `update auth.users set banned_until = now() + interval '1 day' where id = '${ALEX}'`)
  refuses('a banned account is refused at once', asTeam(`select 1`), /not on the n\.abl team/)
  equals('and the rules show it nothing', direct(`select count(*) from sales_leads`), 0)
  allows('(the ban ends)', `update auth.users set banned_until = now() - interval '1 minute' where id = '${ALEX}'`)
  equals('back on the team', asTeam(`select count(*) from sales_leads`), 3)
  allows('(Alex\'s account is deleted)', `update auth.users set deleted_at = now() where id = '${ALEX}'`)
  refuses('a deleted account is refused', asTeam(`select 1`), /not on the n\.abl team/)
  allows('(restored)', `update auth.users set deleted_at = null where id = '${ALEX}'`)

  section('Without an account')
  equals('a visitor\'s request passes the check', request(`select 'passed'`, { role: 'anon', sub: null }), 'passed')
  equals('and reads no leads', request(`select count(*) from sales_leads`, { role: 'anon', sub: null }), 0)
  equals('a client reads their own record by key', request(`select string_agg(business_name, ',') from clients`, { role: 'anon', sub: null, key: KEY_A }), 'Client A')
  equals('and their own documents, quotes and meetings only', request(`select (select string_agg(title, ',') from documents) || ' | ' || (select string_agg(title, ',') from quotes) || ' | ' || (select string_agg(title, ',') from meetings)`, { role: 'anon', sub: null, key: KEY_A }), 'A\'s documents | A\'s quotes | A\'s meetings')
  equals('and their own files', direct(`select string_agg(name, ',' order by name) from storage.objects`, { role: 'anon', sub: null, key: KEY_A }), 'aaaaaaaa-0000-4000-8000-000000000001/plan.pdf,aaaaaaaa-0000-4000-8000-000000000001/quote.pdf')
  equals('a wrong key reads nothing', request(`select count(*) from clients`, { role: 'anon', sub: null, key: 'KEY-WRONG' }), 0)
  allows('the site still records visitors\' events', request(`insert into site_events (kind) values ('page')`, { role: 'anon', sub: null }))
  equals('the service role (the functions) passes the check and sees everything', request(`select count(*) from sales_leads`, { role: 'service_role', sub: null }), 3)
  equals('a visitor who asks is_team() hears false', request(`select public.is_team()::text`, { role: 'anon', sub: null }), 'false')
  allows('(the right to ask is taken away from visitors)', `revoke execute on function public.is_team() from anon`)
  equals('their requests still pass the check, which never asks for them', request(`select count(*) from clients`, { role: 'anon', sub: null, key: KEY_A }), 1)
  allows('(given back)', `grant execute on function public.is_team() to anon`)

  section('The migration refuses to leave a hole')
  allows('(a new table whose rule lets any signed-in account read it)', `
    create table public.extra (id int); alter table public.extra enable row level security;
    create policy "anyone signed in" on public.extra for select to authenticated using (true)`)
  refuses('applying again names it and stops', apply(), /Still open to any signed-in account: public\.extra "anyone signed in"/)
  equals('(and changed nothing)', `select qual from pg_policies where policyname = 'anyone signed in'`, 'true')
  allows('(the same rule, for every role)', `alter policy "anyone signed in" on public.extra to public`)
  refuses('is caught too', apply(), /public\.extra "anyone signed in"/)
  allows('(a rule that asks is_team() instead)', `alter policy "anyone signed in" on public.extra to authenticated using ((select public.is_team()))`)
  allows('applies cleanly', apply())
  allows('(another pre-request check is already set)', `alter role authenticator set pgrst.db_pre_request = 'public.rate_limit'`)
  refuses('it is not replaced silently', apply(), /already runs public\.rate_limit/)
  equals('(still the other check)', `select c from pg_roles r, unnest(r.rolconfig) c where r.rolname = 'authenticator' and c like 'pgrst.%'`, 'pgrst.db_pre_request=public.rate_limit')
  allows('(put back)', `alter role authenticator set pgrst.db_pre_request = 'public.team_only_requests'`)
  allows('the emergency undo in the header works', `alter role authenticator reset pgrst.db_pre_request; notify pgrst, 'reload config'`)
  equals('(the check is off; the rules stay team-only)', `select (select count(*) from pg_roles r, unnest(r.rolconfig) c where r.rolname = 'authenticator' and c like 'pgrst.%') || ':' || (select count(*) from pg_policies where coalesce(qual, '') || coalesce(with_check, '') like '%is_team()%')`, `0:${ALL_RULES + 1}`)
  allows('and applying again switches it back on', apply())
} catch (e) {
  bad('the check could not run', errText(e).slice(0, 400))
} finally {
  // KEEP=1 leaves the database running to look into a failure.
  if (process.env.KEEP) line(`\n  kept: ${BIN}/psql -h ${DIR} -p ${PORT} -U postgres`)
  else {
    try { run(`${BIN}/pg_ctl -D ${DATA} -m immediate stop`) } catch { /* already down */ }
    rmSync(DIR, { recursive: true, force: true })
  }
}

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
