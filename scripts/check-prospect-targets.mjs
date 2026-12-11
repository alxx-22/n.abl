/* ============================================================
   UK-wide prospect targets: behavioural check of migration
   202612080001_prospect_uk_wide_by_sic_and_year.sql.

   Stands up a throwaway PostgreSQL cluster, builds the prospector's
   tables as they are on the live CRM project, seeds them with targets
   like the ones there now (twelve East Midlands town targets and a food
   hygiene target that is still running), applies the migration TWICE,
   and then checks what it is supposed to do:

     - the old targets are stopped and set aside, and keep their old filter
     - the territory is cleared and the size band is set
     - four UK-wide targets exist, and none of them is running
     - a UK-wide target is pulled one SIC code and one month at a time,
       in exactly the order puller.mjs ukUnits gives the editor
     - a finished unit is skipped; a unit is never written as a town
     - a town target still works
     - saving refuses what it should, and keeps what it should
     - nobody signed out can call any of it

   Why stub tables and not the full migration history: the history cannot
   be replayed on a clean database. Nineteen files depend on live tables
   that were never put in a migration (the same gap check-compliance-
   schema.mjs describes for the portal tables). So the tables here are
   built with the columns read from the live project on 8 December 2026.

   Needs PostgreSQL server binaries locally (initdb, pg_ctl, psql).
   Nothing here touches the live project.

   Usage: node scripts/check-prospect-targets.mjs
   ============================================================ */

import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync, existsSync, readdirSync, chmodSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ukUnits } from '../supabase/functions/lead-prospector/puller.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const MIGRATION = '202612080001_prospect_uk_wide_by_sic_and_year.sql'
const PORT = 55437
let pass = 0, fail = 0
const line = (s) => console.log(s)
const ok = (n) => { pass++; line(`  ✓ ${n}`) }
const bad = (n, d = '') => { fail++; line(`  ✗ ${n}${d ? ` — ${d}` : ''}`) }
const check = (n, cond, d = '') => (cond ? ok(n) : bad(n, d))

function pgBin() {
  for (const r of ['/usr/lib/postgresql', '/usr/local/pgsql', '/usr/pgsql']) {
    if (!existsSync(r)) continue
    for (const v of readdirSync(r).sort().reverse()) {
      const b = join(r, v, 'bin')
      if (existsSync(join(b, 'initdb'))) return b
    }
  }
  if (existsSync('/usr/bin/initdb')) return '/usr/bin'
  return null
}
const BIN = pgBin()
if (!BIN) {
  line('\n  · PostgreSQL server binaries not found — skipping.')
  line('    This check needs initdb/pg_ctl locally; it never touches the live project.\n')
  process.exit(0)
}

const AS_POSTGRES = process.getuid && process.getuid() === 0
const DIR = mkdtempSync(join(tmpdir(), 'nabl-prospect-targets-'))
const DATA = join(DIR, 'data')
const sh = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: 'utf8', stdio: 'pipe', ...opts })
const run = (cmdline) => (AS_POSTGRES ? sh('su', ['postgres', '-c', cmdline]) : sh('bash', ['-lc', cmdline]))

/* Every statement goes through a file: no shell quoting to get wrong. */
let nth = 0
function psql(sql) {
  const p = join(DIR, `q${++nth}.sql`)
  writeFileSync(p, sql)
  chmodSync(p, 0o644)
  return run(`${BIN}/psql -h ${DIR} -p ${PORT} -U postgres -X -At -q -v ON_ERROR_STOP=1 -f ${p}`)
}
const val = (sql) => psql(sql).trim()
const json = (sql) => { const v = val(sql); return v ? JSON.parse(v) : null }
function refuses(name, sql, expect) {
  try { psql(sql); bad(name, 'it was allowed') } catch (e) {
    const msg = String(e.stderr || e.message).replace(/\s+/g, ' ').trim()
    if (expect && !expect.test(msg)) bad(name, msg.slice(0, 160)); else ok(name)
  }
}
function allows(name, sql) {
  try { psql(sql); ok(name); return true } catch (e) {
    bad(name, String(e.stderr || e.message).replace(/\s+/g, ' ').trim().slice(0, 300)); return false
  }
}

/* The tables, with the live project's columns (information_schema,
   8 December 2026) and the constraints the migrations give them. */
