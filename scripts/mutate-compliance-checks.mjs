/* ============================================================
   Mutation test for the compliance checks.

   check-compliance-schema.mjs asserts that the schema refuses the
   things it is meant to refuse. This asks the question that suite
   cannot ask about itself: would any of those assertions have
   noticed if the rule were broken?

   Each mutation below reintroduces one bug into the ceiling
   migration, runs the checker, and confirms the assertion covering
   that bug goes red — matched by name, so a mutation that trips a
   *different* assertion is reported as a miss rather than passing
   quietly.

   A replacement that finds nothing to replace throws. That is not
   pedantry: the first version of this file used silent string
   replacement and reported four mutations as MISSED when in fact
   they had never been applied, which is exactly the failure mode
   the whole exercise exists to catch.

   The migration is restored on every path out, including a crash.

   Usage: node scripts/mutate-compliance-checks.mjs
          MUTATION_ONLY='sole trader' node scripts/mutate-compliance-checks.mjs
   ============================================================ */

import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const MIGRATION = join(ROOT, 'supabase/migrations/202608210001_marketing_tier_ceilings.sql')
const POSTAL = join(ROOT, 'supabase/migrations/202608210003_postal_channel.sql')
const PHONE = join(ROOT, 'supabase/migrations/202609292100_calls_only_after_tps_and_ctps_screening.sql')
const LINKEDIN = join(ROOT, 'supabase/migrations/202612201000_linkedin_channel.sql')
const CHECKER = join(ROOT, 'scripts/check-compliance-schema.mjs')
const ORIGINAL = readFileSync(MIGRATION, 'utf8')
const POSTAL_ORIGINAL = readFileSync(POSTAL, 'utf8')
const PHONE_ORIGINAL = readFileSync(PHONE, 'utf8')
const LINKEDIN_ORIGINAL = readFileSync(LINKEDIN, 'utf8')

/** Replace exactly once, and throw rather than no-op if the anchor moved. */
const sub = (old, replacement) => (s) => {
  if (!s.includes(old)) throw new Error(`anchor not found: ${JSON.stringify(old.slice(0, 70))}`)
  return s.replace(old, replacement)
}

/** Delete everything between two anchors, for removing a whole branch. */
const cut = (from, to) => (s) => {
  const i = s.indexOf(from), j = s.indexOf(to)
  if (i < 0) throw new Error(`anchor not found: ${JSON.stringify(from.slice(0, 70))}`)
  if (j < 0) throw new Error(`anchor not found: ${JSON.stringify(to.slice(0, 70))}`)
  if (i >= j) throw new Error('anchors are out of order')
  return s.slice(0, i) + s.slice(j)
}

const CEILING_TEST = 'if coalesce(v_spent, 0) >= coalesce(v_ceiling, 0) then'

/* Mutations name which file they edit. The ceiling logic lives in 0001 and
   the channel logic in 0003, and 0003 redefines several of 0001's functions —
   so a mutation to 0001's copy of marketing_ceiling_guard would be overwritten
   and prove nothing. Anything the postal migration redefines must be mutated
   there. */
