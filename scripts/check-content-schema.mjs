#!/usr/bin/env node
/* ============================================================
   Content engine schema: behavioural check.

   Stands up a throwaway PostgreSQL, applies the content engine's
   migration and the generated brand seed, and then tries the things the
   schema is there to refuse: a piece changing state outside
   content_transition(), approval of an unchecked or blocked version,
   the engine approving its own work, a claim without evidence, a model
   row naming a key it should not, signed-out access, an account that is
   not on the team, and a later seed overwriting a person's edit.

   The team check (public.is_team()) comes from 202612152000_team_only,
   applied first as on the live project.

   The outreach ledger the content engine shares (outreach_model,
   outreach_model_usage and their functions) is recreated from the latest
   definitions in 202609140001, 202609140007, 202609150009, 202609160007
   and 202609282200: applying those migrations themselves would drag in
   most of the lead-gen schema.

   Needs PostgreSQL server binaries locally (initdb, pg_ctl, psql).
   Nothing here touches the live project.

   Usage: node scripts/check-content-schema.mjs
   ============================================================ */

import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync, existsSync, readdirSync, readFileSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MOVES } from '../supabase/functions/content-engine/lifecycle.mjs'
import { STYLES } from '../supabase/functions/content-engine/styles.mjs'
import { READABLE } from '../supabase/functions/content-engine/publish.mjs'
import { PLATFORM_IDS } from '../supabase/functions/content-engine/platforms.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const MIGRATIONS = join(ROOT, 'supabase', 'migrations')
const PORT = 55437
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
const DIR = mkdtempSync(join(tmpdir(), 'nabl-content-'))
const DATA = join(DIR, 'data')
const sh = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: 'pipe' })
const run = (cmdline) => (AS_POSTGRES ? sh('su', ['postgres', '-c', cmdline]) : sh('bash', ['-lc', cmdline]))

/* Every statement goes through a file: no shell quoting to get wrong, and
   a block of statements runs in one transaction, so a refusal anywhere in
   it leaves nothing behind. */
let n = 0
function psql(sql, { atomic = true } = {}) {
  const file = join(DIR, `q${++n}.sql`)
  writeFileSync(file, atomic ? `begin;\n${sql}\n;commit;\n` : sql)
  return run(`${BIN}/psql -h ${DIR} -p ${PORT} -U postgres -X -At -q -v ON_ERROR_STOP=1 -f ${file}`)
}
const errText = (e) => String(e.stderr || e.message).replace(/psql:[^:]*:\d+: /g, '').replace(/\s+/g, ' ').trim()

function refuses(name, sql, expect) {
  try {
    psql(sql)
    bad(name, 'it was allowed')
  } catch (e) {
    const msg = errText(e)
    if (expect && !expect.test(msg)) bad(name, msg.slice(0, 160))
    else ok(name)
  }
}
function allows(name, sql) {
  try { psql(sql); ok(name); return true } catch (e) { bad(name, errText(e).slice(0, 300)); return false }
}
const val = (sql) => psql(sql).trim().split('\n').filter(Boolean).at(-1) ?? ''
function equals(name, sql, expected) {
  try {
    const got = val(sql)
    if (got === String(expected)) ok(name)
    else bad(name, `got ${JSON.stringify(got)}, expected ${JSON.stringify(String(expected))}`)
  } catch (e) { bad(name, errText(e).slice(0, 200)) }
}

const ALEX = '11111111-1111-4111-8111-111111111111'
const SAM = '22222222-2222-4222-8222-222222222222'
const OLLY = '33333333-3333-4333-8333-333333333333'
const asPerson = (sql, who = ALEX) => `set local role authenticated;\nset local request.jwt.claim.sub = '${who}';\n${sql}`
const asSignedOut = (sql) => `set local role authenticated;\n${sql}`
const asAnon = (sql) => `set local role anon;\n${sql}`
const asEngine = (sql) => `set local role service_role;\n${sql}`

const BOOTSTRAP = `
create schema if not exists auth;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
create table if not exists auth.users (id uuid primary key default gen_random_uuid(), email text,
  raw_app_meta_data jsonb not null default '{}', deleted_at timestamptz, banned_until timestamptz);
-- Alex and Sam are on the team; Olly has an account and is not.
insert into auth.users (id, raw_app_meta_data) values
  ('11111111-1111-4111-8111-111111111111', '{"team": true}'),
  ('22222222-2222-4222-8222-222222222222', '{"team": true}'),
  ('33333333-3333-4333-8333-333333333333', '{}')
on conflict (id) do nothing;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema public, extensions to anon, authenticated, service_role;
-- As on Supabase: everything new in public is granted to all three roles,
-- so a migration that forgets a revoke leaves the access open here too.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

-- Vault, as far as the migration uses it.
create schema if not exists vault;
create table if not exists vault.secrets (id uuid primary key default gen_random_uuid(), name text unique, secret text, description text);
create or replace view vault.decrypted_secrets as select id, name, secret as decrypted_secret, description from vault.secrets;
create or replace function vault.create_secret(new_secret text, new_name text default null, new_description text default '')
returns uuid language sql as $$
  insert into vault.secrets (name, secret, description) values (new_name, new_secret, new_description) returning id $$;
create or replace function vault.update_secret(secret_id uuid, new_secret text default null, new_name text default null,
  new_description text default null, new_key_id uuid default null)
returns void language sql as $$
  update vault.secrets set secret = coalesce(new_secret, secret), name = coalesce(new_name, name),
         description = coalesce(new_description, description) where id = secret_id $$;

-- The outreach ledger, as the latest migrations leave it.
create table if not exists public.outreach_model (
  role text not null, model text not null, priority integer not null, rpd integer not null check (rpd > 0),
  gap_ms integer not null default 4000, temperature numeric, active boolean not null default true,
  note text not null default '', key_secret text not null default 'GEMINI_API_KEY' check (key_secret ~ '^GEMINI_[A-Z0-9_]*$'),
  primary key (role, model, key_secret));
create table if not exists public.outreach_model_usage (
  usage_day date not null, model text not null, used integer not null default 0, observed_rpd integer,
  exhausted boolean not null default false, first_call_at timestamptz, last_call_at timestamptz,
  key_secret text not null default 'GEMINI_API_KEY', minute_limited integer not null default 0, resting_until timestamptz,
  primary key (usage_day, model, key_secret));
create or replace function public.outreach_quota_day() returns date language sql stable
  set search_path to 'pg_catalog' as $$ select (now() at time zone 'America/Los_Angeles')::date $$;
create or replace function public.outreach_record_call(p_model text, p_rate_limited boolean default false,
  p_minute_limited boolean default false, p_key_secret text default 'GEMINI_API_KEY')
returns void language plpgsql security definer set search_path = public, pg_catalog as $fn$
begin
  insert into public.outreach_model_usage as u (usage_day, model, key_secret, used, first_call_at, last_call_at)
  values (public.outreach_quota_day(), p_model, p_key_secret, 1, now(), now())
  on conflict (usage_day, model, key_secret) do update set used = u.used + 1, last_call_at = now();
  if p_minute_limited then
    update public.outreach_model_usage set minute_limited = minute_limited + 1
     where usage_day = public.outreach_quota_day() and model = p_model and key_secret = p_key_secret;
  end if;
  if p_rate_limited then
    update public.outreach_model_usage set exhausted = true, observed_rpd = used
     where usage_day = public.outreach_quota_day() and model = p_model and key_secret = p_key_secret;
  end if;
end $fn$;
create or replace function public.outreach_model_rest(p_model text, p_key_secret text, p_seconds integer default 600)
returns void language sql security definer set search_path = public, pg_catalog as $$
  insert into public.outreach_model_usage as u (usage_day, model, key_secret, used, resting_until)
  values (public.outreach_quota_day(), p_model, p_key_secret, 0,
          now() + make_interval(secs => least(greatest(coalesce(p_seconds, 600), 30), 3600)))
  on conflict (usage_day, model, key_secret) do update set resting_until = excluded.resting_until $$;
revoke all on function public.outreach_record_call(text, boolean, boolean, text) from anon, authenticated, public;
revoke all on function public.outreach_model_rest(text, text, integer) from anon, authenticated, public;

-- Outreach's chains: the writer's letter and the editor on the main key,
-- and one letter model on the discovery key, which content must not copy.
insert into public.outreach_model (role, model, priority, rpd, gap_ms, key_secret) values
  ('letter', 'model-flash', 10, 250, 6000, 'GEMINI_API_KEY'),
  ('letter', 'model-flash-b', 20, 250, 6000, 'GEMINI_API_KEY'),
  ('editor', 'model-lite', 10, 1000, 4000, 'GEMINI_API_KEY'),
  ('letter', 'model-elsewhere', 30, 250, 6000, 'GEMINI_DISCOVERY_API_KEY'),
  ('scout', 'model-scout', 10, 1000, 4000, 'GEMINI_API_KEY')
on conflict do nothing;
`

const ENGINE = readdirSync(MIGRATIONS).find((f) => /_content_engine\.sql$/.test(f))
const TEAM = readdirSync(MIGRATIONS).find((f) => /_team_only\.sql$/.test(f))
const SEEDS = readdirSync(MIGRATIONS).filter((f) => /_content_brand_[0-9a-f]{8}\.sql$/.test(f)).sort()
const DIST = readdirSync(MIGRATIONS).find((f) => /_content_distribution\.sql$/.test(f))
const CONNECT = readdirSync(MIGRATIONS).find((f) => /_content_connect\.sql$/.test(f))
const ARTICLES = readdirSync(MIGRATIONS).find((f) => /_content_articles\.sql$/.test(f))
/* Other brands' seeds (Alex's own accounts) come last, after every check
   written for one brand. */
const BRAND_SEEDS = readdirSync(MIGRATIONS).filter((f) => /_content_brand_[a-z][a-z0-9-]*_[0-9a-f]{8}\.sql$/.test(f)).sort()
/* The engine's own Google project and drafts by themselves, applied last
   as on the live project. */
const OWN_KEY = readdirSync(MIGRATIONS).find((f) => /_content_own_key_auto_drafts\.sql$/.test(f))
const memory = JSON.parse(readFileSync(join(ROOT, 'business', '19-content', 'brand-memory.json'), 'utf8'))
const alexMemory = JSON.parse(readFileSync(join(ROOT, 'business', '19-content', 'brand-memory-alex.json'), 'utf8'))

