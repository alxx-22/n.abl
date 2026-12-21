#!/usr/bin/env node
/* ============================================================
   Site events: what the site sends, against what the database takes.

   site_events takes a closed list of event names and section ids, and
   refuses anything else without a sound: the visitor must never notice
   a measurement failing, so nobody else does either. That is how the
   /services booking button (cta_services) and two of the home page's
   sections (see-it-work, other-services) went unrecorded for months.

   So this reads the names and sections out of the site's own code and
   tries each one, as a visitor, in a throwaway PostgreSQL with the
   events migrations applied. A name added to the code and not to the
   database fails here. It also checks that each section in the depth
   list is still a section on the page, and the rule that decides when
   a section counts as reached.

   Needs PostgreSQL server binaries locally (initdb, pg_ctl, psql) for
   the database half; without them that half is skipped and the rest
   still runs. Nothing here touches the live project.

   Usage: node scripts/check-site-events.mjs
   ============================================================ */

import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync, existsSync, readdirSync, readFileSync, copyFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ORDER, STEPS, reached } from '../src/lib/depth.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const MIGRATIONS = join(ROOT, 'supabase', 'migrations')
const PORT = 55443
let pass = 0, fail = 0
const line = (s) => console.log(s)
const ok = (n) => { pass++; line(`  ✓ ${n}`) }
const bad = (n, d = '') => { fail++; line(`  ✗ ${n}${d ? ` — ${d}` : ''}`) }
const check = (n, cond, d = '') => (cond ? ok(n) : bad(n, d))
const section = (s) => line(`\n${s}`)

/* ---------- what the site's code sends ---------- */

const files = []
const walk = (dir) => {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f)
    if (statSync(p).isDirectory()) walk(p)
    else if (/\.(jsx?|mjs)$/.test(f)) files.push(p)
  }
}
walk(join(ROOT, 'src'))
const code = files.map((f) => readFileSync(f, 'utf8'))

/* Every event name written anywhere in the site, not only inside
   track(...): the home page passes its button's name through book(). A
   letter after the first underscore, so a class such as
   section__title is not taken for one. */