const MUTATIONS = [
  /* marketing_ceiling_guard was redefined last by the phone migration, so its
     mutations go there. marketing_send_allowed was redefined again by the
     LinkedIn migration, so the gate's mutations go there: a bug written into
     the phone migration's copy of the gate is overwritten and proves nothing. */
  [PHONE, 'the ceiling check removed entirely',
   'the 401st tier B first contact is refused',
   sub(`    ${CEILING_TEST}`, '    if false then')],

  [LINKEDIN, 'post treated as if PECR reached it',
   'but the same sole trader can be sent a letter',
   sub("            when 'post' then\n              l.lawful_basis in ('not_personal_data', 'legitimate_interests', 'consent', 'contract')",
       "            when 'post' then\n              l.subscriber_type = 'corporate'")],

  [LINKEDIN, 'not_personal_data trusted even with a person named',
   'once a person is named, not_personal_data no longer opens the door',
   sub("        and not (l.lawful_basis = 'not_personal_data' and public.has_named_individual(l.id))",
       '        and true')],

  [POSTAL, 'a generic route counted as a named person',
   '"Public contact route" is not treated as a person',
   sub("      and lower(btrim(c.name)) not in ('public contact route', 'general enquiries', 'enquiries', 'reception')",
       '')],

  [LINKEDIN, 'a postal objection no longer suppresses',
   'a postal suppression stops a letter to a still-permitted lead',
   sub("      and ((s.scope = 'address'         and (lower(btrim(s.identifier)) = t.addr",
       "      and ((s.scope = 'address'         and s.channel = 'email' and (lower(btrim(s.identifier)) = t.addr")],

  [POSTAL, 'channels share one allowance',
   'letters spend none of the email allowance',
   sub("  where s.channel = p_channel\n    and s.tier is not distinct from p_tier",
       '  where s.tier is not distinct from p_tier')],

  [PHONE, 'off-by-one: >= relaxed to >',
   'the 401st tier B first contact is refused',
   sub(CEILING_TEST, 'if coalesce(v_spent, 0) > coalesce(v_ceiling, 0) then')],

  [PHONE, 'a multi-row INSERT no longer counted row by row',
   'a multi-row INSERT is stopped on the row that crosses the ceiling',
   sub(`    ${CEILING_TEST}`, `    ${CEILING_TEST.replace('coalesce(v_ceiling, 0)', 'coalesce(v_ceiling, 0) + 100')}`)],

  [POSTAL, 'an unknown subscriber type treated as corporate',
   'an unresolved subscriber type is tier C, not tier A',
   sub("when l.subscriber_type is distinct from 'corporate' then 'C'",
       "when l.subscriber_type in ('sole_trader','partnership','individual') then 'C'")],

  [POSTAL, 'a blank contact name counted as a named person',
   'a whitespace-only contact name does not make it tier B',
   sub("      and btrim(coalesce(c.name, '')) <> ''\n", '')],

  [POSTAL, 'the month window widened to all time',
   "last month's first contacts do not count against this month",
   sub("    and s.sent_at >= date_trunc('month', now())\n" +
       "    and s.sent_at < date_trunc('month', now()) + interval '1 month'", '    and true')],

  [PHONE, 'a missing lead silently defaulted instead of refused',
   'a send against a lead that does not exist is refused, not defaulted',
   sub("raise exception 'no such lead: %', new.lead_id using errcode = 'check_violation';",
       "v_tier := 'A';")],

  [PHONE, 'consented sends counted against the ceiling anyway',
   'and it spends none of the tier B allowance',
   sub("  if v_basis = 'consent' then\n    new.counts_toward_ceiling := false;",
       "  if v_basis = 'consent' then\n    new.counts_toward_ceiling := v_first;")],

  [PHONE, 'the consent exemption removed',
   'but consent is exempt from the ceiling, so it sends with tier B full',
   cut("  if v_basis = 'consent' then", '  -- Tier C on email without consent')],

  /* ---- the phone rules themselves ---- */
  [LINKEDIN, 'phone opened without checking the screening',
   'a sole trader permitted on legitimate interests cannot be called unscreened',
   sub("              and public.phone_screen_clear(p_recipient)\n", '')],

  [PHONE, 'the CTPS answer ignored',
   'a number on the CTPS alone is not clear',
   sub('    select not s.tps and not s.ctps', '    select not s.tps')],

  [PHONE, 'a screening older than 28 days still trusted',
   'a clear check 29 days old no longer opens the line',
   sub("       and s.checked_at > now() - interval '28 days'\n", '')],

  [PHONE, 'a registered number not written to the suppression list',
   'a number found on a register is written to the suppression list',
   sub('  if v_hit then', '  if false then')],

  [LINKEDIN, 'a sole trader treated as having no personal data',
   'a sole trader on "no personal data" cannot be called, screened or not',
   sub("or (l.lawful_basis = 'not_personal_data' and l.subscriber_type = 'corporate'))",
       "or l.lawful_basis = 'not_personal_data')")],

  [PHONE, 'the phone ceiling removed',
   'the 51st first call in a month is refused',
   sub('      if v_spent >= v_ceiling then', '      if false then')],

  [PHONE, 'a check by hand recorded with nobody signed in',
   'a check by hand needs a signed-in person to put their name to it',
   sub("  if auth.uid() is null then raise exception 'a check made by hand is recorded by the person who made it'; end if;\n", '')],

  [PHONE, 'the screening record made editable',
   'a check cannot be edited afterwards',
   sub("before update or delete on public.phone_screening", "before delete on public.phone_screening")],

  [LINKEDIN, 'email opened to sole traders on legitimate interests',
   'but permitted on legitimate interests, a sole trader still cannot be emailed',
   sub("              and (l.subscriber_type = 'corporate' or l.lawful_basis = 'consent')",
       "              and (l.subscriber_type = 'corporate' or l.lawful_basis in ('consent', 'legitimate_interests'))")],

  /* ---- the LinkedIn rules ---- */
  [LINKEDIN, 'LinkedIn opened without a yes from the profile',
   "a company's member of staff cannot be messaged there without their own yes",
   sub("              and (select at from reconsent) is not null\n", '')],

  [LINKEDIN, 'LinkedIn opened on "no personal data"',
   'never on "no personal data": a profile is a named person',
   sub("              and l.lawful_basis in ('legitimate_interests', 'consent', 'contract')\n              and (select at from reconsent)",
       "              and (select at from reconsent)")],

  [LINKEDIN, 'a LinkedIn stop matched only as it was typed',
   'and the person stays suppressed wherever they work next, however the address is copied',
   sub("                                             or (p_channel = 'linkedin' and public.linkedin_profile(s.identifier) = t.addr)))",
       '))')],

  [LINKEDIN, 'a company page accepted as a profile',
   'a profile address reads the same however it is copied, and nothing else passes for one',
   sub("linkedin\\.com/in/([a-z0-9%_-]{3,200})", "linkedin\\.com/(?:in|company)/([a-z0-9%_-]{3,200})")],

  [LINKEDIN, 'a LinkedIn yes recorded with nobody named',
   'nor by nobody: without a signed-in person it needs a name',
   sub("  if new.recorded_by is null then\n", '  if false then\n')],

  [LINKEDIN, 'a LinkedIn yes stored under the name typed in',
   '...written one way, and under their own name, not the one they typed',
   sub('  new.recorded_by := coalesce(auth.uid(), new.recorded_by);', '  new.recorded_by := coalesce(new.recorded_by, auth.uid());')],

  [LINKEDIN, 'a LinkedIn yes with no account of how it was given',
   'nor without saying how they gave it',
   sub("  if length(btrim(coalesce(new.evidence, ''))) < 8 then", "  if length(btrim(coalesce(new.evidence, ''))) < 1 then")],
]

