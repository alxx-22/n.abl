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
const memory = JSON.parse(readFileSync(join(ROOT, 'business', '19-content', 'brand-memory.json'), 'utf8'))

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
  if (!ENGINE || !SEEDS.length || !TEAM) throw new Error('the content migrations are missing')
  for (const f of [TEAM, ENGINE, ...SEEDS]) copyFileSync(join(MIGRATIONS, f), join(DIR, f))
  allows(`${TEAM} applies (the team check)`, `\\i ${join(DIR, TEAM)}`)
  allows(`${ENGINE} applies`, `\\i ${join(DIR, ENGINE)}`)
  for (const f of SEEDS) allows(`${f} applies`, `\\i ${join(DIR, f)}`)
  allows('both apply again over themselves (a replay changes nothing it should not)', [ENGINE, ...SEEDS].map((f) => `\\i ${join(DIR, f)}`).join('\n'))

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
  section('Signed in, not on the team')
  equals('(the team sees its pieces)', asPerson(`select (count(*) > 0)::text from content_item`), 'true')
  equals('an account that is not on the team reads no pieces', asPerson(`select count(*) from content_item`, OLLY), 0)
  equals('nor the brand memory', asPerson(`select count(*) from content_brand_fact`, OLLY), 0)
  equals('nor the model chains', asPerson(`select count(*) from content_model`, OLLY), 0)
  const BRAND = val(`select id from content_brand where slug = 'nabl'`)
  refuses('nor adds an idea', asPerson(`insert into content_item (brand_id, title) values ('${BRAND}', 'Not ours')`, OLLY), /row-level security/)
  equals('nor changes a setting', asPerson(`update content_setting set value = '0.1' where key = 'outreach_reserve' returning key`, OLLY), '')
  refuses('nor calls a person\'s actions', asPerson(`select content_develop(gen_random_uuid())`, OLLY), /not on the n\.abl team/)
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