try {
  if (AS_POSTGRES) {
    try { sh('id', ['postgres']) } catch { sh('useradd', ['-m', 'postgres']) }
    sh('chown', ['-R', 'postgres:postgres', DIR])
  }
  run(`${BIN}/initdb -D ${DATA} -U postgres --auth=trust`)
  run(`${BIN}/pg_ctl -D ${DATA} -o "-k ${DIR} -p ${PORT} -c listen_addresses=" -l ${join(DIR, 'log')} start`)
  for (let i = 0; i < 20; i++) { try { psql('select 1'); break } catch { sh('sleep', ['0.3']) } }

  section('Applying')
  allows('the stand-ins for Supabase and the outreach ledger', BOOTSTRAP)
  if (!ENGINE || !SEEDS.length || !TEAM || !DIST || !CONNECT || !ARTICLES || !BRAND_SEEDS.length || !OWN_KEY) throw new Error('the content migrations are missing')
  for (const f of [TEAM, ENGINE, ...SEEDS, DIST, CONNECT, ARTICLES, ...BRAND_SEEDS, OWN_KEY]) copyFileSync(join(MIGRATIONS, f), join(DIR, f))
  allows(`${TEAM} applies (the team check)`, `\\i ${join(DIR, TEAM)}`)
  allows(`${ENGINE} applies`, `\\i ${join(DIR, ENGINE)}`)
  for (const f of SEEDS) allows(`${f} applies`, `\\i ${join(DIR, f)}`)
  allows(`${DIST} applies`, `\\i ${join(DIR, DIST)}`)
  allows(`${CONNECT} applies`, `\\i ${join(DIR, CONNECT)}`)
  allows(`${ARTICLES} applies`, `\\i ${join(DIR, ARTICLES)}`)
  allows('they apply again over themselves (a replay changes nothing it should not)', [ENGINE, ...SEEDS, DIST, CONNECT, ARTICLES].map((f) => `\\i ${join(DIR, f)}`).join('\n'))

  section('Brand memory')
  equals('the brand is there', `select name from content_brand where slug = 'nabl'`, 'n.abl')
  equals('every fact from brand-memory.json is loaded', `select count(*) from content_brand_fact`, memory.facts.length)
  equals('every pillar is loaded, and their shares add up to one', `select count(*) || ':' || sum(target_share) from content_pillar`, `${memory.pillars.length}:1.000`)
  equals('facts are searchable', `select key from content_brand_fact where search @@ plainto_tsquery('english', 'invoices delivery notes') order by ts_rank(search, plainto_tsquery('english', 'invoices delivery notes')) desc limit 1`, memory.facts.find((f) => f.key === 'svc.document_ai') ? 'svc.document_ai' : '')
  refuses('a claim cannot be stored without evidence',
    `insert into content_brand_fact (brand_id, key, kind, title, body, attribution) select id, 'claim.test', 'claim', 'A claim', 'We doubled revenue.', array['HPE'] from content_brand`,
    /content_claim_has_evidence/)
  refuses('nor without saying whose result it is',
    `insert into content_brand_fact (brand_id, key, kind, title, body, evidence) select id, 'claim.test', 'claim', 'A claim', 'We doubled revenue.', 'a report' from content_brand`,
    /content_claim_has_evidence/)

  allows('a person edits a seeded fact', asPerson(`update content_brand_fact set body = 'Edited by Alex.' where key = 'pos.headline'`))
  equals('their edit is remembered and the fact stays seeded', `select (edited_at is not null) || ':' || edited_by || ':' || seeded from content_brand_fact where key = 'pos.headline'`, `true:${ALEX}:true`)
  allows('the seed is applied again', SEEDS.map((f) => `\\i ${join(DIR, f)}`).join('\n'))
  equals('a later seed leaves the edited fact alone', `select body from content_brand_fact where key = 'pos.headline'`, 'Edited by Alex.')
  allows('a person retires a seeded fact', asPerson(`update content_brand_fact set status = 'retired' where key = 'pos.headline'`))
  psql(asPerson(`delete from content_brand_fact where key = 'pos.headline'`))
  equals('but cannot delete it (the next seed would bring it back)', `select count(*) from content_brand_fact where key = 'pos.headline'`, 1)
  allows('a person adds a fact of their own and deletes it', asPerson(`
    insert into content_brand_fact (brand_id, key, kind, title, body) select id, 'tone.mine', 'tone', 'Short', 'Short sentences.' from content_brand;
    delete from content_brand_fact where key = 'tone.mine'`))
  equals('their own fact is gone', `select count(*) from content_brand_fact where key = 'tone.mine'`, 0)
  allows('a fact a person adds is never marked as seeded', asPerson(`
    insert into content_brand_fact (brand_id, key, kind, title, body, seeded) select id, 'tone.sam', 'tone', 'Plain', 'Plain words.', true from content_brand`, SAM))
  equals('(checked)', `select seeded::text from content_brand_fact where key = 'tone.sam'`, 'false')

  section('Models and keys')
  equals('the chains are copied from outreach\'s letter and editor, on the main key only',
    `select string_agg(role || '/' || model, ',' order by role, priority) from content_model`,
    'messaging/model-flash,messaging/model-flash-b,quality/model-lite,research/model-flash,research/model-flash-b,strategy/model-flash,strategy/model-flash-b')
  refuses('a Gemini row cannot use the second project\'s key',
    asPerson(`insert into content_model (role, provider, model, key_secret) values ('messaging', 'gemini', 'model-x', 'GEMINI_DISCOVERY_API_KEY')`), /content_model_key_matches_provider/)
  refuses('a row cannot name the service key',
    asPerson(`insert into content_model (role, provider, model, key_secret) values ('messaging', 'openai', 'model-x', 'SUPABASE_SERVICE_ROLE_KEY')`), /content_model_key_matches_provider/)
  refuses('nor another provider\'s key',
    asPerson(`insert into content_model (role, provider, model, key_secret) values ('messaging', 'anthropic', 'model-x', 'GEMINI_API_KEY')`), /content_model_key_matches_provider/)
  allows('the team adds a paid model, off until a cap is set',
    asPerson(`insert into content_model (role, provider, model, key_secret, priority, rpd, price_in, price_out, billed) values ('messaging', 'anthropic', 'model-paid', 'ANTHROPIC_API_KEY', 50, 1000, 1, 5, true)`))
  refuses('the reserve for outreach stays between 0 and 0.9', asPerson(`update content_setting set value = '0.95' where key = 'outreach_reserve'`), /between 0 and 0.9/)
  refuses('the monthly cap stays at $500 or less', asPerson(`update content_setting set value = '600' where key = 'paid_monthly_cap_usd'`), /from 0 to 500/)
  refuses('the team cannot add settings the engine does not know', asPerson(`insert into content_setting (key, value) values ('anything', '1')`), /permission denied/)

  section('Signed out')
  refuses('anonymous visitors read nothing', asAnon(`select count(*) from content_item`), /permission denied/)
  refuses('not even the brand memory', asAnon(`select count(*) from content_brand_fact`), /permission denied/)
  refuses('nor call a person\'s actions', asAnon(`select content_develop(gen_random_uuid())`), /permission denied/)
  refuses('nor the engine\'s', asAnon(`select content_claim_tasks(1, null)`), /permission denied/)
  refuses('nor the cron secret', asAnon(`select content_cron_secret()`), /permission denied/)
  refuses('nor the helpers', asAnon(`select content_actor()`), /permission denied/)


  section('A person and a piece')
  allows('a person adds an idea', asPerson(`
    insert into content_item (brand_id, title, angle, format, platforms, source_urls)
    select id, 'Follow-ups that slip on a Friday', 'The follow-up is lost between the call and the CRM.', 'post', '{linkedin,instagram}', '{https://example.org/survey}' from content_brand`))
  const ITEM = val(`select id from content_item where title = 'Follow-ups that slip on a Friday'`)
  equals('it starts as an idea, with a code and its author', `select state || ':' || code || ':' || created_by from content_item where id = '${ITEM}'`, `idea:c0001:${ALEX}`)
  refuses('a new piece cannot start further along', asPerson(`insert into content_item (brand_id, title, state) select id, 'Skipping ahead', 'approved' from content_brand`), /permission denied/)
  refuses('a person cannot set the state directly', asPerson(`update content_item set state = 'approved' where id = '${ITEM}'`), /permission denied/)
  refuses('nor write the brief', asPerson(`update content_item set brief = '{}' where id = '${ITEM}'`), /permission denied/)
  refuses('a source must be a web address', asPerson(`update content_item set source_urls = '{javascript:alert(1)}' where id = '${ITEM}'`), /check constraint/)
  allows('a person edits what the idea is', asPerson(`update content_item set title = 'Follow-ups that slip on Friday afternoons' where id = '${ITEM}'`))
  refuses('nor can the engine move a piece by writing its state', asEngine(`update content_item set state = 'research' where id = '${ITEM}'`), /only through content_transition/)
  refuses('a person cannot call content_transition() themselves', asPerson(`select content_transition('${ITEM}', 'research')`), /permission denied/)
  refuses('a person\'s actions need a signed-in person', asSignedOut(`select content_develop('${ITEM}')`), /Sign in first/)
  refuses('the engine cannot develop an idea: a person picks', asEngine(`select content_develop('${ITEM}')`), /Sign in first/)
  allows('a person develops the idea', asPerson(`select content_develop('${ITEM}')`))
  equals('it moves to research with one step queued', `select i.state || ':' || string_agg(t.kind || '/' || t.status, ',') from content_item i join content_task t on t.item_id = i.id where i.id = '${ITEM}' group by i.state`, 'research:research/queued')
  refuses('the format is fixed once it is being made', asPerson(`update content_item set format = 'carousel' where id = '${ITEM}'`), /while it is still an idea/)
  refuses('a person cannot add a step to the queue', asPerson(`insert into content_task (item_id, kind) values ('${ITEM}', 'draft')`), /permission denied/)
  refuses('nor write a version', asPerson(`insert into content_version (item_id, brand_id, platform, text, author) select '${ITEM}', brand_id, 'linkedin', 'x', 'person' from content_item where id = '${ITEM}'`), /permission denied/)
  equals('the move is in the audit with who made it', `select actor || ':' || from_state || '>' || to_state from content_audit where item_id = '${ITEM}' order by id desc limit 1`, `person:${ALEX}:idea>research`)

  section('The engine\'s queue')
  equals('the engine claims the step', asEngine(`select kind || ':' || status || ':' || attempts from content_claim_tasks(2, null)`), 'research:running:1')
  equals('nothing else is due', asEngine(`select count(*) from content_claim_tasks(2, null)`), 0)
  allows('queueing twice keeps one waiting step', asEngine(`select content_queue('${ITEM}', 'brief'); select content_queue('${ITEM}', 'brief')`))
  equals('(one queued, the other dropped)', `select string_agg(status, ',' order by created_at) from content_task where item_id = '${ITEM}' and kind = 'brief'`, 'dropped,queued')
  equals('a second step for the piece waits while one runs', asEngine(`select count(*) from content_claim_tasks(5, null)`), 0)
  const RESEARCH = val(`select id from content_task where item_id = '${ITEM}' and kind = 'research'`)
  allows('a busy step gives way to the newer one waiting', asEngine(`select content_finish_task('${RESEARCH}', 'busy', 'every model is busy')`))
  equals('(dropped, not queued twice)', `select status from content_task where id = '${RESEARCH}'`, 'dropped')
  allows('the engine moves the piece through the making steps', asEngine(`
    select content_transition('${ITEM}', 'brief', 'researched', 'agent:research');
    select content_transition('${ITEM}', 'draft', 'briefed', 'agent:brief');
    select content_transition('${ITEM}', 'generation', 'drafted', 'agent:draft');
    select content_transition('${ITEM}', 'quality_check', 'adapted', 'agent:adapt');
    select content_transition('${ITEM}', 'awaiting_approval', 'checks passed', 'agent:check')`))
  refuses('a move that is not allowed is refused', asEngine(`select content_transition('${ITEM}', 'published')`), /cannot go from awaiting_approval to published/)
  refuses('the engine cannot approve its own work', asEngine(`select content_transition('${ITEM}', 'approved', 'looks fine', 'agent:check')`), /Only a person approves/)
  refuses('nor through the approval function', asEngine(`select content_approve('${ITEM}')`), /Sign in first/)

  section('The approval gate')
  refuses('there is nothing to approve without versions', asPerson(`select content_approve('${ITEM}')`), /nothing to approve/)
  allows('the engine writes a master and two platform versions, unchecked', asEngine(`
    insert into content_version (item_id, brand_id, platform, text, author)
    select id, brand_id, p, 'Most follow-ups slip between the call and the CRM.', 'agent:draft'
      from content_item, unnest(array['master', 'linkedin', 'instagram']) as p where id = '${ITEM}'`))
  refuses('an unchecked version cannot be approved', asPerson(`select content_approve('${ITEM}')`), /unchecked or has a blocking finding/)
  refuses('a person cannot add versions through the engine\'s function', asPerson(`select content_add_versions('${ITEM}', '[]')`), /permission denied/)
  equals('the engine\'s new version replaces the current one for its platform', asEngine(`
    select count(*) from content_add_versions('${ITEM}', '[{"platform":"instagram","text":"A sharper hook.","hashtags":["crm","sales"],"author":"agent:revise","structure":null}]');
    select string_agg(author || ':' || is_current || ':' || coalesce(array_length(hashtags, 1), 0)::text, ',' order by created_at, author) from content_version where item_id = '${ITEM}' and platform = 'instagram'`),
    'agent:draft:false:0,agent:revise:true:2')
  refuses('a version the database would refuse leaves the current one in place', asEngine(`
    select content_add_versions('${ITEM}', '[{"platform":"instagram","text":"Fine."},{"platform":"myspace","text":"No."}]')`), /check constraint/)
  equals('(still exactly one current Instagram version, the revised one)', `select count(*) || ':' || min(author) from content_version where item_id = '${ITEM}' and platform = 'instagram' and is_current`, '1:agent:revise')
  allows('the checks run and find an invented result on Instagram', asEngine(`
    update content_version set checked_at = now(), issues = '[]' where item_id = '${ITEM}';
    update content_version set issues = '[{"severity":"block","code":"invented_proof","message":"No such client result"}]' where item_id = '${ITEM}' and platform = 'instagram'`))
  refuses('a blocking finding stops the approval', asPerson(`select content_approve('${ITEM}')`), /blocking finding/)
  allows('a block on the master of a post does not (the master is not what goes out)', asEngine(`
    update content_version set issues = '[]' where item_id = '${ITEM}' and platform = 'instagram';
    update content_version set issues = '[{"severity":"block","code":"x","message":"x"}]' where item_id = '${ITEM}' and platform = 'master'`))
  refuses('a person cannot clear a finding themselves', asPerson(`update content_version set issues = '[]' where item_id = '${ITEM}'`), /permission denied/)
  allows('a person approves it', asPerson(`select content_approve('${ITEM}', 'Good to go.')`))
  equals('it is approved, with the versions that were approved recorded', `select i.state || ':' || cardinality(a.version_ids) || ':' || a.decided_by from content_item i join content_approval a on a.item_id = i.id where i.id = '${ITEM}'`, `approved:3:${ALEX}`)

  section('Edits, scheduling and publishing')
  const LI = val(`select id from content_version where item_id = '${ITEM}' and platform = 'linkedin' and is_current`)
  allows('a person edits the approved LinkedIn version', asPerson(`select content_edit_version('${LI}', 'Most follow-ups slip on a Friday afternoon.')`))
  equals('the edit is a new version by them, and the old one is kept', `select string_agg(author || ':' || is_current, ',' order by created_at) from content_version where item_id = '${ITEM}' and platform = 'linkedin'`, 'agent:draft:false,person:true')
  equals('the piece goes back to be checked, as the person asked', `select i.state || ':' || t.kind || ':' || (t.requested_by = '${ALEX}') from content_item i join content_task t on t.item_id = i.id and t.status = 'queued' where i.id = '${ITEM}'`, 'quality_check:check:true')
  refuses('the replaced version cannot be edited', asPerson(`select content_edit_version('${LI}', 'Again.')`), /has been replaced/)
  refuses('the new version cannot be approved until it is checked', asPerson(`select content_approve('${ITEM}')`), /Only a piece waiting for approval/)
  allows('the engine checks it and hands it back', asEngine(`
    update content_version set checked_at = now(), issues = '[]' where item_id = '${ITEM}' and is_current and checked_at is null;
    update content_task set status = 'done' where item_id = '${ITEM}' and status = 'queued';
    select content_transition('${ITEM}', 'awaiting_approval', 'your edit was checked', 'agent:check')`))
  allows('and the person approves it again', asPerson(`select content_approve('${ITEM}')`))
  refuses('a time in the past cannot be scheduled', asPerson(`select content_schedule('${ITEM}', now() - interval '1 hour')`), /in the future/)
  refuses('the engine cannot schedule', asEngine(`select content_transition('${ITEM}', 'scheduled')`), /Only a person/)
  allows('a person schedules it', asPerson(`select content_schedule('${ITEM}', now() + interval '2 days')`))
  allows('and moves it to another time', asPerson(`select content_schedule('${ITEM}', now() + interval '3 days')`))
  equals('it is scheduled for the new time, and the change is in the audit', `select state || ':' || (scheduled_for > now() + interval '2 days 23 hours') || ':' || (select count(*) from content_audit where item_id = '${ITEM}' and action = 'rescheduled') from content_item where id = '${ITEM}'`, 'scheduled:true:1')
  const LI2 = val(`select id from content_version where item_id = '${ITEM}' and platform = 'linkedin' and is_current`)
  allows('editing a scheduled piece takes it off the schedule', asPerson(`select content_edit_version('${LI2}', 'Most follow-ups slip on Friday afternoons.')`))
  equals('(back to be checked, no time set)', `select state || ':' || (scheduled_for is null) from content_item where id = '${ITEM}'`, 'quality_check:true')
  allows('checked, approved and scheduled again', asEngine(`
    update content_version set checked_at = now(), issues = '[]' where item_id = '${ITEM}' and is_current and checked_at is null;
    update content_task set status = 'done' where item_id = '${ITEM}' and status = 'queued';
    select content_transition('${ITEM}', 'awaiting_approval', 'checked', 'agent:check')`))
  allows('(approved by the person)', asPerson(`select content_approve('${ITEM}'); select content_schedule('${ITEM}', now() + interval '1 day')`))
  allows('a person takes it off the schedule', asPerson(`select content_unschedule('${ITEM}')`))
  refuses('a published link must be https', asPerson(`select content_mark_published('${ITEM}', 'http://www.linkedin.com/feed/update/1')`), /link to the published post/)
  allows('a person records where it was published', asPerson(`select content_mark_published('${ITEM}', 'https://www.linkedin.com/feed/update/1')`))
  equals('it is published with its link', `select state || ':' || published_url from content_item where id = '${ITEM}'`, 'published:https://www.linkedin.com/feed/update/1')

  section('Changes, rejection and failure')
  allows('a second idea is developed and made', asPerson(`
    insert into content_item (brand_id, title, format, platforms) select id, 'Three numbers to check on a Monday', 'carousel', '{linkedin}' from content_brand;
    select content_develop(id) from content_item where title = 'Three numbers to check on a Monday'`))
  const TWO = val(`select id from content_item where title = 'Three numbers to check on a Monday'`)
  allows('(the engine takes it to waiting for you, with a blocked slide deck)', asEngine(`
    update content_task set status = 'done' where item_id = '${TWO}';
    select content_transition('${TWO}', 'brief'); select content_transition('${TWO}', 'draft');
    select content_transition('${TWO}', 'generation'); select content_transition('${TWO}', 'quality_check');
    select content_transition('${TWO}', 'awaiting_approval');
    insert into content_version (item_id, brand_id, platform, text, author, checked_at, issues)
    select id, brand_id, p, 'Slides', 'agent:draft', now(), case when p = 'master' then '[{"severity":"block"}]'::jsonb else '[]'::jsonb end
      from content_item, unnest(array['master', 'linkedin']) as p where id = '${TWO}'`))
  refuses('a carousel\'s slides go out, so a block on them stops the approval', asPerson(`select content_approve('${TWO}')`), /blocking finding/)
  refuses('asking for changes needs a note', asPerson(`select content_request_changes('${TWO}', ' ')`), /Say what to change/)
  allows('a person asks for changes', asPerson(`select content_request_changes('${TWO}', 'Make the second slide about invoices.')`))
  equals('it goes back to draft with their note queued for the writer', `select i.state || ':' || t.kind || ':' || t.note from content_item i join content_task t on t.item_id = i.id and t.status = 'queued' where i.id = '${TWO}'`, 'draft:revise:Make the second slide about invoices.')
  equals('a task that fails three times stops the piece, with the reason', asEngine(`
    select content_claim_tasks(1, '${TWO}');
    select content_finish_task(id, 'retry', 'bad answer') from content_task where item_id = '${TWO}' and status = 'running';
    update content_task set run_after = now() where item_id = '${TWO}' and status = 'queued';
    select content_claim_tasks(1, '${TWO}');
    select content_finish_task(id, 'retry', 'bad answer') from content_task where item_id = '${TWO}' and status = 'running';
    update content_task set run_after = now() where item_id = '${TWO}' and status = 'queued';
    select content_claim_tasks(1, '${TWO}');
    select content_finish_task(id, 'retry', 'still a bad answer') from content_task where item_id = '${TWO}' and status = 'running';
    select state || ':' || failed_step || ':' || failure from content_item where id = '${TWO}'`), 'failed:draft:still a bad answer')
  equals('a busy model does not count as an attempt', asEngine(`
    select content_queue('${TWO}', 'revise'); update content_task set run_after = now() where item_id = '${TWO}' and status = 'queued';
    select content_claim_tasks(1, '${TWO}');
    select content_finish_task(id, 'busy', 'all busy', 60) from content_task where item_id = '${TWO}' and status = 'running';
    select attempts || ':' || status || ':' || (run_after > now()) from content_task where item_id = '${TWO}' and kind = 'revise' and status = 'queued'`), '0:queued:true')
  refuses('only a stopped piece can be tried again', asPerson(`select content_retry('${ITEM}')`), /Only a stopped piece/)
  allows('a person tries the stopped piece again', asPerson(`select content_retry('${TWO}')`))
  equals('it resumes at the step that stopped', `select i.state || ':' || t.kind from content_item i join content_task t on t.item_id = i.id and t.status = 'queued' where i.id = '${TWO}'`, 'draft:draft')
  allows('a step left running for ten minutes is taken up again', asEngine(`
    select content_claim_tasks(1, '${TWO}');
    update content_task set claimed_at = now() - interval '11 minutes' where item_id = '${TWO}' and status = 'running'`))
  equals('(claimed again, its attempt counted)', asEngine(`select kind || ':' || attempts from content_claim_tasks(1, '${TWO}')`), 'draft:2')
  allows('a person rejects a piece', asPerson(`
    insert into content_item (brand_id, title) select id, 'A piece nobody wants' from content_brand;
    select content_reject(id, 'Not for us.') from content_item where title = 'A piece nobody wants'`))
  equals('it is rejected, with the decision recorded', `select i.state || ':' || a.decision || ':' || a.note from content_item i join content_approval a on a.item_id = i.id where i.title = 'A piece nobody wants'`, 'rejected:rejected:Not for us.')
  allows('and brings it back as an idea', asPerson(`select content_restore(id) from content_item where title = 'A piece nobody wants'`))
  allows('and archives it', asPerson(`select content_archive(id) from content_item where title = 'A piece nobody wants'`))

  section('Allowances and cost')
  const budget = (provider, model, key = 'GEMINI_API_KEY') => asEngine(`select content_model_budget('${provider}', '${model}', '${key}')->>'left'`)
  equals('a shared Gemini model leaves outreach its reserve (250 a day, 40% kept)', budget('gemini', 'model-flash'), 150)
  allows('(outreach has made 149 calls today)', `insert into outreach_model_usage (usage_day, model, key_secret, used) values (outreach_quota_day(), 'model-flash', 'GEMINI_API_KEY', 149)`)
  equals('one call is left for content', budget('gemini', 'model-flash'), 1)
  allows('content makes it, through its own ledger', asEngine(`select content_record_call('gemini', 'model-flash', 'GEMINI_API_KEY', false, false, 1200, 300, 0, 0.0021)`))
  equals('both ledgers counted the call', `select (select used from outreach_model_usage where model = 'model-flash') || ':' || (select used || ':' || tokens_in || ':' || list_cost_usd from content_model_usage where model = 'model-flash')`, '150:1:1200:0.002100')
  equals('the rest of the day is kept for outreach', asEngine(`select content_model_budget('gemini', 'model-flash', 'GEMINI_API_KEY')->>'reason'`), 'the rest of today is kept for outreach')
  allows('(the team lowers the reserve to a fifth)', asPerson(`update content_setting set value = '0.2' where key = 'outreach_reserve'`))
  equals('and content may use more of the day', budget('gemini', 'model-flash'), 50)
  allows('a refusal from Google ends the day for both', asEngine(`select content_record_call('gemini', 'model-flash', 'GEMINI_API_KEY', true)`))
  equals('(the shared ledger learned the real ceiling)', `select exhausted || ':' || observed_rpd from outreach_model_usage where model = 'model-flash'`, 'true:151')
  equals('content stops too', budget('gemini', 'model-flash'), 0)
  allows('a model that is down rests', asEngine(`select content_model_rest('gemini', 'model-flash-b', 'GEMINI_API_KEY', 600)`))
  equals('and is skipped until then', asEngine(`select (content_model_budget('gemini', 'model-flash-b', 'GEMINI_API_KEY') ? 'resting_until')::text`), 'true')
  equals('a model the registry does not list has no allowance', budget('gemini', 'model-scout'), 0)
  equals('a paid model is off while the monthly cap is 0', asEngine(`select content_model_budget('anthropic', 'model-paid', 'ANTHROPIC_API_KEY')->>'reason'`), 'paid models are off (no monthly cap set)')
  allows('(the team sets a $5 cap)', asPerson(`update content_setting set value = '5' where key = 'paid_monthly_cap_usd'`))
  equals('then it may be used', budget('anthropic', 'model-paid', 'ANTHROPIC_API_KEY'), 1000)
  allows('(calls cost $5 this month)', asEngine(`select content_record_call('anthropic', 'model-paid', 'ANTHROPIC_API_KEY', false, false, 100000, 20000, 5, 5)`))
  equals('and it stops at the cap', asEngine(`select content_model_budget('anthropic', 'model-paid', 'ANTHROPIC_API_KEY')->>'reason'`), 'this month\'s spending cap is reached')
  refuses('a person cannot record calls or spend', asPerson(`select content_record_call('gemini', 'model-flash', 'GEMINI_API_KEY')`), /permission denied/)
  refuses('nor read an allowance through the engine\'s function', asPerson(`select content_model_budget('gemini', 'model-flash', 'GEMINI_API_KEY')`), /permission denied/)
  refuses('a person cannot write the usage ledger', asPerson(`update content_model_usage set cost_usd = 0`), /permission denied/)

  section('The scheduled run')
  equals('a secret for the scheduled run was made in Vault', `select count(*) from vault.secrets where name = 'content_cron_secret'`, 1)
  const SECRET = val(`select secret from vault.secrets where name = 'content_cron_secret'`)
  equals('the engine accepts it', asEngine(`select content_verify_cron_secret('${SECRET}')::text`), 'true')
  equals('and nothing else', asEngine(`select content_verify_cron_secret('not-it')::text`), 'false')
  refuses('a person cannot read it', asPerson(`select content_cron_secret()`), /permission denied/)

  section('The moves')
  const js = Object.entries(MOVES).flatMap(([from, tos]) => tos.map((to) => `${from}>${to}`)).sort().join(',')
  equals('the database allows exactly the moves lifecycle.mjs does', `select string_agg(from_state || '>' || to_state, ',' order by (from_state || '>' || to_state) collate "C") from content_move`, js.split(',').sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)).join(','))
  equals('the team reads every content table', asPerson(`select (count(*) > 0)::text from (
    select 1 from content_brand union all select 1 from content_pillar union all select 1 from content_item union all
    select 1 from content_version union all select 1 from content_task union all select 1 from content_audit union all
    select 1 from content_approval union all select 1 from content_model union all select 1 from content_model_usage union all
    select 1 from content_setting union all select 1 from content_source union all select 1 from content_agent_run union all
    select 1 from content_move union all select 1 from content_campaign union all select 1 from content_brand_fact) x`), 'true')
  section('Styles and platforms')
  equals('the database has exactly the styles styles.mjs does, with the same formats',
    `select string_agg(id || ':' || array_to_string(formats, '/'), ',' order by sort) from content_style`,
    STYLES.map((x) => `${x.id}:${x.formats.join('/')}`).join(','))
  equals('ideas may now be planned for every platform, Bluesky included', `select value::text from content_setting where key = 'platforms'`,
    '["linkedin", "linkedin_page", "facebook", "threads", "x", "bluesky", "instagram", "tiktok", "youtube"]')
  allows('a person adds a styled idea for Bluesky and X', asPerson(`
    insert into content_item (brand_id, title, format, platforms, style)
    select id, 'Five tools a small team already pays for', 'post', '{linkedin,x,bluesky}', 'checklist' from content_brand`))
  const P3 = val(`select id from content_item where title = 'Five tools a small team already pays for'`)
  refuses('a style must be one of the list', asPerson(`update content_item set style = 'clickbait' where id = '${P3}'`), /foreign key/)
  refuses('a platform must be one of the list', asPerson(`update content_item set platforms = '{myspace}' where id = '${P3}'`), /check constraint/)
  allows('the style can change while it is an idea', asPerson(`update content_item set style = 'how_to' where id = '${P3}'`))
  allows('(developed)', asPerson(`select content_develop('${P3}')`))
  refuses('but not once it is being made: the test stays fair', asPerson(`update content_item set style = 'myth' where id = '${P3}'`), /while it is still an idea/)
  allows('the team takes a style out of the test', asPerson(`update content_style set active = false where id = 'relatable'`))
  refuses('but cannot rewrite its guide', asPerson(`update content_style set guide = 'Anything goes.' where id = 'myth'`), /permission denied/)
  allows('(and puts it back)', asPerson(`update content_style set active = true where id = 'relatable'`))
  // The connect migration comes after it, as on the live project, so its
  // versions of the token functions stay the ones in force.
  allows('a replay of the styles leaves the team\'s choice alone', `update content_style set active = false where id = 'faq'; \\i ${join(DIR, DIST)}\n\\i ${join(DIR, CONNECT)}\n\\i ${join(DIR, ARTICLES)}`)
  equals('(still out)', `select active::text from content_style where id = 'faq'`, 'false')
  refuses('the test\'s settings are checked', asPerson(`update content_setting set value = '{"per_cell": 50, "scripts": 1, "platforms": []}' where key = 'experiment'`), /per_cell/)
  refuses('and links only ever point at our own site', asPerson(`update content_setting set value = '"https://evil.example/"' where key = 'link_target'`), /nabl\.agency/)

  /* A piece made, checked and approved, as the engine and a person would. */
  const approved = (name, id, platforms) => {
    try {
      psql(asEngine(`
      update content_task set status = 'done' where item_id = '${id}' and status in ('queued', 'running');
      select content_transition('${id}', 'brief'); select content_transition('${id}', 'draft');
      select content_transition('${id}', 'generation'); select content_transition('${id}', 'quality_check');
      select content_transition('${id}', 'awaiting_approval');
      insert into content_version (item_id, brand_id, platform, text, title, hashtags, author, checked_at, issues)
      select id, brand_id, p, 'Text for ' || p, case when p = 'x' then 'X title' end, '{smallbusiness}', 'agent:draft', now(), '[]'::jsonb
        from content_item, unnest(array['master', ${platforms.map((x) => `'${x}'`).join(', ')}]) as p where id = '${id}'`))
      psql(asPerson(`select content_approve('${id}')`))
      ok(name)
    } catch (e) { bad(name, errText(e).slice(0, 300)) }
  }
  // As the database owner: only the clock moves, nobody decides anything.
  const due = (id) => `reset role;\nupdate content_item set scheduled_for = now() - interval '1 minute' where id = '${id}'`

  section('Accounts and tokens')
  const BR = val(`select id from content_brand where slug = 'nabl'`)
  allows('a person adds our LinkedIn, posted to directly', asPerson(`
    insert into content_account (brand_id, platform, label, handle, route, external_id)
    values ('${BR}', 'linkedin', 'Alex on LinkedIn', 'alex', 'direct', 'urn:li:person:abc')`))
  const LIA = val(`select id from content_account where platform = 'linkedin'`)
  equals('it is not connected until it has a token', `select status from content_account where id = '${LIA}'`, 'not_connected')
  refuses('a person cannot mark it connected themselves', asPerson(`update content_account set status = 'connected' where id = '${LIA}'`), /permission denied/)
  refuses('nor point it at a token', asPerson(`update content_account set token_secret = gen_random_uuid() where id = '${LIA}'`), /permission denied/)
  refuses('a token with spaces in it is refused', asPerson(`select content_account_set_token('${LIA}', 'not a token at all')`), /does not look like a token/)
  refuses('as is one that has already expired', asPerson(`select content_account_set_token('${LIA}', 'tok-123456789', now() - interval '1 day')`), /already expired/)
  allows('a person hands over a token', asPerson(`select content_account_set_token('${LIA}', 'tok-LINKEDIN-123456789', now() + interval '60 days')`))
  equals('it is connected, and the token is in Vault, not in the table',
    `select a.status || ':' || (a.token_secret is not null) || ':' || (row_to_json(a)::text like '%tok-LINKEDIN%') || ':' || (select count(*) from vault.secrets where secret = 'tok-LINKEDIN-123456789') from content_account a where id = '${LIA}'`,
    'connected:true:false:1')
  refuses('a person cannot read it back', asPerson(`select content_account_token('${LIA}')`), /permission denied/)
  refuses('nor read Vault', asPerson(`select count(*) from vault.decrypted_secrets`), /permission denied/)
  equals('the engine can', asEngine(`select content_account_token('${LIA}')`), 'tok-LINKEDIN-123456789')
  allows('a new token replaces the old one in place', asPerson(`select content_account_set_token('${LIA}', 'tok-LINKEDIN-renewed-1')`))
  equals('(still one secret)', `select count(*) from vault.secrets where name = 'content_account_${LIA}'`, 1)
  equals('(holding the new value)', asEngine(`select content_account_token('${LIA}')`), 'tok-LINKEDIN-renewed-1')
  refuses('an account posted to by hand takes no token', asPerson(`
    insert into content_account (brand_id, platform, label, route) values ('${BR}', 'facebook', 'Our page', 'by_hand');
    select content_account_set_token(id, 'tok-123456789') from content_account where platform = 'facebook'`), /Only an account posted to directly/)
  allows('a person adds X through Buffer, with its channel id', asPerson(`
    insert into content_account (brand_id, platform, label, route, external_id) values ('${BR}', 'x', 'n.abl on X', 'buffer', 'buf-channel-1')`))
  equals('it counts as connected (the Buffer key is a function secret)', `select status from content_account where platform = 'x'`, 'connected')
  refuses('a second active account for the same platform is refused', asPerson(`
    insert into content_account (brand_id, platform, label, route, external_id) values ('${BR}', 'x', 'Another X', 'buffer', 'buf-channel-2')`), /content_account_one_active/)
  refuses('a person cannot delete an account', asPerson(`delete from content_account where platform = 'x' returning id`), /permission denied/)
  refuses('nor report on its health', asPerson(`select content_account_result('${LIA}', true)`), /permission denied/)

  section('Posting')
  approved('(the piece for LinkedIn, X and Bluesky is made and approved)', P3, ['linkedin', 'x', 'bluesky'])
  allows('a person schedules it', asPerson(`select content_schedule('${P3}', now() + interval '1 hour')`))
  equals('nothing is posted before its time', asEngine(`select count(*) from content_due_posts(5)`), 0)
  allows('(its time comes)', due(P3))
  refuses('a person cannot send posts', asPerson(`select count(*) from content_due_posts(5)`), /permission denied/)
  equals('the engine is handed LinkedIn and X, each with its own version and tracked link', asEngine(`
    create temp table sent on commit drop as select * from content_due_posts(5);
    select string_agg(platform || '/' || route || '/' || text || '/' || coalesce(external_account, '-') || '/' || (link_slug ~ '^[a-z0-9]{8}$'), ',' order by platform) from sent`),
    'linkedin/direct/Text for linkedin/urn:li:person:abc/true,x/buffer/Text for x/buf-channel-1/true')
  equals('Bluesky has no account, so it waits for a person', `select string_agg(platform || '/' || status, ',' order by platform) from content_post where item_id = '${P3}'`,
    'bluesky/by_hand,linkedin/sending,x/sending')
  equals('the posts are made once', asEngine(`select count(*) from content_due_posts(5)`), 0)
  const POST = (pl, id = P3) => val(`select id from content_post where item_id = '${id}' and platform = '${pl}'`)
  allows('LinkedIn takes it', asEngine(`select content_post_result('${POST('linkedin')}', true, 'urn:li:share:1', 'https://www.linkedin.com/feed/update/urn:li:share:1')`))
  equals('the post and the piece are published, with the link', `select p.status || ':' || i.state || ':' || i.published_url from content_post p join content_item i on i.id = p.item_id where p.id = '${POST('linkedin')}'`,
    'published:published:https://www.linkedin.com/feed/update/urn:li:share:1')
  allows('X is down: it is tried again later', asEngine(`select content_post_result('${POST('x')}', false, null, null, 'Buffer answered 503', true)`))
  equals('(queued again, in 15 minutes)', `select status || ':' || attempts || ':' || (run_after > now() + interval '14 minutes') from content_post where id = '${POST('x')}'`, 'queued:1:true')
  allows('and fails twice more', asEngine(`
    update content_post set run_after = now() where id = '${POST('x')}';
    select count(*) from content_due_posts(5);
    select content_post_result('${POST('x')}', false, null, null, 'Buffer answered 503', true);
    update content_post set run_after = now() where id = '${POST('x')}';
    select count(*) from content_due_posts(5);
    select content_post_result('${POST('x')}', false, null, null, 'Buffer answered 503', true)`))
  equals('after three tries it stops, with the reason; the piece stays published', `select p.status || ':' || p.attempts || ':' || p.error || ':' || i.state from content_post p join content_item i on i.id = p.item_id where p.id = '${POST('x')}'`,
    'failed:3:Buffer answered 503:published')
  allows('a person tries it again', asPerson(`select content_post_retry('${POST('x')}')`))
  equals('(queued, its tries counted afresh)', `select status || ':' || attempts from content_post where id = '${POST('x')}'`, 'queued:0')
  refuses('a post that has not failed is not tried again', asPerson(`select content_post_retry('${POST('linkedin')}')`), /Only a failed post/)
  refuses('the engine cannot report on a post it is not sending', asEngine(`select content_post_result('${POST('linkedin')}', true, 'urn:li:share:2', null)`), /not being sent/)
  allows('X goes to Buffer again, and Buffer takes it', asEngine(`
    create temp table again on commit drop as select * from content_due_posts(5);
    select content_post_handed(post_id, 'buffer:b-1') from again where platform = 'x'`))
  equals('it is on its way, with Buffer\'s id, not yet published', `select status || ':' || external_id || ':' || (claimed_at > now() - interval '1 minute') from content_post where id = '${POST('x')}'`, 'sending:buffer:b-1:true')
  equals('Buffer is not asked straight away', asEngine(`select count(*) from content_posts_to_confirm(10)`), 0)
  allows('(two minutes pass)', `update content_post set run_after = now() - interval '1 second' where id = '${POST('x')}'`)
  equals('then it is asked whether it was sent', asEngine(`select string_agg(platform || '/' || external_id, ',') from content_posts_to_confirm(10)`), 'x/buffer:b-1')
  equals('(and not again for five minutes)', asEngine(`select count(*) from content_posts_to_confirm(10)`), 0)
  allows('Buffer says it was sent', asEngine(`select content_post_result('${POST('x')}', true, 'buffer:b-1', 'https://x.com/nabl/status/1')`))
  equals('(published, with the link to the post on X)', `select status || ':' || url from content_post where id = '${POST('x')}'`, 'published:https://x.com/nabl/status/1')
  refuses('a person cannot say Buffer took a post', asPerson(`select content_post_handed('${POST('x')}', 'buffer:b-2')`), /permission denied/)
  refuses('nor hand a post to a person as the engine', asPerson(`select content_post_to_person('${POST('x')}', 'because')`), /permission denied/)
  refuses('nor ask which posts Buffer has', asPerson(`select count(*) from content_posts_to_confirm(10)`), /permission denied/)
  refuses('a person records the Bluesky post only with its https link', asPerson(`select content_record_post('${P3}', 'bluesky', 'http://bsky.app/x')`), /link to the published post/)
  refuses('nor for a platform the piece was not made for', asPerson(`select content_record_post('${P3}', 'tiktok', 'https://www.tiktok.com/@nabl/video/1')`), /not made for tiktok/)
  refuses('nor in the future', asPerson(`select content_record_post('${P3}', 'bluesky', 'https://bsky.app/profile/nabl/post/1', now() + interval '1 day')`), /in the future/)
  allows('a person posts it on Bluesky by hand and records it', asPerson(`select content_record_post('${P3}', 'bluesky', 'https://bsky.app/profile/nabl/post/1')`))
  equals('(published, by hand)', `select status || ':' || route || ':' || url from content_post where id = '${POST('bluesky')}'`, 'published:by_hand:https://bsky.app/profile/nabl/post/1')

  allows('a second piece, for Threads only, is approved, scheduled and due', asPerson(`
    insert into content_account (brand_id, platform, label, route, external_id) values ('${BR}', 'threads', 'n.abl on Threads', 'direct', '1789');
    select content_account_set_token(id, 'tok-THREADS-123456') from content_account where platform = 'threads';
    insert into content_item (brand_id, title, format, platforms, style) select id, 'A question for owners of small teams', 'post', '{threads}', 'question' from content_brand;
    select content_develop(id) from content_item where title = 'A question for owners of small teams'`))
  const P4 = val(`select id from content_item where title = 'A question for owners of small teams'`)
  approved('(made and approved)', P4, ['threads'])
  allows('(scheduled and due)', asPerson(`select content_schedule('${P4}', now() + interval '1 hour')`) + `;\n` + due(P4))
  allows('(its post is sent)', asEngine(`select count(*) from content_due_posts(5)`))
  allows('Threads refuses the token', asEngine(`
    select content_post_result('${POST('threads', P4)}', false, null, null, 'the token has expired', false);
    select content_account_result(account_id, false, 'the token has expired', true) from content_post where id = '${POST('threads', P4)}'`))
  equals('with nothing out, the piece fails with the reason, and the account shows it has expired',
    `select i.state || ':' || i.failure || ':' || a.status from content_item i join content_post p on p.item_id = i.id join content_account a on a.id = p.account_id where i.id = '${P4}'`,
    'failed:no post got out: the token has expired:expired')
  equals('an expired account is not handed its token', asEngine(`select coalesce(content_account_token(account_id), 'none') from content_post where id = '${POST('threads', P4)}'`), 'none')
  allows('the token is renewed, and a person tries the piece again', asPerson(`
    select content_account_set_token(account_id, 'tok-THREADS-renewed-1') from content_post where id = '${POST('threads', P4)}';
    select content_retry('${P4}')`))
  equals('it goes back on the schedule with its approved words, and its post is queued to go again',
    `select i.state || ':' || p.status || ':' || p.attempts || ':' || (p.error is null) || ':' || (select count(*) from content_version v where v.item_id = i.id and v.is_current)
       from content_item i join content_post p on p.item_id = i.id where i.id = '${P4}'`, 'scheduled:queued:0:true:2')
  allows('(and it goes out)', asEngine(`
    select count(*) from content_due_posts(5);
    select content_post_result('${POST('threads', P4)}', true, 'thread-1', 'https://www.threads.net/@nabl/post/1')`))
  equals('(published)', `select state from content_item where id = '${P4}'`, 'published')

  allows('a third piece, for Facebook (posted by hand), is due', asPerson(`
    insert into content_item (brand_id, title, format, platforms, style) select id, 'What a tidy CRM looks like on a Monday', 'post', '{facebook}', 'before_after' from content_brand;
    select content_develop(id) from content_item where title = 'What a tidy CRM looks like on a Monday'`))
  const P5 = val(`select id from content_item where title = 'What a tidy CRM looks like on a Monday'`)
  approved('(made and approved)', P5, ['facebook'])
  allows('(scheduled and due, and its post is made)', asPerson(`select content_schedule('${P5}', now() + interval '1 hour')`) + `;\n` + due(P5) + `;\n` + asEngine(`select count(*) from content_due_posts(5)`))
  equals('(waiting for a person)', `select string_agg(status, ',') from content_post where item_id = '${P5}'`, 'by_hand')
  allows('a person takes it off the schedule', asPerson(`select content_unschedule('${P5}')`))
  equals('its waiting post goes with it, ready to be made again', `select (select count(*) from content_post where item_id = '${P5}') || ':' || (posts_made_at is null) from content_item where id = '${P5}'`, '0:true')

  allows('a carousel for LinkedIn is made', asPerson(`
    insert into content_item (brand_id, title, format, platforms, style) select id, 'Five signs a CRM needs a tidy', 'carousel', '{linkedin}', 'checklist' from content_brand;
    select content_develop(id) from content_item where title = 'Five signs a CRM needs a tidy'`))
  const P6 = val(`select id from content_item where title = 'Five signs a CRM needs a tidy'`)
  approved('(and approved)', P6, ['linkedin'])
  allows('(scheduled and due, and its post is made)', asPerson(`select content_schedule('${P6}', now() + interval '1 hour')`) + `;\n` + due(P6) + `;\n` + asEngine(`select count(*) from content_due_posts(5)`))
  equals('LinkedIn is connected, but slides are not made as files yet: it waits for a person, saying why',
    `select status || ':' || route || ':' || (error like '%slides or video as files%') from content_post where item_id = '${P6}'`, 'by_hand:by_hand:true')
  refuses('and the engine cannot be asked to send it', asPerson(`select content_post_retry('${POST('linkedin', P6)}')`), /slides or video/)

  allows('a post for LinkedIn and X is made and approved', asPerson(`
    insert into content_item (brand_id, title, format, platforms, style) select id, 'The Monday report nobody reads', 'post', '{linkedin,x}', 'opinion' from content_brand;
    select content_develop(id) from content_item where title = 'The Monday report nobody reads'`))
  const P7 = val(`select id from content_item where title = 'The Monday report nobody reads'`)
  approved('(made and approved)', P7, ['linkedin', 'x'])
  allows('(scheduled, due and both taken to send; Buffer takes X)', asPerson(`select content_schedule('${P7}', now() + interval '1 hour')`) + `;\n` + due(P7) + `;\n` + asEngine(`
    create temp table both_sent on commit drop as select * from content_due_posts(5);
    select content_post_handed(post_id, 'buffer:b-7') from both_sent where platform = 'x'`))
  allows('(the run stops mid-send; later, Buffer has said nothing for three hours)', `
    update content_post set claimed_at = now() - interval '16 minutes' where id = '${POST('linkedin', P7)}';
    update content_post set claimed_at = now() - interval '3 hours', run_after = now() - interval '1 minute' where id = '${POST('x', P7)}'`)
  allows('(the next run)', asEngine(`select count(*) from content_due_posts(5); select count(*) from content_posts_to_confirm(10)`))
  equals('neither is sent twice: each goes to a person to check, saying why, and the piece stays scheduled',
    `select string_agg(p.platform || ':' || p.status || ':' || split_part(p.error, ' ', 2), ',' order by p.platform) || ':' || min(i.state)
       from content_post p join content_item i on i.id = p.item_id where p.item_id = '${P7}'`,
    'linkedin:by_hand:engine,x:by_hand:took:scheduled')
  allows('LinkedIn was not out, so a person sends it again', asPerson(`select content_post_retry('${POST('linkedin', P7)}')`))
  equals('(queued for the engine, its tries counted afresh)', `select status || ':' || attempts || ':' || (claimed_at is null) from content_post where id = '${POST('linkedin', P7)}'`, 'queued:0:true')
  allows('(and it goes out)', asEngine(`
    select count(*) from content_due_posts(5);
    select content_post_result('${POST('linkedin', P7)}', true, 'urn:li:share:9', 'https://www.linkedin.com/feed/update/urn:li:share:9')`))
  equals('the piece is published', `select state from content_item where id = '${P7}'`, 'published')
  allows('X was out after all: a person records its link', asPerson(`select content_record_post('${P7}', 'x', 'https://x.com/nabl/status/7')`))
  equals('(published; Buffer sent it, so its numbers still come from Buffer)', `select status || ':' || route || ':' || external_id from content_post where id = '${POST('x', P7)}'`, 'published:buffer:buffer:b-7')

  allows('a post for LinkedIn and X is scheduled for tomorrow', asPerson(`
    insert into content_item (brand_id, title, format, platforms, style) select id, 'The handover after a sales call', 'post', '{linkedin,x}', 'how_to' from content_brand;
    select content_develop(id) from content_item where title = 'The handover after a sales call'`))
  const P8 = val(`select id from content_item where title = 'The handover after a sales call'`)
  approved('(made and approved)', P8, ['linkedin', 'x'])
  allows('(scheduled)', asPerson(`select content_schedule('${P8}', now() + interval '1 day')`))
  allows('a person posts it on X by hand first, and records it', asPerson(`select content_record_post('${P8}', 'x', 'https://x.com/nabl/status/8')`))
  equals('(the piece is published)', `select state from content_item where id = '${P8}'`, 'published')
  equals('nothing else goes before its time', asEngine(`select count(*) from content_due_posts(5)`), 0)
  allows('(its time comes)', due(P8))
  equals('then LinkedIn goes out by itself, and the X post recorded by hand is left alone',
    asEngine(`create temp table p8 on commit drop as select * from content_due_posts(5); select string_agg(platform, ',') from p8`), 'linkedin')
  equals('(both are on record)', `select string_agg(platform || ':' || status || ':' || route, ',' order by platform) from content_post where item_id = '${P8}'`,
    'linkedin:sending:direct,x:published:by_hand')

  allows('a piece approved but never scheduled is posted by hand on LinkedIn', asPerson(`
    insert into content_item (brand_id, title, format, platforms, style) select id, 'Three reports to stop building by hand', 'post', '{linkedin,x}', 'checklist' from content_brand;
    select content_develop(id) from content_item where title = 'Three reports to stop building by hand'`))
  const P9 = val(`select id from content_item where title = 'Three reports to stop building by hand'`)
  approved('(made and approved)', P9, ['linkedin', 'x'])
  allows('(recorded by hand)', asPerson(`select content_record_post('${P9}', 'linkedin', 'https://www.linkedin.com/feed/update/urn:li:share:99')`))
  equals('nothing posts by itself: the engine is handed nothing', asEngine(`select count(*) from content_due_posts(5)`), 0)
  equals('and X has no post: it waits for a person, as the Posting tab says', `select count(*) from content_post where item_id = '${P9}' and platform = 'x'`, 0)

  section('Numbers')
  const LIP = POST('linkedin')
  refuses('numbers must be whole and 0 or more', asPerson(`select content_record_metrics('${LIP}', '{"impressions": -5}')`), /whole number/)
  refuses('and ones we keep', asPerson(`select content_record_metrics('${LIP}', '{"vibes": 10}')`), /Not a number we keep/)
  refuses('a person\'s numbers are typed in, not claimed to be from the network', asPerson(`select content_record_metrics('${LIP}', '{"impressions": 10}', 'network')`), /typed in/)
  refuses('a post that is not out has no numbers', asPerson(`select content_record_metrics('${POST('linkedin', P6)}', '{"impressions": 10}')`), /Only a published post/)
  allows('a person types in the LinkedIn numbers', asPerson(`select content_record_metrics('${LIP}', '{"impressions": 800, "reactions": 24, "comments": 3, "clicks": 9}')`))
  equals('the piece is being measured', `select state from content_item where id = '${P3}'`, 'analytics')
  allows('the engine reads newer numbers from the network', asEngine(`select content_record_metrics('${LIP}', '{"impressions": 1200, "reactions": 30, "comments": 5, "shares": 2, "clicks": 12}', 'network')`))
  equals('the newest numbers are the ones that count', asPerson(`select impressions || ':' || reactions || ':' || source from content_post_numbers where post_id = '${LIP}'`), '1200:30:network')
  allows('a person types in the reactions alone', asPerson(`select content_record_metrics('${LIP}', '{"reactions": 41, "saves": null}')`))
  equals('and the numbers left out keep their last values, so the newest snapshot is still whole',
    asPerson(`select impressions || ':' || reactions || ':' || comments || ':' || shares || ':' || clicks || ':' || coalesce(saves::text, 'none') || ':' || source from content_post_numbers where post_id = '${LIP}'`),
    '1200:41:5:2:12:none:by_hand')
  refuses('a person cannot write numbers directly', asPerson(`insert into content_metric (post_id, source, impressions) values ('${LIP}', 'by_hand', 99999)`), /permission denied/)
  allows('(a day passes)', `update content_post set metrics_at = now() - interval '2 days' where id = '${LIP}'; update content_post set published_at = now() - interval '2 days' where id = '${POST('x')}'`)
  equals('the engine is told which posts are due a read: X through Buffer, not LinkedIn (which gives apps no numbers) nor those posted by hand',
    asEngine(`select string_agg(platform, ',') from content_metrics_due(10)`), 'x')
  allows('a read that gets nothing', asEngine(`select content_metrics_tried('${POST('x')}')`))
  equals('is not tried again until tomorrow', asEngine(`select count(*) from content_metrics_due(10)`), 0)
  const readable = (route, pl) => route === 'buffer' || (route === 'direct' && READABLE.direct.includes(pl))
  const pairs = PLATFORM_IDS.flatMap((pl) => ['direct', 'buffer', 'by_hand'].map((r) => `('${r}', '${pl}', ${readable(r, pl)})`)).join(', ')
  equals('the database and publish.mjs agree on whose numbers can be read', asEngine(`select count(*) from (values ${pairs}) as t(route, platform, js) where content_readable(route, platform) is distinct from js`), 0)

  section('Tracked links')
  const SLUG = val(`select link_slug from content_post where id = '${LIP}'`)
  equals('a piece keeps one link per platform', asPerson(`select content_link_for('${P3}', 'linkedin')`), SLUG)
  refuses('a link only ever goes to our own site', asPerson(`select content_link_for('${ITEM}', 'instagram', 'https://evil.example/')`), /only goes to a page on https:\/\/nabl\.agency/)
  refuses('and only for a platform the piece is made for', asPerson(`select content_link_for('${P3}', 'tiktok')`), /No such piece for that platform/)
  refuses('anonymous visitors cannot make links', asAnon(`select content_link_for('${P3}', 'linkedin')`), /permission denied/)
  const CODE = val(`select code from content_item where id = '${P3}'`)
  equals('a click is sent on with the tags that trace it back to the piece', asAnon(`select content_go('${SLUG}', 'https://www.linkedin.com/feed/', 'gb', false)`),
    `https://nabl.agency/?utm_source=linkedin&utm_medium=social&utm_campaign=${CODE}&utm_content=how_to`)
  equals('the click keeps the site it came from and a country, nothing about the person', `select referrer || ':' || country || ':' || bot from content_link_click where slug = '${SLUG}'`, 'www.linkedin.com:GB:false')
  allows('a link checker\'s click is kept apart', asAnon(`select content_go('${SLUG}', null, null, true)`))
  equals('and not counted', asPerson(`select clicks from content_link_stats where slug = '${SLUG}'`), 1)
  equals('an unknown link goes nowhere', asAnon(`select coalesce(content_go('zzzzzzzz'), 'nothing')`), 'nothing')
  equals('nor does anything that is not a link', asAnon(`select coalesce(content_go('../../etc'), 'nothing')`), 'nothing')
  refuses('anonymous visitors cannot read the clicks', asAnon(`select count(*) from content_link_click`), /permission denied/)
  allows('(a flood of clicks on one link)', `insert into content_link_click (slug) select '${SLUG}' from generate_series(1, 299)`)
  allows('the 301st click in an hour still goes through', asAnon(`select content_go('${SLUG}')`))
  equals('but is not counted', `select count(*) from content_link_click where slug = '${SLUG}'`, 301)

  section('Articles: the whole piece on our site, a teaser and its link on each network')
  const TITLE = 'Quotes that wait: closing the gap after the call'
  const PAGE = 'https://nabl.agency/insights/quotes-that-wait-closing-the-gap-after-the-call'
  allows('a person adds an article for LinkedIn, X and Instagram', asPerson(`
    insert into content_item (brand_id, title, format, platforms, style) values ('${BR}', '${TITLE}', 'article', '{linkedin,x,instagram}', 'how_to');
    insert into content_item (brand_id, title, format, platforms, style) values ('${BR}', 'Not an article', 'post', '{website,x}', 'how_to')`))
  const PA = val(`select id from content_item where title = '${TITLE}'`)
  equals('an article\'s first platform is always our site', `select array_to_string(platforms, ',') from content_item where id = '${PA}'`, 'website,linkedin,x,instagram')
  equals('and nothing else goes there', `select array_to_string(platforms, ',') from content_item where title = 'Not an article'`, 'x')
  allows('(it is made)', asPerson(`select content_develop('${PA}')`))
  approved('(made and approved, with the page and three teasers)', PA, ['website', 'linkedin', 'x', 'instagram'])
  refuses('the page has no tracked link of its own: it is where the links go', asPerson(`select content_link_for('${PA}', 'website')`), /needs no tracked link/)
  allows('a person asks for the Instagram teaser\'s link before the piece is due', asPerson(`select content_link_for('${PA}', 'instagram')`))
  equals('it goes to the article\'s own address, fixed now', `select target from content_link where item_id = '${PA}' and platform = 'instagram'`, PAGE)
  equals('the page is made but not public', `select (published_at is null)::text || ':' || slug from content_article where item_id = '${PA}'`, 'true:quotes-that-wait-closing-the-gap-after-the-call')
  equals('(nobody outside reads it yet)', asAnon(`select count(*) from content_article`), 0)
  allows('(scheduled and due)', asPerson(`select content_schedule('${PA}', now() + interval '1 hour')`) + `;\n` + due(PA))
  equals('when it falls due, only the page goes first', asEngine(`
    create temp table pages on commit drop as select * from content_due_posts(20) where item_id = '${PA}';
    select string_agg(platform || '/' || route || '/' || coalesce(link_slug, '-'), ',') from pages`), 'website/direct/-')
  const QUEUED = val(`select coalesce(string_agg(platform, ',' order by platform), '') from content_post where item_id = '${PA}' and status = 'queued'`)
  equals('the teasers that can go by themselves wait for the page', `select (string_agg(platform, ',' order by platform) like '%x%')::text from content_post where item_id = '${PA}' and status = 'queued'`, 'true')
  equals('(and are not handed out while it is not up)', asEngine(`select count(*) from content_due_posts(20) where item_id = '${PA}'`), 0)
  equals('every teaser\'s link goes to the page', `select count(*) || ':' || bool_and(target = '${PAGE}') from content_link where item_id = '${PA}'`, '3:true')
  const WP = val(`select id from content_post where item_id = '${PA}' and platform = 'website'`)
  refuses('a person cannot put the page up as the engine', asPerson(`select content_publish_article('${WP}')`), /permission denied/)
  refuses('nor make a page', asPerson(`select content_article_prepare('${PA}')`), /permission denied/)
  equals('the engine puts the page up, and is given its address', asEngine(`select content_publish_article('${WP}')`), PAGE)
  equals('the page\'s post and the piece are published, at the page', `select p.status || ':' || p.route || ':' || p.external_id || ':' || i.state || ':' || i.published_url from content_post p join content_item i on i.id = p.item_id where p.id = '${WP}'`,
    `published:direct:article:quotes-that-wait-closing-the-gap-after-the-call:published:${PAGE}`)
  refuses('it is not put up twice', asEngine(`select content_publish_article('${WP}')`), /not being published/)
  equals('anyone reads it now: the words on the page', asAnon(`select slug || ':' || title || ':' || byline from content_article`), `quotes-that-wait-closing-the-gap-after-the-call:${TITLE}:n.abl`)
  refuses('but not which piece or brand it came from', asAnon(`select item_id from content_article`), /permission denied/)
  equals('the teasers go now', asEngine(`select coalesce(string_agg(platform, ',' order by platform), '') from content_due_posts(20) where item_id = '${PA}'`), QUEUED)
  const XS = val(`select slug from content_link where item_id = '${PA}' and platform = 'x'`)
  equals('a click on the teaser lands on the article, tagged', asAnon(`select content_go('${XS}')`),
    `${PAGE}?utm_source=x&utm_medium=social&utm_campaign=${val(`select code from content_item where id = '${PA}'`)}&utm_content=how_to`)
  allows('three people read it, and a link checker', asAnon(`
    select content_article_seen('quotes-that-wait-closing-the-gap-after-the-call');
    select content_article_seen('quotes-that-wait-closing-the-gap-after-the-call', false);
    select content_article_seen('quotes-that-wait-closing-the-gap-after-the-call', null);
    select content_article_seen('quotes-that-wait-closing-the-gap-after-the-call', true);
    select content_article_seen('no-such-article');
    select content_article_seen('../../etc/passwd');
    select content_article_seen(null)`))
  equals('the reads are counted by day, the checker apart, and nothing else is kept', `select string_agg(reads || '/' || bots, ',') from content_article_view`, '3/1')
  refuses('nobody outside reads the counts', asAnon(`select count(*) from content_article_view`), /permission denied/)
  allows('the engine reads them', asEngine(`select content_article_numbers('${WP}')`))
  equals('the reads are the page\'s number in the test', `select impressions || ':' || source from content_metric where post_id = '${WP}' order by id desc limit 1`, '3:network')
  allows('(a day of reads hits the cap)', `update content_article_view set reads = 4999`)
  allows('(two more)', asAnon(`select content_article_seen('quotes-that-wait-closing-the-gap-after-the-call'); select content_article_seen('quotes-that-wait-closing-the-gap-after-the-call')`))
  equals('a day stops counting at 5,000, so a script cannot make it look widely read', `select reads from content_article_view`, 5000)
  refuses('only the team takes an article down', asPerson(`select content_article_withdraw('${PA}')`, OLLY), /not on the n\.abl team/)
  allows('a person takes it down', asPerson(`select content_article_withdraw('${PA}')`))
  equals('it is gone from the site', asAnon(`select count(*) from content_article`), 0)
  equals('a teaser not yet out waits while it is down, so no link leads to a missing page', `select content_post_waits('${PA}', 'x')::text`, 'true')
  allows('(a read of a page that is down)', asAnon(`select content_article_seen('quotes-that-wait-closing-the-gap-after-the-call')`))
  equals('is not counted', `select reads from content_article_view`, 5000)
  equals('the team still sees it, and that it was taken down', asPerson(`select (withdrawn_at is not null)::text from content_article where item_id = '${PA}'`), 'true')
  allows('and puts it back', asPerson(`select content_article_withdraw('${PA}', false)`))
  equals('(back on the site)', asAnon(`select count(*) from content_article`), 1)
  equals('(and its teasers can go again)', `select content_post_waits('${PA}', 'x')::text`, 'false')
  equals('both are on the record', `select string_agg(action, ',' order by id) from content_audit where item_id = '${PA}' and action like 'article_%'`, 'article_withdrawn,article_restored')
  refuses('the page is never recorded as posted by hand', asPerson(`select content_record_post('${PA}', 'website', 'https://nabl.agency/insights/x')`), /goes up by itself/)
  allows('(a page that failed for good)', `update content_post set status = 'failed', error = 'no page version' where id = '${WP}'`)
  allows('is sent again by a person', asPerson(`select content_post_retry('${WP}')`))
  equals('(to the engine, with no account)', `select status || ':' || route || ':' || coalesce(account_id::text, '-') || ':' || attempts from content_post where id = '${WP}'`, 'queued:direct:-:0')
  allows('(the engine takes it and the run stops)', asEngine(`select count(*) from content_due_posts(20)`) + `;\nreset role;\nupdate content_post set claimed_at = now() - interval '20 minutes' where id = '${WP}'`)
  allows('(the next run)', asEngine(`select count(*) from content_due_posts(1)`))
  equals('a page left half-done is taken again by the engine, not left to a person: putting it up is one step', `select status || ':' || attempts from content_post where id = '${WP}'`, 'sending:2')
  allows('(and it goes up)', asEngine(`select content_publish_article('${WP}')`))

  const T2 = 'Quotes that wait: closing the gap after the call'
  allows('an article posted by hand before it is due', asPerson(`
    insert into content_item (brand_id, title, format, platforms, style) values ('${BR}', '${T2}', 'article', '{linkedin}', 'myth')`))
  const PB = val(`select id from content_item where title = '${T2}' and id <> '${PA}'`)
  allows('(made)', asPerson(`select content_develop('${PB}')`))
  approved('(and approved)', PB, ['website', 'linkedin'])
  allows('a person posts its LinkedIn teaser by hand', asPerson(`select content_record_post('${PB}', 'linkedin', 'https://www.linkedin.com/feed/update/urn:li:share:77')`))
  equals('which puts its page up first, so the teaser\'s link works', `select p.status || ':' || a.slug || ':' || (a.published_at is not null) || ':' || i.published_url from content_post p join content_article a on a.item_id = p.item_id join content_item i on i.id = p.item_id where p.item_id = '${PB}' and p.platform = 'website'`,
    `published:quotes-that-wait-closing-the-gap-after-the-call-2:true:${PAGE}-2`)
  equals('a title already taken gets the next number, and the teaser\'s link goes there', `select target from content_link where item_id = '${PB}' and platform = 'linkedin'`, `${PAGE}-2`)
  equals('an address is plain words, cut at a word', `select content_article_slug('n.abl''s Guide: Quotes & Invoices — Café edition!') || ' ' || content_article_slug('${'a'.repeat(30)} ${'b'.repeat(40)}') || ' ' || content_article_slug('!!!')`,
    `nabls-guide-quotes-and-invoices-cafe-edition ${'a'.repeat(30)} article`)
  refuses('an address must be plain words', `insert into content_article (item_id, brand_id, slug, title, body, byline) values ('${PA}', '${BR}', 'Bad Slug', 't', 'b', 'n.abl')`, /content_article_slug_check|duplicate key/)

  section('The scheduled run plans')
  equals('one article a plan, and our site in the test', `select (value ->> 'articles') || ':' || ((value -> 'platforms') ? 'website')::text from content_setting where key = 'experiment'`, '1:true')
  refuses('a plan of nine at once is refused', asPerson(`update content_setting set value = '{"on": true, "below": 3, "count": 9, "every_hours": 24}' where key = 'auto_plan'`), /auto_plan needs/)
  refuses('as are a dozen articles a plan', asPerson(`update content_setting set value = value || '{"articles": 12}' where key = 'experiment'`), /articles if given/)
  allows('(a plan is due whenever fewer than twenty ideas wait)', asPerson(`update content_setting set value = '{"on": true, "below": 20, "count": 4, "every_hours": 24}' where key = 'auto_plan'`))
  refuses('a person cannot ask which brands are due', asPerson(`select count(*) from content_plans_due()`), /permission denied/)
  equals('n.abl is due a plan of four', asEngine(`select string_agg(slug || ':' || count, ',') from content_plans_due()`), 'nabl:4')
  equals('and the run wakes for it', asEngine(`select content_needs_wake()::text`), 'true')
  allows('the engine marks it planned', asEngine(`select content_mark_planned('${BR}')`))
  equals('so it is not due again today', asEngine(`select count(*) from content_plans_due()`), 0)
  allows('a plan that did not finish says why', asEngine(`select content_mark_planned('${BR}', 'the models were busy')`))
  equals('(kept on the brand)', `select plan_note from content_brand where id = '${BR}'`, 'the models were busy')
  equals('and is not tried again at once', asEngine(`select count(*) from content_plans_due()`), 0)
  allows('(half an hour passes)', `update content_brand set planned_at = planned_at - interval '31 minutes' where id = '${BR}'`)
  equals('then it is', asEngine(`select string_agg(slug, ',') from content_plans_due()`), 'nabl')
  allows('(planning is turned off)', asPerson(`update content_setting set value = '{"on": false, "below": 20, "count": 4, "every_hours": 24}' where key = 'auto_plan'`))
  equals('nothing is planned while it is off', asEngine(`select count(*) from content_plans_due()`), 0)
  allows('(and back on, as it ships)', asPerson(`update content_setting set value = '{"on": true, "below": 3, "count": 4, "every_hours": 24}' where key = 'auto_plan'`) + `;\nreset role;\nupdate content_brand set planned_at = now(), plan_note = null`)

  section('Connecting with a network\'s own sign-in')
  equals('a pasted token says so', `select auth_kind from content_account where id = '${LIA}'`, 'pasted')
  refuses('a pasted token is never taken for a connection record', asPerson(`select content_account_set_token('${LIA}', '{"v":1,"access_token":"x"}')`), /does not look like a token/)
  for (const [what, sql] of [
    ['start a sign-in', `select content_oauth_begin('${LIA}', '${ALEX}', 'linkedin', '${'a'.repeat(64)}')`],
    ['take one', `select * from content_oauth_take('${'a'.repeat(64)}')`],
    ['store a connection', `select content_account_connect('${LIA}', '${ALEX}', '{"v":1}', null, 'urn:li:person:x')`],
    ['store a refresh', `select content_account_refreshed('${LIA}', '{"v":1}', null)`],
    ['list what to refresh', `select * from content_accounts_to_refresh()`],
    ['keep why a Connect failed', `select content_account_connect_failed('${LIA}', '${ALEX}', 'x')`],
  ]) refuses(`a person cannot ${what} (only content-connect can)`, asPerson(sql), /permission denied/)
  refuses('nor read the sign-ins in progress', asPerson(`select count(*) from content_oauth_state`), /permission denied/)
  refuses('nor can a visitor', asAnon(`select count(*) from content_oauth_state`), /permission denied/)

  allows('a person adds our Instagram, posted by hand', asPerson(`
    insert into content_account (brand_id, platform, label, route) values ('${BR}', 'instagram', 'n.abl on Instagram', 'by_hand')`))
  const IGA = val(`select id from content_account where platform = 'instagram'`)
  const H = (c) => c.repeat(64)
  refuses('a sign-in for one network cannot connect another\'s account', asEngine(`select content_oauth_begin('${IGA}', '${ALEX}', 'linkedin', '${H('a')}')`), /not for this account/)
  refuses('nor can someone off the team start one', asEngine(`select content_oauth_begin('${IGA}', '${OLLY}', 'instagram', '${H('a')}')`), /not on the n\.abl team/)
  refuses('a state is kept only as its hash', asEngine(`select content_oauth_begin('${IGA}', '${ALEX}', 'instagram', 'the-state-itself')`), /check constraint/)
  allows('content-connect starts one for Alex', asEngine(`select content_oauth_begin('${IGA}', '${ALEX}', 'instagram', '${H('a')}', 'https://nabl.agency/crm?view=content')`))
  equals('the network\'s answer finds it once', asEngine(`select platform || ':' || person_id || ':' || return_to from content_oauth_take('${H('a')}')`), `instagram:${ALEX}:https://nabl.agency/crm?view=content`)
  equals('and never again', asEngine(`select count(*) from content_oauth_take('${H('a')}')`), 0)
  allows('(a sign-in left for more than fifteen minutes)', asEngine(`select content_oauth_begin('${IGA}', '${ALEX}', 'instagram', '${H('b')}');
    update content_oauth_state set expires_at = now() - interval '1 minute' where state_hash = '${H('b')}'`))
  equals('is not taken, and is gone', asEngine(`create temp table late_take on commit drop as select * from content_oauth_take('${H('b')}');
    select (select count(*) from late_take) || ':' || (select count(*) from content_oauth_state)`), '0:0')
  refuses('ten waiting at once is the most', asEngine(`select content_oauth_begin('${IGA}', '${SAM}', 'instagram', lpad(to_hex(n), 64, 'c')) from generate_series(1, 11) as n`), /Too many sign-ins/)
  allows('a person adds our LinkedIn page, posted by hand', asPerson(`
    insert into content_account (brand_id, platform, label, route) values ('${BR}', 'linkedin_page', 'n.abl on LinkedIn', 'by_hand')`))
  const LPA = val(`select id from content_account where platform = 'linkedin_page'`)
  allows('content-connect starts the page\'s own sign-in', asEngine(`select content_oauth_begin('${LPA}', '${ALEX}', 'linkedin_page', '${H('d')}')`))
  refuses('the member sign-in cannot connect the page', asEngine(`select content_oauth_begin('${LPA}', '${ALEX}', 'linkedin', '${H('e')}')`), /not for this account/)
  equals('and the page\'s comes back once, for the page', asEngine(`select provider || ':' || platform from content_oauth_take('${H('d')}')`), 'linkedin_page:linkedin_page')

  const RECORD = '{"v":1,"provider":"instagram","access_token":"IG-TOKEN-SECRET-1","expires_at":"2027-02-18T09:00:00Z","scopes":["instagram_business_basic"],"obtained_at":"2026-12-20T09:00:00Z"}'
  refuses('a connection must be a record, not a bare token', asEngine(`select content_account_connect('${IGA}', '${ALEX}', 'IG-TOKEN-SECRET-1', null, '17841400000000000')`), /not a connection record/)
  refuses('and must say whose account it is', asEngine(`select content_account_connect('${IGA}', '${ALEX}', '${RECORD}', null, ' ')`), /did not say whose account/)
  allows('content-connect keeps what Instagram handed over', asEngine(`select content_account_connect('${IGA}', '${ALEX}', '${RECORD}', now() + interval '60 days', '17841400000000000', '@nabl')`))
  equals('the account is connected, direct, by Alex, as @nabl, with its id',
    `select route || ':' || status || ':' || auth_kind || ':' || connected_by || ':' || handle || ':' || external_id || ':' || (token_expires_at > now() + interval '59 days') from content_account where id = '${IGA}'`,
    `direct:connected:oauth:${ALEX}:@nabl:17841400000000000:true`)
  equals('the record is in Vault, not in the table', `select (row_to_json(a)::text like '%IG-TOKEN%') || ':' || (select count(*) from vault.secrets where secret like '%IG-TOKEN-SECRET-1%') from content_account a where id = '${IGA}'`, 'false:1')
  equals('only the engine reads it', asEngine(`select content_account_token('${IGA}')`), RECORD)
  equals('the audit says who connected it', `select count(*) from content_audit where action = 'account_token' and actor = 'person:${ALEX}' and detail like 'n.abl on Instagram: connected%'`, 1)
  equals('the daily run refreshes it, and not the pasted LinkedIn token', asEngine(`select string_agg(platform, ',') from content_accounts_to_refresh()`), 'instagram')
  allows('a refreshed record replaces the old one', asEngine(`select content_account_refreshed('${IGA}', '${RECORD.replace('IG-TOKEN-SECRET-1', 'IG-TOKEN-SECRET-2')}', now() + interval '60 days')`))
  equals('(in place: still one secret)', `select count(*) || ':' || bool_and(secret like '%SECRET-2%')::text from vault.secrets where name = 'content_account_${IGA}'`, '1:true')
  refuses('a pasted token is not refreshed', asEngine(`select content_account_refreshed('${LIA}', '${RECORD}', null)`), /No such connected account/)
  allows('a sign-in that has ended marks the account', asEngine(`select content_account_result('${IGA}', false, 'Instagram: the session is invalid. Press Reconnect.', true)`))
  equals('it waits for a Reconnect and is no longer refreshed', asEngine(`select (select status from content_account where id = '${IGA}') || ':' || (select count(*) from content_accounts_to_refresh())`), 'expired:0')
  allows('Reconnect connects it again', asEngine(`select content_account_connect('${IGA}', '${ALEX}', '${RECORD}', now() + interval '60 days', '17841400000000000', null)`))
  equals('(connected, keeping its handle)', `select status || ':' || handle || ':' || coalesce(last_error, '-') from content_account where id = '${IGA}'`, 'connected:@nabl:-')
  allows('a Reconnect that did not connect keeps why, on the account', asEngine(`select content_account_connect_failed('${IGA}', '${ALEX}', 'Instagram was not connected. Instagram: Matching code was not found or was already used')`))
  equals('and nothing else changes: still connected, with the same token',
    `select status || ':' || auth_kind || ':' || (connect_note like 'Instagram was not connected.%') || ':' || (connect_note_at > now() - interval '1 minute') || ':' || (select count(*) from vault.secrets where name = 'content_account_${IGA}' and secret like '%IG-TOKEN-SECRET-1%') from content_account where id = '${IGA}'`,
    'connected:oauth:true:true:1')
  equals('the team reads why', asPerson(`select left(connect_note, 27) from content_account where id = '${IGA}'`), 'Instagram was not connected')
  refuses('but cannot write it: only content-connect\'s words are shown', asPerson(`update content_account set connect_note = 'Sign in again at https://evil.example' where id = '${IGA}'`), /permission denied/)
  equals('the audit says a Connect did not connect', `select count(*) from content_audit where actor = 'person:${ALEX}' and detail = 'n.abl on Instagram: Connect did not connect'`, 1)
  allows('a reason past 500 characters is cut', asEngine(`select content_account_connect_failed('${IGA}', '${ALEX}', repeat('x', 900))`))
  equals('(to 500)', `select length(connect_note) from content_account where id = '${IGA}'`, 500)
  allows('an empty one is said plainly', asEngine(`select content_account_connect_failed('${IGA}', '${ALEX}', '  ')`))
  equals('(the sign-in did not finish)', `select connect_note from content_account where id = '${IGA}'`, 'The sign-in did not finish.')
  allows('an account that has gone: nothing to keep, no error', asEngine(`select content_account_connect_failed(gen_random_uuid(), '${ALEX}', 'x')`))
  allows('(a sign-in is waiting for it)', asEngine(`select content_oauth_begin('${IGA}', '${ALEX}', 'instagram', '${H('d')}')`))
  allows('a person disconnects it', asPerson(`select content_account_forget_token('${IGA}')`))
  equals('the token is overwritten, the account says nothing is connected, the waiting sign-in is called off, and the last reason goes',
    `select (select secret from vault.secrets where name = 'content_account_${IGA}') || ':' || status || ':' || coalesce(auth_kind, '-') || ':' || coalesce(connected_by::text, '-') || ':' || (select count(*) from content_oauth_state where account_id = '${IGA}') || ':' || coalesce(connect_note, '-') from content_account where id = '${IGA}'`,
    'forgotten:not_connected:-:-:0:-')
  equals('nothing is left for the engine to read', asEngine(`select coalesce(content_account_token('${IGA}'), 'none')`), 'none')
  allows('(a Connect that failed, then one that worked)', asEngine(`select content_account_connect_failed('${IGA}', '${ALEX}', 'Instagram was not connected: the sign-in was cancelled.');
    select content_account_connect('${IGA}', '${ALEX}', '${RECORD}', now() + interval '60 days', '17841400000000000', '@nabl')`))
  equals('connecting clears the reason', `select coalesce(connect_note, '-') || ':' || coalesce(connect_note_at::text, '-') from content_account where id = '${IGA}'`, '-:-')
  allows('(a reason on the pasted LinkedIn token, then a new token pasted)', asEngine(`select content_account_connect_failed('${LIA}', '${ALEX}', 'LinkedIn was not connected: the sign-in was cancelled.')`))
  allows('(the new token)', asPerson(`select content_account_set_token('${LIA}', 'tok-LINKEDIN-renewed-2')`))
  equals('a pasted token clears it too', `select coalesce(connect_note, '-') || ':' || auth_kind from content_account where id = '${LIA}'`, '-:pasted')
  refuses('someone off the team cannot disconnect it', asPerson(`select content_account_forget_token('${IGA}')`, OLLY), /not on the n\.abl team/)

  section('Signed in, not on the team')
  equals('(the team sees its pieces)', asPerson(`select (count(*) > 0)::text from content_item`), 'true')
  equals('an account that is not on the team reads no pieces', asPerson(`select count(*) from content_item`, OLLY), 0)
  equals('nor the brand memory', asPerson(`select count(*) from content_brand_fact`, OLLY), 0)
  equals('nor the model chains', asPerson(`select count(*) from content_model`, OLLY), 0)
  const BRAND = val(`select id from content_brand where slug = 'nabl'`)
  refuses('nor adds an idea', asPerson(`insert into content_item (brand_id, title) values ('${BRAND}', 'Not ours')`, OLLY), /row-level security/)
  equals('nor changes a setting', asPerson(`update content_setting set value = '0.1' where key = 'outreach_reserve' returning key`, OLLY), '')
  refuses('nor calls a person\'s actions', asPerson(`select content_develop(gen_random_uuid())`, OLLY), /not on the n\.abl team/)
  equals('nor the posting accounts', asPerson(`select count(*) from content_account`, OLLY), 0)
  equals('nor the posts, numbers or clicks', asPerson(`select (select count(*) from content_post) + (select count(*) from content_metric) + (select count(*) from content_link_click)`, OLLY), 0)
  refuses('nor hands over a token', asPerson(`select content_account_set_token('${LIA}', 'tok-123456789')`, OLLY), /not on the n\.abl team/)
  refuses('nor records a post', asPerson(`select content_record_post(gen_random_uuid(), 'x', 'https://x.com/1')`, OLLY), /not on the n\.abl team/)
  refuses('signed out, the accounts are out of reach', asAnon(`select count(*) from content_account`), /permission denied/)
  section('Two brands: n.abl faceless, Alex on camera')
  for (const f of BRAND_SEEDS) allows(`${f} applies`, `\\i ${join(DIR, f)}`)
  allows('(and again over itself)', BRAND_SEEDS.map((f) => `\\i ${join(DIR, f)}`).join('\n'))
  equals('Alex\'s brand is there, on camera, building on n.abl\'s', `select name || ':' || (profile->>'camera') || ':' || (profile->>'inherits') || ':' || (profile->>'person') from content_brand where slug = 'alex'`, `${alexMemory.brand.name}:face:nabl:I`)
  equals('n.abl\'s own accounts are faceless', `select (profile->>'camera') || ':' || (profile->>'person') from content_brand where slug = 'nabl'`, 'faceless:we')
  equals('each brand has its own facts', `select string_agg(b.slug || '=' || (select count(*) from content_brand_fact f where f.brand_id = b.id and f.seeded), ',' order by b.slug) from content_brand b`,
    `alex=${alexMemory.facts.length},nabl=${memory.facts.length}`)
  equals('and its own pillars, each adding up to the whole', `select string_agg(b.slug || '=' || (select count(*) || '/' || sum(target_share) from content_pillar p where p.brand_id = b.id), ',' order by b.slug) from content_brand b`,
    `alex=${alexMemory.pillars.length}/1.000,nabl=${memory.pillars.length}/1.000`)
  const AB = val(`select id from content_brand where slug = 'alex'`)
  allows('Alex adds a personal Instagram beside n.abl\'s', asPerson(`
    insert into content_account (brand_id, platform, label, route) values ('${AB}', 'instagram', 'Alex on Instagram', 'by_hand')`))
  equals('(two Instagram accounts, one for each brand)', `select string_agg(b.slug || ':' || a.label, ',' order by b.slug) from content_account a join content_brand b on b.id = a.brand_id where a.platform = 'instagram' and a.active`,
    'alex:Alex on Instagram,nabl:n.abl on Instagram')
  allows('and a personal LinkedIn, with a token', asPerson(`
    insert into content_account (brand_id, platform, label, route, external_id) values ('${AB}', 'linkedin', 'Alex on LinkedIn', 'direct', 'urn:li:person:alex');
    select content_account_set_token(id, 'tok-ALEX-123456789') from content_account where brand_id = '${AB}' and platform = 'linkedin'`))
  allows('(a piece of Alex\'s for LinkedIn)', asPerson(`
    insert into content_item (brand_id, title, format, platforms) values ('${AB}', 'What I learned building a CRM this week', 'post', '{linkedin}');
    select content_develop(id) from content_item where title = 'What I learned building a CRM this week'`))
  const AP = val(`select id from content_item where title = 'What I learned building a CRM this week'`)
  approved('(made and approved)', AP, ['linkedin'])
  allows('(scheduled, and its time comes)', asPerson(`select content_schedule('${AP}', now() + interval '1 hour');`) + '\n' + due(AP))
  equals('it posts through Alex\'s LinkedIn, not n.abl\'s', asEngine(`
    create temp table alex_sent on commit drop as select * from content_due_posts(5);
    select string_agg(platform || '/' || external_account, ',') from alex_sent where item_id = '${AP}'`), 'linkedin/urn:li:person:alex')

  section('The engine\'s own Google project, and drafts by themselves')
  allows(`${OWN_KEY} applies`, `\\i ${join(DIR, OWN_KEY)}`)
  allows('(and again over itself)', `\\i ${join(DIR, OWN_KEY)}`)
  equals('every Gemini row on outreach\'s key has a twin on the engine\'s own key, once',
    `select (select count(*) from content_model where key_secret = 'GEMINI_CONTENT_API_KEY') || ':' || (select count(*) from content_model where provider = 'gemini' and key_secret = 'GEMINI_API_KEY')
       || ':' || (select count(*) from content_model a join content_model b on b.role = a.role and b.model = a.model and b.priority = a.priority and b.rpd = a.rpd and b.key_secret = 'GEMINI_API_KEY' where a.key_secret = 'GEMINI_CONTENT_API_KEY')`,
    (() => { const n = val(`select count(*) from content_model where provider = 'gemini' and key_secret = 'GEMINI_API_KEY'`); return `${n}:${n}:${n}` })())
  equals('on its own key the engine has the whole day: no reserve for outreach, and outreach\'s spent day is not its own',
    asEngine(`select content_model_budget('gemini', 'model-flash', 'GEMINI_CONTENT_API_KEY')->>'left'`), 250)
  allows('it records a call on its own key', asEngine(`select content_record_call('gemini', 'model-flash', 'GEMINI_CONTENT_API_KEY', false, false, 900, 200, 0, 0.001)`))
  equals('which counts against its own project only', `select (select used from outreach_model_usage where model = 'model-flash' and key_secret = 'GEMINI_CONTENT_API_KEY' and usage_day = outreach_quota_day())
       || ':' || (select used from outreach_model_usage where model = 'model-flash' and key_secret = 'GEMINI_API_KEY' and usage_day = outreach_quota_day())`, '1:151')
  equals('(and one is gone from its day)', asEngine(`select content_model_budget('gemini', 'model-flash', 'GEMINI_CONTENT_API_KEY')->>'left'`), 249)
  equals('planned pieces now arrive as drafts', `select (value ->> 'develop') || ':' || (note like '%drafts for approval%')::text from content_setting where key = 'auto_plan'`, 'true:true')
  refuses('develop is true or false, nothing else', asPerson(`update content_setting set value = value || '{"develop": "yes"}' where key = 'auto_plan'`), /auto_plan needs/)
  allows('(a piece of n.abl\'s being made, waiting on nobody yet)', asPerson(`
    insert into content_item (brand_id, title) values ('${BR}', 'A piece the plan is making');
    select content_develop(id) from content_item where title = 'A piece the plan is making'`) + `;\nreset role;\nupdate content_brand set planned_at = null`)
  const open = Number(val(`select count(*) from content_item where brand_id = '${BR}' and created_at > now() - interval '21 days'
    and state in ('idea', 'research', 'brief', 'draft', 'generation', 'quality_check', 'awaiting_approval')`))
  const ideas = Number(val(`select count(*) from content_item where brand_id = '${BR}' and created_at > now() - interval '21 days' and state = 'idea'`))
  const dueAt = (below, develop) => asPerson(`update content_setting set value = '{"on": true, "below": ${below}, "count": 4, "every_hours": 24, "develop": ${develop}}' where key = 'auto_plan'`)
    + `;\nreset role;\n` + asEngine(`select coalesce(bool_or(slug = 'nabl'), false)::text from content_plans_due()`)
  if (open > ideas) ok(`(n.abl has ${open} pieces waiting on the team, ${ideas} of them ideas)`)
  else bad('the plan check needs pieces in the making', `${open} open, ${ideas} ideas`)
  equals('with develop on, every piece up to the approval holds its place: as many as "below" and none is planned', dueAt(open, true), 'false')
  equals('one fewer than "below", and it is', dueAt(open + 1, true), 'true')
  equals('with develop off, only ideas count, as before', dueAt(ideas + 1, false) + '', 'true')
  equals('(and as many ideas as "below" is enough)', dueAt(ideas, false), 'false')
  allows('(back as it ships)', asPerson(`update content_setting set value = '{"on": true, "below": 3, "count": 4, "every_hours": 24, "develop": true}' where key = 'auto_plan'`))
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