const SCHEMA = `
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
set search_path = public, extensions;
do $$ begin
  if not exists (select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
end $$;
grant usage on schema public, extensions to anon, authenticated, service_role;
-- As on Supabase: every new function is executable by anon and authenticated
-- unless a migration revokes it. Without this, a revoke that misses anon
-- would look correct here.
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;

create table public.sales_leads (
  id uuid primary key default extensions.gen_random_uuid(),
  company text, subscriber_type_evidence text);

create table public.prospect_setting (key text primary key, value jsonb not null, note text);

create table public.prospect_target (
  id uuid primary key default extensions.gen_random_uuid(), name text not null,
  towns text[] not null default '{}', sic_codes text[] not null default '{}',
  incorporated_from date, incorporated_to date,
  company_types text[] not null default '{ltd,llp}',
  running boolean not null default false, active boolean not null default true,
  cursor jsonb not null default '{}'::jsonb, exhausted_towns text[] not null default '{}',
  pulled integer not null default 0, note text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  source text not null default 'companies_house', source_query jsonb not null default '{}'::jsonb,
  constraint prospect_target_sic_shape check (array_to_string(sic_codes, ',') ~ '^([0-9]{2,5}(,[0-9]{2,5})*)?$'),
  constraint prospect_target_source_known check (source in ('companies_house', 'fsa', 'osm')));
create unique index prospect_target_one_running on public.prospect_target (running) where running;

create table public.prospect_candidate (
  id uuid primary key default extensions.gen_random_uuid(),
  target_id uuid references public.prospect_target(id),
  company_number text unique, company_name text not null, company_type text, company_status text,
  incorporated_on date, sic_codes text[] not null default '{}', activity text, town text, postcode text,
  address text, register jsonb, website text, website_confirmed_by text[], website_outcome text,
  stage text not null default 'research', state jsonb not null default '{}'::jsonb,
  status text not null default 'queued', attempts integer not null default 0, claimed_at timestamptz,
  lead_score integer, services jsonb, error text, promoted_lead_id uuid,
  pulled_at timestamptz not null default now(), finished_at timestamptz,
  updated_at timestamptz not null default now(), note text,
  lookup_attempts integer not null default 0, lookup_claimed_at timestamptz,
  requeued boolean not null default false, source text not null default 'companies_house',
  source_ref text, source_detail jsonb, website_hint text, phone text, phone_source text);

create table public.prospect_knowledge (key text primary key, kind text not null, label text not null,
  body text not null, summary text, signals text, sha256 text not null, active boolean not null default true,
  updated_at timestamptz not null default now());
create table public.prospect_runs (id bigserial primary key, started_at timestamptz not null default now(),
  finished_at timestamptz, pulled integer not null default 0, stages integer not null default 0,
  finished integer not null default 0, detail jsonb, error text);
create table public.prospect_round (id bigserial primary key, candidate_id uuid not null, seq integer not null,
  stage text not null, from_agent text not null, to_agent text, model text, decision text not null,
  said text, guard text, created_at timestamptz not null default now());
create table public.outreach_model (role text not null, model text not null, priority integer not null,
  rpd integer not null, gap_ms integer not null default 4000, temperature numeric,
  active boolean not null default true, note text not null default '', key_secret text not null default 'GEMINI_API_KEY',
  primary key (role, model));
create table public.outreach_model_usage (usage_day date not null, model text not null, used integer not null default 0,
  observed_rpd integer, exhausted boolean not null default false, first_call_at timestamptz, last_call_at timestamptz,
  minute_limited integer not null default 0, key_secret text not null default 'GEMINI_API_KEY', resting_until timestamptz);
create function public.outreach_quota_day() returns date language sql stable as $$ select current_date $$;

-- The save function the migration replaces, so its drop is exercised.
create function public.prospect_save_target(
  p_id uuid, p_name text, p_towns text[], p_sic_codes text[], p_incorporated_from date default null,
  p_incorporated_to date default null, p_source text default 'companies_house', p_source_query jsonb default null)
returns uuid language sql as $$ select null::uuid $$;

-- What the live project holds today, near enough.
insert into public.prospect_setting (key, value) values
  ('territory_areas', '["NG","DE","LE11","B49","B50","CV37"]'),
  ('queue_low_water', '50'), ('pull_page_size', '50');

insert into public.prospect_target (name, towns, sic_codes, incorporated_from, pulled) values
  ('Test run Alcester', '{Alcester}', '{}', null, 12),
  ('Redditch-Alcester engineering', '{Redditch,Alcester}', '{25,28}', null, 40),
  ('Property lettings FM', '{Nottingham}', '{68}', null, 9),
  ('Alcester-side trades', '{Alcester,Studley}', '{43}', null, 30),
  ('Professional practices', '{Nottingham}', '{69,71}', null, 22),
  ('Notts wholesale', '{Nottingham}', '{46}', null, 5),
  ('Notts trades', '{Nottingham,Beeston}', '{43}', '2015-01-01', 1464),
  ('Stratford venues', '{Stratford-Upon-Avon}', '{56}', null, 3),
  ('Report practices', '{Nottingham}', '{69}', null, 8),
  ('Booked by phone', '{Nottingham}', '{96}', null, 6),
  ('Salons and barbers', '{Nottingham}', '{96020}', null, 4),
  ('Takeaways cafés restaurants', '{Nottingham}', '{56}', null, 11);
insert into public.prospect_target (name, source, source_query, running, cursor) values
  ('Sole traders test: Beeston takeaways', 'fsa', '{"authorities":[7844],"business_types":[7843]}', true, '{"7844:7843":3}');
insert into public.prospect_target (name, source, source_query, active) values
  ('Map test', 'osm', '{"kinds":["hairdresser"],"areas":["Alcester"]}', false);
`

const OLD_SEVEN = '{62011,62012,62020,62030,62090,63110,63120}'

