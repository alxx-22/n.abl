#!/usr/bin/env node
/* ============================================================
   LINKEDIN JOBS: UK selling roles, from Alex's PC

   Runs on Alex's own computer, never in the cloud: LinkedIn turns cloud
   addresses away, and no LinkedIn login ever leaves this PC. This job
   reads LinkedIn's public jobs search (no LinkedIn login needed), keeps
   the adverts for selling roles that a company placed itself, and
   uploads them to the CRM (job_signal_upload) signed in as Alex. The
   job-signals function then matches each employer to Companies House
   and queues it for the agents.

   It stores only what an advert shows: its id, title, company, place
   and date. It never opens a profile, never sends a connection request
   or a message, and stops at the first sign LinkedIn wants a person
   (a sign-in wall, a security check).

   Switch it on: see scripts/linkedin/README.md.
     node scripts/linkedin/jobs.mjs            search and upload
     node scripts/linkedin/jobs.mjs --dry-run  search and print, upload nothing
   ============================================================ */

import { readFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { createClient } from '@supabase/supabase-js'
import { QUERIES } from '../../supabase/functions/job-signals/boards.mjs'
import { linkedinAdverts, stopSign } from './parse.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const DRY = process.argv.includes('--dry-run')

/* scripts/linkedin/.env, which git ignores. Copy .env.example to start. */
function env() {
  const file = join(HERE, '.env')
  const out = { ...process.env }
  if (existsSync(file)) {
    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/)
      if (m && !m[2].startsWith('#')) out[m[1]] = m[2].replace(/^["']|["']$/g, '')
    }
  }
  return out
}

const pause = (lo, hi) => new Promise((r) => setTimeout(r, lo + Math.random() * (hi - lo)))

async function main() {
  const e = env()
  const max = Math.min(Number(e.LINKEDIN_MAX_SEARCHES_PER_RUN ?? 6) || 6, 10)
  if (!DRY) {
    const missing = ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'CRM_EMAIL', 'CRM_PASSWORD'].filter((k) => !e[k] || /^<.*>$/.test(e[k]))
    if (missing.length) {
      console.error(`Not switched on yet: set ${missing.join(', ')} in scripts/linkedin/.env (see README.md), or run with --dry-run.`)
      process.exit(2)
    }
  }

  const browser = await chromium.launch({ headless: e.LINKEDIN_SHOW_BROWSER !== 'true' })
  const page = await (await browser.newContext({ locale: 'en-GB', viewport: { width: 1280, height: 900 } })).newPage()
  const found = []
  try {
    /* A different slice of the queries each run, so a day's runs cover them all. */
    const start = Math.floor(Date.now() / 36e5) % QUERIES.length
    for (let i = 0; i < max; i++) {
      const q = QUERIES[(start + i) % QUERIES.length]
      const url = `https://www.linkedin.com/jobs/search?keywords=${encodeURIComponent(q)}&location=${encodeURIComponent('United Kingdom')}&f_TPR=r2592000&position=1&pageNum=0`
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 })
      await pause(2500, 5000)
      const html = await page.content()
      if (stopSign(html, page.url())) {
        console.error(`LinkedIn asked for a person at "${q}". Stopping here; try again tomorrow.`)
        break
      }
      const ads = linkedinAdverts(html)
      console.log(`${q}: ${ads.length} selling adverts placed by the company itself`)
      found.push(...ads)
      await pause(8000, 20000)
    }
  } finally {
    await browser.close()
  }

  const unique = [...new Map(found.map((a) => [a.id, a])).values()]
  if (DRY) {
    for (const a of unique) console.log(`  ${a.posted ?? '????-??-??'}  ${a.employer}  —  ${a.title} (${a.location})`)
    console.log(`\n${unique.length} adverts; nothing uploaded (--dry-run).`)
    return
  }
  if (!unique.length) { console.log('Nothing to upload.'); return }

  const sb = createClient(e.SUPABASE_URL, e.SUPABASE_ANON_KEY, { auth: { persistSession: false } })
  const { error: signIn } = await sb.auth.signInWithPassword({ email: e.CRM_EMAIL, password: e.CRM_PASSWORD })
  if (signIn) { console.error(`Could not sign in to the CRM: ${signIn.message}`); process.exit(1) }
  const { nameKey } = await import('../../supabase/functions/job-signals/boards.mjs')
  const rows = unique.map((a) => ({ ...a, key: nameKey(a.employer) }))
  const { data, error } = await sb.rpc('job_signal_upload', { p_rows: rows })
  if (error) { console.error(`Upload refused: ${error.message}`); process.exit(1) }
  console.log(`${data} new adverts uploaded of ${rows.length}. The CRM matches them to Companies House within the half hour.`)
}

main().catch((err) => { console.error(err.message); process.exit(1) })
