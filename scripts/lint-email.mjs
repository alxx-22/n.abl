#!/usr/bin/env node
/* ============================================================
   LINT A COLD EMAIL BEFORE ANYONE APPROVES IT

   The same checks the outreach writer runs (guards.mjs lintEmail), for
   drafts written by hand or by a model. A draft that fails here is not
   worth Alex's time to read; one that passes still needs his eye.

     npm run lint:email -- draft.txt --trigger "Hiring two SDRs"
     npm run lint:email -- drafts.json
     pbpaste | npm run lint:email -- - --step 2

   A text draft is an optional "subject: …" line, a blank line, then the
   body. A JSON file is an array of { subject, body, trigger, evidence,
   step, label } and every entry is checked.

   Exit code 1 if anything fails, so it can gate a script.
   ============================================================ */
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const { lintEmail } = await import(`file://${join(ROOT, 'supabase', 'functions', 'outreach-writer', 'guards.mjs')}`)

const args = process.argv.slice(2)
const flag = (name) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args.splice(i, 2)[1] : undefined
}
const trigger = flag('trigger') ?? null
const evidence = flag('evidence') ?? ''
const step = Number(flag('step') ?? 1)
const file = args[0]

if (!file) {
  console.error('usage: lint-email <draft.txt | drafts.json | -> [--trigger "..."] [--evidence "..."] [--step 1|2|3]')
  process.exit(2)
}

const text = readFileSync(file === '-' ? 0 : file, 'utf8')

function parseText(t) {
  const m = t.match(/^\s*subject:\s*(.*)\r?\n/i)
  return m ? { subject: m[1].trim(), body: t.slice(m[0].length).trim() } : { subject: '', body: t.trim() }
}

const drafts = file.endsWith('.json')
  ? JSON.parse(text).map((d, i) => ({ label: d.label ?? `#${i + 1}`, ...d }))
  : [{ label: file === '-' ? 'stdin' : file, ...parseText(text), trigger, evidence, step }]

let failed = 0
for (const d of drafts) {
  const problems = lintEmail(d, { trigger: d.trigger ?? trigger, evidence: d.evidence ?? evidence, step: Number(d.step ?? step) })
  const words = String(d.body ?? '').split(/\s+/).filter(Boolean).length
  if (problems.length) {
    failed++
    console.log(`FAIL  ${d.label}  (${words} words)`)
    for (const p of problems) console.log(`        - ${p}`)
  } else {
    console.log(`ok    ${d.label}  (${words} words)`)
  }
}
console.log(`\n${drafts.length - failed} of ${drafts.length} passed`)
process.exit(failed ? 1 : 0)