try {
  if (AS_POSTGRES) {
    try { sh('id', ['postgres']) } catch { sh('useradd', ['-m', 'postgres']) }
    sh('chown', ['-R', 'postgres:postgres', DIR])
  }
  run(`${BIN}/initdb -D ${DATA} -U postgres --auth=trust`)
  run(`${BIN}/pg_ctl -D ${DATA} -o "-k ${DIR} -p ${PORT} -c listen_addresses=" -l ${join(DIR, 'log')} start`)
  for (let i = 0; i < 20; i++) { try { psql('select 1'); break } catch { sh('sleep', ['0.3']) } }

  psql(SCHEMA)
  const migration = readFileSync(join(ROOT, 'supabase/migrations', MIGRATION), 'utf8')

  line('\nMIGRATION')
  allows('applies to the live shape of the tables', migration)

  line('\nTHE OLD TARGETS')
  check('nothing is running any more (the Beeston food-register pull is stopped)',
    val(`select count(*) from public.prospect_target where running`) === '0')
  check('every target that existed is set aside, and none of the new ones is',
    val(`select count(*) from public.prospect_target where active`) === '4'
    && val(`select bool_and(not active) from public.prospect_target where name not like 'UK %'`) === 't')
  check('their rows, cursors and counts are kept: setting active brings one back as it was',
    val(`select pulled from public.prospect_target where name = 'Notts trades'`) === '1464'
    && val(`select cursor ->> '7844:7843' from public.prospect_target where source = 'fsa'`) === '3')
  check('each says why it was retired',
    val(`select bool_and(note like '%Retired 8 December 2026%') from public.prospect_target where name not like 'UK %'`) === 't')
  check('every old Companies House target keeps the seven codes it always refused',
    val(`select bool_and(exclude_sic = '${OLD_SEVEN}') from public.prospect_target where source = 'companies_house' and name not like 'UK %'`) === 't')
  check('  …and the food and map targets have no leave-out list',
    val(`select bool_and(exclude_sic = '{}') from public.prospect_target where source <> 'companies_house'`) === 't')

  line('\nSETTINGS')
  check('the territory is cleared', val(`select value::text from public.prospect_setting where key = 'territory_areas'`) === '[]')
  check('the size band is 5 to 250',
    val(`select value::text from public.prospect_setting where key = 'min_employees'`) === '5'
    && val(`select value::text from public.prospect_setting where key = 'max_employees'`) === '250')

  line('\nTHE NEW TARGETS')
  const fresh = json(`select jsonb_agg(jsonb_build_object('name', name, 'sic', sic_codes, 'from', incorporated_from,
    'to', incorporated_to, 'towns', towns, 'excl', exclude_sic, 'running', running, 'active', active) order by name)::text
    from public.prospect_target where name like 'UK %'`)
  check('four, one per niche', fresh.length === 4, fresh.map((t) => t.name).join(', '))
  check('all UK-wide (no towns), active, not running, nothing left out',
    fresh.every((t) => t.towns.length === 0 && t.active && !t.running && t.excl.length === 0))
  check('SaaS is 62012 and 58290 — not 62011, which is games',
    fresh.find((t) => t.name === 'UK B2B SaaS').sic.join() === '62012,58290')
  check('recruitment is 78109 and 78200 — 78100 does not exist',
    fresh.find((t) => t.name === 'UK tech recruitment').sic.join() === '78109,78200')
  check('every one stops at incorporations to the end of 2024, so accounts are filed',
    fresh.every((t) => t.to === '2024-12-31'))

  line('\nRUN TWICE')
  psql(`update public.prospect_target set active = true where name = 'Notts trades';
        update public.prospect_setting set value = '["NG"]' where key = 'territory_areas';
        update public.prospect_target set exclude_sic = '{}' where name = 'Notts wholesale';`)
  allows('applies a second time', migration)
  check('a target brought back is not retired again',
    val(`select active from public.prospect_target where name = 'Notts trades'`) === 't')
  check('a territory set since is not cleared again',
    val(`select value::text from public.prospect_setting where key = 'territory_areas'`) === '["NG"]')
  check('a leave-out list changed since is not overwritten',
    val(`select exclude_sic::text from public.prospect_target where name = 'Notts wholesale'`) === '{}')
  check('no target is added twice', val(`select count(*) from public.prospect_target where name like 'UK %'`) === '4')
  psql(`update public.prospect_target set active = false where name = 'Notts trades';`)

  line('\nPULLING UK-WIDE')
  check('nothing runs until someone presses Run', val(`select public.prospect_pull_plan() is null`) === 't')
  const saas = val(`select id from public.prospect_target where name = 'UK B2B SaaS'`)
  allows('the SaaS target starts with no towns', `select public.prospect_start('${saas}')`)
  const p1 = json(`select public.prospect_pull_plan()::text`)
  check('the first unit is the newest month of the first code',
    p1 && p1.unit === '62012:2024-12' && p1.start_index === 0 && !('town' in p1), JSON.stringify(p1))
  check('  …from Companies House, with the target\'s leave-out list', p1.source === 'companies_house' && Array.isArray(p1.exclude_sic))

  const rows = JSON.stringify([
    { company_number: 'SC000001', company_name: 'NO TOWN SOFTWARE LTD', company_type: 'ltd', company_status: 'active', incorporated_on: '2024-12-02', sic_codes: ['62012'], activity: '62012 - x', town: null, postcode: null, address: null },
    { company_number: '15000002', company_name: 'LONDON SOFTWARE LTD', company_type: 'ltd', company_status: 'active', incorporated_on: '2024-12-03', sic_codes: ['62012'], activity: '62012 - x', town: 'London', postcode: 'EC1A 1BB', address: '1 X St' },
  ])
  check('a page goes in', val(`select public.prospect_insert_candidates('${saas}', '62012:2024-12', 50, false, '${rows}'::jsonb)`) === '2')
  check('a unit is never written as a company\'s town',
    val(`select coalesce(town, '(none)') from public.prospect_candidate where company_number = 'SC000001'`) === '(none)')
  check('  …a town the register gives is kept', val(`select town from public.prospect_candidate where company_number = '15000002'`) === 'London')
  check('the cursor is keyed by the unit', val(`select cursor ->> '62012:2024-12' from public.prospect_target where id = '${saas}'`) === '50')
  check('the unit read least far comes next: the other code, same month',
    json(`select public.prospect_pull_plan()::text`).unit === '58290:2024-12')
  val(`select public.prospect_insert_candidates('${saas}', '58290:2024-12', 0, true, '[]'::jsonb)`)
  const p3 = json(`select public.prospect_pull_plan()::text`)
  check('a finished unit is skipped, and the next newest month comes up', p3.unit === '62012:2024-11', p3.unit)

  /* The order, unit by unit, against the one the editor shows. */
  const ord = val(`select public.prospect_save_target(null, 'Order check', '{}', '{62012,58290}', '2023-11-01', '2024-02-29')`)
  psql(`select public.prospect_start('${ord}')`)
  const seen = []
  for (let i = 0; i < 20; i++) {
    const p = json(`select public.prospect_pull_plan()::text`)
    if (!p) break
    seen.push(p.unit)
    val(`select public.prospect_insert_candidates('${ord}', '${p.unit}', 0, true, '[]'::jsonb)`)
  }
  const expected = ukUnits(['62012', '58290'], { from: '2023-11-01', to: '2024-02-29' })
  check('the database reads units in exactly the order puller.mjs ukUnits gives the editor',
    seen.join() === expected.join(), `db ${seen.join()} / js ${expected.join()}`)
  check('  …and stops when every unit is done', seen.length === 8)

  line('\nA TOWN TARGET STILL WORKS')
  const town = val(`select public.prospect_save_target(null, 'Town check', '{nottingham}', '{43}', null, null, 'companies_house', null, '{62}')`)
  psql(`select public.prospect_start('${town}')`)
  const pt = json(`select public.prospect_pull_plan()::text`)
  check('it is pulled by town', pt && pt.town === 'Nottingham' && !('unit' in pt), JSON.stringify(pt))
  check('  …with its leave-out list', pt.exclude_sic.join() === '62')
  val(`select public.prospect_insert_candidates('${town}', 'Nottingham', 50, false, '[{"company_number":"01000003","company_name":"NOTTS BUILDER LTD","town":null}]'::jsonb)`)
  check('  …and a company with no locality takes the town it was found in',
    val(`select town from public.prospect_candidate where company_number = '01000003'`) === 'Nottingham')

  line('\nSAVING')
  refuses('a UK-wide target with no SIC code is refused',
    `select public.prospect_save_target(null, 'Everything', '{}', '{}')`, /at least one SIC code/)
  refuses('a leave-out code that is not two to five digits is refused',
    `select public.prospect_save_target(null, 'Bad', '{}', '{62012}', null, null, 'companies_house', null, '{6x}')`, /leave out are two to five digits/)
  refuses('a postcode in the towns is refused, not dropped (dropped, it would mean the whole UK)', `select public.prospect_save_target(null, 'Bad', '{NG7}', '{43}')`, /a town, not a postcode/)
  psql(`select public.prospect_save_target('${saas}', 'UK B2B SaaS', '{}', '{62012,58290}', '2012-01-01', '2024-12-31')`)
  check('saving without a leave-out list keeps the place and the finished units',
    val(`select cursor ->> '62012:2024-12' from public.prospect_target where id = '${saas}'`) === '50'
    && val(`select '58290:2024-12' = any (exhausted_towns) from public.prospect_target where id = '${saas}'`) === 't')
  psql(`select public.prospect_save_target('${town}', 'Town check', '{Nottingham}', '{43}')`)
  check('  …and keeps the list it has', val(`select exclude_sic::text from public.prospect_target where id = '${town}'`) === '{62}')
  psql(`select public.prospect_save_target('${saas}', 'UK B2B SaaS', '{}', '{62012,58290}', '2012-01-01', '2024-12-31', 'companies_house', null, '{63120}')`)
  check('changing the leave-out list starts the search again from page one',
    val(`select cursor::text from public.prospect_target where id = '${saas}'`) === '{}'
    && val(`select cardinality(exhausted_towns) from public.prospect_target where id = '${saas}'`) === '0'
    && val(`select exclude_sic::text from public.prospect_target where id = '${saas}'`) === '{63120}')
  psql(`insert into public.prospect_target (name) values ('Nowhere')`)
  refuses('a Companies House target with neither towns nor codes cannot start',
    `select public.prospect_start((select id from public.prospect_target where name = 'Nowhere'))`, /somewhere to look/)
  check('the old eight-argument save is gone',
    val(`select count(*) from pg_proc where proname = 'prospect_save_target'`) === '1'
    && val(`select pronargs from pg_proc where proname = 'prospect_save_target'`) === '9')

  line('\nTHE LEAD GEN TAB')
  const dash = json(`select public.prospect_dashboard()::text`)
  check('it lists only active targets', dash.targets.every((t) => !/^(Notts|Test run|Sole traders)/.test(t.name)), dash.targets.map((t) => t.name).join(', '))
  check('  …each with its leave-out list', dash.targets.every((t) => Array.isArray(t.exclude_sic)))

  line('\nWHO MAY CALL IT')
  const can = (role, fn) => val(`select has_function_privilege('${role}', 'public.${fn}', 'execute')`) === 't'
  const SIGS = ['prospect_pull_plan()', 'prospect_insert_candidates(uuid, text, integer, boolean, jsonb)',
    'prospect_save_target(uuid, text, text[], text[], date, date, text, jsonb, text[])', 'prospect_start(uuid)', 'prospect_dashboard()']
  check('nobody signed out can call any of them', SIGS.every((s) => !can('anon', s)), SIGS.filter((s) => can('anon', s)).join(', '))
  check('the team can save, start and read', ['prospect_save_target(uuid, text, text[], text[], date, date, text, jsonb, text[])', 'prospect_start(uuid)', 'prospect_dashboard()'].every((s) => can('authenticated', s)))
  check('  …but only the edge function plans and inserts a pull',
    !can('authenticated', 'prospect_pull_plan()') && !can('authenticated', 'prospect_insert_candidates(uuid, text, integer, boolean, jsonb)'))

  line('\nTHE AGENTS JUDGE FOR B2B SALES TEAMS (202612090001 and the knowledge it pairs with)')
  psql(`
create table public.prospect_prompt (key text primary key, temperature numeric not null default 0.3, body text not null, updated_at timestamptz not null default now());
insert into public.prospect_prompt (key, body) values
  ('research', 'You are the research agent in a small team deciding whether a local business is worth a first letter from n.abl, a technology implementation partner for small businesses around Nottingham and Alcester.'),
  ('signals', 'You are the signals agent. Strong on its own: a form to download, fill in and send back.'),
  ('research_review', 'You are the research agent again. A promise kept by hand such as a quote within 48 hours.'),
  ('sales', 'You are the sales agent for n.abl.');
create table public.outreach_vocabulary (dimension text not null, term text not null, active boolean not null default true);
insert into public.outreach_vocabulary (dimension, term) values
  ('capability', 'ai'), ('capability', 'automation'), ('capability', 'data_analytics'), ('capability', 'software'), ('capability', 'web'), ('capability', 'training_support');
insert into public.prospect_setting (key, value, note) values ('service_focus', '["ai", "web"]', 'old') on conflict (key) do update set value = excluded.value;
`)
  const agents = readFileSync(join(ROOT, 'supabase/migrations', '202612090001_prospect_agents_judge_for_b2b_sales_teams.sql'), 'utf8')
  const manifest = JSON.parse(readFileSync(join(ROOT, 'business/knowledge/services/manifest.json'), 'utf8'))
  const knowledge = readFileSync(join(ROOT, 'supabase/migrations', manifest.migration), 'utf8')
  for (let i = 0; i < 2; i++) { psql(agents); psql(knowledge) }
  check('both apply, and apply twice', true)
  const body = (k) => val(`select body from public.prospect_prompt where key = '${k}'`)
  check('no prompt still talks of local firms, letters or Nottingham',
    ['research', 'signals', 'research_review'].every((k) => !/Nottingham|Alcester|local business|first letter|form to download/i.test(body(k))))
  check('  …the research agent is told who we sell to and to separate a recruiter\'s client vacancies from its own hiring',
    /AI for B2B sales teams/.test(body('research')) && /clients' vacancies, not its own hiring/.test(body('research')))
  check('  …the signals agent hears that a software, IT or SaaS company is a customer, not a competitor',
    /A software, IT or SaaS company is not a competitor/.test(body('signals')))
  check('  …and every answer shape the validators read is unchanged',
    ['"facts"', '"unknowns"', '"register_key"'].every((k) => body('research').includes(k))
    && ['"signals"', '"points_to"', '"caution"', '"sector"', '"promote"'].every((k) => body('signals').includes(k))
    && ['"verdicts"', 'stands|overreach'].every((k) => body('research_review').includes(k)))
  check('  …and a prompt it does not rewrite is left alone', body('sales') === 'You are the sales agent for n.abl.')
  check('we lead with the sales co-pilot and the agentic CRM',
    val(`select value::text from public.prospect_setting where key = 'service_focus'`) === '["ai", "software"]')
  const who = val(`select body from public.prospect_knowledge where key = 'who-we-sell-to'`)
  check('the agents\' brief is UK-wide and for the four niches',
    !/Nottingham|Alcester|5 to 25/.test(who) && /Anywhere in the UK/.test(who) && /Tech recruitment agencies/.test(who))
  check('  …and no longer refuses a software or IT company',
    !/Itself an IT, software or web business/.test(who)
    && !/itself an IT, software or web firm: 0/.test(val(`select body from public.prospect_knowledge where key = 'scoring'`)))
  check('  …and all five services are loaded and active',
    val(`select count(*) from public.prospect_knowledge where kind = 'service' and active`) === '5')

  line('\nTHE LEAD WRITER (202612090300)')
  psql(`alter table public.prospect_prompt add column if not exists note text;
    create schema if not exists auth;
    create or replace function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;`)
  const writer = readFileSync(join(ROOT, 'supabase/migrations', '202612090300_lead_writer.sql'), 'utf8')
  for (let i = 0; i < 2; i++) psql(writer)
  check('it applies, and applies twice', true)
  check('  …15 model rows, none for a prospect_ role on the writer\'s key',
    val(`select count(*) from public.outreach_model where role like 'lead\\_%'`) === '15'
    && val(`select count(*) from public.outreach_model where role = 'lead_qualify' and key_secret = 'GEMINI_API_KEY'`) === '0')
  check('  …the three prompts, and the headcount floor', ['lead_qualify', 'lead_email', 'lead_critic'].every((k) => val(`select count(*) from public.prospect_prompt where key = '${k}'`) === '1')
    && val(`select value::text from public.prospect_setting where key = 'refuse_below_employees'`) === '3')
  const tgt = val(`select id from public.prospect_target where name = 'UK B2B SaaS'`)
  psql(`insert into public.prospect_candidate (target_id, company_number, company_name, status, lead_score, finished_at, state) values
    ('${tgt}', 'W1', 'GOOD FIT LTD', 'scored', 62, now(), '{"facts":[{"id":"f1","fact":"Sells to IT teams","source":"page"}]}'),
    ('${tgt}', 'W2', 'LOW SCORE LTD', 'scored', 30, now(), '{}'),
    ('${tgt}', 'W3', 'OLD LOCAL LTD', 'scored', 80, '2026-10-01', '{}'),
    ('${tgt}', 'W4', 'STILL WORKING LTD', 'working', 70, null, '{}')`)
  const first = JSON.parse(val(`select public.lead_writer_next()::text`))
  check('the next draft is the scored company over the floor, with what the function needs',
    first?.candidate?.company_name === 'GOOD FIT LTD' && first.stage === 'enrich' && first.candidate.state.facts[0].id === 'f1' && first.candidate.target === 'UK B2B SaaS')
  check('  …only that one came in: not under the score, not before writer_since, not unfinished',
    val(`select count(*) from public.lead_draft`) === '1')
  check('  …and while it is claimed, nothing else is handed out', val(`select coalesce(public.lead_writer_next()::text, 'none')`) === 'none')
  psql(`select public.lead_writer_save('${first.id}', '{"stage":"write","priority":"P1","recipient":{"first_name":"Jane"},"models":{"qualify":"m1"}}')`)
  psql(`select public.lead_writer_save('${first.id}', '{"body":"Hi {first_name},\\n\\nYour roles.","models":{"write":"m2"}}')`)
  const row = JSON.parse(val(`select public.lead_writer_row('${first.id}')::text`))
  check('saving merges: the stage, the priority and both models are kept',
    row.stage === 'write' && row.priority === 'P1' && row.models.qualify === 'm1' && row.models.write === 'm2' && row.claimed_at)
  psql(`select public.lead_writer_save('${first.id}', '{"attempt":1,"error":"x","release":true}')`)
  check('  …an attempt counts, the error is kept and the claim let go',
    val(`select attempts || ':' || error || ':' || (claimed_at is null) from public.lead_draft where id = '${first.id}'`) === '1:x:true')
  refuses('a stage it does not know is refused', `select public.lead_writer_save('${first.id}', '{"stage":"sent"}')`, /lead_draft_stage/)
  const wdash = JSON.parse(val(`select public.lead_writer_dashboard()::text`))
  check('the dashboard fills the first name in for Alex', wdash.drafts[0].body.startsWith('Hi Jane,') && wdash.counts['P1:working'] === 1)
  psql(`select public.lead_feedback_add('${first.id}', 'email', 'bad', 'Too generic')`)
  refuses('feedback must say what it is about', `select public.lead_feedback_add('${first.id}', 'vibes', 'bad', 'x')`, /lead_feedback_about/)
  check('  …and shows the feedback with the draft', JSON.parse(val(`select public.lead_writer_dashboard()::text`)).drafts[0].feedback[0].comment === 'Too generic')
  const WSIGS = ['lead_writer_config()', 'lead_writer_next()', 'lead_writer_row(uuid)', 'lead_writer_save(uuid, jsonb)', 'lead_writer_dashboard(integer)', 'lead_feedback_add(uuid, text, text, text)']
  check('nobody signed out can call any writer function', WSIGS.every((x) => !can('anon', x)), WSIGS.filter((x) => can('anon', x)).join(', '))
  check('  …the team reads the dashboard and leaves feedback, nothing else',
    can('authenticated', WSIGS[4]) && can('authenticated', WSIGS[5]) && WSIGS.slice(0, 4).every((x) => !can('authenticated', x)))
  check('  …and the tables themselves are closed to both', val(`select has_table_privilege('authenticated', 'public.lead_draft', 'select') or has_table_privilege('anon', 'public.lead_feedback', 'insert')`) === 'f')

  line('\nLEAD WRITER TUNING (202612090500)')
  const tuning = readFileSync(join(ROOT, 'supabase/migrations', '202612090500_lead_writer_tuning.sql'), 'utf8')
  for (let i = 0; i < 2; i++) psql(tuning)
  check('it applies, and applies twice: three v2 prompts', val(`select count(*) from public.prospect_prompt where key like 'lead\\_%' and note like '%(v2)'`) === '3')
  check('  …no closing line in the email prompt to copy word for word', !/Is that already sorted, or worth a look|Would it be a bad idea to show you/.test(val(`select body from public.prospect_prompt where key = 'lead_email'`)))
  check('  …the critic marks an unmeasured time on their work as untrue', /is invented: true is 1/.test(val(`select body from public.prospect_prompt where key = 'lead_critic'`)))
  check('  …the models that answer go first', val(`select string_agg(role || '=' || model, ',' order by role) from public.outreach_model where role like 'lead\\_%' and priority = 10`) === 'lead_critic=gemini-3.5-flash,lead_email=gemini-3.6-flash,lead_qualify=gemini-3.6-flash')
  check('  …the writer takes 36 and up, and the SaaS search reads 2013 to 2021',
    val(`select value::text from public.prospect_setting where key = 'writer_min_score'`) === '36'
    && val(`select incorporated_from || ':' || incorporated_to from public.prospect_target where name = 'UK B2B SaaS'`) === '2013-01-01:2021-12-31')

  line('\nLEAD PROMPTS v3 (202612090600)')
  for (let i = 0; i < 2; i++) psql(readFileSync(join(ROOT, 'supabase/migrations', '202612090600_lead_prompts_v3.sql'), 'utf8'))
  check('it applies, and applies twice: three v3 prompts', val(`select count(*) from public.prospect_prompt where key like 'lead\\_%' and note like '%(v3)'`) === '3')
  check('  …the triage looks for two facts that imply strain, the writer for the firm\'s size',
    /join two facts that together imply strain/.test(val(`select body from public.prospect_prompt where key = 'lead_qualify'`))
    && /Never list three things/.test(val(`select body from public.prospect_prompt where key = 'lead_email'`)))

  line('\nLEAD PROMPTS v4 (202612090700)')
  for (let i = 0; i < 2; i++) psql(readFileSync(join(ROOT, 'supabase/migrations', '202612090700_lead_prompts_v4.sql'), 'utf8'))
  check('it applies, and applies twice: the email and the critic at v4, the triage at v3',
    val(`select string_agg(key || '=' || right(note, 4), ',' order by key) from public.prospect_prompt where key like 'lead\\_%'`) === 'lead_critic=(v4),lead_email=(v4),lead_qualify=(v3)')
  check('  …four example emails set the bar, and the critic\'s edits must keep its own rules',
    (val(`select body from public.prospect_prompt where key = 'lead_email'`).match(/^subject: /gm) ?? []).length === 4
    && /Every edit must itself keep every rule/.test(val(`select body from public.prospect_prompt where key = 'lead_critic'`)))

  line('\nLEAD EMAIL EXAMPLES v5 (202612091100)')
  for (let i = 0; i < 2; i++) psql(readFileSync(join(ROOT, 'supabase/migrations', '202612091100_lead_email_examples_v5.sql'), 'utf8'))
  const v5 = val(`select body from public.prospect_prompt where key = 'lead_email'`)
  check('it applies, and applies twice: the email at v5, still four examples',
    val(`select right(note, 4) from public.prospect_prompt where key = 'lead_email'`) === '(v5)' && (v5.match(/^subject: /gm) ?? []).length === 4)
  check('  …and no example is drawn from a lead in the run any more',
    !/Vincere|measurable assurance|600-odd/i.test(v5) && /the resourcer advert/.test(v5) && /qbr decks/.test(v5))

  line('\nLEAD TRIAGE HOOKS v4 (202612091200)')
  for (let i = 0; i < 2; i++) psql(readFileSync(join(ROOT, 'supabase/migrations', '202612091200_lead_qualify_hooks_v4.sql'), 'utf8'))
  const tq = val(`select body from public.prospect_prompt where key = 'lead_qualify'`)
  check('it applies, and applies twice: the triage at v4',
    val(`select right(note, 4) from public.prospect_prompt where key = 'lead_qualify'`) === '(v4)')
  check('  …its examples are invented, and size against output is named as the template to avoid',
    !/600\+ placements|measurable assurance/i.test(tq) && /a lot for a team of eight/.test(tq) && /home-page headline or tagline/.test(tq))

  line('\nHOOKS BEYOND THEIR WEBSITE (202612091300)')
  for (let i = 0; i < 2; i++) psql(readFileSync(join(ROOT, 'supabase/migrations', '202612091300_lead_hooks_beyond_their_website.sql'), 'utf8'))
  const q5 = val(`select body from public.prospect_prompt where key = 'lead_qualify'`)
  const e6 = val(`select body from public.prospect_prompt where key = 'lead_email'`)
  check('it applies, and applies twice: the triage at v5, the email at v6, each change made once',
    val(`select string_agg(key || '=' || right(note, 4), ',' order by key) from public.prospect_prompt where key in ('lead_email', 'lead_qualify')`) === 'lead_email=(v6),lead_qualify=(v5)'
    && (q5.match(/strength 2 at most however precisely/g) ?? []).length === 1 && (e6.match(/where things pile up/g) ?? []).length === 1)

  line('\nA SOFTWARE COMPANY\'S HOOK IS HOW IT SELLS (202612091500)')
  for (let i = 0; i < 2; i++) psql(readFileSync(join(ROOT, 'supabase/migrations', '202612091500_lead_hooks_how_they_sell.sql'), 'utf8'))
  const q6 = val(`select body from public.prospect_prompt where key = 'lead_qualify'`)
  const e7 = val(`select body from public.prospect_prompt where key = 'lead_email'`)
  check('it applies, and applies twice: the triage at v6, the email at v7, each change made once',
    val(`select string_agg(key || '=' || right(note, 4), ',' order by key) from public.prospect_prompt where key in ('lead_email', 'lead_qualify')`) === 'lead_email=(v7),lead_qualify=(v6)'
    && (q6.match(/features are the problems its customers have/g) ?? []).length === 1 && (e7.match(/Never open on a general claim about their trade/g) ?? []).length === 1)
  check('  …the example the emails copied is gone', !/Signage jobs seem to stall/.test(e7) && !/where things pile up, the way/.test(e7))

  line('\nTHE EMAIL HAS THREE SHAPES (202612091600)')
  for (let i = 0; i < 2; i++) psql(readFileSync(join(ROOT, 'supabase/migrations', '202612091600_lead_email_shapes.sql'), 'utf8'))
  const e8 = val(`select body from public.prospect_prompt where key = 'lead_email'`)
  const c5 = val(`select body from public.prospect_prompt where key = 'lead_critic'`)
  check('it applies, and applies twice: the email at v8, the critic at v5, each change made once',
    val(`select string_agg(key || '=' || right(note, 4), ',' order by key) from public.prospect_prompt where key in ('lead_email', 'lead_critic')`) === 'lead_critic=(v5),lead_email=(v8)'
    && (e8.match(/Keep the shape you were given/g) ?? []).length === 1 && (c5.match(/One plain line on the one job Alex/g) ?? []).length === 1)
  check('  …the email knows the three shapes and shows one example of each',
    ['DETAIL, QUESTION, WHY YOU ASK', 'QUESTION FIRST', 'DETAIL, GUESS, OFFER'].every((k) => (e8.match(new RegExp(k, 'g')) ?? []).length === 2))
  check('  …the example question the emails copied is gone, and "usually" is banned', !/at your end\?/.test(e8) && /no "usually", "typically"/.test(e8))
  check('  …the critic marks against 40 to 80 words', /brief: 40 to 80 words/.test(c5) && !/50 to 90/.test(c5))
  check('  …the critic is still the one the writer ran with, edits included', /Every edit must itself keep every rule/.test(c5) && /is invented: true is 1/.test(c5))

  line('\nJOB SIGNALS (202612090400)')
  const jobs = readFileSync(join(ROOT, 'supabase/migrations', '202612090400_job_signals.sql'), 'utf8')
  for (let i = 0; i < 2; i++) psql(jobs)
  check('it applies, and applies twice, with one holding target that cannot be started',
    val(`select count(*) from public.prospect_target where name = 'UK companies hiring sellers (job boards)' and not running`) === '1')
  check('  …a board gets its daily allowance and no more',
    val(`select coalesce(public.job_signal_board_next('reed', 2)::text, 'null') || ',' || coalesce(public.job_signal_board_next('reed', 2)::text, 'null') || ',' || coalesce(public.job_signal_board_next('reed', 2)::text, 'null')`) === '0,1,null')
  const adRows = JSON.stringify([
    { id: 'r1', employer: 'Acme Analytics Ltd', key: 'ACME ANALYTICS', title: 'SDR', kind: 'sdr', posted: '2026-12-01' },
    { id: 'r2', employer: 'ACME ANALYTICS LIMITED', key: 'ACME ANALYTICS', title: 'Head of Sales', kind: 'leader', posted: '2026-12-03' },
    { id: 'r3', employer: 'Twin Co', key: 'TWIN', title: 'AE', kind: 'ae' }]).replace(/'/g, "''")
  check('adverts are saved once each', val(`select public.job_signal_save('reed', '${adRows}')`) === '3' && val(`select public.job_signal_save('reed', '${adRows}')`) === '0')
  const jtodo = JSON.parse(val(`select public.job_signal_unmatched(10)::text`))
  check('  …and come back one row per employer, most adverts first', jtodo.length === 2 && jtodo[0].key === 'ACME ANALYTICS' && jtodo[0].adverts === 2)
  const jcand = val(`select public.job_signal_resolve('ACME ANALYTICS', 'matched', 'one live company', '{"company_number":"JS1","company_name":"ACME ANALYTICS LIMITED","company_type":"ltd"}')`)
  check('a matched employer is queued for the agents, first in line',
    val(`select status || ':' || requeued || ':' || source_ref || ':' || t.name from public.prospect_candidate c join public.prospect_target t on t.id = c.target_id where c.id = '${jcand}'`) === 'queued:true:job_board:UK companies hiring sellers (job boards)')
  check('  …and both its adverts point at it', val(`select count(*) from public.job_signal where candidate_id = '${jcand}' and status = 'matched'`) === '2')
  psql(`select public.job_signal_resolve('TWIN', 'ambiguous', '2 live companies share that name', null)`)
  psql(`select public.job_signal_save('adzuna', '[{"id":"a9","employer":"Twin Co Ltd","key":"TWIN","title":"BDM"}]')`)
  check('an employer seen before is settled without a second search', val(`select public.job_signal_unmatched(10)::text`) === '[]'
    && val(`select status from public.job_signal where external_id = 'a9'`) === 'ambiguous')
  psql(`select public.job_signal_save('reed', '[{"id":"r4","employer":"Acme Analytics","key":"ACME ANALYTICS","title":"Account Executive"}]'); select public.job_signal_unmatched(10);`)
  check('  …a new advert from a matched company joins it', val(`select candidate_id from public.job_signal where external_id = 'r4'`) === jcand)
  psql(`insert into public.lead_draft (candidate_id) values ('${jcand}')`)
  const jads = JSON.parse(val(`select public.lead_writer_row(id)::text from public.lead_draft where candidate_id = '${jcand}'`)).candidate.job_ads
  check('the lead writer reads the adverts, newest first', jads.length === 3 && jads[0].title === 'Head of Sales')
  refuses('the LinkedIn upload needs a signed-in person', `select public.job_signal_upload('[]')`, /sign in first/)
  const JSIGS = ['job_signals_config()', 'job_signal_board_next(text, integer)', 'job_signal_save(text, jsonb)', 'job_signal_unmatched(integer)', 'job_signal_resolve(text, text, text, jsonb)', 'job_signal_upload(jsonb)']
  check('nobody signed out can call any of them', JSIGS.every((x) => !can('anon', x)), JSIGS.filter((x) => can('anon', x)).join(', '))
  check('  …the team can only upload', can('authenticated', 'job_signal_upload(jsonb)') && JSIGS.slice(0, 5).every((x) => !can('authenticated', x)))

  line('\nLEAD WRITER ENRICHES WHILE THE MODELS REST (202612091400)')
  for (let i = 0; i < 2; i++) psql(readFileSync(join(ROOT, 'supabase/migrations', '202612091000_lead_writer_flash_preview_fallback.sql'), 'utf8'))
  for (let i = 0; i < 2; i++) psql(readFileSync(join(ROOT, 'supabase/migrations', '202612091400_lead_writer_enriches_while_models_rest.sql'), 'utf8'))
  check('it applies, and applies twice; the critique keeps the writer\'s key and the research key stays the lookup\'s',
    val(`select count(*) from public.outreach_model where role like 'lead\\_%' and key_secret = 'GEMINI_RESEARCH_API_KEY'`) === '0')
  psql(`update public.lead_draft set claimed_at = null`)
  const enr = JSON.parse(val(`select coalesce(public.lead_writer_next('enrich')::text, 'null')`))
  check('asked for the enrich step only, it passes over the older draft at another stage',
    enr?.stage === 'enrich' && enr?.candidate?.company_name === 'ACME ANALYTICS LIMITED')
  check('  …and has nothing more once that one is claimed', val(`select coalesce(public.lead_writer_next('enrich')::text, 'none')`) === 'none')
  check('  …asked for any stage, it still hands out the oldest', JSON.parse(val(`select public.lead_writer_next()::text`))?.stage === 'write')
  check('  …the old form is gone, and nobody signed in or out can call the new one',
    val(`select to_regprocedure('public.lead_writer_next()') is null`) === 't'
    && !can('anon', 'lead_writer_next(text)') && !can('authenticated', 'lead_writer_next(text)') && can('service_role', 'lead_writer_next(text)'))

  line('\nTHE WRITER ON THE LIVE MODELS (202612111900)')
  const liveSql = readFileSync(join(ROOT, 'supabase/migrations', '202612111900_lead_writer_live_models.sql'), 'utf8')
  for (let i = 0; i < 2; i++) psql(liveSql)
  check('it applies, and applies twice, putting a Live model first in every lead_ chain',
    val(`select string_agg(role || '=' || model, ',' order by role) from (select distinct on (role) role, model from public.outreach_model where role like 'lead\\_%' and active order by role, priority) x`)
      === 'lead_critic=gemini-3.8-live-extended-thinking,lead_email=gemini-3.8-live-extended-thinking,lead_qualify=gemini-4-live')
  check('  …nine Live rows, the Flash chain kept behind them',
    val(`select count(*) from public.outreach_model where role like 'lead\\_%' and model like '%live%'`) === '9'
    && val(`select min(priority) from public.outreach_model where role like 'lead\\_%' and model not like '%live%'`) === '10')
  check('  …qualify keeps the discovery key, writing and critique the writer\'s',
    val(`select count(*) from public.outreach_model where model like '%live%' and ((role = 'lead_qualify') <> (key_secret = 'GEMINI_DISCOVERY_API_KEY'))`) === '0')
  const liveCfg = JSON.parse(val(`select public.lead_writer_config()::text`))
  check('the writer is told each model\'s thinking level', liveCfg.models.lead_email[0].thinking === 'high'
    && liveCfg.models.lead_qualify.find((m) => m.model === 'gemini-3.8-live').thinking === 'none'
    && liveCfg.models.lead_email.some((m) => /flash/.test(m.model) && m.thinking === null))
  refuses('  …and a level the API does not have is refused',
    `update public.outreach_model set thinking = 'max' where role = 'lead_email' and model = 'gemini-4-live'`, /outreach_model_thinking_level/)
  check('  …nobody signed in or out can read the config', !can('anon', 'lead_writer_config()') && !can('authenticated', 'lead_writer_config()') && can('service_role', 'lead_writer_config()'))

  line('\nTHE EMAIL SAYS WHO ALEX IS (202612111910)')
  const whoSql = readFileSync(join(ROOT, 'supabase/migrations', '202612111910_lead_email_who_alex_is.sql'), 'utf8')
  for (let i = 0; i < 2; i++) psql(whoSql)
  const e9 = val(`select body from public.prospect_prompt where key = 'lead_email'`)
  const c6 = val(`select body from public.prospect_prompt where key = 'lead_critic'`)
  check('it applies, and applies twice, giving the writer the facts about Alex and nothing more',
    (e9.match(/WHO ALEX IS/g) ?? []).length === 1 && /two years at Hewlett Packard Enterprise \(HPE\) building AI tools for its sales teams/.test(e9))
  check('  …no example says "agents" or quotes an HPE figure', !/build agents|I build agents|90-person|560 hours/.test(e9.slice(e9.indexOf('THE STANDARD'))))
  check('  …the three shapes and the JSON answer are kept', ['DETAIL, QUESTION, WHY YOU ASK', 'QUESTION FIRST', 'DETAIL, GUESS, OFFER'].every((k) => (e9.match(new RegExp(k, 'g')) ?? []).length === 2)
    && /"hook_used": "h1"/.test(e9) && /Keep the shape you were given/.test(e9))
  check('the critic marks vendor words about Alex and invented claims about him', /The line about Alex in vendor words/.test(c6) && /Anything said about Alex beyond the two years/.test(c6)
    && /brief: 40 to 80 words/.test(c6) && /Every edit must itself keep every rule/.test(c6))
  psql(`update public.prospect_prompt set body = body || ' (v10)' where key in ('lead_email', 'lead_critic')`)
  psql(whoSql)
  check('  …and run after a later version, it changes nothing', val(`select count(*) from public.prospect_prompt where key in ('lead_email', 'lead_critic') and body like '%(v10)'`) === '2')

  line('\nFIRMS UNDER FIVE STAFF ARE FINE (202612112340)')
  const smallSql = readFileSync(join(ROOT, 'supabase/migrations', '202612112340_small_firms_are_fine.sql'), 'utf8')
  for (let i = 0; i < 2; i++) psql(smallSql)
  check('it applies, and applies twice: no caution from one staff up, and only a filing of none is refused',
    val(`select string_agg(key || '=' || value::text, ',' order by key) from public.prospect_setting where key in ('min_employees', 'refuse_below_employees')`) === 'min_employees=1,refuse_below_employees=1')
  const q4 = val(`select body from public.prospect_prompt where key = 'lead_qualify'`)
  check('  …the qualify prompt no longer calls under 5 a miss', /up to 150 staff is the band, and a firm of one to four is fine/.test(q4) && /up to 150 staff, and a director/.test(q4) && !/5 to 150/.test(q4))
  psql(`update public.prospect_setting set value = '4' where key = 'min_employees'`)
  psql(smallSql)
  check('  …and a floor set by hand since is left alone', val(`select value::text from public.prospect_setting where key = 'min_employees'`) === '4')

  line('\nTHE WRITER WAKES TWICE AS OFTEN (202612112350)')
  const wakeSql = readFileSync(join(ROOT, 'supabase/migrations', '202612112350_lead_writer_second_wake.sql'), 'utf8')
  for (let i = 0; i < 2; i++) psql(wakeSql)
  check('it applies, and applies twice, without pg_cron; the critic thinks low first',
    val(`select thinking from public.outreach_model where role = 'lead_critic' and model = 'gemini-3.8-live-extended-thinking'`) === 'low')

  line('\nTHE LINE ABOUT ALEX AS TWO PLAIN SENTENCES (202612120005)')
  psql(`update public.prospect_prompt set body = replace(body, ' (v10)', '') where key in ('lead_email', 'lead_critic')`)
  const v10Sql = readFileSync(join(ROOT, 'supabase/migrations', '202612120005_lead_email_alex_line_v10.sql'), 'utf8')
  for (let i = 0; i < 2; i++) psql(v10Sql)
  const e10 = val(`select body from public.prospect_prompt where key = 'lead_email'`)
  const c7 = val(`select body from public.prospect_prompt where key = 'lead_critic'`)
  check('it applies, and applies twice: enterprise sales teams, then out on his own',
    /building AI for its enterprise sales teams, and has now gone out on his own/.test(e10) && (e10.match(/WHO ALEX IS/g) ?? []).length === 1)
  check('  …part 4 asks for two sentences, never the job after a colon, and gives ways to say each',
    /as two short sentences of their own/.test(e10) && /never hang the job off the end of the line about him/.test(e10)
    && /Before going out on my own I spent two years/.test(e10) && /never two stitched together/.test(e10) && !/say the two years at HPE once, in passing/.test(e10))
  check('  …no example hangs the job off HPE after a colon, and none says "AI tools" any more',
    !/HPE\b[^.?!\n]*:/.test(e10.slice(e10.indexOf('THE STANDARD'))) && !/AI tools/.test(e10.slice(e10.indexOf('THE STANDARD'))))
  check('  …the shapes and the JSON answer are kept', ['DETAIL, QUESTION, WHY YOU ASK', 'QUESTION FIRST', 'DETAIL, GUESS, OFFER'].every((k) => (e10.match(new RegExp(k, 'g')) ?? []).length === 2)
    && /"hook_used": "h1"/.test(e10) && /Keep the shape you were given/.test(e10))
  check('the critic knows the new facts and marks the colon template down',
    /enterprise sales teams, and has now gone out on his own/.test(c7) && (c7.match(/reads as a template: at most 3/g) ?? []).length === 1)
} catch (e) {
  bad('the check itself failed', String(e.stderr || e.message).replace(/\s+/g, ' ').slice(0, 400))
} finally {
  try { run(`${BIN}/pg_ctl -D ${DATA} -m immediate stop`) } catch {}
  try { rmSync(DIR, { recursive: true, force: true }) } catch {}
}

line(`\n${pass} passed, ${fail} failed\n`)
process.exit(fail ? 1 : 0)
