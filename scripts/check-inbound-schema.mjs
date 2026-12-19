#!/usr/bin/env node
/* ============================================================
   Inbound schema: behavioural check of 202612191200_inbound_intake.

   Stands up a throwaway PostgreSQL with the sales, compliance and
   team-only migrations as on the live project, applies the inbound
   migration, and tries what it is there to do and to refuse: filing,
   duplicates, matching a sender to a lead, a new lead from an enquiry
   (and that it cannot be marketed to), "please stop" reaching the
   suppression list, the form's flood brake, the once-a-day
   confirmation, the team's handling, tidying, and access for anyone
   who is not the function or the team.

   Needs PostgreSQL server binaries locally (initdb, pg_ctl, psql).
   Nothing here touches the live project.

   Usage: node scripts/check-inbound-schema.mjs
   ============================================================ */

import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync, existsSync, readdirSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const MIGRATIONS = join(ROOT, 'supabase', 'migrations')
const PORT = 55441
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
const DIR = mkdtempSync(join(tmpdir(), 'nabl-inbound-'))
const DATA = join(DIR, 'data')
const sh = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: 'pipe' })
const run = (cmdline) => (AS_POSTGRES ? sh('su', ['postgres', '-c', cmdline]) : sh('bash', ['-lc', cmdline]))

let n = 0
function psql(sql, { atomic = true } = {}) {
  const file = join(DIR, `q${++n}.sql`)
  writeFileSync(file, atomic ? `begin;\n${sql}\n;commit;\n` : sql)
  if (AS_POSTGRES) sh('chown', ['postgres:postgres', file])
  return run(`${BIN}/psql -h ${DIR} -p ${PORT} -U postgres -X -At -q -v ON_ERROR_STOP=1 -f ${file}`)
}
const errText = (e) => String(e.stderr || e.message).replace(/psql:[^:]*:\d+: /g, '')
  .split('\n').filter((l) => !/^(NOTICE|DETAIL|HINT|CONTEXT):/.test(l.trim())).join(' ').replace(/\s+/g, ' ').trim()
function refuses(name, sql, expect) {
  try { psql(sql); bad(name, 'it was allowed') } catch (e) {
    const msg = errText(e)
    if (expect && !expect.test(msg)) bad(name, msg.slice(0, 200)); else ok(name)
  }
}
function allows(name, sql) {
  try { psql(sql); ok(name); return true } catch (e) { bad(name, errText(e).slice(0, 400)); return false }
}
const val = (sql) => psql(sql).trim().split('\n').filter(Boolean).at(-1) ?? ''
function equals(name, sql, expected) {
  try {
    const got = val(sql)
    if (got === String(expected)) ok(name)
    else bad(name, `got ${JSON.stringify(got)}, expected ${JSON.stringify(String(expected))}`)
  } catch (e) { bad(name, errText(e).slice(0, 300)) }
}