const runChecker = () => {
  try {
    return execFileSync('node', [CHECKER], { encoding: 'utf8', stdio: 'pipe' })
  } catch (e) {
    // A failing suite exits non-zero, which is the normal case here.
    return String(e.stdout || '') + String(e.stderr || '')
  }
}

console.log('\nMUTATION — each bug must turn its own assertion red\n')
let missed = 0

try {
  /* MUTATION_ONLY=<words> runs only the mutations whose name has them, to
     recheck one after a change without the whole half-hour run. */
  const only = process.env.MUTATION_ONLY || ''
  for (const [file, name, expect, mutate] of MUTATIONS.filter((m) => m[1].includes(only))) {
    const base = file === POSTAL ? POSTAL_ORIGINAL : file === PHONE ? PHONE_ORIGINAL
      : file === LINKEDIN ? LINKEDIN_ORIGINAL : ORIGINAL
    let mutated
    try { mutated = mutate(base) } catch (e) {
      console.log(`  HARNESS  | ${name} — ${e.message}`)
      missed++
      continue
    }
    /* A mutation is written to one file; the others must be their originals.
       Every file is put back first: without that, the last mutation made to
       another file stayed in place, so two bugs ran at once, and a leftover
       one could turn this mutation's assertion red and pass it as caught. */
    writeFileSync(MIGRATION, ORIGINAL)
    writeFileSync(POSTAL, POSTAL_ORIGINAL)
    writeFileSync(PHONE, PHONE_ORIGINAL)
    writeFileSync(LINKEDIN, LINKEDIN_ORIGINAL)
    writeFileSync(file, mutated)
    const reds = runChecker().split('\n').map((l) => l.trim()).filter((l) => l.startsWith('✗'))
    if (reds.some((r) => r.includes(expect))) {
      console.log(`  caught   | ${name}`)
    } else {
      missed++
      console.log(`  MISSED   | ${name}`)
      console.log(`             expected red: ${expect}`)
      console.log(`             actually red: ${reds.length ? reds.join('; ') : 'nothing — the suite stayed green'}`)
    }
  }
} finally {
  writeFileSync(MIGRATION, ORIGINAL)
  writeFileSync(POSTAL, POSTAL_ORIGINAL)
  writeFileSync(PHONE, PHONE_ORIGINAL)
  writeFileSync(LINKEDIN, LINKEDIN_ORIGINAL)
}

const restored = runChecker().trim().split('\n').pop()
console.log(`\nmigration restored — ${restored}\n`)
process.exit(missed ? 1 : 0)