const NAMES = [...new Set(code.flatMap((t) => [...t.matchAll(/['"`]((?:cta|form)_[a-z][a-z_]*|section_reach)['"`]/g)].map((m) => m[1])))].sort()
const ids = new Set(code.flatMap((t) => [...t.matchAll(/\bid="([a-z][a-z0-9-]*)"/g)].map((m) => m[1])))

section('What the site sends')
check(`the site's event names are found (${NAMES.join(', ')})`, NAMES.length >= 9 && NAMES.includes('cta_services') && NAMES.includes('cta_primary'), String(NAMES.length))
check('section_reach is among them', NAMES.includes('section_reach'))
for (const id of ORDER) check(`"${id}" in the depth list is still a section on the page`, ids.has(id))
check('the depth list has no section twice', new Set(ORDER).size === ORDER.length)

section('When a section counts as reached')
const SCREEN = 900
check('40% of a section on screen counts', reached(0.4, 300, SCREEN))
check('a third of a short section does not', !reached(0.33, 250, SCREEN))
check('a section ten screens tall counts once it fills the screen, at 10% of it', reached(0.1, SCREEN, SCREEN))
check('and once it fills 40% of the screen', reached(0.04, 0.4 * SCREEN, SCREEN))
check('but not while it fills a third of the screen', !reached(0.033, 300, SCREEN))
check('the anchor at the top of a section (no height) counts once it is on screen', reached(1, 0, SCREEN))
check('nothing counts without a screen to measure against, unless 40% of it is seen', !reached(0.1, 0, 0) && reached(0.5, 0, 0))
check('the steps run from 0 to 40%, in order', STEPS[0] === 0 && STEPS.at(-1) === 0.4 && STEPS.every((s, i) => !i || s > STEPS[i - 1]))
/* A section `tall` screens high fills 40% of the screen from 0.4/tall
   of it, and the whole screen at 1/tall: the observer only reports on a
   step, so a step has to fall in between or the moment is never seen. */
for (const tall of [2.5, 5, 11, 20, 40]) {
  check(`a section ${tall} screens tall is reported while it fills the screen`, STEPS.some((s) => s >= 0.4 / tall && s <= 1 / tall))
}

/* ---------- what the database takes ---------- */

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
  line('\n  · PostgreSQL server binaries not found: the database half is skipped.')
  line('    It needs initdb and pg_ctl locally; it never touches the live project.')
  line(`\n${pass} passed, ${fail} failed`)
  process.exit(fail ? 1 : 0)
}

const AS_POSTGRES = process.getuid && process.getuid() === 0
const DIR = mkdtempSync(join(tmpdir(), 'nabl-events-'))
const DATA = join(DIR, 'data')
const sh = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', stdio: 'pipe' })
const run = (cmdline) => (AS_POSTGRES ? sh('su', ['postgres', '-c', cmdline]) : sh('bash', ['-lc', cmdline]))
let n = 0
function psql(sql) {
  const file = join(DIR, `q${++n}.sql`)
  writeFileSync(file, `begin;\n${sql}\n;commit;\n`)
  if (AS_POSTGRES) sh('chown', ['postgres:postgres', file])
  return run(`${BIN}/psql -h ${DIR} -p ${PORT} -U postgres -X -At -q -v ON_ERROR_STOP=1 -f ${file}`)
}
const errText = (e) => String(e.stderr || e.message).replace(/psql:[^:]*:\d+: /g, '').replace(/\s+/g, ' ').trim()
const allows = (name, sql) => { try { psql(sql); ok(name) } catch (e) { bad(name, errText(e).slice(0, 300)) } }
const refuses = (name, sql, expect) => {
  try { psql(sql); bad(name, 'it was allowed') } catch (e) {
    const msg = errText(e)
    if (expect && !expect.test(msg)) bad(name, msg.slice(0, 200)); else ok(name)
  }
}
const val = (sql) => psql(sql).trim().split('\n').filter(Boolean).at(-1) ?? ''
const equals = (name, sql, want) => {
  try { const got = val(sql); check(name, got === String(want), `got ${JSON.stringify(got)}, expected ${JSON.stringify(String(want))}`) } catch (e) { bad(name, errText(e).slice(0, 200)) }
}
const q = (s) => (s === null ? 'null' : `'${String(s).replace(/'/g, "''")}'`)
// As a visitor does it: the anon role, through the insert-only rule.
const visitor = (name, sec = null, viewport = 'wide') => `set local role anon;
insert into public.site_events (name, section, session_id, viewport) values (${q(name)}, ${q(sec)}, '00000000-0000-4000-8000-000000000001', ${q(viewport)})`

const FIRST = readdirSync(MIGRATIONS).find((f) => /_site_events\.sql$/.test(f))
const NOW = readdirSync(MIGRATIONS).find((f) => /_site_events_names\.sql$/.test(f))

try {
  if (!FIRST || !NOW) throw new Error('the site_events migrations are missing')
  if (AS_POSTGRES) {
    try { sh('id', ['postgres']) } catch { sh('useradd', ['-m', 'postgres']) }
    sh('chown', ['-R', 'postgres:postgres', DIR])
  }
  run(`${BIN}/initdb -D ${DATA} -U postgres --auth=trust`)
  run(`${BIN}/pg_ctl -D ${DATA} -o "-k ${DIR} -p ${PORT} -c listen_addresses=" -l ${join(DIR, 'log')} start`)
  for (let i = 0; i < 20; i++) { try { psql('select 1'); break } catch { sh('sleep', ['0.3']) } }
  for (const f of [FIRST, NOW]) {
    copyFileSync(join(MIGRATIONS, f), join(DIR, f))
    if (AS_POSTGRES) sh('chown', ['postgres:postgres', join(DIR, f)])
  }

  section('The database as it is live today')
  allows('the stand-ins for Supabase\'s roles', `do $$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
  end $$;
  grant usage on schema public to anon, authenticated, service_role;`)
  allows(`${FIRST} applies`, `\\i ${join(DIR, FIRST)}`)
  // Rows from the site before September, which the new list must still accept.
  allows('(rows from the old site: sections it no longer has)', `insert into public.site_events (name, section, session_id) values
    ('section_reach', 'pillars', gen_random_uuid()), ('section_reach', 'why-nabl', gen_random_uuid()),
    ('section_reach', 'toolkit', gen_random_uuid()), ('section_reach', 'credits', gen_random_uuid()),
    ('cta_primary', null, gen_random_uuid())`)
  refuses('the /services booking button is refused today', visitor('cta_services'), /site_events_name_check/)
  refuses('and so is a visit that got as far as see-it-work', visitor('section_reach', 'see-it-work'), /site_events_section_check/)
  refuses('or other-services', visitor('section_reach', 'other-services'), /site_events_section_check/)

  section(`After ${NOW}`)
  allows(`${NOW} applies`, `\\i ${join(DIR, NOW)}`)
  allows('and applies again over itself', `\\i ${join(DIR, NOW)}`)
  equals('the old rows are all still there', `select count(*) from public.site_events`, 5)
  for (const name of NAMES.filter((x) => x !== 'section_reach')) allows(`a visitor's ${name} is recorded`, visitor(name))
  for (const id of ORDER) allows(`a visit whose deepest section is ${id} is recorded`, visitor('section_reach', id))
  equals('every one of them landed', `select count(*) from public.site_events`, 5 + NAMES.filter((x) => x !== 'section_reach').length + ORDER.length)
  refuses('a name the site does not send is still refused', visitor('cta_anything'), /site_events_name_check/)
  refuses('and a section the page does not have', visitor('section_reach', 'nowhere'), /site_events_section_check/)
  refuses('the screen sizes are still checked', visitor('form_open', null, 'huge'), /site_events_viewport_check/)
  refuses('a visitor still cannot read anything back', `set local role anon;\nselect count(*) from public.site_events`, /permission denied/)
  equals('nothing else about the table changed: the same three checks, and one rule', `select (select count(*) from pg_constraint where conrelid = 'public.site_events'::regclass and contype = 'c') || ':' || (select count(*) from pg_policies where tablename = 'site_events')`, '3:1')
} catch (e) {
  bad('the check could not run', errText(e).slice(0, 400))
} finally {
  if (process.env.KEEP) line(`\n  kept: ${BIN}/psql -h ${DIR} -p ${PORT} -U postgres`)
  else {
    try { run(`${BIN}/pg_ctl -D ${DATA} -m immediate stop`) } catch { /* already down */ }
    rmSync(DIR, { recursive: true, force: true })
  }
}

line(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