const ALEX = '11111111-1111-4111-8111-111111111111'
const OLLY = '33333333-3333-4333-8333-333333333333'
const asPerson = (sql, who = ALEX) => `set local role authenticated;\nset local request.jwt.claim.sub = '${who}';\n${sql}`
const asAnon = (sql) => `set local role anon;\n${sql}`
const asFunction = (sql) => `set local role service_role;\n${sql}`
const q = (s) => `'${String(s).replace(/'/g, "''")}'`
const ingest = (p) => asFunction(`select public.inbound_ingest(${q(JSON.stringify(p))}::jsonb);`)
/* SQL for one field of inbound_ingest's answer, for equals(). */
const ingestField = (p, field) => asFunction(`select coalesce(public.inbound_ingest(${q(JSON.stringify(p))}::jsonb)->>${q(field)}, 'null');`)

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
insert into auth.users (id, raw_app_meta_data) values
  ('${ALEX}', '{"team": true}'), ('${OLLY}', '{}') on conflict (id) do nothing;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema public, extensions to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`

/* The team check first, on the bare stand-ins, as the content schema check
   does: here it only has to provide public.is_team(). Replaying it after the
   sales migrations would need every rule history added and dropped since
   June, which is check-team-only.mjs's job, not this one's. */
const BEFORE = ['202612152000_team_only.sql', '202606010001_sales_intelligence.sql', '202608160003_crm_compliance.sql',
  '202608210001_marketing_tier_ceilings.sql', '202608210002_pin_search_path_on_ceiling_lookup.sql',
  '202608210003_postal_channel.sql', '202609292100_calls_only_after_tps_and_ctps_screening.sql',
  '202612151930_demo_sent_from_the_crm.sql']
const INBOUND = readdirSync(MIGRATIONS).find((f) => /_inbound_intake\.sql$/.test(f))

try {
  if (AS_POSTGRES) {
    try { sh('id', ['postgres']) } catch { sh('useradd', ['-m', 'postgres']) }
    sh('chown', ['-R', 'postgres:postgres', DIR])
  }
  run(`${BIN}/initdb -D ${DATA} -U postgres --auth=trust`)
  run(`${BIN}/pg_ctl -D ${DATA} -o "-k ${DIR} -p ${PORT} -c listen_addresses=" -l ${join(DIR, 'log')} start`)
  for (let i = 0; i < 20; i++) { try { psql('select 1'); break } catch { sh('sleep', ['0.3']) } }

  section('Applying')
  allows('the stand-ins for Supabase', BOOTSTRAP)
  if (!INBOUND) throw new Error('the inbound migration is missing')
  for (const f of [...BEFORE, INBOUND]) {
    copyFileSync(join(MIGRATIONS, f), join(DIR, f))
    if (AS_POSTGRES) sh('chown', ['postgres:postgres', join(DIR, f)])
  }
  for (const f of BEFORE) if (!allows(`${f} applies`, `\\i ${join(DIR, f)}`)) throw new Error(`${f} did not apply`)
  allows(`${INBOUND} applies`, `\\i ${join(DIR, INBOUND)}`)
  allows('and applies again over itself', `\\i ${join(DIR, INBOUND)}`)

  section('Helpers')
  equals('a website becomes a bare domain', `select public.inbound_site_domain('HTTPS://www.Acme.co.uk/about?x=1')`, 'acme.co.uk')
  equals('an empty website is no domain', `select coalesce(public.inbound_site_domain(''), 'null')`, 'null')
  equals('gmail is free mail, a business domain is not', `select public.inbound_free_mail('gmail.com') || ':' || public.inbound_free_mail('acme.co.uk')`, 'true:false')

  // A lead we already work, with a contact; and one whose site is on a domain.
  psql(`insert into public.sales_leads (id, company, website, status) values
          ('aaaaaaaa-0000-4000-8000-000000000001', 'Acme Joinery', 'https://www.acmejoinery.co.uk', 'Contacted'),
          ('aaaaaaaa-0000-4000-8000-000000000002', 'Bright Dental', 'brightdental.co.uk', 'Contacted'),
          ('aaaaaaaa-0000-4000-8000-000000000003', 'Gmail Fans', 'gmail.com', 'New Lead');
        insert into public.sales_contacts (lead_id, name, email) values
          ('aaaaaaaa-0000-4000-8000-000000000001', 'Jo Acme', 'Jo@AcmeJoinery.co.uk');
        update public.sales_leads set last_activity_at = now() - interval '30 days';`)

  section('Filing a form enquiry from someone new')
  const FORM = { channel: 'form', external_id: 'form:1', from_name: 'Priya Shah', from_email: 'priya@greenleafdental.co.uk', company: 'Greenleaf Dental',
    subject: 'Enquiry from the site', body: 'Reports take a day each month.', meta: { page: '/', utm: { utm_source: 'linkedin' } },
    kind: 'enquiry', tier: 'hot', score: 82, reasons: ['Mentions reporting', 'Business address (greenleafdental.co.uk)'], create_lead: true, business_type: 'Clinic' }
  const first = JSON.parse(val(ingest(FORM)))
  first.created_lead && first.matched_by === 'new_lead' && first.confirm === true
    ? ok('it is filed, becomes a lead, and a confirmation is due') : bad('it is filed, becomes a lead, and a confirmation is due', JSON.stringify(first))
  equals('the lead is in the pipeline as New Lead, from an inbound enquiry, with its score',
    `select company || ':' || status || ':' || source || ':' || source_detail || ':' || lead_score || ':' || website from public.sales_leads where id = '${first.lead_id}'`,
    'Greenleaf Dental:New Lead:inbound_enquiry:Site form:82:greenleafdental.co.uk')
  equals('with the person as its contact', `select name || ':' || email_normalised from public.sales_contacts where lead_id = '${first.lead_id}'`, 'Priya Shah:priya@greenleafdental.co.uk')
  equals('and nothing marketing can go to it until a person decides', `select marketing_status || ':' || privacy_notice_status || ':' || public.marketing_send_allowed('${first.lead_id}', 'email', 'priya@greenleafdental.co.uk')
    from public.sales_leads where id = '${first.lead_id}'`, 'do_not_contact:not_required:false')
  const again = JSON.parse(val(ingest(FORM)))
  again.duplicate === true && again.id === first.id ? ok('the same entry again is the same row') : bad('the same entry again is the same row', JSON.stringify(again))
  equals('one row, one lead', `select (select count(*) from public.inbound_message) || ':' || (select count(*) from public.sales_leads where source = 'inbound_enquiry')`, '1:1')
  const second = JSON.parse(val(ingest({ ...FORM, external_id: 'form:2', body: 'Also, invoices.' })))
  second.confirm === false && second.matched_by === 'contact_email' ? ok('a second entry the same day finds the new contact and gets no second confirmation')
    : bad('a second entry the same day finds the new contact and gets no second confirmation', JSON.stringify(second))
  equals('the skipped confirmation says why', `select confirmation || ':' || (confirmation_note is not null) from public.inbound_message where external_id = 'form:2'`, 'skipped:true')

  section('Matching a sender to a lead')
  const reply = JSON.parse(val(ingest({ channel: 'email', external_id: '<r1@acme>', from_email: 'jo@acmejoinery.co.uk', from_name: 'Jo', subject: 'Re: quotes',
    body: 'Sounds good.', kind: 'reply', tier: 'hot', score: 90, reasons: ['A reply from a contact'], create_lead: false })))
  reply.lead_id === 'aaaaaaaa-0000-4000-8000-000000000001' && reply.matched_by === 'contact_email' && !reply.created_lead
    ? ok('a contact\'s exact address finds their lead') : bad('a contact\'s exact address finds their lead', JSON.stringify(reply))
  equals('the lead rises in "recently active" but its stage is left for a person', `select status || ':' || (last_activity_at > now() - interval '1 minute') from public.sales_leads where id = 'aaaaaaaa-0000-4000-8000-000000000001'`, 'Contacted:true')
  const colleague = JSON.parse(val(ingest({ channel: 'email', external_id: '<c1@bright>', from_email: 'reception@brightdental.co.uk', subject: 'Question',
    body: 'Who do we talk to about the phones?', kind: 'enquiry', tier: 'warm', score: 60, reasons: [], create_lead: true })))
  colleague.lead_id === 'aaaaaaaa-0000-4000-8000-000000000002' && colleague.matched_by === 'lead_domain' && !colleague.created_lead
    ? ok('someone else at a lead\'s own domain finds that lead, and makes no new one') : bad('someone else at a lead\'s own domain finds that lead', JSON.stringify(colleague))
  const free = JSON.parse(val(ingest({ channel: 'email', external_id: '<g1>', from_email: 'random@gmail.com', subject: 'Hi', body: 'Do you do websites?',
    kind: 'enquiry', tier: 'cold', score: 40, reasons: [], create_lead: false })))
  free.lead_id === null && free.matched_by === 'none' ? ok('a free-mail address never matches a lead by domain') : bad('a free-mail address never matches a lead by domain', JSON.stringify(free))

  section('"Please stop"')
  allows('a contact asking to stop is filed', ingest({ channel: 'email', external_id: '<stop1>', from_email: 'jo@acmejoinery.co.uk', subject: 'Re: quotes',
    body: 'Please stop emailing.', kind: 'unsubscribe', tier: 'not_a_lead', score: 0, reasons: ['Asks not to be contacted'], create_lead: false }))
  equals('and the lead and contact are opted out at once', `select l.opt_out || ':' || l.marketing_status || ':' || c.opt_out from public.sales_leads l join public.sales_contacts c on c.lead_id = l.id
    where l.id = 'aaaaaaaa-0000-4000-8000-000000000001'`, 'true:opted_out:true')
  equals('the address is on the suppression list', `select reason from public.marketing_suppression where identifier = 'jo@acmejoinery.co.uk'`, 'reply_asking_to_stop')
  allows('a stranger asking to stop is filed', ingest({ channel: 'email', external_id: '<stop2>', from_email: 'nobody@example.co.uk', subject: 'Unsubscribe',
    body: 'Unsubscribe', kind: 'unsubscribe', tier: 'not_a_lead', score: 0, reasons: [], create_lead: false }))
  equals('and their address is suppressed too, with no lead made', `select count(*) || ':' || (select count(*) from public.sales_leads where company ilike '%example%') from public.marketing_suppression where identifier = 'nobody@example.co.uk'`, '1:0')

  section('What is not a lead')
  const spam = JSON.parse(val(ingest({ channel: 'form', external_id: 'form:spam', from_email: 'win@prize.biz', from_name: 'Win', body: 'bitcoin',
    kind: 'spam', tier: 'spam', score: 0, reasons: ['Spam words'], create_lead: true })))
  equals('spam is filed as ignored, makes no lead and gets no confirmation', `select status || ':' || coalesce(lead_id::text, 'none') || ':' || confirmation from public.inbound_message where id = '${spam.id}'`, 'ignored:none:not_needed')
  const job = JSON.parse(val(ingest({ channel: 'form', external_id: 'form:job', from_email: 'grad@uni.ac.uk', from_name: 'Grad', body: 'Internship?',
    kind: 'job_seeker', tier: 'not_a_lead', score: 5, reasons: ['Looking for work'], create_lead: true })))
  job.created_lead === false && job.confirm === false ? ok('a job seeker makes no lead and gets no confirmation') : bad('a job seeker makes no lead and gets no confirmation', JSON.stringify(job))
  allows('Web3Forms\' copy of Priya\'s entry arrives by email', ingest({ channel: 'email', external_id: '<w3f-1>', from_email: 'priya@greenleafdental.co.uk', subject: 'New Submission',
    body: 'Name: Priya', kind: 'form_copy', tier: 'not_a_lead', score: 0, reasons: ['Web3Forms copy'], create_lead: false }))
  equals('and is filed as done, because her entry is already here', `select status from public.inbound_message where external_id = '<w3f-1>'`, 'done')

  section('The form\'s brakes')
  psql(`insert into public.marketing_suppression (channel, identifier, scope, reason) values ('email', 'bounced@oldco.co.uk', 'address', 'hard_bounce');`)
  equals('no confirmation to an address that bounced', ingestField({ channel: 'form', external_id: 'form:b', from_email: 'bounced@oldco.co.uk', from_name: 'B', body: 'Hi there, need a CRM.',
    kind: 'enquiry', tier: 'warm', score: 60, reasons: [], create_lead: true }, 'confirm'), 'false')
  psql(Array.from({ length: 3 }, (_, i) => ingest({ channel: 'form', external_id: `form:rep${i}`, from_email: 'keen@repeat.co.uk', from_name: 'K',
    body: 'x', kind: 'enquiry', tier: 'cold', score: 30, reasons: [], create_lead: false })).join('\n'))
  equals('a fourth entry from one address in an hour is refused', ingestField({ channel: 'form', external_id: 'form:rep3', from_email: 'keen@repeat.co.uk', from_name: 'K',
    body: 'x', kind: 'enquiry', tier: 'cold', score: 30, reasons: [], create_lead: false }, 'refused'), 'repeat')
  psql(asFunction(`insert into public.inbound_message (channel, external_id, kind, tier, score, received_at)
    select 'form', 'flood:' || g, 'enquiry', 'cold', 30, now() - interval '5 minutes' from generate_series(1, 60) g;`))
  equals('past sixty form entries in an hour, the form is refused for everyone', ingestField({ channel: 'form', external_id: 'form:late', from_email: 'late@new.co.uk', from_name: 'L',
    body: 'x', kind: 'enquiry', tier: 'cold', score: 30, reasons: [], create_lead: true }, 'refused'), 'busy')
  equals('an email is never held back by the form\'s brake', ingestField({ channel: 'email', external_id: '<late-email>', from_email: 'late@new.co.uk',
    body: 'x', kind: 'enquiry', tier: 'cold', score: 30, reasons: [], create_lead: false }, 'duplicate'), 'false')
  psql(asFunction(`delete from public.inbound_message where external_id like 'flood:%';`))

  section('The confirmation\'s outcome')
  allows('the function records it as sent', asFunction(`select public.inbound_confirmed('${first.id}', 'sent', 'Resend msg_1');`))
  equals('sent, with when', `select confirmation || ':' || (confirmed_at is not null) from public.inbound_message where id = '${first.id}'`, 'sent:true')
  allows('a second outcome for the same message changes nothing', asFunction(`select public.inbound_confirmed('${first.id}', 'failed', 'late');`))
  equals('still sent', `select confirmation from public.inbound_message where id = '${first.id}'`, 'sent')

  section('The team\'s side')
  equals('the team reads the inbox', `${asPerson('select count(*) > 0 from public.inbound_message;')}`, 't')
  equals('an account that is not on the team reads nothing', `${asPerson('select count(*) from public.inbound_message;', OLLY)}`, '0')
  refuses('nor does anyone signed out', asAnon('select count(*) from public.inbound_message;'), /permission denied/)
  allows('the team marks a message done', asPerson(`select public.inbound_handle('${reply.id}', 'done');`))
  equals('with who and when, from the database, not the browser', `select status || ':' || handled_by || ':' || (handled_at is not null) from public.inbound_message where id = '${reply.id}'`, `done:${ALEX}:true`)
  allows('and can open it again', asPerson(`select public.inbound_handle('${reply.id}', 'new');`))
  equals('which clears who handled it', `select status || ':' || coalesce(handled_by::text, 'nobody') from public.inbound_message where id = '${reply.id}'`, 'new:nobody')
  refuses('an account that is not on the team cannot', asPerson(`select public.inbound_handle('${reply.id}', 'done');`, OLLY), /not on the team/)
  refuses('a made-up status is refused', asPerson(`select public.inbound_handle('${reply.id}', 'archived');`), /is not a status/)
  allows('the team puts a message with a lead by hand', asPerson(`select public.inbound_link('${free.id}', 'aaaaaaaa-0000-4000-8000-000000000002');`))
  equals('and it says so', `select lead_id || ':' || matched_by from public.inbound_message where id = '${free.id}'`, 'aaaaaaaa-0000-4000-8000-000000000002:by_hand')
  refuses('not with a lead that does not exist', asPerson(`select public.inbound_link('${free.id}', 'aaaaaaaa-0000-4000-8000-00000000ffff');`), /no such lead/)
  allows('the team makes a thin, unmatched message a lead by hand', asPerson(`select public.inbound_make_lead('${colleague.id}');`))
  const thin = JSON.parse(val(ingest({ channel: 'email', external_id: '<thin1>', from_email: 'maker@gmail.com', from_name: 'Maker Jones', subject: 'Websites',
    body: 'Do you build websites?', kind: 'enquiry', tier: 'cold', score: 38, reasons: ['Mentions a website'], create_lead: false })))
  equals('a message already with a lead keeps it', `select lead_id from public.inbound_message where id = '${colleague.id}'`, 'aaaaaaaa-0000-4000-8000-000000000002')
  allows('a message with no lead is made one', asPerson(`select public.inbound_make_lead('${thin.id}');`))
  equals('named after the person, not the free-mail domain, and linked by hand', `select l.company || ':' || coalesce(l.website, 'no site') || ':' || m.matched_by || ':' || l.source
    from public.inbound_message m join public.sales_leads l on l.id = m.lead_id where m.id = '${thin.id}'`, 'Maker Jones:no site:by_hand:inbound_enquiry')
  refuses('spam is never made a lead', asPerson(`select public.inbound_make_lead('${spam.id}');`), /spam is not made a lead/)
  refuses('nor by an account that is not on the team', asPerson(`select public.inbound_make_lead('${thin.id}');`, OLLY), /not on the team/)
  refuses('nor can the lead-making helper be called from outside', asPerson(`select public.inbound_create_lead('form', 'x', 'x@y.co', null, 'X', null, 50, '{}');`), /permission denied/)
  refuses('nobody signed in writes rows directly', asPerson(`insert into public.inbound_message (channel, external_id, kind, tier, score) values ('form', 'x', 'enquiry', 'hot', 90);`), /permission denied/)
  refuses('nor changes one', asPerson(`update public.inbound_message set tier = 'hot';`), /permission denied/)
  refuses('nor deletes one', asPerson(`delete from public.inbound_message;`), /permission denied/)
  refuses('the team cannot file messages itself', asPerson(`select public.inbound_ingest('{"channel":"form","external_id":"z","kind":"enquiry","tier":"hot","score":90}'::jsonb);`), /permission denied/)
  refuses('nor can anyone signed out', asAnon(`select public.inbound_ingest('{"channel":"form","external_id":"z","kind":"enquiry","tier":"hot","score":90}'::jsonb);`), /permission denied/)
  refuses('nor mark a confirmation', asAnon(`select public.inbound_confirmed('${first.id}', 'sent', null);`), /permission denied/)
  refuses('nor handle a message', asAnon(`select public.inbound_handle('${reply.id}', 'done');`), /permission denied/)
  refuses('a message needs its id', asFunction(`select public.inbound_ingest('{"channel":"form","kind":"enquiry","tier":"hot","score":90}'::jsonb);`), /external_id/)

  section('Tidying')
  psql(asFunction(`insert into public.inbound_message (channel, external_id, kind, tier, score, status, received_at) values
    ('email', 'old-spam', 'spam', 'spam', 0, 'ignored', now() - interval '40 days'),
    ('email', 'old-pitch', 'supplier_pitch', 'not_a_lead', 5, 'done', now() - interval '200 days'),
    ('email', 'old-pitch-unread', 'supplier_pitch', 'not_a_lead', 5, 'new', now() - interval '200 days'),
    ('email', 'old-enquiry', 'enquiry', 'warm', 60, 'done', now() - interval '400 days');`))
  equals('old spam and old handled non-leads go; unread ones and enquiries stay', `${asFunction('select public.inbound_prune();')}`, '2')
  equals('what is left', `select string_agg(external_id, ',' order by external_id) from public.inbound_message where external_id like 'old-%'`, 'old-enquiry,old-pitch-unread')
  refuses('nobody signed in can run the tidy', asPerson(`select public.inbound_prune();`), /permission denied/)
} catch (e) {
  bad('the check could not finish', e.message)
} finally {
  try { run(`${BIN}/pg_ctl -D ${DATA} -m fast stop`) } catch { /* already stopped */ }
  rmSync(DIR, { recursive: true, force: true })
}

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
